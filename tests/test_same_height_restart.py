"""Neustart am Abend mit einem Raffstore, der offen und zu auf derselben Hoehe
steht (Claus, simon42 #309).

Die Ankleide: offen 0 % / Lamellen 40, zu 0 % / Lamellen 60, zweite
Oeffnungsstufe 30 % / 100. Nach einem Neustart um 20:42 fuhr sie um 20:45 auf
die zweite Stufe:

1. Die Startwiederherstellung buchte die gespeicherte Hoehe 0 als "oben", weil
   `note_manual_position()` zuerst nach "offen" fragte und nur die Hoehe kannte.
2. Der Merker "Stufe 2 heute gefahren" lag nur im Speicher.
3. Nebenbei bekam jeder Raff denselben Wiederherstellungsbefehl bis zu viermal,
   weil KNX die neue Position erst nach dem Fahren meldet.
"""

from __future__ import annotations

from datetime import datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util

from custom_components.shutter_pilot import cover_tracker
from custom_components.shutter_pilot.const import (
    CONF_COVER_ENTITY_ID,
    CONF_KEEP_POSITION_OPEN,
    CONF_POSITION_CLOSED,
    CONF_POSITION_OPEN,
    CONF_POSITION_OPEN_STAGE2,
    CONF_TILT_CLOSED,
    CONF_TILT_ENABLED,
    CONF_TILT_OPEN,
    CONF_TILT_OPEN_STAGE2,
    DOMAIN,
)
from custom_components.shutter_pilot.helpers import note_manual_position
from custom_components.shutter_pilot.position_store import (
    SOURCE_AUTOMATION,
    get_position_store,
)
from tests.test_open_stage2 import (  # noqa: F401 - Fixtures
    COVER,
    SHUTTER,
    _fast,
    _positions,
    _setup,
    _tick,
    calls,
)

ANKLEIDE = {
    **SHUTTER,
    CONF_POSITION_OPEN: 0,
    CONF_POSITION_CLOSED: 0,
    CONF_TILT_ENABLED: True,
    CONF_TILT_OPEN: 40,
    CONF_TILT_CLOSED: 60,
    CONF_KEEP_POSITION_OPEN: False,
    CONF_POSITION_OPEN_STAGE2: 30,
    CONF_TILT_OPEN_STAGE2: 100,
}


def _sets(down: bool = True) -> dict:
    return {
        "covers_driven_up": set() if down else {COVER},
        "covers_driven_down": {COVER} if down else set(),
    }


class TestSameHeightBooking:
    def test_closed_slats_book_down(self):
        data = _sets(down=False)
        note_manual_position(data, dict(ANKLEIDE), 0, 60)
        assert COVER in data["covers_driven_down"]
        assert COVER not in data["covers_driven_up"]

    def test_open_slats_book_up(self):
        data = _sets(down=True)
        note_manual_position(data, dict(ANKLEIDE), 1, 42)
        assert COVER in data["covers_driven_up"]
        assert COVER not in data["covers_driven_down"]

    def test_without_an_angle_nothing_is_guessed(self):
        data = _sets(down=True)
        note_manual_position(data, dict(ANKLEIDE), 0, None)
        assert data["covers_driven_down"] == {COVER}
        assert data["covers_driven_up"] == set()

    def test_same_angle_on_both_sides_guesses_nothing(self):
        shutter = {**ANKLEIDE, CONF_TILT_CLOSED: 40}
        data = _sets(down=True)
        note_manual_position(data, shutter, 0, 40)
        assert data["covers_driven_down"] == {COVER}

    def test_a_hand_move_is_still_noted(self):
        data = _sets(down=True)
        note_manual_position(data, dict(ANKLEIDE), 0, None)
        assert COVER in data["_hand_moved_at"]

    def test_different_heights_are_judged_by_height_alone(self):
        shutter = {**ANKLEIDE, CONF_POSITION_OPEN: 100}
        data = _sets(down=True)
        note_manual_position(data, shutter, 100, 60)
        assert COVER in data["covers_driven_up"]


async def _restore(hass, entry, report: float, tilt: float, moves: bool = True):
    """Gespeichert 0 %, der Aktor meldet nach dem Start `report`."""
    sent: list = []

    async def _handler(call):
        sent.append(call.data["position"])
        if moves:
            hass.states.async_set(
                COVER,
                "open",
                {
                    "current_position": call.data["position"],
                    "current_tilt_position": tilt,
                    "supported_features": 255,
                },
            )

    hass.services.async_remove("cover", "set_cover_position")
    hass.services.async_register("cover", "set_cover_position", _handler)
    store = get_position_store(hass, entry.entry_id)
    await store.async_set_position(COVER, 0, SOURCE_AUTOMATION)
    store._covers = None
    await store.async_load()
    hass.states.async_set(
        COVER,
        "open",
        {"current_position": report, "current_tilt_position": tilt, "supported_features": 255},
    )
    await hass.async_block_till_done()
    await cover_tracker.async_restore_positions_on_startup(hass, entry)
    await hass.async_block_till_done()
    return sent


