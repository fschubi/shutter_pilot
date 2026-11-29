"""Notfallöffnung: ein Alarm öffnet alle Rollläden und hält ihre Automatik an.

Der Zustand ist ein Latch. Er geht an, wenn ein Auslöser (Rauchmelder, Panik-
Taster, Dienst) meldet, und bleibt an, bis jemand quittiert – auch wenn der
Melder längst wieder schweigt. Er wird auf die Platte geschrieben, weil jedes
Speichern im Panel den Entry neu lädt und das Runtime-Dict dabei leer
aufgebaut wird; ein Notfall, der einen Neustart nicht überlebt, ist keiner.

Was der Notfall tut:

* Alle Rollläden fahren auf offen – auch ein von Hand zugefahrener. Markisen
  und Dachfenster nehmen nicht teil (siehe helpers.emergency_takes_part()).
* Solange er steht, startet die Automatik für diese Rollläden keine Fahrt
  (helpers.shutter_held() und das zweite Netz in set_cover_position()).
* Handfahrten bleiben möglich und werden von uns nicht rückgängig gemacht.

Quittiert wird von Hand (Dienst, Schalter, Button, Panel) oder – wenn
„Automatisch quittieren" eingeschaltet ist – sobald alle Auslöser wieder
zurückgesetzt sind. Automatisch nur, wenn der Notfall von Meldern kam: wer ihn
selbst ausgelöst hat (Dienst, Schalter, Panel), quittiert auch selbst.

Was er nicht tut: nach dem Quittieren etwas nachholen. Die nächste planmäßige
Fahrt gilt – es sei denn, „nach dem Quittieren Automatik wieder übernehmen" ist
eingeschaltet, dann läuft der vorhandene Dienst resume_automation.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    CONF_AREA_DOWN_ID,
    CONF_AREA_UP_ID,
    CONF_COVER_ENTITY_ID,
    CONF_EMERGENCY_AUTO_RESET,
    CONF_EMERGENCY_ENTITIES,
    CONF_EMERGENCY_RESUME,
    CONF_MIN_DRIVE_GAP,
    CONF_SHUTTERS,
    DEFAULT_MIN_DRIVE_GAP,
    DOMAIN,
    EMERGENCY_REASON,
    EMERGENCY_RETRIES,
    EMERGENCY_RETRY_DELAY,
    EMERGENCY_STORAGE_VERSION,
    EVENT_EMERGENCY,
    ROLE_OPEN,
)
from .helpers import (
    POSITION_TOLERANCE_PCT,
    emergency_active,
    emergency_takes_part,
    emergency_target,
    forget_drive_after_close,
    forget_shading_for_cover,
    forget_window_cycle,
    get_cover_current_position,
    get_tilt_for_role,
    set_cover_position,
)
from .position_store import SOURCE_MANUAL, get_position_store

_LOGGER = logging.getLogger(__name__)

SERVICE_EMERGENCY_OPEN = "emergency_open"
SERVICE_EMERGENCY_RESET = "emergency_reset"

# Was ein Melder meldet, wenn er auslöst. „unavailable" und „unknown" stehen
# bewusst nicht darin: ein ausgefallener Melder ist kein Brand.
_ON_STATES = ("on", "true", "1", "alarm", "triggered", "detected", "smoke")

# Quellen, die kein Melder sind: kein „zurückgesetzt"-Signal, also auch keine
# automatische Quittierung.
_MANUAL_SOURCES = ("service", "panel", "switch")

_ASSERTED_KEY = f"{DOMAIN}_emergency_asserted"

_EMPTY_STATE: dict[str, Any] = {
    "active": False,
    "since": None,
    "sources": [],
    "reason": "",
}


def emergency_signal(entry_id: str) -> str:
    """Dispatcher signal for the entity: the state changed."""
    return f"{DOMAIN}_emergency_{entry_id}"


def _runtime(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any] | None:
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    return data if isinstance(data, dict) else None


def _store(hass: HomeAssistant, entry: ConfigEntry) -> Store:
    return Store(
        hass, EMERGENCY_STORAGE_VERSION, f"{DOMAIN}.emergency_{entry.entry_id}"
    )


def trigger_entities(entry: ConfigEntry) -> list[str]:
    """The configured trigger entities, cleaned: no blanks, no duplicates."""
    raw = entry.options.get(CONF_EMERGENCY_ENTITIES) or []
    if isinstance(raw, str):
        raw = [raw]
    if not isinstance(raw, (list, tuple)):
        return []
    out: list[str] = []
    for item in raw:
        entity_id = str(item or "").strip()
        if entity_id and entity_id not in out:
            out.append(entity_id)
    return out


def _is_on(state: Any) -> bool:
    return state is not None and str(state.state).strip().lower() in _ON_STATES


def _is_clear(state: Any) -> bool:
    """True if the entity says "no alarm" - and says it, not just says nothing.

    "unavailable" and "unknown" are neither on nor clear: a detector that
    dropped off the network must not release the shutters.
    """
    return state is not None and str(state.state).strip().lower() not in (
        *_ON_STATES,
        "unavailable",
        "unknown",
    )


def triggers_active(hass: HomeAssistant, entry: ConfigEntry) -> list[str]:
    """Trigger entities that report an alarm right now."""
    return [e for e in trigger_entities(entry) if _is_on(hass.states.get(e))]


def triggers_clear(
    hass: HomeAssistant, entry: ConfigEntry, extra: list[str] | tuple[str, ...] = ()
) -> bool:
    """True if every trigger, configured or having fired, reports "clear".

    `extra` carries the entities that fired: one that was taken out of the
    configuration since still has to be quiet before we let go.
    """
    entities = trigger_entities(entry)
    for source in extra:
        if source not in _MANUAL_SOURCES and source not in entities:
            entities.append(source)
    return bool(entities) and all(_is_clear(hass.states.get(e)) for e in entities)


def emergency_status(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """What the entity and the panel show. Read-only."""
    data = _runtime(hass, entry) or {}
    state = data.get("emergency")
    state = state if isinstance(state, dict) else _EMPTY_STATE
    return {
        "active": bool(state.get("active")),
        "since": state.get("since"),
        "sources": list(state.get("sources") or []),
        "reason": str(state.get("reason") or ""),
        "triggers": trigger_entities(entry),
        "triggers_active": triggers_active(hass, entry),
    }


async def _persist(
    hass: HomeAssistant, entry: ConfigEntry, state: dict[str, Any]
) -> None:
    """Write the latch down. Awaited, not delayed: this is the one that counts."""
    try:
        await _store(hass, entry).async_save(dict(state))
    except Exception:  # pragma: no cover - a full disk must not stop the drive
        _LOGGER.exception("Emergency state could not be saved")


@callback
def _announce(
    hass: HomeAssistant,
    entry: ConfigEntry,
    state: dict[str, Any],
    failed: list[str] | None = None,
) -> None:
    async_dispatcher_send(hass, emergency_signal(entry.entry_id))
    hass.bus.async_fire(
        EVENT_EMERGENCY,
        {
            "active": bool(state.get("active")),
            "since": state.get("since"),
            "sources": list(state.get("sources") or []),
            "failed_covers": list(failed or []),
        },
    )


def _participants(entry: ConfigEntry) -> list[dict[str, Any]]:
    """The shutters an emergency drives and holds, as configured right now."""
    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        return []
    return [
        s
        for s in shutters
        if isinstance(s, dict)
        and str(s.get(CONF_COVER_ENTITY_ID) or "").strip()
        and emergency_takes_part(entry, s)
    ]


def _stagger(entry: ConfigEntry) -> float:
    """Pause between two commands. Radio protocols swallow ones that collide.

    The global drive gap is skipped on purpose (urgent drives), but sending
    twenty commands in the same millisecond is how some get lost, so a short
    pause stays – the retry below catches what still goes missing.
    """
    try:
        gap = float(entry.options.get(CONF_MIN_DRIVE_GAP, DEFAULT_MIN_DRIVE_GAP) or 0)
    except (TypeError, ValueError):
        gap = 0.0
    return max(0.3, min(gap, 2.0))


def _forget_pending(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any], cover: str
) -> None:
    """Drop what would drive this cover back the way it came.

    A shading flag, a window cycle waiting to restore the old height and a
    drive that waits for a window to close all describe a world before the
    alarm. None of them may fire after it.
    """
    forget_shading_for_cover(data, cover)
    forget_window_cycle(data, cover)
    forget_drive_after_close(hass, entry, data, cover)


async def _drive_open(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict[str, Any]
) -> bool:
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    area_id = str(
        shutter.get(CONF_AREA_UP_ID) or shutter.get(CONF_AREA_DOWN_ID) or ""
    ).strip()
    # Fully open on this shutter's own scale, not "position_open": that one may
    # be a deliberate 80 % (insects, looks). In an emergency the opening is the
    # point. A role that says "keep the height" is ignored for the same reason.
    return await set_cover_position(
        hass,
        entry,
        cover,
        emergency_target(shutter),
        EMERGENCY_REASON,
        tilt_position=get_tilt_for_role(shutter, ROLE_OPEN),
        area_id=area_id or None,
        urgent=True,
    )


async def _open_all(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any]
) -> None:
    """Drive every participating shutter open and start the check behind it."""
    shutters = _participants(entry)
    if not shutters:
        _LOGGER.warning("Emergency open: no shutter takes part")
        return
    pause = _stagger(entry)
    failed: list[str] = []
    for index, shutter in enumerate(shutters):
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        _forget_pending(hass, entry, data, cover)
        if not await _drive_open(hass, entry, shutter):
            failed.append(cover)
        if index < len(shutters) - 1:
            await asyncio.sleep(pause)
    if failed:
        _LOGGER.warning("Emergency open: no command went through for %s", failed)

    previous = data.get("_emergency_task")
    if previous is not None and not previous.done():
        previous.cancel()
    data["_emergency_task"] = hass.async_create_task(_check_and_retry(hass, entry, data))


def _hand_closed_since(
    hass: HomeAssistant, entry: ConfigEntry, cover: str, reached: set[str]
) -> bool:
    """True if somebody took this cover over after it had opened.

    Only then: before it ever arrived, an old manual record just means the
    first command did not get through, and that is what the retry is for.
    """
    if cover not in reached:
        return False
    record = get_position_store(hass, entry.entry_id).get_record(cover)
    return bool(record) and record.get("source") == SOURCE_MANUAL


def _arrived(hass: HomeAssistant, cover: str, target: float) -> bool | None:
    """True/False if the cover can tell, None if it is still on its way."""
    state = hass.states.get(cover)
    if state is None or str(state.state) in ("unavailable", "unknown"):
        return None
    if str(state.state) == "opening":
        return None
    position = get_cover_current_position(hass, cover)
    if position is None:
        return str(state.state) not in ("closed", "closing")
    return abs(position - target) <= POSITION_TOLERANCE_PCT


async def _check_and_retry(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any]
) -> None:
    """Look again after a while and resend to what did not arrive.

    The general drive check is off by default and must not decide whether an
    emergency works. Hand-driven covers are left alone: somebody who shut a
    shutter during the alarm had a reason, and "hand drives stay possible"
    includes not undoing them.
    """
    reached: set[str] = set()
    missing: list[str] = []
    for _ in range(EMERGENCY_RETRIES):
        await asyncio.sleep(EMERGENCY_RETRY_DELAY)
        state = data.get("emergency")
        if not isinstance(state, dict) or not state.get("active"):
            return
        missing = []
        for shutter in _participants(entry):
            cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
            arrived = _arrived(hass, cover, emergency_target(shutter))
            if arrived is None:
                continue
            if arrived:
                reached.add(cover)
                continue
            if _hand_closed_since(hass, entry, cover, reached):
                continue
            missing.append(cover)
            await _drive_open(hass, entry, shutter)
            await asyncio.sleep(_stagger(entry))
        if not missing:
            return
    if missing:
        _LOGGER.warning("Emergency open: still not open after retries: %s", missing)
        state = data.get("emergency")
        if isinstance(state, dict) and state.get("active"):
            _announce(hass, entry, state, failed=missing)


async def async_load_emergency(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Read the latch from disk into the runtime dict. Call this first.

    Not repeated when the runtime dict already holds it (options update path):
    memory is as new as the disk then, every change is written at once.
    """
    data = _runtime(hass, entry)
    if data is None or isinstance(data.get("emergency"), dict):
        return
    stored = await _store(hass, entry).async_load()
    stored = stored if isinstance(stored, dict) else {}
    data["emergency"] = {
        "active": bool(stored.get("active")),
        "since": stored.get("since"),
        "sources": [str(s) for s in (stored.get("sources") or [])],
        "reason": str(stored.get("reason") or ""),
    }
    if data["emergency"]["active"]:
        _LOGGER.warning(
            "Emergency open was active before the restart and stays active "
            "until it is acknowledged"
        )


