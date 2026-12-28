"""Privacy position: a helper entity (bathroom occupied, light on) pulls the
shutter to its own height and slat angle for as long as it says "on".

A second entity with its own height and angle outranks the first (Claus,
simon42 #276): light on closes the slats, bathing takes the blind down.

Asked for by Claus (simon42 #172): the bathroom blind must not open in the
morning while someone is in the room, and the sun protection must not drive
it away from the privacy angle either. So it outranks the opening drive,
shading and ventilation - while the evening close keeps running, or the house
would stand open all night because someone was in the bath at dusk.

When the entity goes off again the shutter returns to where it stood before,
but only if it still stands at the privacy position: a hand move, or the
evening close, in the meantime is a newer decision. A morning opening that was
held back is caught up instead of restoring the night position.

Where the shutter stood before is mirrored to disk: a restart or a save in the
panel while privacy was on used to take the privacy angle itself for the
starting point, and the slats never went back (Claus, simon42 #300).
"""

from __future__ import annotations

import logging
import time
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_state_change_event

from .const import (
    CONF_AREA_UP_ID,
    CONF_AREA_DOWN_ID,
    CONF_AREA_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_PRIVACY_ENTITY,
    CONF_PRIVACY2_ENTITY,
    ROLE_BURGLAR,
    ROLE_PRIVACY2,
    CONF_SHUTTERS,
    DOMAIN,
    ROLE_OPEN,
    ROLE_PRIVACY,
)
from .burglar import (
    burglar_shutters,
    house_entities,
    refresh_burglar,
    window_entities,
)
from .helpers import (
    automation_allowed,
    forget_privacy_held_tilt,
    get_tilt_for_role,
    get_tracked_position,
    is_system_enabled,
    only_shutters,
    privacy_active,
    privacy_hand_moved,
    privacy_role,
    register_minute_callback,
    resting_position,
    role_position,
    set_cover_position,
    find_area,
    resolve_close_role,
    resolve_open_role,
)

from .position_store import RECORD_PRIVACY, get_position_store
from .window_helper import get_effective_close_position

_LOGGER = logging.getLogger(__name__)

_AT_PRIVACY_TOLERANCE_PCT = 8.0
# After a restart a template sensor or a bus actuator needs a moment to report.
# Until then "not on" means nothing and a drive would go nowhere; a sensor that
# stays dead longer ends the privacy as it always did.
RESTORE_GRACE_SEC = 300.0


def _reason(role: str) -> str:
    return "Burglar protection" if role == ROLE_BURGLAR else "Privacy"


def _current_tilt(hass: HomeAssistant, cover: str) -> float | None:
    state = hass.states.get(cover)
    if state is None:
        return None
    try:
        return float((state.attributes or {}).get("current_tilt_position"))
    except (TypeError, ValueError):
        return None


def _snapshot(data: dict[str, Any], cover: str) -> dict[str, Any] | None:
    """What has to survive a restart, without the clock values that cannot."""
    record = data.get("_privacy", {}).get(cover)
    if record is None:
        return None
    held = data.get("_privacy_held_tilt", {}).get(cover)
    hand_at = data.get("_hand_moved_at", {}).get(cover, float("-inf"))
    return {
        "pos": record["pos"],
        "tilt": record["tilt"],
        "sent": record["sent"],
        "tilted": record["tilted"],
        "role": record["role"],
        "hand": privacy_hand_moved(data, cover, record),
        "superseded": cover in data.get("_privacy_superseded", set()),
        "missed": cover in data.get("_privacy_missed_up", set()),
        "close_due": cover in data.get("_burglar_close", set()),
        "held": held[0] if held is not None and hand_at <= held[1] else None,
    }


async def _drop_stored(hass: HomeAssistant, entry: ConfigEntry, keep: set[str]) -> None:
    store = get_position_store(hass, entry.entry_id)
    for cover in await store.async_get_records(RECORD_PRIVACY):
        if cover not in keep:
            await store.async_set_record(RECORD_PRIVACY, cover, None)


