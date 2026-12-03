"""Benachrichtigungen aufs Handy (hamanni, simon42 #285).

Shutter Pilot kennt Fehlschläge, Schutzfahrten, die Notfallöffnung und tote
Schutzsensoren schon. Die Nachrichten hängen an diesen Ereignissen und am
Zustand des Schutzes, nie an einem Fahrweg.
"""

from __future__ import annotations

from datetime import datetime
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.shutter_pilot import cover_tracker, notifications
from custom_components.shutter_pilot.const import (
    AREA_MODE_TIME,
    AWNING_GUARD_STATE_KEY,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    CONF_AREA_NAME,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_NAME,
    CONF_NOTIFY_ENABLED,
    CONF_NOTIFY_FAILED,
    CONF_NOTIFY_QUIET_FROM,
    CONF_NOTIFY_QUIET_TO,
    CONF_NOTIFY_TARGETS,
    CONF_SHUTTERS,
    DOMAIN,
    EVENT_AWNING_RETRACTED,
    EVENT_COVER_FAILED,
    EVENT_EMERGENCY,
    FROST_LOCK_STATE_KEY,
)

COVER = "cover.wohnen"
OTHER = "cover.kueche"
PHONE = "mobile_app_handy"
SWITCH = "switch.shutter_pilot_benachrichtigungen"


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)


@pytest.fixture
def sent(hass):
    """(service, title, message) of every notification."""
    out: list[tuple[str, str, str]] = []

    def _make(name):
        async def _handler(call):
            out.append((name, call.data.get("title"), call.data.get("message")))
        return _handler

    hass.services.async_register("notify", PHONE, _make(PHONE))
    hass.services.async_register("notify", "mobile_app_tablet", _make("mobile_app_tablet"))
    return out


async def _setup(hass, **options):
    hass.config.language = options.pop("language", "de")
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 30, "azimuth": 180})
    for cover in (COVER, OTHER):
        hass.states.async_set(cover, "open", {"current_position": 20, "supported_features": 15})
    opts = {
        CONF_AREAS: [{CONF_AREA_ID: "haus", CONF_AREA_NAME: "Haus", CONF_AREA_MODE: AREA_MODE_TIME}],
        CONF_SHUTTERS: [
            {CONF_COVER_ENTITY_ID: COVER, CONF_NAME: "Wohnzimmer"},
            {CONF_COVER_ENTITY_ID: OTHER, CONF_NAME: "Küche"},
        ],
        CONF_NOTIFY_ENABLED: True,
        CONF_NOTIFY_TARGETS: [PHONE],
        **options,
    }
    entry = MockConfigEntry(domain=DOMAIN, title="Shutter Pilot", options=opts)
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


def _data(hass, entry) -> dict:
    return hass.data[DOMAIN][entry.entry_id]


async def _fire(hass, event: str, **payload) -> None:
    hass.bus.async_fire(event, payload)
    await hass.async_block_till_done()


async def _failed(hass, cover=COVER, actual=35.0) -> None:
    await _fire(hass, EVENT_COVER_FAILED, entity_id=cover, requested=0.0, actual=actual,
                reason="not reached", attempts=2)


async def _tick(hass, entry) -> None:
    _data(hass, entry)["_minute_callbacks"]["notify"](dt_util.now())
    await hass.async_block_till_done()