async def async_trigger_emergency(
    hass: HomeAssistant,
    entry: ConfigEntry,
    *,
    source: str,
    reason: str = "",
    force_drive: bool = False,
) -> None:
    """Latch the emergency and open the shutters.

    A second trigger while it is active only adds its source: re-driving would
    reopen what somebody shut by hand in the meantime. `force_drive` is for the
    explicit "open now" (service, switch), which means it.
    """
    data = _runtime(hass, entry)
    if data is None:
        return
    lock = data.get("_emergency_lock")
    if not isinstance(lock, asyncio.Lock):
        lock = data["_emergency_lock"] = asyncio.Lock()
    async with lock:
        state = data.get("emergency")
        newly = not (isinstance(state, dict) and state.get("active"))
        if newly:
            state = {
                "active": True,
                "since": dt_util.utcnow().isoformat(),
                "sources": [],
                "reason": reason or source,
            }
            _LOGGER.warning("Emergency open triggered by %s", source)
        if source not in state["sources"]:
            state["sources"].append(source)
        # The latch is set before the first command: from here on the
        # automation is held, even for a cover that is driven later.
        data["emergency"] = state
        await _persist(hass, entry, state)
        _announce(hass, entry, state)
        if newly or force_drive:
            await _open_all(hass, entry, data)


