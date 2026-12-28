"""Shared helper functions for Shutter Pilot."""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, time as dt_time, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import (
    CONF_EMERGENCY_IGNORE,
    EMERGENCY_POSITION,
    EMERGENCY_REASON,
    CONF_UI_MODE,
    UI_MODE_EXPERT,
    UI_MODE_SIMPLE,
    DOMAIN,
    AREA_MODE_NONE,
    AWNING_DUSK_SLOT,
    CONF_AREA_MODE,
    CONF_AREA_SHADE_RELEASE_OPENS,
    CONF_AREA_AZIMUTH_ENABLED,
    CONF_AREA_AZIMUTH_MAX,
    CONF_AREA_AZIMUTH_MIN,
    CONF_AREA_ID,
    CONF_AREAS,
    CONF_AREA_AUTO_ENTITY_ID,
    CONF_AREA_DOWN_ID,
    CONF_AREA_ELEVATION_MAX,
    CONF_AREA_ELEVATION_ENABLED,
    CONF_AREA_ELEVATION_MIN,
    CONF_AREA_ELEVATION_THRESHOLD,
    BOOLEAN_CONDITION_DOMAINS,
    CLOSE_CONDITION_SLOTS,
    FROST_CONDITION_SLOT,
    GUARD_REASON_UNAVAILABLE,
    FORCED_BELOW_SLOTS,
    INVERTED_BY_DEFAULT_SLOTS,
    CONF_AREA_MANUAL_OVERRIDE,
    CONF_AREA_SEASON_FROM,
    CONF_AREA_SEASON_TO,
    CONF_AREA_SHADE_FROM,
    CONF_AREA_SHADE_TO,
    CONF_AREA_SUN_PROTECT_ENABLED,
    CONF_AREA_WE_NO_UP,
    NO_UP_CONDITION_SLOT,
    CONF_SUN_GEOMETRY_OVERRIDE,
    CONF_POSITION_CLOSED_ALT,
    CONF_POSITION_CLOSED_FROST,
    CONF_POSITION_OPEN_FROST,
    ROLE_OPEN_FROST,
    CONF_POSITION_SUN_PROTECT_ALT,
    CONF_POSITION_SUN_PROTECT_ENTITY,
    CONF_SHADING_ENABLED,
    ROLE_CLOSED_ALT,
    ROLE_CLOSED_FROST,
    ROLE_SUN_PROTECT_ALT,
    ROLE_SUN_PROTECT_LEVELS,
    SHADE_LEVELS,
    SHADE_LEVEL_CONDITION_SLOTS,
    CONF_POSITION_SUN_PROTECT_LEVELS,
    CONF_TILT_SUN_PROTECT_LEVELS,
    CONF_KEEP_POSITION_SUN_PROTECT_LEVELS,
    CONF_KEEP_TILT_SUN_PROTECT_LEVELS,
    CONF_AREA_SHADE_LEVEL_HOLD,
    CONF_PRIVACY_ENTITY,
    CONF_PRIVACY_INVERT,
    CONF_PRIVACY2_ENTITY,
    CONF_PRIVACY2_INVERT,
    CONF_POSITION_PRIVACY2,
    CONF_TILT_PRIVACY2,
    CONF_KEEP_POSITION_PRIVACY2,
    CONF_KEEP_TILT_PRIVACY2,
    DEFAULT_POSITION_PRIVACY2,
    DEFAULT_TILT_PRIVACY2,
    ROLE_PRIVACY2,
    BURGLAR_DATA_KEY,
    CONF_POSITION_BURGLAR,
    CONF_TILT_BURGLAR,
    DEFAULT_POSITION_BURGLAR,
    DEFAULT_TILT_BURGLAR,
    ROLE_BURGLAR,
    CONF_POSITION_PRIVACY,
    CONF_TILT_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY,
    CONF_KEEP_TILT_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY_SUN,
    CONF_KEEP_TILT_PRIVACY_SUN,
    CONF_KEEP_POSITION_OPEN_STAGE2,
    CONF_KEEP_TILT_OPEN_STAGE2,
    CONF_POSITION_OPEN_STAGE2,
    CONF_TILT_OPEN_STAGE2,
    ROLE_OPEN_STAGE2,
    ROLE_CLOSED_STAGE2,
    ROLE_ADVENT,
    ROLE_ADVENT_STAY,
    CONF_POSITION_ADVENT,
    CONF_TILT_ADVENT,
    CONF_KEEP_POSITION_ADVENT,
    CONF_KEEP_TILT_ADVENT,
    DEFAULT_POSITION_ADVENT,
    CONF_POSITION_CLOSED_STAGE2,
    CONF_TILT_CLOSED_STAGE2,
    CONF_KEEP_POSITION_CLOSED_STAGE2,
    CONF_KEEP_TILT_CLOSED_STAGE2,
    CONF_POSITION_PRIVACY_SUN,
    CONF_PRIVACY_SUN,
    CONF_TILT_PRIVACY_SUN,
    DEFAULT_TILT_PRIVACY_SUN,
    ROLE_PRIVACY_SUN,
    DEFAULT_POSITION_PRIVACY,
    DEFAULT_TILT_PRIVACY,
    ROLE_PRIVACY,
    DEFAULT_AREA_SHADE_LEVEL_HOLD,
    MAX_AREA_SHADE_HOLD,
    SUN_PROTECT_ALT_CONDITION_SLOT,
    CONF_AREA_UP_ID,
    CONF_BLIND_DRIVE,
    CONF_COVER_ENTITY_ID,
    CONF_MY_POSITION_ENTITY,
    CONF_MY_POSITION_PCT,
    CONF_SHUTTERS,
    DEFAULT_MY_POSITION_PCT,
    MY_POSITION_TOLERANCE_PCT,
    CONF_AWNING_TRACK_ENABLED,
    CONF_AWNING_TRACK_HIGH_ELEV,
    CONF_AWNING_TRACK_HIGH_POS,
    CONF_AWNING_TRACK_LOW_ELEV,
    CONF_AWNING_TRACK_LOW_POS,
    CONF_AWNING_TRACK_STEP,
    CONF_DEVICE_KIND,
    DEFAULT_AWNING_POSITION_OPEN,
    DEFAULT_AWNING_POSITION_SUN_PROTECT,
    DEFAULT_AWNING_TRACK_HIGH_ELEV,
    DEFAULT_AWNING_TRACK_HIGH_POS,
    DEFAULT_AWNING_TRACK_LOW_ELEV,
    DEFAULT_AWNING_TRACK_LOW_POS,
    DEFAULT_AWNING_TRACK_STEP,
    DEFAULT_DEVICE_KIND,
    AWNING_GUARD_STATE_KEY,
    CONF_FROST_LOCK,
    FROST_LOCK_STATE_KEY,
    CONF_KEEP_POSITION_CLOSED,
    CONF_KEEP_POSITION_OPEN,
    CONF_KEEP_POSITION_SUN_PROTECT,
    CONF_KEEP_TILT_CLOSED,
    CONF_KEEP_TILT_OPEN,
    CONF_KEEP_TILT_SUN_PROTECT,
    CONF_TILT_AFTER_POSITION,
    TILT_WAIT_MAX_SEC,
    TILT_WAIT_POLL_SEC,
    TILT_WAIT_TOLERANCE_PCT,
    CONF_AUTOMATION_LOCK_ENTITY,
    CONF_STORM_GUARD,
    KIND_AWNING,
    KIND_SHUTTER,
    KIND_WINDOW,
    GUARDED_KINDS,
    DEFAULT_WINDOW_POSITION_CLOSED,
    DEFAULT_WINDOW_POSITION_OPEN,
    DEFAULT_WINDOW_POSITION_VENT,
    CONF_MASTER_ENTITY_ID,
    CONF_MIN_DRIVE_GAP,
    DEFAULT_MIN_DRIVE_GAP,
    MAX_MIN_DRIVE_GAP,
    CONF_POSITION_CLOSED,
    CONF_POSITION_OPEN,
    CONF_POSITION_SUN_PROTECT,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_SHUTTER_AUTOMATION_ENABLED,
    CONF_SHUTTER_AUTO_ENTITY_ID,
    DEFAULT_POSITION_WHEN_WINDOW_TILTED,
    ROLE_VENTILATION,
    SUN_CONDITION_SLOTS,
    VENT_CONDITION_SLOTS,
    sun_condition_invert_key,
    sun_condition_keys,
    CONF_TILT_CLOSED,
    CONF_TILT_ENABLED,
    CONF_TILT_OPEN,
    CONF_TILT_SUN_PROTECT,
    DEFAULT_AREA_AZIMUTH_MAX,
    DEFAULT_AREA_AZIMUTH_MIN,
    DEFAULT_AREA_ELEVATION_ENABLED,
    DEFAULT_AREA_ELEVATION_MIN,
    DEFAULT_AREA_ELEVATION_THRESHOLD,
    DEFAULT_AREA_MANUAL_OVERRIDE,
    DEFAULT_TILT_CLOSED,
    DEFAULT_TILT_OPEN,
    DEFAULT_TILT_SUN_PROTECT,
    EVENT_COVER_MOVED,
    OVERRIDE_DAILY,
    OVERRIDE_NEXT_ACTION,
    OVERRIDE_PAUSE,
    CONF_AREA_MANUAL_PAUSE,
    DEFAULT_AREA_MANUAL_PAUSE,
    MAX_AREA_MANUAL_PAUSE,
    ROLE_CLOSED,
    ROLE_OPEN,
    ROLE_SUN_PROTECT,
)
from .position_store import (
    SOURCE_AUTOMATION,
    SOURCE_MANUAL,
    ShutterPositionStore,
    get_position_store,
)

_LOGGER = logging.getLogger(__name__)

POSITION_TOLERANCE_PCT = 8.0
AUTOMATION_STATE_GRACE_SEC = 90.0


def register_minute_callback(
    data: dict[str, Any], name: str, callback_fn: Any | None
) -> None:
    """Register (or clear) a callback for the shared minute ticker.

    Scheduler and sun protection both need to run once per minute. Keeping them
    on one ticker avoids duplicate timers and guarantees a stable order after a
    reload, because re-registering under the same name replaces the old entry.
    """
    callbacks = data.setdefault("_minute_callbacks", {})
    if callback_fn is None:
        callbacks.pop(name, None)
    else:
        callbacks[name] = callback_fn


