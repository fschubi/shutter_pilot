"""Advent mode: in the evening only part way, later fully closed.

Asked for by eurofinder (simon42 #286), after ASC_Adv from FHEM's
AutoShuttersControl: from the first Sunday of Advent to Epiphany the shutters
behind the window decorations should not close at dusk, only later.

Split like the partial closing position: the area decides *when* (season, late
time, trigger), the shutter decides *whether* and *how far*. The evening drive
itself is not touched here - resolve_close_role() hands out the Advent role,
so schedule, brightness and sun mode agree without a line each. This module
only does the second step, once a night, like the second closing stage.
"""

from __future__ import annotations

import logging
import re
import time
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import (
    ADVENT_DATA_KEY,
    ADVENT_EVENING_STAY,
    CONF_ADVENT,
    CONF_AREA_ADVENT,
    CONF_AREA_ADVENT_ENTITY,
    CONF_AREA_ADVENT_EVENING,
    CONF_AREA_ADVENT_FROM,
    CONF_AREA_ADVENT_INVERT,
    CONF_AREA_ADVENT_SEASON_ENTITY,
    CONF_AREA_ADVENT_SEASON_STATES,
    CONF_AREA_ADVENT_TIME,
    CONF_AREA_ADVENT_TIME_WE,
    CONF_AREA_ADVENT_TO,
    CONF_AREA_DOWN_ID,
    CONF_AREA_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_SHUTTERS,
    DEFAULT_ADVENT_TO,
    DOMAIN,
    ROLE_ADVENT,
    ROLE_ADVENT_STAY,
)
from .schedule_times import DIRECTION_DOWN, is_weekend_schedule

_LOGGER = logging.getLogger(__name__)

_NOON = 12 * 60
_ON = ("on", "true", "1", "home", "open")
_DEAD = ("unknown", "unavailable", "")
# A text sensor without words of its own: one word has to start like this.
# "kein Advent" must not count, hence the negations. Mirrored in the panel
# (adventEntityOn).
_SEASON_WORDS = ("advent", "adwent", "weihnacht", "christmas", "xmas")
_SEASON_NOT = ("kein", "keine", "nicht", "no", "not", "non")


def first_advent(year: int) -> date:
    """First Sunday of Advent: four Sundays before Christmas Day.

    The fourth is the last Sunday *before* the 25th - when Christmas falls on
    a Sunday, that is the 18th.
    """
    christmas = date(year, 12, 25)
    back = (christmas.weekday() + 1) % 7 or 7
    return christmas - timedelta(days=back + 21)


def _month_day(raw: Any) -> tuple[int, int] | None:
    """'MM-DD' (also 'YYYY-MM-DD' from a date picker) or None."""
    text = str(raw or "").strip()
    if not text:
        return None
    parts = text.split("-")
    try:
        month, day = int(parts[-2]), int(parts[-1])
        date(2024, month, day)  # leap year, so 02-29 stays valid
    except (ValueError, IndexError):
        return None
    return month, day


def _on_date(year: int, month_day: tuple[int, int]) -> date:
    month, day = month_day
    try:
        return date(year, month, day)
    except ValueError:
        return date(year, 2, 28)


def advent_season(area: dict[str, Any] | None, today: date) -> bool:
    """True inside the area's Advent season. Off = never.

    The end usually lies in the next year (6 January). Counting from the start
    of *this* year's season is enough for that: on 3 January the start of this
    year is still ahead, and the day lies before the end.
    """
    if not area or not area.get(CONF_AREA_ADVENT):
        return False
    custom = _month_day(area.get(CONF_AREA_ADVENT_FROM))
    start = _on_date(today.year, custom) if custom else first_advent(today.year)
    end_md = _month_day(area.get(CONF_AREA_ADVENT_TO)) or _month_day(DEFAULT_ADVENT_TO)
    end = _on_date(today.year, end_md)
    if start <= end:
        return start <= today <= end
    return today >= start or today <= end


def season_entity_on(hass: HomeAssistant, area: dict[str, Any]) -> bool | None:
    """What the area's season entity says; None = none set or not readable.

    An empty text is an answer ("nothing on today"), not a dead sensor.
    """
    entity_id = _text(area, CONF_AREA_ADVENT_SEASON_ENTITY)
    state = hass.states.get(entity_id) if entity_id else None
    if state is None:
        return None
    value = str(state.state).strip().lower()
    if value in ("unknown", "unavailable"):
        return None
    own = [w.strip().lower() for w in _text(area, CONF_AREA_ADVENT_SEASON_STATES).split(",") if w.strip()]
    if own:
        return value in own
    if value in _ON:
        return True
    words = re.findall(r"\w+", value)
    return any(w.startswith(_SEASON_WORDS) for w in words) and not any(w in _SEASON_NOT for w in words)


