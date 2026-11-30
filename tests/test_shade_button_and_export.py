"""Sonnenschutz-Knopf im Dashboard (Alfe-66, GitHub #10) und Export (#33).

Der Knopf schickte immer die normale Beschattungsposition, und der Export
nannte die Werte der Frostschutz-Bedingung nicht.
"""

from __future__ import annotations

from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.shutter_pilot import _ws_shade_targets
from custom_components.shutter_pilot.const import DOMAIN
from custom_components.shutter_pilot.export import async_build_export

HOT = "input_boolean.heiss"
COLD = "sensor.aussen"
COVER = "cover.wohnen"
RAFF = "cover.raff"

AREA = {
    "id": "haus",
    "name": "Haus",
    "mode": "none",
    "sun_cond_sp_alt_entity": HOT,
    "sun_cond_frost_entity": COLD,
    "sun_cond_frost_on_above": 2,
    "sun_cond_frost_off_below": 4,
}
SHUTTERS = [
    {
        "cover_entity_id": COVER,
        "area_up_id": "haus",
        "area_down_id": "haus",
        "position_sun_protect": 50,
        "position_sun_protect_alt": 20,
    },
    {
        "cover_entity_id": RAFF,
        "area_up_id": "haus",
        "area_down_id": "haus",
        "tilt_enabled": True,
        "tilt_sun_protect": 35,
        "position_sun_protect": 40,
        "keep_position_sun_protect": True,
    },
]


async def _setup(hass, hot="off", cold="-0.7"):
    hass.states.async_set(HOT, hot)
    hass.states.async_set(COLD, cold)
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 30, "azimuth": 180})
    for cover in (COVER, RAFF):
        hass.states.async_set(cover, "open", {"current_position": 100, "supported_features": 255})
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Shutter Pilot",
        options={"areas": [dict(AREA)], "shutters": deepcopy(SHUTTERS)},
    )
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


def _targets(hass) -> dict:
    got: dict = {}
    connection = SimpleNamespace(send_result=lambda _id, result: got.update(result))
    _ws_shade_targets(hass, connection, {"id": 1})
    return got["targets"]


class TestShadeTargets:
    async def test_the_ordinary_position(self, hass):
        await _setup(hass)
        assert _targets(hass)[COVER] == {"position": 50, "tilt": None}

    async def test_the_second_position_while_its_condition_holds(self, hass):
        await _setup(hass, hot="on")
        assert _targets(hass)[COVER]["position"] == 20

    async def test_height_unchanged_sends_only_the_angle(self, hass):
        await _setup(hass)
        assert _targets(hass)[RAFF] == {"position": None, "tilt": 35}

    async def test_asking_leaves_the_condition_memory_alone(self, hass):
        entry = await _setup(hass, hot="on")
        data = hass.data[DOMAIN][entry.entry_id]
        data["sun_cond_state"] = {}
        _targets(hass)
        assert data["sun_cond_state"] == {}


def _row(text: str, label: str) -> str:
    return next(line for line in text.splitlines() if line.startswith(f"| {label} |"))


class TestExport:
    async def test_the_frost_condition_is_listed_with_its_value(self, hass):
        entry = await _setup(hass)
        text = (await async_build_export(hass, entry))["markdown"]
        row = _row(text, "Frostschutz")
        assert COLD in row and "-0.7" in row and "✅" in row
        assert "❌" in _row(text, "Zweite Beschattungsposition")

    async def test_a_dead_sensor_reads_as_not_met(self, hass):
        entry = await _setup(hass, cold="unavailable")
        row = _row((await async_build_export(hass, entry))["markdown"], "Frostschutz")
        assert "❌" in row and "nicht erfüllt" in row
        assert "fail open" not in row
