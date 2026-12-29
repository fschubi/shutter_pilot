"""Do not close yet: hold an area's evening drive while a condition holds.

Tristan (Forum #197): the living room should close at dusk, but while
somebody is in it the shutters stay up and close only once the room has been
empty for five minutes – there is still a view into the garden. Until now he
bent the window contact into a presence sensor for it.

The condition is a slot like no_up, so presence, a TV, a schedule or a number
all work. It holds every automated evening drive of the area: time, sun and
brightness mode, the brightness deadline. The held drive is remembered per
area and made up from the minute tick once the condition has been off for the
grace period – as long as the night is still running – or at the optional
"close at the latest" time, whatever the condition says by then. The marker is mirrored
to disk: the scheduler does not repeat a passed evening drive after a
restart, so without it the shutters would stay open until the morning.

Hand drives and the group services are not touched, they are not evening
drives of the area.
"""

from __future__ import annotations

import logging
from datetime import datetime, time, timedelta
from typing import Any, Callable

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .advent import evening_date
from .const import (
    AREA_MODE_BRIGHTNESS,
    AREA_MODE_SUN,
    CONF_AREA_ID,
    CONF_AREA_NO_DOWN_DELAY,
    CONF_AREA_NO_DOWN_LATEST,
    CONF_AREA_NO_DOWN_LATEST_PLAN,
    CONF_AREA_MODE,
    CONF_AREAS,
    DEFAULT_AREA_NO_DOWN_DELAY,
    DOMAIN,
    NO_DOWN_CONDITION_SLOT,
    ROLE_OPEN,
    sun_condition_keys,
)
from .helpers import _own_slot_met, is_auto_enabled, register_minute_callback
from .position_store import EveningMemory
from .schedule_times import DIRECTION_DOWN, scheduled_role_now, sun_latest_down

_LOGGER = logging.getLogger(__name__)

_MAX_DELAY_MIN = 120
_NOON = 12 * 60


def _state(data: dict[str, Any]) -> dict[str, Any]:
    return data.setdefault(
        "_close_hold",
        {"missed": {}, "off_since": {}, "runners": {}, "memory": None},
    )


def configured(area: dict[str, Any] | None) -> bool:
    """True if the area has a "do not close yet" condition."""
    if not isinstance(area, dict):
        return False
    return bool(str(area.get(sun_condition_keys(NO_DOWN_CONDITION_SLOT)[0]) or "").strip())


def _delay(area: dict[str, Any]) -> timedelta:
    try:
        minutes = int(area.get(CONF_AREA_NO_DOWN_DELAY, DEFAULT_AREA_NO_DOWN_DELAY))
    except (TypeError, ValueError):
        minutes = DEFAULT_AREA_NO_DOWN_DELAY
    return timedelta(minutes=max(0, min(_MAX_DELAY_MIN, minutes)))


def _night_minutes(hour: int, minute: int) -> int:
    """Minutes since noon, so 00:30 comes after 23:30 (as in advent)."""
    return (hour * 60 + minute - _NOON) % (24 * 60)


def latest_time(
    hass: HomeAssistant | None, area: dict[str, Any], now: datetime
) -> time | None:
    """When the area closes whatever the condition says; None = no limit."""
    if area.get(CONF_AREA_NO_DOWN_LATEST_PLAN):
        # Imported here: the brightness mode imports this module.
        from .brightness import _latest_deadline

        mode = str(area.get(CONF_AREA_MODE) or "")
        planned = None
        if mode == AREA_MODE_SUN:
            planned = sun_latest_down(hass, area, now)
        elif mode == AREA_MODE_BRIGHTNESS:
            planned = _latest_deadline(hass, area, now, DIRECTION_DOWN)
        if planned is not None:
            return planned
    raw = str(area.get(CONF_AREA_NO_DOWN_LATEST) or "").strip()
    try:
        return datetime.strptime(raw[:5], "%H:%M").time() if raw else None
    except ValueError:
        return None


