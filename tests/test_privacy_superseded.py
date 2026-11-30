"""Was waehrend des Sichtschutzes entschieden wird, gilt auch danach.

Claus (simon42 #276): Sichtschutz und "geschlossen" waren beide 0 %. Die
Abendfahrt war damit an der Hoehe nicht zu erkennen, und beim Ausschalten fuhr
der Raffstore auf die Stellung von vor dem Sichtschutz zurueck - fuer die ganze
Nacht. Seither wird die neuere Entscheidung ausdruecklich vorgemerkt.
"""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_mock_service

from custom_components.shutter_pilot import awning_guard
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
    CONF_FROST_LOCK,
    CONF_KEEP_POSITION_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY_SUN,
    CONF_POSITION_CLOSED,
    CONF_POSITION_OPEN,
    CONF_POSITION_PRIVACY,
    CONF_TILT_CLOSED,
    CONF_TILT_ENABLED,
    CONF_TILT_PRIVACY,
    CONF_WINDOW_ENTITY_ID,
    DOMAIN,
    ROLE_CLOSED,
    ROLE_OPEN,
)
from custom_components.shutter_pilot.helpers import (
    note_privacy_missed_up,
    note_privacy_superseded,
)
from tests.test_privacy import (  # noqa: F401 - fixtures
    COVER,
    SHUTTER,
    SUN_AREA,
    _area,
    _fast,
    _positions,
    _set,
    _setup,
    _sun,
    _tilts,
    _tv,
    calls,
)

LUX = "sensor.lux"


def _claus(**extra) -> dict:
    """Sichtschutz und "geschlossen" auf derselben Hoehe."""
    return {
        **SHUTTER,
        CONF_POSITION_OPEN: 60,
        CONF_POSITION_CLOSED: 0,
        CONF_POSITION_PRIVACY: 0,
        CONF_TILT_ENABLED: True,
        CONF_TILT_CLOSED: 90,
        CONF_TILT_PRIVACY: 20,
        **extra,
    }


def _clear(calls_) -> None:
    calls_["pos"].clear()
    calls_["tilt"].clear()


async def _close(hass, calls_) -> None:
    await hass.services.async_call(DOMAIN, "close_group", {}, blocking=True)
    await hass.async_block_till_done()
    _clear(calls_)


async def _evening(hass, data) -> None:
    """Die Abendfahrt des Zeitplans."""
    when = (dt_util.now() + timedelta(days=1)).replace(
        hour=19, minute=0, second=0, microsecond=0
    )
    data["_minute_callbacks"]["scheduler"](when)
    await hass.async_block_till_done()


class TestEveningCloseDuringPrivacy:
    async def test_same_height_it_stays_closed(self, hass, calls):
        _, data = await _setup(hass, shutter=_claus(), position=62)
        await _set(hass, "on")
        await _evening(hass, data)
        assert 0 in _positions(calls), "die Abendfahrt lief"
        # Der Testtag beginnt von vorn, also stellt der Takt auch eine
        # Morgenfahrt zurueck - bei Claus gab es an dem Nachmittag keine.
        data.get("_privacy_missed_up", set()).discard(COVER)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        # Der Winkel des Schliessens wird jetzt erst hier gesendet (#280).
        assert _tilts(calls) == [90]

    async def test_with_the_height_kept_the_slats_stay_closed(self, hass, calls):
        shutter = _claus(**{CONF_KEEP_POSITION_PRIVACY: True})
        _, data = await _setup(hass, shutter=shutter, position=62)
        await _set(hass, "on")
        await _evening(hass, data)
        data.get("_privacy_missed_up", set()).discard(COVER)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        # Der Winkel des Schliessens wird jetzt erst hier gesendet (#280).
        assert _tilts(calls) == [90]

    async def test_a_held_opening_is_void_after_the_close(self, hass, calls):
        _, data = await _setup(hass, shutter=_claus(), position=0)
        await _set(hass, "on")
        note_privacy_missed_up(data, COVER)
        await _close(hass, calls)

        await _set(hass, "off")

        assert _positions(calls) == [], "abends wird nicht mehr geoeffnet"

    async def test_the_brightness_close_counts_too(self, hass, calls):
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
        await _setup(hass, shutter=_claus(), area=area, position=62)
        await _set(hass, "on")
        _clear(calls)
        hass.states.async_set(LUX, "5")
        await hass.async_block_till_done()
        assert _positions(calls) == [0], "die Helligkeits-Abendfahrt lief"
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == []
        # Der Winkel des Schliessens wird jetzt erst hier gesendet (#280).
        assert _tilts(calls) == [90]

    async def test_a_close_before_the_privacy_does_not_count(self, hass, calls):
        await _setup(hass, shutter=_claus(), position=62)
        await _close(hass, calls)
        hass.states.async_set(
            COVER,
            "open",
            {"current_position": 40, "current_tilt_position": 50, "supported_features": 255},
        )
        await _set(hass, "on")
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == [40]

    async def test_a_close_still_waiting_for_the_window_keeps_the_restore(
        self, hass, calls
    ):
        """Es ist noch nichts gefahren, also gibt es nichts zu erhalten."""
        hass.states.async_set("binary_sensor.fenster", "off")
        shutter = _claus(
            **{
                CONF_WINDOW_ENTITY_ID: "binary_sensor.fenster",
                CONF_DRIVE_AFTER_CLOSE: True,
            }
        )
        _, data = await _setup(hass, shutter=shutter, position=62)
        await _set(hass, "on")
        data["drive_after_close_pending"] = {COVER: {"position": 0}}
        note_privacy_superseded(data, COVER)
        _clear(calls)

        await _set(hass, "off")

        assert _positions(calls) == [62]


