"""Notfallöffnung (Christian / wildcs, GitHub #37).

Ein Auslöser öffnet alle Rollläden und hält ihre Automatik an, bis quittiert
wird. Ohne eingetragenen Auslöser ändert sich nichts.
"""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)

from custom_components.shutter_pilot import awning_guard, cover_tracker, emergency
from custom_components.shutter_pilot.const import (
    AREA_MODE_TIME,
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
    CONF_DEVICE_KIND,
    CONF_EMERGENCY_AUTO_RESET,
    CONF_EMERGENCY_ENTITIES,
    CONF_EMERGENCY_IGNORE,
    CONF_NAME,
    CONF_POSITION_CLOSED,
    CONF_POSITION_OPEN,
    CONF_SHUTTERS,
    DOMAIN,
    EVENT_EMERGENCY,
    KIND_AWNING,
)
from custom_components.shutter_pilot.helpers import (
    automation_allowed,
    set_cover_position,
)

SMOKE = "binary_sensor.rauch"
COVER = "cover.wohnen"
SKIP = "cover.keller"
AWNING = "cover.markise"
SWITCH = "switch.shutter_pilot_notfalloffnung_ausgelost"
BUTTON = "button.shutter_pilot_notfalloffnung_quittieren"


def _shutter(cover: str, **extra) -> dict:
    return {
        CONF_COVER_ENTITY_ID: cover,
        CONF_NAME: cover,
        CONF_AREA_UP_ID: "haus",
        CONF_AREA_DOWN_ID: "haus",
        CONF_POSITION_OPEN: 80,
        CONF_POSITION_CLOSED: 0,
        **extra,
    }


AREA = {
    CONF_AREA_ID: "haus",
    CONF_AREA_NAME: "Haus",
    CONF_AREA_MODE: AREA_MODE_TIME,
    CONF_AREA_TIME_UP: "07:00",
    CONF_AREA_TIME_DOWN: "19:00",
    CONF_AREA_DRIVE_DELAY: 0,
}


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    monkeypatch.setattr(emergency, "EMERGENCY_RETRY_DELAY", 0)


@pytest.fixture
def drives(hass):
    """(cover, position) for every position command."""
    sent: list[tuple[str, float]] = []
    async_mock_service(hass, "cover", "set_cover_tilt_position")

    async def _handler(call):
        cover = call.data["entity_id"]
        sent.append((cover, call.data["position"]))
        hass.states.async_set(
            cover,
            "open",
            {"current_position": call.data["position"], "supported_features": 15},
        )

    hass.services.async_register("cover", "set_cover_position", _handler)
    return sent