class TestFailedDrive:
    async def test_a_failed_drive_reaches_the_phone(self, hass, sent):
        await _setup(hass)

        await _failed(hass)

        assert sent == [(PHONE, "Shutter Pilot", "Wohnzimmer hat 0 % nicht erreicht, steht bei 35 %.")]

    async def test_unknown_position_has_its_own_text(self, hass, sent):
        await _setup(hass)

        await _failed(hass, actual=None)

        assert sent[0][2] == "Wohnzimmer hat 0 % nicht erreicht, die Position ist unbekannt."

    async def test_switched_off_nothing_is_sent(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_ENABLED: False})

        await _failed(hass)

        assert sent == []

    async def test_off_by_default(self, hass, sent):
        entry = await _setup(hass)
        opts = dict(entry.options)
        del opts[CONF_NOTIFY_ENABLED]
        hass.config_entries.async_update_entry(entry, options=opts)
        await hass.async_block_till_done()

        await _failed(hass)

        assert sent == []

    async def test_without_a_target_nothing_is_sent(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_TARGETS: []})

        await _failed(hass)

        assert sent == []

    async def test_the_occasion_can_be_switched_off(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_FAILED: False})

        await _failed(hass)

        assert sent == []

    async def test_every_target_gets_it_with_or_without_domain(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_TARGETS: ["notify.mobile_app_handy", "mobile_app_tablet", ""]})

        await _failed(hass)

        assert sorted(s[0] for s in sent) == [PHONE, "mobile_app_tablet"]

    async def test_a_missing_service_costs_only_that_message(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_TARGETS: ["mobile_app_weg", PHONE]})

        await _failed(hass)

        assert [s[0] for s in sent] == [PHONE]

    async def test_once_per_hour_per_cover(self, hass, sent):
        await _setup(hass)

        await _failed(hass)
        await _failed(hass)
        await _failed(hass, cover=OTHER)

        assert [s[2].split(" ")[0] for s in sent] == ["Wohnzimmer", "Küche"]

    async def test_again_after_the_hour(self, hass, sent, monkeypatch):
        await _setup(hass)
        await _failed(hass)
        later = notifications.time.monotonic() + notifications.NOTIFY_THROTTLE_SECONDS + 1
        monkeypatch.setattr(notifications.time, "monotonic", lambda: later)

        await _failed(hass)

        assert len(sent) == 2


class TestQuietHours:
    async def _at(self, hour, minute=0):
        return dt_util.now().replace(hour=hour, minute=minute)

    async def test_nothing_during_quiet_hours_across_midnight(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_QUIET_FROM: "22:00", CONF_NOTIFY_QUIET_TO: "07:00"})
        with patch.object(notifications.dt_util, "now", return_value=await self._at(23, 30)):
            await _failed(hass)
        assert sent == []

    async def test_outside_quiet_hours_it_is_sent(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_QUIET_FROM: "22:00", CONF_NOTIFY_QUIET_TO: "07:00"})
        with patch.object(notifications.dt_util, "now", return_value=await self._at(7, 0)):
            await _failed(hass)
        assert len(sent) == 1

    async def test_a_quiet_message_does_not_use_up_the_hour(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_QUIET_FROM: "22:00", CONF_NOTIFY_QUIET_TO: "07:00"})
        with patch.object(notifications.dt_util, "now", return_value=await self._at(6, 59)):
            await _failed(hass)
        with patch.object(notifications.dt_util, "now", return_value=await self._at(7, 1)):
            await _failed(hass)
        assert len(sent) == 1

    async def test_the_emergency_ignores_them(self, hass, sent):
        await _setup(hass, **{CONF_NOTIFY_QUIET_FROM: "22:00", CONF_NOTIFY_QUIET_TO: "07:00"})
        with patch.object(notifications.dt_util, "now", return_value=await self._at(3, 0)):
            await _fire(hass, EVENT_EMERGENCY, active=True, since="t1", sources=["binary_sensor.rauch"],
                        failed_covers=[])
        assert sent[0][2] == "Notfallöffnung ausgelöst durch binary_sensor.rauch."

    def test_bounds(self):
        opts = {CONF_NOTIFY_QUIET_FROM: "08:00", CONF_NOTIFY_QUIET_TO: "12:00"}
        assert notifications.in_quiet_hours(opts, datetime(2026, 12, 3, 8, 0))
        assert not notifications.in_quiet_hours(opts, datetime(2026, 12, 3, 12, 0))
        assert not notifications.in_quiet_hours({CONF_NOTIFY_QUIET_FROM: "08:00"}, datetime(2026, 12, 3, 9, 0))
        assert not notifications.in_quiet_hours({**opts, CONF_NOTIFY_QUIET_TO: "08:00"}, datetime(2026, 12, 3, 8, 0))
        assert not notifications.in_quiet_hours({**opts, CONF_NOTIFY_QUIET_TO: "kaputt"}, datetime(2026, 12, 3, 9, 0))


