"""2.55.0: Hinweis-Sensor (Linos, simon42 #318), Schließzeit aus dem Zeitplan
und eigener Sondertage-Sensor für den Abend (CDSystem1283, simon42 #319)."""

from __future__ import annotations

import json
import pathlib
from datetime import datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.shutter_pilot import cover_tracker, emergency
from custom_components.shutter_pilot.advent import late_time
from custom_components.shutter_pilot.brightness import _area_window, _latest_deadline
from custom_components.shutter_pilot.close_hold import latest_reached, latest_time
from custom_components.shutter_pilot.const import (
    BURGLAR_DATA_KEY,
    DOMAIN,
    EVENT_COVER_FAILED,
)
from custom_components.shutter_pilot.helpers import (
    set_cover_sun_protected,
    weekend_blocks_up,
)
from custom_components.shutter_pilot.schedule_times import (
    get_next_action,
    get_sun_mode_trigger_details,
    get_time_mode_triggers,
    is_weekend_schedule,
)

TODAY, TOMORROW = "binary_sensor.arbeitstag_heute", "binary_sensor.arbeitstag_morgen"
STATUS, NOTICE = "sensor.shutter_pilot_status", "sensor.shutter_pilot_notice"


@pytest.fixture(autouse=True)
async def _berlin(hass, monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    monkeypatch.setattr(emergency, "EMERGENCY_RETRY_DELAY", 0)
    await hass.config.async_set_time_zone("Europe/Berlin")


def _at(clock: str, day: str = "2026-03-13") -> datetime:  # ein Freitag
    return datetime.fromisoformat(f"{day}T{clock}").replace(
        tzinfo=dt_util.get_default_time_zone()
    )


def _sensors(hass, today: str, tomorrow: str) -> dict:
    hass.states.async_set(TODAY, today)
    hass.states.async_set(TOMORROW, tomorrow)
    return {"id": "a", "workday_sensor": TODAY, "workday_sensor_down": TOMORROW}


class TestEveningSensor:
    async def test_friday_up_like_a_workday_down_like_a_weekend(self, hass):
        area = {
            **_sensors(hass, "on", "off"),
            "time_up": "06:30", "time_we_up": "09:00",
            "time_down": "20:00", "time_we_down": "23:00",
        }
        up, down = get_time_mode_triggers(hass, area, _at("12:00"))
        assert (up.hour, down.hour) == (6, 23)

    async def test_sunday_is_the_other_way_round(self, hass):
        area = {
            **_sensors(hass, "off", "on"),
            "time_up": "06:30", "time_we_up": "09:00",
            "time_down": "20:00", "time_we_down": "23:00",
        }
        up, down = get_time_mode_triggers(hass, area, _at("12:00", "2026-03-15"))
        assert (up.hour, down.hour) == (9, 20)

    async def test_without_it_nothing_changes(self, hass):
        area = {**_sensors(hass, "off", "on"), "workday_sensor_down": ""}
        assert is_weekend_schedule(hass, area, _at("12:00"), "down") is True

    @pytest.mark.parametrize("dead", ["unavailable", "unknown"])
    async def test_a_silent_one_follows_the_morning(self, hass, dead):
        area = _sensors(hass, "off", dead)
        assert is_weekend_schedule(hass, area, _at("12:00"), "down") is True

    async def test_both_silent_means_the_calendar(self, hass):
        area = _sensors(hass, "unavailable", "unavailable")
        assert is_weekend_schedule(hass, area, _at("12:00"), "down") is False
        assert is_weekend_schedule(hass, area, _at("12:00", "2026-03-14"), "down") is True

    async def test_it_never_decides_the_morning(self, hass):
        area = {**_sensors(hass, "on", "off"), "workday_sensor": "", "we_no_up": True}
        assert is_weekend_schedule(hass, area, _at("12:00")) is False
        assert weekend_blocks_up(hass, area, _at("12:00")) is False

    async def test_sun_mode_bounds(self, hass):
        hass.states.async_set("sun.sun", "above_horizon", {
            "next_rising": _at("06:40", "2026-03-14").isoformat(),
            "next_setting": _at("18:20").isoformat(), "elevation": 30, "azimuth": 180,
        })
        area = {
            **_sensors(hass, "on", "off"), "mode": "sun",
            "sun_earliest_up": "07:00", "sun_we_earliest_up": "09:00",
            "sun_earliest_down": "19:00", "sun_we_earliest_down": "21:00",
        }
        details = get_sun_mode_trigger_details(hass, area, _at("12:00"))
        assert (details["up_bound_time"], details["down_bound_time"]) == ("07:00", "21:00")
        area.update(sun_earliest_down="", sun_we_earliest_down="",
                    sun_latest_down="18:00", sun_we_latest_down="17:00")
        assert get_sun_mode_trigger_details(hass, area, _at("12:00"))["down_bound_time"] == "17:00"

    async def test_brightness_mode(self, hass):
        area = {
            **_sensors(hass, "on", "off"), "mode": "brightness",
            "w_up_from": "06:00", "we_up_from": "09:00", "w_up_to": "12:00", "we_up_to": "12:00",
            "w_down_from": "16:00", "we_down_from": "20:00", "w_down_to": "23:00", "we_down_to": "23:00",
            "b_latest_down_enabled": True, "b_latest_down": "21:00", "b_we_latest_down": "22:30",
            "b_latest_up_enabled": True, "b_latest_up": "08:00", "b_we_latest_up": "10:00",
        }
        assert _area_window(area, _at("07:00"), "up", hass) is True
        assert _area_window(area, _at("17:00"), "down", hass) is False
        assert _latest_deadline(hass, area, _at("12:00"), "down").hour == 22
        assert _latest_deadline(hass, area, _at("12:00"), "up").hour == 8
        when, direction = get_next_action(hass, area, _at("12:00"))
        assert (dt_util.as_local(when).hour, direction) == (20, "down")

    async def test_advent_is_an_evening_thing(self, hass):
        area = {**_sensors(hass, "on", "off"), "advent_close_time": "22:00", "advent_close_time_we": "23:30"}
        assert late_time(hass, area, _at("12:00")) == (23, 30)


class TestLatestFromSchedule:
    PLAN = {"no_down_latest_plan": True, "no_down_latest": "23:45"}
    SUN = {**PLAN, "mode": "sun", "sun_latest_down": "21:00", "sun_we_latest_down": "22:30"}
    LUX = {**PLAN, "mode": "brightness", "b_latest_down_enabled": True,
           "b_latest_down": "20:15", "b_we_latest_down": "22:00"}

    @pytest.mark.parametrize(("area", "day", "expected"), [
        (SUN, "2026-03-13", "21:00"),
        (SUN, "2026-03-14", "22:30"),
        (LUX, "2026-03-13", "20:15"),
        (LUX, "2026-03-14", "22:00"),
        ({**LUX, "b_latest_down_enabled": False}, "2026-03-13", "23:45"),
        ({**SUN, "sun_latest_down": ""}, "2026-03-13", "23:45"),
        ({**SUN, "mode": "time"}, "2026-03-13", "23:45"),
        ({**SUN, "no_down_latest_plan": False}, "2026-03-13", "23:45"),
    ])
    async def test_which_time_counts(self, hass, area, day, expected):
        assert latest_time(hass, area, _at("18:00", day)).strftime("%H:%M") == expected

    async def test_no_time_anywhere_means_no_limit(self, hass):
        area = {"mode": "sun", "no_down_latest_plan": True}
        assert latest_time(hass, area, _at("23:00")) is None
        assert latest_reached(area, _at("23:00"), hass) is False

    async def test_the_evening_sensor_counts_here_too(self, hass):
        area = {**self.SUN, **_sensors(hass, "on", "off")}
        assert latest_reached(area, _at("21:30"), hass) is False
        assert latest_reached(area, _at("22:30"), hass) is True

    @pytest.mark.parametrize(("tomorrow", "before", "at"), [
        (None, "20:59", "21:00"), ("off", "22:29", "22:30")])
    async def test_the_held_drive_comes_at_that_time(
        self, hass, freezer, monkeypatch, tomorrow, before, at
    ):
        """Der ganze Freitagabend: Sonnenuntergang 18:20, jemand im Raum."""
        monkeypatch.setattr(
            "custom_components.shutter_pilot.async_track_time_change", lambda *a, **k: (lambda: None)
        )
        sent: list[float] = []

        async def _drive(call):
            sent.append(call.data["position"])

        hass.services.async_register("cover", "set_cover_position", _drive)
        freezer.move_to(_at("18:00"))
        hass.states.async_set("binary_sensor.da", "on")
        hass.states.async_set("sun.sun", "above_horizon", {
            "next_rising": _at("06:40", "2026-03-14").isoformat(),
            "next_setting": _at("18:20").isoformat(), "elevation": 3, "azimuth": 260,
        })
        evening = {}
        if tomorrow:
            hass.states.async_set(TOMORROW, tomorrow)
            evening = {"workday_sensor_down": TOMORROW}
        entry = await _setup(hass, {**evening, "sun_cond_no_down_entity": "binary_sensor.da", **self.SUN,
                                    "no_down_latest": ""}, {"cover.a": 100})
        for clock in ("18:19", "18:20", "18:21", before):
            freezer.move_to(_at(clock))
            await _tick(hass, entry)
        assert sent == []
        freezer.move_to(_at(at))
        await _tick(hass, entry)
        assert sent == [0]


async def _tick(hass, entry) -> None:
    callbacks = hass.data[DOMAIN][entry.entry_id]["_minute_callbacks"]
    for name in ("scheduler", "close_hold"):
        if callbacks.get(name):
            callbacks[name](dt_util.now())
    await hass.async_block_till_done()


def _cover(hass, cover: str, position: int, state: str | None = None) -> None:
    hass.states.async_set(
        cover, state or ("open" if position else "closed"),
        {"current_position": position, "supported_features": 15},
    )


async def _setup(hass, area: dict, covers: dict[str, int], extra: list | None = None):
    for cover, position in covers.items():
        _cover(hass, cover, position)
    names = {"cover.a": "Küche", "cover.b": "Bad", "cover.c": "Flur"}
    entry = MockConfigEntry(domain=DOMAIN, title="Shutter Pilot", options={
        "areas": [
            {"id": "west", "name": "West", "mode": "none", "drive_delay": 0, **area},
            {"id": "ost", "name": "Ost", "mode": "none", "drive_delay": 0},
        ],
        "shutters": [
            {"cover_entity_id": c, "name": names[c],
             "area_up_id": "ost" if c == "cover.b" else "west",
             "area_down_id": "ost" if c == "cover.b" else "west"}
            for c in covers
        ] + (extra or []),
    })
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


def _notice(hass) -> tuple[str, str]:
    state = hass.states.get(NOTICE)
    return state.state, state.attributes["detail"]


ALL_OPEN = {"cover.a": 100, "cover.b": 100, "cover.c": 100}


class TestNotice:
    async def test_nothing_to_report(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        assert _notice(hass) == ("normal", "")
        assert hass.states.get(NOTICE).attributes["active"] == []

    async def test_one_of_them_ajar(self, hass):
        """„Geschlossen + Teilöffnung": beides gleichzeitig ablesbar."""
        await _setup(hass, {}, {"cover.a": 0, "cover.b": 30, "cover.c": 0})
        assert _notice(hass) == ("partial", "Bad")
        status = hass.states.get(STATUS)
        assert (status.state, status.attributes["mostly"]) == ("partial", "closed")

    async def test_shading_names_the_areas_once(self, hass):
        entry = await _setup(hass, {}, {"cover.a": 40, "cover.b": 40, "cover.c": 40})
        data = hass.data[DOMAIN][entry.entry_id]
        for cover in ("cover.a", "cover.b", "cover.c"):
            set_cover_sun_protected(data, cover, True)
        _cover(hass, "cover.a", 41)
        await hass.async_block_till_done()
        assert _notice(hass) == ("shading", "West, Ost")
        # Was beschattet, ist keine Teilöffnung.
        assert hass.states.get(NOTICE).attributes["active"] == ["shading"]

    async def test_an_awning_without_an_area_names_itself(self, hass):
        _cover(hass, "cover.m", 100)
        entry = await _setup(hass, {}, ALL_OPEN, [
            {"cover_entity_id": "cover.m", "name": "Markise", "device_kind": "awning"}])
        set_cover_sun_protected(hass.data[DOMAIN][entry.entry_id], "cover.m", True)
        _cover(hass, "cover.m", 99)
        await hass.async_block_till_done()
        assert _notice(hass) == ("shading", "Markise")

    async def test_moving_at_once_and_only_while_it_moves(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        _cover(hass, "cover.a", 90, "closing")
        await hass.async_block_till_done()
        assert _notice(hass) == ("moving", "Küche")
        _cover(hass, "cover.a", 0)
        await hass.async_block_till_done()
        assert _notice(hass) == ("normal", "")
        assert hass.states.get(STATUS).attributes["closed"] == 1

    async def _fail(self, hass, cover="cover.a", actual=60):
        _cover(hass, cover, actual)
        hass.bus.async_fire(EVENT_COVER_FAILED, {"entity_id": cover, "actual": actual})
        await hass.async_block_till_done()

    async def test_a_fault_stays_until_the_shutter_moves(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        await self._fail(hass)
        assert _notice(hass) == ("fault", "Küche")
        hass.states.async_set("cover.a", "unavailable")
        await hass.async_block_till_done()
        assert _notice(hass)[0] == "fault"
        _cover(hass, "cover.a", 100)
        await hass.async_block_till_done()
        assert _notice(hass) == ("normal", "")

    async def test_a_fault_survives_saving_in_the_panel(self, hass):
        entry = await _setup(hass, {}, ALL_OPEN)
        await self._fail(hass)
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        assert _notice(hass) == ("fault", "Küche")

    async def test_a_removed_shutter_is_no_fault(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        await self._fail(hass, "cover.fremd")
        assert _notice(hass)[0] == "normal"

    async def test_the_order(self, hass):
        """Das Wichtigste zuerst, der Rest steht in `active`."""
        entry = await _setup(hass, {}, {"cover.a": 30, "cover.b": 0, "cover.c": 40})
        data = hass.data[DOMAIN][entry.entry_id]
        hass.data[BURGLAR_DATA_KEY] = {"active": True, "covers": {"cover.b"}}
        set_cover_sun_protected(data, "cover.c", True)
        _cover(hass, "cover.a", 31)
        await hass.async_block_till_done()
        assert _notice(hass) == ("burglar", "Bad")
        _cover(hass, "cover.a", 32, "opening")
        await hass.async_block_till_done()
        assert _notice(hass) == ("moving", "Küche")
        await self._fail(hass, "cover.a", 33)
        assert _notice(hass) == ("fault", "Küche")
        with patch("custom_components.shutter_pilot.sensor.emergency_active", return_value=True):
            _cover(hass, "cover.a", 34, "opening")
            await hass.async_block_till_done()
            assert _notice(hass) == ("emergency", "")
            assert hass.states.get(NOTICE).attributes["active"] == [
                "emergency", "fault", "moving", "burglar", "shading", "partial"]

    async def test_the_real_emergency_shows_at_once(self, hass):
        async def _drive(call):
            return None

        hass.services.async_register("cover", "set_cover_position", _drive)
        await _setup(hass, {}, ALL_OPEN)
        await hass.services.async_call(DOMAIN, "emergency_open", {}, blocking=True)
        await hass.async_block_till_done()
        assert _notice(hass)[0] == "emergency"
        await hass.services.async_call(DOMAIN, "emergency_reset", {"force": True}, blocking=True)
        await hass.async_block_till_done()
        assert _notice(hass)[0] == "normal"


class TestStatus:
    @pytest.mark.parametrize(("covers", "mostly"), [
        ({"cover.a": 100, "cover.b": 40, "cover.c": 40}, "open"),
        ({"cover.a": 0, "cover.b": 0, "cover.c": 100}, "closed"),
        ({"cover.a": 0, "cover.b": 100}, "partial"),
        ({"cover.a": 40}, "partial"),
    ])
    async def test_mostly(self, hass, covers, mostly):
        await _setup(hass, {}, covers)
        assert hass.states.get(STATUS).attributes["mostly"] == mostly

    async def test_roof_windows_as_documented(self, hass):
        _cover(hass, "cover.d1", 0)
        _cover(hass, "cover.d2", 50)
        await _setup(hass, {}, ALL_OPEN, [
            {"cover_entity_id": f"cover.d{i}", "device_kind": "window", "area_down_id": "none"}
            for i in (1, 2)])
        attrs = hass.states.get(STATUS).attributes
        assert (attrs["windows_open"], attrs["windows_closed"]) == (1, 1)


def _card(hass) -> tuple[str, str]:
    """Die zwei Woerter der Karte (Linos, simon42 #327)."""
    return (
        hass.states.get(STATUS).attributes["display"],
        hass.states.get(NOTICE).attributes["context"],
    )


class TestCard:
    async def test_a_drive_comes_first_then_the_majority(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        assert _card(hass) == ("open", "normal")
        _cover(hass, "cover.a", 60, "closing")
        await hass.async_block_till_done()
        # Unterwegs steht er halb offen, das ist keine Teiloeffnung.
        assert _card(hass) == ("moving", "normal")
        status = hass.states.get(STATUS)
        assert (status.state, status.attributes["mostly"]) == ("partial", "open")
        assert hass.states.get(NOTICE).attributes["partial"] == ["Küche"]
        _cover(hass, "cover.a", 60)
        await hass.async_block_till_done()
        assert _card(hass) == ("open", "partial")

    async def test_another_one_ajar_is_named_during_the_drive(self, hass):
        await _setup(hass, {}, {"cover.a": 0, "cover.b": 30, "cover.c": 0})
        _cover(hass, "cover.a", 10, "opening")
        await hass.async_block_till_done()
        assert _card(hass) == ("moving", "partial")

    async def test_shading_during_the_drive(self, hass):
        entry = await _setup(hass, {}, ALL_OPEN)
        set_cover_sun_protected(hass.data[DOMAIN][entry.entry_id], "cover.a", True)
        _cover(hass, "cover.a", 70, "closing")
        await hass.async_block_till_done()
        assert _card(hass) == ("moving", "shading")
        assert _notice(hass) == ("moving", "Küche"), "der Zustand bleibt, wie er war"

    async def test_an_emergency_still_leads(self, hass):
        await _setup(hass, {}, ALL_OPEN)
        with patch("custom_components.shutter_pilot.sensor.emergency_active", return_value=True):
            _cover(hass, "cover.a", 70, "opening")
            await hass.async_block_till_done()
            assert _card(hass) == ("moving", "emergency")

    async def test_no_position_at_all(self, hass):
        await _setup(hass, {}, {"cover.a": 100})
        hass.states.async_set("cover.a", "unavailable")
        await hass.async_block_till_done()
        attrs = hass.states.get(STATUS).attributes
        assert attrs["display"] == attrs["mostly"]


@pytest.mark.parametrize("path", ["strings.json", "translations/de.json", "translations/en.json"])
def test_every_state_is_translated(path):
    from custom_components.shutter_pilot.sensor import (
        ShutterPilotNoticeSensor,
        ShutterPilotStatusSensor,
    )

    root = pathlib.Path("custom_components/shutter_pilot")
    sensors = json.loads((root / path).read_text())["entity"]["sensor"]
    entry = MockConfigEntry(domain=DOMAIN)
    status = ShutterPilotStatusSensor(entry).options
    assert set(sensors["status"]["state"]) == set(status)
    assert set(sensors["status"]["state_attributes"]["mostly"]["state"]) == set(status)
    assert set(sensors["status"]["state_attributes"]["display"]["state"]) == {"moving", *status}
    notice = set(ShutterPilotNoticeSensor(entry).options)
    assert set(sensors["notice"]["state"]) == notice
    assert set(sensors["notice"]["state_attributes"]["context"]["state"]) == notice - {"moving"}
