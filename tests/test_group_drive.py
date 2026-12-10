"""Gruppenfahrt im Backend (mameier1234, GitHub #38).

Die Knöpfe „Alle hoch" zählten die Verzögerung im Browser: Seite zu, Schluss
nach vier von siebzehn; ein zweiter Klick lief daneben; „Stop" erreichte die
Wartenden nicht."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from homeassistant.core import Context
from pytest_homeassistant_custom_component.common import MockConfigEntry, MockUser

from custom_components.shutter_pilot import _ws_get_status, _ws_group_drive, group_drive, services
from custom_components.shutter_pilot.const import DOMAIN

A, B, C = "cover.a", "cover.b", "cover.c"


class Gate:
    """Ersetzt asyncio.sleep: jede Wartezeit hält, bis der Test sie freigibt."""

    def __init__(self) -> None:
        self.waits: list[float] = []
        self._open: list[asyncio.Event] = []

    async def sleep(self, seconds):
        self.waits.append(seconds)
        event = asyncio.Event()
        self._open.append(event)
        await event.wait()

    def release(self) -> None:
        events, self._open = self._open, []
        for e in events:
            e.set()


@pytest.fixture
def gate(monkeypatch):
    g = Gate()
    fake = SimpleNamespace(**{k: getattr(asyncio, k) for k in ("gather", "Task")}, sleep=g.sleep)
    monkeypatch.setattr(group_drive, "asyncio", fake)
    monkeypatch.setattr(services, "asyncio", SimpleNamespace(sleep=g.sleep))
    return g


@pytest.fixture
def calls(hass):
    out: list[tuple] = []

    def _reg(name):
        async def _h(call):
            extra = call.data.get("position", call.data.get("tilt_position"))
            eid = call.data["entity_id"]
            eid = eid[0] if isinstance(eid, list) else eid
            out.append((name, eid, extra))
            _h_context.append(call.context)

        hass.services.async_register("cover", name, _h)

    _h_context: list[Context] = []
    for n in ("open_cover", "close_cover", "stop_cover", "set_cover_position", "set_cover_tilt_position"):
        _reg(n)
    out_ctx = _h_context
    return SimpleNamespace(sent=out, contexts=out_ctx)


def _sh(cover, up="a", down="a", **extra):
    return {"cover_entity_id": cover, "area_up_id": up, "area_down_id": down, **extra}


async def _setup(hass, shutters=None, areas=None, **options):
    for cover in (A, B, C):
        hass.states.async_set(cover, "open", {"current_position": 50, "supported_features": 255})
    hass.states.async_set("sun.sun", "above_horizon", {"elevation": 30.0, "azimuth": 180.0})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Shutter Pilot",
        options={
            "areas": areas or [{"id": "a", "name": "A", "mode": "none", "drive_delay": 10}],
            "shutters": shutters or [_sh(A), _sh(B), _sh(C)],
            **options,
        },
    )
    entry.add_to_hass(hass)
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def _settle(hass):
    for _ in range(5):
        await asyncio.sleep(0)
    await hass.async_block_till_done()


async def _press(hass, action, covers, context=None) -> dict:
    got: dict = {}
    connection = SimpleNamespace(
        send_result=lambda _id, r: got.update(r),
        send_error=lambda _id, code, text: got.update(error=code),
        context=lambda _msg: context or Context(),
    )
    _ws_group_drive(hass, connection, {"id": 1, "action": action, "covers": covers})
    await _settle(hass)
    return got


def _status(hass) -> dict:
    got: dict = {}
    _ws_get_status(hass, SimpleNamespace(send_result=lambda _id, r: got.update(r)), {"id": 1})
    return got


async def _next(hass, gate):
    gate.release()
    await _settle(hass)


async def test_the_whole_group_one_after_the_other(hass, calls, gate):
    await _setup(hass)
    assert await _press(hass, "open", [A, B, C]) == {"covers": 3}
    assert calls.sent == [("open_cover", A, None)]
    assert _status(hass)["group_runs"][0]["waiting"] == [B, C]
    await _next(hass, gate)
    await _next(hass, gate)
    assert [c[1] for c in calls.sent] == [A, B, C]
    assert gate.waits == [10.0, 10.0]
    assert _status(hass)["group_runs"] == []


async def test_stop_reaches_those_still_waiting(hass, calls, gate):
    await _setup(hass, min_drive_gap=0)
    await _press(hass, "open", [A, B, C])
    await _press(hass, "stop", [A, B, C])
    await _next(hass, gate)
    assert [c for c in calls.sent if c[0] == "open_cover"] == [("open_cover", A, None)]
    assert {c[1] for c in calls.sent if c[0] == "stop_cover"} == {A, B, C}


async def test_a_second_click_replaces_the_first(hass, calls, gate):
    await _setup(hass)
    await _press(hass, "open", [A, B, C])
    await _press(hass, "open", [A, B, C])
    for _ in range(3):
        await _next(hass, gate)
    assert [c[1] for c in calls.sent].count(B) == 1
    assert [c[1] for c in calls.sent].count(C) == 1


async def test_another_area_keeps_its_queue(hass, calls, gate):
    await _setup(hass)
    await _press(hass, "open", [A, B])
    await _press(hass, "close", [C])
    await _next(hass, gate)
    assert ("open_cover", B, None) in calls.sent
    assert ("close_cover", C, None) in calls.sent


async def test_a_row_button_takes_its_cover_out(hass, calls, gate):
    await _setup(hass)
    await _press(hass, "open", [A, B, C])
    await _press(hass, "drop", [B])
    await _next(hass, gate)
    await _next(hass, gate)
    assert [c[1] for c in calls.sent] == [A, C]


async def test_stop_survives_a_save_in_the_panel(hass, calls, gate):
    """Speichern baut die Laufzeitdaten neu, die laufende Fahrt bleibt erreichbar."""
    entry = await _setup(hass)
    await _press(hass, "open", [A, B, C])
    with patch("custom_components.shutter_pilot._async_register_panel", return_value=None):
        assert await hass.config_entries.async_reload(entry.entry_id)
    await _press(hass, "stop", [A, B, C])
    await _next(hass, gate)
    assert [c for c in calls.sent if c[0] == "open_cover"] == [("open_cover", A, None)]


async def test_without_delay_all_start_at_once(hass, calls, gate):
    """Ein Antrieb, der erst bei Ankunft antwortet, darf die anderen nicht aufhalten."""
    await _setup(hass, areas=[{"id": "a", "name": "A", "mode": "none", "drive_delay": 0}])
    hold = asyncio.Event()
    started: list[str] = []

    async def _slow(call):
        started.append(call.data["entity_id"])
        await hold.wait()

    hass.services.async_register("cover", "open_cover", _slow)
    await_press = hass.async_create_task(_press(hass, "open", [A, B, C]))
    for _ in range(20):
        await asyncio.sleep(0)
    assert len(started) == 3
    hold.set()
    await await_press
    assert gate.waits == []


@pytest.mark.parametrize(
    ("action", "up", "down", "gap", "expected"),
    [
        ("close", "b", "b", 5, [5.0]),  # das Größere gewinnt
        ("close", "c", "c", 0, []),
        ("close", "d", "d", 0, [10.0]),  # kein Wert gespeichert: Vorgabe
        ("stop", "b", "b", 0, []),  # Stop wartet nicht auf den Bereich
        ("stop", "b", "b", 1, [1.0]),
        ("open", "b", "c", 0, [3.0]),  # Hoch fragt den Hoch-Bereich
        ("close", "b", "c", 0, []),
    ],
)
async def test_which_delay_counts(hass, calls, gate, action, up, down, gap, expected):
    await _setup(
        hass,
        shutters=[_sh(A, up, down), _sh(B, up, down)],
        areas=[
            {"id": "b", "name": "B", "mode": "none", "drive_delay": 3},
            {"id": "c", "name": "C", "mode": "none", "drive_delay": 0},
            {"id": "d", "name": "D", "mode": "none"},
        ],
        min_drive_gap=gap,
    )
    await _press(hass, action, [A, B])
    await _next(hass, gate)
    assert gate.waits == expected
    assert [c[1] for c in calls.sent] == [A, B]


async def test_a_shutter_taken_out_of_the_automation_stays(hass, calls, gate):
    await _setup(hass, shutters=[_sh(A, automation_enabled=False), _sh(C)])
    await _press(hass, "open", [A, C])
    assert calls.sent == [("open_cover", C, None)]


async def test_sun_leaves_out_who_takes_no_part_and_asks_the_real_target(hass, calls, gate):
    await _setup(
        hass,
        shutters=[
            _sh(A, shading_enabled=False),
            _sh(B, position_sun_protect=50, position_sun_protect_alt=20),
        ],
        areas=[{
            "id": "a", "name": "A", "mode": "none", "drive_delay": 0,
            "sun_cond_sp_alt_entity": "input_boolean.heiss",
        }],
    )
    hass.states.async_set("input_boolean.heiss", "on")
    await _press(hass, "sun", [A, B])
    assert calls.sent == [("set_cover_position", B, 20)]


async def test_sun_with_slats_and_height_unchanged(hass, calls, gate):
    await _setup(
        hass,
        shutters=[_sh(A, tilt_enabled=True, tilt_sun_protect=35, position_sun_protect=40,
                      keep_position_sun_protect=True)],
    )
    await _press(hass, "sun", [A])
    assert calls.sent == [("set_cover_tilt_position", A, 35)]


async def test_vent_uses_the_tilted_window_position(hass, calls, gate):
    await _setup(hass, shutters=[_sh(A, position_when_window_tilted=35)])
    await _press(hass, "vent", [A])
    assert calls.sent == [("set_cover_position", A, 35)]


async def test_the_lock_protection_is_asked_at_the_drive(hass, calls, gate):
    """Die Terrassentür geht auf, während der Rollladen noch wartet."""
    await _setup(
        hass,
        shutters=[_sh(A), _sh(B, lock_protection=True, min_position_when_open=40,
                              window_entity_id="binary_sensor.tuer")],
    )
    hass.states.async_set("binary_sensor.tuer", "off")
    await _press(hass, "close", [A, B])
    hass.states.async_set("binary_sensor.tuer", "on")
    await _next(hass, gate)
    assert calls.sent == [("close_cover", A, None), ("set_cover_position", B, 40)]


async def test_a_barred_awning_does_not_extend_but_comes_in(hass, calls, gate):
    entry = await _setup(hass, shutters=[_sh(A, device_kind="awning", position_closed=0)])
    with patch("custom_components.shutter_pilot.awning_guard.is_barred", return_value=True):
        await _press(hass, "open", [A])
        assert calls.sent == []
        await _press(hass, "close", [A])
    assert calls.sent == [("close_cover", A, None)]
    assert entry


async def test_one_failing_cover_does_not_stop_the_rest(hass, calls, gate):
    await _setup(hass)

    async def _fail(call):
        if call.data["entity_id"] == A:
            raise RuntimeError("weg")
        calls.sent.append(("open_cover", call.data["entity_id"], None))

    hass.services.async_register("cover", "open_cover", _fail)
    await _press(hass, "open", [A, B])
    await _next(hass, gate)
    assert calls.sent == [("open_cover", B, None)]


async def test_the_drive_runs_in_the_name_of_the_user(hass, calls, gate):
    """Daran prüft Home Assistant die Rechte je Rollladen."""
    user = MockUser(id="kind").add_to_hass(hass)
    await _setup(hass)
    await _press(hass, "open", [A], Context(user_id=user.id))
    assert calls.contexts[0].user_id == "kind"


async def test_foreign_covers_are_ignored(hass, calls, gate):
    await _setup(hass)
    assert await _press(hass, "open", ["cover.nachbar", "lock.tuer"]) == {"covers": 0}
    assert calls.sent == []


async def test_stop_group_service_ends_a_running_open_group(hass, calls, gate):
    """Auch der Dienst: „Stop" im ersten Bereich erreicht den zweiten."""
    await _setup(
        hass,
        shutters=[_sh(A), _sh(B), _sh(C, "b", "b")],
        areas=[
            {"id": "a", "name": "A", "mode": "none", "drive_delay": 10},
            {"id": "b", "name": "B", "mode": "none", "drive_delay": 10},
        ],
    )
    running = hass.async_create_background_task(
        hass.services.async_call(DOMAIN, "open_group", {}, blocking=True), "open"
    )
    for _ in range(50):
        await asyncio.sleep(0)
    assert [c[1] for c in calls.sent] == [A]
    await hass.services.async_call(DOMAIN, "stop_group", {}, blocking=True)
    gate.release()
    await running
    assert [c[1] for c in calls.sent if c[0] == "set_cover_position"] == [A]
    assert _status(hass)["group_runs"] == []