async def async_reset_emergency(
    hass: HomeAssistant, entry: ConfigEntry, *, force: bool = False
) -> None:
    """Acknowledge the emergency. Refused while a trigger still reports one."""
    data = _runtime(hass, entry)
    if data is None:
        return
    lock = data.get("_emergency_lock")
    if not isinstance(lock, asyncio.Lock):
        lock = data["_emergency_lock"] = asyncio.Lock()
    async with lock:
        state = data.get("emergency")
        if not (isinstance(state, dict) and state.get("active")):
            return
        if not force:
            still = triggers_active(hass, entry)
            if still:
                raise ServiceValidationError(
                    "Notfallöffnung kann nicht quittiert werden, solange ein "
                    f"Auslöser meldet: {', '.join(still)}. Zum Erzwingen "
                    "force: true setzen."
                )
        task = data.pop("_emergency_task", None)
        if task is not None and not task.done():
            task.cancel()
        data["emergency"] = {**_EMPTY_STATE, "sources": []}
        await _persist(hass, entry, data["emergency"])
        _announce(hass, entry, data["emergency"])
        _LOGGER.warning("Emergency open acknowledged")

    if bool(entry.options.get(CONF_EMERGENCY_RESUME, False)) and hass.services.has_service(
        DOMAIN, "resume_automation"
    ):
        hass.async_create_task(
            hass.services.async_call(DOMAIN, "resume_automation", {}, blocking=False)
        )


