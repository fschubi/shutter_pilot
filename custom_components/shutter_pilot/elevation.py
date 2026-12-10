"""Sun protection per area - elevation range plus optional compass direction."""

from __future__ import annotations

import asyncio
import logging
import time

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import (
    CONF_AREA_SHADE_NEEDS_SENSORS,
    DOMAIN,
    CONF_AREAS,
    CONF_AREA_ID,
    CONF_AREA_SHADE_HOLD,
    CONF_AREA_SHADE_ONLY_WHEN_OPEN,
    CONF_AREA_SHADE_PAUSE_MAX,
    CONF_AREA_SHADE_PAUSE_ON_HAND,
    CONF_AREA_SUN_PROTECT_ENABLED,
    DEFAULT_AREA_SHADE_HOLD,
    MAX_AREA_SHADE_HOLD,
    CONF_SHUTTERS,
    CONF_COVER_ENTITY_ID,
    CONF_AREA_DOWN_ID,
    CONF_AREA_UP_ID,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_AREA_DRIVE_DELAY,
    DEFAULT_AREA_DRIVE_DELAY,
    ROLE_CLOSED,
    ROLE_OPEN,
    ROLE_SUN_PROTECT,
    ROLE_SUN_PROTECT_LEVELS,
)
from .awning_dusk import is_dusk_retracted
from .awning_guard import clamp_to_rest, describe_reasons, evaluate_guard
from .helpers import (
    rest_role,
    has_guard,
    is_shutter,
    awning_shade_position,
    awning_track_step,
    awning_tracks_sun,
    clear_stale_window_cycle_after_automated_up,
    elevation_used,
    is_awning,
    forget_drive_after_close,
    get_azimuth_bounds,
    get_elevation_bounds,
    get_position_for_role,
    position_kept,
    role_position,
    get_sun_angles,
    get_tilt_for_role,
    is_auto_enabled,
    is_shutter_automation_enabled,
    shutter_held,
    hand_pause_until,
    privacy_active,
    is_sun_protect_enabled,
    resolve_shade_position,
    shade_release_opens,
    shading_enabled,
    is_cover_sun_protected,
    shading_would_open_cover,
    register_minute_callback,
    remember_drive_after_close,
    resolve_shading_config,
    season_allows_shading,
    set_cover_position,
    shading_time_window_ok,
    set_cover_sun_protected,
    set_sun_protect_active,
    shade_sensor_missing,
    sun_extra_conditions_met,
    sun_protect_conditions_met,
    find_area,
    resolve_open_role,
)
from .window_helper import get_effective_close_position, is_window_open_or_tilted

_LOGGER = logging.getLogger(__name__)

# The shading position can now follow a helper entity, and that entity may
# creep. Below this the shutter is left where it is: a motor that corrects one
# percent every minute is the complaint the awning tracking already has a step
# for, and here it would run all afternoon.
SHADE_POSITION_MIN_STEP = 2.0


