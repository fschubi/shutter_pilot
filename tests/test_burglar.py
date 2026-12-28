"""Einbruchschutz (Olli/octek0815, simon42 #313): Haustür abgeschlossen und
dunkel, dann schließen die angehakten Rollläden vor dem Zeitplan."""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.shutter_pilot import burglar, cover_tracker
from custom_components.shutter_pilot.const import BURGLAR_DATA_KEY, DOMAIN

COVER = "cover.garten"
LOCK = "lock.haustuer"
DOOR = "binary_sensor.terrasse"
NOBODY = "binary_sensor.licht_aus"

SHUTTER = {
    "cover_entity_id": COVER,
    "area_up_id": "a",
    "area_down_id": "a",
    "position_open": 100,
    "position_closed": 0,
    "window_entity_id": DOOR,
    "window_open_state": "on",
    "window_react": False,
    "burglar_guard": True,
}
AREA = {"id": "a", "name": "A", "mode": "time", "time_up": "07:00", "time_down": "19:00", "drive_delay": 0}
HOUSE = {"burglar_lock_entity": LOCK}


@pytest.fixture(autouse=True)
def _quiet(monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)


@pytest.fixture
def clock(monkeypatch):
    """Nur die Uhr des Moduls, sonst stehen Timer von Home Assistant still."""

    class _Clock:
        now = 10_000.0

        def monotonic(self):
            return self.now

    fake = _Clock()
    monkeypatch.setattr(burglar, "time", fake)
    return fake


@pytest.fixture
def sent(hass):
    out: list[tuple[str, float]] = []

    def _handler(kind, attr):
        async def _run(call):
            out.append((kind, call.data[attr]))
            cur = dict(hass.states.get(COVER).attributes)
            cur["current_position" if kind == "pos" else "current_tilt_position"] = call.data[attr]
            hass.states.async_set(COVER, "open", cur)

        return _run

    hass.services.async_register("cover", "set_cover_position", _handler("pos", "position"))
    hass.services.async_register("cover", "set_cover_tilt_position", _handler("tilt", "tilt_position"))
    return out


def _sun(hass, elevation):
    hass.states.async_set("sun.sun", "x", {"elevation": elevation, "azimuth": 200.0})


class House:
    def __init__(self, hass, entry, clock):
        self.hass, self.entry, self.clock = hass, entry, clock

    @property
    def data(self):
        return self.hass.data[DOMAIN][self.entry.entry_id]

    async def set(self, entity, state, **attrs):
        self.hass.states.async_set(entity, state, attrs)
        await self.hass.async_block_till_done()

    async def later(self, minutes=0):
        """Minutentakt wie im Betrieb."""
        for _ in range(int(minutes) or 1):
            self.clock.now += 60 if minutes else 0
            self.data["_minute_callbacks"]["privacy"](dt_util.now())
            await self.hass.async_block_till_done()

    async def plan(self, hour, days=1):
        when = (dt_util.now() + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)
        self.data["_minute_callbacks"]["scheduler"](when)
        await self.hass.async_block_till_done()


async def _start(hass, entry):
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()


async def _setup(hass, clock, *, house=None, area=None, sun=-3.0, position=100, tilt=None, door="off", **extra):
    attrs = {"current_position": position, "supported_features": 15}
    if tilt is not None:
        attrs |= {"current_tilt_position": tilt, "supported_features": 255}
    hass.states.async_set(COVER, "open", attrs)
    if LOCK not in hass.states.async_entity_ids():
        hass.states.async_set(LOCK, "unlocked")
    hass.states.async_set(DOOR, door)
    _sun(hass, sun)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Shutter Pilot",
        options={
            **HOUSE, **(house or {}),
            "areas": [{**AREA, **(area or {})}],
            "shutters": [{**SHUTTER, **extra}],
        },
    )
    entry.add_to_hass(hass)
    await _start(hass, entry)
    return House(hass, entry, clock)


