"""Shared schedule maths: weekday detection, random jitter, trigger times.

This module is deliberately free of side effects so the trickier parts of the
scheduling logic can be unit-tested without a running Home Assistant.
"""

from __future__ import annotations

import logging
import random
from datetime import date, datetime, time, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import (
    AREA_MODE_BRIGHTNESS,
    AREA_MODE_NONE,
    AREA_MODE_SUN,
    AREA_MODE_TIME,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    CONF_AREA_RANDOM_OFFSET,
    CONF_AREA_SUN_EARLIEST_DOWN,
    CONF_AREA_SUN_EARLIEST_UP,
    CONF_AREA_SUN_LATEST_DOWN,
    CONF_AREA_SUN_LATEST_UP,
    CONF_AREA_SUN_WE_EARLIEST_DOWN,
    CONF_AREA_SUN_WE_EARLIEST_UP,
    CONF_AREA_SUN_WE_LATEST_DOWN,
    CONF_AREA_SUN_WE_LATEST_UP,
    CONF_AREA_SUNRISE_OFFSET,
    CONF_AREA_SUNSET_OFFSET,
    CONF_AREA_SUN_BY_ELEVATION,
    CONF_AREA_SUN_DOWN_ELEVATION,
    CONF_AREA_SUN_UP_ELEVATION,
    DEFAULT_AREA_SUN_DOWN_ELEVATION,
    DEFAULT_AREA_SUN_UP_ELEVATION,
    CONF_AREA_TIME_DOWN,
    CONF_AREA_TIME_UP,
    CONF_AREA_TIME_WE_DOWN,
    CONF_AREA_TIME_WE_UP,
    CONF_AREA_W_DOWN_FROM,
    CONF_AREA_W_UP_FROM,
    CONF_AREA_WE_DOWN_FROM,
    CONF_AREA_WE_UP_FROM,
    CONF_AREA_WORKDAY_SENSOR,
    CONF_AREA_WORKDAY_SENSOR_DOWN,
    DEFAULT_AREA_RANDOM_OFFSET,
    ROLE_CLOSED,
    ROLE_OPEN,
)

_LOGGER = logging.getLogger(__name__)

DIRECTION_UP = "up"
DIRECTION_DOWN = "down"


def parse_time(tstr: str, fallback: time | None = None) -> time:
    """Parse "HH:MM" into a time object."""
    try:
        parts = str(tstr or "").strip().split(":")
        if len(parts) >= 2:
            hour, minute = int(parts[0]), int(parts[1])
            if 0 <= hour <= 23 and 0 <= minute <= 59:
                return time(hour, minute)
    except (ValueError, IndexError):
        pass
    return fallback if fallback is not None else time(6, 0)


def is_weekend_schedule(
    hass: HomeAssistant | None,
    area: dict,
    now: datetime,
    direction: str = DIRECTION_UP,
) -> bool:
    """True if the weekend schedule applies.

    When a workday sensor is configured it wins over the calendar: "off" means
    no workday, so the weekend schedule is used. This covers public holidays,
    vacation and shift work. If the sensor is missing or unavailable we fall
    back to Saturday/Sunday.

    The evening may have a sensor of its own ("is tomorrow a workday?"). When
    that one is silent the evening follows the morning's answer.
    """
    keys = [CONF_AREA_WORKDAY_SENSOR]
    if direction == DIRECTION_DOWN:
        keys.insert(0, CONF_AREA_WORKDAY_SENSOR_DOWN)
    for key in keys:
        sensor_id = str(area.get(key) or "").strip()
        if not sensor_id or hass is None:
            continue
        state = hass.states.get(sensor_id)
        if state is not None and state.state not in ("unknown", "unavailable"):
            return str(state.state).lower() not in ("on", "true", "1")
        _LOGGER.debug(
            "Workday sensor %s unavailable – falling back",
            sensor_id,
        )
    return now.weekday() >= 5