async def _restore_stored(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any], watched: list[dict]
) -> None:
    """Bring a running privacy back after a restart or a reload."""
    covers = {str(s.get(CONF_COVER_ENTITY_ID) or "").strip() for s in watched}
    await _drop_stored(hass, entry, covers)
    state = data.setdefault("_privacy", {})
    now = time.monotonic()
    records = await get_position_store(hass, entry.entry_id).async_get_records(RECORD_PRIVACY)
    for cover, rec in records.items():
        state[cover] = {
            "pos": rec.get("pos"),
            "tilt": rec.get("tilt"),
            "sent": rec.get("sent"),
            "tilted": bool(rec.get("tilted")),
            "role": rec.get("role") or ROLE_PRIVACY,
            "hand": bool(rec.get("hand")),
            "at": now,
            "grace": now + RESTORE_GRACE_SEC,
        }
        if rec.get("superseded"):
            data.setdefault("_privacy_superseded", set()).add(cover)
        if rec.get("missed"):
            data.setdefault("_privacy_missed_up", set()).add(cover)
        if rec.get("close_due"):
            data.setdefault("_burglar_close", set()).add(cover)
        if rec.get("held") is not None:
            data.setdefault("_privacy_held_tilt", {})[cover] = (float(rec["held"]), now)
        _LOGGER.info("%s: privacy was on before the restart – starting point kept", cover)


