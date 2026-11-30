"""Schliesst der Zeitplan waehrend des Sichtschutzes, bleiben die Lamellen.

Claus (simon42 #280): Sichtschutz-Lamellen 60 %, "geschlossen" 90 % (nachts
offen zum Rausschauen). Die Abendfahrt stellte die Lamellen auf, obwohl der
Sichtschutz noch an war. Die Hoehe faehrt weiter, der Winkel des Schliessens
wird erst beim Ende des Sichtschutzes nachgeholt.
"""

from __future__ import annotations

import time

from custom_components.shutter_pilot.const import (
    AREA_MODE_BRIGHTNESS,
    CONF_AREA_BRIGHTNESS_DOWN_THRESHOLD,
    CONF_AREA_BRIGHTNESS_SENSOR,
    CONF_AREA_BRIGHTNESS_UP_THRESHOLD,
    CONF_AREA_W_DOWN_FROM,
    CONF_AREA_W_DOWN_TO,
    CONF_AREA_W_UP_FROM,
    CONF_AREA_W_UP_TO,
    CONF_AREA_WE_DOWN_FROM,
    CONF_AREA_WE_DOWN_TO,
    CONF_AREA_WE_UP_FROM,
    CONF_AREA_WE_UP_TO,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_KEEP_POSITION_PRIVACY,
    CONF_TILT_PRIVACY,
    CONF_WINDOW_ENTITY_ID,
)
from tests.test_privacy import (  # noqa: F401 - fixtures
    COVER,
    _area,
    _fast,
    _positions,
    _set,
    _setup,
    calls,
)
from tests.test_privacy_superseded import (
    LUX,
    _claus,
    _clear,
    _close,
    _evening,
    _tilts,
)

WINDOW = "binary_sensor.fenster"


def _raff(**extra) -> dict:
    return _claus(**{CONF_KEEP_POSITION_PRIVACY: True, **extra})


async def _prepare(hass, calls_, shutter=None):
    entry, data = await _setup(hass, shutter=shutter or _raff(), position=62)
    await _set(hass, "on")
    _clear(calls_)
    return entry, data


async def _scheduled_close(hass, data) -> None:
    await _evening(hass, data)
    # Der Testtag beginnt von vorn und stellt auch eine Morgenfahrt zurueck.
    data.get("_privacy_missed_up", set()).discard(COVER)


class TestSchedule:
    async def test_the_height_closes_the_slats_stay(self, hass, calls):
        _, data = await _prepare(hass, calls)

        await _scheduled_close(hass, data)

        assert 0 in _positions(calls)
        assert 90 not in _tilts(calls)
        assert _tilts(calls)[-1] == 20

    async def test_the_closing_angle_comes_when_privacy_ends(self, hass, calls):
        _, data = await _prepare(hass, calls)
        await _scheduled_close(hass, data)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        assert _tilts(calls) == [90]

    async def test_also_when_privacy_has_its_own_height(self, hass, calls):
        _, data = await _prepare(hass, calls, shutter=_claus())
        await _scheduled_close(hass, data)
        assert 90 not in _tilts(calls)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        assert _tilts(calls) == [90]

    async def test_without_a_privacy_angle_the_close_sets_its_own(self, hass, calls):
        shutter = _claus()
        del shutter[CONF_TILT_PRIVACY]
        shutter["keep_tilt_privacy"] = True
        _, data = await _prepare(hass, calls, shutter=shutter)

        await _scheduled_close(hass, data)

        assert _tilts(calls)[-1] == 90

    async def test_slats_moved_by_hand_before_the_close_do_not_hold(
        self, hass, calls
    ):
        _, data = await _prepare(hass, calls)
        data.setdefault("_hand_moved_at", {})[COVER] = time.monotonic() + 1

        await _scheduled_close(hass, data)

        assert _tilts(calls)[-1] == 90

    async def test_a_hand_move_after_the_close_wins(self, hass, calls):
        _, data = await _prepare(hass, calls)
        await _scheduled_close(hass, data)
        _clear(calls)
        data.setdefault("_hand_moved_at", {})[COVER] = time.monotonic() + 1

        await _set(hass, "off")

        assert _positions(calls) == []
        assert _tilts(calls) == []

    async def test_a_service_after_the_close_is_the_newer_wish(self, hass, calls):
        _, data = await _prepare(hass, calls)
        await _scheduled_close(hass, data)
        await _close(hass, calls)

        await _set(hass, "off")

        assert _tilts(calls) == []

    async def test_a_service_close_uses_the_closing_angle(self, hass, calls):
        """Ausdruecklich verlangt, also ohne Zurueckhalten."""
        await _prepare(hass, calls)

        await hass.services.async_call(
            "shutter_pilot", "close_group", {}, blocking=True
        )
        await hass.async_block_till_done()

        assert _tilts(calls)[-1] == 90


class TestBrightness:
    async def test_the_brightness_close_holds_the_slats_too(self, hass, calls):
        area = _area(
            **{
                "mode": AREA_MODE_BRIGHTNESS,
                CONF_AREA_BRIGHTNESS_SENSOR: LUX,
                CONF_AREA_BRIGHTNESS_DOWN_THRESHOLD: 30,
                CONF_AREA_BRIGHTNESS_UP_THRESHOLD: 50,
                CONF_AREA_W_UP_FROM: "00:00",
                CONF_AREA_W_UP_TO: "00:00",
                CONF_AREA_WE_UP_FROM: "00:00",
                CONF_AREA_WE_UP_TO: "00:00",
                CONF_AREA_W_DOWN_FROM: "00:00",
                CONF_AREA_W_DOWN_TO: "23:59",
                CONF_AREA_WE_DOWN_FROM: "00:00",
                CONF_AREA_WE_DOWN_TO: "23:59",
            }
        )
        hass.states.async_set(LUX, "40")
        await _setup(hass, shutter=_raff(), area=area, position=62)
        await _set(hass, "on")
        _clear(calls)

        hass.states.async_set(LUX, "5")
        await hass.async_block_till_done()
        assert _positions(calls) == [0]
        assert 90 not in _tilts(calls)
        _clear(calls)

        await _set(hass, "off")

        assert _tilts(calls) == [90]


class TestWaitingForTheWindow:
    async def test_the_caught_up_close_holds_the_slats(self, hass, calls):
        hass.states.async_set(WINDOW, "off")
        shutter = _raff(
            **{CONF_WINDOW_ENTITY_ID: WINDOW, CONF_DRIVE_AFTER_CLOSE: True}
        )
        _, data = await _prepare(hass, calls, shutter=shutter)
        hass.states.async_set(WINDOW, "on")
        await hass.async_block_till_done()
        await _scheduled_close(hass, data)
        _clear(calls)

        hass.states.async_set(WINDOW, "off")
        await hass.async_block_till_done()
        assert 0 in _positions(calls)
        assert 90 not in _tilts(calls)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        assert _tilts(calls) == [90]


class TestSecondStageAfterTheClose:
    async def test_the_closing_angle_survives_it(self, hass, calls):
        shutter = _raff(
            privacy2_entity="binary_sensor.bad",
            position_privacy2=0,
            tilt_privacy2=40,
        )
        hass.states.async_set("binary_sensor.bad", "off")
        _, data = await _prepare(hass, calls, shutter=shutter)
        await _scheduled_close(hass, data)
        hass.states.async_set("binary_sensor.bad", "on")
        await hass.async_block_till_done()
        hass.states.async_set("binary_sensor.bad", "off")
        await hass.async_block_till_done()
        _clear(calls)

        await _set(hass, "off")

        assert _tilts(calls)[-1] == 90