def get_random_offset(area: dict, day: date, direction: str) -> int:
    """Return the presence-simulation jitter in minutes for one day.

    Deterministic per (area, day, direction) so the scheduler and the "next
    action" sensor always agree, and so the value does not change while the
    minute ticker re-evaluates.
    """
    try:
        span = int(area.get(CONF_AREA_RANDOM_OFFSET, DEFAULT_AREA_RANDOM_OFFSET) or 0)
    except (TypeError, ValueError):
        return 0
    if span <= 0:
        return 0
    span = min(abs(span), 120)
    area_id = str(area.get(CONF_AREA_ID) or "")
    rng = random.Random(f"{area_id}|{day.isoformat()}|{direction}")
    return rng.randint(-span, span)


def infer_today_sun_time(
    next_event: datetime | None, now: datetime
) -> datetime | None:
    """Map sun.sun next_rising / next_setting to today's occurrence.

    After today's sunrise/sunset, HA reports the *next* event (often tomorrow).
    Subtract one day to approximate today's time (DST edge cases are rare).
    """
    if next_event is None:
        return None
    try:
        if next_event.date() == now.date():
            return next_event
        return next_event - timedelta(days=1)
    except (TypeError, OverflowError, ValueError):
        return None


def get_time_mode_triggers(
    hass: HomeAssistant | None, area: dict, now: datetime
) -> tuple[time, time]:
    """Return (up, down) times for a time-mode area, jitter included."""
    if is_weekend_schedule(hass, area, now):
        up_raw = area.get(CONF_AREA_TIME_WE_UP) or area.get(CONF_AREA_TIME_UP, "07:00")
    else:
        up_raw = area.get(CONF_AREA_TIME_UP, "07:00")
    if is_weekend_schedule(hass, area, now, DIRECTION_DOWN):
        down_raw = area.get(CONF_AREA_TIME_WE_DOWN) or area.get(CONF_AREA_TIME_DOWN, "19:00")
    else:
        down_raw = area.get(CONF_AREA_TIME_DOWN, "19:00")

    up_t = parse_time(up_raw, time(7, 0))
    down_t = parse_time(down_raw, time(19, 0))

    day = now.date()
    up_t = _shift_time(up_t, get_random_offset(area, day, DIRECTION_UP))
    down_t = _shift_time(down_t, get_random_offset(area, day, DIRECTION_DOWN))
    return up_t, down_t