def in_season(hass: HomeAssistant, area: dict[str, Any] | None, now: datetime) -> bool:
    """Is tonight an Advent evening? The entity decides, else the dates.

    An entity switches at midnight, the evening does not end there: with a late
    close at 00:30 the shutters would otherwise stand part way all night. So an
    evening that began as Advent stays one.
    """
    if not area or not area.get(CONF_AREA_ADVENT):
        return False
    evening = evening_date(now)
    by_entity = season_entity_on(hass, area)
    if by_entity is None:
        return advent_season(area, evening)
    return by_entity or hass.data.get(ADVENT_DATA_KEY, {}).get(_text(area, CONF_AREA_ID)) == evening


def _night_minutes(hour: int, minute: int) -> int:
    """Minutes since noon, so 23:30 comes before 00:30 (as in close_stage2)."""
    return (hour * 60 + minute - _NOON) % (24 * 60)


def _parse(raw: Any) -> tuple[int, int] | None:
    text = str(raw or "").strip()
    if not text:
        return None
    try:
        at = datetime.strptime(text[:5], "%H:%M")
    except ValueError:
        return None
    return at.hour, at.minute


def late_time(hass: HomeAssistant | None, area: dict[str, Any], now: datetime) -> tuple[int, int] | None:
    """The full close time for tonight; the weekend falls back to the week."""
    weekday = _parse(area.get(CONF_AREA_ADVENT_TIME))
    if is_weekend_schedule(hass, area, now, DIRECTION_DOWN):
        return _parse(area.get(CONF_AREA_ADVENT_TIME_WE)) or weekday
    return weekday


def _trigger_on(hass: HomeAssistant, area: dict[str, Any]) -> bool:
    """The area's trigger says "close now". Unset or dead = no."""
    entity_id = str(area.get(CONF_AREA_ADVENT_ENTITY) or "").strip()
    if not entity_id:
        return False
    state = hass.states.get(entity_id)
    if state is None or str(state.state).lower() in _DEAD:
        return False
    on = str(state.state).lower() in _ON
    return (not on) if area.get(CONF_AREA_ADVENT_INVERT) else on


def evening_date(now: datetime) -> date:
    """The day an evening belongs to: 00:30 on 7 January still ends the 6th."""
    return now.date() if now.hour >= 12 else now.date() - timedelta(days=1)


def late_reached(hass: HomeAssistant, area: dict[str, Any], now: datetime) -> bool:
    """Time to close fully: the time has come or the trigger fired.

    Counted from noon, like the second closing stage: an evening drive at
    16:30 is before a late time of 22:00, and 00:30 is after it.
    """
    at = late_time(hass, area, now)
    if at is not None and _night_minutes(now.hour, now.minute) >= _night_minutes(*at):
        return True
    return _trigger_on(hass, area)


def advent_role(
    hass: HomeAssistant, area: dict[str, Any] | None, shutter: dict[str, Any], now: datetime | None = None
) -> str | None:
    """The role for tonight's evening drive, or None outside Advent.

    None as well once the late moment has come: a brightness drive at 23:00
    or a restart closes fully straight away.
    """
    if not area or not shutter.get(CONF_ADVENT):
        return None
    now = now or dt_util.now()
    if not in_season(hass, area, now) or late_reached(hass, area, now):
        return None
    if area.get(CONF_AREA_ADVENT_EVENING) == ADVENT_EVENING_STAY:
        return ROLE_ADVENT_STAY
    return ROLE_ADVENT


def advent_status(hass: HomeAssistant, areas: list[Any], now: datetime | None = None) -> dict[str, dict[str, Any]]:
    """For the dashboard: the areas in their Advent season tonight."""
    now = now or dt_util.now()
    out: dict[str, dict[str, Any]] = {}
    for area in areas:
        if not isinstance(area, dict) or not in_season(hass, area, now):
            continue
        at = late_time(hass, area, now)
        out[_text(area, CONF_AREA_ID)] = {
            "late": f"{at[0]:02d}:{at[1]:02d}" if at else "",
            "trigger": _text(area, CONF_AREA_ADVENT_ENTITY),
            "closed_fully": late_reached(hass, area, now),
        }
    return out


def _text(obj: dict[str, Any], key: str) -> str:
    return str(obj.get(key) or "").strip()


