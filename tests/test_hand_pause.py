"""Pause nach einer Handfahrt, danach Verpasstes nachholen (octek0815, simon42 #289)."""

from __future__ import annotations

from datetime import datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.shutter_pilot import cover_tracker
from custom_components.shutter_pilot.const import DOMAIN
from custom_components.shutter_pilot.export import async_build_export
from custom_components.shutter_pilot.hand_pause import pause_status
from custom_components.shutter_pilot.position_store import RECORD_PAUSE_MISSED, get_position_store

COVER = "cover.wohnen"
OTHER = "cover.kueche"
LUX = "sensor.lux"


@pytest.fixture(autouse=True)
async def _clock(hass, monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    monkeypatch.setattr(
        "custom_components.shutter_pilot.async_track_time_change", lambda *a, **k: (lambda: None)
    )
    await hass.config.async_set_time_zone("Europe/Berlin")


@pytest.fixture
def drives(hass):
    sent: list[tuple[str, float]] = []
    async_mock_service(hass, "cover", "set_cover_tilt_position")

    async def _handler(call):
        sent.append((call.data["entity_id"], call.data["position"]))
        _report(hass, call.data["position"], call.data["entity_id"])

    hass.services.async_register("cover", "set_cover_position", _handler)
    return sent


def _report(hass, position, cover=COVER):
    hass.states.async_set(
        cover, "open", {"current_position": position, "supported_features": 15}
    )


AREA = {
    "id": "a", "name": "A", "mode": "time", "drive_delay": 0,
    "time_up": "07:00", "time_down": "19:00", "time_we_up": "07:00", "time_we_down": "19:00",
    "manual_override": "pause", "manual_pause_minutes": 60,
}


class House:
    def __init__(self, hass, freezer, entry):
        self.hass, self.freezer, self.entry = hass, freezer, entry

    @property
    def data(self):
        return self.hass.data[DOMAIN][self.entry.entry_id]

    def at(self, clock, day="2026-03-10"):
        self.freezer.move_to(
            datetime.fromisoformat(f"{day}T{clock}").replace(
                tzinfo=dt_util.get_time_zone("Europe/Berlin")
            )
        )

    async def tick(self, clock, day="2026-03-10"):
        self.at(clock, day)
        for cb in list(self.data["_minute_callbacks"].values()):
            cb(dt_util.utcnow())
        await self.hass.async_block_till_done()

    async def hand(self, clock, position, cover=COVER):
        self.at(clock)
        _report(self.hass, position, cover)
        await self.hass.async_block_till_done()

    async def restart(self, clock):
        self.at(clock)
        with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
            assert await self.hass.config_entries.async_reload(self.entry.entry_id)
            await self.hass.async_block_till_done()


async def _house(hass, freezer, area=None, shutter=None, start="12:00", position=100, others=()):
    freezer.move_to(
        datetime.fromisoformat(f"2026-03-10T{start}").replace(
            tzinfo=dt_util.get_time_zone("Europe/Berlin")
        )
    )
    for cover in (COVER, *others):
        _report(hass, position, cover)
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -10.0, "azimuth": 180.0})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Shutter Pilot",
        options={
            "areas": [{**AREA, **(area or {})}],
            "shutters": [
                {"cover_entity_id": c, "area_up_id": "a", "area_down_id": "a", **(shutter or {})}
                for c in (COVER, *others)
            ],
        },
    )
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return House(hass, freezer, entry)