def _shift_time(base: time, minutes: int) -> time:
    """Shift a time by minutes, clamped inside the same day."""
    if not minutes:
        return base
    total = base.hour * 60 + base.minute + minutes
    total = max(0, min(24 * 60 - 1, total))
    return time(total // 60, total % 60)


def _bound(
    hass: HomeAssistant | None,
    area: dict,
    now: datetime,
    weekday_key: str,
    we_key: str,
    direction: str = DIRECTION_UP,
) -> time | None:
    """Read a clock bound, weekend value falling back to the weekday one."""
    raw = None
    if is_weekend_schedule(hass, area, now, direction):
        raw = area.get(we_key)
    if raw is None or str(raw).strip() == "":
        raw = area.get(weekday_key)
    if raw is None or str(raw).strip() == "":
        return None
    parsed = parse_time(raw, None)
    return parsed if str(raw).strip() else None


def sun_latest_down(
    hass: HomeAssistant | None, area: dict, now: datetime
) -> time | None:
    """The sun mode's "down at the latest" for this evening, None if unset."""
    return _bound(
        hass, area, now,
        CONF_AREA_SUN_LATEST_DOWN, CONF_AREA_SUN_WE_LATEST_DOWN, DIRECTION_DOWN,
    )


def _clamp_with_reason(
    moment: datetime,
    earliest: time | None,
    latest: time | None,
) -> tuple[datetime, str | None, time | None]:
    """Clamp and report which bound did it, for the panel to explain itself."""
    if earliest is not None and moment.time() < earliest:
        return (
            moment.replace(
                hour=earliest.hour, minute=earliest.minute, second=0, microsecond=0
            ),
            "earliest",
            earliest,
        )
    if latest is not None and moment.time() > latest:
        return (
            moment.replace(
                hour=latest.hour, minute=latest.minute, second=0, microsecond=0
            ),
            "latest",
            latest,
        )
    return moment, None, None


def clamp_to_bounds(
    moment: datetime,
    earliest: time | None,
    latest: time | None,
) -> datetime:
    """Pull a computed moment into the configured clock window.

    Lets an area drive by sun elevation while still guaranteeing "not before
    07:30 and not after 09:00".
    """
    return _clamp_with_reason(moment, earliest, latest)[0]


def _local_sun_time(value: Any) -> datetime | None:
    """Read a sun.sun timestamp as local time.

    sun.sun publishes UTC. Without this conversion clamp_to_bounds() compares
    the UTC wall clock against a bound the user meant locally: "not before
    21:00" became 21:00 UTC, which is 23:00 in Berlin.
    """
    if value is None:
        return None
    moment = value if isinstance(value, datetime) else dt_util.parse_datetime(value)
    if moment is None:
        return None
    return dt_util.as_local(moment)


def _elevation_time(
    hass: HomeAssistant, area: dict, day: date, rising: bool
) -> datetime | None:
    """When the sun passes the area's elevation on `day`, or None if it does not.

    Computed ahead rather than watched: bounds, jitter and the "next action"
    sensor all want a clock time. None covers the angles a season never
    reaches (-18 degrees in a northern June) - the caller falls back to the
    latest time or to sunrise/sunset, so the shutter is driven either way.
    """
    from astral import SunDirection

    from homeassistant.helpers.sun import get_astral_location

    key, fallback = (
        (CONF_AREA_SUN_UP_ELEVATION, DEFAULT_AREA_SUN_UP_ELEVATION)
        if rising
        else (CONF_AREA_SUN_DOWN_ELEVATION, DEFAULT_AREA_SUN_DOWN_ELEVATION)
    )
    try:
        raw = area.get(key)
        elevation = float(fallback if raw is None or raw == "" else raw)
        location, _ = get_astral_location(hass)
        when = location.time_at_elevation(
            elevation,
            day,
            SunDirection.RISING if rising else SunDirection.SETTING,
        )
    except (TypeError, ValueError):
        return None
    when = dt_util.as_local(when)
    # An evening time past midnight would never count as "today".
    if when.date() != day or (not rising and when.hour < 12):
        return None
    return when


def _sun_stays_short(hass: HomeAssistant, area: dict, day: date, rising: bool) -> bool:
    """The sun does not climb that high (evening: does not sink that low).

    Then the moment is still to come when the day ends, so "at the latest"
    decides. 90 degrees in the morning is how you say "by the clock only"
    (CDSystem1283, simon42 #326). The other way round - always above -18 in a
    northern June - there is nothing to wait for: sunrise and sunset apply.
    """
    from homeassistant.helpers.sun import get_astral_location

    try:
        raw = area.get(CONF_AREA_SUN_UP_ELEVATION if rising else CONF_AREA_SUN_DOWN_ELEVATION)
        fallback = DEFAULT_AREA_SUN_UP_ELEVATION if rising else DEFAULT_AREA_SUN_DOWN_ELEVATION
        elevation = float(fallback if raw is None or raw == "" else raw)
        location, _ = get_astral_location(hass)
        noon = location.solar_elevation(location.noon(day))
    except (TypeError, ValueError):
        return False
    return elevation >= noon if rising else elevation < noon


def get_sun_mode_trigger_details(
    hass: HomeAssistant, area: dict, now: datetime
) -> dict[str, Any]:
    """Return the sun-mode triggers plus why they ended up where they are.

    The panel cannot compute these itself: the jitter is seeded from Python's
    random, and the bounds have their own weekend fallback. So the backend
    stays the single source of truth and hands over the reasoning as well.
    """
    empty: dict[str, Any] = {"up": None, "down": None}
    sun_state = hass.states.get("sun.sun")
    if not sun_state:
        return empty
    attrs = sun_state.attributes or {}
    next_rising = _local_sun_time(attrs.get("next_rising"))
    next_setting = _local_sun_time(attrs.get("next_setting"))
    now_local = dt_util.as_local(now)
    today_sr = infer_today_sun_time(next_rising, now_local)
    today_ss = infer_today_sun_time(next_setting, now_local)
    if today_sr is None or today_ss is None:
        return empty

    try:
        off_up = int(area.get(CONF_AREA_SUNRISE_OFFSET, 0) or 0)
        off_down = int(area.get(CONF_AREA_SUNSET_OFFSET, 0) or 0)
    except (TypeError, ValueError):
        off_up, off_down = 0, 0

    day = now_local.date()
    jitter_up = get_random_offset(area, day, DIRECTION_UP)
    jitter_down = get_random_offset(area, day, DIRECTION_DOWN)
    off_up += jitter_up
    off_down += jitter_down
    base_up = today_sr + timedelta(minutes=off_up)
    base_down = today_ss + timedelta(minutes=off_down)
    latest_up = _bound(hass, area, now_local, CONF_AREA_SUN_LATEST_UP, CONF_AREA_SUN_WE_LATEST_UP)
    latest_down = sun_latest_down(hass, area, now_local)
    if area.get(CONF_AREA_SUN_BY_ELEVATION):
        # The offsets belong to the other way of asking; only the jitter stays.
        at_up = _elevation_time(hass, area, day, True)
        at_down = _elevation_time(hass, area, day, False)
        if at_up is not None:
            base_up = at_up + timedelta(minutes=jitter_up)
        if at_down is not None:
            base_down = at_down + timedelta(minutes=jitter_down)

        end_of_day = now_local.replace(hour=23, minute=59, second=0, microsecond=0)
        if at_up is None and latest_up is not None and _sun_stays_short(hass, area, day, True):
            base_up = end_of_day
        if at_down is None and latest_down is not None and _sun_stays_short(hass, area, day, False):
            base_down = end_of_day

    trigger_up, bound_up, bound_up_time = _clamp_with_reason(
        base_up,
        _bound(hass, area, now_local, CONF_AREA_SUN_EARLIEST_UP, CONF_AREA_SUN_WE_EARLIEST_UP),
        latest_up,
    )
    trigger_down, bound_down, bound_down_time = _clamp_with_reason(
        base_down,
        _bound(hass, area, now_local, CONF_AREA_SUN_EARLIEST_DOWN, CONF_AREA_SUN_WE_EARLIEST_DOWN, DIRECTION_DOWN),
        latest_down,
    )
    return {
        "up": trigger_up,
        "up_bound": bound_up,
        "up_bound_time": bound_up_time.strftime("%H:%M") if bound_up_time else None,
        "up_jitter": jitter_up,
        "down": trigger_down,
        "down_bound": bound_down,
        "down_bound_time": bound_down_time.strftime("%H:%M") if bound_down_time else None,
        "down_jitter": jitter_down,
    }


def get_sun_mode_triggers(
    hass: HomeAssistant, area: dict, now: datetime
) -> tuple[datetime | None, datetime | None]:
    """Return (up, down) datetimes for a sun-mode area, jitter and bounds included.

    Both are in Home Assistant's local timezone. Callers compare them against
    local clock times and dates and rely on that.
    """
    details = get_sun_mode_trigger_details(hass, area, now)
    return details["up"], details["down"]


def get_next_action(
    hass: HomeAssistant, area: dict, now: datetime | None = None
) -> tuple[datetime | None, str | None]:
    """Return (when, direction) of the next scheduled movement for an area.

    For brightness areas the exact moment depends on the lux sensor, so the
    start of the next allowed time window is reported instead.

    An area without a schedule has no next action. Saying so is the point:
    the fall-through below would answer with the time-mode defaults, and those
    times are never driven – a sensor that promises a drive nobody planned.
    """
    now_local = dt_util.as_local(now or dt_util.now())
    mode = str(area.get(CONF_AREA_MODE) or AREA_MODE_TIME)

    if mode == AREA_MODE_NONE:
        return None, None

    if mode == AREA_MODE_SUN:
        up_dt, down_dt = get_sun_mode_triggers(hass, area, now_local)
        candidates = [
            (up_dt, DIRECTION_UP),
            (down_dt, DIRECTION_DOWN),
        ]
        future = [(dt, d) for dt, d in candidates if dt is not None and dt > now_local]
        if future:
            return min(future, key=lambda item: item[0])
        # Everything for today has passed – tomorrow's sunrise is the next one.
        if up_dt is not None:
            return up_dt + timedelta(days=1), DIRECTION_UP
        return None, None

    if mode == AREA_MODE_BRIGHTNESS:
        we_up = is_weekend_schedule(hass, area, now_local)
        we_down = is_weekend_schedule(hass, area, now_local, DIRECTION_DOWN)
        up_key = CONF_AREA_WE_UP_FROM if we_up else CONF_AREA_W_UP_FROM
        down_key = CONF_AREA_WE_DOWN_FROM if we_down else CONF_AREA_W_DOWN_FROM
        up_t = parse_time(area.get(up_key), time(5, 0))
        down_t = parse_time(area.get(down_key), time(16, 0))
    else:
        up_t, down_t = get_time_mode_triggers(hass, area, now_local)

    return _next_from_times(now_local, up_t, down_t)


def scheduled_role_now(
    hass: HomeAssistant,
    up_area: dict | None,
    down_area: dict | None,
    now: datetime | None = None,
) -> str | None:
    """Which of the two end positions the schedule wants *right now*.

    Derived rather than remembered: the next scheduled movement tells us which
    half of the day we are in. If the next thing that happens is a downward
    drive, the shutter belongs up until then, and the other way round.

    That is deliberately not the same question as `covers_driven_down`, which
    only records where a shutter was last driven to. Somebody closing a
    shutter by hand at noon lands in that set, and reading it as "the
    automation wants it closed" cements the very override the user is trying
    to leave – reported by pcsv17 for a shutter parked at 0 %.

    A shutter can have different areas for up and down, so both are asked and
    the earlier of the two answers wins. Without a schedule (`none`) there is
    no answer, and saying so is the point: the shading is then the only thing
    that has an opinion.
    """
    now_local = dt_util.as_local(now or dt_util.now())
    candidates: list[tuple[datetime, str]] = []
    for area, wanted in ((up_area, DIRECTION_UP), (down_area, DIRECTION_DOWN)):
        if not isinstance(area, dict):
            continue
        when, direction = get_next_action(hass, area, now_local)
        if when is None or direction != wanted:
            continue
        candidates.append((when, direction))
    if not candidates:
        return None
    _when, direction = min(candidates, key=lambda item: item[0])
    # The next move is downward -> it belongs open until then, and vice versa.
    return ROLE_OPEN if direction == DIRECTION_DOWN else ROLE_CLOSED


def _next_from_times(
    now_local: datetime, up_t: time, down_t: time
) -> tuple[datetime, str]:
    """Pick the next of two daily times, rolling over to tomorrow."""
    today = now_local.date()
    candidates: list[tuple[datetime, str]] = []
    for t, direction in ((up_t, DIRECTION_UP), (down_t, DIRECTION_DOWN)):
        dt_today = datetime.combine(today, t, tzinfo=now_local.tzinfo)
        if dt_today > now_local:
            candidates.append((dt_today, direction))
        else:
            candidates.append((dt_today + timedelta(days=1), direction))
    return min(candidates, key=lambda item: item[0])
