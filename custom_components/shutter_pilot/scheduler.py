"""Time-based scheduler for shutter up/down (per area, time/sun modes)."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .burglar import note_burglar_morning
from .const import (
    DOMAIN,
    CONF_AREAS,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    AREA_MODE_TIME,
    AREA_MODE_SUN,
    CONF_AREA_DRIVE_DELAY,
    CONF_AREA_DOWN_ID,
    CONF_AREA_NO_UP_CATCH_UP,
    DEFAULT_AREA_DRIVE_DELAY,
    CONF_SHUTTERS,
    CONF_COVER_ENTITY_ID,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_DRIVE_AFTER_CLOSE_UP,
    ROLE_CLOSED,
    ROLE_CLOSED_ALT,
    ROLE_OPEN,
)
from .close_hold import close_hold_active, note_close_held, register_down_runner
from .helpers import (
    automated_up_blocked,
    no_up_condition_cleared,
    remember_drive_after_close,
    resolve_close_role,
    resolve_open_role,
    clear_manual_override_for_covers,
    clear_stale_window_cycle_after_automated_up,
    filter_shutters_by_area,
    role_position,
    get_tilt_for_role,
    is_auto_enabled,
    is_shutter_automation_enabled,
    shutter_held,
    privacy_active,
    privacy_hold_tilt,
    hand_pause_until,
    note_privacy_missed_up,
    note_privacy_superseded,
    register_minute_callback,
    set_cover_position,
    should_skip_automated_up,
    sun_protect_area_ids_from_options,
)
from .schedule_times import (
    get_sun_mode_triggers,
    get_time_mode_triggers,
    parse_time,
    scheduled_role_now,
)
from .window_helper import (
    get_deferred_close_position,
    get_effective_close_position,
    is_window_open_or_tilted,
)
from .hand_pause import DOWN, UP, note_pause_missed, register_pause_runner
from .group_actions import run_group_light_action

_LOGGER = logging.getLogger(__name__)

# Kept for backwards compatibility with existing imports/tests.
_parse_time = parse_time


async def setup_schedulers(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Set up time-based and sun-based schedulers."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return

    data.setdefault("drive_after_close_pending", {})
    # Pending-Fahrten: Wenn Scheduler im Hoch-Fenster wegen Dunkelheit blockiert,
    # soll die Helligkeitslogik später „nachholen" dürfen (z. B. Living 05:00–06:00,
    # Lux steigt aber erst 06:33 über Schwelle).
    pending_up: dict[str, object] = data.setdefault("_pending_up", {})

    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        _LOGGER.warning(
            "Invalid shutters options type in scheduler: %r – resetting to empty list",
            type(shutters),
        )
        shutters = []
    areas = entry.options.get(CONF_AREAS, [])
    if not isinstance(areas, list):
        areas = []

    sun_protect_area_ids = sun_protect_area_ids_from_options(areas)
    areas_by_id = {
        str(a.get(CONF_AREA_ID) or ""): a for a in areas if isinstance(a, dict)
    }

    covers_driven_up: set[str] = data.setdefault("covers_driven_up", set())
    covers_driven_down: set[str] = data.setdefault("covers_driven_down", set())

    async def drive_shutters(
        shutter_list: list[dict],
        direction_up: bool,
        direction: str,
        delay: int,
        apply_lock_protection: bool = False,
        area_id: str = "",
    ) -> int:
        moved = 0
        driven_covers: list[str] = []
        area_cfg = areas_by_id.get(area_id)
        role = ROLE_OPEN if direction_up else ROLE_CLOSED
        for shutter in shutter_list:
            cover = shutter.get(CONF_COVER_ENTITY_ID)
            if not cover:
                continue
            if not is_shutter_automation_enabled(hass, entry, shutter) or shutter_held(
                hass, entry, shutter
            ):
                _LOGGER.info("%s: %s übersprungen (Automatik aus, gesperrt oder Sturm)", direction, cover)
                continue
            if hand_pause_until(hass, entry, area_cfg, cover):
                note_pause_missed(hass, entry, data, cover, UP if direction_up else DOWN)
                continue
            # Sichtschutz haelt nur das Hochfahren zurueck; das Zufahren laeuft
            # weiter. Die Hochfahrt wird vorgemerkt und nach dem Ende nachgeholt.
            if direction_up:
                note_burglar_morning(hass, entry, shutter)
            if direction_up and privacy_active(hass, shutter):
                note_privacy_missed_up(data, cover)
                _LOGGER.info("%s: %s uebersprungen (Sichtschutz aktiv)", direction, cover)
                continue
            # Some shutters should only close part way – against frost, or on a
            # mild evening. The area decides when, the shutter decides how far.
            shutter_role = role
            if direction_up:
                # Bei Frost nicht bis in den Kasten (MartyBr, simon42 #268).
                shutter_role = resolve_open_role(hass, area_cfg, shutter, data)
            else:
                shutter_role = resolve_close_role(hass, area_cfg, shutter, data)
                if shutter_role != ROLE_CLOSED:
                    _LOGGER.info(
                        "%s: %s closes only part way (%s)",
                        direction, cover, shutter_role,
                    )
            position = role_position(shutter, shutter_role)
            tilt = get_tilt_for_role(shutter, shutter_role)
            drive_after = shutter.get(CONF_DRIVE_AFTER_CLOSE, False)
            if apply_lock_protection and drive_after and is_window_open_or_tilted(hass, shutter):
                remember_drive_after_close(
                    hass, entry, data, cover,
                    position=position, tilt=tilt, reason=direction, shutter=shutter,
                )
                # Die Abwärtsfahrt ist beschlossen, sie steht nur noch aus.
                # Ohne diese zwei Zeilen bleibt der Rollladen als "heute
                # hochgefahren" vermerkt – und der nächste Morgen überspringt
                # genau ihn, während alle anderen hochfahren.
                covers_driven_down.add(cover)
                covers_driven_up.discard(cover)
                note_privacy_superseded(data, cover)
                _LOGGER.info(
                    "%s: %s Fenster offen – Fahrt wird nach Schließen ausgeführt (drive_after_close)",
                    direction, cover,
                )
                # Optional: schon so weit fahren, wie das offene Fenster es
                # zulaesst. Die volle Fahrt bleibt vorgemerkt.
                vent_pos = get_deferred_close_position(hass, shutter)
                if vent_pos is not None:
                    if moved > 0 and delay > 0:
                        await asyncio.sleep(delay)
                    if await set_cover_position(
                        hass, entry, cover, vent_pos,
                        f"{direction} (Fenster offen – Lüftungsposition)",
                        area_id=area_id,
                    ):
                        driven_covers.append(cover)
                        moved += 1
                continue
            eff_pos = position
            if apply_lock_protection:
                eff_pos = get_effective_close_position(hass, shutter, position)
            try:
                if direction_up and should_skip_automated_up(
                    hass,
                    entry,
                    shutter,
                    data,
                    sun_protect_area_ids,
                    within_up_window=True,
                    area=area_cfg,
                ):
                    _LOGGER.info(
                        "%s: %s übersprungen (Sonnenschutz/manuelle Position)",
                        direction,
                        cover,
                    )
                    continue
                # Erst nach der Ueberspringen-Pruefung: ein Rollladen, den die
                # Beschattung oder eine Handfahrt ohnehin haelt, soll nichts
                # vormerken. Eigener Haken, nicht drive_after_close – das wuerde
                # bestehenden Installationen die Morgenfahrt nehmen.
                if (
                    direction_up
                    and shutter.get(CONF_DRIVE_AFTER_CLOSE_UP, False)
                    and is_window_open_or_tilted(hass, shutter)
                ):
                    remember_drive_after_close(
                        hass, entry, data, cover,
                        position=position, tilt=tilt, reason=direction,
                        shutter=shutter,
                    )
                    covers_driven_up.add(cover)
                    covers_driven_down.discard(cover)
                    _LOGGER.info(
                        "%s: %s Fenster offen – Hochfahrt wird nach Schließen ausgeführt (drive_after_close_up)",
                        direction, cover,
                    )
                    continue
                if moved > 0 and delay > 0:
                    await asyncio.sleep(delay)
                if not direction_up:
                    tilt = privacy_hold_tilt(hass, data, shutter, cover, tilt)
                await set_cover_position(
                    hass,
                    entry,
                    cover,
                    eff_pos,
                    direction,
                    tilt_position=tilt,
                    area_id=area_id,
                )
                if direction_up:
                    covers_driven_up.add(cover)
                    covers_driven_down.discard(cover)
                    clear_stale_window_cycle_after_automated_up(data, cover)
                else:
                    covers_driven_down.add(cover)
                    covers_driven_up.discard(cover)
                    note_privacy_superseded(data, cover)
                driven_covers.append(cover)
                moved += 1
                if eff_pos != position:
                    _LOGGER.info("%s: %s -> %d%% (Aussperrschutz)", direction, cover, int(eff_pos))
            except Exception as e:
                _LOGGER.warning("Failed %s %s: %s", direction, cover, e)

        if driven_covers:
            await clear_manual_override_for_covers(hass, entry, driven_covers)
        return moved

    async def _run_up_async(
        area: dict, trigger: str = "scheduler", only: set[str] | None = None
    ) -> None:
        area_id = str(area.get(CONF_AREA_ID) or "")
        if not area_id:
            return
        if not is_auto_enabled(hass, entry, area):
            _LOGGER.info("[%s] area=%s: auto disabled – skipping UP", trigger, area_id)
            return
        # Only opening is gated. Closing has to keep running under a holiday
        # flag, or the house would stand open to the street all evening.
        blocked = automated_up_blocked(hass, area, data)
        if blocked:
            _LOGGER.info(
                "[%s] area=%s: UP blocked (%s) – shutters stay down",
                trigger, area_id, blocked,
            )
            if blocked == "condition" and area.get(CONF_AREA_NO_UP_CATCH_UP):
                no_up_missed[area_id] = dt_util.as_local(dt_util.now()).date()
            return
        filtered = filter_shutters_by_area(
            shutters, area_id, use_up=True, shutters_only=True
        )
        filtered = [s for s in filtered if (s.get(CONF_COVER_ENTITY_ID) or "") not in covers_driven_up]
        if only is not None:
            filtered = [s for s in filtered if s.get(CONF_COVER_ENTITY_ID) in only]
        if trigger == "catch-up":
            # Only who still belongs up: a shutter whose evening has begun stays down.
            filtered = [
                s
                for s in filtered
                if scheduled_role_now(
                    hass, area, areas_by_id.get(str(s.get(CONF_AREA_DOWN_ID) or ""))
                )
                == ROLE_OPEN
            ]
        if not filtered:
            return
        if only is None:
            pending_up.pop(area_id, None)
        try:
            delay = max(0, int(area.get(CONF_AREA_DRIVE_DELAY, DEFAULT_AREA_DRIVE_DELAY)))
        except (TypeError, ValueError):
            delay = DEFAULT_AREA_DRIVE_DELAY
        moved = await drive_shutters(
            filtered, True, f"Schedule up ({area_id})", delay,
            apply_lock_protection=False, area_id=area_id,
        )
        # Not for a single cover made up later: the light went with the area.
        if moved > 0 and only is None:
            await run_group_light_action(hass, entry, area_id, "up")

    def _run_up(
        area: dict, trigger: str = "scheduler", only: set[str] | None = None
    ) -> None:
        hass.async_create_task(_run_up_async(area, trigger=trigger, only=only))

    async def _run_down_async(
        area: dict, trigger: str = "scheduler", only: set[str] | None = None
    ) -> None:
        area_id = str(area.get(CONF_AREA_ID) or "")
        if not area_id:
            return
        if not is_auto_enabled(hass, entry, area):
            _LOGGER.info("[%s] area=%s: auto disabled – skipping DOWN", trigger, area_id)
            return
        if close_hold_active(hass, area, data):
            _LOGGER.info("[%s] area=%s: DOWN held (do not close yet) – made up later", trigger, area_id)
            note_close_held(data, area_id)
            return
        filtered = filter_shutters_by_area(
            shutters, area_id, use_up=False, shutters_only=True
        )
        filtered = [s for s in filtered if (s.get(CONF_COVER_ENTITY_ID) or "") not in covers_driven_down]
        if only is not None:
            filtered = [s for s in filtered if s.get(CONF_COVER_ENTITY_ID) in only]
        if not filtered:
            return
        try:
            delay = max(0, int(area.get(CONF_AREA_DRIVE_DELAY, DEFAULT_AREA_DRIVE_DELAY)))
        except (TypeError, ValueError):
            delay = DEFAULT_AREA_DRIVE_DELAY
        moved = await drive_shutters(
            filtered, False, f"Schedule down ({area_id})",
            delay, apply_lock_protection=True, area_id=area_id,
        )
        if moved > 0 and only is None:
            await run_group_light_action(hass, entry, area_id, "down")

    def _run_down(
        area: dict, trigger: str = "scheduler", only: set[str] | None = None
    ) -> None:
        hass.async_create_task(_run_down_async(area, trigger=trigger, only=only))

    for area in areas:
        if isinstance(area, dict) and str(area.get(CONF_AREA_MODE) or "") in (AREA_MODE_TIME, AREA_MODE_SUN):
            register_down_runner(
                data, str(area.get(CONF_AREA_ID) or ""),
                lambda a: _run_down(a, trigger="close-hold"),
            )
            own_id = str(area.get(CONF_AREA_ID) or "")
            register_pause_runner(
                data, UP, own_id, lambda a, only: _run_up(a, "hand-pause", only)
            )
            register_pause_runner(
                data, DOWN, own_id, lambda a, only: _run_down(a, "hand-pause", only)
            )

    # Fixed-time schedule: run every minute, fire only once per event per day.
    # On setup/reload we pre-mark already-passed times for today to avoid
    # immediate catch-up movement after restart.
    fired_today = data.setdefault("_scheduler_fired", {})
    # Area id -> day its opening was held back. In memory only, like the fired
    # markers: after a restart nothing is made up.
    no_up_missed: dict[str, object] = data.setdefault("_no_up_missed", {})
    setup_now = dt_util.as_local(dt_util.now())
    setup_today = setup_now.date()
    setup_time = setup_now.time()
    for area in areas:
        if not isinstance(area, dict):
            continue
        if str(area.get(CONF_AREA_MODE) or "") != AREA_MODE_TIME:
            continue
        area_id = str(area.get(CONF_AREA_ID) or "")
        if not area_id:
            continue
        up_t, down_t = get_time_mode_triggers(hass, area, setup_now)
        if setup_time >= up_t:
            fired_today[f"up_{area_id}"] = setup_today
        if setup_time >= down_t:
            fired_today[f"down_{area_id}"] = setup_today

    fired_sun_up: dict[str, object] = data.setdefault("_sun_fired_up", {})
    fired_sun_down: dict[str, object] = data.setdefault("_sun_fired_down", {})

    # Sun mode: wie Zeit-Modus – bei Start/Reload kein sofortiges Nachholen-UP im Tagesfenster
    # (sonst z. B. Sonnenschutz-Teilposition wieder auf „offen" gezogen).
    for sun_area in areas:
        if not isinstance(sun_area, dict):
            continue
        if str(sun_area.get(CONF_AREA_MODE) or "") != AREA_MODE_SUN:
            continue
        sun_area_id = str(sun_area.get(CONF_AREA_ID) or "")
        if not sun_area_id:
            continue
        trig_up, trig_down = get_sun_mode_triggers(hass, sun_area, setup_now)
        if trig_up is None or trig_down is None:
            continue
        if trig_up <= setup_now < trig_down:
            fired_sun_up[sun_area_id] = setup_today
            _LOGGER.debug(
                "[sun-scheduler] area=%s: Start im Tagesfenster – UP für heute als erledigt markiert",
                sun_area_id,
            )
        if trig_down.date() == setup_today and setup_now >= trig_down:
            fired_sun_down[sun_area_id] = setup_today
            _LOGGER.debug(
                "[sun-scheduler] area=%s: Start nach Sonnenuntergang – DOWN für heute als erledigt markiert",
                sun_area_id,
            )

    def _catch_up_tick(now_local: datetime) -> None:
        """Run the openings the "do not open" condition held back (GitHub #14)."""
        for area_id, day in list(no_up_missed.items()):
            area = areas_by_id.get(area_id)
            if area is None or day != now_local.date():
                no_up_missed.pop(area_id, None)
                continue
            if not is_auto_enabled(hass, entry, area):
                continue
            if not no_up_condition_cleared(hass, area, data):
                continue
            if automated_up_blocked(hass, area, data):
                continue
            no_up_missed.pop(area_id, None)
            _LOGGER.info("[catch-up] area=%s: condition ended – running UP", area_id)
            _run_up(area, trigger="catch-up")

    def _sun_minute_tick(now_local: datetime) -> None:
        """Sun mode: drive by computed trigger times every minute.

        We do *not* rely on async_track_sunrise/sunset alone: after the astronomical
        sunrise, HA's next_rising points at tomorrow, so offset triggers for *today*
        are often never scheduled. A periodic check matches time/brightness reliability.
        """
        today = now_local.date()
        for area in areas:
            if not isinstance(area, dict):
                continue
            if str(area.get(CONF_AREA_MODE) or "") != AREA_MODE_SUN:
                continue
            area_id = str(area.get(CONF_AREA_ID) or "")
            if not area_id:
                continue
            trigger_up, trigger_down = get_sun_mode_triggers(hass, area, now_local)
            if trigger_up is None or trigger_down is None:
                continue

            # UP once per day: after sunrise+offset, before sunset+offset (day window)
            if fired_sun_up.get(area_id) != today:
                if trigger_up <= now_local < trigger_down and is_auto_enabled(
                    hass, entry, area
                ):
                    fired_sun_up[area_id] = today
                    _LOGGER.info(
                        "[sun-minute] area=%s: UP window (trigger=%s) – running UP",
                        area_id,
                        trigger_up.isoformat(),
                    )
                    _run_up(area, trigger="sun-minute")

            # DOWN once per day: after sunset+offset on that calendar day.
            # get_sun_mode_triggers() returns local time, so comparing its date
            # against the local date is sound – with a UTC value a late trigger
            # would fall on tomorrow's date here and never run.
            if fired_sun_down.get(area_id) != today:
                if (
                    trigger_down.date() == today
                    and now_local >= trigger_down
                    and is_auto_enabled(hass, entry, area)
                ):
                    fired_sun_down[area_id] = today
                    _LOGGER.info(
                        "[sun-minute] area=%s: DOWN (trigger=%s) – running DOWN",
                        area_id,
                        trigger_down.isoformat(),
                    )
                    _run_down(area, trigger="sun-minute")

    @callback
    def _scheduler_tick(now: datetime) -> None:
        now_local = dt_util.as_local(now)
        today = now_local.date()
        t = now_local.time()
        for area in areas:
            if not isinstance(area, dict):
                continue
            if str(area.get(CONF_AREA_MODE) or "") != AREA_MODE_TIME:
                continue
            area_id = str(area.get(CONF_AREA_ID) or "")
            if not area_id:
                continue
            up_t, down_t = get_time_mode_triggers(hass, area, now_local)
            if t >= up_t:
                key_up = f"up_{area_id}"
                if fired_today.get(key_up) != today:
                    fired_today[key_up] = today
                    _LOGGER.info("[time-scheduler] area=%s: time_up=%s reached – triggering UP", area_id, up_t)
                    _run_up(area, trigger="time-scheduler")
            if t >= down_t:
                key_down = f"down_{area_id}"
                if fired_today.get(key_down) != today:
                    fired_today[key_down] = today
                    _LOGGER.info("[time-scheduler] area=%s: time_down=%s reached – triggering DOWN", area_id, down_t)
                    _run_down(area, trigger="time-scheduler")

        _sun_minute_tick(now_local)
        _catch_up_tick(now_local)

    register_minute_callback(data, "scheduler", _scheduler_tick)

    _LOGGER.info("Scheduler: %d Rollläden, Bereiche=%d", len(shutters), len(areas))