def latest_reached(
    area: dict[str, Any],
    now: datetime | None = None,
    hass: HomeAssistant | None = None,
) -> bool:
    """True once the area's "close at the latest" time has come tonight."""
    local = dt_util.as_local(now or dt_util.now())
    at = latest_time(hass, area, local)
    if at is None:
        return False
    return _night_minutes(local.hour, local.minute) >= _night_minutes(at.hour, at.minute)


def close_hold_active(
    hass: HomeAssistant, area: dict[str, Any], data: dict[str, Any]
) -> bool:
    """True while the condition holds, or ended less than the grace period ago.

    "Empty for five minutes" is the request; a presence sensor that reports
    "off" a moment before the scheduled time must not let the drive through.
    The grace period counts from the first time the condition is seen off –
    here or by the minute tick, which asks every minute for this reason.
    """
    if not configured(area) or latest_reached(area, hass=hass):
        return False
    area_id = str(area.get(CONF_AREA_ID) or "")
    off_since: dict[str, datetime | None] = _state(data)["off_since"]
    now = dt_util.utcnow()
    if _own_slot_met(hass, area, data, NO_DOWN_CONDITION_SLOT):
        off_since[area_id] = None  # on right now
        return True
    if area_id not in off_since:
        return False  # never seen on: nothing to wait for
    since = off_since[area_id]
    if since is None:
        since = off_since[area_id] = now
    return now - since < _delay(area)


def note_close_held(data: dict[str, Any], area_id: str) -> None:
    """The evening drive of this area was held back; make it up later."""
    evening = evening_date(dt_util.as_local(dt_util.now())).isoformat()
    state = _state(data)
    state["missed"][area_id] = evening
    memory: EveningMemory | None = state["memory"]
    if memory is not None:
        memory.remember(area_id, evening)


def register_down_runner(
    data: dict[str, Any], area_id: str, runner: Callable[[dict[str, Any]], Any]
) -> None:
    """How this area's evening drive runs: scheduler or brightness mode."""
    _state(data)["runners"][area_id] = runner


async def setup_close_hold(hass: HomeAssistant, entry: ConfigEntry) -> None:
    data = hass.data[DOMAIN][entry.entry_id]
    state = _state(data)
    areas = [
        a for a in (entry.options.get(CONF_AREAS) or [])
        if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") and configured(a)
    ]
    if not areas:
        register_minute_callback(data, "close_hold", None)
        return
    by_id = {str(a[CONF_AREA_ID]): a for a in areas}
    missed: dict[str, str] = state["missed"]

    tonight = evening_date(dt_util.as_local(dt_util.now())).isoformat()
    memory = await EveningMemory.async_load(hass, entry.entry_id, "no_down", tonight)
    state["memory"] = memory
    for area_id in memory.covers():
        if area_id in by_id:
            missed.setdefault(area_id, tonight)
        else:
            memory.remember(area_id, None)

    def _forget(area_id: str) -> None:
        missed.pop(area_id, None)
        memory.remember(area_id, None)

    @callback
    def _tick(now: datetime) -> None:
        now_local = dt_util.as_local(now)
        evening = evening_date(now_local).isoformat()
        for area_id, area in by_id.items():
            # Asked every minute, so the grace period is known at the
            # scheduled time and not only after a held drive.
            held = close_hold_active(hass, area, data)
            if area_id not in missed:
                continue
            if missed[area_id] != evening:
                _forget(area_id)
                continue
            if held or not is_auto_enabled(hass, entry, area):
                continue
            # The morning has begun: the drive belongs to a night that is over.
            if scheduled_role_now(hass, area, area, now_local) == ROLE_OPEN:
                _LOGGER.info("[close-hold] area=%s: morning reached – nothing made up", area_id)
                _forget(area_id)
                continue
            runner = state["runners"].get(area_id)
            if runner is None:
                continue
            _forget(area_id)
            _LOGGER.info(
                "[close-hold] area=%s: %s – making up the evening drive",
                area_id, "latest time reached" if latest_reached(area, now, hass) else "condition over",
            )
            runner(area)

    register_minute_callback(data, "close_hold", _tick)
