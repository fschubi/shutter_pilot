"""Einbruchschutz: front door locked and dark - the marked shutters go down early.

Asked for by Olli (octek0815, simon42 #313): the garden shutters close at dusk,
before the evening schedule, once the front door is locked for the night.

This module only answers *when*. Driving, holding back the opening, shading and
ventilation, catching up and surviving a restart is what the privacy position
already does, so a protected shutter is simply its highest stage (ROLE_BURGLAR,
see helpers.privacy_role()).

Three decisions of its own:

* Everything is three-valued. A lock that drops off the network is neither
  locked nor unlocked: the protection stays as it is instead of pulling the
  shutters up in the middle of the night. Daylight still ends it.
* The waiting time counts both ways. Locked and unlocked again by mistake must
  not drive anything, and neither must coming home and locking behind you.
* A shutter only joins while its window is closed, and has been for the waiting
  time. A patio door pulled shut behind somebody standing outside is not a
  reason to lock them out within the minute. Once it has joined, opening the
  window does not end anything - that is what the window contact is for.
"""

from __future__ import annotations

import logging
import time
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import (
    BURGLAR_CONDITION_SLOTS,
    BURGLAR_DATA_KEY,
    BURGLAR_MORNING_KEY,
    CONF_BURGLAR_DELAY,
    CONF_BURGLAR_ELEVATION,
    CONF_BURGLAR_END_WITH_UP,
    CONF_BURGLAR_GUARD,
    CONF_BURGLAR_LOCK_ENTITY,
    CONF_BURGLAR_LOCK_INVERT,
    CONF_COVER_ENTITY_ID,
    CONF_SHUTTERS,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_TILTED_ENTITY_ID,
    DEFAULT_BURGLAR_DELAY,
    DEFAULT_BURGLAR_ELEVATION,
    ROLE_BURGLAR,
    sun_condition_keys,
)
from .helpers import _slot_reading, condition_memory, get_sun_angles, is_shutter
from .position_store import RECORD_PRIVACY, get_position_store
from .window_helper import is_window_open_or_tilted

_LOGGER = logging.getLogger(__name__)


def lock_entity(entry: ConfigEntry) -> str:
    return str(entry.options.get(CONF_BURGLAR_LOCK_ENTITY) or "").strip()


def burglar_shutters(entry: ConfigEntry) -> list[dict[str, Any]]:
    """The shutters that take part; empty while no lock is configured."""
    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not lock_entity(entry) or not isinstance(shutters, list):
        return []
    return [
        s
        for s in shutters
        if isinstance(s, dict)
        and is_shutter(s)
        and s.get(CONF_BURGLAR_GUARD, False)
        and str(s.get(CONF_COVER_ENTITY_ID) or "").strip()
    ]


def house_entities(entry: ConfigEntry) -> set[str]:
    """Everything that decides for the whole house, except the sun."""
    slots = (entry.options.get(sun_condition_keys(s)[0]) for s in BURGLAR_CONDITION_SLOTS)
    return {str(e or "").strip() for e in (lock_entity(entry), *slots)} - {""}


def window_entities(shutter: dict[str, Any]) -> set[str]:
    keys = (CONF_WINDOW_ENTITY_ID, CONF_WINDOW_ENTITY_ID_2, CONF_WINDOW_TILTED_ENTITY_ID)
    return {str(shutter.get(k) or "").strip() for k in keys} - {""}


def _number(value: Any, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def is_locked(hass: HomeAssistant, entry: ConfigEntry) -> bool | None:
    """True, False, or None for "it does not say"."""
    entity_id = lock_entity(entry)
    state = hass.states.get(entity_id) if entity_id else None
    if state is None:
        return None
    value = str(state.state).lower()
    if value in ("unknown", "unavailable"):
        return None
    if entity_id.startswith("lock."):
        # Locking, unlocking and jammed are on the way to an answer.
        locked = {"locked": True, "unlocked": False, "open": False}.get(value)
    elif entity_id.startswith("alarm_control_panel."):
        locked = True if value.startswith("armed") else (False if value == "disarmed" else None)
    elif state.attributes.get("device_class") == "lock":
        # Home Assistant's own convention: a lock sensor says "on" for open.
        locked = {"off": True, "on": False}.get(value)
    else:
        locked = value in ("on", "true", "1", "locked")
    if locked is None:
        return None
    return locked != bool(entry.options.get(CONF_BURGLAR_LOCK_INVERT, False))


def is_dark(hass: HomeAssistant, entry: ConfigEntry) -> bool | None:
    elevation, _ = get_sun_angles(hass)
    if elevation is None:
        return None
    limit = _number(entry.options.get(CONF_BURGLAR_ELEVATION), DEFAULT_BURGLAR_ELEVATION)
    return elevation < limit


def _wanted(hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any]) -> bool | None:
    """All conditions together. One clear "no" outweighs one that is silent."""
    readings = [is_locked(hass, entry), is_dark(hass, entry)]
    memory = condition_memory(data, "burglar")
    for slot in BURGLAR_CONDITION_SLOTS:
        if str(entry.options.get(sun_condition_keys(slot)[0]) or "").strip():
            readings.append(_slot_reading(hass, entry.options, slot, memory))
    if False in readings:
        return False
    return None if None in readings else True


