"""Window trigger logic - React to window open/close for shutters."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util import dt as dt_util

from .const import (
    DOMAIN,
    CONF_SHUTTERS,
    CONF_COVER_ENTITY_ID,
    CONF_WINDOW_CLOSE_DEBOUNCE,
    CONF_WINDOW_OPEN_DELAY,
    CONF_WINDOW_CLOSE_DELAY_MINUTES,
    CONF_WINDOW_KEEP_OPEN_MINUTES,
    CONF_WINDOW_REACT,
    DEFAULT_WINDOW_REACT,
    CONF_LOCK_REPLAY,
    DEFAULT_LOCK_REPLAY,
    CONF_AUTOMATION_LOCK_ENTITY,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_VENT_WHILE_OPEN,
    CONF_POSITION_CLOSED,
    CONF_POSITION_OPEN,
    DEFAULT_WINDOW_CLOSE_DEBOUNCE,
    DEFAULT_WINDOW_OPEN_DELAY,
    MAX_WINDOW_CLOSE_DEBOUNCE,
    MAX_WINDOW_OPEN_DELAY,
    MAX_WINDOW_CLOSE_DELAY_MINUTES,
    MAX_WINDOW_KEEP_OPEN_MINUTES,
    CONF_AREAS,
    CONF_AREA_ID,
    CONF_AREA_UP_ID,
    CONF_AREA_MODE,
    AREA_MODE_BRIGHTNESS,
)
from .helpers import (
    commanded_position,
    forget_drive_after_close,
    get_tracked_position,
    positions_differ_significantly,
    resting_position,
    is_cover_sun_protected,
    automated_up_blocked,
    automation_allowed,
    is_shutter_automation_enabled,
    is_system_enabled,
    only_shutters,
    set_cover_position,
)
from .schedule_times import DIRECTION_UP, get_next_action
from .window_helper import (
    get_effective_close_position,
    get_position_for_window_state,
    get_tilt_entity_id,
    get_window_state,
    has_tilt_state,
)

_LOGGER = logging.getLogger(__name__)

_CLOSED_TOLERANCE_PCT = 8.0


def _is_cover_effectively_closed(shutter: dict, current_position: float) -> bool:
    """True if cover is close enough to its configured closed position."""
    try:
        pos_closed = float(shutter.get(CONF_POSITION_CLOSED, 0))
    except (TypeError, ValueError):
        pos_closed = 0.0
    return current_position <= (pos_closed + _CLOSED_TOLERANCE_PCT)


def _is_cover_effectively_open(shutter: dict, current_position: float) -> bool:
    """True if cover is close enough to its configured open position.

    A shaded cover that somebody drove back open by hand still counts as
    "shaded" in our own bookkeeping – shading does not notice a foreign move
    and correct for it, on purpose (see forget_shading_for_cover()). Trusting
    that flag unconditionally then let a window open/close cycle pull a
    manually reopened shutter straight back down, exactly what the
    opens_cover check two lines below exists to prevent. Once the cover
    already stands open there is nothing left for the window contact to
    reach past, so the flag stops counting as a reason to act.
    """
    try:
        pos_open = float(shutter.get(CONF_POSITION_OPEN, 100))
    except (TypeError, ValueError):
        pos_open = 100.0
    return abs(current_position - pos_open) <= _CLOSED_TOLERANCE_PCT


def _debounce_seconds(shutter: dict) -> int:
    """How long "closed" has to hold before we act on it."""
    try:
        value = int(shutter.get(CONF_WINDOW_CLOSE_DEBOUNCE, DEFAULT_WINDOW_CLOSE_DEBOUNCE))
    except (TypeError, ValueError):
        return DEFAULT_WINDOW_CLOSE_DEBOUNCE
    return max(0, min(MAX_WINDOW_CLOSE_DEBOUNCE, value))


def _open_delay_seconds(shutter: dict) -> int:
    """How long "open"/"tilted" has to settle before we act on it."""
    try:
        value = int(shutter.get(CONF_WINDOW_OPEN_DELAY, DEFAULT_WINDOW_OPEN_DELAY) or 0)
    except (TypeError, ValueError):
        return DEFAULT_WINDOW_OPEN_DELAY
    return max(0, min(MAX_WINDOW_OPEN_DELAY, value))


def _close_delay_seconds(shutter: dict) -> int:
    """Debounce plus the configured "I'll be right back" wait, in seconds."""
    try:
        minutes = int(shutter.get(CONF_WINDOW_CLOSE_DELAY_MINUTES, 0) or 0)
    except (TypeError, ValueError):
        minutes = 0
    minutes = max(0, min(MAX_WINDOW_CLOSE_DELAY_MINUTES, minutes))
    return _debounce_seconds(shutter) + minutes * 60


def _keep_open_minutes(shutter: dict) -> int:
    """Configured keep-open lead time in minutes, 0 when off or unreadable."""
    try:
        value = int(shutter.get(CONF_WINDOW_KEEP_OPEN_MINUTES, 0))
    except (TypeError, ValueError):
        return 0
    return max(0, min(MAX_WINDOW_KEEP_OPEN_MINUTES, value))


def opening_follows_soon(
    hass: HomeAssistant, entry: ConfigEntry, data: dict[str, Any], shutter: dict
) -> bool:
    """True if the scheduled opening is due within the shutter's lead time.

    Asks the up area, not the down area: they may differ, and only the
    morning drive can make a restore pointless. Brightness areas have no
    fixed moment (get_next_action reports the start of the allowed window,
    which is not when the shutter opens), so they never qualify. A blocked
    opening (weekend hook, no_up) does not count either: nothing will open
    the shutter, so keeping it open would leave it that way all day.
    """
    minutes = _keep_open_minutes(shutter)
    if minutes <= 0:
        return False
    up_id = str(shutter.get(CONF_AREA_UP_ID) or "")
    areas = entry.options.get(CONF_AREAS, [])
    area = next(
        (a for a in areas if isinstance(a, dict) and str(a.get(CONF_AREA_ID) or "") == up_id),
        None,
    )
    if area is None or str(area.get(CONF_AREA_MODE) or "") == AREA_MODE_BRIGHTNESS:
        return False
    now = dt_util.as_local(dt_util.now())
    when, direction = get_next_action(hass, area, now)
    if when is None or direction != DIRECTION_UP:
        return False
    if not 0 <= (when - now).total_seconds() <= minutes * 60:
        return False
    return automated_up_blocked(hass, area, data, now) is None


def cancel_window_close(data: dict[str, Any], entity_id: str) -> None:
    """Drop a pending close reaction, e.g. because the window opened again."""
    tasks = data.get("_window_close_tasks")
    if not isinstance(tasks, dict):
        return
    task = tasks.pop(entity_id, None)
    if task is not None and not task.done():
        task.cancel()


def cancel_window_open(data: dict[str, Any], entity_id: str) -> None:
    """Drop a pending open reaction, e.g. because the window closed again."""
    tasks = data.get("_window_open_tasks")
    if not isinstance(tasks, dict):
        return
    task = tasks.pop(entity_id, None)
    if task is not None and not task.done():
        task.cancel()


def cancel_all_window_close(data: dict[str, Any]) -> None:
    """Drop every pending close and open reaction, for unload and reload.

    The pending open reactions are dropped here as well, so every existing
    caller (unload, reload) covers them without having to know about them.
    """
    for key in ("_window_close_tasks", "_window_open_tasks"):
        tasks = data.get(key)
        if not isinstance(tasks, dict):
            continue
        for task in list(tasks.values()):
            if not task.done():
                task.cancel()
        tasks.clear()


# Liegt in window_helper, seit der Export dieselbe Frage stellt.
_has_tilt_state = has_tilt_state


# Lives in window_helper since the schedule asks the same question when it
# meets an open window at closing time.
_get_target_position_for_window_state = get_position_for_window_state


async def setup_window_triggers(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Set up state listeners for window entities that trigger shutter changes."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return

    # Cancel previous listeners. Pending close reactions have to go too: this
    # runs on every save in the panel, and a surviving timer would drive with
    # the shutter configuration it captured before the change.
    for unsub in data.get("_window_unsubs", []):
        unsub()
    data["_window_unsubs"] = []
    cancel_all_window_close(data)

    shutters = entry.options.get(CONF_SHUTTERS, [])
    if not isinstance(shutters, list):
        _LOGGER.warning(
            "Invalid shutters options type in window triggers: %r – resetting to empty list",
            type(shutters),
        )
        shutters = []
    last_positions = data["last_positions"]
    trigger_heights = data["trigger_heights"]
    trigger_actions = data["trigger_actions"]

    # Collect every watched entity and the shutters it belongs to. A shutter
    # may register under three entities: the main contact, the second leaf of
    # a double-casement window, and an optional separate tilt contact. All of
    # them have to wake this up – get_window_state() reads them together, but
    # a contact nobody listens to only ever gets noticed a minute later, by
    # somebody else's tick.
    window_to_shutters: dict[str, list[dict]] = {}

    def _watch(entity_id: str, shutter: dict) -> None:
        if not entity_id:
            return
        bucket = window_to_shutters.setdefault(entity_id, [])
        if shutter not in bucket:
            bucket.append(shutter)

    # An awning has no window contact – the form does not offer one, and
    # converting a shutter deletes the keys. Filtering anyway costs nothing
    # and keeps a stray leftover value from registering a listener that would
    # then drive an awning to a tilted-window position it does not have.
    for shutter in only_shutters(shutters):
        for key in (CONF_WINDOW_ENTITY_ID, CONF_WINDOW_ENTITY_ID_2):
            window_id = shutter.get(key)
            if isinstance(window_id, list):
                window_id = window_id[0] if window_id else ""
            _watch(str(window_id or "").strip(), shutter)
        _watch(get_tilt_entity_id(shutter), shutter)

    @callback
    def _apply_window_closed(shutter: dict, cover_entity: str, pos_closed: Any) -> None:
        """React to a window that stayed closed: catch up, or restore."""
        pending_entry = forget_drive_after_close(hass, entry, data, cover_entity)
        if pending_entry is not None:
            target_pos = pending_entry.get("position", pos_closed)
            reason = pending_entry.get("reason", "Drive after close")
            hass.async_create_task(
                set_cover_position(
                    hass,
                    entry,
                    cover_entity,
                    target_pos,
                    reason,
                    tilt_position=pending_entry.get("tilt"),
                )
            )
            _LOGGER.info(
                "Fenster geschlossen – Drive-after-close: %s -> %d%%",
                cover_entity, int(target_pos),
            )
            # Die nachgeholte Fahrt *ist* die Restaurierung dieses
            # Fensterzyklus. Ohne diese zwei Zeilen blieb der Zyklus als
            # "triggered" stehen, mit der *alten* Hoehe von vor der
            # Abendfahrt (etwa der Beschattungsposition) - eine spaetere,
            # voellig unabhaengige Oeffnung/Schliessung (z. B. kurz Lueften
            # in der Nacht) restaurierte dann auf diese veraltete Hoehe statt
            # auf die gerade erst gefahrene, korrekte Position.
            trigger_actions.pop(cover_entity, None)
            trigger_heights.pop(cover_entity, None)
            return

        # Restore only if this window cycle actually triggered a movement.
        if trigger_actions.get(cover_entity) == "triggered":
            restore_pos = trigger_heights.get(cover_entity)
            if restore_pos is None:
                # last_positions ist der laufende Mitschnitt der gemeldeten
                # Position – als Rueckfahrziel heisst das „bleib stehen, wo du
                # gerade bist". Das zuletzt gesendete Ziel ist die einzige Zahl
                # hier, die jemand gewaehlt hat.
                restore_pos = commanded_position(data, cover_entity)
            if restore_pos is None:
                restore_pos = last_positions.get(cover_entity, pos_closed)
            # Nur eine Rueckfahrt *nach unten* wird gespart: wer das Fenster
            # tagsueber auf halber Hoehe geoeffnet hat, will dorthin zurueck.
            # Der Zyklus endet trotzdem, sonst restauriert ein spaeteres
            # Oeffnen auf eine veraltete Hoehe.
            current = get_tracked_position(hass, shutter, cover_entity)
            if (
                current is not None
                and restore_pos < current
                and positions_differ_significantly(restore_pos, current)
                and opening_follows_soon(hass, entry, data, shutter)
            ):
                _LOGGER.info(
                    "%s: Fenster geschlossen, die Hochfahrt steht in den "
                    "naechsten %d Minuten an – keine Rueckfahrt",
                    cover_entity, _keep_open_minutes(shutter),
                )
                trigger_actions.pop(cover_entity, None)
                trigger_heights.pop(cover_entity, None)
                return
            hass.async_create_task(
                set_cover_position(
                    hass,
                    entry,
                    cover_entity,
                    restore_pos,
                    "Window closed – restore",
                )
            )
        trigger_actions.pop(cover_entity, None)
        trigger_heights.pop(cover_entity, None)

    async def _delayed_close(
        shutter: dict, cover_entity: str, pos_closed: Any, delay: int
    ) -> None:
        """Wait out a short "closed" blip before reacting to it."""
        try:
            await asyncio.sleep(delay)
            # Re-read instead of trusting the cancel: cancelling only takes
            # effect on the next loop pass, and a state can change without an
            # event ever reaching us.
            if get_window_state(hass, shutter) != "closed":
                return
            if not is_system_enabled(hass, entry):
                return
            if not automation_allowed(hass, entry, shutter):
                # Nicht still: wer eine Sperr-Entitaet hat, sieht sonst nur,
                # dass der Rollladen nach dem Schliessen des Fensters stehen
                # bleibt, und findet den Grund nirgends (Claus, #215).
                _LOGGER.info(
                    "%s: Fenster geschlossen, die Rueckfahrt wird zurueckgehalten "
                    "(Automatik aus, Sperr-Entitaet an oder Sturmschutz) – es "
                    "wird nichts nachgeholt",
                    cover_entity,
                )
                return
            _apply_window_closed(shutter, cover_entity, pos_closed)
        except asyncio.CancelledError:
            raise
        except Exception:  # pragma: no cover - one window must not break others
            _LOGGER.exception("Delayed window close failed for %s", cover_entity)
        finally:
            tasks = data.get("_window_close_tasks")
            # Only drop our own entry – a newer task may already have replaced
            # us in the dict while this one was being cancelled.
            if isinstance(tasks, dict) and tasks.get(cover_entity) is asyncio.current_task():
                tasks.pop(cover_entity, None)

    @callback
    def _apply_window_opened(shutter: dict, cover_entity: str, window_state: str) -> None:
        """React to a window that is open or tilted: drive to its position.

        Shared by the immediate path and by the delayed one (window_open_delay),
        so both run exactly the same checks and drive exactly the same way.
        """
        target_pos = _get_target_position_for_window_state(shutter, window_state)
        if target_pos is None:
            return
        # Window open or tilted -> only drive to target if the cover is (nearly) closed.
        # Rationale: During daytime (cover already opened by automation), opening a window/door
        # must NOT force the cover into a "ventilation" position.
        cycle_active = trigger_actions.get(cover_entity) == "triggered"
        # Die Abendfahrt bei offenem Fenster parkt den Rollladen auf
        # der Lueftungsposition und merkt die Vollfahrt vor, startet
        # aber keinen Fenstertrigger-Zyklus. Er steht dort *wegen*
        # des Fensters, nicht weil er tagsueber offen waere - die
        # Richtungspruefung unten haelt ihn faelschlich fuer einen
        # offenen Rollladen und liess „offen -> gekippt" ins Leere
        # laufen (bjoerg, 95 % statt 30 %). Nur mit dem Haken
        # „schon auf Lueftungsposition fahren": ohne ihn soll der
        # Rollladen bei offenem Fenster bewusst stehen bleiben.
        waiting_for_window = bool(
            shutter.get(CONF_WINDOW_VENT_WHILE_OPEN, False)
            and cover_entity in data.get("drive_after_close_pending", {})
        )
        current_pos = get_tracked_position(hass, shutter, cover_entity)
        if current_pos is None:
            # Fail-safe: if we can't read current position, do nothing.
            trigger_actions.pop(cover_entity, None)
            trigger_heights.pop(cover_entity, None)
            return
        # Der Aussperrschutz galt an jedem automatisierten Fahrweg –
        # ausser an diesem, dem einzigen, der ausschliesslich bei
        # offenem Fenster faehrt. Eine Kipp-Position unterhalb der
        # Mindesthoehe schloss den Rollladen damit vor der offenen
        # Terrassentuer, genau was die Einstellung verhindern soll.
        target_pos = get_effective_close_position(hass, shutter, target_pos)
        # Shading counts as a reason to react, whatever the position.
        # The order is window contact > shading > ventilation, but the
        # contact could not reach a shaded shutter at all: shading
        # parks it at, say, 25 %, which is neither closed nor open, so
        # the check below sent it away. Opening the terrace door in the
        # afternoon then left the shutter hanging in front of it.
        shaded = is_cover_sun_protected(
            data, cover_entity
        ) and not _is_cover_effectively_open(shutter, current_pos)
        # Die Pruefung war richtungsblind, und das war der Fehler: sie
        # soll verhindern, dass ein offenes Fenster einen offenen
        # Rollladen herunterzieht. Nach *oben* faehrt hier aber nur der
        # Aussperrschutz, und der ist der Grund, aus dem jemand diesen
        # Haken setzt. Ein von Hand auf halber Hoehe geparkter
        # Rollladen blieb damit vor der offenen Terrassentuer stehen –
        # dieselbe Blindheit wie bei shading_would_open_cover() (2.15.0),
        # nur an der anderen Seite.
        opens_cover = target_pos > current_pos and positions_differ_significantly(
            target_pos, current_pos
        )
        if (
            not cycle_active
            and not waiting_for_window
            and not shaded
            and not opens_cover
            and not _is_cover_effectively_closed(shutter, current_pos)
        ):
            # Not in "closed" state -> no window-trigger cycle active.
            # Clear stale cycle markers so a later "closed" event cannot restore/close.
            trigger_actions.pop(cover_entity, None)
            trigger_heights.pop(cover_entity, None)
            return

        if not cycle_active:
            # Remember the height only when the cycle starts. Going
            # from tilted to open would otherwise make the ventilation
            # position the height we restore to later.
            #
            # Gemerkt wird, wo der Rollladen *steht*, nicht die
            # Momentaufnahme eines fahrenden. Wer abends das Fenster
            # oeffnet, waehrend die Abendfahrt noch laeuft, bekam sonst
            # eine Zwischenstellung als Rueckfahrhoehe – c.radis 74 %,
            # eine Zahl, die in keiner seiner Einstellungen steht.
            trigger_heights[cover_entity] = resting_position(
                hass, data, shutter, cover_entity
            )
        trigger_actions[cover_entity] = "triggered"
        if window_state == "tilted":
            reason = "Window tilted"
        elif not _has_tilt_state(shutter):
            reason = "Window opened (2-state ventilation)"
        else:
            reason = "Window opened"
        hass.async_create_task(
            set_cover_position(hass, entry, cover_entity, target_pos, reason)
        )

    async def _delayed_open(shutter: dict, cover_entity: str, delay: int) -> None:
        """Wait until the contact has reported both of its states, then react.

        Some window sensors send "tilted" and "open" one after the other.
        Reacting to the first message drives the shutter to the wrong position
        and straight on to the second one. Waiting and reading the contact
        again drives once, to what the window really is. A change between
        "tilted" and "open" while waiting does not restart the wait (see
        _schedule_open): the state is read at the end anyway. Only "closed"
        ends it early, by cancelling this task.
        """
        try:
            await asyncio.sleep(delay)
            # Re-read instead of trusting the event that started the wait: the
            # window may have been closed, or have changed from tilted to open.
            window_state = get_window_state(hass, shutter)
            if window_state not in ("open", "tilted"):
                # Closed again: the event handler has taken care of that.
                return
            if not shutter.get(CONF_WINDOW_REACT, DEFAULT_WINDOW_REACT):
                return
            if not is_system_enabled(hass, entry):
                return
            if not is_shutter_automation_enabled(hass, entry, shutter):
                return
            if not automation_allowed(hass, entry, shutter):
                return
            _apply_window_opened(shutter, cover_entity, window_state)
        except asyncio.CancelledError:
            raise
        except Exception:  # pragma: no cover - one window must not break others
            _LOGGER.exception("Delayed window open failed for %s", cover_entity)
        finally:
            tasks = data.get("_window_open_tasks")
            # Only drop our own entry - a newer task may already have replaced
            # us in the dict while this one was being cancelled.
            if isinstance(tasks, dict) and tasks.get(cover_entity) is asyncio.current_task():
                tasks.pop(cover_entity, None)

    def _schedule_open(shutter: dict, cover_entity: str, window_state: str) -> None:
        delay = _open_delay_seconds(shutter)
        if delay <= 0:
            # No task, no await: exactly the order of events we had before
            # the open delay existed.
            _apply_window_opened(shutter, cover_entity, window_state)
        else:
            pending = data.get("_window_open_tasks", {}).get(cover_entity)
            if pending is not None and not pending.done():
                # The wait is already running. open <-> tilted must not start
                # it over, otherwise a sensor that keeps reporting one state
                # after the other would never get past the delay. The state is
                # read when the wait ends. Only "closed" cancels it, in the
                # event handler.
                return
            data.setdefault("_window_open_tasks", {})[cover_entity] = (
                hass.async_create_task(_delayed_open(shutter, cover_entity, delay))
            )

    @callback
    def _on_window_state_change(event) -> None:
        if not is_system_enabled(hass, entry):
            return
        new_state = event.data.get("new_state")
        if new_state is None:
            return
        entity_id = event.data.get("entity_id", "")

        try:
            new_val = new_state.state
        except AttributeError:
            new_val = getattr(new_state, "state", None)

        for shutter in window_to_shutters.get(entity_id, []):
            cover_entity = shutter.get(CONF_COVER_ENTITY_ID)
            if not cover_entity:
                continue
            # Automation off at this shutter: do not react to the window at
            # all. Also drop a pending catch-up drive, otherwise it would fire
            # the moment the automation is switched back on.
            if not is_shutter_automation_enabled(hass, entry, shutter):
                cancel_window_close(data, cover_entity)
                cancel_window_open(data, cover_entity)
                forget_drive_after_close(hass, entry, data, cover_entity)
                trigger_actions.pop(cover_entity, None)
                trigger_heights.pop(cover_entity, None)
                continue
            # Locked by its lock entity, or held by the wind protection: no
            # reaction either. Unlike a switched-off automation the pending
            # drive stays, it is a decision that is merely not allowed to run
            # right now.
            if not automation_allowed(hass, entry, shutter):
                continue
            pos_closed = shutter.get(CONF_POSITION_CLOSED, 0)

            # Use window_helper for consistent binary_sensor + sensor support
            window_state = get_window_state(hass, shutter)

            if window_state != "closed":
                # The handle passes through "closed" on its way from tilted to
                # open. Drop the planned drive back before anything else can
                # act on it.
                cancel_window_close(data, cover_entity)

            # Der Kontakt dient hier nur als Riegel: er fuehrt eine vorgemerkte
            # Fahrt nach dem Schliessen aus, bewegt aber selbst nichts. Der
            # Zweig "geschlossen" unten bleibt deshalb aktiv.
            if window_state != "closed" and not shutter.get(
                CONF_WINDOW_REACT, DEFAULT_WINDOW_REACT
            ):
                continue

            if window_state in ("open", "tilted") and (
                _get_target_position_for_window_state(shutter, window_state)
                is not None
            ):
                # Window open or tilted -> drive to the target position, but
                # only once the state has held for the configured open delay.
                _schedule_open(shutter, cover_entity, window_state)
            elif window_state == "closed":
                # Closed before the open delay ran out: nothing was driven, so
                # the pending open reaction simply has to go.
                cancel_window_open(data, cover_entity)
                # Window closed -> restore saved position OR execute drive_after_close,
                # but only once "closed" has held for the configured time.
                _schedule_close(shutter, cover_entity, pos_closed)

    def _schedule_close(shutter: dict, cover_entity: str, pos_closed: Any) -> None:
        delay = _close_delay_seconds(shutter)
        if delay <= 0:
            # No task, no await: exactly the order of events we had
            # before the debounce existed.
            _apply_window_closed(shutter, cover_entity, pos_closed)
        else:
            cancel_window_close(data, cover_entity)
            data.setdefault("_window_close_tasks", {})[cover_entity] = (
                hass.async_create_task(
                    _delayed_close(shutter, cover_entity, pos_closed, delay)
                )
            )

    lock_to_shutters: dict[str, list[dict]] = {}
    for shutter in only_shutters(shutters):
        lock_id = str(shutter.get(CONF_AUTOMATION_LOCK_ENTITY) or "").strip()
        if lock_id and shutter.get(CONF_LOCK_REPLAY, DEFAULT_LOCK_REPLAY):
            lock_to_shutters.setdefault(lock_id, []).append(shutter)

    @callback
    def _on_lock_released(event) -> None:
        """Catch up the window restore that the lock held back.

        An actuator that locks itself while the door is open (lock-out
        protection in the ETS) is still locked when the door closes, so the
        close event is dropped above and nothing ever fetches the saved height
        again (Claus, #222). The cycle marker is the memory: a cycle that is
        still "triggered" with a closed window is exactly a restore that did
        not happen.
        """
        new_state = event.data.get("new_state")
        old_state = event.data.get("old_state")
        if new_state is None or old_state is None:
            return
        if str(old_state.state).lower() not in ("on", "true", "1"):
            return
        if str(new_state.state).lower() in ("on", "true", "1"):
            return
        if not is_system_enabled(hass, entry):
            return
        for shutter in lock_to_shutters.get(event.data.get("entity_id", ""), []):
            cover_entity = shutter.get(CONF_COVER_ENTITY_ID)
            if not cover_entity:
                continue
            owed = trigger_actions.get(cover_entity) == "triggered" or (
                cover_entity in data.get("drive_after_close_pending", {})
            )
            if not owed or get_window_state(hass, shutter) != "closed":
                continue
            if not automation_allowed(hass, entry, shutter):
                continue
            _LOGGER.info(
                "%s: Sperre beendet, Fenster ist zu - die zurueckgehaltene "
                "Rueckfahrt wird nachgeholt",
                cover_entity,
            )
            _schedule_close(
                shutter, cover_entity, shutter.get(CONF_POSITION_CLOSED, 0)
            )

    for lock_id in lock_to_shutters:
        unsub = async_track_state_change_event(hass, lock_id, _on_lock_released)
        if unsub:
            data["_window_unsubs"].append(unsub)

    for window_id in window_to_shutters:
        unsub = async_track_state_change_event(
            hass, window_id, _on_window_state_change
        )
        if unsub:
            data["_window_unsubs"].append(unsub)
        _LOGGER.debug("Tracking window %s for shutter trigger", window_id)