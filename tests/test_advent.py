"""Adventszeit (eurofinder, simon42 #286, nach ASC_Adv aus FHEM).

Abends nur auf die Adventsstellung (oder gar nicht), spaeter ganz zu. Der
Bereich sagt wann, der Rollladen ob und wie weit.
"""

from __future__ import annotations

import time
from datetime import date, datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)

from custom_components.shutter_pilot import cover_tracker
from custom_components.shutter_pilot.advent import (
    advent_role,
    advent_season,
    advent_status,
    evening_date,
    first_advent,
)
from custom_components.shutter_pilot.const import (
    ADVENT_EVENING_STAY,
    AREA_MODE_TIME,
    CONF_ADVENT,
    CONF_AREA_ADVENT,
    CONF_AREA_ADVENT_ENTITY,
    CONF_AREA_ADVENT_EVENING,
    CONF_AREA_ADVENT_FROM,
    CONF_AREA_ADVENT_INVERT,
    CONF_AREA_ADVENT_TIME,
    CONF_AREA_ADVENT_TIME_WE,
    CONF_AREA_ADVENT_TO,
    CONF_AREA_DOWN_ID,
    CONF_AREA_DRIVE_DELAY,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    CONF_AREA_NAME,
    CONF_AREA_TIME_DOWN,
    CONF_AREA_TIME_UP,
    CONF_AREA_UP_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_KEEP_POSITION_ADVENT,
    CONF_NAME,
    CONF_POSITION_ADVENT,
    CONF_POSITION_CLOSED,
    CONF_POSITION_CLOSED_ALT,
    CONF_POSITION_CLOSED_FROST,
    CONF_POSITION_OPEN,
    CONF_PRIVACY_ENTITY,
    CONF_SHUTTERS,
    CONF_TILT_ADVENT,
    CONF_TILT_CLOSED,
    CONF_TILT_ENABLED,
    CONF_WINDOW_ENTITY_ID,
    DOMAIN,
    ROLE_ADVENT,
    ROLE_ADVENT_STAY,
)
from custom_components.shutter_pilot.helpers import get_tilt_for_role, role_position

COVER = "cover.wohnen"
PLAIN = "cover.bad"
TRIGGER = "input_boolean.advent_zu"
WINDOW = "binary_sensor.fenster_wohnen"
COLD = "sensor.aussen"

AREA = {
    CONF_AREA_ID: "wohnen",
    CONF_AREA_NAME: "Wohnen",
    CONF_AREA_MODE: AREA_MODE_TIME,
    CONF_AREA_TIME_UP: "07:00",
    CONF_AREA_TIME_DOWN: "17:00",
    CONF_AREA_DRIVE_DELAY: 0,
    CONF_AREA_ADVENT: True,
    CONF_AREA_ADVENT_TIME: "22:00",
}


def _shutter(cover=COVER, **extra) -> dict:
    return {
        CONF_COVER_ENTITY_ID: cover,
        CONF_NAME: cover,
        CONF_AREA_UP_ID: "wohnen",
        CONF_AREA_DOWN_ID: "wohnen",
        CONF_POSITION_OPEN: 100,
        CONF_POSITION_CLOSED: 0,
        CONF_ADVENT: True,
        CONF_POSITION_ADVENT: 40,
        **extra,
    }


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    # The tests drive the clock themselves. HA's real minute ticker would fire
    # with the real time whenever a real minute turns during a test - about
    # one run in twenty, an unexpected morning drive in the middle of a night.
    monkeypatch.setattr(
        "custom_components.shutter_pilot.async_track_time_change", lambda *a, **k: (lambda: None)
    )


@pytest.fixture
def drives(hass):
    """(cover, position, tilt) per command; the cover follows."""
    sent: list[tuple] = []
    async_mock_service(hass, "cover", "set_cover_tilt_position")

    async def _handler(call):
        cover = call.data["entity_id"]
        sent.append((cover, call.data["position"]))
        hass.states.async_set(cover, "open", {"current_position": call.data["position"], "supported_features": 15})

    hass.services.async_register("cover", "set_cover_position", _handler)
    return sent


