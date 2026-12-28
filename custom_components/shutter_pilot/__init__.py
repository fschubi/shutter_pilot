"""Shutter Pilot - Rollladensteuerung für Home Assistant."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import async_register_built_in_panel
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from copy import deepcopy

from .const import (
    CONF_AREA_DOWN_ID,
    DOMAIN,
    AREA_MODE_SUN,
    CONF_SHUTTERS,
    CONF_AREAS,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    CONF_AREA_AUTO_ENTITY_ID,
    CONF_AREA_SUN_PROTECT_ENTITY_ID,
    CONF_COVER_ENTITY_ID,
    CONF_MASTER_ENTITY_ID,
    CONF_NAME,
    CONF_SHUTTER_AUTOMATION_ENABLED,
    CONF_SHUTTER_AUTO_ENTITY_ID,
    CONF_VERIFY_AFTER,
    CONF_VERIFY_ENABLED,
    CONF_VERIFY_RETRIES,
    CONF_VERIFY_TOLERANCE,
    CONF_MIN_DRIVE_GAP,
    CONF_WEATHER_ENTITY,
    CONF_UI_MODE,
    CONF_NOTIFY_ENABLED,
    CONF_EMERGENCY_ENTITIES,
    UI_MODE_EXPERT,
    UI_MODE_SIMPLE,
    DEFAULT_MIN_DRIVE_GAP,
    DEFAULT_VERIFY_AFTER,
    DEFAULT_VERIFY_RETRIES,
    DEFAULT_VERIFY_TOLERANCE,
)
from .window_trigger import cancel_all_window_close, setup_window_triggers
from .emergency import (
    async_load_emergency,
    async_reset_emergency,
    async_setup_emergency,
    async_setup_emergency_services,
    async_trigger_emergency,
    async_unload_emergency,
    emergency_status,
)
from .awning_dusk import setup_awning_dusk
from .open_stage2 import setup_open_stage2
from .close_stage2 import setup_close_stage2
from .group_drive import GROUP_ACTIONS, group_run_status, start_group_drive
from .hand_pause import pause_status, setup_hand_pause
from .close_hold import setup_close_hold
from .advent import advent_status, setup_advent
from .notifications import async_send_test, async_set_notify_enabled, setup_notifications
from .insect_guard import setup_insect_guard
from .burglar import burglar_status, restore_burglar
from .privacy import setup_privacy
from .reference_run import setup_reference_run
from .awning_guard import setup_awning_guard
from .brightness import setup_brightness_listener
from .scheduler import setup_schedulers
from .elevation import setup_elevation_listener
from .ventilation import setup_ventilation
from .cover_verify import cancel_all as cancel_all_verifications
from .weather_data import setup_weather
from .services import async_setup_services
from .cover_tracker import (
    async_restore_positions_on_startup,
    setup_cover_position_tracker,
)
from .position_store import get_position_store
from .schedule_times import get_sun_mode_trigger_details
from .helpers import (
    manual_shade_target,
    apply_covers_driven_from_persisted,
    effective_ui_mode,
    get_sun_protect_status_for_areas,
    restore_drive_after_close,
)

_LOGGER = logging.getLogger(__name__)

PANEL_URL = "/shutter_pilot_panel"


def _read_manifest_version() -> str:
    """Integration version from manifest.json (single source of truth)."""
    try:
        manifest_path = os.path.join(os.path.dirname(__file__), "manifest.json")
        with open(manifest_path, encoding="utf-8") as f:
            v = json.load(f).get("version")
            return str(v).strip() if v else "0.0.0"
    except (OSError, json.JSONDecodeError, TypeError, ValueError):
        return "0.0.0"


PANEL_ASSET_VERSION = _read_manifest_version()
PANEL_ICON = "mdi:window-shutter-settings"
PANEL_TITLE = "Shutter Pilot"

PLATFORMS: list[Platform] = [
    Platform.SWITCH,
    Platform.SENSOR,
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
]

# Shutter Pilot is set up from the UI only; there is no YAML configuration.
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the Shutter Pilot component."""
    hass.data.setdefault(DOMAIN, {})
    return True


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Migrate an old config entry. Only version 1 exists so far."""
    _LOGGER.debug("Migration check for entry version %s", entry.version)
    return True


@callback
def _setup_minute_ticker(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Register one shared per-minute timer for scheduler and sun protection."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data or data.get("_minute_ticker_unsub"):
        return

    @callback
    def _tick(now: Any) -> None:
        for name, cb in list(data.get("_minute_callbacks", {}).items()):
            try:
                cb(now)
            except Exception:  # pragma: no cover - one bad callback must not
                _LOGGER.exception("Minute callback %s failed", name)

    data["_minute_ticker_unsub"] = async_track_time_change(
        hass, _tick, hour="*", minute="*", second=0
    )
    _LOGGER.debug("Shared minute ticker registered")


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Shutter Pilot from a config entry."""
    hass.data.setdefault(DOMAIN, {})

    _LOGGER.debug("Shutter Pilot loaded from %s", __file__)

    shutters = entry.options.get(CONF_SHUTTERS, entry.data.get(CONF_SHUTTERS, []))
    if not isinstance(shutters, list):
        _LOGGER.warning(
            "Invalid shutters options type in entry data: %r – resetting to empty list",
            type(shutters),
        )
        shutters = []

    # Helpful visibility for debugging persisting "areas" across restarts.
    # If your newly created "laydown" area is missing here, the options update
    # is still not persisting correctly.
    areas = entry.options.get(CONF_AREAS, [])
    area_ids: list[str] = []
    if isinstance(areas, list):
        for a in areas:
            if not isinstance(a, dict):
                continue
            aid = str(a.get(CONF_AREA_ID) or "").strip()
            if aid:
                area_ids.append(aid)
    else:
        _LOGGER.warning(
            "Invalid areas options type in entry: %r – treating as empty list",
            type(areas),
        )
        area_ids = []

    last_positions: dict[str, float] = {}
    trigger_heights: dict[str, float] = {}
    trigger_actions: dict[str, str] = {}
    brightness_down_state = False

    hass.data[DOMAIN][entry.entry_id] = {
        "shutters": shutters,
        "last_positions": last_positions,
        "commanded_positions": {},
        "trigger_heights": trigger_heights,
        "trigger_actions": trigger_actions,
        "brightness_down": brightness_down_state,
        "drive_after_close_pending": {},
        # Gemeinsame Sperren: Rollladen wurde in dieser Phase schon automatisch hoch/runter gefahren.
        # Verhindert, dass Helligkeit/Scheduler/Elevation manuelle Stellung sofort überschreiben.
        "covers_driven_up": set(),
        "covers_driven_down": set(),
        "pending_automation_covers": set(),
        "recent_automation_covers": {},
        "sun_protect_active": {},
        "master_enabled": True,
        # Jedes Speichern im Panel laedt den Entry neu und baut dieses Dict
        # frisch auf – alle Merker oben stehen danach wieder leer. Ohne den
        # Zeitstempel liest sich das im Export wie ein Fehler, und der erste
        # Bericht dieser Art kam prompt aus dem Forum.
        "_runtime_started": dt_util.utcnow(),
    }

    get_position_store(hass, entry.entry_id)

    async def _on_ha_started(_: Any) -> None:
        """Start Shutter Pilot when HA is ready."""
        # First of all: the emergency latch must be known before the first
        # module can start a drive, restore_drive_after_close() included.
        await async_load_emergency(hass, entry)
        store = get_position_store(hass, entry.entry_id)
        await store.async_load()
        apply_covers_driven_from_persisted(hass, entry, shutters, store)
        await restore_burglar(hass, entry)
        await restore_drive_after_close(hass, entry, hass.data[DOMAIN][entry.entry_id])
        await setup_cover_position_tracker(hass, entry)
        await async_setup_emergency(hass, entry)
        await setup_window_triggers(hass, entry)
        await setup_brightness_listener(hass, entry)
        await setup_schedulers(hass, entry)
        await setup_elevation_listener(hass, entry)
        # setup_elevation_listener() runs *before* setup_awning_guard() here -
        # that is fine, not an oversight to fix later. evaluate_guard() reads
        # live Home Assistant state and the runtime dict directly every time
        # it is called; it does not depend on awning_guard's own minute tick
        # having populated a cache first. elevation.py calls evaluate_guard()
        # itself before it would extend a guarded cover (see
        # _drive_sun_protect() in elevation.py), so the guard's verdict is
        # always current regardless of setup order here.
        #
        # More generally: once running, every module below is on the same
        # shared minute ticker (_setup_minute_ticker()), but each callback
        # only *starts* its own evaluation as a separate task
        # (hass.async_create_task(...)) - there is no guarantee about the
        # order in which those tasks actually finish relative to each other,
        # this setup order included. Every drive path that can move a
        # guarded cover (awning/roof window) therefore checks the wind/rain/
        # frost guard itself at the moment it decides to drive, rather than
        # relying on another module having already run first.
        await setup_awning_guard(hass, entry)
        await setup_awning_dusk(hass, entry)
        await setup_privacy(hass, entry)
        await setup_reference_run(hass, entry)
        await setup_open_stage2(hass, entry)
        await setup_close_stage2(hass, entry)
        await setup_advent(hass, entry)
        await setup_close_hold(hass, entry)
        await setup_hand_pause(hass, entry)
        await setup_notifications(hass, entry)
        await setup_insect_guard(hass, entry)
        await setup_ventilation(hass, entry)
        await setup_weather(hass, entry)
        _setup_minute_ticker(hass, entry)
        hass.async_create_task(async_restore_positions_on_startup(hass, entry))

    if hass.is_running:
        await _on_ha_started(None)
    else:
        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, _on_ha_started)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    await async_setup_services(hass, entry)
    async_setup_emergency_services(hass)
    entry.async_on_unload(entry.add_update_listener(_async_update_listener))

    # Register sidebar panel (only once)
    await _async_register_panel(hass)

    # Register WebSocket commands (only once)
    _async_register_websocket(hass)

    _LOGGER.info(
        "Shutter Pilot initialized with %d shutters; areas=%s",
        len(shutters),
        area_ids,
    )
    return True


