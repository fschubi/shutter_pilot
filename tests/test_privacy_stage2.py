"""Zweite Sichtschutz-Stufe (Claus, simon42 #276).

Bad: Licht an dreht nur die Lamellen zu, Baden oder Duschen faehrt den
Raffstore ganz herunter. Die zweite Entitaet hat Vorrang; geht sie aus,
gilt wieder die erste, samt der urspruenglichen Hoehe.
"""

from __future__ import annotations

from custom_components.shutter_pilot.const import (
    CONF_KEEP_POSITION_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY2,
    CONF_POSITION_PRIVACY2,
    CONF_PRIVACY2_ENTITY,
    CONF_PRIVACY2_INVERT,
    CONF_PRIVACY_ENTITY,
    CONF_TILT_ENABLED,
    CONF_TILT_PRIVACY,
    CONF_TILT_PRIVACY2,
    DOMAIN,
)
from tests.test_privacy import (  # noqa: F401 - fixtures
    COVER,
    OCC,
    SHUTTER,
    _fast,
    _positions,
    _set,
    _setup,
    _tilts,
    calls,
)

BATH = "binary_sensor.baden"


def _bad(**extra) -> dict:
    return {
        **SHUTTER,
        CONF_TILT_ENABLED: True,
        CONF_KEEP_POSITION_PRIVACY: True,
        CONF_TILT_PRIVACY: 20,
        CONF_PRIVACY2_ENTITY: BATH,
        CONF_TILT_PRIVACY2: 0,
        **extra,
    }


async def _bath(hass, state: str) -> None:
    hass.states.async_set(BATH, state)
    await hass.async_block_till_done()


async def _prepare(hass, shutter=None, position=60):
    hass.states.async_set(BATH, "off")
    return await _setup(hass, shutter=shutter or _bad(), position=position)


def _clear(calls_) -> None:
    calls_["pos"].clear()
    calls_["tilt"].clear()


class TestSecondStage:
    async def test_claus_bathroom_from_start_to_end(self, hass, calls):
        await _prepare(hass)

        await _set(hass, "on")
        assert _positions(calls) == [], "Licht: Hoehe bleibt"
        assert _tilts(calls) == [20]
        _clear(calls)

        await _bath(hass, "on")
        assert _positions(calls) == [0], "Baden: ganz runter"
        assert _tilts(calls) == [0]
        _clear(calls)

        await _bath(hass, "off")
        assert _positions(calls) == [60], "zurueck auf die urspruengliche Hoehe"
        assert _tilts(calls) == [20]
        _clear(calls)

        await _set(hass, "off")
        assert _positions(calls) == []
        assert _tilts(calls) == [50], "der Winkel von vorher"

    async def test_it_works_without_the_first_stage(self, hass, calls):
        shutter = _bad()
        del shutter[CONF_PRIVACY_ENTITY]
        await _prepare(hass, shutter=shutter)

        await _bath(hass, "on")
        await _bath(hass, "off")

        assert _positions(calls) == [0, 60]

    async def test_it_outranks_a_first_stage_that_comes_later(self, hass, calls):
        await _prepare(hass)
        await _bath(hass, "on")
        _clear(calls)

        await _set(hass, "on")

        assert _positions(calls) == []
        assert _tilts(calls) == []

    async def test_both_off_at_once_restores(self, hass, calls):
        await _prepare(hass)
        await _set(hass, "on")
        await _bath(hass, "on")
        hass.states.async_set(OCC, "off")
        _clear(calls)

        await _bath(hass, "off")

        assert _positions(calls)[-1] == 60

    async def test_inverted(self, hass, calls):
        hass.states.async_set(BATH, "on")
        await _setup(hass, shutter=_bad(**{CONF_PRIVACY2_INVERT: True}), position=60)
        await _bath(hass, "off")
        assert _positions(calls) == [0]

    async def test_first_stage_keeps_the_angle_so_the_old_one_returns(
        self, hass, calls
    ):
        shutter = _bad(**{"keep_tilt_privacy": True})
        await _prepare(hass, shutter=shutter)
        await _set(hass, "on")
        await _bath(hass, "on")
        _clear(calls)

        await _bath(hass, "off")

        assert _tilts(calls) == [50]

    async def test_the_height_can_be_kept(self, hass, calls):
        await _prepare(hass, shutter=_bad(**{CONF_KEEP_POSITION_PRIVACY2: True}))
        await _bath(hass, "on")
        assert _positions(calls) == []
        assert _tilts(calls) == [0]

    async def test_a_morning_drive_is_held_by_the_second_alone(self, hass, calls):
        from tests.test_privacy import _morning  # noqa: PLC0415

        _, data = await _prepare(
            hass, shutter=_bad(**{CONF_POSITION_PRIVACY2: 10}), position=0
        )
        await _bath(hass, "on")
        _clear(calls)
        data.get("covers_driven_up", set()).clear()

        await _morning(hass, data)

        assert 100 not in _positions(calls)
        assert COVER in data["_privacy_missed_up"]


class TestSecondStageAfterNewerDecisions:
    async def _close(self, hass, calls_) -> None:
        await hass.services.async_call(DOMAIN, "close_group", {}, blocking=True)
        await hass.async_block_till_done()
        _clear(calls_)

    async def test_switched_on_after_the_close_it_still_drives(self, hass, calls):
        await _prepare(hass, shutter=_bad(**{CONF_POSITION_PRIVACY2: 15}))
        await _set(hass, "on")
        await self._close(hass, calls)

        await _bath(hass, "on")

        assert _positions(calls) == [15]

    async def test_and_returns_to_where_the_close_left_it(self, hass, calls):
        await _prepare(hass, shutter=_bad(**{CONF_POSITION_PRIVACY2: 15}))
        await _set(hass, "on")
        await self._close(hass, calls)
        await _bath(hass, "on")
        _clear(calls)

        await _bath(hass, "off")
        await _set(hass, "off")

        assert _positions(calls)[0] == 0, "geschlossen, nicht die 60 von vorher"
        assert 60 not in _positions(calls)

    async def test_a_close_during_the_second_stage_is_final(self, hass, calls):
        await _prepare(hass)
        await _set(hass, "on")
        await _bath(hass, "on")
        await self._close(hass, calls)

        await _bath(hass, "off")
        await _set(hass, "off")

        assert _positions(calls) == []
        assert _tilts(calls) == []