async def _setup(hass, *, area=None, shutters=None):
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 10, "azimuth": 200})
    shutters = shutters or [_shutter()]
    for s in shutters:
        hass.states.async_set(s[CONF_COVER_ENTITY_ID], "open", {"current_position": 100, "supported_features": 15})
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Shutter Pilot",
        options={CONF_AREAS: [area or dict(AREA)], CONF_SHUTTERS: shutters},
    )
    entry.add_to_hass(hass)
    # Set up at noon of the test day, not on the real one: the scheduler marks
    # the morning as done relative to the setup time.
    noon = datetime(THURSDAY.year, THURSDAY.month, THURSDAY.day, 12, tzinfo=dt_util.DEFAULT_TIME_ZONE)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None), patch.object(
        dt_util, "now", return_value=noon
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry, hass.data[DOMAIN][entry.entry_id]


def _at(monkeypatch, day: date, hour: int, minute: int = 0) -> datetime:
    moment = datetime(day.year, day.month, day.day, hour, minute, tzinfo=dt_util.DEFAULT_TIME_ZONE)
    monkeypatch.setattr(dt_util, "now", lambda *a, **k: moment)
    return moment


THURSDAY = date(2026, 12, 3)  # in Advent, a weekday


async def _morning(hass, data, monkeypatch, day) -> None:
    """The up drive of another day, so it does not catch up at 17:00."""
    moment = _at(monkeypatch, day, 7, 0)
    data["_minute_callbacks"]["scheduler"](moment)
    await hass.async_block_till_done()


async def _evening(hass, data, monkeypatch, day=THURSDAY) -> None:
    moment = _at(monkeypatch, day, 17, 0)
    data["_minute_callbacks"]["scheduler"](moment)
    await hass.async_block_till_done()


async def _tick(hass, data, monkeypatch, hour, minute=0, day=THURSDAY) -> None:
    moment = _at(monkeypatch, day, hour, minute)
    data["_minute_callbacks"]["advent"](moment)
    await hass.async_block_till_done()


class TestEveningAndLateClose:
    async def test_the_evening_stops_at_the_advent_position(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)

        await _evening(hass, data, monkeypatch)

        assert drives == [(COVER, 40)]

    async def test_fully_closed_at_the_late_time(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        drives.clear()

        await _tick(hass, data, monkeypatch, 21, 59)
        assert drives == []
        await _tick(hass, data, monkeypatch, 22, 0)
        await _tick(hass, data, monkeypatch, 22, 1)

        assert drives == [(COVER, 0)]

    async def test_after_midnight_it_still_closes(self, hass, drives, monkeypatch):
        """Late time 00:30 counts after an evening at 17:00."""
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_TIME: "00:30"})
        await _evening(hass, data, monkeypatch)
        drives.clear()

        await _tick(hass, data, monkeypatch, 23, 59)
        assert drives == []
        await _tick(hass, data, monkeypatch, 0, 30, day=date(2026, 12, 4))

        assert drives == [(COVER, 0)]

    async def test_outside_the_season_it_closes_as_always(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _morning(hass, data, monkeypatch, date(2026, 11, 20))
        drives.clear()

        await _evening(hass, data, monkeypatch, day=date(2026, 11, 20))

        assert drives == [(COVER, 0)]

    async def test_only_shutters_that_take_part(self, hass, drives, monkeypatch):
        _, data = await _setup(hass, shutters=[_shutter(), _shutter(PLAIN, **{CONF_ADVENT: False})])

        await _evening(hass, data, monkeypatch)

        assert sorted(drives) == [(PLAIN, 0), (COVER, 40)]

    async def test_area_switched_off_means_no_advent(self, hass, drives, monkeypatch):
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT: False})

        await _evening(hass, data, monkeypatch)

        assert drives == [(COVER, 0)]
        assert "advent" not in data["_minute_callbacks"]

    async def test_once_a_night_and_again_the_next_evening(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 22)
        await _tick(hass, data, monkeypatch, 23)
        assert drives == [(COVER, 40), (COVER, 0)]

        # Morgens geoeffnet, am naechsten Abend wieder dasselbe.
        data["covers_driven_down"].discard(COVER)
        await _tick(hass, data, monkeypatch, 8, day=date(2026, 12, 4))
        await _morning(hass, data, monkeypatch, date(2026, 12, 4))
        del drives[2:]
        await _evening(hass, data, monkeypatch, day=date(2026, 12, 4))
        await _tick(hass, data, monkeypatch, 22, day=date(2026, 12, 4))

        assert drives[2:] == [(COVER, 40), (COVER, 0)]