async def async_maybe_auto_reset(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Acknowledge by itself once every trigger is back to "clear".

    Only if the option is on, and only if the emergency came from detectors:
    a manual one (service, switch, panel) has no reset signal, whoever opened
    it closes it. Never forced - a trigger that rings again keeps it latched.
    """
    if not bool(entry.options.get(CONF_EMERGENCY_AUTO_RESET, False)):
        return False
    data = _runtime(hass, entry)
    state = data.get("emergency") if data else None
    if not (isinstance(state, dict) and state.get("active")):
        return False
    sources = [str(s) for s in (state.get("sources") or [])]
    if not sources or any(s in _MANUAL_SOURCES for s in sources):
        return False
    if not triggers_clear(hass, entry, sources):
        return False
    try:
        await async_reset_emergency(hass, entry)
    except ServiceValidationError:
        return False
    _LOGGER.info("Emergency open acknowledged automatically: all triggers clear")
    return True


async def async_setup_emergency(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Listen to the trigger entities. Safe to call again after an options change."""
    data = _runtime(hass, entry)
    if data is None:
        return
    await async_load_emergency(hass, entry)

    for unsub in data.get("_emergency_unsubs", []):
        try:
            unsub()
        except Exception:  # pragma: no cover
            pass
    data["_emergency_unsubs"] = []

    entities = trigger_entities(entry)

    @callback
    def _changed(event: Event) -> None:
        new = event.data.get("new_state")
        old = event.data.get("old_state")
        if _is_on(new):
            if not _is_on(old):  # an attribute update or "still ringing" is no news
                hass.async_create_task(
                    async_trigger_emergency(
                        hass, entry, source=new.entity_id, reason="trigger"
                    )
                )
            return
        if _is_clear(new) and emergency_active(hass, entry):
            hass.async_create_task(async_maybe_auto_reset(hass, entry))

    if entities:
        data["_emergency_unsubs"].append(
            async_track_state_change_event(hass, entities, _changed)
        )
        # An alarm that was already ringing when we started sends no event.
        for entity_id in triggers_active(hass, entry):
            hass.async_create_task(
                async_trigger_emergency(
                    hass, entry, source=entity_id, reason="trigger"
                )
            )

    # A latch that outlived a restart (or an options change that just switched
    # on the auto-acknowledge): the alarm may be over by now. If not, say "open"
    # once more, because a shutter may have been offline when it was first
    # said. That part once per Home Assistant run, not per reload - a reload
    # must not reopen what was shut by hand.
    first_run = not hass.data.get(_ASSERTED_KEY)
    hass.data[_ASSERTED_KEY] = True
    if emergency_active(hass, entry):
        hass.async_create_task(_resume_latch(hass, entry, data, assert_open=first_run))


async def _resume_latch(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
    *,
    assert_open: bool,
) -> None:
    if await async_maybe_auto_reset(hass, entry):
        return
    if not assert_open:
        return
    lock = data.get("_emergency_lock")
    if not isinstance(lock, asyncio.Lock):
        lock = data["_emergency_lock"] = asyncio.Lock()
    async with lock:
        if emergency_active(hass, entry):
            await _open_all(hass, entry, data)


@callback
def async_unload_emergency(data: dict[str, Any]) -> None:
    """Stop listening and cancel the running check. Used when unloading."""
    for unsub in data.get("_emergency_unsubs", []):
        try:
            unsub()
        except Exception:  # pragma: no cover
            pass
    data["_emergency_unsubs"] = []
    task = data.pop("_emergency_task", None)
    if task is not None and not task.done():
        task.cancel()


def _first_entry(hass: HomeAssistant) -> ConfigEntry | None:
    for entry_id, data in hass.data.get(DOMAIN, {}).items():
        if isinstance(data, dict) and "shutters" in data:
            entry = hass.config_entries.async_get_entry(entry_id)
            if entry is not None:
                return entry
    return None


@callback
def async_setup_emergency_services(hass: HomeAssistant) -> None:
    """Register emergency_open and emergency_reset (idempotent)."""
    if hass.services.has_service(DOMAIN, SERVICE_EMERGENCY_OPEN):
        return

    async def _open(call: ServiceCall) -> None:
        entry = _first_entry(hass)
        if entry is None:
            raise ServiceValidationError("Shutter Pilot is not set up")
        await async_trigger_emergency(
            hass, entry, source="service", reason="service", force_drive=True
        )

    async def _reset(call: ServiceCall) -> None:
        entry = _first_entry(hass)
        if entry is None:
            raise ServiceValidationError("Shutter Pilot is not set up")
        await async_reset_emergency(
            hass, entry, force=bool(call.data.get("force", False))
        )

    hass.services.async_register(
        DOMAIN, SERVICE_EMERGENCY_OPEN, _open, schema=vol.Schema({})
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_EMERGENCY_RESET,
        _reset,
        schema=vol.Schema({vol.Optional("force", default=False): bool}),
    )
