"""Staggered drives of a whole group, one at a time per cover.

The dashboard's group buttons used to count the area's delay in the browser:
closing the page, a sleeping tablet or a reload ended the run half way, a
second click started a second run next to the first, and "stop" did not reach
the covers still waiting (mameier1234, GitHub #38). The run lives here now.

Two rules, for the dashboard buttons and the group services alike:

* A newer request takes its covers out of every older run. Covers it does not
  name stay where they were queued - opening the ground floor does not cancel
  the bedrooms.
* "Stop" takes its covers out as well and starts nothing; so does "drop",
  which a button in a shutter's own row sends before it drives.

The registry hangs beside the entry data, not inside it: saving a setting
rebuilds that dict, and a run started before would be out of reach of "stop".
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Context, HomeAssistant

from .const import (
    CONF_AREA_DOWN_ID,
    CONF_AREA_DRIVE_DELAY,
    CONF_AREA_ID,
    CONF_AREA_UP_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_MIN_DRIVE_GAP,
    CONF_POSITION_CLOSED,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_SHUTTERS,
    CONF_TILT_AFTER_POSITION,
    DEFAULT_AREA_DRIVE_DELAY,
    DEFAULT_MIN_DRIVE_GAP,
    DOMAIN,
    MAX_MIN_DRIVE_GAP,
)
from .helpers import (
    has_guard,
    is_shutter_automation_enabled,
    manual_shade_target,
    shading_enabled,
)
from .window_helper import get_effective_close_position

_LOGGER = logging.getLogger(__name__)

ACTION_OPEN = "open"
ACTION_CLOSE = "close"
ACTION_STOP = "stop"
ACTION_SUN = "sun"
ACTION_VENT = "vent"
ACTION_DROP = "drop"
GROUP_ACTIONS = (
    ACTION_OPEN, ACTION_CLOSE, ACTION_STOP, ACTION_SUN, ACTION_VENT, ACTION_DROP
)

_RUNS_KEY = f"{DOMAIN}_group_runs"


class GroupRun:
    """The covers one request still has to drive."""

    def __init__(self, action: str, covers: list[str]) -> None:
        self.action = action
        self.total = len(covers)
        self.waiting: list[str] = list(covers)
        self.dropped = 0

    def take(self, cover: str) -> bool:
        """Claim a cover right before its drive; False if it was taken away."""
        if cover not in self.waiting:
            return False
        self.waiting.remove(cover)
        return True

    def drop(self, covers: set[str]) -> None:
        kept = [c for c in self.waiting if c not in covers]
        self.dropped += len(self.waiting) - len(kept)
        self.waiting = kept


def _runs(hass: HomeAssistant, entry_id: str) -> list[GroupRun]:
    return hass.data.setdefault(_RUNS_KEY, {}).setdefault(entry_id, [])


def drop_from_runs(hass: HomeAssistant, entry_id: str, covers: list[str]) -> None:
    """Nothing queued for these covers may drive any more."""
    for run in _runs(hass, entry_id):
        run.drop(set(covers))


def begin_run(
    hass: HomeAssistant, entry_id: str, action: str, covers: list[str]
) -> GroupRun:
    drop_from_runs(hass, entry_id, covers)
    run = GroupRun(action, covers)
    _runs(hass, entry_id).append(run)
    return run


def end_run(hass: HomeAssistant, entry_id: str, run: GroupRun) -> None:
    runs = _runs(hass, entry_id)
    if run in runs:
        runs.remove(run)


def group_run_status(hass: HomeAssistant, entry_id: str) -> list[dict[str, Any]]:
    """Runs that still have covers waiting, for the dashboard."""
    return [
        {
            "action": r.action,
            "done": r.total - r.dropped - len(r.waiting),
            "total": r.total - r.dropped,
            "waiting": list(r.waiting),
        }
        for r in _runs(hass, entry_id)
        if r.waiting
    ]


def _min_gap(entry: ConfigEntry) -> float:
    try:
        gap = float(entry.options.get(CONF_MIN_DRIVE_GAP, DEFAULT_MIN_DRIVE_GAP) or 0)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(gap, MAX_MIN_DRIVE_GAP))


def _delay_before(entry: ConfigEntry, shutter: dict[str, Any], action: str) -> float:
    """Seconds to wait before this cover: its area's delay or the global gap.

    The area responsible for this direction counts, as on the schedule.
    """
    gap = _min_gap(entry)
    area = _area_for(entry, shutter, action) or {}
    try:
        delay = float(area.get(CONF_AREA_DRIVE_DELAY, DEFAULT_AREA_DRIVE_DELAY))
    except (TypeError, ValueError):
        delay = DEFAULT_AREA_DRIVE_DELAY
    return max(gap, delay, 0.0)


def _area_for(
    entry: ConfigEntry, shutter: dict[str, Any], action: str
) -> dict[str, Any] | None:
    up_id = str(shutter.get(CONF_AREA_UP_ID) or "").strip()
    down_id = str(shutter.get(CONF_AREA_DOWN_ID) or "").strip()
    area_id = up_id if action == ACTION_OPEN and up_id else down_id
    return next(
        (
            a
            for a in (entry.options.get(CONF_AREAS) or [])
            if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "").strip() == area_id
        ),
        None,
    )


def _barred(hass: HomeAssistant, entry: ConfigEntry, cover: str) -> bool:
    # Imported here: awning_guard pulls in half the integration.
    from .awning_guard import is_barred

    data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
    return is_barred(data, cover)


def pick_covers(
    hass: HomeAssistant, entry: ConfigEntry, action: str, wanted: list[str]
) -> list[dict[str, Any]]:
    """The shutters this button really moves, in the order asked for.

    A group button is the area acting, so the shutter's automation switch
    counts - the buttons in a shutter's own row drive it all the same, that is
    how a repaired drive gets tested. An awning has no airing position.
    """
    by_cover = {
        str(s.get(CONF_COVER_ENTITY_ID) or "").strip(): s
        for s in (entry.options.get(CONF_SHUTTERS) or [])
        if isinstance(s, dict)
    }
    picked: list[dict[str, Any]] = []
    for cover in dict.fromkeys(str(c or "").strip() for c in wanted):
        shutter = by_cover.get(cover)
        if not cover or shutter is None:
            continue
        if not is_shutter_automation_enabled(hass, entry, shutter):
            continue
        if action == ACTION_VENT and has_guard(shutter):
            continue
        if action == ACTION_SUN and not shading_enabled(shutter):
            continue
        picked.append(shutter)
    return picked


async def _drive_one(
    hass: HomeAssistant,
    entry: ConfigEntry,
    shutter: dict[str, Any],
    action: str,
    context: Context,
) -> None:
    """One cover, through the cover services and in the user's own context.

    Deliberately not set_cover_position(): with the context Home Assistant
    checks this user's rights on every single cover, and the drive stays what
    a button press always was - a hand drive. Lock protection and weather
    guard are asked now, not at the click: a door may open while the run waits.
    """
    cover = str(shutter[CONF_COVER_ENTITY_ID]).strip()

    async def _call(service: str, **extra: Any) -> None:
        await hass.services.async_call(
            "cover", service, {"entity_id": cover, **extra}, blocking=True, context=context
        )

    if action in (ACTION_OPEN, ACTION_SUN) and has_guard(shutter) and _barred(hass, entry, cover):
        _LOGGER.info("Group %s: %s skipped – weather protection active", action, cover)
        return
    if action == ACTION_STOP:
        await _call("stop_cover")
        return
    if action == ACTION_OPEN:
        await _call("open_cover")
        return
    if action == ACTION_CLOSE:
        closed = _number(shutter.get(CONF_POSITION_CLOSED), 0.0)
        capped = get_effective_close_position(hass, shutter, closed)
        if capped == closed:
            await _call("close_cover")
        else:
            # close_cover knows no limit, the lock protection needs a number.
            await _call("set_cover_position", position=int(capped))
        return

    tilt: float | None = None
    if action == ACTION_SUN:
        data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
        position, tilt = manual_shade_target(
            hass, _area_for(entry, shutter, action), shutter, data
        )
    else:
        position = _number(shutter.get(CONF_POSITION_WHEN_WINDOW_TILTED), 50.0)
    position = get_effective_close_position(hass, shutter, position)
    if position is not None:
        await _call("set_cover_position", position=int(position))
    # Slats that must wait for the height are left alone, as the button always
    # did; the group service is the path that can wait.
    if tilt is not None and (position is None or not shutter.get(CONF_TILT_AFTER_POSITION, False)):
        await _call("set_cover_tilt_position", tilt_position=int(tilt))


def _number(raw: Any, default: float) -> float:
    try:
        return default if raw is None else float(raw)
    except (TypeError, ValueError):
        return default


def start_group_drive(
    hass: HomeAssistant,
    entry: ConfigEntry,
    action: str,
    wanted: list[str],
    context: Context,
) -> int:
    """Start a dashboard group button; returns how many covers it moves."""
    if action == ACTION_DROP:
        drop_from_runs(hass, entry.entry_id, wanted)
        return 0
    shutters = pick_covers(hass, entry, action, wanted)
    covers = [str(s[CONF_COVER_ENTITY_ID]).strip() for s in shutters]
    if action == ACTION_STOP:
        # Everything asked for, not only what the stop reaches: a shutter taken
        # out of the automation a moment ago must not drive either.
        drop_from_runs(hass, entry.entry_id, wanted)
        run = GroupRun(action, covers)
    else:
        run = begin_run(hass, entry.entry_id, action, covers)
    if not shutters:
        end_run(hass, entry.entry_id, run)
        return 0

    async def _guarded(shutter: dict[str, Any], cover: str) -> None:
        try:
            await _drive_one(hass, entry, shutter, action, context)
        except Exception as err:  # noqa: BLE001 - one cover must not stop the rest
            _LOGGER.warning("Group %s: %s failed: %s", action, cover, err)

    async def _run() -> None:
        # Started, not awaited one by one: some covers answer only once they
        # have arrived, and the next one waits for its delay, not for that.
        drives: list[asyncio.Task] = []
        try:
            first = True
            for shutter in shutters:
                cover = str(shutter[CONF_COVER_ENTITY_ID]).strip()
                if cover not in run.waiting:
                    continue
                if not first:
                    wait = (
                        _min_gap(entry)
                        if action == ACTION_STOP
                        else _delay_before(entry, shutter, action)
                    )
                    if wait > 0:
                        await asyncio.sleep(wait)
                # Asked again after the wait: that is when "stop" comes.
                if not run.take(cover):
                    continue
                first = False
                drives.append(hass.async_create_task(_guarded(shutter, cover)))
        finally:
            end_run(hass, entry.entry_id, run)
        await asyncio.gather(*drives)

    # A background task: it may wait for minutes and must not hold up a shutdown.
    hass.async_create_background_task(_run(), f"{DOMAIN}_group_{action}")
    return len(shutters)