class TestEveningStay:
    async def test_nothing_in_the_evening_fully_closed_later(self, hass, drives, monkeypatch):
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_EVENING: ADVENT_EVENING_STAY})

        await _evening(hass, data, monkeypatch)
        assert drives == []
        assert COVER in data["covers_driven_down"]

        await _tick(hass, data, monkeypatch, 22)
        await _tick(hass, data, monkeypatch, 22, 1)
        await _tick(hass, data, monkeypatch, 23)
        assert drives == [(COVER, 0)]


class TestTrigger:
    async def test_the_trigger_closes_before_the_time(self, hass, drives, monkeypatch):
        hass.states.async_set(TRIGGER, "off")
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_ENTITY: TRIGGER})
        await _evening(hass, data, monkeypatch)
        drives.clear()

        await _tick(hass, data, monkeypatch, 19)
        assert drives == []
        hass.states.async_set(TRIGGER, "on")
        await _tick(hass, data, monkeypatch, 20)

        assert drives == [(COVER, 0)]

    async def test_inverted_lights_off_closes(self, hass, drives, monkeypatch):
        hass.states.async_set(TRIGGER, "on")
        area = {**AREA, CONF_AREA_ADVENT_ENTITY: TRIGGER, CONF_AREA_ADVENT_INVERT: True}
        del area[CONF_AREA_ADVENT_TIME]
        _, data = await _setup(hass, area=area)
        await _evening(hass, data, monkeypatch)
        drives.clear()

        await _tick(hass, data, monkeypatch, 23)
        assert drives == []
        hass.states.async_set(TRIGGER, "off")
        await _tick(hass, data, monkeypatch, 23, 30)

        assert drives == [(COVER, 0)]

    async def test_a_dead_trigger_closes_nothing_early(self, hass, drives, monkeypatch):
        hass.states.async_set(TRIGGER, "unavailable")
        area = {**AREA, CONF_AREA_ADVENT_ENTITY: TRIGGER, CONF_AREA_ADVENT_INVERT: True}
        _, data = await _setup(hass, area=area)
        await _evening(hass, data, monkeypatch)
        drives.clear()

        await _tick(hass, data, monkeypatch, 20)
        assert drives == []
        await _tick(hass, data, monkeypatch, 22)
        assert drives == [(COVER, 0)]

    async def test_trigger_already_on_at_dusk_closes_fully_at_once(self, hass, drives, monkeypatch):
        hass.states.async_set(TRIGGER, "on")
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_ENTITY: TRIGGER})

        await _evening(hass, data, monkeypatch)

        assert drives == [(COVER, 0)]