async def setup_elevation_listener(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Set up periodic sun evaluation for sun protection."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return

    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        shutters = []
    areas = entry.options.get(CONF_AREAS, [])
    if not isinstance(areas, list):
        areas = []

    protect_areas: list[dict] = []
    for a in areas:
        if not isinstance(a, dict):
            continue
        if not bool(a.get(CONF_AREA_SUN_PROTECT_ENABLED, False)):
            continue
        protect_areas.append(a)
    if not protect_areas:
        register_minute_callback(data, "elevation", None)
        return

    # Wie lange die Beschattung nach dem Wegfall der Bedingung noch gehalten
    # wird, je Cover als Zeitstempel des ersten "nicht mehr nötig".
    release_since: dict[str, float] = data.setdefault("_shade_release_since", {})

    def _hold_seconds(area: dict) -> float:
        try:
            minutes = float(area.get(CONF_AREA_SHADE_HOLD, DEFAULT_AREA_SHADE_HOLD) or 0)
        except (TypeError, ValueError):
            return 0.0
        return max(0.0, min(minutes, MAX_AREA_SHADE_HOLD)) * 60.0

    def _hand_pause_holds(
        data: dict, area: dict, cover: str, phase_ok: bool
    ) -> bool:
        """True while a hand move pauses the shading of this cover."""
        phase = data.setdefault("_shade_phase", {})
        paused = data.setdefault("_shade_paused", {})
        seen = data.setdefault("_shade_pause_seen", {})
        if not phase_ok:
            phase.pop(cover, None)
            paused.pop(cover, None)
            return False
        started = phase.setdefault(cover, time.monotonic())
        stamp = data.get("_hand_moved_at", {}).get(cover)
        if stamp is not None and stamp > max(started, seen.get(cover, float("-inf"))):
            paused[cover] = stamp
            seen[cover] = stamp
        if cover not in paused:
            return False
        try:
            limit = float(area.get(CONF_AREA_SHADE_PAUSE_MAX, 0) or 0) * 60.0
        except (TypeError, ValueError):
            limit = 0.0
        if limit > 0 and time.monotonic() - paused[cover] >= limit:
            paused.pop(cover, None)
            return False
        return True

    def _delay_for(area: dict) -> int:
        try:
            return max(0, int(area.get(CONF_AREA_DRIVE_DELAY, DEFAULT_AREA_DRIVE_DELAY)))
        except (TypeError, ValueError):
            return DEFAULT_AREA_DRIVE_DELAY

    async def _drive_sun_protect(
        area: dict, elev: float, azim: float | None, targets: list[dict]
    ) -> list[str]:
        """Drive the given shutters to their sun protection position.

        Returns the covers that are now under shading – driven, or waiting for
        their window to close. A cover whose drive failed is deliberately not
        in there, so the next minute tries again instead of believing a shutter
        is shaded that never moved.
        """
        area_id = str(area.get(CONF_AREA_ID) or "").strip()
        if not area_id:
            return []
        shaded: list[str] = []
        delay = _delay_for(area)
        idx = 0
        for shutter in targets:
            cover_entity = shutter.get(CONF_COVER_ENTITY_ID)
            if not cover_entity:
                continue
            awning = is_awning(shutter)
            if awning:
                # An awning shades by extending, and how far can depend on the
                # sun's height. Everything below – stagger, drive, bookkeeping –
                # is the same code as for a shutter; only the target differs.
                pos = awning_shade_position(shutter, elev)
                tilt = None
            else:
                # Which of the two shading positions – or a number a helper
                # entity dictates. The reason travels along for the log: "50%"
                # without it never says why it was not 25.
                pos, why = resolve_shade_position(hass, area, shutter, data)
                # Only the plain shading position can be left alone; one that
                # came from a helper entity or the second position is a number
                # somebody asked for.
                if why in (ROLE_SUN_PROTECT, *ROLE_SUN_PROTECT_LEVELS) and position_kept(
                    shutter, why
                ):
                    pos = None
                # Eine Stufe bringt ihren eigenen Winkel mit (sonst den der
                # Beschattung); die zweite Position faehrt wie bisher den normalen.
                tilt = get_tilt_for_role(
                    shutter, why if why in ROLE_SUN_PROTECT_LEVELS else ROLE_SUN_PROTECT
                )
                if why != ROLE_SUN_PROTECT:
                    _LOGGER.debug(
                        "[sun-protect] %s: shading position %s (%s)",
                        cover_entity,
                        "unchanged" if pos is None else f"{int(pos)}%",
                        why,
                    )

            # Wind, rain and frost protection outrank shading, always – for
            # every guarded kind, not just awnings. That check used to sit
            # under `if awning:` alone, from when the awning was the only
            # guarded kind; a roof window is guarded exactly the same way
            # (awning_guard.py treats both alike, see has_guard()) but this
            # shading drive is what pushes it open, and it never asked.
            # Asked here rather than leaving it to the guard to pull the
            # cover back a moment later: driving out into a gust or a rain
            # shower and retracting straight away is a drive nobody wants to
            # watch, and radio actuators drop the second command more often
            # than the first.
            if has_guard(shutter):
                state = evaluate_guard(hass, entry, data, shutter)
                if state.get("barred") and clamp_to_rest(shutter, pos) != pos:
                    _LOGGER.info(
                        "[sun-protect] %s: shading due, %s barred (%s) – "
                        "staying at rest",
                        cover_entity,
                        "awning" if awning else "window",
                        describe_reasons(state.get("reasons")),
                    )
                    continue

            if not awning and shutter.get(
                CONF_DRIVE_AFTER_CLOSE, False
            ) and is_window_open_or_tilted(hass, shutter):
                remember_drive_after_close(
                    hass, entry, data, cover_entity,
                    position=pos, tilt=tilt, reason="Sun protect", shutter=shutter,
                )
                # The drive is registered and runs once the window closes, so
                # this cover counts as shaded – re-queueing it every minute
                # would rewrite the pending record on disk each time.
                shaded.append(cover_entity)
                continue
            pos = get_effective_close_position(hass, shutter, pos)
            # Die per-Rollladen zusammengefuehrte Geometrie, nicht die des
            # Bereichs: ein Rollladen mit eigener Ausrichtung kann die
            # Elevationspruefung fuer sich abgeschaltet haben, waehrend der
            # Bereich sie nutzt (und umgekehrt). Vorher stand hier immer
            # "elev=... in [e_min-e_max]", auch wenn elevation_enabled=False
            # die Hoehe fuer diese Fahrt gar nicht entschied - irrefuehrend
            # ausgerechnet fuer die Konfiguration, die is_dusk_retracted()
            # oben ueberhaupt erst brauchte.
            geo_for_log = resolve_shading_config(area, shutter)
            if elevation_used(geo_for_log):
                e_min, e_max = get_elevation_bounds(geo_for_log)
                elev_desc = f"elev={elev:.1f} in [{e_min:.1f}–{e_max:.1f}]"
            else:
                elev_desc = "elevation check disabled"
            _LOGGER.info(
                "[sun-protect] area=%s: %s, azimuth=%s → %s -> %s",
                area_id,
                elev_desc,
                f"{azim:.1f}" if azim is not None else "n/a",
                cover_entity,
                "height unchanged" if pos is None else f"{int(pos)}%",
            )
            if idx > 0 and delay > 0:
                await asyncio.sleep(delay)
            ok = await set_cover_position(
                hass,
                entry,
                cover_entity,
                pos,
                f"{'Awning shading' if awning else 'Sun protect'} (area={area_id})",
                tilt_position=tilt,
                area_id=area_id,
            )
            idx += 1
            if ok:
                shaded.append(cover_entity)
                if awning:
                    data.setdefault("_awning_track_last", {})[cover_entity] = pos
                else:
                    if pos is not None:
                        data.setdefault("_shade_pos_last", {})[cover_entity] = pos
                    # Welche Stufe zuletzt gefahren wurde: ohne das bliebe ein
                    # Wechsel zwischen zwei Stufen mit "Hoehe unveraendert" oder
                    # gleicher Hoehe unbemerkt.
                    level_last = data.setdefault("_shade_level_last", {})
                    if why in ROLE_SUN_PROTECT_LEVELS:
                        level_last[cover_entity] = why
                    else:
                        level_last.pop(cover_entity, None)
            else:
                _LOGGER.warning(
                    "[sun-protect] %s: drive failed – shading not marked active, "
                    "retrying on the next tick",
                    cover_entity,
                )
        return shaded

    async def _release_sun_protect(
        area: dict, reason: str, targets: list[dict]
    ) -> int:
        """Drive the given shutters back to open once shading is not needed."""
        area_id = str(area.get(CONF_AREA_ID) or "").strip()
        if not area_id:
            return 0
        moved = 0
        delay = _delay_for(area)
        idx = 0
        for shutter in targets:
            cover_entity = shutter.get(CONF_COVER_ENTITY_ID)
            if not cover_entity:
                continue
            # Nicht fest ROLE_OPEN: bei einer Markise heisst das "eingefahren",
            # bei einem Dachfenster aber "weit auf" – die Freigabe haette es
            # aufgerissen, sobald der Raum abkuehlt. Die Ruhestellung kommt
            # deshalb aus der Geraeteart, genau wie beim Schutz.
            role = rest_role(shutter)
            drive_role = (
                resolve_open_role(
                    hass, find_area(entry, shutter.get(CONF_AREA_UP_ID)), shutter, data
                )
                if role == ROLE_OPEN
                else role
            )
            pos = role_position(shutter, drive_role)
            tilt = get_tilt_for_role(shutter, drive_role)
            _LOGGER.info(
                "[sun-protect] area=%s: release (%s) → %s -> %s",
                area_id, reason, cover_entity,
                "height unchanged" if pos is None else f"{int(pos)}%",
            )
            if idx > 0 and delay > 0:
                await asyncio.sleep(delay)
            await set_cover_position(
                hass,
                entry,
                cover_entity,
                pos,
                f"Sun protect release (area={area_id})",
                tilt_position=tilt,
                area_id=area_id,
            )
            # The release opens the cover, so a window cycle that started under
            # shading has nothing left to restore. Leaving it standing would
            # drive the shutter back down to the shading position the moment
            # the window closes – hours after shading ended. The catch-up drive
            # goes with it, off disk too, since it was the shading drive.
            clear_stale_window_cycle_after_automated_up(data, cover_entity)
            forget_drive_after_close(hass, entry, data, cover_entity)
            data.get("_shade_pos_last", {}).pop(cover_entity, None)
            data.get("_shade_level_last", {}).pop(cover_entity, None)
            data.get("_shade_level_hold", {}).pop(cover_entity, None)
            # Wie in _drive_group()/resume_automation(): die Freigabe faehrt
            # tatsaechlich in eine Endlage, nicht nur in die Beschattung. Ohne
            # das hier blieb ein Rollladen, der abends vor der Freigabe schon
            # als "unten" galt (z. B. durch eine Wochenend-Sperre am
            # Hochfahren), nach dem Aufmachen weiter in `covers_driven_down`
            # stehen - die naechste Abwaertsfahrt las das als "heute schon
            # unten gewesen" und liess ihn oben stehen. c.radis Rollo, das
            # abends nicht mehr herunterfuhr.
            if role == ROLE_OPEN:
                data.setdefault("covers_driven_up", set()).add(cover_entity)
                data.setdefault("covers_driven_down", set()).discard(cover_entity)
            elif role == ROLE_CLOSED:
                data.setdefault("covers_driven_down", set()).add(cover_entity)
                data.setdefault("covers_driven_up", set()).discard(cover_entity)
            idx += 1
            moved += 1
        return moved

    async def _evaluate() -> None:
        elev, azim = get_sun_angles(hass)
        if elev is None:
            return

        protect_by_id = {
            str(a.get(CONF_AREA_ID) or "").strip(): a
            for a in protect_areas
            if str(a.get(CONF_AREA_ID) or "").strip()
        }
        to_shade: dict[str, list[dict]] = {}
        to_release: dict[str, list[tuple[dict, str]]] = {}

        for shutter in shutters:
            cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
            if not cover:
                continue

            # The area a shutter closes with owns its shading, and it alone
            # decides. Judging the release by the *up* area instead let two
            # areas contradict each other: one shaded, the other released, and
            # the shutter travelled back and forth every minute.
            area_id = str(shutter.get(CONF_AREA_DOWN_ID) or "").strip()
            area = protect_by_id.get(area_id)
            if area is None:
                # No shading here – but a leftover flag would keep blocking
                # automated opening through the area aggregate.
                set_cover_sun_protected(data, cover, False)
                continue

            if not is_auto_enabled(hass, entry, area):
                continue
            # Shading switched off for this area – not the whole automation.
            # Handled below like a condition that dropped out, so a shutter
            # already shaded is released instead of being left hanging at
            # 50%: switching it off in a cool week is exactly the moment
            # somebody wants their shutters back up.
            protect_on = is_sun_protect_enabled(hass, entry, area)
            # Automation switched off at this shutter: neither shade nor
            # release it. The sun protection flag keeps its value, so a
            # shutter that was shaded before is released properly once the
            # automation is switched back on.
            if not is_shutter_automation_enabled(hass, entry, shutter) or shutter_held(
                hass, entry, shutter
            ):
                continue
            # Sichtschutz geht vor: weder beschatten noch freigeben, der
            # Rollladen steht auf seiner Sichtschutz-Position.
            if privacy_active(hass, shutter):
                continue
            # Taken out of the shading by hand, while the schedule keeps
            # running for it. Released like a condition that dropped out, not
            # frozen: unticking it in the middle of a shaded afternoon is
            # exactly the moment somebody wants that shutter back up.
            if not shading_enabled(shutter):
                if is_cover_sun_protected(data, cover):
                    release_since.pop(cover, None)
                    set_cover_sun_protected(data, cover, False)
                    to_release.setdefault(area_id, []).append(
                        (shutter, "shading switched off for this shutter")
                    )
                continue

            # Pause after a hand drive: neither shade nor release. A shading that
            # was running has been moved by hand, so if it still applies after
            # the pause it has to be driven again - the flag alone would say
            # "already shaded" (octek0815, simon42 #289).
            reshade = data.setdefault("_hand_pause_shade", set())
            if hand_pause_until(hass, entry, area, cover):
                if is_cover_sun_protected(data, cover):
                    reshade.add(cover)
                continue

            # A room may have windows facing different ways and watching
            # different sensors, so each shutter is judged with its own
            # merged config – area values apply where nothing is set.
            geo = resolve_shading_config(area, shutter)
            geometry_ok = sun_protect_conditions_met(elev, azim, geo)
            conditions_ok = sun_extra_conditions_met(hass, geo, data, cover)
            season_ok = season_allows_shading(area)
            # Read from the merged config, not from the area: the request this
            # exists for ("the child's room stays dark until nine during the
            # holidays") is about one window, not about the whole area.
            window_ok = shading_time_window_ok(geo)
            should_protect = (
                protect_on and geometry_ok and conditions_ok and season_ok and window_ok
            )
            was_active = is_cover_sun_protected(data, cover)
            # Only the start waits for the sensors; a running shading carries on.
            if (
                should_protect
                and not was_active
                and geo.get(CONF_AREA_SHADE_NEEDS_SENSORS)
                and shade_sensor_missing(hass, geo)
            ):
                should_protect = False

            # Pause nach Handfahrt (Claus #229): wer die Lamellen gegen die
            # Blendung selbst verstellt hat, will sie nicht bei der naechsten
            # Neuberechnung zurueckgesetzt sehen. Die Phase endet, wenn die
            # *Sonne* das Fenster verlaesst (Geometrie, Jahreszeit, Zeitfenster) -
            # nicht schon bei einer Wolke, sonst fuehre die Beschattung nach
            # dem Aufklaren trotzdem wieder ueber seine Einstellung.
            if area.get(CONF_AREA_SHADE_PAUSE_ON_HAND, False):
                if _hand_pause_holds(
                    data, area, cover,
                    protect_on and geometry_ok and season_ok and window_ok,
                ):
                    continue

            # "Shading" a shutter that is still shut for the night *opens* it –
            # the drive is the same call with a different number. Asked only
            # for a shutter that is not shaded yet: once it is, the position
            # standing at the shading height is the expected reading, not a
            # reason to give up on it.
            if (
                should_protect
                and not was_active
                and is_shutter(shutter)
                and bool(area.get(CONF_AREA_SHADE_ONLY_WHEN_OPEN, False))
                and shading_would_open_cover(
                    hass, shutter, resolve_shade_position(hass, area, shutter, data)[0]
                )
            ):
                _LOGGER.debug(
                    "[sun-protect] %s: shading due, but the shutter is still "
                    "closed – not opening it (shade_only_when_open)",
                    cover,
                )
                continue

            if should_protect:
                # Die Wolke ist weitergezogen – die Haltezeit beginnt bei der
                # nächsten Unterbrechung von vorn.
                release_since.pop(cover, None)
                if is_dusk_retracted(data, cover):
                    # awning_dusk.py hat diese Markise fuer die Nacht
                    # eingefahren und dabei bewusst den Beschattungsmerker
                    # geloescht (sonst laege der Bericht ueber ihren
                    # Zustand). Ohne diese Sperre wuerde genau das dazu
                    # fuehren, dass die Beschattung sie eine Minute spaeter
                    # wieder ausfaehrt, sobald dieselbe (unabhaengige)
                    # Bedingung noch zutrifft - unabhaengig davon, ob die
                    # Elevationspruefung ueberhaupt an ist. Ausfahren bleibt
                    # Sache der Daemmerungsfunktion selbst, bis sie den
                    # Eintrag wieder freigibt.
                    continue
                if not was_active or cover in reshade:
                    reshade.discard(cover)
                    # Der Merker wird erst gesetzt, wenn die Fahrt durch ist.
                    to_shade.setdefault(area_id, []).append(shutter)
                elif awning_tracks_sun(shutter):
                    # Already out, but the sun has moved on and the projection
                    # no longer matches. Only past the configured step, or the
                    # motor would run a few percent every single minute.
                    wanted = awning_shade_position(shutter, elev)
                    last = data.get("_awning_track_last", {}).get(cover)
                    if last is None or abs(wanted - last) >= awning_track_step(shutter):
                        to_shade.setdefault(area_id, []).append(shutter)
                elif not is_awning(shutter):
                    # Already shaded, but the second position has come into
                    # force or the helper entity moved. Without this the switch
                    # would only take effect at the next release – hours later,
                    # which is not what "switch to the deeper position" means.
                    wanted, why = resolve_shade_position(hass, area, shutter, data)
                    last = data.get("_shade_pos_last", {}).get(cover)
                    now_level = why if why in ROLE_SUN_PROTECT_LEVELS else None
                    level_changed = now_level != data.get(
                        "_shade_level_last", {}
                    ).get(cover)
                    if level_changed or (
                        last is not None and abs(wanted - last) >= SHADE_POSITION_MIN_STEP
                    ):
                        to_shade.setdefault(area_id, []).append(shutter)
                continue

            reshade.discard(cover)
            if not was_active:
                continue

            uses_elevation = elevation_used(geo)
            e_min, e_max = get_elevation_bounds(geo)
            if (
                protect_on
                and uses_elevation
                and elev < e_min
                and not shade_release_opens(area)
            ):
                # Below the range the shutters belong to the evening
                # schedule, not to shading. Drop the flag, do not drive, and
                # do not wait out a hold time – the day is simply over.
                #
                # That reasoning holds in sun mode, where the evening drive
                # follows within minutes. In brightness and time mode it can
                # be hours, and the room sits at the shading height through
                # the whole dusk – reported as "the shading is never released"
                # more than once. Hence the switch above; the old behaviour
                # stays the default so nobody's shutters start moving at dusk
                # after an update they did not ask for. Without a schedule
                # there is no evening drive at all, so there the switch is
                # implied – see shade_release_opens().
                set_cover_sun_protected(data, cover, False)
                release_since.pop(cover, None)
                _LOGGER.debug(
                    "[sun-protect] %s: elev=%.1f below %.1f – off, no drive",
                    cover, elev, e_min,
                )
                continue

            # Why shading ended decides whether the hold time applies at all.
            # It exists for a cloud drifting past. The sun leaving the window,
            # climbing out of the range or the season ending are none of those:
            # they do not come back within the hold, so waiting them out only
            # leaves the room dark for up to two hours – and, because this
            # shutter then still counts as shaded, blocks the scheduled opening
            # on top of it.
            if not protect_on:
                # Switched off by hand. Like the season ending and unlike a
                # cloud: it does not come back within the hold time, and
                # leaving the shutter counted as shaded would block the
                # scheduled opening on top of leaving the room dark.
                reason = "sun protection switched off"
            elif uses_elevation and elev < e_min:
                reason = "sun below range"
            elif uses_elevation and elev > e_max:
                reason = "sun above range"
            elif not geometry_ok:
                a_min, a_max = get_azimuth_bounds(geo)
                reason = f"sun left window direction ({a_min:.0f}°–{a_max:.0f}°)"
            elif not season_ok:
                reason = "outside shading season"
            elif not window_ok:
                # A clock boundary is like the season and unlike a cloud: it
                # does not come back within the hold time, so waiting it out
                # would only leave the room dark – and, because the cover then
                # still counts as shaded, block the scheduled opening on top.
                reason = "outside shading hours"
            else:
                # Geometry still fits, so a condition dropped out – clouds
                # moved in or it cooled down. This is the case the hold time
                # was built for: do not chase every gap in the clouds.
                reason = "shading condition no longer met"
                hold = _hold_seconds(area)
                if hold > 0:
                    first_seen = release_since.setdefault(cover, time.monotonic())
                    waited = time.monotonic() - first_seen
                    if waited < hold:
                        _LOGGER.info(
                            "[sun-protect] %s: condition gone – holding shading "
                            "for another %.0f s (of %.0f s)",
                            cover, hold - waited, hold,
                        )
                        continue

            release_since.pop(cover, None)
            set_cover_sun_protected(data, cover, False)
            to_release.setdefault(area_id, []).append((shutter, reason))

        for area_id, targets in to_shade.items():
            for cover in await _drive_sun_protect(
                protect_by_id[area_id], elev, azim, targets
            ):
                set_cover_sun_protected(data, cover, True)
        for area_id, entries in to_release.items():
            area = protect_by_id[area_id]
            for reason in {r for _, r in entries}:
                await _release_sun_protect(
                    area, reason, [s for s, r in entries if r == reason]
                )

        # Area flag stays as the aggregate so brightness, the binary sensor,
        # diagnostics and the panel keep working unchanged.
        covers = data.get("sun_protect_covers", set())
        for area_id in protect_by_id:
            any_active = any(
                str(s.get(CONF_COVER_ENTITY_ID) or "") in covers
                for s in shutters
                if str(s.get(CONF_AREA_DOWN_ID) or "").strip() == area_id
            )
            set_sun_protect_active(data, area_id, any_active)

    def _tick(_now) -> None:
        hass.async_create_task(_evaluate())

    # Der Dienst „Automatik uebernehmen" muss die Beschattung *jetzt* rechnen
    # lassen und auf das Ergebnis warten koennen – ueber den Minutentakt waere
    # es bis zu sechzig Sekunden spaeter, und der Aufrufer wuesste nicht, ob
    # danach noch etwas zu fahren ist. Als Closure hinterlegt, weil sie ihren
    # ganzen Zustand aus diesem Setup bezieht.
    data["_elevation_evaluate"] = _evaluate

    register_minute_callback(data, "elevation", _tick)
    hass.async_create_task(_evaluate())
    _LOGGER.info(
        "Sun protection: %d areas (elevation + azimuth, minute tick)",
        len(protect_areas),
    )
