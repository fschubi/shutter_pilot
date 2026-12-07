"""Noch nicht schließen (Tristan, Forum #197).

Solange jemand im Wohnzimmer ist, bleibt die Abendfahrt aus; erst wenn der
Raum fünf Minuten leer ist, wird sie nachgeholt. Eine Bedingung wie no_up,
nur fürs Schließen – und immer nachgeholt, solange die Nacht läuft."""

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

COVER = "cover.wohnen"
PRESENCE = "binary_sensor.wohnzimmer_praesenz"
LUX = "sensor.lux"
DAY = "2026-03-10"


@pytest.fixture(autouse=True)
async def _berlin(hass, monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    # The tests tick by hand; a real minute turning mid-test must not add a
    # drive with the real time (see test_insect_guard, test_advent).
    monkeypatch.setattr(
        "custom_components.shutter_pilot.async_track_time_change", lambda *a, **k: (lambda: None)
    )
    await hass.config.async_set_time_zone("Europe/Berlin")


def _at(clock: str, day: str = DAY) -> datetime:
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


TIME_AREA = {
    "mode": "time",
    "time_up": "07:00",
    "time_down": "19:00",
    "time_we_up": "07:00",
    "time_we_down": "19:00",
    "sun_cond_no_down_entity": PRESENCE,
}


def _options(area: dict) -> dict:
    return {
        "areas": [{"id": "wohnen", "name": "Wohnen", "drive_delay": 0, **area}],
        "shutters": [
            {"cover_entity_id": COVER, "area_up_id": "wohnen", "area_down_id": "wohnen"}
        ],
    }


async def _setup(hass, freezer, area: dict, presence: str = "on", clock: str = "18:00"):
    freezer.move_to(_at(clock))
    hass.states.async_set(PRESENCE, presence)
    hass.states.async_set(COVER, "open", {"current_position": 100, "supported_features": 15})
    entry = MockConfigEntry(domain=DOMAIN, title="Shutter Pilot", options=_options(area))
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def _tick(hass, entry) -> None:
    callbacks = hass.data[DOMAIN][entry.entry_id]["_minute_callbacks"]
    for name in ("scheduler", "close_hold", "brightness"):
        if callbacks.get(name):
            callbacks[name](dt_util.now())
    await hass.async_block_till_done()


async def _at_minute(hass, freezer, entry, clock: str, presence: str | None = None, day: str = DAY):
    """Bis zu dieser Minute: jede Minute dazwischen tickt, wie in HA.

    Ein Sprung ueber zehn Minuten ohne Takt waere eine Lage, die es nicht
    gibt – das Modul schreibt den letzten "an"-Zeitpunkt im Minutentakt mit.
    Lange Spruenge (ueber Nacht) laufen ohne Zwischentakte, dort zaehlt nur
    das Ergebnis.
    """
    target = _at(clock, day)
    now = dt_util.as_local(dt_util.now()).replace(second=0, microsecond=0)
    steps = int((target - now).total_seconds() // 60)
    if 0 < steps <= 60:
        for i in range(1, steps):
            freezer.move_to(now + (target - now) * i / steps)
            await _tick(hass, entry)
    freezer.move_to(target)
    if presence is not None:
        hass.states.async_set(PRESENCE, presence)
    await _tick(hass, entry)


class TestHold:
    async def test_somebody_in_the_room_holds_the_evening_drive(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:30")
        assert drives == []

    async def test_made_up_five_minutes_after_the_room_is_empty(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:14")
        assert drives == []
        await _at_minute(hass, freezer, entry, "19:15")
        assert drives == [0]

    async def test_only_once(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:15")
        await _at_minute(hass, freezer, entry, "19:16", "on")
        await _at_minute(hass, freezer, entry, "19:30", "off")
        await _at_minute(hass, freezer, entry, "19:40")
        assert drives == [0]

    async def test_coming_back_restarts_the_grace_period(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:13", "on")
        await _at_minute(hass, freezer, entry, "19:14", "off")
        await _at_minute(hass, freezer, entry, "19:18")
        assert drives == []
        await _at_minute(hass, freezer, entry, "19:19")
        assert drives == [0]

    async def test_left_just_before_the_drive_still_waits(self, hass, drives, freezer):
        """Leer seit zwei Minuten ist nicht fünf Minuten leer."""
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "18:58", "off")
        await _at_minute(hass, freezer, entry, "19:00")
        assert drives == []
        await _at_minute(hass, freezer, entry, "19:03")
        assert drives == [0]

    async def test_empty_room_closes_on_time(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA, presence="off")
        await _at_minute(hass, freezer, entry, "19:00")
        assert drives == [0]

    async def test_grace_period_is_adjustable(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, {**TIME_AREA, "no_down_delay": 0})
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "off")
        assert drives == [0]

    async def test_without_a_condition_nothing_changes(self, hass, drives, freezer):
        area = {k: v for k, v in TIME_AREA.items() if k != "sun_cond_no_down_entity"}
        entry = await _setup(hass, freezer, area)
        await _at_minute(hass, freezer, entry, "19:00")
        assert drives == [0]


class TestSafety:
    async def test_a_dead_sensor_does_not_hold(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA, presence="unavailable")
        await _at_minute(hass, freezer, entry, "19:00")
        assert drives == [0]

    async def test_a_sensor_that_dies_during_the_hold_releases_it(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "unavailable")
        await _at_minute(hass, freezer, entry, "19:15")
        assert drives == [0]

    async def test_not_made_up_in_the_morning(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "07:30", "off", day="2026-03-11")
        await _at_minute(hass, freezer, entry, "07:40", day="2026-03-11")
        assert 0 not in drives

    async def test_made_up_after_midnight(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "00:30", "off", day="2026-03-11")
        await _at_minute(hass, freezer, entry, "00:35", day="2026-03-11")
        assert drives == [0]

    async def test_automation_off_waits(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        data = hass.data[DOMAIN][entry.entry_id]
        data.setdefault("auto_modes", {})["wohnen"] = False
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:20")
        assert drives == []
        data["auto_modes"]["wohnen"] = True
        await _at_minute(hass, freezer, entry, "19:21")
        assert drives == [0]


class TestRestart:
    async def test_the_held_drive_survives_a_reload(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, TIME_AREA)
        await _at_minute(hass, freezer, entry, "19:00")
        freezer.move_to(_at("19:05"))
        with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
            assert await hass.config_entries.async_reload(entry.entry_id)
            await hass.async_block_till_done()
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:15")
        assert drives == [0]


class TestOtherModes:
    async def test_brightness_mode_is_held_and_made_up(self, hass, drives, freezer):
        area = {
            "mode": "brightness",
            "brightness_sensor": LUX,
            "lux_down": 400,
            "lux_up": 500,
            "w_down_from": "16:00",
            "w_down_to": "23:59",
            "we_down_from": "16:00",
            "we_down_to": "23:59",
            "sun_cond_no_down_entity": PRESENCE,
        }
        hass.states.async_set(LUX, "5000")
        entry = await _setup(hass, freezer, area)
        freezer.move_to(_at("18:30"))
        hass.states.async_set(LUX, "100")
        await hass.async_block_till_done()
        assert drives == []
        await _at_minute(hass, freezer, entry, "18:40", "off")
        await _at_minute(hass, freezer, entry, "18:45")
        assert drives == [0]

    async def test_sun_mode_is_held(self, hass, drives, freezer):
        hass.states.async_set(
            "sun.sun", "above_horizon",
            {"next_rising": f"{DAY}T05:30:00+00:00", "next_setting": f"{DAY}T17:00:00+00:00"},
        )
        area = {"mode": "sun", "sunset_offset": 0, "sun_cond_no_down_entity": PRESENCE}
        entry = await _setup(hass, freezer, area, clock="17:00")
        await _at_minute(hass, freezer, entry, "18:05")
        assert drives == []
        await _at_minute(hass, freezer, entry, "18:30", "off")
        await _at_minute(hass, freezer, entry, "18:35")
        assert drives == [0]


class TestLatest:
    """Spaetestens um ... trotzdem schliessen: ein haengender Praesenzmelder
    oder jemand, der auf dem Sofa einschlaeft, laesst sonst das Haus offen."""

    async def test_closes_at_the_latest_time_although_somebody_is_there(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, {**TIME_AREA, "no_down_latest": "19:30"})
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:29")
        assert drives == []
        await _at_minute(hass, freezer, entry, "19:30")
        assert drives == [0]

    async def test_a_latest_time_after_midnight(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, {**TIME_AREA, "no_down_latest": "00:30"})
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "23:59")
        assert drives == []
        await _at_minute(hass, freezer, entry, "00:30", day="2026-03-11")
        assert drives == [0]

    async def test_an_empty_room_before_the_latest_time_still_closes_early(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, {**TIME_AREA, "no_down_latest": "23:00"})
        await _at_minute(hass, freezer, entry, "19:00")
        await _at_minute(hass, freezer, entry, "19:10", "off")
        await _at_minute(hass, freezer, entry, "19:15")
        assert drives == [0]

    async def test_latest_before_the_evening_drive_means_no_hold(self, hass, drives, freezer):
        entry = await _setup(hass, freezer, {**TIME_AREA, "no_down_latest": "18:30"})
        await _at_minute(hass, freezer, entry, "19:00")
        assert drives == [0]

    @pytest.mark.parametrize(
        ("latest", "clock", "reached"),
        [
            ("23:00", "13:00", False),  # neue Nacht ab Mittag
            ("23:00", "22:59", False),
            ("23:00", "23:00", True),
            ("23:00", "00:10", True),  # nach Mitternacht weiter erreicht
            ("00:30", "23:50", False),
            ("00:30", "00:30", True),
            ("", "23:00", False),
            ("kaputt", "23:00", False),
        ],
    )
    async def test_counted_from_noon(self, hass, latest, clock, reached):
        from custom_components.shutter_pilot.close_hold import latest_reached

        assert latest_reached({"no_down_latest": latest}, _at(clock)) is reached