async def setup_advent(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """The late full close for the shutters that took part in the evening."""
    # Late imports: helpers imports this module for resolve_close_role().
    from .helpers import (
        POSITION_TOLERANCE_PCT,
        automation_allowed,
        get_cover_current_position,
        get_tilt_for_role,
        is_system_enabled,
        only_shutters,
        privacy_active,
        privacy_hold_tilt,
        register_minute_callback,
        resolve_close_role,
        role_position,
        set_cover_position,
    )
    from .position_store import EveningMemory
    from .window_helper import get_effective_close_position, is_window_open_or_tilted

    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return
    options = dict(entry.options or {})
    areas = {
        _text(a, CONF_AREA_ID): a
        for a in options.get(CONF_AREAS, []) or []
        if isinstance(a, dict) and a.get(CONF_AREA_ADVENT)
    }
    flagged = [
        s
        for s in only_shutters(options.get(CONF_SHUTTERS, []) or [])
        if isinstance(s, dict)
        and s.get(CONF_ADVENT)
        and _text(s, CONF_COVER_ENTITY_ID)
        and _text(s, CONF_AREA_DOWN_ID) in areas
    ]
    if not flagged:
        register_minute_callback(data, "advent", None)
        return

    # When the cover was first seen closed this evening: a hand move after it
    # counts, one from the afternoon does not (same as close_stage2).
    closed_since: dict[str, float] = data.setdefault("_advent_closed_since", {})
    done: set[str] = data.setdefault("_advent_done", set())

    # Survives a restart or reload (MartyBr #291), see EveningMemory.
    memory = await EveningMemory.async_load(hass, entry.entry_id, "advent", evening_date(dt_util.now()).isoformat())
    down: set[str] = data.setdefault("covers_driven_down", set())
    begun: dict[str, date] = hass.data.setdefault(ADVENT_DATA_KEY, {})
    for shutter in flagged:
        cover = _text(shutter, CONF_COVER_ENTITY_ID)
        if cover in memory.covers() and cover not in done:
            down.add(cover)
            begun[_text(shutter, CONF_AREA_DOWN_ID)] = evening_date(dt_util.now())
            _LOGGER.info("%s: Advent evening taken back after restart", cover)
    _remember = memory.remember

    def _at_advent_position(shutter: dict[str, Any], cover: str, area: dict[str, Any]) -> bool:
        """Still where the evening left it - nobody and nothing moved it."""
        if area.get(CONF_AREA_ADVENT_EVENING) == ADVENT_EVENING_STAY:
            return True
        target = role_position(shutter, ROLE_ADVENT)
        current = get_cover_current_position(hass, cover)
        if target is None or current is None:
            return True
        return abs(current - target) <= POSITION_TOLERANCE_PCT

    def _ready(shutter: dict[str, Any], cover: str, area: dict[str, Any], now: datetime) -> bool:
        if cover not in data.get("covers_driven_down", set()):
            # Opened in the morning (or never closed): the next evening is a
            # new one.
            closed_since.pop(cover, None)
            done.discard(cover)
            _remember(cover, None)
            return False
        since = closed_since.setdefault(cover, time.monotonic())
        if cover in done:
            _remember(cover, None)
            return False
        if data.get("_hand_moved_at", {}).get(cover, float("-inf")) > since:
            # Moved by hand after the evening drive: that is the last word for
            # tonight, a later drive would undo it. Checked before the
            # late time, so the decision is on disk before a restart.
            done.add(cover)
            _remember(cover, None)
            return False
        if not in_season(hass, area, now):
            return False
        begun[_text(area, CONF_AREA_ID)] = evening_date(now)
        _remember(cover, evening_date(now).isoformat())
        if not late_reached(hass, area, now):
            return False
        if not (is_system_enabled(hass, entry) and automation_allowed(hass, entry, shutter)):
            return False
        if privacy_active(hass, shutter) or is_window_open_or_tilted(hass, shutter):
            return False
        return _at_advent_position(shutter, cover, area)

    @callback
    def _tick(_now: Any) -> None:
        local = dt_util.now()
        for shutter in flagged:
            cover = _text(shutter, CONF_COVER_ENTITY_ID)
            area = areas[_text(shutter, CONF_AREA_DOWN_ID)]
            if not _ready(shutter, cover, area, local):
                continue
            done.add(cover)
            # late_reached() holds now, so this is the role without Advent:
            # frost, the partial position or plain closed.
            role = resolve_close_role(hass, area, shutter, data)
            position = get_effective_close_position(hass, shutter, role_position(shutter, role))
            tilt = privacy_hold_tilt(hass, data, shutter, cover, get_tilt_for_role(shutter, role))
            _LOGGER.info("%s: Advent - closing fully (%s)", cover, role)
            hass.async_create_task(
                set_cover_position(
                    hass, entry, cover, position, "Advent - late close", tilt_position=tilt
                )
            )

    register_minute_callback(data, "advent", _tick)