async def _setup(hass, *, shutters=None, smoke="off", **options):
    hass.states.async_set(SMOKE, smoke)
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 30, "azimuth": 180})
    shutters = shutters or [
        _shutter(COVER),
        _shutter(SKIP, **{CONF_EMERGENCY_IGNORE: True}),
        _shutter(AWNING, **{CONF_DEVICE_KIND: KIND_AWNING}),
    ]
    for shutter in shutters:
        hass.states.async_set(
            shutter[CONF_COVER_ENTITY_ID],
            "open",
            {"current_position": 20, "supported_features": 15},
        )
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Shutter Pilot",
        options={
            CONF_AREAS: [dict(AREA)],
            CONF_SHUTTERS: shutters,
            CONF_EMERGENCY_ENTITIES: [SMOKE],
            **options,
        },
    )
    entry.add_to_hass(hass)
    with patch(
        "custom_components.shutter_pilot._async_register_panel", return_value=None
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


def _data(hass, entry) -> dict:
    return hass.data[DOMAIN][entry.entry_id]


async def _smoke(hass, state: str) -> None:
    hass.states.async_set(SMOKE, state)
    await hass.async_block_till_done()


async def _evening(hass, entry) -> None:
    when = (dt_util.now() + timedelta(days=1)).replace(
        hour=19, minute=0, second=0, microsecond=0
    )
    _data(hass, entry)["_minute_callbacks"]["scheduler"](when)
    await hass.async_block_till_done()


def _active(hass) -> bool:
    return hass.states.get(SWITCH).state == "on"


class TestTrigger:
    async def test_it_opens_fully_and_only_the_participants(self, hass, drives):
        await _setup(hass)
        drives.clear()

        await _smoke(hass, "on")

        # 100, not the configured 80 - and neither the opted-out nor the awning.
        assert drives == [(COVER, 100)]
        assert _active(hass)

    @pytest.mark.parametrize("state", ["unavailable", "unknown", "off"])
    async def test_a_silent_or_dead_detector_triggers_nothing(
        self, hass, drives, state
    ):
        await _setup(hass)
        drives.clear()

        await _smoke(hass, state)

        assert drives == []
        assert not _active(hass)

    async def test_an_alarm_already_ringing_at_start_counts(self, hass, drives):
        await _setup(hass, smoke="on")

        assert (COVER, 100) in drives
        assert _active(hass)

    async def test_the_event_is_fired(self, hass, drives):
        await _setup(hass)
        events: list = []
        hass.bus.async_listen(EVENT_EMERGENCY, events.append)

        await _smoke(hass, "on")

        assert events and events[0].data["active"] is True
        assert events[0].data["sources"] == [SMOKE]


class TestHeld:
    async def test_the_schedule_is_held_after_the_detector_fell_silent(
        self, hass, drives
    ):
        entry = await _setup(hass)
        await _smoke(hass, "on")
        await _smoke(hass, "off")
        drives.clear()

        await _evening(hass, entry)

        covers = [c for c, _ in drives]
        assert COVER not in covers, "die Abendfahrt ist angehalten"
        assert SKIP in covers, "der ausgenommene Rollladen folgt seinem Plan"

    async def test_a_late_automatic_drive_is_refused_without_a_command(
        self, hass, drives
    ):
        entry = await _setup(hass)
        await _smoke(hass, "on")
        drives.clear()

        ok = await set_cover_position(hass, entry, COVER, 0, "Timer from before")

        assert ok is False
        assert drives == []

    async def test_the_modules_see_it_as_not_allowed(self, hass, drives):
        """Referenzfahrt, Lueften und Co. fragen vorher, statt abzuprallen."""
        entry = await _setup(hass)
        held, free = entry.options[CONF_SHUTTERS][:2]
        assert automation_allowed(hass, entry, held)

        await _smoke(hass, "on")

        assert not automation_allowed(hass, entry, held)
        assert automation_allowed(hass, entry, free)

    async def test_the_group_service_still_drives(self, hass, drives):
        await _setup(hass)
        await _smoke(hass, "on")
        drives.clear()

        await hass.services.async_call(DOMAIN, "close_group", {}, blocking=True)

        assert (COVER, 0) in drives

    async def test_resume_automation_does_not_touch_a_held_cover(
        self, hass, drives
    ):
        entry = await _setup(hass)
        await _smoke(hass, "on")
        drives.clear()
        data = _data(hass, entry)
        data.setdefault("covers_driven_down", set()).add(COVER)

        await hass.services.async_call(DOMAIN, "resume_automation", {}, blocking=True)

        assert COVER not in [c for c, _ in drives]
        assert COVER in data["covers_driven_down"], "kein Richtungsmerker ohne Fahrt"

    async def test_the_frost_lock_records_its_hold_without_a_drive(
        self, hass, drives
    ):
        entry = await _setup(hass)
        await _smoke(hass, "on")
        drives.clear()
        data = _data(hass, entry)

        with patch.object(awning_guard, "frost_target", return_value=(0.0, None)):
            held = await awning_guard.async_frost_hold(
                hass, entry, data, entry.options[CONF_SHUTTERS][0], ["cold"]
            )

        assert held is True, "sonst jede Minute ein neuer Versuch"
        assert drives == []


class TestAcknowledge:
    async def test_refused_while_ringing_but_forceable(self, hass, drives):
        await _setup(hass)
        await _smoke(hass, "on")

        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(
                DOMAIN, "emergency_reset", {}, blocking=True
            )
        assert _active(hass)

        await hass.services.async_call(
            DOMAIN, "emergency_reset", {"force": True}, blocking=True
        )
        await hass.async_block_till_done()
        assert not _active(hass)

    async def test_the_button_acknowledges(self, hass, drives):
        await _setup(hass)
        await _smoke(hass, "on")
        await _smoke(hass, "off")
        assert _active(hass), "ohne Quittierung bleibt der Notfall stehen"

        assert hass.states.get(BUTTON) is not None
        await hass.services.async_call(
            "button", "press", {"entity_id": BUTTON}, blocking=True
        )
        await hass.async_block_till_done()

        assert not _active(hass)

    async def test_the_switch_triggers_and_acknowledges(self, hass, drives):
        await _setup(hass)
        drives.clear()

        await hass.services.async_call(
            "switch", "turn_on", {"entity_id": SWITCH}, blocking=True
        )
        await hass.async_block_till_done()
        assert drives == [(COVER, 100)]

        await hass.services.async_call(
            "switch", "turn_off", {"entity_id": SWITCH}, blocking=True
        )
        await hass.async_block_till_done()
        assert not _active(hass)

    async def test_by_itself_once_the_detector_is_clear(self, hass, drives):
        await _setup(hass, **{CONF_EMERGENCY_AUTO_RESET: True})
        await _smoke(hass, "on")

        await _smoke(hass, "unavailable")
        assert _active(hass), "ein ausgefallener Melder gibt nichts frei"

        await _smoke(hass, "off")
        assert not _active(hass)

    async def test_not_by_itself_when_started_by_hand(self, hass, drives):
        await _setup(hass, **{CONF_EMERGENCY_AUTO_RESET: True})
        await hass.services.async_call(DOMAIN, "emergency_open", {}, blocking=True)
        await hass.async_block_till_done()

        await _smoke(hass, "on")
        await _smoke(hass, "off")

        assert _active(hass)


class TestSurvivesReload:
    async def test_the_latch_is_still_there(self, hass, drives):
        entry = await _setup(hass)
        await _smoke(hass, "on")
        await _smoke(hass, "off")

        with patch(
            "custom_components.shutter_pilot._async_register_panel",
            return_value=None,
        ):
            assert await hass.config_entries.async_reload(entry.entry_id)
            await hass.async_block_till_done()

        assert _active(hass)
        assert await set_cover_position(hass, entry, COVER, 0, "Schedule") is False