class TestWeatherAndEmergency:
    async def test_a_protection_drive_names_its_reasons(self, hass, sent):
        await _setup(hass)

        await _fire(hass, EVENT_AWNING_RETRACTED, entity_id=COVER,
                    reasons=["wind", "rain:sensor_unavailable"], reason="x")

        assert sent[0][2] == "Wohnzimmer ist zum Schutz gefahren: Wind, Regen (Sensor ohne Wert)."

    async def test_one_message_per_emergency(self, hass, sent):
        await _setup(hass)
        for sources in (["a"], ["a", "b"]):
            await _fire(hass, EVENT_EMERGENCY, active=True, since="t1", sources=sources, failed_covers=[])
        assert len(sent) == 1

        await _fire(hass, EVENT_EMERGENCY, active=True, since="t1", sources=["a"], failed_covers=[COVER])
        assert sent[-1][2] == "Notfallöffnung: nicht geöffnet: Wohnzimmer."

        await _fire(hass, EVENT_EMERGENCY, active=False, since=None, sources=[], failed_covers=[])
        await _fire(hass, EVENT_EMERGENCY, active=True, since="t2", sources=["a"], failed_covers=[])
        assert len(sent) == 3


class TestDeadSensor:
    async def test_reported_once_when_it_goes_silent(self, hass, sent):
        entry = await _setup(hass)
        data = _data(hass, entry)
        data[AWNING_GUARD_STATE_KEY] = {COVER: {"reasons": ["wind:sensor_unavailable"]}}

        await _tick(hass, entry)
        await _tick(hass, entry)

        assert [s[2] for s in sent] == ["Wohnzimmer: Der Sensor für Wind liefert keinen Wert."]

    async def test_a_sensor_silent_for_hours_is_not_repeated(self, hass, sent, monkeypatch):
        entry = await _setup(hass)
        _data(hass, entry)[AWNING_GUARD_STATE_KEY] = {COVER: {"reasons": ["wind:sensor_unavailable"]}}
        await _tick(hass, entry)
        later = notifications.time.monotonic() + 3 * notifications.NOTIFY_THROTTLE_SECONDS
        monkeypatch.setattr(notifications.time, "monotonic", lambda: later)

        await _tick(hass, entry)

        assert len(sent) == 1

    async def test_a_flapping_sensor_stays_quiet_for_the_hour(self, hass, sent):
        entry = await _setup(hass)
        data = _data(hass, entry)
        for reasons in (["wind:sensor_unavailable"], [], ["wind:sensor_unavailable"]):
            data[AWNING_GUARD_STATE_KEY] = {COVER: {"reasons": reasons}}
            await _tick(hass, entry)
        assert len(sent) == 1

    async def test_the_frost_lock_sensor_too(self, hass, sent):
        entry = await _setup(hass)
        _data(hass, entry)[FROST_LOCK_STATE_KEY] = {OTHER: {"unreadable": True}}

        await _tick(hass, entry)

        assert sent[0][2] == "Küche: Der Sensor für Frost liefert keinen Wert."

    async def test_a_lockout_is_not_a_dead_sensor(self, hass, sent):
        entry = await _setup(hass)
        _data(hass, entry)[AWNING_GUARD_STATE_KEY] = {COVER: {"reasons": ["wind", "rain:lockout"]}}

        await _tick(hass, entry)

        assert sent == []