class TestStartupRestore:
    async def test_a_closed_blind_is_restored_as_down(self, hass, calls):
        entry, data = await _setup(hass, dict(ANKLEIDE))
        await _restore(hass, entry, report=20, tilt=60)
        assert COVER in data["covers_driven_down"]
        assert COVER not in data["covers_driven_up"]

    async def test_each_cover_gets_one_command_only(self, hass, calls):
        """Meldet der Aktor erst nach dem Fahren, kam derselbe Befehl viermal."""
        entry, _ = await _setup(hass, dict(ANKLEIDE))
        sent = await _restore(hass, entry, report=20, tilt=60, moves=False)
        assert sent == [0]

    async def test_a_cover_that_reports_late_is_still_restored(self, hass, calls, monkeypatch):
        entry, _ = await _setup(hass, dict(ANKLEIDE))
        hass.states.async_set(COVER, "unavailable")
        sent: list = []

        async def _handler(call):
            sent.append(call.data["position"])

        hass.services.async_remove("cover", "set_cover_position")
        hass.services.async_register("cover", "set_cover_position", _handler)
        store = get_position_store(hass, entry.entry_id)
        await store.async_set_position(COVER, 0, SOURCE_AUTOMATION)
        store._covers = None
        await store.async_load()

        real_sleep = cover_tracker.asyncio.sleep
        rounds = {"n": 0}

        async def _sleep(seconds):
            rounds["n"] += 1
            if rounds["n"] == 2:  # nach der ersten Runde meldet er sich
                hass.states.async_set(
                    COVER,
                    "open",
                    {"current_position": 20, "current_tilt_position": 60, "supported_features": 255},
                )
            await real_sleep(0)

        monkeypatch.setattr(cover_tracker.asyncio, "sleep", _sleep)
        await cover_tracker.async_restore_positions_on_startup(hass, entry)
        await hass.async_block_till_done()
        assert sent == [0]


async def _restart(hass, entry, monkeypatch, hour, minute=0, day=4):
    moment = datetime(2026, 11, day, hour, minute, tzinfo=dt_util.DEFAULT_TIME_ZONE)
    monkeypatch.setattr(dt_util, "now", lambda *a, **k: moment)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
    return hass.data[DOMAIN][entry.entry_id]


def _stands(hass, position: float, tilt: float) -> None:
    """Der Aktor meldet, wo er steht - sonst stellt der Neustart ihn zurueck."""
    hass.states.async_set(
        COVER,
        "open",
        {"current_position": position, "current_tilt_position": tilt, "supported_features": 255},
    )


class TestStageTwoOncePerDay:
    @pytest.fixture(autouse=True)
    def _own_clock(self, monkeypatch):
        monkeypatch.setattr(
            "custom_components.shutter_pilot.async_track_time_change",
            lambda *a, **k: (lambda: None),
        )

    async def test_done_today_survives_a_restart(self, hass, calls, monkeypatch):
        entry, data = await _setup(hass)
        await _tick(hass, data, monkeypatch, 10, 0)
        assert _positions(calls) == [100]
        _stands(hass, 100, 100)

        data = await _restart(hass, entry, monkeypatch, 20, 42)
        # Was immer den Rollladen nach dem Start als "oben" bucht.
        data.setdefault("covers_driven_up", set()).add(COVER)
        await _tick(hass, data, monkeypatch, 20, 45)
        assert _positions(calls) == [100]

    async def test_yesterday_does_not_hold_today(self, hass, calls, monkeypatch):
        entry, data = await _setup(hass)
        await _tick(hass, data, monkeypatch, 10, 0)
        _stands(hass, 100, 100)

        data = await _restart(hass, entry, monkeypatch, 6, 0, day=5)
        data.setdefault("covers_driven_up", set()).add(COVER)
        await _tick(hass, data, monkeypatch, 10, 0, day=5)
        assert _positions(calls) == [100, 100]

    async def test_claus_evening(self, hass, calls, monkeypatch):
        """Der ganze Abend: Stufe 2 am Morgen, zu, Neustart, Wiederherstellung."""
        entry, data = await _setup(hass, dict(ANKLEIDE))
        await _tick(hass, data, monkeypatch, 10, 0)
        assert _positions(calls) == [30]
        # 15:28 Abendfahrt: unten, Lamellen zu.
        data["covers_driven_up"].discard(COVER)
        data["covers_driven_down"].add(COVER)
        _stands(hass, 0, 60)
        store = get_position_store(hass, entry.entry_id)
        await store.async_set_position(COVER, 0, SOURCE_AUTOMATION)

        data = await _restart(hass, entry, monkeypatch, 20, 42)
        # KNX meldet nach dem Start zuerst eine andere Hoehe.
        sent = await _restore(hass, entry, report=20, tilt=60)
        await _tick(hass, data, monkeypatch, 20, 45)
        # Nur die Wiederherstellung auf 0 %, keine zweite Stufe auf 30 %.
        assert sent == [0]
        assert COVER in data["covers_driven_down"]