async def setup_privacy(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Listen to every privacy entity and keep the shutters in step with it."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return
    for unsub in data.get("_privacy_unsubs", []):
        unsub()
    data["_privacy_unsubs"] = []

    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        shutters = []
    def _entities(shutter: dict) -> set[str]:
        keys = (CONF_PRIVACY_ENTITY, CONF_PRIVACY2_ENTITY)
        return {str(shutter.get(k) or "").strip() for k in keys} - {""}

    guarded = burglar_shutters(entry)
    refresh_burglar(hass, entry, data)
    watched = [
        s
        for s in only_shutters(shutters)
        if (_entities(s) or s in guarded) and str(s.get(CONF_COVER_ENTITY_ID) or "").strip()
    ]
    if not watched:
        register_minute_callback(data, "privacy", None)
        await _drop_stored(hass, entry, set())
        return

    store = get_position_store(hass, entry.entry_id)
    if "_privacy" not in data:
        await _restore_stored(hass, entry, data, watched)
    state: dict[str, dict[str, Any]] = data.setdefault("_privacy", {})
    stored: dict[str, dict[str, Any]] = await store.async_get_records(RECORD_PRIVACY)
    by_entity: dict[str, list[dict]] = {}
    shutters_by_cover = {str(s[CONF_COVER_ENTITY_ID]).strip(): s for s in watched}
    for shutter in watched:
        for entity_id in _entities(shutter):
            by_entity.setdefault(entity_id, []).append(shutter)
    for shutter in guarded:
        for entity_id in house_entities(entry) | window_entities(shutter):
            listed = by_entity.setdefault(entity_id, [])
            if shutter not in listed:
                listed.append(shutter)

    def _role(shutter: dict) -> str:
        areas = entry.options.get(CONF_AREAS, [])
        down_id = str(shutter.get(CONF_AREA_DOWN_ID) or "").strip()
        area = next(
            (
                a
                for a in areas
                if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "").strip() == down_id
            ),
            None,
        ) if isinstance(areas, list) else None
        return privacy_role(hass, shutter, area)

    def _already_there(cover: str, pos: float | None, tilt: float | None) -> bool:
        """The burglar protection mostly finds the shutter closed: no command."""
        current = get_tracked_position(hass, shutters_by_cover[cover], cover)
        if pos is not None and (
            current is None or abs(current - pos) > _AT_PRIVACY_TOLERANCE_PCT
        ):
            return False
        if tilt is None:
            return True
        now_tilt = _current_tilt(hass, cover)
        return now_tilt is not None and abs(now_tilt - tilt) <= _AT_PRIVACY_TOLERANCE_PCT

    async def _start(shutter: dict, cover: str) -> None:
        if not (is_system_enabled(hass, entry) and automation_allowed(hass, entry, shutter)):
            return
        role = _role(shutter)
        pos = role_position(shutter, role)
        tilt = get_tilt_for_role(shutter, role)
        data.get("_privacy_superseded", set()).discard(cover)
        data.get("_burglar_close", set()).discard(cover)
        forget_privacy_held_tilt(data, cover)
        state[cover] = {
            "pos": resting_position(hass, data, shutter, cover),
            "tilt": _current_tilt(hass, cover),
            "sent": pos,
            "tilted": tilt is not None,
            "role": role,
            "at": time.monotonic(),
        }
        await _persist(cover)
        _LOGGER.info("%s: privacy on -> %s", cover, "height unchanged" if pos is None else f"{pos:.0f}%")
        if role == ROLE_BURGLAR and _already_there(cover, pos, tilt):
            return
        await set_cover_position(
            hass, entry, cover, pos, _reason(role), tilt_position=tilt
        )

    async def _switch_role(shutter: dict, cover: str, role: str) -> None:
        """Another privacy position applies while privacy holds.

        The sun moved in front of (or away from) the window, or the second
        stage came on or went off.
        """
        record = state[cover]
        if not (is_system_enabled(hass, entry) and automation_allowed(hass, entry, shutter)):
            return
        newer = _superseded(cover) or privacy_hand_moved(data, cover, record)
        if role in (ROLE_PRIVACY2, ROLE_BURGLAR):
            # Switching the second stage or the protection on is a fresh request, so it drives even
            # after a close or a hand move - and returns to where that left it.
            if newer:
                # A close that was held back set no angle yet: its own is the
                # one to return to, not the one privacy is still showing.
                held = data.get("_privacy_held_tilt", {}).get(cover)
                record.update(
                    pos=resting_position(hass, data, shutter, cover),
                    tilt=held[0] if held else _current_tilt(hass, cover),
                    sent=None,
                    tilted=False,
                )
                data.get("_privacy_superseded", set()).discard(cover)
        elif newer:
            return
        pos = role_position(shutter, role)
        tilt = get_tilt_for_role(shutter, role)
        sent = pos
        # The new role keeps height or angle, but the old one had moved it: the
        # original goes back, or nothing would ever bring it back.
        if pos is None and record["sent"] is not None:
            if record["pos"] is None:
                sent = record["sent"]
            else:
                pos = record["pos"]
        tilted = tilt is not None
        if tilt is None and record["tilted"]:
            tilt = record["tilt"]
        record.update(
            role=role, sent=sent, tilted=tilted, at=time.monotonic(), hand=False
        )
        _LOGGER.info("%s: privacy position -> %s", cover, role)
        await set_cover_position(
            hass, entry, cover, pos, _reason(role), tilt_position=tilt
        )

    def _superseded(cover: str) -> bool:
        """A newer drive has happened - not one still waiting for the window."""
        return cover in data.get("_privacy_superseded", set()) and cover not in (
            data.get("drive_after_close_pending") or {}
        )

    async def _end(shutter: dict, cover: str) -> None:
        record = state.pop(cover, None)
        missed = cover in data.get("_privacy_missed_up", set())
        data.get("_privacy_missed_up", set()).discard(cover)
        superseded = _superseded(cover)
        newer_close = cover in data.get("_privacy_superseded", set())
        data.get("_privacy_superseded", set()).discard(cover)
        held = data.get("_privacy_held_tilt", {}).pop(cover, None)
        close_due = cover in data.get("_burglar_close", set())
        data.get("_burglar_close", set()).discard(cover)
        if record is None:
            return
        if not (is_system_enabled(hass, entry) and automation_allowed(hass, entry, shutter)):
            return
        # Newer decisions win: an evening close or a service since the privacy
        # started, or a hand move since the privacy drive.
        hand_at = data.get("_hand_moved_at", {}).get(cover, float("-inf"))
        if superseded and not missed:
            if close_due and not privacy_hand_moved(data, cover, record):
                await _planned_close(shutter, cover, record)
                return
            if held is not None and hand_at <= held[1]:
                _LOGGER.info("%s: privacy off -> slats of the close", cover)
                await set_cover_position(
                    hass, entry, cover, None, "Privacy end - slats of the close",
                    tilt_position=held[0],
                )
            return
        if privacy_hand_moved(data, cover, record):
            return
        sent = record["sent"]
        current = get_tracked_position(hass, shutter, cover)
        # An opening held back *after* that close (the next morning) is caught
        # up from wherever the close left the shutter.
        if (
            not (missed and newer_close)
            and sent is not None
            and current is not None
            and abs(current - sent) > _AT_PRIVACY_TOLERANCE_PCT
        ):
            return
        if missed:
            open_role = resolve_open_role(
                hass, find_area(entry, shutter.get(CONF_AREA_UP_ID)), shutter, data
            )
            pos = role_position(shutter, open_role)
            tilt = get_tilt_for_role(shutter, open_role)
            data.setdefault("covers_driven_up", set()).add(cover)
            data.setdefault("covers_driven_down", set()).discard(cover)
            reason = "Privacy end - held opening"
        else:
            pos, tilt = record["pos"], record["tilt"]
            if sent is None:
                pos = None  # the height was never touched
            reason = "Privacy end - restore"
        if pos is None and tilt is None:
            return
        _LOGGER.info("%s: privacy off -> %s", cover, reason)
        if record["role"] == ROLE_BURGLAR and _already_there(cover, pos, tilt):
            return
        await set_cover_position(hass, entry, cover, pos, reason, tilt_position=tilt)

    async def _planned_close(shutter: dict, cover: str, record: dict) -> None:
        """The evening closed further than planned: on to what it had in mind.

        A frost gap, the mild-evening or the Advent position. "Not at all in the
        evening" has no height of its own, there it is the one from before.
        """
        current = get_tracked_position(hass, shutter, cover)
        if (
            current is not None
            and record["sent"] is not None
            and abs(current - record["sent"]) > _AT_PRIVACY_TOLERANCE_PCT
        ):
            return  # a service or the window moved it since
        role = resolve_close_role(
            hass, find_area(entry, shutter.get(CONF_AREA_DOWN_ID)), shutter, data
        )
        pos, tilt = role_position(shutter, role), get_tilt_for_role(shutter, role)
        if pos is None and tilt is None:
            pos, tilt = record["pos"], record["tilt"]
        if pos is not None:
            pos = get_effective_close_position(hass, shutter, pos)
        if (pos is None and tilt is None) or _already_there(cover, pos, tilt):
            return
        _LOGGER.info("%s: burglar protection off -> %s", cover, role)
        await set_cover_position(
            hass, entry, cover, pos, "Burglar protection end - planned close",
            tilt_position=tilt,
        )

    async def _persist(cover: str) -> None:
        """Mirror one cover to disk; writes only on a change."""
        snapshot = _snapshot(data, cover)
        if stored.get(cover) == snapshot:
            return
        if snapshot is None:
            stored.pop(cover, None)
        else:
            stored[cover] = snapshot
        await store.async_set_record(RECORD_PRIVACY, cover, snapshot)

    def _not_back_yet(shutter: dict, cover: str) -> bool:
        """After a restart: a privacy entity or the cover has not reported yet."""
        record = state.get(cover)
        until = record.get("grace") if record else None
        if until is None:
            return False
        waiting = any(
            (st := hass.states.get(eid)) is None or st.state in ("unknown", "unavailable")
            for eid in (*_entities(shutter), cover)
        )
        if waiting and time.monotonic() < until:
            return True
        record["grace"] = None
        return False

    async def _sync(shutters_to_check: list[dict]) -> None:
        for shutter in shutters_to_check:
            cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
            if _not_back_yet(shutter, cover):
                continue
            await _sync_one(shutter, cover)
            # The minute tick comes through here too and picks up what others
            # noted meanwhile: the evening close, a held opening, a hand move.
            await _persist(cover)

    async def _sync_one(shutter: dict, cover: str) -> None:
        active = privacy_active(hass, shutter)
        if active and cover not in state:
            await _start(shutter, cover)
        elif not active and cover in state:
            await _end(shutter, cover)
        elif active:
            role = _role(shutter)
            if role != state[cover].get("role", ROLE_PRIVACY):
                await _switch_role(shutter, cover, role)

    @callback
    def _on_change(event) -> None:
        entity = str(event.data.get("entity_id") or "")
        refresh_burglar(hass, entry, data)
        hass.async_create_task(_sync(by_entity.get(entity, [])))

    for entity in by_entity:
        unsub = async_track_state_change_event(hass, entity, _on_change)
        if unsub:
            data["_privacy_unsubs"].append(unsub)

    @callback
    def _tick(_now) -> None:
        refresh_burglar(hass, entry, data)
        hass.async_create_task(_sync(watched))

    register_minute_callback(data, "privacy", _tick)
    hass.async_create_task(_sync(watched))