class TestLanguage:
    async def test_english_installation(self, hass, sent):
        await _setup(hass, language="en")
        await _failed(hass)
        assert sent[0][2] == "Wohnzimmer did not reach 0 %, it is at 35 %."

    async def test_unknown_language_falls_back_to_english(self, hass, sent):
        await _setup(hass, language="xx")
        await _failed(hass)
        assert sent[0][2].startswith("Wohnzimmer did not reach")

    async def test_norwegian_variants(self, hass, sent):
        await _setup(hass, language="no")
        await _failed(hass)
        assert "nådde ikke" in sent[0][2]

    def test_every_language_has_every_text(self):
        keys = set(notifications._TEXTS["de"])
        assert len(notifications._TEXTS) == 11
        for lang, table in notifications._TEXTS.items():
            assert set(table) == keys, lang


class TestSwitchAndPanel:
    async def test_the_switch_shows_and_writes_the_option(self, hass, sent):
        entry = await _setup(hass, **{CONF_NOTIFY_ENABLED: False})
        assert hass.states.get(SWITCH).state == "off"

        await hass.services.async_call("switch", "turn_on", {"entity_id": SWITCH}, blocking=True)
        await hass.async_block_till_done()

        assert entry.options[CONF_NOTIFY_ENABLED] is True
        assert hass.states.get(SWITCH).state == "on"
        await _failed(hass)
        assert len(sent) == 1

    async def test_the_panel_command_moves_the_switch(self, hass, sent, hass_ws_client):
        entry = await _setup(hass)
        client = await hass_ws_client(hass)

        await client.send_json({"id": 1, "type": "shutter_pilot/set_notify_enabled", "enabled": False})
        assert (await client.receive_json())["success"]
        await hass.async_block_till_done()

        assert entry.options[CONF_NOTIFY_ENABLED] is False
        assert hass.states.get(SWITCH).state == "off"

    async def test_saving_the_settings_does_not_turn_it_back(self, hass, sent, hass_ws_client):
        """The 2.46.2 bug, for notifications: the form holds an old copy."""
        entry = await _setup(hass)
        client = await hass_ws_client(hass)

        await client.send_json({
            "id": 1, "type": "shutter_pilot/save_settings",
            "settings": {CONF_NOTIFY_ENABLED: False, CONF_NOTIFY_TARGETS: ["mobile_app_tablet"]},
        })
        assert (await client.receive_json())["success"]
        await hass.async_block_till_done()

        assert entry.options[CONF_NOTIFY_ENABLED] is True
        assert entry.options[CONF_NOTIFY_TARGETS] == ["mobile_app_tablet"]

    async def test_the_test_button_uses_the_targets_of_the_form(self, hass, sent, hass_ws_client):
        await _setup(hass, **{CONF_NOTIFY_ENABLED: False, CONF_NOTIFY_TARGETS: []})
        client = await hass_ws_client(hass)

        await client.send_json({"id": 1, "type": "shutter_pilot/notify_test",
                                "targets": ["notify.mobile_app_tablet", "mobile_app_weg"]})
        reply = await client.receive_json()

        assert reply["result"] == {"sent": 1}
        assert sent == [("mobile_app_tablet", "Shutter Pilot",
                         "Testnachricht: Die Benachrichtigungen funktionieren.")]

    async def test_the_commands_are_admin_only(self, hass, sent, hass_ws_client, hass_read_only_access_token):
        await _setup(hass)
        client = await hass_ws_client(hass, hass_read_only_access_token)

        for n, msg in enumerate(({"type": "shutter_pilot/set_notify_enabled", "enabled": False},
                                 {"type": "shutter_pilot/notify_test", "targets": [PHONE]}), start=1):
            await client.send_json({"id": n, **msg})
            reply = await client.receive_json()
            assert not reply["success"]
            assert reply["error"]["code"] == "unauthorized"
        assert sent == []
