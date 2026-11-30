"""Drei Wünsche von GitHub: Sonnenhöhe (#27), Nachholen (#14), toter Sensor (#22)."""

from __future__ import annotations

from datetime import datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)

from custom_components.shutter_pilot import cover_tracker
from custom_components.shutter_pilot.const import DOMAIN
from custom_components.shutter_pilot.export import async_build_export
from custom_components.shutter_pilot.schedule_times import get_sun_mode_triggers

COVER = "cover.wohnen"
BED = "input_boolean.bettzeit"
LUX = "sensor.lux"


@pytest.fixture(autouse=True)
async def _berlin(hass, monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    await hass.config.async_set_time_zone("Europe/Berlin")
    hass.config.latitude, hass.config.longitude = 51.0, 10.0


def _at(day: str, clock: str) -> datetime:
    return datetime.fromisoformat(f"{day}T{clock}").replace(
        tzinfo=dt_util.get_default_time_zone()
    )


@pytest.fixture
def drives(hass):
    sent: list[float] = []
    async_mock_service(hass, "cover", "set_cover_tilt_position")

    async def _handler(call):
        sent.append(call.data["position"])
        hass.states.async_set(
            COVER, "open",
            {"current_position": call.data["position"], "supported_features": 15},
        )

    hass.services.async_register("cover", "set_cover_position", _handler)
    return sent


async def _setup(hass, area: dict, position: int = 0):
    hass.states.async_set(
        COVER, "closed", {"current_position": position, "supported_features": 15}
    )
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Shutter Pilot",
        options={
            "areas": [{"id": "haus", "name": "Haus", "drive_delay": 0, **area}],
            "shutters": [
                {
                    "cover_entity_id": COVER,
                    "area_up_id": "haus",
                    "area_down_id": "haus",
                    "position_sun_protect": 40,
                }
            ],
        },
    )
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def _tick(hass, entry, name: str = "scheduler") -> None:
    hass.data[DOMAIN][entry.entry_id]["_minute_callbacks"][name](dt_util.now())
    await hass.async_block_till_done()


# --- #27: nach Sonnenhoehe ---------------------------------------------------


def _triggers(hass, day="2026-12-21", **area):
    hass.states.async_set(
        "sun.sun", "above_horizon",
        {"next_rising": f"{day}T07:20:00+00:00", "next_setting": f"{day}T15:10:00+00:00"},
    )
    return get_sun_mode_triggers(hass, {"id": "haus", "mode": "sun", **area}, _at(day, "12:00"))


class TestByElevation:
    async def test_dusk_angle_beats_the_offset(self, hass):
        up, down = _triggers(
            hass, sun_by_elevation=True, sun_up_elevation=0, sun_down_elevation=-6,
            sunrise_offset=60, sunset_offset=-60,
        )
        # Mitte Deutschland, kuerzester Tag: -6 Grad gegen 16:55, Aufgang gegen 8:15.
        assert (down.hour, down.minute // 10) == (16, 5)
        assert up.hour == 8

    async def test_off_by_default(self, hass):
        up, down = _triggers(hass, sunset_offset=30, sun_down_elevation=-6)
        assert down == _at("2026-12-21", "16:40")

    async def test_an_angle_never_reached_falls_back(self, hass):
        up, down = _triggers(
            hass, "2026-06-21", sun_by_elevation=True,
            sun_up_elevation=-18, sun_down_elevation=-18, sunset_offset=10,
        )
        assert down == _at("2026-06-21", "17:20")
        assert up == _at("2026-06-21", "09:20")

    async def test_the_time_bounds_still_apply(self, hass):
        _, down = _triggers(
            hass, sun_by_elevation=True, sun_down_elevation=-6, sun_latest_down="16:30"
        )
        assert (down.hour, down.minute) == (16, 30)


# --- #14: ausgefallene Hochfahrt nachholen -----------------------------------

TIME_AREA = {
    "mode": "time",
    "time_up": "07:00",
    "time_down": "19:00",
    "time_we_up": "07:00",
    "time_we_down": "19:00",
    "sun_cond_no_up_entity": BED,
}
DAY = "2026-03-10"


async def _blocked_morning(hass, freezer, **extra):
    freezer.move_to(_at(DAY, "06:00"))
    hass.states.async_set(BED, "on")
    entry = await _setup(hass, {**TIME_AREA, **extra})
    freezer.move_to(_at(DAY, "07:00"))
    await _tick(hass, entry)
    return entry


async def _later(hass, freezer, entry, clock: str, state: str, day: str = DAY) -> None:
    freezer.move_to(_at(day, clock))
    hass.states.async_set(BED, state)
    await _tick(hass, entry)


class TestCatchUp:
    async def test_opens_once_when_the_condition_ends(self, hass, drives, freezer):
        entry = await _blocked_morning(hass, freezer, no_up_catch_up=True)
        assert drives == []

        await _later(hass, freezer, entry, "09:30", "off")
        await _later(hass, freezer, entry, "09:31", "off")

        assert drives == [100]

    async def test_without_the_tick_nothing_is_made_up(self, hass, drives, freezer):
        entry = await _blocked_morning(hass, freezer)
        await _later(hass, freezer, entry, "09:30", "off")
        assert drives == []

    async def test_a_dead_sensor_does_not_open(self, hass, drives, freezer):
        entry = await _blocked_morning(hass, freezer, no_up_catch_up=True)
        await _later(hass, freezer, entry, "09:30", "unavailable")
        assert drives == []
        await _later(hass, freezer, entry, "09:45", "off")
        assert drives == [100]

    async def test_not_after_the_evening(self, hass, drives, freezer):
        entry = await _blocked_morning(hass, freezer, no_up_catch_up=True)
        await _later(hass, freezer, entry, "20:00", "off")
        assert 100 not in drives

    async def test_not_the_next_day(self, hass, drives, freezer):
        entry = await _blocked_morning(hass, freezer, no_up_catch_up=True)
        await _later(hass, freezer, entry, "06:30", "off", day="2026-03-11")
        assert drives == []


# --- #22: ohne Sensorwert nicht beschatten -----------------------------------

SHADE_AREA = {
    "mode": "none",
    "sun_protect_enabled": True,
    "elevation_min": 0,
    "elevation_max": 90,
    "sun_cond_a_entity": LUX,
    "sun_cond_a_on_above": 100,
}


async def _shade(hass, lux: str, **extra):
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 30, "azimuth": 180})
    hass.states.async_set(LUX, lux)
    entry = await _setup(hass, {**SHADE_AREA, **extra}, position=100)
    await _tick(hass, entry, "elevation")
    return entry


class TestDeadSensor:
    async def test_ignored_as_before(self, hass, drives):
        await _shade(hass, "unavailable")
        assert 40 in drives

    async def test_with_the_tick_shading_does_not_start(self, hass, drives):
        entry = await _shade(hass, "unavailable", shade_needs_sensors=True)
        assert drives == []
        text = (await async_build_export(hass, entry))["markdown"]
        assert "Beschattung beginnt nicht" in text

        hass.states.async_set(LUX, "500")
        await _tick(hass, entry, "elevation")
        assert 40 in drives

    async def test_a_running_shading_is_not_released(self, hass, drives):
        entry = await _shade(hass, "500", shade_needs_sensors=True)
        assert drives == [40]

        hass.states.async_set(LUX, "unavailable")
        await _tick(hass, entry, "elevation")

        assert drives == [40]
