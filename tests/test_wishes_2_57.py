"""2.57.0 (CDSystem1283, simon42 #326): Einbruchschutz endet mit der Hochfahrt,
und eine nie erreichte Sonnenhoehe heisst "spaetestens"."""

from __future__ import annotations

from datetime import datetime

import pytest
from homeassistant.util import dt as dt_util

from custom_components.shutter_pilot.const import BURGLAR_DATA_KEY, BURGLAR_MORNING_KEY
from tests.test_burglar import (  # noqa: F401 - Fixtures
    COVER,
    LOCK,
    _quiet,
    _restart,
    _setup,
    clock,
    sent,
)
from tests.test_wishes_2_46 import _at as _day_at, _berlin, _triggers  # noqa: F401 - Fixture

ON = {"burglar_end_with_up": True, "burglar_delay": 0}


@pytest.fixture
def at(monkeypatch):
    def _set(day, hour, minute=0):
        when = datetime(2027, 1, day, hour, minute, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        monkeypatch.setattr(dt_util, "now", lambda *a, **k: when)
        return when

    return _set


async def _run(hass, h, when):
    for name in ("scheduler", "privacy"):
        h.data["_minute_callbacks"][name](when)
        await hass.async_block_till_done()


async def _night(hass, clock, at, **kw):
    """Abends abgeschlossen, regulaer geschlossen, am Morgen noch dunkel."""
    at(4, 12)
    h = await _setup(hass, clock, **{"house": ON, "sun": -10.0, **kw})
    await _run(hass, h, at(4, 17))
    await h.set(LOCK, "locked")
    await _run(hass, h, at(4, 19))
    return h


class TestEndWithUp:
    async def test_opens_at_the_planned_time_though_dark_and_locked(self, hass, sent, clock, at):
        h = await _night(hass, clock, at)
        await _run(hass, h, at(5, 6, 59))
        assert {v for _, v in sent} == {0}
        await _run(hass, h, at(5, 7))
        await _run(hass, h, at(5, 7, 1))
        assert sent[-1] == ("pos", 100)
        n = len(sent)
        for m in range(2, 6):
            await _run(hass, h, at(5, 7, m))
        assert len(sent) == n, "bleibt offen"

    async def test_without_the_option_it_waits_for_daylight(self, hass, sent, clock, at):
        h = await _night(hass, clock, at, house={"burglar_delay": 0})
        for m in range(3):
            await _run(hass, h, at(5, 7, m))
        assert {v for _, v in sent} == {0}

    async def test_the_same_evening_protects_again(self, hass, sent, clock, at):
        h = await _night(hass, clock, at)
        for m in range(2):
            await _run(hass, h, at(5, 7, m))
        await _run(hass, h, at(5, 17))
        assert sent[-1] == ("pos", 0)

    async def test_after_midnight_it_still_holds(self, hass, sent, clock, at):
        h = await _night(hass, clock, at)
        for m in range(2):
            await _run(hass, h, at(5, 7, m))
        await _run(hass, h, at(5, 19))
        sent.clear()
        await _run(hass, h, at(6, 0, 30))
        await _run(hass, h, at(6, 6, 59))
        assert not sent
        assert hass.data[BURGLAR_DATA_KEY]["covers"] == {COVER}, "gestern zaehlt nicht"

    async def test_leaving_and_locking_after_the_opening_closes_nothing(self, hass, sent, clock, at):
        h = await _night(hass, clock, at)
        await h.set(LOCK, "unlocked")
        await _run(hass, h, at(5, 7))
        assert sent[-1] == ("pos", 100)
        await h.set(LOCK, "locked")
        await _run(hass, h, at(5, 7, 10))
        assert sent[-1] == ("pos", 100)

    async def test_a_restart_in_the_dark_morning_closes_nothing(self, hass, sent, clock, at):
        h = await _night(hass, clock, at)
        for m in range(2):
            await _run(hass, h, at(5, 7, m))
        hass.data.pop(BURGLAR_MORNING_KEY)
        sent.clear()
        await _restart(hass, h)
        h.data["_minute_callbacks"]["privacy"](at(5, 7, 10))
        await hass.async_block_till_done()
        assert not sent and not hass.data[BURGLAR_DATA_KEY]["covers"]

    async def test_an_open_door_without_waiting_time_is_not_closed_off(self, hass, sent, clock, at):
        at(4, 20)
        h = await _setup(hass, clock, house=ON, sun=-10.0, door="on")
        await h.set(LOCK, "locked")
        assert not sent

    async def test_no_opening_today_means_no_end(self, hass, sent, clock, at):
        """Hochfahrt am Wochenende gesperrt: dann bleibt auch der Schutz."""
        at(8, 12)
        h = await _setup(hass, clock, house=ON, sun=-10.0, area={"we_no_up": True})
        await h.set(LOCK, "locked")
        await _run(hass, h, at(8, 19))
        for m in range(3):
            await _run(hass, h, at(9, 7, m))  # Samstag
        assert {v for _, v in sent} == {0}

    async def test_the_brightness_mode_ends_it_too(self, hass, sent, clock, at):
        at(4, 12)
        hass.states.async_set("sensor.lux", "0")
        area = {
            "mode": "brightness", "brightness_sensor": "sensor.lux", "lux_up": 500, "lux_down": 100,
            "w_up_from": "05:00", "w_up_to": "12:00", "w_down_from": "16:00", "w_down_to": "23:00",
            "b_latest_up_enabled": True, "b_latest_up": "07:00",
        }
        h = await _setup(hass, clock, house=ON, sun=-10.0, position=0, area=area)
        at(5, 5)
        await h.set(LOCK, "locked")
        for m in range(3):
            when = at(5, 7, m)
            for call in list(h.data["_minute_callbacks"].values()):
                if call:
                    call(when)
            await hass.async_block_till_done()
        assert sent and sent[-1] == ("pos", 100)


class TestNeverReached:
    async def test_ninety_degrees_means_by_the_clock(self, hass):
        for day in ("2026-12-21", "2026-06-21"):
            up, down = _triggers(
                hass, day, sun_by_elevation=True, sun_up_elevation=90, sun_down_elevation=-6,
                sun_latest_up="09:45",
            )
            assert up == _day_at(day, "09:45")
            assert down is not None and down.hour >= 16

    async def test_the_evening_the_other_way_round(self, hass):
        _, down = _triggers(
            hass, sun_by_elevation=True, sun_down_elevation=-90, sun_latest_down="21:15",
        )
        assert down == _day_at("2026-12-21", "21:15")

    async def test_without_a_time_sunrise_applies(self, hass):
        up, down = _triggers(hass, sun_by_elevation=True, sun_up_elevation=90, sun_down_elevation=-90)
        assert (up, down) == (_day_at("2026-12-21", "08:20"), _day_at("2026-12-21", "16:10"))

    async def test_nothing_to_wait_for_is_not_the_latest(self, hass):
        """-90 morgens, +90 abends: immer schon vorbei, also Auf-/Untergang."""
        up, down = _triggers(
            hass, sun_by_elevation=True, sun_up_elevation=-90, sun_down_elevation=90,
            sun_latest_up="10:00", sun_latest_down="22:00",
        )
        assert (up, down) == (_day_at("2026-12-21", "08:20"), _day_at("2026-12-21", "16:10"))

    async def test_a_reached_height_is_untouched(self, hass):
        up, _ = _triggers(hass, sun_by_elevation=True, sun_up_elevation=5, sun_latest_up="12:00")
        assert up < _day_at("2026-12-21", "10:00")
