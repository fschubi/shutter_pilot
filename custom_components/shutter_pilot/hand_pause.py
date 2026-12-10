"""Pause after a hand drive, then make up what was missed.

octek0815 (simon42 #289) knew it from the blueprint he came from: move a
shutter by hand and the automation leaves it alone for a while; after that it
takes over again and catches up on a drive it skipped.

A fourth answer to the area's question "how long does a hand drive count"
(`manual_override: pause` plus `manual_pause_minutes`). The other three only
ever held back the opening. This one holds schedule, brightness, shading and
airing in both directions, per shutter. Wind, rain and frost protection, the
emergency open, privacy and the window contact are no part of it: they react
to something that happens now.

When the pause began is not remembered separately - the position store already
knows "moved by hand, at this time" and survives a restart. A drive skipped
meanwhile is mirrored to disk, because the scheduler does not repeat one.

Only a *missed* drive is made up. A shutter opened by hand after its evening
drive stays open: nothing was missed. And what is made up runs through the
area's own drive path, limited to this cover, so every gate still applies.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import Any, Callable

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import (
    CONF_AREA_DOWN_ID,
    CONF_AREA_ID,
    CONF_AREA_UP_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_SHUTTERS,
    DOMAIN,
    ROLE_CLOSED,
    ROLE_OPEN,
)
from .helpers import (
    automation_allowed,
    hand_pause_minutes,
    hand_pause_until,
    is_auto_enabled,
    only_shutters,
    register_minute_callback,
)
from .position_store import RECORD_PAUSE_MISSED, get_position_store
from .schedule_times import scheduled_role_now

_LOGGER = logging.getLogger(__name__)

UP = "up"
DOWN = "down"
# Older than this it belongs to a half of the day that is over. The schedule
# is asked as well; this covers an area whose schedule was switched off.
_MAX_AGE = timedelta(hours=18)

Runner = Callable[[dict[str, Any], set[str]], Any]


def _state(data: dict[str, Any]) -> dict[str, Any]:
    return data.setdefault("_hand_pause", {"missed": {}, "runners": {}})


def note_pause_missed(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any], cover: str, direction: str
) -> None:
    """A scheduled drive was skipped because of the pause."""
    missed = _state(data)["missed"]
    if missed.get(cover, {}).get("direction") == direction:
        return  # brightness asks again with every sensor report
    missed[cover] = {"direction": direction, "at": dt_util.utcnow().isoformat()}
    _LOGGER.info("%s: %s drive skipped, hand drive pause – made up later", cover, direction)
    hass.async_create_task(
        get_position_store(hass, entry.entry_id).async_set_record(
            RECORD_PAUSE_MISSED, cover, missed[cover]
        )
    )


def register_pause_runner(
    data: dict[str, Any], direction: str, area_id: str, runner: Runner
) -> None:
    """How this area drives single covers: scheduler or brightness mode."""
    _state(data)["runners"][(direction, area_id)] = runner


def pause_status(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, str]:
    """Cover -> end of its running pause, for panel and export."""
    out: dict[str, str] = {}
    areas = _areas(entry)
    for shutter in entry.options.get(CONF_SHUTTERS) or []:
        if not isinstance(shutter, dict):
            continue
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
        ends = [
            until
            for key in (CONF_AREA_UP_ID, CONF_AREA_DOWN_ID)
            if cover
            and (
                until := hand_pause_until(
                    hass, entry, areas.get(str(shutter.get(key) or "").strip()), cover
                )
            )
        ]
        if ends:
            out[cover] = dt_util.as_local(max(ends)).isoformat()
    return out


def _areas(entry: ConfigEntry) -> dict[str, dict[str, Any]]:
    return {
        str(a.get(CONF_AREA_ID) or "").strip(): a
        for a in (entry.options.get(CONF_AREAS) or [])
        if isinstance(a, dict)
    }


async def setup_hand_pause(hass: HomeAssistant, entry: ConfigEntry) -> None:
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return
    areas = _areas(entry)
    shutters = {
        str(s.get(CONF_COVER_ENTITY_ID) or "").strip(): s
        for s in only_shutters(entry.options.get(CONF_SHUTTERS) or [])
    }
    state = _state(data)
    missed: dict[str, dict[str, Any]] = state["missed"]
    store = get_position_store(hass, entry.entry_id)
    for cover, record in (await store.async_get_records(RECORD_PAUSE_MISSED)).items():
        missed.setdefault(cover, record)

    if not missed and not any(hand_pause_minutes(a) for a in areas.values()):
        register_minute_callback(data, "hand_pause", None)
        return

    def _forget(cover: str) -> None:
        missed.pop(cover, None)
        hass.async_create_task(store.async_set_record(RECORD_PAUSE_MISSED, cover, None))

    @callback
    def _tick(now: datetime) -> None:
        now_local = dt_util.as_local(now)
        for cover, record in list(missed.items()):
            shutter = shutters.get(cover)
            direction = record.get("direction")
            if shutter is None or direction not in (UP, DOWN):
                _forget(cover)
                continue
            up_area = areas.get(str(shutter.get(CONF_AREA_UP_ID) or "").strip())
            down_area = areas.get(str(shutter.get(CONF_AREA_DOWN_ID) or "").strip())
            area = up_area if direction == UP else down_area
            since = dt_util.parse_datetime(str(record.get("at") or ""))
            if (
                not hand_pause_minutes(area)
                or since is None
                or now_local - since > _MAX_AGE
                # The other half of the day has begun: too late for this one.
                or scheduled_role_now(hass, up_area, down_area, now_local)
                != (ROLE_OPEN if direction == UP else ROLE_CLOSED)
            ):
                _LOGGER.info("%s: skipped %s drive no longer due – dropped", cover, direction)
                _forget(cover)
                continue
            if hand_pause_until(hass, entry, area, cover) is not None:
                continue
            if not is_auto_enabled(hass, entry, area) or not automation_allowed(
                hass, entry, shutter
            ):
                continue
            runner = state["runners"].get((direction, str(area.get(CONF_AREA_ID) or "")))
            _forget(cover)
            if runner is None:
                continue
            _LOGGER.info("%s: hand drive pause over – making up the %s drive", cover, direction)
            runner(area, {cover})

    register_minute_callback(data, "hand_pause", _tick)