class TestDecisionsInBetween:
    async def test_a_hand_move_after_the_evening_wins(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 18)
        data.setdefault("_hand_moved_at", {})[COVER] = time.monotonic() + 1
        drives.clear()

        await _tick(hass, data, monkeypatch, 22)

        assert drives == []

    async def test_moved_elsewhere_it_stays(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        hass.states.async_set(COVER, "open", {"current_position": 70, "supported_features": 15})
        drives.clear()

        await _tick(hass, data, monkeypatch, 22)

        assert drives == []

    async def test_an_open_window_waits(self, hass, drives, monkeypatch):
        hass.states.async_set(WINDOW, "off")
        _, data = await _setup(hass, shutters=[_shutter(**{CONF_WINDOW_ENTITY_ID: WINDOW, "window_react": False})])
        await _evening(hass, data, monkeypatch)
        hass.states.async_set(WINDOW, "on")
        await hass.async_block_till_done()
        drives.clear()

        await _tick(hass, data, monkeypatch, 22)
        assert (COVER, 0) not in drives
        hass.states.async_set(WINDOW, "off")
        await hass.async_block_till_done()
        await _tick(hass, data, monkeypatch, 22, 5)

        assert drives[-1] == (COVER, 0)

    async def test_privacy_holds_it(self, hass, drives, monkeypatch):
        hass.states.async_set("binary_sensor.licht", "off")
        _, data = await _setup(hass, shutters=[_shutter(**{CONF_PRIVACY_ENTITY: "binary_sensor.licht", "position_privacy": 40})])
        await _evening(hass, data, monkeypatch)
        hass.states.async_set("binary_sensor.licht", "on")
        await hass.async_block_till_done()
        drives.clear()

        await _tick(hass, data, monkeypatch, 22)

        assert (COVER, 0) not in drives

    async def test_automation_off_holds_it(self, hass, drives, monkeypatch):
        _, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        data["shutter_automation"][COVER] = False
        drives.clear()

        await _tick(hass, data, monkeypatch, 22)

        assert drives == []


class TestOtherClosingPositions:
    async def test_frost_wins_in_the_evening(self, hass, drives, monkeypatch):
        hass.states.async_set(COLD, "-5")
        area = {**AREA, "sun_cond_frost_entity": COLD, "sun_cond_frost_on_above": 2, "sun_cond_frost_off_below": 4}
        _, data = await _setup(hass, area=area, shutters=[_shutter(**{CONF_POSITION_CLOSED_FROST: 10})])

        await _evening(hass, data, monkeypatch)

        assert drives == [(COVER, 10)]

    async def test_the_late_close_takes_the_partial_position(self, hass, drives, monkeypatch):
        hass.states.async_set("binary_sensor.lau", "on")
        area = {**AREA, "sun_cond_close_entity": "binary_sensor.lau"}
        _, data = await _setup(hass, area=area, shutters=[_shutter(**{CONF_POSITION_CLOSED_ALT: 25})])
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 22)

        assert drives == [(COVER, 40), (COVER, 25)]


