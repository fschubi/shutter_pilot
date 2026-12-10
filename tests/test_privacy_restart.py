"""Sichtschutz über einen Neustart hinweg (Claus, simon42 #300).

Licht an, Lamellen auf 60 %, Home Assistant startet neu, Licht aus: die Lamellen
blieben auf 60 %, und beim nächsten Mal galten die 60 % als Ausgangsstellung.
Der Rückfahrpunkt stand nur im Arbeitsspeicher - auch ein Speichern im Panel
verlor ihn."""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.shutter_pilot import cover_tracker
from custom_components.shutter_pilot.const import DOMAIN
from custom_components.shutter_pilot.position_store import RECORD_PRIVACY, get_position_store

COVER = "cover.schlafen"
LIGHT = "binary_sensor.sichtschutz"

SHUTTER = {
    "cover_entity_id": COVER,
    "area_up_id": "a",
    "area_down_id": "a",
    "position_open": 100,
    "position_closed": 0,
    "tilt_enabled": True,
    "tilt_open": 0,
    "tilt_closed": 95,
    "privacy_entity": LIGHT,
    "keep_position_privacy": True,
    "tilt_privacy": 60,
}
AREA = {"id": "a", "name": "A", "mode": "time", "time_up": "07:00", "time_down": "19:00", "drive_delay": 0}


@pytest.fixture(autouse=True)
def _quiet(monkeypatch):
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_DELAY_SEC", 0)
    monkeypatch.setattr(cover_tracker, "STARTUP_RESTORE_RETRY_SEC", 0)
    monkeypatch.setattr(
        "custom_components.shutter_pilot.async_track_time_change", lambda *a, **k: (lambda: None)
    )


@pytest.fixture
def sent(hass):
    """Ein Raffstore, der Höhe und Lamellen meldet wie befohlen."""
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


def _report(hass, position=0, tilt=95):
    hass.states.async_set(
        COVER, "open",
        {"current_position": position, "current_tilt_position": tilt, "supported_features": 255},
    )


async def _setup(hass, **extra):
    _report(hass)
    hass.states.async_set(LIGHT, "off")
    hass.states.async_set("sun.sun", "below_horizon", {"elevation": -20.0, "azimuth": 300.0})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Shutter Pilot",
        options={"areas": [dict(AREA)], "shutters": [{**SHUTTER, **extra}]},
    )
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def _light(hass, state):
    hass.states.async_set(LIGHT, state)
    await hass.async_block_till_done()


async def _tick(hass, entry, name="privacy", when=None):
    hass.data[DOMAIN][entry.entry_id]["_minute_callbacks"][name](when or dt_util.now())
    await hass.async_block_till_done()


async def _restart(hass, entry, *, light="on", gone=()):
    """Entladen, Entitäten weg, neu laden - wie ein Neustart sie sieht."""
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
        # Auch der Speicher im Arbeitsspeicher ist weg, nur die Platte bleibt.
        hass.states.async_set(LIGHT, "unavailable" if LIGHT in gone else light)
        if COVER in gone:
            hass.states.async_set(COVER, "unavailable")
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()