def is_system_enabled(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """True if the global Shutter Pilot master switch is on."""
    domain_data = hass.data.get(DOMAIN)
    if not isinstance(domain_data, dict) or entry.entry_id not in domain_data:
        return True
    data = domain_data.get(entry.entry_id, {})
    if not isinstance(data, dict):
        return True
    if "master_enabled" in data:
        return bool(data.get("master_enabled"))

    entity_id = str(entry.options.get(CONF_MASTER_ENTITY_ID) or "").strip()
    if not entity_id:
        return True
    state = hass.states.get(entity_id)
    if not state:
        return True
    return str(state.state).lower() in ("on", "true", "1")


def is_auto_enabled(hass: HomeAssistant, entry: ConfigEntry, area: dict) -> bool:
    """True if automation is enabled for this area."""
    if not is_system_enabled(hass, entry):
        return False

    area_id = str(area.get(CONF_AREA_ID) or "")
    domain_data = hass.data.get(DOMAIN)
    if not isinstance(domain_data, dict) or entry.entry_id not in domain_data:
        _LOGGER.debug("is_auto_enabled: no runtime data for %s – returning False (fail-safe)", area_id)
        return False
    data = domain_data.get(entry.entry_id, {})
    if not isinstance(data, dict):
        return False

    auto_modes = data.get("auto_modes", {})
    if isinstance(auto_modes, dict) and area_id in auto_modes:
        return bool(auto_modes.get(area_id))

    entity_id = str(area.get(CONF_AREA_AUTO_ENTITY_ID) or "").strip()
    if not entity_id:
        return True
    state = hass.states.get(entity_id)
    if not state:
        _LOGGER.debug("is_auto_enabled: switch entity %s not found – returning False (fail-safe)", entity_id)
        return False
    return str(state.state).lower() in ("on", "true", "1")


def is_shutter_automation_enabled(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict
) -> bool:
    """True if automated driving is allowed for this single shutter.

    Third level below master switch and area switch. Unlike those two this one
    fails *open*: an unknown state must not stop a shutter, because the usual
    case is a shutter that was never switched off at all. Manual paths
    (services, dashboard buttons) never ask this.
    """
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    domain_data = hass.data.get(DOMAIN)
    if isinstance(domain_data, dict):
        data = domain_data.get(entry.entry_id, {})
        if isinstance(data, dict) and cover:
            runtime = data.get("shutter_automation", {})
            if isinstance(runtime, dict) and cover in runtime:
                return bool(runtime.get(cover))

    entity_id = str(shutter.get(CONF_SHUTTER_AUTO_ENTITY_ID) or "").strip()
    if entity_id:
        state = hass.states.get(entity_id)
        if state is not None and str(state.state).lower() in ("on", "off", "true", "false", "1", "0"):
            return str(state.state).lower() in ("on", "true", "1")

    return bool(shutter.get(CONF_SHUTTER_AUTOMATION_ENABLED, True))


def is_shutter_locked(hass: HomeAssistant, shutter: dict) -> bool:
    """True while this cover's lock entity says "on".

    Fails open like the shutter switch: an entity that is missing or reports
    unavailable must not stop the automation, the usual case is a lock that
    was never configured.
    """
    entity_id = str(shutter.get(CONF_AUTOMATION_LOCK_ENTITY) or "").strip()
    if not entity_id:
        return False
    state = hass.states.get(entity_id)
    return state is not None and str(state.state).lower() in ("on", "true", "1")


_MEDIA_PLAYER_ON = ("playing", "paused", "idle", "buffering")


def _privacy_entity_on(
    hass: HomeAssistant, shutter: dict[str, Any], key: str, invert_key: str
) -> bool:
    """One privacy entity says "occupied".

    Fails open like the lock entity: a missing or unavailable entity must not
    hold the shutter, the usual case is a feature that was never configured.
    "Invert" turns the meaning round for a sensor that reads "free".
    """
    entity_id = str(shutter.get(key) or "").strip()
    if not entity_id or not is_shutter(shutter):
        return False
    state = hass.states.get(entity_id)
    if state is None or str(state.state).lower() in ("unavailable", "unknown"):
        return False
    value = str(state.state).lower()
    on = value in ("on", "true", "1", "home", "occupied")
    if entity_id.startswith("media_player."):
        # A TV that shows something reports "playing", "paused" or "idle",
        # hardly ever "on" – the glare case would never trigger otherwise.
        # Only for media players: elsewhere "idle" means something else.
        on = on or value in _MEDIA_PLAYER_ON
    return on != bool(shutter.get(invert_key, False))


def privacy2_active(hass: HomeAssistant, shutter: dict[str, Any]) -> bool:
    """True while the second, stronger privacy stage is on."""
    return _privacy_entity_on(hass, shutter, CONF_PRIVACY2_ENTITY, CONF_PRIVACY2_INVERT)


def burglar_active(hass: HomeAssistant, shutter: dict[str, Any]) -> bool:
    """True while the burglar protection holds this shutter, see burglar.py."""
    state = hass.data.get(BURGLAR_DATA_KEY)
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    return isinstance(state, dict) and bool(cover) and cover in state["covers"]


def privacy_active(hass: HomeAssistant, shutter: dict[str, Any]) -> bool:
    """True while either privacy stage or the burglar protection holds this shutter."""
    return (
        _privacy_entity_on(hass, shutter, CONF_PRIVACY_ENTITY, CONF_PRIVACY_INVERT)
        or privacy2_active(hass, shutter)
        or burglar_active(hass, shutter)
    )


def privacy_role(
    hass: HomeAssistant,
    shutter: dict[str, Any],
    area: dict[str, Any] | None,
) -> str:
    """Which privacy position applies now: second stage, plain, or "sun in front".

    The burglar protection outranks everything, the second stage both others.

    The second stands for a glare problem (TV on, sun on the screen): same
    privacy, other slat angle. Only the sun's geometry is asked – height and
    compass direction of the shading config – not the shading conditions, the
    season or the clock window, which describe the household and not the sun.
    """
    if burglar_active(hass, shutter):
        return ROLE_BURGLAR
    if privacy2_active(hass, shutter):
        return ROLE_PRIVACY2
    if not shutter.get(CONF_PRIVACY_SUN, False) or area is None:
        return ROLE_PRIVACY
    elevation, azimuth = get_sun_angles(hass)
    if elevation is None:
        return ROLE_PRIVACY
    geo = resolve_shading_config(area, shutter)
    if sun_protect_conditions_met(elevation, azimuth, geo):
        return ROLE_PRIVACY_SUN
    return ROLE_PRIVACY


def privacy_hand_moved(data: dict[str, Any], cover: str, record: dict[str, Any]) -> bool:
    """True if somebody moved the cover since the privacy drive.

    `hand` carries the answer across a restart, the clock values do not.
    """
    return bool(record.get("hand")) or (
        data.get("_hand_moved_at", {}).get(cover, float("-inf")) > record["at"]
    )


def privacy_hold_tilt(
    hass: HomeAssistant,
    data: dict[str, Any],
    shutter: dict[str, Any],
    cover: str,
    tilt: float | None,
) -> float | None:
    """The slat angle an automatic close may send while privacy holds.

    The height still closes, the slats stay at the privacy angle, and the angle
    of the close is kept for when privacy ends (Claus, simon42 #280). Slats
    moved by hand since the privacy drive are not held.
    """
    held: dict[str, tuple[float, float]] = data.setdefault("_privacy_held_tilt", {})
    record = data.get("_privacy", {}).get(cover)
    own = None
    if (
        tilt is not None
        and record is not None
        and privacy_active(hass, shutter)
        and not privacy_hand_moved(data, cover, record)
    ):
        own = get_tilt_for_role(shutter, record.get("role", ROLE_PRIVACY))
    if own is None:
        held.pop(cover, None)
        return tilt
    held[cover] = (tilt, time.monotonic())
    return own


def forget_privacy_held_tilt(data: dict[str, Any], cover: str) -> None:
    """A drive somebody asked for replaces the angle that was waiting."""
    data.get("_privacy_held_tilt", {}).pop(cover, None)


def note_privacy_missed_up(data: dict[str, Any], cover: str) -> None:
    """An opening drive was held back by privacy - catch it up when it ends."""
    data.setdefault("_privacy_missed_up", set()).add(cover)


def note_privacy_superseded(data: dict[str, Any], cover: str) -> None:
    """A newer decision (evening close, service) outlives the privacy.

    Its end then restores nothing. The drive cannot be recognised by the height:
    privacy and "closed" are often the same number (Claus, simon42 #276). An
    opening held back before this is void as well.
    """
    data.setdefault("_privacy_superseded", set()).add(cover)
    data.get("_privacy_missed_up", set()).discard(cover)


def has_storm_guard(shutter: dict) -> bool:
    """True for a venetian blind that opted in to the wind protection.

    Not has_guard(): that one is asked at about fifteen places that lift the
    lock-out protection, block the group services and clamp targets for awnings
    and roof windows. A blind joining it would take all of that along.
    """
    return is_shutter(shutter) and bool(shutter.get(CONF_STORM_GUARD, False))


def only_storm_guarded(shutters: list[Any]) -> list[Any]:
    """The blinds the wind protection watches."""
    return [s for s in shutters if isinstance(s, dict) and has_storm_guard(s)]


def has_frost_lock(shutter: dict) -> bool:
    """True for a shutter that opted in to the frost lock.

    Shutters only, like has_storm_guard(): awnings and roof windows have their
    own ice protection, and sharing this flag would hand them a second one.
    """
    return is_shutter(shutter) and bool(shutter.get(CONF_FROST_LOCK, False))


def only_frost_locked(shutters: list[Any]) -> list[Any]:
    """The shutters the frost lock watches."""
    return [s for s in shutters if isinstance(s, dict) and has_frost_lock(s)]


def frost_barred(hass: HomeAssistant, entry: ConfigEntry, shutter: dict) -> bool:
    """True while the frost lock holds this shutter's automatic drives."""
    if not has_frost_lock(shutter):
        return False
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not cover or not isinstance(data, dict):
        return False
    states = data.get(FROST_LOCK_STATE_KEY)
    if not isinstance(states, dict):
        return False
    return bool((states.get(cover) or {}).get("barred"))


def storm_barred(hass: HomeAssistant, entry: ConfigEntry, shutter: dict) -> bool:
    """True while the wind protection holds this blind (alarm, lockout, dead sensor)."""
    if not has_storm_guard(shutter):
        return False
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not cover or not isinstance(data, dict):
        return False
    states = data.get(AWNING_GUARD_STATE_KEY)
    if not isinstance(states, dict):
        return False
    return bool((states.get(cover) or {}).get("barred"))


def emergency_active(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """True while an emergency open is latched (smoke alarm, panic button).

    Reads the runtime dict only. The latch itself lives in emergency.py, which
    also persists it - this module must not import that one, it needs us.
    """
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not isinstance(data, dict):
        return False
    state = data.get("emergency")
    return isinstance(state, dict) and bool(state.get("active"))


def emergency_ignored(entry: ConfigEntry, shutter: dict[str, Any]) -> bool:
    """True if this shutter opted out of the emergency open.

    Only its own tick counts, there is none per area. Off by default: the
    reason for the feature is that nothing stays shut by accident.
    """
    return bool(shutter.get(CONF_EMERGENCY_IGNORE, False))


def emergency_takes_part(entry: ConfigEntry, shutter: dict[str, Any]) -> bool:
    """True for a cover the emergency open drives and holds.

    Shutters only, asked positively like everywhere else: an awning must not
    extend in a fire and a roof window rests shut (see rest_role()).
    """
    return is_shutter(shutter) and not emergency_ignored(entry, shutter)


def emergency_target(shutter: dict[str, Any]) -> float:
    """Fully open for this shutter, on its own scale.

    Not position_open: that one may be a deliberate 80 %. The direction does
    come from it, though - a cover whose scale runs the other way (open = 0,
    closed = 100) is opened towards 0, or the "open" command would shut it.
    """
    opened = get_position_for_role(shutter, ROLE_OPEN)
    closed = get_position_for_role(shutter, ROLE_CLOSED)
    return 0.0 if opened < closed else EMERGENCY_POSITION


def emergency_held(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict[str, Any]
) -> bool:
    """True while an emergency holds this cover's *automatic* drives."""
    return emergency_active(hass, entry) and emergency_takes_part(entry, shutter)


def shutter_held(hass: HomeAssistant, entry: ConfigEntry, shutter: dict) -> bool:
    """True if the lock entity, wind protection, frost lock or an emergency holds this cover.

    Separate from is_shutter_automation_enabled() on purpose: that one is
    patched by name in the existing tests, and the drive paths keep calling it
    exactly as before - the hold is one more question next to it.
    """
    return (
        is_shutter_locked(hass, shutter)
        or storm_barred(hass, entry, shutter)
        or frost_barred(hass, entry, shutter)
        or emergency_held(hass, entry, shutter)
    )


def automation_allowed(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict
) -> bool:
    """May the automation start a drive for this cover right now?

    The shutter switch, the lock entity and the wind protection, in one
    question. Asked where a drive *starts* (schedule, brightness, shading,
    ventilation, window contact) and nowhere else: hand drives never ask, and
    neither does the wind protection's own forced drive - a lock must not keep
    a blind in the storm.
    """
    return is_shutter_automation_enabled(
        hass, entry, shutter
    ) and not shutter_held(hass, entry, shutter)


def is_sun_protect_enabled(
    hass: HomeAssistant, entry: ConfigEntry, area: dict
) -> bool:
    """True if shading may run for this area right now.

    Deliberately *not* folded into is_auto_enabled(): shading and the schedule
    are two different questions. A cool week means "no shading", it does not
    mean "leave the shutters shut all day" – switching the area's automation
    off to stop the shading was the only workaround, and it stopped everything.

    Same order as everywhere else in this integration: runtime value first,
    then the switch entity, then the stored config. The stored value is only
    the starting point; once the switch exists it decides, or flipping it in
    Home Assistant would be lost on the next reload.

    """
    if not bool(area.get(CONF_AREA_SUN_PROTECT_ENABLED, False)):
        return False

    area_id = str(area.get(CONF_AREA_ID) or "")
    domain_data = hass.data.get(DOMAIN)
    if isinstance(domain_data, dict):
        data = domain_data.get(entry.entry_id, {})
        if isinstance(data, dict):
            modes = data.get("sun_protect_modes", {})
            if isinstance(modes, dict) and area_id in modes:
                return bool(modes.get(area_id))

    # The switch publishes its state into the runtime data above the moment it
    # is added, so reaching this point means the switch platform has not come
    # up (yet). Shading then runs as configured rather than staying off: a
    # feature that silently stops working is far harder to place than one that
    # ignores a switch nobody has touched.
    return True


def is_awning(shutter: dict[str, Any]) -> bool:
    """True if this entry is an awning rather than a shutter.

    Both live in the same list. Everything that works per cover entity –
    verification, the position store, the drive gap, manual override, the
    duplicate check – therefore keeps working without knowing the difference.
    Only the paths that drive *roles an awning does not have* ask this.
    """
    return device_kind(shutter) == KIND_AWNING


def device_kind(shutter: dict[str, Any]) -> str:
    """The configured kind, with the missing key meaning "shutter"."""
    return str(shutter.get(CONF_DEVICE_KIND) or DEFAULT_DEVICE_KIND).strip()


def is_window(shutter: dict[str, Any]) -> bool:
    """True if this entry is a roof window."""
    return device_kind(shutter) == KIND_WINDOW


def is_shutter(shutter: dict[str, Any]) -> bool:
    """True only for an actual shutter.

    Asked positively on purpose. `not is_awning()` was the old test, and it
    answers "yes" for every kind invented afterwards – a roof window would
    have been driven by the evening schedule and pulled shut by the window
    contact logic without a single line changing. Same lesson as the `else`
    branches in 2.16.0: what has to be listed is what takes part, not what
    does not.
    """
    return device_kind(shutter) == KIND_SHUTTER


def has_guard(shutter: dict[str, Any]) -> bool:
    """True for the kinds the wind/rain/frost protection applies to."""
    return device_kind(shutter) in GUARDED_KINDS


def rest_role(shutter: dict[str, Any]) -> str:
    """Where this kind of device belongs when nothing is asking for it.

    A shutter and an awning rest at `position_open` – open, or retracted. A
    roof window rests shut, because an open window is the state that costs
    something. Two callers ask the same question for different reasons and
    must get the same answer:

    * the protection, when it drives to safety, and
    * the shading, when it releases a cover it was holding.

    Getting the second one wrong is not cosmetic: releasing a roof window to
    `position_open` throws it wide open the moment the room cools down.
    """
    return ROLE_CLOSED if is_window(shutter) else ROLE_OPEN


def only_shutters(shutters: list[Any]) -> list[Any]:
    """Keep just the shutters from a list of covers about to be driven.

    Filtering here rather than with a `continue` inside the drive loop is on
    purpose: a `continue` skips the bookkeeping that follows it as well, which
    is how a shutter stayed marked "raised today" in 2.10.0 and was left down
    the next morning.
    """
    return [s for s in shutters if isinstance(s, dict) and is_shutter(s)]


def find_shutter_by_cover(entry: ConfigEntry, entity_id: str) -> dict[str, Any] | None:
    """The configured entry for one cover entity, or None.

    Looked up rather than passed along: set_cover_position() has a dozen
    callers and only one of them – the drive itself – needs the configuration.
    Duplicate entries are barred at save time (2.11.1), so the first hit is the
    only hit.
    """
    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        return None
    wanted = str(entity_id or "").strip()
    for shutter in shutters:
        if isinstance(shutter, dict) and str(
            shutter.get(CONF_COVER_ENTITY_ID) or ""
        ).strip() == wanted:
            return shutter
    return None


def only_awnings(shutters: list[Any]) -> list[Any]:
    """Return just the awnings, in configuration order."""
    return [s for s in shutters if isinstance(s, dict) and is_awning(s)]


def only_windows(shutters: list[Any]) -> list[Any]:
    """Return just the roof windows, in configuration order."""
    return [s for s in shutters if isinstance(s, dict) and is_window(s)]


def only_guarded(shutters: list[Any]) -> list[Any]:
    """Everything the protection watches – awnings and roof windows."""
    return [s for s in shutters if isinstance(s, dict) and has_guard(s)]


def get_elevation_bounds(area: dict) -> tuple[float, float]:
    """Return (min, max) elevation for sun protection range."""
    elev_max = area.get(CONF_AREA_ELEVATION_MAX)
    elev_min = area.get(CONF_AREA_ELEVATION_MIN)
    if elev_max is None:
        elev_max = area.get(CONF_AREA_ELEVATION_THRESHOLD, DEFAULT_AREA_ELEVATION_THRESHOLD)
    if elev_min is None:
        try:
            elev_min = max(DEFAULT_AREA_ELEVATION_MIN, float(elev_max) - 3.0)
        except (TypeError, ValueError):
            elev_min = DEFAULT_AREA_ELEVATION_MIN
    try:
        e_min = float(elev_min)
        e_max = float(elev_max)
    except (TypeError, ValueError):
        e_min = DEFAULT_AREA_ELEVATION_MIN
        e_max = float(DEFAULT_AREA_ELEVATION_THRESHOLD)
    if e_min > e_max:
        e_min, e_max = e_max, e_min
    return e_min, e_max


def elevation_used(area: dict) -> bool:
    """Whether this configuration consults the sun's height at all."""
    return bool(area.get(CONF_AREA_ELEVATION_ENABLED, DEFAULT_AREA_ELEVATION_ENABLED))


def elevation_in_sun_protect_range(elevation: float, area: dict) -> bool:
    """True when sun elevation is within the configured protection window.

    Switched off, the height never blocks: whoever has a brightness sensor per
    window wants that sensor to decide, not a range they had to guess.
    """
    if not elevation_used(area):
        return True
    e_min, e_max = get_elevation_bounds(area)
    return e_min <= elevation <= e_max


def get_azimuth_bounds(area: dict) -> tuple[float, float]:
    """Return (min, max) azimuth for the windows of this area, in degrees."""
    try:
        a_min = float(area.get(CONF_AREA_AZIMUTH_MIN, DEFAULT_AREA_AZIMUTH_MIN))
    except (TypeError, ValueError):
        a_min = DEFAULT_AREA_AZIMUTH_MIN
    try:
        a_max = float(area.get(CONF_AREA_AZIMUTH_MAX, DEFAULT_AREA_AZIMUTH_MAX))
    except (TypeError, ValueError):
        a_max = DEFAULT_AREA_AZIMUTH_MAX
    return a_min % 360.0, a_max % 360.0


def azimuth_in_sun_protect_range(azimuth: float | None, area: dict) -> bool:
    """True when the sun stands in front of this area's windows.

    Ranges may wrap around north (e.g. 300°–60° for a north-facing room), which
    is why this is not a plain min <= x <= max comparison. If the azimuth check
    is switched off the answer is always True, preserving legacy behaviour.
    """
    if not bool(area.get(CONF_AREA_AZIMUTH_ENABLED, False)):
        return True
    if azimuth is None:
        # Without a reading we must not block shading – fail open.
        return True
    a_min, a_max = get_azimuth_bounds(area)
    az = float(azimuth) % 360.0
    if a_min == a_max:
        return True
    if a_min < a_max:
        return a_min <= az <= a_max
    return az >= a_min or az <= a_max


def sun_protect_conditions_met(
    elevation: float | None, azimuth: float | None, area: dict
) -> bool:
    """True when both elevation and compass direction call for shading."""
    if elevation is None:
        # No sun data at all. With the height switched off nothing here needs
        # it, so a missing sun entity must not block on its own.
        if elevation_used(area):
            return False
    elif not elevation_in_sun_protect_range(elevation, area):
        return False
    return azimuth_in_sun_protect_range(azimuth, area)


def _warn_useless_hysteresis(
    memory: dict[str, Any],
    slot: str,
    entity_id: str,
    on_above: float,
    off_below: float,
    inverted: bool,
) -> None:
    """Say out loud that the two thresholds are the wrong way round.

    The pair is a switch-on point with a release point below it, not a range.
    Entering 40 and 130 for an azimuth reads like "between 40° and 130°", but
    the release point is simply clamped away and the condition degenerates to
    "azimuth >= 40" – true from morning until night, from the wrong side of the
    house included. That used to happen without a single line anywhere. Warn
    once per slot; the evaluation runs every minute.
    """
    warned_key = f"{slot}!hysteresis_warned"
    if memory.get(warned_key):
        return
    memory[warned_key] = True
    _LOGGER.warning(
        "Shading condition %s (%s): 'release' %.10g lies on the wrong side of "
        "'shade' %.10g and is ignored – the condition now means '%s %.10g'. "
        "These two are a switch-on point plus a release point below it, not a "
        "range. For a range of compass directions use the window direction "
        "setting instead.",
        slot,
        entity_id,
        off_below,
        on_above,
        "<=" if inverted else ">=",
        on_above,
    )


def numeric_inverted(cfg: dict[str, Any], slot: str) -> bool:
    """Whether a slot's numeric branch compares "colder / darker than".

    Frost, ice and the frost lock always do – see FORCED_BELOW_SLOTS; a flag
    unticked in an older version is no longer read there. Everything else
    follows the stored flag, falling back to the per-slot default. Shared by
    the evaluation and the export, so the export cannot describe a direction
    the evaluation does not use.
    """
    if slot in FORCED_BELOW_SLOTS:
        return True
    stored = cfg.get(sun_condition_invert_key(slot))
    return bool(stored if stored is not None else slot in INVERTED_BY_DEFAULT_SLOTS)


def _slot_reading(
    hass: HomeAssistant,
    area: dict[str, Any],
    slot: str,
    memory: dict[str, bool],
) -> bool | None:
    """Read one condition slot's raw comparison, or None if it cannot be judged.

    None covers every "unusable" case – no entity configured, the entity is
    dead, its state is text without a configured state list, or a numeric
    threshold was never entered. None carries no safety meaning of its own:
    deciding what "cannot judge" means is strictly the caller's job, and the
    three callers below answer it three different, deliberately different
    ways:

      sun_extra_conditions_met() -> None means "does not block"  (fail open)
      _own_slot_met()            -> None means "does not apply"  (fail closed)
      guard_slot_danger()        -> None means "assume danger"   (fail danger)

    Do not add a fourth caller that lets a None default silently borrow one
    of the three above – decide, in that caller, what "cannot judge" means
    for it, the same way the three below do.

    An on/off entity answers directly – see BOOLEAN_CONDITION_DOMAINS, which
    covers helpers too, not just binary sensors. A numeric sensor becomes
    satisfied at `on_above` and stays satisfied until it drops below
    `off_below`, so a passing cloud does not make the shutters bounce. The
    "invert" flag applies to every branch, not only the numeric one – a
    binary_sensor or a state list can be wired the wrong way round just as
    easily as a number, and a slot with no way to say "this sensor's 'on'
    means the opposite" would misread that sensor silently forever.

    The per-slot default (INVERTED_BY_DEFAULT_SLOTS, frost and ice) only
    applies to the numeric branch, never to a boolean or a state list: it
    exists because a raw number is ambiguous about which side of the
    threshold is dangerous, and frost genuinely needs "colder than" instead
    of "warmer than". A boolean sensor carries no such ambiguity – its "on"
    is whatever the user's own device already calls the affirmative state,
    the same convention every other boolean slot in this module uses, frost
    and ice included. Defaulting a boolean frost/ice sensor to inverted would
    silently flip a plain "on = cold" contact sensor to mean the opposite.
    """
    entity_key, on_key, off_key, states_key = sun_condition_keys(slot)
    entity_id = str(area.get(entity_key) or "").strip()
    if not entity_id:
        return None

    state = hass.states.get(entity_id)
    if state is None or state.state in ("unknown", "unavailable"):
        _LOGGER.debug("Sun condition %s: %s unavailable", slot, entity_id)
        return None

    invert_stored = area.get(sun_condition_invert_key(slot))

    # A list of allowed states wins: that covers weather entities and scrape
    # sensors whose state is text like "sunny" or "bewölkt".
    allowed = area.get(states_key)
    if isinstance(allowed, str):
        allowed = [p.strip() for p in allowed.split(",")]
    if isinstance(allowed, (list, tuple)) and any(str(x).strip() for x in allowed):
        wanted = {str(x).strip().lower() for x in allowed if str(x).strip()}
        met = str(state.state).strip().lower() in wanted
        met = (not met) if invert_stored else met
        memory[slot] = met
        return met

    if entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
        met = str(state.state).lower() in ("on", "true", "1")
        met = (not met) if invert_stored else met
        memory[slot] = met
        return met

    inverted = numeric_inverted(area, slot)

    try:
        value = float(state.state)
    except (TypeError, ValueError):
        # Text state without a configured state list. Previously this passed
        # silently, so a scrape sensor looked configured but did nothing.
        _LOGGER.warning(
            "Sun condition %s: %s reports the non-numeric state %r. Configure "
            "the allowed states for this condition, otherwise it is ignored.",
            slot,
            entity_id,
            state.state,
        )
        return None

    try:
        on_above = float(area.get(on_key))
    except (TypeError, ValueError):
        # Threshold not configured – the sensor alone cannot decide anything.
        return None

    try:
        off_below = float(area.get(off_key))
    except (TypeError, ValueError):
        off_below = on_above

    # Frost protection asks "colder than", everything else "warmer / brighter
    # than". Inverting mirrors the hysteresis too, otherwise the release
    # threshold would sit on the wrong side of the switch-on point.
    if inverted:
        if off_below < on_above:
            _warn_useless_hysteresis(memory, slot, entity_id, on_above, off_below, True)
            off_below = on_above
        met = value <= (off_below if memory.get(slot) else on_above)
        memory[slot] = met
        return met

    if off_below > on_above:
        _warn_useless_hysteresis(memory, slot, entity_id, on_above, off_below, False)
        off_below = on_above

    if memory.get(slot):
        met = value >= off_below
    else:
        met = value >= on_above
    memory[slot] = met
    return met


def _condition_slot_met(
    hass: HomeAssistant,
    area: dict[str, Any],
    slot: str,
    memory: dict[str, bool],
) -> bool:
    """Evaluate one extra shading condition. Unreadable never blocks shading."""
    reading = _slot_reading(hass, area, slot, memory)
    return True if reading is None else reading


def shade_sensor_missing(hass: HomeAssistant, cfg: dict[str, Any]) -> bool:
    """True if one of the shading conditions has a sensor delivering nothing."""
    for slot in SUN_CONDITION_SLOTS:
        entity_id = str(cfg.get(sun_condition_keys(slot)[0]) or "").strip()
        if not entity_id:
            continue
        state = hass.states.get(entity_id)
        if state is None or state.state in ("unknown", "unavailable"):
            return True
    return False


def no_up_condition_cleared(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True only if the "do not open" condition is readable and says no.

    Stricter than "does not block": a dead sensor must not trigger the opening
    it held back a moment ago.
    """
    area_id = str(area.get(CONF_AREA_ID) or "")
    reading = _slot_reading(
        hass, area, NO_UP_CONDITION_SLOT, condition_memory(data, area_id)
    )
    return reading is False


def sun_extra_conditions_met(
    hass: HomeAssistant,
    area: dict[str, Any],
    data: dict[str, Any],
    cover_entity_id: str | None = None,
) -> bool:
    """True when every configured extra condition for shading is satisfied.

    Pass the cover id when evaluating a merged per-shutter config, so each
    window keeps its own hysteresis state.
    """
    area_id = str(area.get(CONF_AREA_ID) or "")
    memory = condition_memory(data, area_id, cover_entity_id)
    for slot in SUN_CONDITION_SLOTS:
        if not _condition_slot_met(hass, area, slot, memory):
            return False
    return True


def close_condition_met(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True when the area's conditions for a partial evening close apply.

    Same evaluation as the shading conditions, own slots. Two of them, and
    both have to hold – "the day was warm" alone is rarely the whole rule,
    "and somebody is home" is the other half.

    Without any configured entity this is False, so nothing changes for anyone
    who has not set it up – unlike the shading conditions, where an unset
    condition must not block.
    """
    configured = False
    for slot in CLOSE_CONDITION_SLOTS:
        entity_key = sun_condition_keys(slot)[0]
        if not str(area.get(entity_key) or "").strip():
            continue
        configured = True
        if not _own_slot_met(hass, area, data, slot):
            return False
    return configured


def frost_condition_met(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True when the area's frost condition applies.

    Same evaluation as the shading conditions, own slot, and fail closed like
    close_condition_met: without a configured entity nothing changes.
    """
    return _own_slot_met(hass, area, data, FROST_CONDITION_SLOT)


def vent_conditions_met(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True when every configured ventilation condition holds.

    All conditions are ANDed, which is what was asked for ("switch on AND
    warmer than 24"). Fail closed like the other own slots: with nothing
    configured this never triggers, so nobody gets surprise movements.
    """
    configured = False
    for slot in VENT_CONDITION_SLOTS:
        entity_key = sun_condition_keys(slot)[0]
        if not str(area.get(entity_key) or "").strip():
            continue
        configured = True
        if not _own_slot_met(hass, area, data, slot):
            return False
    return configured


def no_up_condition_blocks(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True while a configured condition forbids the automated opening.

    "Whatever my holiday helper says" was the request, in four variants
    (school holidays, leave, public holiday, a weekend away), so this is a
    condition slot rather than a fourth set of times. It reads exactly what
    every other slot reads: an on/off helper, a schedule, a number with
    hysteresis, or a list of allowed states.

    _own_slot_met() carries the right polarity without inventing a fourth one:
    unset means no block, and an unreadable sensor means no block either. The
    other way round a broken sensor would leave every shutter down until
    somebody noticed – and a shutter that stays shut cannot be worked around
    from inside the room.

    Only opening is blocked. Closing keeps running, or an evening under a
    holiday flag would leave the house wide open to the street.
    """
    return _own_slot_met(hass, area, data, NO_UP_CONDITION_SLOT)


def awning_dusk_condition_met(
    hass: HomeAssistant, shutter: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True when this awning's own "get dark, retract" condition holds.

    Lives on the shutter, not an area, so the memory key is the cover entity
    rather than an area id - unlike _own_slot_met(), which would otherwise
    read shutter.get(CONF_AREA_ID) as "" and pool every awning without a real
    one into the same hysteresis bucket. Fail closed like every other own
    slot: not configured or unreadable means it does not apply, so a dead
    sensor never retracts an awning nobody asked to move.
    """
    entity_key = sun_condition_keys(AWNING_DUSK_SLOT)[0]
    if not str(shutter.get(entity_key) or "").strip():
        return False
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    reading = _slot_reading(
        hass, shutter, AWNING_DUSK_SLOT, condition_memory(data, "dusk", cover)
    )
    return False if reading is None else reading


def weekend_blocks_up(
    hass: HomeAssistant | None, area: dict[str, Any], now: datetime | None = None
) -> bool:
    """True if this area must not open automatically today because it is a weekend.

    Rides on is_weekend_schedule(), so a configured workday sensor decides and
    the same tick covers holidays and school breaks. Imported here rather than
    at module level: schedule_times imports nothing from helpers today, and
    keeping it that way is cheaper than untangling a cycle later.
    """
    if not bool(area.get(CONF_AREA_WE_NO_UP, False)):
        return False
    from .schedule_times import is_weekend_schedule

    return is_weekend_schedule(hass, area, now or dt_util.as_local(dt_util.now()))


def automated_up_blocked(
    hass: HomeAssistant,
    area: dict[str, Any],
    data: dict[str, Any],
    now: datetime | None = None,
) -> str | None:
    """Reason the automated opening of this whole area is off today, or None.

    One call for both gates, so the scheduler, the brightness mode and its
    deadline cannot drift apart – the deadline was added last and is exactly
    the kind of second path that forgets a check.
    """
    if weekend_blocks_up(hass, area, now):
        return "weekend"
    if no_up_condition_blocks(hass, area, data):
        return "condition"
    return None


def shading_would_open_cover(
    hass: HomeAssistant, shutter: dict[str, Any], target: float
) -> bool:
    """True if driving to `target` would *open* this cover rather than shade it.

    Shading and opening are the same service call with a different number, so
    a shutter still closed for the night is driven "up to 50%" by a rule that
    was written to bring one down from 100%. Whether that is wanted is a
    matter of taste – hence the option – but the code cannot tell the two
    apart by the number alone, only by where the cover stands right now.

    Uses the tracked position, so a radio cover without feedback is judged by
    what was last sent to it rather than skipped.
    """
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not cover:
        return False
    current = get_tracked_position(hass, shutter, cover)
    if current is None:
        # Nothing known about this cover. Shading has always run in that case
        # and blocking it here would silently disable the feature for anyone
        # whose covers report nothing – fail open.
        return False
    pos_open = get_position_for_role(shutter, ROLE_OPEN)
    pos_closed = get_position_for_role(shutter, ROLE_CLOSED)
    if pos_open >= pos_closed:
        return current < target - POSITION_TOLERANCE_PCT
    return current > target + POSITION_TOLERANCE_PCT


def _own_slot_met(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any], slot: str
) -> bool:
    """Evaluate a single named condition slot, unset meaning "does not apply".

    The shading conditions fail open – a dead sensor must never keep the
    shutters up. Here the safe answer is the opposite one: an unreadable sensor
    must not leave every shutter standing part way open all night. Reads via
    _slot_reading(), not _condition_slot_met() – the latter's None-fallback is
    shading's fail-open answer, and would leak the wrong polarity in here.
    """
    entity_key = sun_condition_keys(slot)[0]
    if not str(area.get(entity_key) or "").strip():
        return False
    area_id = str(area.get(CONF_AREA_ID) or "")
    reading = _slot_reading(hass, area, slot, condition_memory(data, area_id))
    return False if reading is None else reading


def guard_slot_danger(
    hass: HomeAssistant,
    config: dict[str, Any],
    data: dict[str, Any],
    slot: str,
    cover_entity_id: str,
) -> tuple[bool, str]:
    """Evaluate one awning protection slot. True means "do not extend".

    This is a third polarity, and that is why it cannot borrow either of the
    existing two. The shading conditions fail *open*, because a dead sensor
    must never keep a shutter down. The close, frost and ventilation slots fail
    *closed*, and count "not configured" as not met. Neither is right here:

      not configured  -> no protection was asked for, the awning may go out
      configured, dead -> nobody knows what the wind is doing, it stays in

    Returns the danger flag and a short reason for the log, the panel and the
    export – "it is blocked" without saying by what is the report that starts
    the forum thread rather than ending it.

    Reads via _slot_reading(), not _condition_slot_met(): the latter's
    None-fallback is shading's fail-open answer, and a live-but-unreadable
    guard sensor (state present, but text without a state list, or a
    threshold field left empty) must land here, not slip through as a
    silent "no danger" – that is exactly the leak that let a forgotten
    threshold on a live sensor look configured and correct.
    """
    entity_key = sun_condition_keys(slot)[0]
    entity_id = str(config.get(entity_key) or "").strip()
    if not entity_id:
        return False, ""

    memory = condition_memory(data, f"guard|{slot}", cover_entity_id)
    reading = _slot_reading(hass, config, slot, memory)
    if reading is None:
        return True, GUARD_REASON_UNAVAILABLE
    return reading, slot


def shade_release_opens(area: dict[str, Any]) -> bool:
    """True if the end of the shading day should drive the cover open.

    Without a schedule this is not an option but the only way back: nothing
    else will ever move the shutter again, so it would stand at the shading
    height for good. The stored flag still wins where it is set – an area with
    a schedule keeps the 2.14 behaviour unless its owner asked for otherwise.
    """
    if bool(area.get(CONF_AREA_SHADE_RELEASE_OPENS, False)):
        return True
    return str(area.get(CONF_AREA_MODE) or "") == AREA_MODE_NONE


def season_allows_shading(area: dict[str, Any], now: datetime | None = None) -> bool:
    """True if today lies inside the configured shading season.

    Months are inclusive and may wrap across the turn of the year, so 10 to 3
    means October through March. Same wrap-around idea as the azimuth range.
    Unset means all year round.
    """
    try:
        start = int(area.get(CONF_AREA_SEASON_FROM) or 0)
        end = int(area.get(CONF_AREA_SEASON_TO) or 0)
    except (TypeError, ValueError):
        return True
    if not (1 <= start <= 12) or not (1 <= end <= 12):
        return True

    month = (now or datetime.now()).month
    if start <= end:
        return start <= month <= end
    return month >= start or month <= end


def shading_time_window_ok(
    config: dict[str, Any], now: datetime | None = None
) -> bool:
    """True if the clock allows shading right now.

    Elevation, azimuth, conditions and season all describe the sun. This one
    describes the household: "not before nine during the school holidays, the
    room has to stay dark". Both bounds are optional, so "only from 09:00" is
    a valid setting on its own.

    Fails **open** in every unusable case – no value, unparsable, or the two
    bounds the wrong way round. Shading blocking itself because a time field
    holds nonsense would be the worst of the three possible outcomes: the room
    heats up and nothing says why.
    """
    raw_from = str(config.get(CONF_AREA_SHADE_FROM) or "").strip()
    raw_to = str(config.get(CONF_AREA_SHADE_TO) or "").strip()
    if not raw_from and not raw_to:
        return True

    def _bound(raw: str) -> Any:
        """Strictly "HH:MM", or nothing.

        Deliberately not parse_time(): that one falls back to 06:00 when it
        cannot read the value, which here would invent a boundary nobody typed
        and block shading every morning – a setting that looks like one thing
        and does another, which is the fault this project keeps digging out.
        """
        if not raw:
            return None
        parts = raw.split(":")
        try:
            hour, minute = int(parts[0]), int(parts[1])
        except (ValueError, IndexError):
            _LOGGER.warning(
                "Shading window: %r is not a time of day (expected HH:MM) – "
                "the bound is ignored.",
                raw,
            )
            return None
        if not (0 <= hour <= 23 and 0 <= minute <= 59):
            _LOGGER.warning("Shading window: %r is not a valid time – ignored.", raw)
            return None
        return dt_time(hour, minute)

    moment = (now or dt_util.now()).time()
    start = _bound(raw_from)
    end = _bound(raw_to)
    if start is None and end is None:
        return True

    if start is not None and end is not None and start > end:
        # No wrap across midnight on purpose – see the comment in const.py.
        _LOGGER.warning(
            "Shading window %s–%s ends before it starts. A window across "
            "midnight is not supported (the sun does not shine at night); the "
            "window is ignored and shading runs all day.",
            raw_from,
            raw_to,
        )
        return True

    if start is not None and moment < start:
        return False
    if end is not None and moment > end:
        return False
    return True


def resolve_sun_geometry(
    area: dict[str, Any], shutter: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Merge area and shutter shading geometry into one config dict.

    A room can have windows facing different directions, so elevation and
    azimuth may be overridden per shutter. Returning a merged dict keeps
    get_elevation_bounds(), get_azimuth_bounds() and sun_protect_conditions_met()
    working unchanged – they simply read from the merged config.

    The list below is the whole contract: a geometry key the form offers per
    shutter but that is missing here is stored, shown and silently ignored.
    That is what happened to the elevation switch when it arrived in 2.10.1.
    """
    if not shutter or not bool(shutter.get(CONF_SUN_GEOMETRY_OVERRIDE, False)):
        return area

    merged = dict(area)
    for key in (
        CONF_AREA_ELEVATION_ENABLED,
        CONF_AREA_ELEVATION_MIN,
        CONF_AREA_ELEVATION_MAX,
        CONF_AREA_AZIMUTH_ENABLED,
        CONF_AREA_AZIMUTH_MIN,
        CONF_AREA_AZIMUTH_MAX,
    ):
        if shutter.get(key) is not None:
            merged[key] = shutter[key]
    # A per-shutter elevation replaces the legacy single threshold as well,
    # otherwise get_elevation_bounds() would fall back to the area value.
    # Only *then*, though: ticking the override without filling in the two
    # sliders used to drop the area's threshold and fall back to the built-in
    # default, so an area set to 25° silently shaded between 1° and 4° – which
    # is never. The tick alone must not change where the sun protection sits.
    if (
        shutter.get(CONF_AREA_ELEVATION_MIN) is not None
        or shutter.get(CONF_AREA_ELEVATION_MAX) is not None
    ):
        merged.pop(CONF_AREA_ELEVATION_THRESHOLD, None)
    return merged


def resolve_shading_config(
    area: dict[str, Any], shutter: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Merge area and shutter shading settings into one config dict.

    Geometry follows the existing all-or-nothing override switch. The extra
    conditions fall back **per slot**: a slot with an entity set on the shutter
    replaces that slot completely, an empty one keeps the area's value.

    That way the default lives in the area and only the exception sits on the
    window – a brightness sensor per window, while the weather condition stays
    configured once for the whole area.
    """
    merged = resolve_sun_geometry(area, shutter)
    if not shutter:
        return merged

    # The clock window falls back per key, like the condition slots and unlike
    # the geometry: the request it exists for ("the child's room stays dark
    # until nine") is always about one window, and tying it to the geometry
    # tick would force an unrelated setting on whoever wants it.
    for key in (CONF_AREA_SHADE_FROM, CONF_AREA_SHADE_TO):
        if str(shutter.get(key) or "").strip():
            if merged is area:
                merged = dict(area)
            merged[key] = shutter[key]

    overridden: list[str] = []
    for slot in SUN_CONDITION_SLOTS:
        entity_key, on_key, off_key, states_key = sun_condition_keys(slot)
        if not str(shutter.get(entity_key) or "").strip():
            continue
        if merged is area:
            merged = dict(area)
        for key in (entity_key, on_key, off_key, states_key, sun_condition_invert_key(slot)):
            merged[key] = shutter.get(key)
        overridden.append(slot)

    if overridden:
        _LOGGER.debug(
            "Shutter %s overrides condition slots %s",
            shutter.get(CONF_COVER_ENTITY_ID),
            ", ".join(overridden),
        )
    return merged


def condition_memory(
    data: dict[str, Any], area_id: str, cover_entity_id: str | None = None
) -> dict[str, bool]:
    """Hysteresis memory for one area, or for one cover inside it.

    Two windows of the same area can watch different sensors, so they must not
    share a hysteresis state – otherwise one window's cloud would release the
    other one's shading.
    """
    key = f"{area_id}|{cover_entity_id}" if cover_entity_id else area_id
    return data.setdefault("sun_cond_state", {}).setdefault(key, {})


def is_cover_sun_protected(data: dict[str, Any], cover_entity_id: str) -> bool:
    """True if shading currently holds this specific cover."""
    covers = data.get("sun_protect_covers")
    return isinstance(covers, set) and cover_entity_id in covers


def set_cover_sun_protected(
    data: dict[str, Any], cover_entity_id: str, active: bool
) -> None:
    """Track shading per cover, so windows facing different ways act apart."""
    covers = data.setdefault("sun_protect_covers", set())
    if active:
        covers.add(cover_entity_id)
    else:
        covers.discard(cover_entity_id)


def get_sun_condition_status(
    hass: HomeAssistant, area: dict[str, Any]
) -> list[dict[str, Any]]:
    """Per-slot status of the extra shading conditions, for the dashboard."""
    out: list[dict[str, Any]] = []
    for slot in SUN_CONDITION_SLOTS:
        entity_key, on_key, _off_key, states_key = sun_condition_keys(slot)
        entity_id = str(area.get(entity_key) or "").strip()
        if not entity_id:
            continue
        state = hass.states.get(entity_id)
        out.append(
            {
                "slot": slot,
                "entity_id": entity_id,
                "state": state.state if state else None,
                "on_above": area.get(on_key),
                "states": area.get(states_key),
                "available": state is not None
                and state.state not in ("unknown", "unavailable"),
            }
        )
    return out


def is_sun_protect_active(data: dict[str, Any], area_id: str) -> bool:
    """Runtime flag: sun protection currently active for an area."""
    active = data.get("sun_protect_active", {})
    if not isinstance(active, dict):
        return False
    return bool(active.get(area_id))


def set_sun_protect_active(data: dict[str, Any], area_id: str, active: bool) -> None:
    """Update runtime sun protection state for dashboard and skip logic."""
    state = data.setdefault("sun_protect_active", {})
    if active:
        state[area_id] = True
    else:
        state.pop(area_id, None)


_ROLE_POSITION_KEYS = {
    ROLE_OPEN: (CONF_POSITION_OPEN, 100),
    ROLE_OPEN_STAGE2: (CONF_POSITION_OPEN_STAGE2, 100),
    ROLE_CLOSED_STAGE2: (CONF_POSITION_CLOSED_STAGE2, 0),
    ROLE_ADVENT: (CONF_POSITION_ADVENT, DEFAULT_POSITION_ADVENT),
    ROLE_CLOSED: (CONF_POSITION_CLOSED, 0),
    ROLE_SUN_PROTECT: (CONF_POSITION_SUN_PROTECT, 50),
    # Ventilation deliberately reuses the tilted-window position instead of
    # introducing a fourth setting users would have to fill in twice.
    ROLE_VENTILATION: (
        CONF_POSITION_WHEN_WINDOW_TILTED,
        DEFAULT_POSITION_WHEN_WINDOW_TILTED,
    ),
    ROLE_CLOSED_ALT: (CONF_POSITION_CLOSED_ALT, 50),
    ROLE_CLOSED_FROST: (CONF_POSITION_CLOSED_FROST, 10),
    ROLE_OPEN_FROST: (CONF_POSITION_OPEN_FROST, 80),
    ROLE_SUN_PROTECT_ALT: (CONF_POSITION_SUN_PROTECT_ALT, 30),
    ROLE_PRIVACY: (CONF_POSITION_PRIVACY, DEFAULT_POSITION_PRIVACY),
    ROLE_PRIVACY_SUN: (CONF_POSITION_PRIVACY_SUN, DEFAULT_POSITION_PRIVACY),
    ROLE_PRIVACY2: (CONF_POSITION_PRIVACY2, DEFAULT_POSITION_PRIVACY2),
    ROLE_BURGLAR: (CONF_POSITION_BURGLAR, DEFAULT_POSITION_BURGLAR),
    **{
        role: (key, 50)
        for role, key in zip(ROLE_SUN_PROTECT_LEVELS, CONF_POSITION_SUN_PROTECT_LEVELS)
    },
}


def _has_partial_close_position(shutter: dict[str, Any], key: str) -> bool:
    """True if this shutter defines a usable partial closing position."""
    raw = shutter.get(key)
    if raw is None or str(raw).strip() == "":
        return False
    try:
        float(raw)
    except (TypeError, ValueError):
        return False
    return True


def has_alt_close_position(shutter: dict[str, Any]) -> bool:
    """True if this shutter defines a partial closing position."""
    return _has_partial_close_position(shutter, CONF_POSITION_CLOSED_ALT)


def has_frost_close_position(shutter: dict[str, Any]) -> bool:
    """True if this shutter defines a frost-protection closing position."""
    return _has_partial_close_position(shutter, CONF_POSITION_CLOSED_FROST)


def has_frost_open_position(shutter: dict[str, Any]) -> bool:
    """True if this shutter defines a frost-protection opening position."""
    return _has_partial_close_position(shutter, CONF_POSITION_OPEN_FROST)


def find_area(entry: ConfigEntry, area_id: Any) -> dict[str, Any] | None:
    """The area config with this id, or None."""
    wanted = str(area_id or "").strip()
    areas = entry.options.get(CONF_AREAS, [])
    if not wanted or not isinstance(areas, list):
        return None
    return next(
        (
            a
            for a in areas
            if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "").strip() == wanted
        ),
        None,
    )


def frost_opening_applies(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict[str, Any], data: dict[str, Any]
) -> bool:
    """Frost would stop this shutter short of the top right now.

    For the drives that are not an ordinary opening but would still run the
    blind into its box (second opening stage, insect guard): they hold back
    while the frost opening position applies.
    """
    area = find_area(entry, shutter.get(CONF_AREA_UP_ID))
    return resolve_open_role(hass, area, shutter, data) == ROLE_OPEN_FROST


def resolve_open_role(
    hass: HomeAssistant,
    area: dict[str, Any] | None,
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> str:
    """Pick how far this shutter opens: fully, or frost-safe.

    The counterpart of resolve_close_role() and the same area condition
    (MartyBr, simon42 #268): a floor-length door that runs all the way into
    its box can freeze up there under snow, so in frost it stops short. The
    area is the one that drives the shutter *up*.
    """
    if area is None or not has_frost_open_position(shutter):
        return ROLE_OPEN
    if frost_condition_met(hass, area, data):
        return ROLE_OPEN_FROST
    return ROLE_OPEN


def resolve_close_role(
    hass: HomeAssistant,
    area: dict[str, Any] | None,
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> str:
    """Pick how far this shutter closes: fully, partially, or frost-safe.

    Shared by the scheduler and the brightness mode so both close the same way.
    Frost wins over the mild-evening position: protection beats comfort.
    """
    if burglar_active(hass, shutter):
        # "Closed" may be a frost, mild-evening or Advent position with a gap -
        # not while the house is locked. What the evening wanted is caught up
        # when the protection ends (privacy.py).
        data.setdefault("_burglar_close", set()).add(
            str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        )
        return ROLE_BURGLAR
    if area is None:
        return ROLE_CLOSED
    if has_frost_close_position(shutter) and frost_condition_met(hass, area, data):
        return ROLE_CLOSED_FROST
    # Advent before the mild evening: decoration first, the partial or full
    # close comes later - advent_role() returns None once that time has come.
    from .advent import advent_role  # late: advent imports helpers

    advent = advent_role(hass, area, shutter)
    if advent is not None:
        return advent
    if has_alt_close_position(shutter) and close_condition_met(hass, area, data):
        return ROLE_CLOSED_ALT
    return ROLE_CLOSED


def has_alt_shade_position(shutter: dict[str, Any]) -> bool:
    """True if this shutter defines a second shading position."""
    return _has_partial_close_position(shutter, CONF_POSITION_SUN_PROTECT_ALT)


def shade_alt_condition_met(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True when the area's condition for the second shading position holds.

    Fail closed like the close and frost slots: nothing configured means the
    ordinary shading position, which is what every existing setup expects.
    """
    return _own_slot_met(hass, area, data, SUN_PROTECT_ALT_CONDITION_SLOT)


def has_shade_level(shutter: dict[str, Any], level: int) -> bool:
    """True if this shutter defines shading level 1..3 (a height or "unchanged")."""
    idx = level - 1
    if _has_partial_close_position(shutter, CONF_POSITION_SUN_PROTECT_LEVELS[idx]):
        return True
    return position_kept(shutter, ROLE_SUN_PROTECT_LEVELS[idx])


def shade_level_hold_seconds(area: dict[str, Any]) -> float:
    try:
        minutes = float(
            area.get(CONF_AREA_SHADE_LEVEL_HOLD, DEFAULT_AREA_SHADE_LEVEL_HOLD) or 0
        )
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(minutes, MAX_AREA_SHADE_HOLD)) * 60.0


def slot_is_numeric(area: dict[str, Any], slot: str) -> bool:
    """True when the slot compares a number (brightness, temperature).

    Same split as _slot_reading(): a state list or an on/off domain is a
    plain yes/no, everything else is a value with thresholds.
    """
    entity_key, _on, _off, states_key = sun_condition_keys(slot)
    entity_id = str(area.get(entity_key) or "").strip()
    if not entity_id or entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
        return False
    allowed = area.get(states_key)
    if isinstance(allowed, str):
        allowed = [p.strip() for p in allowed.split(",")]
    if isinstance(allowed, (list, tuple)) and any(str(x).strip() for x in allowed):
        return False
    return True


def resolve_shade_level(
    hass: HomeAssistant,
    area: dict[str, Any],
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> int:
    """The shading level (0 = ordinary shading) that holds for this shutter now.

    The highest level whose condition holds wins. With a hold time a level that
    just dropped out stays for that long, so a cloud at 2.000 lx does not make
    the blind chase between two positions every few minutes. The hold only
    smooths a measured value: a level behind a switch ("TV on") is a plain
    yes/no and ends the moment the switch does.
    """
    candidate = 0
    for level in reversed(SHADE_LEVELS):
        if has_shade_level(shutter, level) and _own_slot_met(
            hass, area, data, SHADE_LEVEL_CONDITION_SLOTS[level - 1]
        ):
            candidate = level
            break
    hold = shade_level_hold_seconds(area)
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if hold <= 0 or not cover:
        return candidate
    memory: dict[str, tuple[int, float]] = data.setdefault("_shade_level_hold", {})
    now = time.monotonic()
    held = memory.get(cover)
    if held is not None and held[0] > candidate and has_shade_level(shutter, held[0]):
        level, stamp = held
        slot = SHADE_LEVEL_CONDITION_SLOTS[level - 1]
        if _own_slot_met(hass, area, data, slot):
            memory[cover] = (level, now)
            return level
        if slot_is_numeric(area, slot) and now - stamp < hold:
            return level
    if candidate:
        memory[cover] = (candidate, now)
    else:
        memory.pop(cover, None)
    return candidate


def resolve_shade_role(
    hass: HomeAssistant,
    area: dict[str, Any] | None,
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> str:
    """Pick which shading position this shutter uses: a level, the second, or the plain one."""
    if area is None:
        return ROLE_SUN_PROTECT
    level = resolve_shade_level(hass, area, shutter, data)
    if level:
        return ROLE_SUN_PROTECT_LEVELS[level - 1]
    if has_alt_shade_position(shutter) and shade_alt_condition_met(hass, area, data):
        return ROLE_SUN_PROTECT_ALT
    return ROLE_SUN_PROTECT


def shade_position_from_entity(
    hass: HomeAssistant, shutter: dict[str, Any]
) -> float | None:
    """The shading position dictated by a helper entity, or None.

    Wins over both fixed positions when it is readable and inside 0–100. An
    unreadable or nonsensical value returns None rather than a guess: falling
    back to the configured position keeps shading running, and a shading run
    that stops because a template blinked would be the worse failure.
    """
    entity_id = str(shutter.get(CONF_POSITION_SUN_PROTECT_ENTITY) or "").strip()
    if not entity_id:
        return None
    state = hass.states.get(entity_id)
    if state is None or state.state in ("unknown", "unavailable"):
        _LOGGER.debug(
            "Shading position entity %s unreadable – using the configured position",
            entity_id,
        )
        return None
    try:
        value = float(state.state)
    except (TypeError, ValueError):
        _LOGGER.warning(
            "Shading position entity %s reports %r, which is not a number – "
            "using the configured position.",
            entity_id,
            state.state,
        )
        return None
    if not 0.0 <= value <= 100.0:
        _LOGGER.warning(
            "Shading position entity %s reports %.10g, outside 0–100 – "
            "using the configured position.",
            entity_id,
            value,
        )
        return None
    return value


def resolve_shade_position(
    hass: HomeAssistant,
    area: dict[str, Any] | None,
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> tuple[float, str]:
    """The shading position for this shutter right now, plus how it was picked.

    Three sources, most specific first: a helper entity, the second position
    behind its condition, the ordinary one. The reason travels with the number
    because it is what the export has to print – "50 %" alone never told
    anybody why it was not 25.
    """
    from_entity = shade_position_from_entity(hass, shutter)
    if from_entity is not None:
        return from_entity, "entity"
    role = resolve_shade_role(hass, area, shutter, data)
    return get_position_for_role(shutter, role), role


def manual_shade_target(
    hass: HomeAssistant,
    area: dict[str, Any] | None,
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> tuple[float | None, float | None]:
    """Height and slat angle a requested "sun protection" drive goes to.

    One answer for the group service and the dashboard button: the button used
    to send the plain shading position, ignoring the second one, the levels and
    the helper entity (Alfe-66, GitHub #10).
    """
    position, why = resolve_shade_position(hass, area, shutter, data)
    if why in (ROLE_SUN_PROTECT, *ROLE_SUN_PROTECT_LEVELS) and position_kept(
        shutter, why
    ):
        position = None
    tilt_role = why if why in ROLE_SUN_PROTECT_LEVELS else ROLE_SUN_PROTECT
    return position, get_tilt_for_role(shutter, tilt_role)


def shading_enabled(shutter: dict[str, Any]) -> bool:
    """True if this shutter takes part in the shading of its area.

    A separate answer from the automation switch on purpose: switching that off
    also stops the morning opening, so the window that must never be shaded
    stops being driven at all. Missing means yes.
    """
    return bool(shutter.get(CONF_SHADING_ENABLED, True))

_ROLE_TILT_KEYS = {
    ROLE_OPEN: (CONF_TILT_OPEN, DEFAULT_TILT_OPEN),
    ROLE_OPEN_STAGE2: (CONF_TILT_OPEN_STAGE2, DEFAULT_TILT_OPEN),
    ROLE_CLOSED_STAGE2: (CONF_TILT_CLOSED_STAGE2, DEFAULT_TILT_CLOSED),
    ROLE_ADVENT: (CONF_TILT_ADVENT, DEFAULT_TILT_CLOSED),
    ROLE_CLOSED: (CONF_TILT_CLOSED, DEFAULT_TILT_CLOSED),
    ROLE_SUN_PROTECT: (CONF_TILT_SUN_PROTECT, DEFAULT_TILT_SUN_PROTECT),
    ROLE_VENTILATION: (CONF_TILT_SUN_PROTECT, DEFAULT_TILT_SUN_PROTECT),
    ROLE_CLOSED_ALT: (CONF_TILT_CLOSED, DEFAULT_TILT_CLOSED),
    ROLE_CLOSED_FROST: (CONF_TILT_CLOSED, DEFAULT_TILT_CLOSED),
    # Frost changes how far the blind goes up, not the slat angle.
    ROLE_OPEN_FROST: (CONF_TILT_OPEN, DEFAULT_TILT_OPEN),
    # The second shading position is still shading: same slat angle.
    ROLE_SUN_PROTECT_ALT: (CONF_TILT_SUN_PROTECT, DEFAULT_TILT_SUN_PROTECT),
    ROLE_PRIVACY: (CONF_TILT_PRIVACY, DEFAULT_TILT_PRIVACY),
    ROLE_PRIVACY_SUN: (CONF_TILT_PRIVACY_SUN, DEFAULT_TILT_PRIVACY_SUN),
    ROLE_PRIVACY2: (CONF_TILT_PRIVACY2, DEFAULT_TILT_PRIVACY2),
    ROLE_BURGLAR: (CONF_TILT_BURGLAR, DEFAULT_TILT_BURGLAR),
    # Eine Stufe ohne eigenen Winkel faehrt den der normalen Beschattung; siehe
    # get_tilt_for_role().
    **{
        role: (key, DEFAULT_TILT_SUN_PROTECT)
        for role, key in zip(ROLE_SUN_PROTECT_LEVELS, CONF_TILT_SUN_PROTECT_LEVELS)
    },
}


# An awning reads the same two roles with the opposite meaning: at rest it is
# retracted, shading extends it. Only the *fallbacks* differ – a stored value
# always wins, which is what lets one form serve both.
_AWNING_ROLE_FALLBACK = {
    ROLE_OPEN: DEFAULT_AWNING_POSITION_OPEN,
    ROLE_SUN_PROTECT: DEFAULT_AWNING_POSITION_SUN_PROTECT,
}
# A roof window counts like a shutter – 0 is shut – but the role the
# conditions drive to is an airing gap, not a shading height.
_WINDOW_ROLE_FALLBACK = {
    ROLE_OPEN: DEFAULT_WINDOW_POSITION_OPEN,
    ROLE_CLOSED: DEFAULT_WINDOW_POSITION_CLOSED,
    ROLE_SUN_PROTECT: DEFAULT_WINDOW_POSITION_VENT,
}


def get_position_for_role(shutter: dict[str, Any], role: str) -> float:
    """Return the configured cover position for open/closed/sun_protect."""
    key, fallback = _ROLE_POSITION_KEYS.get(role, (CONF_POSITION_OPEN, 100))
    if is_awning(shutter):
        fallback = _AWNING_ROLE_FALLBACK.get(role, fallback)
    elif is_window(shutter):
        fallback = _WINDOW_ROLE_FALLBACK.get(role, fallback)
    try:
        return float(shutter.get(key, fallback))
    except (TypeError, ValueError):
        return float(fallback)


def awning_tracks_sun(shutter: dict[str, Any]) -> bool:
    """True when this awning extends further as the sun sinks."""
    return is_awning(shutter) and bool(shutter.get(CONF_AWNING_TRACK_ENABLED, False))


def awning_shade_position(shutter: dict[str, Any], elevation: float | None) -> float:
    """Extension for the current sun height.

    A high sun is shaded by a short projection; the same table needs the full
    one in the late afternoon. Two anchor points with a straight line between
    them – the physically exact answer is `depth + height / tan(elevation)`,
    but that needs the mounting height, and a rule nobody can fill in correctly
    is worse than one that is a few percent off.

    Falls back to the plain shading position whenever tracking is off, the sun
    is unknown, or the two anchors are not a usable range.
    """
    plain = get_position_for_role(shutter, ROLE_SUN_PROTECT)
    if not awning_tracks_sun(shutter) or elevation is None:
        return plain

    def _num(key: str, fallback: float) -> float:
        try:
            value = shutter.get(key)
            return fallback if value is None or str(value).strip() == "" else float(value)
        except (TypeError, ValueError):
            return fallback

    high_e = _num(CONF_AWNING_TRACK_HIGH_ELEV, DEFAULT_AWNING_TRACK_HIGH_ELEV)
    high_p = _num(CONF_AWNING_TRACK_HIGH_POS, DEFAULT_AWNING_TRACK_HIGH_POS)
    low_e = _num(CONF_AWNING_TRACK_LOW_ELEV, DEFAULT_AWNING_TRACK_LOW_ELEV)
    low_p = _num(CONF_AWNING_TRACK_LOW_POS, DEFAULT_AWNING_TRACK_LOW_POS)

    if high_e <= low_e:
        # Anchors the wrong way round or identical: no line can be drawn
        # through them. Same decision as the useless-hysteresis clamp – say so
        # and fall back to the plain position rather than inventing one.
        _LOGGER.warning(
            "Awning %s: the high anchor (%.10g°) must lie above the low one "
            "(%.10g°) – sun tracking ignored, extending to %d%%.",
            shutter.get(CONF_COVER_ENTITY_ID),
            high_e,
            low_e,
            int(plain),
        )
        return plain

    if elevation >= high_e:
        return max(0.0, min(100.0, high_p))
    if elevation <= low_e:
        return max(0.0, min(100.0, low_p))
    share = (elevation - low_e) / (high_e - low_e)
    return max(0.0, min(100.0, low_p + (high_p - low_p) * share))


def awning_track_step(shutter: dict[str, Any]) -> float:
    """Smallest change worth driving for, in percent.

    Without it the motor runs a few percent every single minute, which wears
    out a fabric drive and is the fastest way to make somebody switch the whole
    feature off again.
    """
    try:
        value = shutter.get(CONF_AWNING_TRACK_STEP)
        step = DEFAULT_AWNING_TRACK_STEP if value is None or str(value).strip() == "" else float(value)
    except (TypeError, ValueError):
        step = DEFAULT_AWNING_TRACK_STEP
    return max(1.0, min(100.0, step))


_ROLE_KEEP_POSITION_KEYS = {
    ROLE_OPEN: CONF_KEEP_POSITION_OPEN,
    ROLE_OPEN_STAGE2: CONF_KEEP_POSITION_OPEN_STAGE2,
    ROLE_CLOSED_STAGE2: CONF_KEEP_POSITION_CLOSED_STAGE2,
    ROLE_ADVENT: CONF_KEEP_POSITION_ADVENT,
    ROLE_CLOSED: CONF_KEEP_POSITION_CLOSED,
    ROLE_SUN_PROTECT: CONF_KEEP_POSITION_SUN_PROTECT,
    ROLE_PRIVACY: CONF_KEEP_POSITION_PRIVACY,
    ROLE_PRIVACY_SUN: CONF_KEEP_POSITION_PRIVACY_SUN,
    ROLE_PRIVACY2: CONF_KEEP_POSITION_PRIVACY2,
    **dict(zip(ROLE_SUN_PROTECT_LEVELS, CONF_KEEP_POSITION_SUN_PROTECT_LEVELS)),
}
# Follows _ROLE_TILT_KEYS: the roles that read the closed angle also read its
# "unchanged" flag, so the evening drive and the frost position agree.
_ROLE_KEEP_TILT_KEYS = {
    ROLE_OPEN: CONF_KEEP_TILT_OPEN,
    ROLE_OPEN_STAGE2: CONF_KEEP_TILT_OPEN_STAGE2,
    ROLE_CLOSED_STAGE2: CONF_KEEP_TILT_CLOSED_STAGE2,
    ROLE_ADVENT: CONF_KEEP_TILT_ADVENT,
    ROLE_CLOSED: CONF_KEEP_TILT_CLOSED,
    ROLE_CLOSED_ALT: CONF_KEEP_TILT_CLOSED,
    ROLE_CLOSED_FROST: CONF_KEEP_TILT_CLOSED,
    ROLE_OPEN_FROST: CONF_KEEP_TILT_OPEN,
    ROLE_SUN_PROTECT: CONF_KEEP_TILT_SUN_PROTECT,
    ROLE_VENTILATION: CONF_KEEP_TILT_SUN_PROTECT,
    ROLE_SUN_PROTECT_ALT: CONF_KEEP_TILT_SUN_PROTECT,
    ROLE_PRIVACY: CONF_KEEP_TILT_PRIVACY,
    ROLE_PRIVACY_SUN: CONF_KEEP_TILT_PRIVACY_SUN,
    ROLE_PRIVACY2: CONF_KEEP_TILT_PRIVACY2,
    **dict(zip(ROLE_SUN_PROTECT_LEVELS, CONF_KEEP_TILT_SUN_PROTECT_LEVELS)),
}


def position_kept(shutter: dict[str, Any], role: str) -> bool:
    """True if this role is set to "leave the height where it is".

    Only for a shutter that has slats: without an angle to send there would be
    nothing left to drive, and a stray leftover flag must not turn the role
    into a no-op.
    """
    key = _ROLE_KEEP_POSITION_KEYS.get(role)
    if not (key and is_shutter(shutter) and shutter.get(key, False)):
        return False
    if shutter.get(CONF_TILT_ENABLED, False):
        return True
    # The one exception: a TV that only needs the shutter when the sun is on
    # the screen. Plain privacy then leaves the height alone and the sun
    # position does the driving – it has a height of its own to send.
    return (
        role == ROLE_PRIVACY
        and bool(shutter.get(CONF_PRIVACY_SUN, False))
        and not shutter.get(CONF_KEEP_POSITION_PRIVACY_SUN, False)
    )


def role_position(shutter: dict[str, Any], role: str) -> float | None:
    """The height to drive to for a role, or None for "leave it where it is".

    get_position_for_role() stays the number every decision reads; this is the
    one the *drive* asks, at the places that actually send the command.
    """
    # "Not at all in the evening": nothing to drive, the late close follows.
    if role == ROLE_ADVENT_STAY or position_kept(shutter, role):
        return None
    return get_position_for_role(shutter, role)


def get_tilt_for_role(shutter: dict[str, Any], role: str) -> float | None:
    """Return the slat angle for a role, or None when tilt is not used.

    None also means "leave the angle alone" for a role the owner marked
    unchanged - every caller already treats None as "send no angle".
    """
    if role == ROLE_ADVENT_STAY or not bool(shutter.get(CONF_TILT_ENABLED, False)):
        return None
    keep_key = _ROLE_KEEP_TILT_KEYS.get(role)
    if keep_key and shutter.get(keep_key, False):
        return None
    key, fallback = _ROLE_TILT_KEYS.get(role, (CONF_TILT_OPEN, DEFAULT_TILT_OPEN))
    if role in ROLE_SUN_PROTECT_LEVELS and str(shutter.get(key) if shutter.get(key) is not None else "").strip() == "":
        key, fallback = _ROLE_TILT_KEYS[ROLE_SUN_PROTECT]
    try:
        value = float(shutter.get(key, fallback))
    except (TypeError, ValueError):
        return float(fallback)
    return max(0.0, min(100.0, value))


def filter_shutters_by_area(
    shutters: list, area_id: str, use_up: bool, shutters_only: bool = False
) -> list:
    """Filter shutters by area_up_id or area_down_id.

    Every kind is in by default because the group services are pressed buttons
    – "close_group" on an awning means "retract it" and on a roof window "shut
    it", and refusing either would be surprising. The schedule passes
    shutters_only=True instead: it drives open and closed roles by the clock,
    and neither an awning nor a roof window belongs in a schedule.

    Named the way round it is on purpose. It used to be `include_awnings`, and
    that name stopped describing the filter the moment a third kind existed –
    the same class of contract as the key tuple in resolve_sun_geometry().
    """
    key = CONF_AREA_UP_ID if use_up else CONF_AREA_DOWN_ID
    picked = [s for s in shutters if str(s.get(key) or "").strip() == area_id]
    return only_shutters(picked) if shutters_only else picked


def get_cover_current_position(hass: HomeAssistant, entity_id: str) -> float | None:
    """Return cover current_position (0..100) if available."""
    try:
        st = hass.states.get(entity_id)
        attrs = (st.attributes or {}) if st else {}
        cur = attrs.get("current_position")
        if cur is None:
            return None
        return float(cur)
    except (TypeError, ValueError):
        return None


def positions_differ_significantly(
    a: float, b: float, tolerance: float = POSITION_TOLERANCE_PCT
) -> bool:
    """True if two positions differ by more than tolerance percent."""
    return abs(a - b) > tolerance


def _position_near(value: float, target: float, tolerance: float = POSITION_TOLERANCE_PCT) -> bool:
    return abs(value - target) <= tolerance


def mark_automation_pending(hass: HomeAssistant, entry: ConfigEntry, cover_entity_id: str) -> None:
    """Mark cover so the next state change is recorded as automation, not manual."""
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not isinstance(data, dict):
        return
    pending = data.setdefault("pending_automation_covers", set())
    pending.add(cover_entity_id)
    recent = data.setdefault("recent_automation_covers", {})
    recent[cover_entity_id] = time.monotonic()


def is_recent_automation(data: dict[str, Any], cover_entity_id: str) -> bool:
    """True if this cover was moved by automation within the grace window."""
    if cover_entity_id in data.get("pending_automation_covers", set()):
        return True
    recent = data.get("recent_automation_covers", {})
    if not isinstance(recent, dict):
        return False
    ts = recent.get(cover_entity_id)
    if ts is None:
        return False
    try:
        return (time.monotonic() - float(ts)) < AUTOMATION_STATE_GRACE_SEC
    except (TypeError, ValueError):
        return False


def sun_protect_area_ids_from_options(areas: list[Any]) -> set[str]:
    """Area ids where elevation-based sun protection is enabled."""
    out: set[str] = set()
    if not isinstance(areas, list):
        return out
    for a in areas:
        if not isinstance(a, dict):
            continue
        if not bool(a.get(CONF_AREA_SUN_PROTECT_ENABLED, False)):
            continue
        aid = str(a.get(CONF_AREA_ID) or "").strip()
        if aid:
            out.add(aid)
    return out


async def clear_manual_override_for_covers(
    hass: HomeAssistant, entry: ConfigEntry, cover_entity_ids: list[str]
) -> None:
    """Allow scheduled automation to drive covers after a manual override."""
    store = get_position_store(hass, entry.entry_id)
    for cover in cover_entity_ids:
        if not cover:
            continue
        rec = store.get_record(cover)
        if not rec or rec.get("source") != SOURCE_MANUAL:
            continue
        try:
            pos = float(rec["position"])
        except (TypeError, ValueError, KeyError):
            continue
        await store.async_set_position(cover, pos, SOURCE_AUTOMATION)


def forget_shading_for_cover(data: dict[str, Any], cover_entity_id: str) -> None:
    """Drop every trace of "this cover is currently shaded".

    The flag is what `elevation.py` asks before it drives: while it stands,
    the shading only follows a changed *target*, never a changed actual
    position. That is right as long as the shading itself put the cover there
    – but once somebody drove it away from outside, the flag describes
    something that is no longer true, and nothing brings the cover back.

    Deliberately not called automatically when a foreign drive is noticed:
    that would haul the shutter back to the shading height a minute after
    somebody deliberately darkened the room. Who decides when the automation
    takes over again is the user – see the resume_automation service.

    `_shade_pos_last` and the release timer go with it, so the next evaluation
    starts from a clean slate rather than comparing against a height the cover
    has long left.
    """
    cover = str(cover_entity_id or "").strip()
    if not cover:
        return
    covers = data.get("sun_protect_covers")
    if isinstance(covers, set):
        covers.discard(cover)
    for key in ("_shade_pos_last", "_shade_release_since", "_awning_track_last"):
        bucket = data.get(key)
        if isinstance(bucket, dict):
            bucket.pop(cover, None)


def should_skip_full_open_preserving_sun_protect(
    hass: HomeAssistant,
    shutter: dict[str, Any],
    data: dict[str, Any],
    sun_protect_area_ids: set[str],
) -> bool:
    """True if automated full-open should not run (active sun protection at cover).

    Asked per cover, not per area. Shading has been tracked per cover since two
    windows of one room were allowed their own direction and their own sensors;
    this guard kept asking the area aggregate. One shaded window therefore
    blocked the automated opening of every other window in the same area that
    happened to stand near its own shading position – and nudging that shutter
    by hand was the only way out, because the position is what this guard
    compares.
    """
    down_id = str(shutter.get(CONF_AREA_DOWN_ID) or "").strip()
    if not down_id or down_id not in sun_protect_area_ids:
        return False
    cover = shutter.get(CONF_COVER_ENTITY_ID)
    if not cover:
        return False
    if not is_cover_sun_protected(data, cover):
        return False
    cur = get_cover_current_position(hass, cover)
    if cur is None:
        cur = _persisted_position(hass, cover)
    if cur is None:
        return False
    try:
        pos_open = float(shutter.get(CONF_POSITION_OPEN, 100))
        pos_sp = float(shutter.get(CONF_POSITION_SUN_PROTECT, 50))
    except (TypeError, ValueError):
        return False
    if cur >= pos_open - 5.0:
        return False
    if abs(cur - pos_sp) > 10.0:
        return False
    return True


# A catch-up older than this says nothing about what should happen now.
PENDING_MAX_AGE_HOURS = 24.0


def remember_drive_after_close(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
    cover_entity_id: str,
    *,
    position: float | None,
    tilt: float | None,
    reason: str,
    shutter: dict[str, Any],
) -> None:
    """Note a drive that waits for the window, in memory and on disk.

    The shutter config stays in memory only – on disk it would go stale while
    the options move on.
    """
    data.setdefault("drive_after_close_pending", {})[cover_entity_id] = {
        "position": position,
        "tilt": tilt,
        "reason": reason,
        "shutter": shutter,
    }
    store = get_position_store(hass, entry.entry_id)
    hass.async_create_task(
        store.async_set_pending(cover_entity_id, position, tilt, reason)
    )


def forget_drive_after_close(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
    cover_entity_id: str,
) -> dict[str, Any] | None:
    """Take a pending drive out of memory and off disk."""
    entry_data = data.get("drive_after_close_pending", {}).pop(cover_entity_id, None)
    store = get_position_store(hass, entry.entry_id)
    hass.async_create_task(store.async_clear_pending(cover_entity_id))
    return entry_data


async def restore_drive_after_close(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any]
) -> None:
    """Bring remembered catch-up drives back after a restart.

    Only covers that still exist in the configuration are restored; the shutter
    dict is taken from the current options, never from the stored copy.
    """
    store = get_position_store(hass, entry.entry_id)
    saved = await store.async_get_pending(PENDING_MAX_AGE_HOURS)
    if not saved:
        return
    shutters = {
        str(sh.get(CONF_COVER_ENTITY_ID) or ""): sh
        for sh in data.get("shutters", [])
        if isinstance(sh, dict)
    }
    pending = data.setdefault("drive_after_close_pending", {})
    for cover, rec in saved.items():
        shutter = shutters.get(cover)
        if shutter is None:
            await store.async_clear_pending(cover)
            continue
        pending[cover] = {
            "position": rec.get("position"),
            "tilt": rec.get("tilt"),
            "reason": rec.get("reason", "Drive after close"),
            "shutter": shutter,
        }
    if pending:
        _LOGGER.info("Restored %d pending catch-up drive(s)", len(pending))


def get_tracked_position(
    hass: HomeAssistant, shutter: dict[str, Any], cover_entity_id: str
) -> float | None:
    """The position to reason with: what the cover reports, else what we sent.

    A one-way radio cover never answers. Without a fallback every check that
    needs a position simply gives up, which silently disables the window
    trigger and automatic ventilation for those covers. In blind mode we trust
    our own bookkeeping instead – it is what we commanded, which is as close to
    the truth as such a cover ever gets.
    """
    live = get_cover_current_position(hass, cover_entity_id)
    if live is not None:
        return live
    if not bool(shutter.get(CONF_BLIND_DRIVE, False)):
        return None
    return _persisted_position(hass, cover_entity_id)


def commanded_position(
    data: dict[str, Any], cover_entity_id: str
) -> float | None:
    """The position we last sent to this cover, or None.

    Dropped as soon as somebody moves the cover by hand: from then on our
    number says nothing about where it stands.
    """
    values = data.get("commanded_positions")
    if not isinstance(values, dict):
        return None
    try:
        value = values[cover_entity_id]
    except KeyError:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def commanded_tilt(data: dict[str, Any], cover_entity_id: str) -> float | None:
    """The slat angle we last sent to this cover, or None."""
    values = data.get("commanded_tilts")
    if not isinstance(values, dict):
        return None
    try:
        return float(values[cover_entity_id])
    except (KeyError, TypeError, ValueError):
        return None


def forget_commanded_position(data: dict[str, Any], cover_entity_id: str) -> None:
    """Somebody else moved this cover – our target is no longer its target."""
    values = data.get("commanded_positions")
    if isinstance(values, dict):
        values.pop(cover_entity_id, None)


def _cover_is_travelling(hass: HomeAssistant, cover_entity_id: str) -> bool:
    """True while the cover reports that it is on its way somewhere.

    Bewusst nur der gemeldete Fahrzustand. „Unsere Fahrt liegt noch in der
    Karenz und er ist noch nicht am Ziel" waere die naheliegende zweite
    Bedingung – und sie haelt einen Antrieb, der klemmt und kurz vor dem Ziel
    stehenbleibt, fuer fahrend. Dann meldeten wir dauerhaft eine Position, die
    er nie erreicht hat. Wo kein Fahrzustand kommt, bleibt es beim Alten.
    """
    state = hass.states.get(cover_entity_id)
    return state is not None and state.state in ("opening", "closing")


def resting_position(
    hass: HomeAssistant,
    data: dict[str, Any],
    shutter: dict[str, Any],
    cover_entity_id: str,
) -> float | None:
    """Where this cover *stands* – not the number it happens to pass through.

    Ein fahrender Rollladen meldet jede Sekunde eine andere Zahl, und keine
    davon hat jemand gewaehlt. Eine davon als „Hoehe, auf die wir
    zurueckkehren" zu merken parkt ihn auf einem Wert, der in keiner
    Einstellung steht – c.radis 74 %: das Fenster wurde geoeffnet, waehrend die
    Abendfahrt noch lief. Solange er unterwegs ist, ist das Ziel, das wir
    geschickt haben, die ehrliche Antwort; nach der Ankunft ist es dieselbe
    Zahl wie die Meldung.
    """
    live = get_tracked_position(hass, shutter, cover_entity_id)
    if not _cover_is_travelling(hass, cover_entity_id):
        return live
    target = commanded_position(data, cover_entity_id)
    return live if target is None else target


def _persisted_position(hass: HomeAssistant, cover_entity_id: str) -> float | None:
    """Read last persisted position from any config entry store."""
    domain_data = hass.data.get(DOMAIN, {})
    if not isinstance(domain_data, dict):
        return None
    for entry_id, data in domain_data.items():
        if not isinstance(data, dict):
            continue
        store = data.get("position_store")
        if isinstance(store, ShutterPositionStore):
            pos = store.get_position_sync(cover_entity_id)
            if pos is not None:
                return pos
    return None


def hand_pause_minutes(area: dict[str, Any] | None) -> float:
    """Length of the area's pause after a hand drive, 0 without one."""
    if not isinstance(area, dict) or area.get(CONF_AREA_MANUAL_OVERRIDE) != OVERRIDE_PAUSE:
        return 0.0
    try:
        minutes = float(area.get(CONF_AREA_MANUAL_PAUSE, DEFAULT_AREA_MANUAL_PAUSE))
    except (TypeError, ValueError):
        minutes = float(DEFAULT_AREA_MANUAL_PAUSE)
    return max(0.0, min(minutes, MAX_AREA_MANUAL_PAUSE))


def _pause_end(
    store: ShutterPositionStore, cover_entity_id: str, area: dict[str, Any] | None
) -> datetime | None:
    """End of the pause a hand drive started, or None if there is none now."""
    minutes = hand_pause_minutes(area)
    if not minutes:
        return None
    record = store.get_record(cover_entity_id) or {}
    if record.get("source") != SOURCE_MANUAL:
        return None
    try:
        moved = datetime.fromisoformat(str(record.get("updated")))
    except (TypeError, ValueError):
        return None
    now = dt_util.utcnow()
    # A clock set back would otherwise stretch the pause without limit.
    if moved > now + timedelta(minutes=1):
        return None
    until = moved + timedelta(minutes=minutes)
    return until if until > now else None


def hand_pause_until(
    hass: HomeAssistant, entry: ConfigEntry, area: dict[str, Any] | None, cover_entity_id: str
) -> datetime | None:
    """While set, schedule, shading and airing of this area leave the cover alone."""
    if not hand_pause_minutes(area):
        return None
    return _pause_end(get_position_store(hass, entry.entry_id), cover_entity_id, area)


def manual_override_still_blocks(
    store: ShutterPositionStore, cover_entity_id: str, area: dict[str, Any] | None
) -> bool:
    """True if a manual position should keep blocking automated opening.

    The behaviour is configurable per area:
      never       – manual wins until the next close cycle (legacy default)
      daily       – manual only counts on the calendar day it was set
      next_action – scheduled actions always win
      pause       – manual wins for the configured number of minutes
    """
    mode = DEFAULT_AREA_MANUAL_OVERRIDE
    if isinstance(area, dict):
        mode = str(area.get(CONF_AREA_MANUAL_OVERRIDE) or DEFAULT_AREA_MANUAL_OVERRIDE)

    if mode == OVERRIDE_NEXT_ACTION:
        return False

    if mode == OVERRIDE_PAUSE:
        return _pause_end(store, cover_entity_id, area) is not None

    if mode == OVERRIDE_DAILY:
        rec = store.get_record(cover_entity_id) or {}
        raw = rec.get("updated")
        if not raw:
            return True
        try:
            updated = dt_util.as_local(datetime.fromisoformat(str(raw)))
        except (TypeError, ValueError):
            return True
        if updated.date() < dt_util.now().date():
            _LOGGER.debug(
                "Manual override for %s expired (set on %s)",
                cover_entity_id,
                updated.date().isoformat(),
            )
            return False
        return True

    return True


def manual_position_is_a_close(shutter: dict[str, Any], position: float) -> bool:
    """True if a hand-driven position is simply "closed", not an override.

    The manual override exists for a shutter somebody parked half way and wants
    left alone. Closing one by hand in the evening is the opposite: it is the
    position the automation would have driven itself, and treating it as an
    override meant the next morning skipped that shutter – for good, because
    only an *automated* drive clears the manual marker. Whoever closes by hand
    never got an automatic opening again.

    Judged against this shutter's own closing positions, each with the usual
    tolerance, plus anything beyond the tightest one. A value between two of
    them stays an override: that is a position nothing here would have driven.
    """
    closed = get_position_for_role(shutter, ROLE_CLOSED)
    candidates = [closed]
    if has_alt_close_position(shutter):
        candidates.append(get_position_for_role(shutter, ROLE_CLOSED_ALT))
    if has_frost_close_position(shutter):
        candidates.append(get_position_for_role(shutter, ROLE_CLOSED_FROST))
    open_pos = get_position_for_role(shutter, ROLE_OPEN)
    # Direction-blind, like everywhere else: on an awning "closed" is the
    # higher number, and comparing the wrong way round would call every
    # extended awning "closed".
    beyond_closed = (
        position <= closed + POSITION_TOLERANCE_PCT
        if open_pos >= closed
        else position >= closed - POSITION_TOLERANCE_PCT
    )
    # "Jenseits von zu" gibt es nur, wo auf und zu auch in der Hoehe etwas
    # trennt. Ein Raffstore, dessen Zustaende sich fast nur durch die Lamellen
    # unterscheiden (auf 0 %, zu 15 %), hat keine Schliessrichtung: alles
    # ueber 7 % galt hier als "zu", auch das ganz hochgefahrene 96 % - und der
    # von Hand gehobene Raffstore blieb als "unten" vermerkt, die Daemmerung
    # fuhr nicht mehr zu (Claus, simon42 #217).
    if abs(open_pos - closed) <= 2 * POSITION_TOLERANCE_PCT:
        beyond_closed = False
    return beyond_closed or any(
        abs(position - c) <= POSITION_TOLERANCE_PCT for c in candidates
    )


def should_skip_automated_up(
    hass: HomeAssistant,
    entry: ConfigEntry,
    shutter: dict[str, Any],
    data: dict[str, Any],
    sun_protect_area_ids: set[str],
    *,
    within_up_window: bool = True,
    area: dict[str, Any] | None = None,
) -> bool:
    """True if an automated UP should not run for this shutter."""
    if should_skip_full_open_preserving_sun_protect(
        hass, shutter, data, sun_protect_area_ids
    ):
        return True

    if not within_up_window:
        return False

    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not cover:
        return False

    store = get_position_store(hass, entry.entry_id)
    source = store.get_source_sync(cover)
    if source != SOURCE_MANUAL:
        return False

    if not manual_override_still_blocks(store, cover, area):
        return False

    try:
        pos_open = float(shutter.get(CONF_POSITION_OPEN, 100))
    except (TypeError, ValueError):
        return False

    cur = get_cover_current_position(hass, cover)
    persisted = store.get_position_sync(cover)
    check_pos = persisted if persisted is not None else cur
    if check_pos is None:
        return False

    if check_pos >= pos_open - POSITION_TOLERANCE_PCT:
        return False

    if manual_position_is_a_close(shutter, check_pos):
        _LOGGER.debug(
            "Manual position %.0f%% for %s is its closing position – not an "
            "override, the automated UP runs",
            check_pos,
            cover,
        )
        return False

    _LOGGER.debug(
        "Skip automated UP for %s: manual position %.0f%% (HA reports %.0f%%)",
        cover,
        check_pos,
        cur if cur is not None else -1,
    )
    return True


def _same_height_side(
    shutter: dict[str, Any], tilt: float | None
) -> str | None:
    """Up or down for a blind whose open and closed height coincide.

    Only the slats tell them apart then. Without a readable angle, or with the
    same angle on both sides, there is no answer, and guessing "up" is what
    made a closed blind count as opened after a restart (Claus, simon42 #309).
    """
    open_tilt = get_tilt_for_role(shutter, ROLE_OPEN)
    closed_tilt = get_tilt_for_role(shutter, ROLE_CLOSED)
    if tilt is None or open_tilt is None or closed_tilt is None:
        return None
    if abs(open_tilt - closed_tilt) <= POSITION_TOLERANCE_PCT:
        return None
    return "up" if abs(tilt - open_tilt) < abs(tilt - closed_tilt) else "down"


def note_manual_position(
    data: dict[str, Any],
    shutter: dict[str, Any],
    position: float,
    tilt: float | None = None,
) -> None:
    """Book a hand-driven end position into the up/down bookkeeping.

    covers_driven_up / covers_driven_down are what the scheduler and the
    brightness mode ask before they drive, and until now only their own drives
    wrote into them. That made one blocked direction freeze the other: a
    shutter closed in the evening stayed marked "down" for good if the morning
    opening never ran, and the *next* evening then skipped it as well – "it
    drives neither up nor down", reported exactly that way.

    Only the two ends count. A position somewhere in between is a manual
    override and says nothing about which half of the day the shutter is in.

    Both sets are mutated in place. Re-assigning one would leave the scheduler
    writing into a set that no longer hangs in `data` – the fault that made
    clear_covers_driven_for_direction() silently do nothing until 2.10.0.
    """
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not cover:
        return
    up: set[str] = data.setdefault("covers_driven_up", set())
    down: set[str] = data.setdefault("covers_driven_down", set())
    open_pos = get_position_for_role(shutter, ROLE_OPEN)
    # Der Zeitpunkt, nicht nur das Ergebnis: der Helligkeitsmodus fragt, ob
    # nach dem Beginn der laufenden Dunkel-Episode von Hand gefahren wurde.
    data.setdefault("_hand_moved_at", {})[cover] = time.monotonic()

    at_open = abs(position - open_pos) <= POSITION_TOLERANCE_PCT
    if at_open and manual_position_is_a_close(shutter, position):
        # Offen und zu auf derselben Hoehe: die Lamellen entscheiden, sonst
        # bleibt der Merker, wie er war.
        side = _same_height_side(shutter, tilt)
        if side == "up":
            up.add(cover)
            down.discard(cover)
        elif side == "down":
            down.add(cover)
            up.discard(cover)
        return
    if at_open:
        up.add(cover)
        down.discard(cover)
        return
    if manual_position_is_a_close(shutter, position):
        down.add(cover)
        up.discard(cover)
        return
    # Irgendwo dazwischen sagt nichts darueber, welche Tageshaelfte gilt - aber
    # der Rollladen steht nicht mehr dort, wo ihn die Abendfahrt hingefahren
    # hat. Der Unten-Merker war sonst fuer den Rest des Tages ein Riegel:
    # Claus hob seine Diele auf 98 % an, und die echte Daemmerung eine Stunde
    # spaeter fuhr nicht mehr zu. Wiederholt wird die Abendfahrt dadurch nicht
    # in derselben Dunkel-Episode (brightness.py), erst in der naechsten.
    down.discard(cover)


def apply_covers_driven_from_persisted(
    hass: HomeAssistant,
    entry: ConfigEntry,
    shutters: list,
    store: ShutterPositionStore,
) -> None:
    """Load last_positions from store after restart (no phase locks)."""
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not isinstance(data, dict):
        return

    last_positions: dict[str, float] = data.setdefault("last_positions", {})

    for shutter in shutters:
        if not isinstance(shutter, dict):
            continue
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        if not cover:
            continue

        rec = store.get_record(cover)
        if not rec:
            continue

        try:
            pos = float(rec["position"])
        except (TypeError, ValueError, KeyError):
            continue

        last_positions[cover] = pos

    _LOGGER.debug("Loaded %d persisted positions into last_positions", len(last_positions))


def forget_window_cycle(data: dict[str, Any], cover_entity_id: str) -> None:
    """Drop the window trigger's restore marker for this cover.

    The marker says "this window cycle moved the cover, put it back when the
    window closes" and carries the height to go back to. It is only right for
    as long as nothing else has moved the cover since. A hand move is the
    newest decision about where this cover stands – restoring past it would
    drive a shutter somebody just opened straight back down: c.radi opened
    his by hand in the morning, closed the tilted window, and the trigger
    restored to the 26 % it had noted at night.
    """
    if not cover_entity_id:
        return
    ta = data.get("trigger_actions")
    if isinstance(ta, dict):
        ta.pop(cover_entity_id, None)
    th = data.get("trigger_heights")
    if isinstance(th, dict):
        th.pop(cover_entity_id, None)


def clear_stale_window_cycle_after_automated_up(
    data: dict[str, Any], cover_entity_id: str
) -> None:
    """Drop window open/tilt restore state after automation opened the cover (day phase)."""
    if not cover_entity_id:
        return
    forget_window_cycle(data, cover_entity_id)
    pending = data.get("drive_after_close_pending")
    if isinstance(pending, dict):
        pending.pop(cover_entity_id, None)


def get_sun_protect_status_for_areas(
    hass: HomeAssistant, entry: ConfigEntry, areas: list
) -> dict[str, dict[str, Any]]:
    """Runtime sun protection status per area for the dashboard."""
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
    if not isinstance(data, dict):
        data = {}

    elev, azim = get_sun_angles(hass)

    out: dict[str, dict[str, Any]] = {}
    if not isinstance(areas, list):
        return out

    for area in areas:
        if not isinstance(area, dict):
            continue
        if not bool(area.get(CONF_AREA_SUN_PROTECT_ENABLED, False)):
            continue
        area_id = str(area.get(CONF_AREA_ID) or "").strip()
        if not area_id:
            continue
        e_min, e_max = get_elevation_bounds(area)
        a_min, a_max = get_azimuth_bounds(area)
        azimuth_used = bool(area.get(CONF_AREA_AZIMUTH_ENABLED, False))
        out[area_id] = {
            "active": is_sun_protect_active(data, area_id),
            "in_range": sun_protect_conditions_met(elev, azim, area),
            "elevation_enabled": elevation_used(area),
            "elevation_in_range": elevation_in_sun_protect_range(elev, area)
            if elev is not None
            else not elevation_used(area),
            "azimuth_in_range": azimuth_in_sun_protect_range(azim, area),
            "elevation_min": e_min,
            "elevation_max": e_max,
            "current_elevation": elev,
            "azimuth_enabled": azimuth_used,
            "azimuth_min": a_min,
            "azimuth_max": a_max,
            "current_azimuth": azim,
        }
    return out


def get_sun_angles(hass: HomeAssistant) -> tuple[float | None, float | None]:
    """Return (elevation, azimuth) from sun.sun, or (None, None)."""
    sun_state = hass.states.get("sun.sun")
    if not sun_state:
        return None, None
    attrs = sun_state.attributes or {}

    def _num(key: str) -> float | None:
        try:
            value = attrs.get(key)
            return None if value is None else float(value)
        except (TypeError, ValueError):
            return None

    return _num("elevation"), _num("azimuth")


async def _respect_min_drive_gap(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Hold back a drive command until the configured global gap has passed.

    Radio protocols swallow commands that arrive together, and the per-area
    delay cannot prevent that: every area drives in its own task. This is the
    one place every automated *and* manual drive passes through, so the spacing
    belongs here. The lock is held across the wait, which is what serialises
    concurrent callers into a queue instead of letting them all through at once.
    """
    try:
        gap = float(entry.options.get(CONF_MIN_DRIVE_GAP, DEFAULT_MIN_DRIVE_GAP) or 0)
    except (TypeError, ValueError):
        return
    if gap <= 0:
        return
    gap = min(gap, MAX_MIN_DRIVE_GAP)

    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not isinstance(data, dict):
        return
    lock = data.get("_drive_lock")
    if not isinstance(lock, asyncio.Lock):
        lock = data["_drive_lock"] = asyncio.Lock()

    async with lock:
        last = data.get("_last_drive_ts")
        if last is not None:
            wait = gap - (time.monotonic() - last)
            if wait > 0:
                _LOGGER.debug("Throttling drive by %.1fs (global gap)", wait)
                await asyncio.sleep(wait)
        data["_last_drive_ts"] = time.monotonic()


async def set_cover_position(
    hass: HomeAssistant,
    entry: ConfigEntry,
    entity_id: str,
    position: float | None,
    reason: str,
    *,
    source: str | None = None,
    tilt_position: float | None = None,
    area_id: str | None = None,
    urgent: bool = False,
    by_hand: bool = False,
) -> bool:
    """Set cover position (and optionally slat angle) and persist the result.

    Returns whether the drive went through. Callers that record a state after
    driving need to know – a failure used to be a log line only, so shading
    could mark itself active for a shutter that never moved.

    `position=None` means "leave the height where it is" and sends only the
    angle; with neither there is nothing to do and nothing is sent.

    `urgent` skips the global drive gap. Storm protection is the one caller
    that has it: with a ten second gap and four awnings the last one would
    stand in the wind for half a minute.

    `by_hand` marks a drive somebody asked for (the group services). It only
    passes the emergency net; `source` stays untouched, because that one
    decides about the manual override in the position store.
    """
    if position is None and tilt_position is None:
        return True
    # Zweites Netz neben automation_allowed(): Fahrbefehle der Automatik, die
    # an der Frage vorbeigekommen sind – ein Timer, der vor dem Alarm gestartet
    # wurde, eine Wiederholung der Fahrtkontrolle für ein altes Ziel. Handfahrten
    # (source=SOURCE_MANUAL oder by_hand), dringende Schutzfahrten und die Notfallöffnung
    # selbst kommen durch.
    if (
        not urgent
        and not by_hand
        and source != SOURCE_MANUAL
        and not str(reason or "").startswith(EMERGENCY_REASON)
    ):
        held_shutter = find_shutter_by_cover(entry, entity_id)
        if held_shutter is not None and emergency_held(hass, entry, held_shutter):
            _LOGGER.info(
                "%s: %s not driven, emergency open is active", reason, entity_id
            )
            return False
    mark_automation_pending(hass, entry, entity_id)
    try:
        if not urgent:
            await _respect_min_drive_gap(hass, entry)
        shutter = find_shutter_by_cover(entry, entity_id)
        if position is not None:
            await _send_position(hass, entity_id, position, shutter)
            _LOGGER.info("%s: %s -> %d%%", reason, entity_id, int(position))
        else:
            _LOGGER.info("%s: %s height unchanged", reason, entity_id)

        if tilt_position is not None:
            if (
                position is not None
                and shutter is not None
                and shutter.get(CONF_TILT_AFTER_POSITION, False)
                and not _position_reached(hass, entity_id, position)
            ):
                _start_tilt_after_position(
                    hass, entry, entity_id, position, tilt_position, reason
                )
            else:
                await _set_cover_tilt(hass, entity_id, tilt_position, reason)

        data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
        if tilt_position is not None and isinstance(data, dict):
            # Ohne das gesendete Ziel laesst sich eine Handverstellung der
            # Lamellen nicht von der Nachmeldung unserer eigenen Fahrt trennen.
            data.setdefault("commanded_tilts", {})[entity_id] = float(tilt_position)
        if position is not None:
            if isinstance(data, dict):
                data.setdefault("last_positions", {})[entity_id] = float(position)
                # Getrennt von last_positions, das der Positions-Mitschreiber
                # laufend mit Momentaufnahmen ueberschreibt. Hier steht, wohin
                # zuletzt *befohlen* wurde – die einzige Zahl, die auch waehrend
                # der Fahrt etwas bedeutet.
                data.setdefault("commanded_positions", {})[entity_id] = float(position)

            store = get_position_store(hass, entry.entry_id)
            await store.async_set_position(
                entity_id,
                position,
                source or SOURCE_AUTOMATION,
            )

        hass.bus.async_fire(
            EVENT_COVER_MOVED,
            {
                "entity_id": entity_id,
                "position": None if position is None else float(position),
                "tilt_position": tilt_position,
                "reason": reason,
                "area_id": area_id,
                "source": source or SOURCE_AUTOMATION,
            },
        )

        # Check later whether the cover really got there. Imported lazily
        # because cover_verify needs helpers itself. A height that was left
        # alone has nothing to verify.
        if position is not None:
            from .cover_verify import schedule_verification

            schedule_verification(hass, entry, entity_id, float(position), reason)
        return True
    except Exception as e:
        _LOGGER.warning("Failed to set %s: %s", entity_id, e)
        data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
        if isinstance(data, dict):
            data.setdefault("pending_automation_covers", set()).discard(entity_id)
            recent = data.setdefault("recent_automation_covers", {})
            recent.pop(entity_id, None)
        return False


def _position_reached(hass: HomeAssistant, entity_id: str, position: float) -> bool:
    """True if the cover is already at the target, or cannot be asked."""
    current = get_cover_current_position(hass, entity_id)
    return current is None or abs(current - position) <= TILT_WAIT_TOLERANCE_PCT


def _start_tilt_after_position(
    hass: HomeAssistant,
    entry: ConfigEntry,
    entity_id: str,
    position: float,
    tilt_position: float,
    reason: str,
) -> None:
    """Send the slat angle once the height has been reached.

    A new drive for the same cover replaces a waiting one: the angle belongs to
    the height it was sent with, and sending a stale one later would undo the
    newer decision.
    """
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if not isinstance(data, dict):
        return
    tasks: dict[str, asyncio.Task] = data.setdefault("_tilt_tasks", {})
    previous = tasks.pop(entity_id, None)
    if previous is not None and not previous.done():
        previous.cancel()

    async def _wait_then_tilt() -> None:
        try:
            waited = 0.0
            while waited < TILT_WAIT_MAX_SEC and not _position_reached(
                hass, entity_id, position
            ):
                await asyncio.sleep(TILT_WAIT_POLL_SEC)
                waited += TILT_WAIT_POLL_SEC
            await _set_cover_tilt(hass, entity_id, tilt_position, reason)
        except asyncio.CancelledError:
            raise
        except Exception:  # pragma: no cover - defensive
            _LOGGER.exception("Slat angle after position failed for %s", entity_id)
        finally:
            if tasks.get(entity_id) is asyncio.current_task():
                tasks.pop(entity_id, None)

    # A background task: it may legitimately wait minutes, and a tracked one
    # would hold up async_block_till_done() - and Home Assistant's shutdown.
    tasks[entity_id] = hass.async_create_background_task(
        _wait_then_tilt(), f"shutter_pilot_tilt_{entity_id}"
    )


def _supported_features(hass: HomeAssistant, entity_id: str) -> int:
    """Supported-features bitmask of a cover, 0 when it cannot be read."""
    state = hass.states.get(entity_id)
    if state is None:
        return 0
    try:
        return int(state.attributes.get("supported_features") or 0)
    except (TypeError, ValueError):
        return 0


def my_position_target(
    shutter: dict[str, Any] | None, position: float
) -> tuple[str, float] | None:
    """The taught "My" stop, when this target is close enough to it.

    Returns (entity_id, taught position) or None. A one-way radio drive has
    three stops, not two: up, down and the position the motor was taught. Every
    target in between degenerates into a full end stop without it – which is
    what makes "extend further as the sun sinks" meaningless on such a drive.
    """
    if not isinstance(shutter, dict):
        return None
    entity_id = str(shutter.get(CONF_MY_POSITION_ENTITY) or "").strip()
    if not entity_id:
        return None
    try:
        my_pct = float(shutter.get(CONF_MY_POSITION_PCT, DEFAULT_MY_POSITION_PCT))
    except (TypeError, ValueError):
        my_pct = float(DEFAULT_MY_POSITION_PCT)
    if abs(position - my_pct) > MY_POSITION_TOLERANCE_PCT:
        return None
    return entity_id, my_pct


async def _press_my_position(hass: HomeAssistant, entity_id: str) -> None:
    """Trigger the My entity, whichever domain it lives in."""
    domain = entity_id.split(".", 1)[0]
    service = {
        "button": "press",
        "input_button": "press",
        "scene": "turn_on",
        "script": "turn_on",
        "switch": "turn_on",
    }.get(domain, "turn_on")
    await hass.services.async_call(
        domain, service, {"entity_id": entity_id}, blocking=True
    )


async def _send_position(
    hass: HomeAssistant,
    entity_id: str,
    position: float,
    shutter: dict[str, Any] | None = None,
) -> None:
    """Drive a cover to a position, falling back to open/close where needed.

    Many awning drives – and plenty of older shutter motors – only know up,
    stop and down; `cover.set_cover_position` raises on those. Without the
    fallback the drive fails, and since 2.8.0 a failed drive is retried every
    minute forever. The tilt path has checked its feature bit since it was
    written; the position path never did.
    """
    features = _supported_features(hass, entity_id)
    # Ein Antrieb ohne Rueckmeldung ("blind fahren") kann seine Position nicht
    # melden, die Zahl ist dort nur die Schaetzung des Controllers. Hat der
    # Nutzer eine My-Position angelernt und eingetragen, ist der Knopf die
    # genauere Anweisung - auch wenn der Controller `set_cover_position`
    # anbietet (Jarolift-Controller tun beides, Reinhard-M, GitHub #21). Ohne
    # den Haken bleibt es dabei, dass die Zahl gewinnt, wo Positionen gehen.
    if shutter is not None and shutter.get(CONF_BLIND_DRIVE, False):
        my_first = my_position_target(shutter, position)
        if my_first is not None:
            my_entity, my_pct = my_first
            _LOGGER.info(
                "%s: %d%% is driven as the taught My position (%s, %d%%)",
                entity_id, int(position), my_entity, int(my_pct),
            )
            await _press_my_position(hass, my_entity)
            return
    # CoverEntityFeature.SET_POSITION == 4, OPEN == 1, CLOSE == 2
    if not features or features & 4:
        await hass.services.async_call(
            "cover",
            "set_cover_position",
            {"entity_id": entity_id, "position": position},
            blocking=True,
        )
        return

    # Asked only on the drives that cannot position: on everything else the
    # position itself is the more precise instruction, and pressing My would
    # throw that precision away.
    my = my_position_target(shutter, position)
    if my is not None:
        my_entity, my_pct = my
        _LOGGER.info(
            "%s: %d%% is driven as the taught My position (%s, %d%%)",
            entity_id, int(position), my_entity, int(my_pct),
        )
        await _press_my_position(hass, my_entity)
        return

    if position >= 50:
        service = "open_cover"
    else:
        service = "close_cover"
    if 0 < position < 100:
        _LOGGER.warning(
            "%s cannot be positioned – %d%% is driven as %s. Configure only 0 "
            "or 100 for this cover, teach it a My position, or switch it to a "
            "drive that reports a position.",
            entity_id,
            int(position),
            service,
        )
    await hass.services.async_call(
        "cover", service, {"entity_id": entity_id}, blocking=True
    )


async def _set_cover_tilt(
    hass: HomeAssistant, entity_id: str, tilt_position: float, reason: str
) -> None:
    """Set the slat angle. Covers without tilt support are skipped quietly."""
    supported = _supported_features(hass, entity_id)
    # CoverEntityFeature.SET_TILT_POSITION == 128
    if supported and not supported & 128:
        _LOGGER.debug("%s does not support tilt – skipping slat angle", entity_id)
        return
    try:
        await hass.services.async_call(
            "cover",
            "set_cover_tilt_position",
            {"entity_id": entity_id, "tilt_position": tilt_position},
            blocking=True,
        )
        _LOGGER.info("%s: %s slats -> %d%%", reason, entity_id, int(tilt_position))
    except Exception as e:  # pragma: no cover - defensive
        _LOGGER.debug("Tilt for %s failed: %s", entity_id, e)


def effective_ui_mode(options: dict[str, Any] | None) -> str:
    """The panel mode that applies, also for installs without the key.

    An install that already drives covers has been set up in the full panel,
    and hiding half of it after an update would look like lost settings – so
    it stays in expert mode. Only an install without a single cover starts
    simple. Whoever adds the first cover gets the answer written down (see
    save_shutter), otherwise the panel would flip to expert the moment the
    first shutter is saved.
    """
    opts = options or {}
    mode = opts.get(CONF_UI_MODE)
    if mode in (UI_MODE_SIMPLE, UI_MODE_EXPERT):
        return mode
    shutters = opts.get(CONF_SHUTTERS)
    return UI_MODE_EXPERT if isinstance(shutters, list) and shutters else UI_MODE_SIMPLE