class TestWhen:
    async def test_locked_and_dark_closes_after_the_waiting_time(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(1)
        assert sent == []
        await h.later(1)
        assert sent == [("pos", 0)]

    async def test_a_short_lock_by_mistake_drives_nothing(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(1)
        await h.set(LOCK, "unlocked")
        await h.later(5)
        await h.set(LOCK, "locked")
        await h.later(1)
        assert sent == [], "die Wartezeit beginnt von vorn"

    async def test_the_wait_counts_from_the_change_not_from_the_start(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.later(1)
        await h.set(LOCK, "locked")
        await h.later(1)
        assert sent == []

    async def test_coming_home_and_locking_again_drives_nothing(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.set(LOCK, "unlocked")
        await h.later(1)
        await h.set(LOCK, "locked")
        await h.later(5)
        assert sent == [("pos", 0)]

    async def test_daylight_waits_for_dusk(self, hass, sent, clock):
        h = await _setup(hass, clock, sun=5.0)
        await h.set(LOCK, "locked")
        await h.later(5)
        assert sent == []
        _sun(hass, -0.1)
        await h.later(3)
        assert sent == [("pos", 0)]

    async def test_the_sun_height_is_a_setting(self, hass, sent, clock):
        h = await _setup(hass, clock, house={"burglar_elevation": -6})
        await h.set(LOCK, "locked")
        await h.later(5)
        assert sent == []

    async def test_no_waiting_time_drives_at_once(self, hass, sent, clock):
        h = await _setup(hass, clock, house={"burglar_delay": 0})
        await h.set(LOCK, "locked")
        assert sent == [("pos", 0)]

    @pytest.mark.parametrize("change", [{"burglar_guard": False}, {"device_kind": "awning"}])
    async def test_who_does_not_take_part_stays(self, hass, sent, clock, change):
        h = await _setup(hass, clock, **change)
        await h.set(LOCK, "locked")
        for _ in range(3):
            clock.now += 60
            cb = h.data["_minute_callbacks"].get("privacy")
            if cb:
                cb(dt_util.now())
            await hass.async_block_till_done()
        assert sent == []

    async def test_without_a_lock_nothing_happens(self, hass, sent, clock):
        await _setup(hass, clock, house={"burglar_lock_entity": ""})
        assert BURGLAR_DATA_KEY not in hass.data

    async def test_an_extra_condition_has_to_agree(self, hass, sent, clock):
        hass.states.async_set(NOBODY, "off")
        h = await _setup(hass, clock, house={"sun_cond_burglar_a_entity": NOBODY})
        await h.set(LOCK, "locked")
        await h.later(5)
        assert sent == []
        await h.set(NOBODY, "on")
        await h.later(2)
        assert sent == [("pos", 0)]


class TestLockReading:
    @pytest.mark.parametrize(
        ("entity", "state", "attrs", "invert", "expected"),
        [
            ("lock.x", "locked", {}, False, True),
            ("lock.x", "unlocked", {}, False, False),
            ("lock.x", "open", {}, False, False),
            ("lock.x", "locking", {}, False, None),
            ("lock.x", "jammed", {}, False, None),
            ("lock.x", "unavailable", {}, False, None),
            ("lock.x", "unavailable", {}, True, None),
            ("binary_sensor.x", "off", {"device_class": "lock"}, False, True),
            ("binary_sensor.x", "on", {"device_class": "lock"}, False, False),
            ("binary_sensor.x", "on", {}, False, True),
            ("binary_sensor.x", "on", {}, True, False),
            ("input_boolean.x", "off", {}, False, False),
            ("alarm_control_panel.x", "armed_night", {}, False, True),
            ("alarm_control_panel.x", "disarmed", {}, False, False),
            ("alarm_control_panel.x", "triggered", {}, False, None),
        ],
    )
    async def test_reading(self, hass, entity, state, attrs, invert, expected):
        hass.states.async_set(entity, state, attrs)
        entry = MockConfigEntry(
            domain=DOMAIN, options={"burglar_lock_entity": entity, "burglar_lock_invert": invert}
        )
        assert burglar.is_locked(hass, entry) is expected


class TestSilentLock:
    async def test_a_lock_that_drops_out_keeps_the_shutter_down(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.set(LOCK, "unavailable")
        await h.later(30)
        assert sent == [("pos", 0)]
        _sun(hass, 4.0)
        await h.later(3)
        assert sent == [("pos", 0), ("pos", 100)], "das Tageslicht beendet es trotzdem"

    async def test_a_silent_lock_starts_nothing(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "unavailable")
        await h.later(5)
        assert sent == []


class TestWindow:
    async def test_an_open_door_is_never_closed_off(self, hass, sent, clock):
        h = await _setup(hass, clock, door="on")
        await h.set(LOCK, "locked")
        await h.later(30)
        assert sent == []

    async def test_it_follows_only_after_the_waiting_time(self, hass, sent, clock):
        """Tür nur zugezogen, jemand steht noch auf der Terrasse."""
        h = await _setup(hass, clock, door="on")
        await h.set(LOCK, "locked")
        await h.later(10)
        await h.set(DOOR, "off")
        await h.later(1)
        assert sent == []
        await h.later(1)
        assert sent == [("pos", 0)]

    async def test_opening_the_door_does_not_end_it(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.set(DOOR, "on")
        await h.later(5)
        assert sent == [("pos", 0)]


class TestEnd:
    async def test_unlocking_returns_to_the_old_position(self, hass, sent, clock):
        h = await _setup(hass, clock, position=70)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.set(LOCK, "unlocked")
        await h.later(1)
        assert sent == [("pos", 0)]
        await h.later(1)
        assert sent == [("pos", 0), ("pos", 70)]

    async def test_after_the_evening_drive_it_stays_down(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.plan(19)
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert {v for _, v in sent} == {0}

    async def test_the_held_opening_is_caught_up(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.plan(19)
        await h.plan(7, days=2)
        assert {v for _, v in sent} == {0}, "noch dunkel und abgeschlossen"
        _sun(hass, 1.0)
        await h.later(3)
        assert sent[-1] == ("pos", 100)

    async def test_a_hand_move_wins(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        h.data.setdefault("_hand_moved_at", {})[COVER] = 10**12
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert sent == [("pos", 0)]

    async def test_a_closed_shutter_gets_no_command_at_all(self, hass, sent, clock):
        h = await _setup(hass, clock, position=0)
        await h.set(LOCK, "locked")
        await h.later(3)
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert sent == []


class TestPartialClose:
    FROST = {"position_closed_frost": 20}
    COLD = {"sun_cond_frost_entity": "binary_sensor.kalt"}

    async def test_the_evening_leaves_no_gap_and_frost_is_caught_up(self, hass, sent, clock):
        hass.states.async_set("binary_sensor.kalt", "on")
        h = await _setup(hass, clock, area=self.COLD, **self.FROST)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.plan(19)
        assert {v for _, v in sent} == {0}
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert sent[-1] == ("pos", 20)

    async def test_without_protection_the_frost_gap_stays(self, hass, sent, clock):
        hass.states.async_set("binary_sensor.kalt", "on")
        h = await _setup(hass, clock, area=self.COLD, **self.FROST)
        await h.plan(19)
        assert sent[-1] == ("pos", 20)

    async def test_a_service_in_between_is_not_undone(self, hass, sent, clock):
        hass.states.async_set("binary_sensor.kalt", "on")
        h = await _setup(hass, clock, area=self.COLD, **self.FROST)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.plan(19)
        await hass.services.async_call(DOMAIN, "open_group", {}, blocking=True)
        await hass.async_block_till_done()
        assert sent[-1] == ("pos", 100)
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert sent[-1] == ("pos", 100)

    async def test_the_caught_up_gap_survives_a_restart(self, hass, sent, clock):
        hass.states.async_set("binary_sensor.kalt", "on")
        h = await _setup(hass, clock, area=self.COLD, **self.FROST)
        await h.set(LOCK, "locked")
        await h.later(2)
        await h.plan(19)
        await h.later()
        await _restart(hass, h)
        await h.set(LOCK, "unlocked")
        await h.later(3)
        assert sent[-1] == ("pos", 20)


class TestWithPrivacy:
    LIGHT = "binary_sensor.licht"
    BOTH = {"privacy_entity": LIGHT, "position_privacy": 30}

    async def test_it_outranks_privacy_and_hands_back(self, hass, sent, clock):
        hass.states.async_set(self.LIGHT, "on")
        h = await _setup(hass, clock, **self.BOTH)
        assert sent == [("pos", 30)]
        await h.set(LOCK, "locked")
        await h.later(2)
        assert sent[-1] == ("pos", 0)
        await h.set(LOCK, "unlocked")
        await h.later(2)
        assert sent[-1] == ("pos", 30)
        await h.set(self.LIGHT, "off")
        assert sent[-1] == ("pos", 100)


    async def test_it_closes_the_gap_an_evening_drive_left(self, hass, sent, clock):
        hass.states.async_set(self.LIGHT, "on")
        hass.states.async_set("binary_sensor.kalt", "on")
        h = await _setup(
            hass, clock, area=TestPartialClose.COLD, **self.BOTH, **TestPartialClose.FROST
        )
        await h.plan(19)
        assert sent[-1] == ("pos", 20)
        await h.set(LOCK, "locked")
        await h.later(2)
        assert sent[-1] == ("pos", 0)


class TestSlats:
    async def test_the_slats_close_and_come_back(self, hass, sent, clock):
        h = await _setup(hass, clock, tilt_enabled=True, tilt_open=50, tilt=50, tilt_burglar=5)
        await h.set(LOCK, "locked")
        await h.later(2)
        assert ("tilt", 5) in sent and ("pos", 0) in sent
        await h.set(LOCK, "unlocked")
        await h.later(2)
        assert ("tilt", 50) in sent and sent.count(("pos", 100)) == 1


async def _restart(hass, h, *, lock=None):
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_unload(h.entry.entry_id)
        await hass.async_block_till_done()
        hass.data.pop(BURGLAR_DATA_KEY, None)
        if lock:
            hass.states.async_set(LOCK, lock)
        assert await hass.config_entries.async_setup(h.entry.entry_id)
        await hass.async_block_till_done()


class TestRestart:
    async def test_a_restart_moves_nothing_and_keeps_the_way_back(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await _restart(hass, h, lock="unavailable")
        await h.later(3)
        assert sent == [("pos", 0)], "das Schloss meldet sich spaeter"
        await h.set(LOCK, "locked")
        await h.later(3)
        assert sent == [("pos", 0)]
        await h.set(LOCK, "unlocked")
        await h.later(2)
        assert sent == [("pos", 0), ("pos", 100)]

    async def test_the_opening_is_held_right_after_a_restart(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(2)
        await _restart(hass, h)
        await h.plan(7)
        assert sent == [("pos", 0)]

    async def test_saving_in_the_panel_does_not_restart_the_wait(self, hass, sent, clock):
        h = await _setup(hass, clock)
        await h.set(LOCK, "locked")
        await h.later(1)
        with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
            await hass.config_entries.async_reload(h.entry.entry_id)
            await hass.async_block_till_done()
        await h.later(1)
        assert sent == [("pos", 0)]


async def test_automation_off_means_no_drive(hass, sent, clock):
    h = await _setup(hass, clock, automation_enabled=False)
    await h.set(LOCK, "locked")
    await h.later(5)
    assert sent == []


async def test_an_awning_is_never_protected(hass, clock):
    h = await _setup(hass, clock, device_kind="awning")
    assert burglar.burglar_shutters(h.entry) == []


async def test_status_for_the_panel(hass, sent, clock):
    h = await _setup(hass, clock)
    await h.set(LOCK, "locked")
    await h.later(2)
    assert burglar.burglar_status(hass, h.entry) == {
        "active": True, "covers": [COVER], "locked": True, "dark": True,
    }
