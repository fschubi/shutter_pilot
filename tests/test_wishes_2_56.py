"""2.56.0: EnOcean-Griff meldet "tilt" (wendy2702, simon42 #324) und eine
Entitaet statt des Datums fuer die Adventszeit (elektrikpe2, #323)."""

from __future__ import annotations

from datetime import date, datetime

import pytest
from homeassistant.util import dt as dt_util

from custom_components.shutter_pilot.advent import advent_status, in_season, season_entity_on
from custom_components.shutter_pilot.const import (
    CONF_AREA_ADVENT,
    CONF_AREA_ADVENT_SEASON_ENTITY,
    CONF_AREA_ADVENT_SEASON_STATES,
    CONF_AREA_ADVENT_TIME,
    CONF_WINDOW_CLOSE_DEBOUNCE,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_TILTED_STATE,
)
from custom_components.shutter_pilot.window_helper import get_window_state
from tests.test_advent import (  # noqa: F401 - Fixtures
    AREA,
    COVER,
    _evening,
    _fast,
    _morning,
    _setup,
    _tick,
    drives,
)
from tests.test_window_debounce import (  # noqa: F401 - Fixture
    _positions,
    _setup as _window_setup,
    _shutter as _window_shutter,
    cover_calls,
)

SEASON = "sensor.saison"
HANDLE = "sensor.griff"
SUMMER = date(2026, 7, 2)
ADVENT_DAY = date(2026, 12, 3)
BY_ENTITY = {**AREA, CONF_AREA_ADVENT_SEASON_ENTITY: SEASON}


def _when(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime(day.year, day.month, day.day, hour, minute, tzinfo=dt_util.DEFAULT_TIME_ZONE)


class TestEnoceanHandle:
    @pytest.mark.parametrize(("raw", "want"), [
        ("tilt", "tilted"), ("Tilt", "tilted"), ("tilted", "tilted"), ("gekippt", "tilted"),
        ("open", "open"), ("closed", "closed"),
    ])
    async def test_reads_the_handle(self, hass, raw, want):
        hass.states.async_set(HANDLE, raw)
        assert get_window_state(hass, {CONF_WINDOW_ENTITY_ID: HANDLE}) == want

    async def test_tilting_does_not_drive_back_down(self, hass, cover_calls):  # noqa: F811
        """closed -> open -> tilt: hoch auf offen, dann auf gekippt, nicht zu."""
        hass.states.async_set(HANDLE, "closed")
        shutter = _window_shutter(**{
            CONF_WINDOW_ENTITY_ID: HANDLE, CONF_WINDOW_TILTED_STATE: "tilt", CONF_WINDOW_CLOSE_DEBOUNCE: 0,
        })
        await _window_setup(hass, shutter)
        for state in ("open", "tilt"):
            hass.states.async_set(HANDLE, state)
            await hass.async_block_till_done()
        assert _positions(cover_calls) == [100, 50]


class TestSeasonEntity:
    @pytest.mark.parametrize(("raw", "want"), [
        ("on", True), ("off", False), ("Advent", True), ("2. Advent", True), ("Adventszeit", True),
        ("Weihnachten", True), ("Christmas", True), ("Sommer", False), ("", False),
        ("kein Advent", False), ("Nicht Weihnachten", False),
        ("unknown", None), ("unavailable", None),
    ])
    async def test_reads_the_entity(self, hass, raw, want):
        hass.states.async_set(SEASON, raw)
        assert season_entity_on(hass, BY_ENTITY) is want

    async def test_own_states_replace_the_words(self, hass):
        area = {**BY_ENTITY, CONF_AREA_ADVENT_SEASON_STATES: "Winterdeko, Kerzen "}
        for raw, want in (("kerzen", True), ("Winterdeko", True), ("Advent", False), ("on", False)):
            hass.states.async_set(SEASON, raw)
            assert season_entity_on(hass, area) is want

    async def test_the_entity_beats_the_dates(self, hass):
        hass.states.async_set(SEASON, "Advent")
        assert in_season(hass, BY_ENTITY, _when(SUMMER, 18))
        assert "wohnen" in advent_status(hass, [BY_ENTITY], _when(SUMMER, 18))
        assert not in_season(hass, {**BY_ENTITY, CONF_AREA_ADVENT: False}, _when(SUMMER, 18))
        hass.states.async_set(SEASON, "Herbst")
        assert not in_season(hass, BY_ENTITY, _when(ADVENT_DAY, 18))

    async def test_missing_or_dead_falls_back_to_the_dates(self, hass):
        for raw in (None, "unavailable"):
            if raw:
                hass.states.async_set(SEASON, raw)
            assert in_season(hass, BY_ENTITY, _when(ADVENT_DAY, 18))
            assert not in_season(hass, BY_ENTITY, _when(SUMMER, 18))


class TestEvening:
    async def test_the_entity_makes_an_advent_evening(self, hass, drives, monkeypatch):  # noqa: F811
        hass.states.async_set(SEASON, "Advent")
        _, data = await _setup(hass, area=dict(BY_ENTITY))
        await _morning(hass, data, monkeypatch, SUMMER)
        drives.clear()
        await _evening(hass, data, monkeypatch, day=SUMMER)
        assert drives == [(COVER, 40)]
        await _tick(hass, data, monkeypatch, 22, day=SUMMER)
        assert drives == [(COVER, 40), (COVER, 0)]

    async def test_off_in_december_closes_at_once(self, hass, drives, monkeypatch):  # noqa: F811
        hass.states.async_set(SEASON, "Herbst")
        _, data = await _setup(hass, area=dict(BY_ENTITY))
        await _evening(hass, data, monkeypatch)
        assert drives == [(COVER, 0)]

    @pytest.mark.parametrize("reload", [False, True])
    async def test_the_last_evening_still_closes_after_midnight(
        self, hass, drives, monkeypatch, reload  # noqa: F811
    ):
        """Die Entitaet springt um Mitternacht um, ganz zu ist erst um 00:30."""
        hass.states.async_set(SEASON, "Advent")
        entry, data = await _setup(hass, area={**BY_ENTITY, CONF_AREA_ADVENT_TIME: "00:30"})
        await _evening(hass, data, monkeypatch)
        await _tick(hass, data, monkeypatch, 23, 59)
        drives.clear()
        hass.states.async_set(SEASON, "Winter")
        friday = date(2026, 12, 4)
        await _tick(hass, data, monkeypatch, 0, 1, day=friday)
        assert drives == []
        if reload:
            hass.data.pop("shutter_pilot_advent_evening")  # wie nach einem Neustart
            assert await hass.config_entries.async_reload(entry.entry_id)
            await hass.async_block_till_done()
            data = hass.data["shutter_pilot"][entry.entry_id]
            drives.clear()
        await _tick(hass, data, monkeypatch, 0, 30, day=friday)
        assert drives == [(COVER, 0)]
        assert not in_season(hass, BY_ENTITY, _when(friday, 17))