class TestEvening:
    async def test_the_evening_drive_waits_and_is_made_up(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        await h.tick("19:29")
        assert drives == []
        await h.tick("19:31")
        assert drives == [(COVER, 0)]
        await h.tick("19:32")
        assert drives == [(COVER, 0)], "nur einmal"

    async def test_the_pause_over_before_the_evening(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("17:00", 60)
        await h.tick("19:00")
        assert drives == [(COVER, 0)]

    async def test_another_hand_drive_starts_it_anew(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        await h.hand("19:20", 40)
        await h.tick("19:31")
        assert drives == []
        await h.tick("20:21")
        assert drives == [(COVER, 0)]

    async def test_the_neighbour_is_not_touched(self, hass, freezer, drives):
        """Nachgeholt wird nur der eine, nicht der ganze Bereich."""
        h = await _house(hass, freezer, others=(OTHER,))
        await h.hand("18:30", 60)
        await h.tick("19:00")
        assert drives == [(OTHER, 0)]
        # Abends von Hand wieder ein Stück auf: daran war nichts verpasst.
        await h.hand("19:10", 50, OTHER)
        await h.tick("19:31")
        await h.tick("21:00")
        assert drives == [(OTHER, 0), (COVER, 0)]

    async def test_opened_after_the_evening_drive_stays_open(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.tick("19:00")
        await h.hand("21:00", 100)
        await h.tick("22:30")
        assert drives == [(COVER, 0)]

    async def test_too_late_by_the_next_morning(self, hass, freezer, drives):
        h = await _house(hass, freezer, {"manual_pause_minutes": 720})
        await h.hand("18:59", 60)
        await h.tick("19:00")
        await h.tick("06:58", "2026-03-11")
        assert drives == []
        await h.tick("07:00", "2026-03-11")
        assert drives == [(COVER, 100)]
        store = get_position_store(hass, h.entry.entry_id)
        assert await store.async_get_records(RECORD_PAUSE_MISSED) == {}

    async def test_automation_switched_off_waits(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        h.data.setdefault("auto_modes", {})["a"] = False
        await h.tick("19:31")
        assert drives == []
        h.data["auto_modes"]["a"] = True
        await h.tick("19:32")
        assert drives == [(COVER, 0)]


class TestRestart:
    async def test_a_restart_during_the_pause(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        await h.restart("19:10")
        await h.tick("19:29")
        assert drives == []
        await h.tick("19:31")
        assert drives == [(COVER, 0)]

    async def test_a_restart_past_the_end_of_the_pause(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        await h.restart("20:10")
        await h.tick("20:11")
        assert drives == [(COVER, 0)]


class TestMorning:
    async def test_the_opening_waits_and_is_made_up(self, hass, freezer, drives):
        h = await _house(hass, freezer, start="05:00", position=0)
        await h.hand("06:45", 30)
        await h.tick("07:00")
        assert drives == []
        await h.tick("07:46")
        assert drives == [(COVER, 100)]

    async def test_also_one_closed_by_hand(self, hass, freezer, drives):
        """Auf „zu" gefahren zählt sonst nicht als Übersteuerung, hier schon."""
        h = await _house(hass, freezer, start="05:00", position=40)
        await h.hand("06:45", 0)
        await h.tick("07:00")
        assert drives == []
        await h.tick("07:46")
        assert drives == [(COVER, 100)]


class TestOtherModes:
    @pytest.mark.parametrize("mode", ["never", "daily", "next_action"])
    async def test_the_evening_is_never_held(self, hass, freezer, drives, mode):
        """Bestandsschutz: nur die Pause hält die Abendfahrt."""
        h = await _house(hass, freezer, {"manual_override": mode})
        await h.hand("18:30", 60)
        await h.tick("19:00")
        assert drives == [(COVER, 0)]
        assert pause_status(hass, h.entry) == {}

    async def test_switching_the_mode_drops_the_memory(self, hass, freezer, drives):
        h = await _house(hass, freezer)
        await h.hand("18:30", 60)
        await h.tick("19:00")
        opts = {**h.entry.options, "areas": [{**AREA, "manual_override": "never"}]}
        hass.config_entries.async_update_entry(h.entry, options=opts)
        await hass.async_block_till_done()
        await h.tick("19:31")
        assert drives == []


class TestBrightness:
    AREA = {
        "mode": "brightness", "brightness_sensor": LUX,
        "brightness_down": 50, "brightness_up": 200,
        "w_up_from": "05:00", "w_up_to": "10:00", "w_down_from": "16:00", "w_down_to": "22:00",
        "we_up_from": "05:00", "we_up_to": "10:00", "we_down_from": "16:00", "we_down_to": "22:00",
    }

    async def test_dusk_waits_and_is_made_up(self, hass, freezer, drives):
        hass.states.async_set(LUX, "500")
        h = await _house(hass, freezer, self.AREA)
        await h.hand("18:30", 60)
        h.at("18:40")
        hass.states.async_set(LUX, "10")
        await hass.async_block_till_done()
        assert drives == []
        assert h.data["_hand_pause"]["missed"][COVER]["direction"] == "down"
        await h.tick("19:31")
        assert drives == [(COVER, 0)]


class TestShading:
    AREA = {
        "sun_protect_enabled": True, "elevation_min": 0, "elevation_max": 90,
        "azimuth_enabled": False,
    }

    def _sun(self, hass, elevation):
        hass.states.async_set("sun.sun", "above_horizon", {"elevation": elevation, "azimuth": 180.0})

    async def test_shading_starts_only_after_the_pause(self, hass, freezer, drives):
        h = await _house(hass, freezer, self.AREA, {"position_sun_protect": 40})
        await h.hand("12:10", 80)
        self._sun(hass, 40.0)
        await h.tick("12:20")
        assert drives == []
        await h.tick("13:11")
        assert drives == [(COVER, 40)]

    async def test_a_running_shading_comes_back(self, hass, freezer, drives):
        """Der Merker allein sagte sonst „steht schon" und ließ ihn oben."""
        h = await _house(hass, freezer, self.AREA, {"position_sun_protect": 40})
        self._sun(hass, 40.0)
        await h.tick("12:05")
        assert drives == [(COVER, 40)]
        await h.hand("12:30", 90)
        await h.tick("12:31")
        await h.tick("13:29")
        assert drives == [(COVER, 40)]
        await h.tick("13:31")
        assert drives == [(COVER, 40), (COVER, 40)]
        await h.tick("13:32")
        assert len(drives) == 2

    async def test_the_release_waits_too(self, hass, freezer, drives):
        h = await _house(
            hass, freezer, {**self.AREA, "elevation_max": 50}, {"position_sun_protect": 40}
        )
        self._sun(hass, 40.0)
        await h.tick("12:05")
        await h.hand("12:30", 20)
        await h.tick("12:31")
        self._sun(hass, 60.0)
        await h.tick("12:45")
        assert drives == [(COVER, 40)]
        await h.tick("13:31")
        assert drives == [(COVER, 40), (COVER, 100)]


class TestVentilation:
    async def test_airing_waits(self, hass, freezer, drives):
        hass.states.async_set("input_boolean.lueften", "off")
        h = await _house(
            hass, freezer,
            {"vent_enabled": True, "sun_cond_vent_a_entity": "input_boolean.lueften"},
            {"position_when_window_tilted": 35},
        )
        await h.hand("12:10", 80)
        hass.states.async_set("input_boolean.lueften", "on")
        await h.tick("12:20")
        assert drives == []
        await h.tick("13:11")
        assert drives == [(COVER, 35)]

    async def test_the_end_of_airing_waits_too(self, hass, freezer, drives):
        hass.states.async_set("input_boolean.lueften", "on")
        h = await _house(
            hass, freezer,
            {"vent_enabled": True, "sun_cond_vent_a_entity": "input_boolean.lueften"},
            {"position_when_window_tilted": 35},
        )
        await h.tick("12:05")
        assert drives == [(COVER, 35)]
        await h.hand("12:30", 60)
        hass.states.async_set("input_boolean.lueften", "off")
        await h.tick("12:40")
        assert drives == [(COVER, 35)]
        await h.tick("13:31")
        assert drives == [(COVER, 35), (COVER, 100)]


async def test_panel_and_export_say_until_when(hass, freezer, drives):
    h = await _house(hass, freezer)
    await h.hand("18:30", 60)
    assert pause_status(hass, h.entry)[COVER].startswith("2026-03-10T19:30")
    await h.tick("19:00")
    md = (await async_build_export(hass, h.entry))["markdown"]
    assert "Pause nach einer Handfahrt bis 19:30" in md
    assert f"{COVER}: down" in md
    await h.tick("19:31")
    assert pause_status(hass, h.entry) == {}