async def _async_update_listener(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Handle options update."""
    # Update cached data only; do not reload entry here.
    # Reloading from inside update listener can race with options persistence and
    # roll back fresh changes.
    if DOMAIN in hass.data and entry.entry_id in hass.data[DOMAIN]:
        data = hass.data[DOMAIN][entry.entry_id]
        shutters = entry.options.get(CONF_SHUTTERS, [])
        if not isinstance(shutters, list):
            _LOGGER.warning(
                "Invalid shutters options type in update listener: %r – resetting to empty list",
                type(shutters),
            )
            shutters = []
        data["shutters"] = shutters

    store = get_position_store(hass, entry.entry_id)
    await store.async_load()
    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        shutters = []
    apply_covers_driven_from_persisted(hass, entry, shutters, store)
    await setup_cover_position_tracker(hass, entry)
    await setup_window_triggers(hass, entry)
    await setup_brightness_listener(hass, entry)
    await setup_schedulers(hass, entry)
    await setup_elevation_listener(hass, entry)
    await setup_awning_guard(hass, entry)
    await setup_awning_dusk(hass, entry)
    await setup_privacy(hass, entry)
    await setup_reference_run(hass, entry)
    await setup_open_stage2(hass, entry)
    await setup_close_stage2(hass, entry)
    await setup_advent(hass, entry)
    await setup_close_hold(hass, entry)
    await setup_hand_pause(hass, entry)
    await setup_notifications(hass, entry)
    await setup_insect_guard(hass, entry)
    await setup_ventilation(hass, entry)
    await async_setup_emergency(hass, entry)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    if DOMAIN in hass.data and entry.entry_id in hass.data[DOMAIN]:
        data = hass.data[DOMAIN][entry.entry_id]
        if isinstance(data, dict):
            for key in (
                "_brightness_unsubs",
                "_window_unsubs",
                "_cover_tracker_unsubs",
                "_awning_guard_unsubs",
                "_privacy_unsubs",
                "_notify_unsubs",
            ):
                for unsub in data.get(key, []):
                    try:
                        unsub()
                    except Exception:
                        pass
                data[key] = []

            cancel_all_verifications(data)
            cancel_all_window_close(data)
            async_unload_emergency(data)

            ticker = data.pop("_minute_ticker_unsub", None)
            if ticker:
                try:
                    ticker()
                except Exception:
                    pass
            data["_minute_callbacks"] = {}
            _LOGGER.debug("Shutter Pilot: all listeners cancelled for unload")

    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok and DOMAIN in hass.data and entry.entry_id in hass.data[DOMAIN]:
        del hass.data[DOMAIN][entry.entry_id]
    return unload_ok


# ---------------------------------------------------------------------------
#  Sidebar Panel
# ---------------------------------------------------------------------------

async def _async_register_panel(hass: HomeAssistant) -> None:
    """Register the Shutter Pilot sidebar panel (idempotent)."""
    if hass.data.get(f"{DOMAIN}_panel_registered"):
        return
    hass.data[f"{DOMAIN}_panel_registered"] = True

    panel_dir = os.path.join(os.path.dirname(__file__), "frontend")
    panel_file = os.path.join(panel_dir, "shutter-pilot-panel.js")

    await hass.http.async_register_static_paths(
        [StaticPathConfig(PANEL_URL, panel_file, cache_headers=False)]
    )

    async_register_built_in_panel(
        hass,
        component_name="custom",
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        frontend_url_path="shutter-pilot",
        # Das Panel bleibt für alle Benutzer sichtbar: Es ist zugleich die
        # Bedienoberfläche für die Rollläden (hoch, runter, Sonnenschutz,
        # Lüften) und die läuft über die normalen cover-Dienste, für die Home
        # Assistant selbst die Rechte prüft. Konfiguriert werden kann hier
        # nichts ohne Administratorrechte: Jeder ändernde WebSocket-Befehl
        # trägt @websocket_api.require_admin, und das Panel blendet die
        # Konfigurationsbereiche bei Nicht-Administratoren aus.
        require_admin=False,
        config={
            "shutter_pilot_version": PANEL_ASSET_VERSION,
            "_panel_custom": {
                "name": "shutter-pilot-panel",
                "embed_iframe": False,
                "trust_external": False,
                "js_url": f"{PANEL_URL}?v={PANEL_ASSET_VERSION}",
            },
        },
    )
    _LOGGER.debug("Shutter Pilot sidebar panel registered")


# ---------------------------------------------------------------------------
#  WebSocket API
# ---------------------------------------------------------------------------

def _async_register_websocket(hass: HomeAssistant) -> None:
    """Register WebSocket commands for the panel (idempotent)."""
    if hass.data.get(f"{DOMAIN}_ws_registered"):
        return
    hass.data[f"{DOMAIN}_ws_registered"] = True

    for cmd in (
        _ws_get_status, _ws_set_auto_mode, _ws_set_master_enabled,
        _ws_set_shutter_automation, _ws_set_sun_protect,
        _ws_save_area, _ws_delete_area,
        _ws_save_shutter, _ws_delete_shutter, _ws_reorder_shutters,
        _ws_save_settings, _ws_export_config,
        _ws_set_ui_mode, _ws_quick_setup,
        _ws_emergency_open, _ws_emergency_reset,
        _ws_shade_targets, _ws_group_drive,
        _ws_set_notify_enabled, _ws_notify_test,
    ):
        websocket_api.async_register_command(hass, cmd)
    _LOGGER.debug("Shutter Pilot WebSocket commands registered")


def _find_entry_data(hass: HomeAssistant) -> tuple:
    """Find the first Shutter Pilot config entry and its runtime data."""
    domain_data = hass.data.get(DOMAIN, {})
    for entry_id, data in domain_data.items():
        if isinstance(data, dict) and "shutters" in data:
            entry = hass.config_entries.async_get_entry(entry_id)
            if entry:
                return entry, data
    return None, None


def _update_entry_options(hass: HomeAssistant, entry: ConfigEntry, new_opts: dict) -> None:
    """Persist new options (deep-copied) to the config entry."""
    hass.config_entries.async_update_entry(entry, options=deepcopy(new_opts))


async def _reload_entry_delayed(hass: HomeAssistant, entry_id: str) -> None:
    """Reload the config entry after a short delay to let persistence settle."""
    await asyncio.sleep(0.5)
    await hass.config_entries.async_reload(entry_id)


def _sun_area_triggers(hass: HomeAssistant, areas: list) -> dict:
    """Compute the real drive times for every sun-mode area.

    The panel used to show the raw sunrise, which ignored the clock bounds and
    the presence jitter – it cannot compute either. Areas without a result are
    left out so an older panel simply falls back to its own display.
    """
    triggers: dict[str, dict] = {}
    now = dt_util.now()
    for area in areas:
        if not isinstance(area, dict):
            continue
        if str(area.get(CONF_AREA_MODE) or "") != AREA_MODE_SUN:
            continue
        area_id = str(area.get(CONF_AREA_ID) or "")
        if not area_id:
            continue
        try:
            details = get_sun_mode_trigger_details(hass, area, now)
        except Exception:  # pragma: no cover - get_status must never go blank
            _LOGGER.exception("Could not compute sun triggers for area %s", area_id)
            continue
        if details.get("up") is None or details.get("down") is None:
            continue
        triggers[area_id] = {
            "up": details["up"].isoformat(),
            "up_bound": details.get("up_bound"),
            "up_bound_time": details.get("up_bound_time"),
            "up_jitter": details.get("up_jitter", 0),
            "down": details["down"].isoformat(),
            "down_bound": details.get("down_bound"),
            "down_bound_time": details.get("down_bound_time"),
            "down_jitter": details.get("down_jitter", 0),
        }
    return triggers


# -- shade_targets ------------------------------------------------------------

@websocket_api.websocket_command({vol.Required("type"): "shutter_pilot/shade_targets"})
@callback
def _ws_shade_targets(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Where the dashboard's sun protection button should drive each cover now.

    Since 2.52.0 only a panel still open from before the update asks this; the
    group buttons run through group_drive now.

    Asked at the click rather than carried in get_status: the second position
    and the levels follow sensors. Read-only, so no admin requirement - the
    drive itself runs through the cover services, which check the rights.
    """
    entry, data = _find_entry_data(hass)
    if not entry or not data:
        connection.send_result(msg["id"], {"targets": {}})
        return
    areas = {
        str(a.get(CONF_AREA_ID) or "").strip(): a
        for a in entry.options.get(CONF_AREAS, [])
        if isinstance(a, dict)
    }
    # Evaluating records hysteresis and level hold; looking must not move them.
    shadow = {
        "sun_cond_state": deepcopy(data.get("sun_cond_state", {})),
        "_shade_level_hold": dict(data.get("_shade_level_hold", {})),
    }
    targets: dict[str, dict] = {}
    for shutter in entry.options.get(CONF_SHUTTERS, []):
        if not isinstance(shutter, dict):
            continue
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        if not cover:
            continue
        area = areas.get(str(shutter.get(CONF_AREA_DOWN_ID) or "").strip())
        position, tilt = manual_shade_target(hass, area, shutter, shadow)
        targets[cover] = {"position": position, "tilt": tilt}
    connection.send_result(msg["id"], {"targets": targets})


# -- group_drive --------------------------------------------------------------

@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/group_drive",
    vol.Required("action"): vol.In(GROUP_ACTIONS),
    vol.Required("covers"): [str],
})
@callback
def _ws_group_drive(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Run a group button of the dashboard in the background.

    No admin requirement, like the cover services the button called before:
    every drive goes through them in this user's context, and Home Assistant
    checks the rights per cover there.
    """
    entry, data = _find_entry_data(hass)
    if not entry or not data:
        connection.send_error(msg["id"], "not_found", "No Shutter Pilot entry")
        return
    count = start_group_drive(
        hass, entry, msg["action"], msg["covers"], connection.context(msg)
    )
    connection.send_result(msg["id"], {"covers": count})


# -- get_status ---------------------------------------------------------------

@websocket_api.websocket_command({vol.Required("type"): "shutter_pilot/get_status"})
@callback
def _ws_get_status(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Return full areas, shutters, and auto-mode states for the panel."""
    entry, data = _find_entry_data(hass)
    if not entry or not data:
        connection.send_result(
            msg["id"],
            {
                # Mid-reload there is no entry data. The panel must be able to
                # tell that from an install without shutters, or the guided
                # setup flashes up on every save.
                "loading": True,
                "areas": [],
                "shutters": [],
                "auto_modes": {},
                "sun_protect_modes": {},
                "master_enabled": True,
                "sun_protect_status": {},
                "settings": {},
                "weather": {},
                "area_triggers": {},
                "version": PANEL_ASSET_VERSION,
            },
        )
        return

    raw_areas = entry.options.get(CONF_AREAS, [])
    areas_out = []
    if isinstance(raw_areas, list):
        for a in raw_areas:
            if isinstance(a, dict):
                areas_out.append(dict(a))

    raw_shutters = entry.options.get(CONF_SHUTTERS, [])
    shutters_out = []
    if isinstance(raw_shutters, list):
        for s in raw_shutters:
            if isinstance(s, dict):
                shutters_out.append(dict(s))

    auto_modes = data.get("auto_modes", {})
    sun_protect_modes = data.get("sun_protect_modes", {})
    master_enabled = data.get("master_enabled", True)
    sun_protect_status = get_sun_protect_status_for_areas(hass, entry, raw_areas if isinstance(raw_areas, list) else [])

    sun_info = {}
    sun_state = hass.states.get("sun.sun")
    if sun_state:
        sun_attrs = sun_state.attributes or {}
        sun_info = {
            "elevation": sun_attrs.get("elevation"),
            # Der Kompasswinkel stand im Panel nur je Bereich, gerechnet aus
            # der Beschattungspruefung. Fuer den Kopfblock ist er eine Angabe
            # ueber den Himmel, nicht ueber einen Bereich.
            "azimuth": sun_attrs.get("azimuth"),
            "next_rising": sun_attrs.get("next_rising"),
            "next_setting": sun_attrs.get("next_setting"),
        }

    connection.send_result(msg["id"], {
        "areas": areas_out,
        "shutters": shutters_out,
        # Not inside the area dicts: the form saves those back as they are.
        "advent": advent_status(hass, raw_areas if isinstance(raw_areas, list) else []),
        # An exclusion list, not an allow list. The awning protection settings
        # were saved and applied but never sent back, so the form stood empty
        # every time it was reopened – it looked as if nothing had been stored,
        # and correcting a wind threshold meant guessing what was in there. An
        # allow list only ever holds for the fields somebody remembered to add
        # to it, which is the same contract that let the elevation switch sit
        # dead in resolve_sun_geometry() for two releases.
        "settings": {
            **{
                k: d
                for k, d in (
                    (CONF_WEATHER_ENTITY, ""),
                    (CONF_VERIFY_ENABLED, False),
                    (CONF_VERIFY_AFTER, DEFAULT_VERIFY_AFTER),
                    (CONF_VERIFY_TOLERANCE, DEFAULT_VERIFY_TOLERANCE),
                    (CONF_VERIFY_RETRIES, DEFAULT_VERIFY_RETRIES),
                    (CONF_MIN_DRIVE_GAP, DEFAULT_MIN_DRIVE_GAP),
                )
            },
            **{
                k: v
                for k, v in (entry.options or {}).items()
                # Areas and shutters have their own keys in this payload, and
                # the master entity id is bookkeeping rather than a setting.
                if k not in (CONF_AREAS, CONF_SHUTTERS)
            },
            # Always the mode that applies, never the raw key: an install from
            # before the setting has none, and the panel must not guess.
            CONF_UI_MODE: effective_ui_mode(entry.options),
        },
        "weather": dict(data.get("weather") or {}),
        "auto_modes": dict(auto_modes) if isinstance(auto_modes, dict) else {},
        "sun_protect_modes": dict(sun_protect_modes)
        if isinstance(sun_protect_modes, dict)
        else {},
        "master_enabled": bool(master_enabled),
        "emergency": emergency_status(hass, entry),
        "burglar": burglar_status(hass, entry),
        "group_runs": group_run_status(hass, entry.entry_id),
        "hand_pause": pause_status(hass, entry),
        "sun_protect_status": sun_protect_status,
        "sun": sun_info,
        "area_triggers": _sun_area_triggers(
            hass, raw_areas if isinstance(raw_areas, list) else []
        ),
        "version": PANEL_ASSET_VERSION,
    })


# -- set_master_enabled -------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_master_enabled",
    vol.Required("enabled"): bool,
})
@callback
def _ws_set_master_enabled(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Toggle global Shutter Pilot master switch."""
    enabled = msg["enabled"]
    entry, data = _find_entry_data(hass)
    if not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    data["master_enabled"] = bool(enabled)
    if entry:
        master_id = str(entry.options.get(CONF_MASTER_ENTITY_ID) or "").strip()
        if master_id:
            hass.async_create_task(
                hass.services.async_call(
                    "switch",
                    "turn_on" if enabled else "turn_off",
                    {"entity_id": master_id},
                )
            )
    connection.send_result(msg["id"], {"ok": True})


# -- emergency_open / emergency_reset -----------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/emergency_open",
})
@websocket_api.async_response
async def _ws_emergency_open(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Trigger the emergency open from the panel (also the way to test it)."""
    entry, data = _find_entry_data(hass)
    if not entry or not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    await async_trigger_emergency(
        hass, entry, source="panel", reason="panel", force_drive=True
    )
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/emergency_reset",
    vol.Optional("force", default=False): bool,
})
@websocket_api.async_response
async def _ws_emergency_reset(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Acknowledge the emergency from the panel."""
    entry, data = _find_entry_data(hass)
    if not entry or not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    try:
        await async_reset_emergency(hass, entry, force=bool(msg.get("force")))
    except Exception as err:  # ServiceValidationError: a trigger still rings
        connection.send_error(msg["id"], "not_allowed", str(err))
        return
    connection.send_result(msg["id"], {"ok": True})


# -- set_auto_mode ------------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_auto_mode",
    vol.Required("area_id"): str,
    vol.Required("enabled"): bool,
})
@callback
def _ws_set_auto_mode(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Toggle auto-mode for an area."""
    area_id, enabled = msg["area_id"], msg["enabled"]
    entry, data = _find_entry_data(hass)
    if not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    data.setdefault("auto_modes", {})[area_id] = enabled
    raw_areas = entry.options.get(CONF_AREAS, []) if entry else []
    for a in raw_areas:
        if not isinstance(a, dict):
            continue
        if str(a.get(CONF_AREA_ID) or "") != area_id:
            continue
        eid = str(a.get(CONF_AREA_AUTO_ENTITY_ID) or "").strip()
        if eid:
            hass.async_create_task(
                hass.services.async_call("switch", "turn_on" if enabled else "turn_off", {"entity_id": eid})
            )
        break
    connection.send_result(msg["id"], {"ok": True})


# -- set_sun_protect ----------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_sun_protect",
    vol.Required("area_id"): str,
    vol.Required("enabled"): bool,
})
@callback
def _ws_set_sun_protect(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Toggle the sun protection of one area, straight from the panel."""
    area_id, enabled = str(msg["area_id"]).strip(), msg["enabled"]
    entry, data = _find_entry_data(hass)
    if not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    # Same order as set_auto_mode: runtime value first so the next evaluation
    # already sees it, then the switch entity, which is the display in Home
    # Assistant. Setting only the switch would lose the change on a reload.
    data.setdefault("sun_protect_modes", {})[area_id] = enabled
    # The id comes from the runtime registry, not from the options: this switch
    # does not write itself back into the config entry, so that adding it costs
    # no extra reload during setup.
    eid = str((data.get("sun_protect_entities") or {}).get(area_id) or "").strip()
    if not eid:
        raw_areas = entry.options.get(CONF_AREAS, []) if entry else []
        eid = next(
            (
                str(a.get(CONF_AREA_SUN_PROTECT_ENTITY_ID) or "").strip()
                for a in raw_areas
                if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") == area_id
            ),
            "",
        )
    if eid:
        hass.async_create_task(
            hass.services.async_call("switch", "turn_on" if enabled else "turn_off", {"entity_id": eid})
        )
    connection.send_result(msg["id"], {"ok": True})


# -- set_shutter_automation ---------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_shutter_automation",
    vol.Required("cover_entity_id"): str,
    vol.Required("enabled"): bool,
})
@callback
def _ws_set_shutter_automation(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Toggle automation for a single shutter, straight from the panel."""
    cover, enabled = str(msg["cover_entity_id"]).strip(), msg["enabled"]
    entry, data = _find_entry_data(hass)
    if not data:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    # Laufzeitwert sofort setzen, damit die nächste Auswertung ihn schon sieht,
    # und den Schalter nachziehen – der ist die Anzeige in Home Assistant.
    data.setdefault("shutter_automation", {})[cover] = enabled
    raw_shutters = entry.options.get(CONF_SHUTTERS, []) if entry else []
    for s in raw_shutters:
        if not isinstance(s, dict):
            continue
        if str(s.get(CONF_COVER_ENTITY_ID) or "").strip() != cover:
            continue
        eid = _own_automation_switch(hass, entry, cover) or str(
            s.get(CONF_SHUTTER_AUTO_ENTITY_ID) or ""
        ).strip()
        if eid:
            hass.async_create_task(
                hass.services.async_call("switch", "turn_on" if enabled else "turn_off", {"entity_id": eid})
            )
        break
    connection.send_result(msg["id"], {"ok": True})


# -- reorder_shutters ---------------------------------------------------------

def _reordered_shutters(shutters: list, order: list[str]) -> list:
    """The stored list in the requested order.

    Covers named in `order` come first, in that order; whatever is not named
    keeps its relative place behind them, so a stale or partial request from
    an older panel can never drop a shutter. A cover is matched by position in
    the list, not by dict, so a (legacy) duplicate entry is moved once and the
    second one is kept.
    """
    remaining = list(range(len(shutters)))
    picked: list[int] = []
    for cover in order:
        wanted = str(cover or "").strip()
        for idx in remaining:
            s = shutters[idx]
            if isinstance(s, dict) and str(s.get(CONF_COVER_ENTITY_ID) or "").strip() == wanted:
                picked.append(idx)
                remaining.remove(idx)
                break
    return [shutters[i] for i in picked + remaining]


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/reorder_shutters",
    vol.Required("order"): [str],
})
@websocket_api.async_response
async def _ws_reorder_shutters(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Store the shutters in the order the panel arranged them.

    The order of the list *is* the drive order: every drive path walks it and
    staggers by the area delay. Reloads the entry only when something moved,
    since a reload resets the runtime markers.
    """
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    opts = deepcopy(dict(entry.options or {}))
    shutters = opts.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        connection.send_result(msg["id"], {"ok": True, "changed": False})
        return
    new = _reordered_shutters(shutters, msg["order"])
    if all(a is b for a, b in zip(new, shutters)):
        connection.send_result(msg["id"], {"ok": True, "changed": False})
        return
    opts[CONF_SHUTTERS] = new
    _update_entry_options(hass, entry, opts)
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True, "changed": True})


# -- save_area (create / update) ----------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/save_area",
    vol.Required("area"): dict,
})
@websocket_api.async_response
async def _ws_save_area(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Create or update an area. The 'area' dict must contain at least 'id'."""
    entry, data = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    area_data = msg["area"]
    area_id = str(area_data.get("id") or "").strip()
    if not area_id:
        connection.send_error(msg["id"], "invalid", "area.id is required")
        return
    opts = deepcopy(dict(entry.options or {}))
    areas = opts.setdefault(CONF_AREAS, [])
    idx = next((i for i, a in enumerate(areas) if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") == area_id), None)
    if idx is not None:
        areas[idx].update(area_data)
    else:
        areas.append(area_data)
    _update_entry_options(hass, entry, opts)
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True})


def _drop_registry_entries(
    hass: HomeAssistant, entry: ConfigEntry, uids: list[tuple[str, str]]
) -> None:
    """Remove our own entities from the registry after a delete.

    Home Assistant keeps a registry entry once an entity has existed, so a
    deleted area or shutter leaves its switches and sensors behind as
    "restored" ghosts. That is not only untidy: the entity id stays claimed,
    so re-adding the same shutter yields `..._2`, and the options still hold
    the *old* id – `_apply_shutter_automation_state()` then writes to an
    entity nobody sees while the panel shows the checkbox it wrote.

    Missing entries are skipped, so this is safe for setups that never had
    the entity in the first place (an area without sun protection, a shutter
    that is not an awning).
    """
    registry = er.async_get(hass)
    for domain, uid in uids:
        entity_id = registry.async_get_entity_id(domain, DOMAIN, uid)
        if entity_id:
            registry.async_remove(entity_id)


def _area_registry_uids(entry: ConfigEntry, area_id: str) -> list[tuple[str, str]]:
    """Every entity one area owns. Keep in step with switch/sensor/binary_sensor."""
    return [
        ("switch", f"{entry.entry_id}_auto_area_{area_id}"),
        ("switch", f"{entry.entry_id}_sun_protect_area_{area_id}"),
        ("sensor", f"{entry.entry_id}_next_action_{area_id}"),
        ("binary_sensor", f"{entry.entry_id}_sun_protection_{area_id}"),
    ]


def _shutter_registry_uids(entry: ConfigEntry, cover: str) -> list[tuple[str, str]]:
    """Every entity one shutter or awning owns."""
    return [
        ("switch", f"{entry.entry_id}_auto_shutter_{cover.replace('.', '_')}"),
        ("binary_sensor", f"{entry.entry_id}_awning_guard_{cover}"),
    ]


def _own_automation_switch(
    hass: HomeAssistant, entry: ConfigEntry, cover: str
) -> str:
    """The automation switch that belongs to this cover, or "".

    Looked up in the registry by the unique id the switch is created with, not
    read from the stored shutter: that stored value is a copy, and a copy can
    point at another cover's switch (see the heal in switch.py).
    """
    domain, uid = _shutter_registry_uids(entry, cover)[0]
    return er.async_get(hass).async_get_entity_id(domain, DOMAIN, uid) or ""


# -- delete_area --------------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/delete_area",
    vol.Required("area_id"): str,
})
@websocket_api.async_response
async def _ws_delete_area(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Delete an area by id."""
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    area_id = msg["area_id"]
    opts = deepcopy(dict(entry.options or {}))
    areas = opts.setdefault(CONF_AREAS, [])
    opts[CONF_AREAS] = [a for a in areas if not (isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") == area_id)]
    _update_entry_options(hass, entry, opts)
    # Bis 2.18.0 wurde hier nur der Automatik-Schalter entfernt. Der
    # Sonnenschutz-Schalter, der Sensor "naechste Fahrt" und der Binaersensor
    # "Sonnenschutz aktiv" blieben als Geister stehen.
    _drop_registry_entries(hass, entry, _area_registry_uids(entry, area_id))
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True})


def _apply_shutter_automation_state(
    hass: HomeAssistant, entry: ConfigEntry, shutter: dict
) -> None:
    """Keep the per-shutter automation switch in step with the saved value.

    The checkbox in the panel writes into the options, the switch entity is
    what the automation actually reads. Without this the two would drift apart
    after a reload, because the switch restores its own last state.
    """
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not cover:
        return
    enabled = bool(shutter.get(CONF_SHUTTER_AUTOMATION_ENABLED, True))

    data = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if isinstance(data, dict):
        data.setdefault("shutter_automation", {})[cover] = enabled

    switch_id = str(shutter.get(CONF_SHUTTER_AUTO_ENTITY_ID) or "").strip()
    if not switch_id:
        return
    state = hass.states.get(switch_id)
    if state is not None and (str(state.state).lower() in ("on", "true", "1")) == enabled:
        return
    hass.async_create_task(
        hass.services.async_call(
            "switch",
            "turn_on" if enabled else "turn_off",
            {"entity_id": switch_id},
        )
    )


# -- save_shutter (create / update) -------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/save_shutter",
    vol.Required("shutter"): dict,
    vol.Optional("index"): vol.Any(int, None),
})
@websocket_api.async_response
async def _ws_save_shutter(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Create or update a shutter. Pass index to update, omit to create."""
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    shutter_data = msg["shutter"]
    idx = msg.get("index")
    opts = deepcopy(dict(entry.options or {}))
    shutters = opts.setdefault(CONF_SHUTTERS, [])

    # Derselbe Rollladen zweimal angelegt, mit verschiedenen Bereichen, faehrt
    # im Minutentakt hin und her: jeder Eintrag entscheidet fuer sich, und die
    # beiden widersprechen sich. Das ist keine Einstellung, die jemand meint –
    # es passiert durch einen Fehlklick, und im Panel sieht man es kaum.
    cover = str(shutter_data.get(CONF_COVER_ENTITY_ID) or "").strip()
    if cover:
        clash = next(
            (
                other
                for i, other in enumerate(shutters)
                if isinstance(other, dict)
                and i != idx
                and str(other.get(CONF_COVER_ENTITY_ID) or "").strip() == cover
            ),
            None,
        )
        if clash is not None:
            connection.send_error(
                msg["id"],
                "duplicate_cover",
                f"{cover} is already configured as "
                f"\"{clash.get(CONF_NAME) or cover}\"",
            )
            return

    # Die Schalter-Entitaet gehoert zu *diesem* Cover. Wer an einem bestehenden
    # Eintrag die Cover-Entitaet tauscht (oder ihn als Dachfenster uebernimmt),
    # nimmt sonst den Schalter des alten Covers mit, und beide Eintraege
    # schalten zusammen (Fatmax, simon42 #205).
    own = _own_automation_switch(hass, entry, cover) if cover else ""
    if own:
        shutter_data[CONF_SHUTTER_AUTO_ENTITY_ID] = own
    else:
        shutter_data.pop(CONF_SHUTTER_AUTO_ENTITY_ID, None)

    # Write the panel mode down before the first cover exists: without the key
    # it is derived from "are there covers", and would flip to expert here.
    opts.setdefault(CONF_UI_MODE, effective_ui_mode(entry.options))

    if idx is not None and 0 <= idx < len(shutters):
        shutters[idx] = shutter_data
    else:
        shutters.append(shutter_data)
    _update_entry_options(hass, entry, opts)
    _apply_shutter_automation_state(hass, entry, shutter_data)
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True})


