"""Helper to check window state and apply lock protection (Aussperrschutz)."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .const import (
    CONF_POSITION_WHEN_WINDOW_OPEN,
    CONF_WINDOW_VENT_WHILE_OPEN,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_OPEN_STATE,
    CONF_WINDOW_TILTED_ENTITY_ID,
    CONF_WINDOW_TILTED_ENTITY_STATE,
    CONF_WINDOW_TILTED_STATE,
    CONF_LOCK_PROTECTION,
    CONF_MIN_POSITION_WHEN_OPEN,
    DEFAULT_WINDOW_TILTED_ENTITY_STATE,
)
from .helpers import has_guard


def _normalize_state(val: Any) -> str:
    if val is None:
        return ""
    return str(val).lower().strip()


# A binary_sensor only ever reports "on" or "off", but the form lets you pick
# the word that means "open" – and "open" is the obvious pick, so people take
# it. It then never equals "on", the contact reads as permanently closed and
# nothing reacts to that window at all. Both sides are folded into the same two
# tokens instead, which leaves every exact match exactly as it was.
_STATE_SYNONYMS = {
    "on": "on",
    "true": "on",
    "1": "on",
    "open": "on",
    "offen": "on",
    "geöffnet": "on",
    "geoeffnet": "on",
    "auf": "on",
    "off": "off",
    "false": "off",
    "0": "off",
    "closed": "off",
    "geschlossen": "off",
    "zu": "off",
}


def _canonical_state(val: Any) -> str:
    """Fold on/off vocabulary onto one token; leave anything else untouched.

    Words like "tilted" or "2" are no synonym of either and stay themselves, so
    a three-state contact keeps matching only what it really reports.
    """
    text = _normalize_state(val)
    return _STATE_SYNONYMS.get(text, text)


def _first_entity_id(value: Any) -> str:
    """Accept both a plain entity id and a single-element list."""
    if isinstance(value, list):
        value = value[0] if value else ""
    return str(value or "").strip()


def get_tilt_entity_id(shutter: dict) -> str:
    """Entity id of the optional separate tilt contact, or empty string."""
    return _first_entity_id(shutter.get(CONF_WINDOW_TILTED_ENTITY_ID))


def has_separate_tilt_entity(shutter: dict) -> bool:
    """True if this shutter uses a dedicated entity for the tilted state."""
    return bool(get_tilt_entity_id(shutter))


def _separate_tilt_active(hass: HomeAssistant, shutter: dict) -> bool:
    """True if the dedicated tilt contact currently reports 'tilted'."""
    entity_id = get_tilt_entity_id(shutter)
    if not entity_id:
        return False
    state = hass.states.get(entity_id)
    if not state:
        return False
    expected = _normalize_state(
        shutter.get(CONF_WINDOW_TILTED_ENTITY_STATE, DEFAULT_WINDOW_TILTED_ENTITY_STATE)
    ) or DEFAULT_WINDOW_TILTED_ENTITY_STATE
    return _canonical_state(state.state) == _canonical_state(expected)


def has_tilt_state(shutter: dict) -> bool:
    """True if this shutter can tell "tilted" apart from "open".

    Either through a 3-state contact or through a second, dedicated entity.
    Without it the contact is two-valued and the tilt position is what gets
    driven, "open" included – so the export has to ask this too.
    """
    if has_separate_tilt_entity(shutter):
        return True
    tilted = shutter.get(CONF_WINDOW_TILTED_STATE, "none")
    return bool(tilted) and str(tilted).lower() != "none"


# open beats tilted beats closed. Used to fold two leaf contacts into one
# answer: one leaf wide open makes the window open, whatever the other says.
_STATE_RANK = {"closed": 0, "tilted": 1, "open": 2}


def get_window_state(hass: HomeAssistant, shutter: dict) -> str:
    """
    Return: "closed" | "tilted" | "open"
    Supports both binary_sensor and sensor domain:
    - binary_sensor: uses window_open_state / window_tilted_state (e.g. on/off, tilted)
    - sensor: uses state directly - "open", "tilted", "closed" (or similar variants)

    A double-casement window has one contact per leaf, and neither alone
    answers the question. The second contact is ORed onto the first: the most
    open of the two wins, so the lock protection and the catch-up drive stay in
    force while either leaf stands open.
    """
    # A dedicated tilt contact wins: some hardware reports "open" and "tilted"
    # as two separate entities, and while tilted both may read as open. It is a
    # modifier on the main contact, not a second leaf – which is why it is
    # asked before the two leaves are combined, and not ranked among them.
    if _separate_tilt_active(hass, shutter):
        return "tilted"

    ids = [
        _first_entity_id(shutter.get(CONF_WINDOW_ENTITY_ID)),
        _first_entity_id(shutter.get(CONF_WINDOW_ENTITY_ID_2)),
    ]
    ids = [i for i in ids if i]
    if not ids:
        # Only a tilt contact configured – it is not tilted, so it is closed.
        return "closed"
    if len(ids) > 1:
        return max(
            (_single_window_state(hass, shutter, i) for i in ids),
            key=lambda s: _STATE_RANK.get(s, 0),
        )
    return _single_window_state(hass, shutter, ids[0])


def _single_window_state(hass: HomeAssistant, shutter: dict, window_id: str) -> str:
    """State of one window contact, using this shutter's configured vocabulary.

    Both leaves of one window are the same hardware twice, so they share the
    open/tilted words rather than each carrying their own pair of fields.
    """
    state = hass.states.get(window_id)
    if not state:
        return "closed"

    current = _normalize_state(state.state)
    parts = str(window_id).split(".", 1)
    domain = parts[0] if len(parts) > 1 else "binary_sensor"

    # Sensor domain: state is typically "open", "tilted", "closed" (or translations)
    if domain == "sensor":
        if current in ("open", "offen", "geöffnet"):
            return "open"
        # "tilt" is what Home Assistant's own EnOcean handle reports. Missing
        # here, a tilted window read as closed: the shutter went up while the
        # handle passed "open" and straight back down (wendy2702, simon42 #324).
        if current in ("tilted", "tilt", "gekippt", "kipp"):
            return "tilted"
        # closed, closed, geschlossen, zu, etc.
        return "closed"

    # binary_sensor: use configured open/tilted states
    open_val = _normalize_state(shutter.get(CONF_WINDOW_OPEN_STATE, "on"))
    tilted_val = _normalize_state(shutter.get(CONF_WINDOW_TILTED_STATE, "none"))

    if tilted_val and tilted_val != "none" and _canonical_state(
        current
    ) == _canonical_state(tilted_val):
        return "tilted"
    if _canonical_state(current) == _canonical_state(open_val):
        return "open"
    return "closed"


def is_window_open_or_tilted(hass: HomeAssistant, shutter: dict) -> bool:
    """True if window is open or tilted (for lock protection check)."""
    return get_window_state(hass, shutter) in ("open", "tilted")


def get_effective_close_position(
    hass: HomeAssistant, shutter: dict, target_position: float | None
) -> float | None:
    """
    Apply lock protection (Aussperrschutz):
    - If lock_protection and window open/tilted: return min_position_when_open
      (so we never fully close - you can't lock yourself out)
    - Otherwise return target_position
    """
    # "Leave the height where it is" cannot close anything in front of a door.
    if target_position is None:
        return None

    # An awning must never be capped from below: the cap exists so a shutter
    # cannot close in front of an open door, and on an awning "lower" means
    # retracted – the safe end, not the dangerous one. A leftover lock_protection
    # from a converted shutter would stop it coming in at 20%. A roof window is
    # the same argument once more: shut is where the protection sends it, and a
    # cap from below would keep it standing open in the rain.
    if has_guard(shutter):
        return target_position

    if not shutter.get(CONF_LOCK_PROTECTION, False):
        return target_position

    # Nur bei *offenem* Fenster, nicht bei gekipptem. Durch einen Kippspalt
    # steigt niemand – es gibt dort keinen Fall, gegen den der Aussperrschutz
    # schuetzt. Und die Kipp-Position existiert genau dafuer, dass bei gekippt
    # etwas anderes gilt als bei offen: liegt sie unter der Mindesthoehe,
    # wurde sie vorher grundsaetzlich hochgeklemmt und war damit gespeichert,
    # im Formular sichtbar und wirkungslos (bjoerg, 30 % gegen 95 %).
    #
    # Ein zweiwertiger Kontakt meldet "open", nicht "tilted" – Wolfs Fall aus
    # 2.10.2 (Terrassentuer auf, Rollladen faehrt davor) bleibt also geklemmt.
    if get_window_state(hass, shutter) != "open":
        return target_position

    min_pos = shutter.get(CONF_MIN_POSITION_WHEN_OPEN, 20)
    # If target would close further than min_pos, cap at min_pos
    # Cover: 0 = closed, 100 = open. So lower = more closed.
    try:
        min_pos_float = float(min_pos)
    except (TypeError, ValueError):
        min_pos_float = 20.0
    if target_position < min_pos_float:
        return min_pos_float
    return target_position


def get_position_for_window_state(shutter: dict, state_str: str) -> float | None:
    """Target position for one window state, or None while the window is shut.

    A two-valued contact cannot tell "open" from "tilted", so both drive the
    tilted position – the export says so too, and it is the only honest answer:
    the contact simply does not carry the information.
    """
    if state_str == "tilted":
        raw = shutter.get(CONF_POSITION_WHEN_WINDOW_TILTED, 50)
    elif state_str == "open":
        raw = (
            shutter.get(CONF_POSITION_WHEN_WINDOW_OPEN, 100)
            if has_tilt_state(shutter)
            else shutter.get(CONF_POSITION_WHEN_WINDOW_TILTED, 50)
        )
    else:
        return None
    try:
        return float(raw)
    except (TypeError, ValueError):
        return None


def get_ventilation_position(hass: HomeAssistant, shutter: dict) -> float | None:
    """Where this shutter belongs while its window stands open, lock cap applied.

    Lives here rather than in window_trigger because the schedule asks the same
    question: it meets an open window at closing time and has to know how far
    it may go. Two callers, one answer – the alternative was the shutter
    standing in one place because the contact moved it and in another because
    the clock did.
    """
    state = get_window_state(hass, shutter)
    target = get_position_for_window_state(shutter, state)
    if target is None:
        return None
    return get_effective_close_position(hass, shutter, target)


def get_deferred_close_position(hass: HomeAssistant, shutter: dict) -> float | None:
    """How far a deferred close may already go, or None to keep waiting.

    "Fahrt nach dem Schließen nachholen" used to mean the shutter did not move
    at all while the window stood open – not even to the ventilation position,
    which is where the window contact would have put it. Reported as "nothing
    happened, not even down a little". Off by default all the same: this moves
    shutters every evening in installations nobody complained about.
    """
    if not shutter.get(CONF_WINDOW_VENT_WHILE_OPEN, False):
        return None
    return get_ventilation_position(hass, shutter)