class TestNextMorning:
    async def test_the_held_opening_is_caught_up(self, hass, calls):
        """Auch wenn die Abendfahrt die Hoehe verlassen hat."""
        shutter = _claus(**{CONF_POSITION_PRIVACY: 30})
        _, data = await _setup(hass, shutter=shutter, position=62)
        await _set(hass, "on")
        await _close(hass, calls)
        note_privacy_missed_up(data, COVER)

        await _set(hass, "off")

        assert _positions(calls) == [60]


class TestSunRoleAfterTheClose:
    async def test_the_sun_no_longer_moves_it(self, hass, calls):
        _, data = await _setup(
            hass, shutter=_tv(), area=_area(**SUN_AREA), sun=41.0
        )
        await _set(hass, "on")
        await _close(hass, calls)

        await _sun(hass, data, -5.0)

        assert _positions(calls) == []
        assert _tilts(calls) == []


class TestSunRoleKeepsTheHeight:
    async def test_the_original_height_comes_back(self, hass, calls):
        """Sonne vorn: ganz runter. Sonne weg: Hoehe unveraendert."""
        shutter = _tv(
            **{
                CONF_KEEP_POSITION_PRIVACY: True,
                CONF_KEEP_POSITION_PRIVACY_SUN: False,
                "position_privacy_sun": 0,
            }
        )
        _, data = await _setup(
            hass, shutter=shutter, area=_area(**SUN_AREA), sun=41.0, position=80
        )
        await _set(hass, "on")
        assert _positions(calls) == [0]

        await _sun(hass, data, -5.0)
        await _set(hass, "off")

        assert _positions(calls) == [0, 80]


class TestFrostReleaseDuringPrivacy:
    def _prepare(self, hass, data, position: int) -> None:
        data.setdefault(awning_guard.FROST_HELD_KEY, {})[COVER] = {"ref": position}

    async def _release(self, hass, entry, data, role: str) -> None:
        with patch.object(awning_guard, "scheduled_role_now", return_value=role):
            await awning_guard.async_frost_release(
                hass, entry, data, entry.options["shutters"][0]
            )
        await hass.async_block_till_done()

    async def test_it_does_not_open_over_the_privacy(self, hass, calls):
        async_mock_service(hass, "cover", "stop_cover")
        shutter = _claus(**{CONF_FROST_LOCK: True})
        entry, data = await _setup(hass, shutter=shutter, position=0)
        await _set(hass, "on")
        _clear(calls)
        self._prepare(hass, data, 0)

        await self._release(hass, entry, data, ROLE_OPEN)

        assert _positions(calls) == []
        assert COVER in data["_privacy_missed_up"]
        assert COVER not in data[awning_guard.FROST_HELD_KEY]

    async def test_a_caught_up_close_survives_the_privacy_end(self, hass, calls):
        shutter = _claus(**{CONF_FROST_LOCK: True, CONF_KEEP_POSITION_PRIVACY: True})
        entry, data = await _setup(hass, shutter=shutter, position=62)
        await _set(hass, "on")
        _clear(calls)
        self._prepare(hass, data, 62)

        await self._release(hass, entry, data, ROLE_CLOSED)
        assert _positions(calls) == [0]
        _clear(calls)
        await _set(hass, "off")

        assert _positions(calls) == []
        # Der Winkel des Schliessens wird jetzt erst hier gesendet (#280).
        assert _tilts(calls) == [90]