class TestRoles:
    def test_slats_and_unchanged_height(self):
        shutter = _shutter(**{CONF_TILT_ENABLED: True, CONF_TILT_ADVENT: 70, CONF_TILT_CLOSED: 0})
        assert role_position(shutter, ROLE_ADVENT) == 40
        assert get_tilt_for_role(shutter, ROLE_ADVENT) == 70
        assert role_position({**shutter, CONF_KEEP_POSITION_ADVENT: True}, ROLE_ADVENT) is None
        assert role_position(shutter, ROLE_ADVENT_STAY) is None
        assert get_tilt_for_role(shutter, ROLE_ADVENT_STAY) is None

    def test_fallback_position(self):
        shutter = _shutter()
        del shutter[CONF_POSITION_ADVENT]
        assert role_position(shutter, ROLE_ADVENT) == 50

    async def test_role_by_time(self, hass):
        evening = datetime(2026, 12, 3, 17, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        late = datetime(2026, 12, 3, 22, 30, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        assert advent_role(hass, AREA, _shutter(), evening) == ROLE_ADVENT
        assert advent_role(hass, AREA, _shutter(), late) is None
        assert advent_role(hass, AREA, _shutter(**{CONF_ADVENT: False}), evening) is None
        assert advent_role(hass, None, _shutter(), evening) is None
        stay = {**AREA, CONF_AREA_ADVENT_EVENING: ADVENT_EVENING_STAY}
        assert advent_role(hass, stay, _shutter(), evening) == ROLE_ADVENT_STAY

    async def test_weekend_has_its_own_time(self, hass):
        area = {**AREA, CONF_AREA_ADVENT_TIME_WE: "23:30"}
        saturday = datetime(2026, 12, 5, 22, 30, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        assert advent_role(hass, area, _shutter(), saturday) == ROLE_ADVENT
        assert advent_role(hass, AREA, _shutter(), saturday) is None  # leer = Woche


class TestSeason:
    def test_first_sunday_of_advent(self):
        assert [first_advent(y) for y in (2022, 2023, 2025, 2026)] == [
            date(2022, 11, 27),  # Weihnachten an einem Sonntag
            date(2023, 12, 3),
            date(2025, 11, 30),
            date(2026, 11, 29),
        ]
        assert all(first_advent(y).weekday() == 6 for y in range(2000, 2040))

    def test_default_from_first_advent_to_epiphany(self):
        assert not advent_season(AREA, date(2026, 11, 28))
        assert advent_season(AREA, date(2026, 11, 29))
        assert advent_season(AREA, date(2026, 12, 31))
        assert advent_season(AREA, date(2027, 1, 6))
        assert not advent_season(AREA, date(2027, 1, 7))
        assert not advent_season({**AREA, CONF_AREA_ADVENT: False}, date(2026, 12, 3))

    def test_own_dates(self):
        area = {**AREA, CONF_AREA_ADVENT_FROM: "12-01", CONF_AREA_ADVENT_TO: "12-31"}
        assert not advent_season(area, date(2026, 11, 30))
        assert advent_season(area, date(2026, 12, 1))
        assert not advent_season(area, date(2027, 1, 1))
        picker = {**AREA, CONF_AREA_ADVENT_FROM: "2026-11-15", CONF_AREA_ADVENT_TO: "2027-01-10"}
        assert advent_season(picker, date(2026, 11, 15))
        assert advent_season(picker, date(2027, 1, 10))
        broken = {**AREA, CONF_AREA_ADVENT_FROM: "kaputt", CONF_AREA_ADVENT_TO: "13-40"}
        assert advent_season(broken, date(2026, 11, 29))  # Rueckfall: 1. Advent bis 6.1.
        assert not advent_season(broken, date(2027, 1, 7))

    def test_the_night_of_epiphany_ends_after_midnight(self):
        assert evening_date(datetime(2027, 1, 7, 0, 30)) == date(2027, 1, 6)
        assert evening_date(datetime(2027, 1, 7, 17, 0)) == date(2027, 1, 7)


class TestDashboard:
    async def test_status_names_the_areas_in_advent(self, hass):
        now = datetime(2026, 12, 3, 18, tzinfo=dt_util.DEFAULT_TIME_ZONE)
        other = {**AREA, CONF_AREA_ID: "bad", CONF_AREA_ADVENT: False}
        status = advent_status(hass, [AREA, other], now)
        assert status == {"wohnen": {"late": "22:00", "trigger": "", "closed_fully": False}}
        assert advent_status(hass, [AREA], datetime(2026, 11, 20, 18, tzinfo=dt_util.DEFAULT_TIME_ZONE)) == {}

    async def test_get_status_carries_it(self, hass, drives, hass_ws_client, monkeypatch):
        await _setup(hass)
        _at(monkeypatch, THURSDAY, 18)
        client = await hass_ws_client(hass)
        await client.send_json({"id": 1, "type": "shutter_pilot/get_status"})
        reply = await client.receive_json()
        assert reply["result"]["advent"]["wohnen"]["late"] == "22:00"
        assert "advent" not in reply["result"]["areas"][0] or reply["result"]["areas"][0]["advent"] is True


@pytest.fixture
def moves(hass):
    """Height and slat commands in order; the cover follows the height."""
    sent: list[tuple] = []

    async def _pos(call):
        cover = call.data["entity_id"]
        sent.append(("pos", call.data["position"]))
        hass.states.async_set(cover, "open", {"current_position": call.data["position"], "supported_features": 255})

    async def _tilt(call):
        sent.append(("tilt", call.data["tilt_position"]))

    hass.services.async_register("cover", "set_cover_position", _pos)
    hass.services.async_register("cover", "set_cover_tilt_position", _tilt)
    return sent


async def _night(hass, data, monkeypatch, hour, minute=0) -> None:
    """One minute of the shared ticker, both modules."""
    moment = _at(monkeypatch, THURSDAY, hour, minute)
    for name in ("advent", "close_stage2"):
        if name in data["_minute_callbacks"]:
            data["_minute_callbacks"][name](moment)
    await hass.async_block_till_done()


STAGE2 = {
    "close_stage2": True,
    "close_stage2_time": "20:00",
    "position_closed_stage2": 0,
    "tilt_closed_stage2": 60,
}


class TestWithSecondClosingStage:
    """Adventszeit und zweite Schliessstufe am selben Rollladen.

    Die zweite Stufe vollendet die normale Abendfahrt. Solange der Advent den
    Abend haelt, gibt es nichts zu vollenden - sie kommt erst nach dem spaeten
    Schliessen.
    """

    async def test_stage_two_follows_the_late_close(self, hass, moves, monkeypatch):
        _, data = await _setup(hass, shutters=[_shutter(**STAGE2)])
        await _evening(hass, data, monkeypatch)
        assert moves == [("pos", 40)]

        await _night(hass, data, monkeypatch, 20, 0)
        await _night(hass, data, monkeypatch, 21, 0)
        assert moves == [("pos", 40)]

        await _night(hass, data, monkeypatch, 22, 0)
        await _night(hass, data, monkeypatch, 22, 1)
        assert moves == [("pos", 40), ("pos", 0), ("pos", 0)]

    async def test_same_height_other_slats_waits(self, hass, moves, monkeypatch):
        """Raffstore: Advent = unten mit offenen Lamellen. Gleiche Hoehe wie zu."""
        shutter = _shutter(**STAGE2, **{CONF_TILT_ENABLED: True, CONF_POSITION_ADVENT: 0,
                                         CONF_TILT_ADVENT: 80, CONF_TILT_CLOSED: 0})
        _, data = await _setup(hass, shutters=[shutter])
        await _evening(hass, data, monkeypatch)
        assert moves == [("pos", 0), ("tilt", 80)]

        await _night(hass, data, monkeypatch, 20, 0)
        await _night(hass, data, monkeypatch, 21, 0)
        assert moves == [("pos", 0), ("tilt", 80)]

        await _night(hass, data, monkeypatch, 22, 0)
        await _night(hass, data, monkeypatch, 22, 1)
        assert moves[2:] == [("pos", 0), ("tilt", 0), ("pos", 0), ("tilt", 60)]

    async def test_stay_without_position_report_waits(self, hass, moves, monkeypatch):
        """Abends stehen lassen, Antrieb ohne Positionsmeldung."""
        area = {**AREA, CONF_AREA_ADVENT_EVENING: ADVENT_EVENING_STAY}
        _, data = await _setup(hass, area=area, shutters=[_shutter(**STAGE2)])
        hass.states.async_set(COVER, "open", {"supported_features": 3})
        await _evening(hass, data, monkeypatch)
        hass.states.async_set(COVER, "open", {"supported_features": 3})

        await _night(hass, data, monkeypatch, 20, 0)
        await _night(hass, data, monkeypatch, 21, 0)
        assert moves == []

    async def test_closed_height_unchanged_waits(self, hass, moves, monkeypatch):
        shutter = _shutter(**STAGE2, **{"keep_position_closed": True, CONF_TILT_ENABLED: True})
        _, data = await _setup(hass, shutters=[shutter])
        await _evening(hass, data, monkeypatch)
        moves.clear()

        await _night(hass, data, monkeypatch, 20, 0)

        assert moves == []

    async def test_outside_advent_stage_two_as_before(self, hass, moves, monkeypatch):
        _, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT: False}, shutters=[_shutter(**STAGE2)])
        await _evening(hass, data, monkeypatch)
        await _night(hass, data, monkeypatch, 20, 0)

        assert moves == [("pos", 0), ("pos", 0)]


async def _restart(hass, entry, monkeypatch, hour, minute=0, day=THURSDAY):
    """Unload and set up again at the given time: memory gone, disk stays."""
    _at(monkeypatch, day, hour, minute)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
    return hass.data[DOMAIN][entry.entry_id]


class TestRestart:
    """MartyBr (simon42 #291): nach einem Neustart blieb der Rollladen auf 50 %."""

    async def test_restart_in_the_evening_still_closes_late(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 17, 1)
        assert drives == [(COVER, 40)]

        data = await _restart(hass, entry, monkeypatch, 20, 0)
        await _tick(hass, data, monkeypatch, 21, 0)
        assert drives == [(COVER, 40)]
        await _tick(hass, data, monkeypatch, 22, 0)

        assert drives == [(COVER, 40), (COVER, 0)]

    async def test_late_time_passed_during_the_restart(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 17, 1)

        data = await _restart(hass, entry, monkeypatch, 22, 10)
        await _tick(hass, data, monkeypatch, 22, 11)

        assert drives == [(COVER, 40), (COVER, 0)]

    async def test_stay_mode_survives_a_restart(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_EVENING: ADVENT_EVENING_STAY})
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 17, 1)
        assert drives == []

        data = await _restart(hass, entry, monkeypatch, 20, 0)
        await _tick(hass, data, monkeypatch, 22, 0)

        assert drives == [(COVER, 0)]

    async def test_already_closed_before_the_restart_stays_closed(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 22, 0)

        data = await _restart(hass, entry, monkeypatch, 23, 0)
        await _tick(hass, data, monkeypatch, 23, 1)

        assert drives == [(COVER, 40), (COVER, 0)]

    async def test_a_hand_move_before_the_restart_still_counts(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 18)
        data.setdefault("_hand_moved_at", {})[COVER] = time.monotonic() + 1
        await _tick(hass, data, monkeypatch, 19)

        data = await _restart(hass, entry, monkeypatch, 20, 0)
        await _tick(hass, data, monkeypatch, 22, 0)

        assert drives == [(COVER, 40)]

    async def test_yesterdays_evening_does_not_close_tonight(self, hass, drives, monkeypatch):
        """Abends gefahren, dann bis zum naechsten Nachmittag aus."""
        entry, data = await _setup(hass)
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 17, 1)

        data = await _restart(hass, entry, monkeypatch, 15, 0, day=date(2026, 12, 4))
        await _tick(hass, data, monkeypatch, 15, 1, day=date(2026, 12, 4))
        await _tick(hass, data, monkeypatch, 16, 0, day=date(2026, 12, 4))
        await _tick(hass, data, monkeypatch, 22, 0, day=date(2026, 12, 4))

        assert drives == [(COVER, 40)]

    async def test_stay_mode_closed_before_the_restart_is_not_closed_again(self, hass, drives, monkeypatch):
        entry, data = await _setup(hass, area={**AREA, CONF_AREA_ADVENT_EVENING: ADVENT_EVENING_STAY})
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 22, 0)
        await _tick(hass, data, monkeypatch, 22, 1)

        data = await _restart(hass, entry, monkeypatch, 23, 0)
        await _tick(hass, data, monkeypatch, 23, 1)

        assert drives == [(COVER, 0)]