async def test_the_slats_go_back_after_a_restart(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    assert sent == [("tilt", 60)]
    await _restart(hass, entry)
    assert sent == [("tilt", 60)], "der Neustart selbst bewegt nichts"
    await _light(hass, "off")
    assert sent == [("tilt", 60), ("tilt", 95)]


async def test_the_next_privacy_moves_again(hass, sent):
    """Claus: danach bewegte sich beim nächsten Sichtschutz nichts mehr."""
    entry = await _setup(hass)
    await _light(hass, "on")
    await _restart(hass, entry)
    await _light(hass, "off")
    sent.clear()
    await _light(hass, "on")
    await _light(hass, "off")
    assert sent == [("tilt", 60), ("tilt", 95)]


async def test_privacy_over_during_the_restart(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    await _restart(hass, entry, light="off")
    assert sent[-1] == ("tilt", 95)


async def test_a_template_sensor_that_is_late_does_not_end_it(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    await _restart(hass, entry, gone=(LIGHT,))
    await _tick(hass, entry)
    assert sent == [("tilt", 60)]
    await _light(hass, "on")
    await _light(hass, "off")
    assert sent == [("tilt", 60), ("tilt", 95)]


async def test_a_sensor_that_stays_dead_ends_it_after_the_grace(hass, sent, monkeypatch):
    from custom_components.shutter_pilot import privacy

    entry = await _setup(hass)
    await _light(hass, "on")
    monkeypatch.setattr(privacy, "RESTORE_GRACE_SEC", -1.0)
    await _restart(hass, entry, gone=(LIGHT,))
    assert sent[-1] == ("tilt", 95)


async def test_the_return_waits_for_a_cover_that_is_not_back_yet(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    await _restart(hass, entry, light="off", gone=(COVER,))
    assert sent == [("tilt", 60)]
    _report(hass, 0, 60)
    await hass.async_block_till_done()
    await _tick(hass, entry)
    assert sent[-1] == ("tilt", 95)


async def test_the_first_report_after_a_restart_is_no_hand_drive(hass, sent):
    """Der Antrieb meldet sich nach dem Start zum ersten Mal, unbewegt."""
    entry = await _setup(hass, keep_position_privacy=False, position_privacy=30)
    _report(hass, 100, 0)
    await hass.async_block_till_done()
    await _light(hass, "on")
    store = get_position_store(hass, entry.entry_id)
    assert store.get_source_sync(COVER) == "automation"
    await _restart(hass, entry, gone=(COVER,))
    _report(hass, 30, 60)
    await hass.async_block_till_done()
    assert get_position_store(hass, entry.entry_id).get_source_sync(COVER) == "automation"
    await _light(hass, "off")
    assert ("pos", 100) in sent


async def test_the_first_report_of_an_unknown_cover_is_no_hand_drive(hass, sent):
    """Nur Lamellen gefahren: der Speicher kennt den Rollladen noch nicht."""
    entry = await _setup(hass)
    await _light(hass, "on")
    store = get_position_store(hass, entry.entry_id)
    (await store.async_load()).clear()
    await store.async_save()
    await _restart(hass, entry, gone=(COVER,))
    get_position_store(hass, entry.entry_id)._covers.clear()
    _report(hass, 0, 60)
    await hass.async_block_till_done()
    assert get_position_store(hass, entry.entry_id).get_source_sync(COVER) == "automation"
    await _light(hass, "off")
    assert sent[-1] == ("tilt", 95)


async def test_a_hand_move_before_the_restart_still_wins(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    hass.data[DOMAIN][entry.entry_id].setdefault("_hand_moved_at", {})[COVER] = 10**12
    await _tick(hass, entry)
    await _restart(hass, entry)
    await _light(hass, "off")
    assert sent == [("tilt", 60)]


async def test_an_evening_close_before_the_restart_keeps_its_slats(hass, sent):
    """Zu gefahren während des Sichtschutzes: danach der Winkel der Abendfahrt."""
    entry = await _setup(hass, tilt_closed=90)
    _report(hass, 100, 0)
    await hass.async_block_till_done()
    await _light(hass, "on")
    when = (dt_util.now() + timedelta(days=1)).replace(hour=19, minute=0, second=0, microsecond=0)
    # Nur die Abendfahrt: der Morgen gilt als schon gelaufen.
    hass.data[DOMAIN][entry.entry_id]["_scheduler_fired"]["up_a"] = when.date()
    await _tick(hass, entry, "scheduler", when)
    assert sent[-2:] == [("pos", 0), ("tilt", 60)]
    await _tick(hass, entry)
    await _restart(hass, entry)
    await _light(hass, "off")
    assert sent[-1] == ("tilt", 90)
    assert ("pos", 100) not in sent


async def test_a_held_morning_is_made_up_after_the_restart(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    when = (dt_util.now() + timedelta(days=1)).replace(hour=7, minute=0, second=0, microsecond=0)
    await _tick(hass, entry, "scheduler", when)
    assert ("pos", 100) not in sent
    await _tick(hass, entry)
    await _restart(hass, entry)
    await _light(hass, "off")
    assert ("pos", 100) in sent


async def test_nothing_is_left_on_disk(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    store = get_position_store(hass, entry.entry_id)
    assert COVER in await store.async_get_records(RECORD_PRIVACY)
    await _light(hass, "off")
    assert await store.async_get_records(RECORD_PRIVACY) == {}


async def test_a_removed_entity_clears_the_record(hass, sent):
    entry = await _setup(hass)
    await _light(hass, "on")
    hass.config_entries.async_update_entry(
        entry, options={"areas": [dict(AREA)], "shutters": [{**SHUTTER, "privacy_entity": ""}]}
    )
    await hass.async_block_till_done()
    store = get_position_store(hass, entry.entry_id)
    assert await store.async_get_records(RECORD_PRIVACY) == {}