# -- save_settings (global options) -------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/save_settings",
    vol.Required("settings"): dict,
})
@websocket_api.async_response
async def _ws_save_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Store global options such as the weather entity."""
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    opts = deepcopy(dict(entry.options or {}))
    for key, value in msg["settings"].items():
        if key in (CONF_AREAS, CONF_SHUTTERS):
            continue  # areas and shutters have their own commands
        if key == CONF_NOTIFY_ENABLED:
            # Own command, same reason as the view: the form's copy may be
            # older than the switch (the 2.46.2 bug, for notifications).
            continue
        if key == CONF_UI_MODE:
            # Has its own command. The settings form holds a copy from when it
            # was opened and would turn the switch back.
            continue
        if key == CONF_EMERGENCY_ENTITIES:
            # The panel keeps an empty slot for the next trigger; blanks and
            # doubles are not triggers.
            cleaned: list[str] = []
            for item in value if isinstance(value, list) else []:
                entity_id = str(item or "").strip()
                if entity_id and entity_id not in cleaned:
                    cleaned.append(entity_id)
            value = cleaned
        opts[key] = value
    _update_entry_options(hass, entry, opts)
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True})


# -- notifications -------------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_notify_enabled",
    vol.Required("enabled"): bool,
})
@callback
def _ws_set_notify_enabled(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Notifications on or off, without a reload - like the view switch."""
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    async_set_notify_enabled(hass, entry, msg["enabled"])
    connection.send_result(msg["id"], {"ok": True, "enabled": msg["enabled"]})


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/notify_test",
    vol.Required("targets"): [str],
})
@websocket_api.async_response
async def _ws_notify_test(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Send a test message to the targets in the form, saved or not."""
    sent = await async_send_test(hass, msg["targets"])
    connection.send_result(msg["id"], {"sent": sent})


# -- set_ui_mode (simple / expert panel) --------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/set_ui_mode",
    vol.Required("mode"): vol.In([UI_MODE_SIMPLE, UI_MODE_EXPERT]),
})
@callback
def _ws_set_ui_mode(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Switch the panel between simple and expert mode.

    Deliberately not routed through save_settings: that reloads the entry, and
    a reload drops running timers (a pending window return, a shading hold).
    Nothing in the backend reads this key, so there is nothing to reload for.
    """
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    opts = deepcopy(dict(entry.options or {}))
    opts[CONF_UI_MODE] = msg["mode"]
    _update_entry_options(hass, entry, opts)
    connection.send_result(msg["id"], {"ok": True, "mode": msg["mode"]})


# -- quick_setup (guided first steps) -----------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/quick_setup",
    vol.Required("area"): dict,
    vol.Required("shutters"): [dict],
})
@websocket_api.async_response
async def _ws_quick_setup(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Store one area and its shutters in a single step.

    The guided setup would otherwise call save_area and then save_shutter once
    per cover. Each of those reloads the entry half a second later, and while
    it reloads there is no entry data – the next call answers "not found" and
    the user ends up with an area and half of the shutters. One write, one
    reload.
    """
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    area_data = dict(msg["area"])
    area_id = str(area_data.get(CONF_AREA_ID) or "").strip()
    if not area_id:
        connection.send_error(msg["id"], "invalid", "area.id is required")
        return

    opts = deepcopy(dict(entry.options or {}))
    areas = opts.setdefault(CONF_AREAS, [])
    idx = next(
        (
            i for i, a in enumerate(areas)
            if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") == area_id
        ),
        None,
    )
    if idx is not None:
        areas[idx].update(area_data)
    else:
        areas.append(area_data)

    opts.setdefault(CONF_UI_MODE, effective_ui_mode(entry.options))
    shutters = opts.setdefault(CONF_SHUTTERS, [])
    taken = {
        str(s.get(CONF_COVER_ENTITY_ID) or "").strip()
        for s in shutters
        if isinstance(s, dict)
    }
    added: list[dict] = []
    skipped: list[str] = []
    for raw in msg["shutters"]:
        shutter = dict(raw)
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        if not cover:
            continue
        # Same bar as save_shutter: one cover twice drives back and forth.
        if cover in taken:
            skipped.append(cover)
            continue
        taken.add(cover)
        own = _own_automation_switch(hass, entry, cover)
        if own:
            shutter[CONF_SHUTTER_AUTO_ENTITY_ID] = own
        else:
            shutter.pop(CONF_SHUTTER_AUTO_ENTITY_ID, None)
        shutters.append(shutter)
        added.append(shutter)

    _update_entry_options(hass, entry, opts)
    for shutter in added:
        _apply_shutter_automation_state(hass, entry, shutter)
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(
        msg["id"], {"ok": True, "added": len(added), "skipped": skipped}
    )


# -- delete_shutter -----------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "shutter_pilot/delete_shutter",
    vol.Required("index"): int,
})
@websocket_api.async_response
async def _ws_delete_shutter(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Delete a shutter by index."""
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    idx = msg["index"]
    opts = deepcopy(dict(entry.options or {}))
    shutters = opts.setdefault(CONF_SHUTTERS, [])
    removed = shutters.pop(idx) if 0 <= idx < len(shutters) else None
    _update_entry_options(hass, entry, opts)
    cover = str((removed or {}).get(CONF_COVER_ENTITY_ID) or "").strip()
    if cover:
        _drop_registry_entries(hass, entry, _shutter_registry_uids(entry, cover))
    hass.async_create_task(_reload_entry_delayed(hass, entry.entry_id))
    connection.send_result(msg["id"], {"ok": True})


# -- export_config ------------------------------------------------------------

@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "shutter_pilot/export_config"})
@websocket_api.async_response
async def _ws_export_config(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Return every setting plus the shading decision of this moment.

    Admin only, like every other write command here – the report names each
    entity of the installation, which is more than a guest account should get
    handed in one piece.
    """
    entry, _ = _find_entry_data(hass)
    if not entry:
        connection.send_error(msg["id"], "not_found", "No entry found")
        return
    from .export import async_build_export

    connection.send_result(msg["id"], await async_build_export(hass, entry))