def note_burglar_morning(hass: HomeAssistant, entry: ConfigEntry, shutter: dict[str, Any]) -> None:
    """The automatic opening is due: with the option set, the night is over.

    Called by the schedule and by the brightness mode before they ask whether
    something holds the shutter. A protected one is not opened there: it is
    noted as missed, the next tick lets go of it and privacy.py catches up.
    Also noted when nothing held it - locking the door behind you at 7:10 must
    not close the shutters again.
    """
    now = dt_util.now()
    cover, today = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip(), now.date().isoformat()
    if now.hour >= 12 or not entry.options.get(CONF_BURGLAR_END_WITH_UP, False):
        return
    # By entity, not by dict: the caller may hold an older copy of the entry.
    if cover not in {str(s[CONF_COVER_ENTITY_ID]).strip() for s in burglar_shutters(entry)}:
        return
    morning = hass.data.setdefault(BURGLAR_MORNING_KEY, {})
    if morning.get(cover) != today:
        morning[cover] = today
        store = get_position_store(hass, entry.entry_id)
        hass.async_create_task(store.async_set_evening("burglar_morning", cover, today))


def _morning_over(hass: HomeAssistant, entry: ConfigEntry, cover: str) -> bool:
    """Opened (or due) this morning. The same day's evening counts anew."""
    now = dt_util.now()
    return (
        now.hour < 12
        and bool(entry.options.get(CONF_BURGLAR_END_WITH_UP, False))
        and hass.data.get(BURGLAR_MORNING_KEY, {}).get(cover) == now.date().isoformat()
    )


async def restore_burglar(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """After a restart: what was protected still is, until somebody says otherwise.

    Must run before the first module can drive, or the morning opening would not
    find the protection. A reload keeps the state in memory and skips this.
    """
    if BURGLAR_DATA_KEY in hass.data or not burglar_shutters(entry):
        return
    hass.data[BURGLAR_MORNING_KEY] = dict(
        await get_position_store(hass, entry.entry_id).async_get_evenings("burglar_morning")
    )
    records = await get_position_store(hass, entry.entry_id).async_get_records(RECORD_PRIVACY)
    covers = {c for c, rec in records.items() if rec.get("role") == ROLE_BURGLAR}
    if covers:
        hass.data[BURGLAR_DATA_KEY] = {
            "active": True, "since": None, "covers": covers, "opened": {},
        }


def refresh_burglar(hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any]) -> None:
    """Bring the set of protected covers up to date."""
    shutters = burglar_shutters(entry)
    if not shutters:
        hass.data.pop(BURGLAR_DATA_KEY, None)
        return
    state = hass.data.setdefault(
        BURGLAR_DATA_KEY, {"active": False, "since": None, "covers": set(), "opened": {}}
    )
    now = time.monotonic()
    delay = max(0.0, _number(entry.options.get(CONF_BURGLAR_DELAY), DEFAULT_BURGLAR_DELAY)) * 60

    wanted = _wanted(hass, entry, data)
    if wanted == state["active"]:
        state["since"] = None
    elif wanted is not None:
        if state["since"] is None:
            state["since"] = now
        if now - state["since"] >= delay:
            state["active"], state["since"] = wanted, None
            _LOGGER.info("Burglar protection %s", "on" if wanted else "off")

    covers: set[str] = state["covers"]
    covers &= {str(s[CONF_COVER_ENTITY_ID]).strip() for s in shutters}
    if not state["active"]:
        covers.clear()
    for shutter in shutters:
        cover = str(shutter[CONF_COVER_ENTITY_ID]).strip()
        window_open = is_window_open_or_tilted(hass, shutter)
        if window_open:
            state["opened"][cover] = now
        if _morning_over(hass, entry, cover):
            covers.discard(cover)
        elif window_open:
            continue
        elif state["active"] and now - state["opened"].get(cover, float("-inf")) >= delay:
            covers.add(cover)


def burglar_status(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """What the panel shows under the settings. Read-only."""
    state = hass.data.get(BURGLAR_DATA_KEY) or {}
    return {
        "active": bool(state.get("active")),
        "covers": sorted(state.get("covers") or ()),
        "locked": is_locked(hass, entry),
        "dark": is_dark(hass, entry),
    }
