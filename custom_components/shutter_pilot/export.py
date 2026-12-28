"""Settings export – a forum-ready report of what is actually configured.

Every bug report so far arrived as a handful of screenshots: one of the area
form, one of the shutter form, one of a dashboard with the sensor values. Half
the settings that decide the outcome were never in the picture, and the values
had been read at a different moment than the shutters misbehaved. Two reports
could not be answered from their screenshots at all.

So this does three things that screenshots cannot:

* it dumps **every** stored key of every area and shutter, not a curated
  selection – the field that turns out to matter is always the one nobody
  thought to photograph,
* it reads the condition sensors **now**, in the same pass, so values and
  settings belong to the same moment,
* it runs the real shading decision per shutter and prints why it came out the
  way it did. That single line answers most reports outright.

The evaluation runs against a **copy** of the hysteresis memory. Asking a
question must not change the answer – evaluating a condition normally records
whether it was met, and an export doing that would nudge the very state it is
meant to document.
"""

from __future__ import annotations

import time
from datetime import datetime
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .const import (
    CONF_AREA_SHADE_NEEDS_SENSORS,
    CLOSE_CONDITION_SLOTS,
    FROST_CONDITION_SLOT,
    NO_UP_CONDITION_SLOT,
    NO_DOWN_CONDITION_SLOT,
    VENT_CONDITION_SLOTS,
    UI_MODE_SIMPLE,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_TILTED_STATE,
    CONF_WINDOW_VENT_WHILE_OPEN,
    WINDOW_UNUSED_KEYS,
    AWNING_DUSK_SLOT,
    AWNING_GUARD_SLOTS,
    CONF_AUTOMATION_LOCK_ENTITY,
    CONF_TILT_AFTER_POSITION,
    CONF_TILT_ENABLED,
    STORM_GUARD_SLOTS,
    FROST_LOCK_SLOTS,
    FROST_LOCK_STATE_KEY,
    AWNING_GUARD_ICE,
    AWNING_GUARD_RAIN,
    AWNING_GUARD_WIND,
    AREA_MODE_NONE,
    AWNING_UNUSED_KEYS,
    CONF_AREA_AZIMUTH_ENABLED,
    CONF_AREA_AZIMUTH_MAX,
    CONF_AREA_AZIMUTH_MIN,
    CONF_AREA_DOWN_ID,
    CONF_AREA_ELEVATION_ENABLED,
    CONF_AREA_ELEVATION_MAX,
    CONF_AREA_ELEVATION_MIN,
    CONF_AREA_ID,
    CONF_AREA_MODE,
    CONF_AREA_NAME,
    CONF_AREA_SHADE_FROM,
    CONF_AREA_SHADE_TO,
    CONF_AREA_SUN_PROTECT_ENABLED,
    CONF_AREA_UP_ID,
    CONF_AREAS,
    CONF_COVER_ENTITY_ID,
    CONF_NAME,
    CONF_POSITION_SUN_PROTECT_ALT,
    CONF_POSITION_SUN_PROTECT_ENTITY,
    CONF_POSITION_WHEN_WINDOW_OPEN,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_SHUTTERS,
    CONF_SUN_GEOMETRY_OVERRIDE,
    CONF_WINDOW_ENTITY_ID,
    BOOLEAN_CONDITION_DOMAINS,
    DOMAIN,
    INVERTED_BY_DEFAULT_SLOTS,
    CONF_AWNING_TRACK_ENABLED,
    CONF_MY_POSITION_ENTITY,
    CONF_MY_POSITION_PCT,
    DEFAULT_MY_POSITION_PCT,
    MY_POSITION_TOLERANCE_PCT,
    ROLE_CLOSED,
    ROLE_OPEN,
    ROLE_SUN_PROTECT,
    ROLE_SUN_PROTECT_ALT,
    ROLE_SUN_PROTECT_LEVELS,
    SHADE_LEVELS,
    SHADE_LEVEL_CONDITION_SLOTS,
    SUN_CONDITION_SLOTS,
    SUN_PROTECT_ALT_CONDITION_SLOT,
    sun_condition_invert_key,
    sun_condition_keys,
)
from .helpers import (
    numeric_inverted,
    effective_ui_mode,
    rest_role,
    awning_dusk_condition_met,
    has_guard,
    has_frost_lock,
    has_storm_guard,
    is_shutter_locked,
    is_window,
    automated_up_blocked,
    azimuth_in_sun_protect_range,
    has_alt_shade_position,
    manual_position_is_a_close,
    resolve_shade_position,
    has_shade_level,
    burglar_active,
    privacy2_active,
    privacy_active,
    position_kept,
    shading_enabled,
    should_skip_automated_up,
    hand_pause_until,
    sun_protect_area_ids_from_options,
    is_sun_protect_enabled,
    elevation_used,
    get_azimuth_bounds,
    get_cover_current_position,
    get_elevation_bounds,
    get_sun_angles,
    get_position_for_role,
    is_auto_enabled,
    is_awning,
    is_cover_sun_protected,
    is_shutter_automation_enabled,
    is_system_enabled,
    resolve_shading_config,
    season_allows_shading,
    shading_time_window_ok,
    sun_protect_conditions_met,
)
from .hand_pause import pause_status
from .position_store import get_position_store
from .window_helper import (
    _canonical_state,
    _first_entity_id as _first_window_entity,
    get_tilt_entity_id,
    get_window_state,
    has_tilt_state,
)

# Geometriewerte, die ohne "Eigene Ausrichtung" stumm liegen bleiben.
_GEOMETRY_KEYS = (
    CONF_AREA_ELEVATION_MIN,
    CONF_AREA_ELEVATION_MAX,
    CONF_AREA_AZIMUTH_MIN,
    CONF_AREA_AZIMUTH_MAX,
    CONF_AREA_AZIMUTH_ENABLED,
)

# Keys that only ever repeat what the heading already says.
_SKIP_KEYS = frozenset({CONF_AREA_ID, CONF_AREA_NAME, CONF_COVER_ENTITY_ID})


def _fmt(value: Any) -> str:
    """One config value as a single readable line."""
    if value is None:
        return "–"
    if isinstance(value, bool):
        return "ja" if value else "nein"
    if isinstance(value, (list, tuple)):
        return ", ".join(str(v) for v in value) if value else "–"
    text = str(value)
    return text if text.strip() else "–"


def _is_set(value: Any) -> bool:
    """True if the user actually put something there.

    `False` counts as set – a switched-off option is a decision, and in a bug
    report it is often *the* decision.
    """
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, (list, tuple, dict)):
        return bool(value)
    return True


# The stored value of some keys is an internal name the panel shows with a
# different label. Claus read `never` as "never overrides" - it means "until the
# next closing run". The stored word stays visible, the label comes along.
_VALUE_LABELS = {
    "manual_override": {
        "never": "Bis zur nächsten Schließfahrt",
        "daily": "Nur am selben Tag",
        "next_action": "Automatik hat Vorrang",
        "pause": "Pause, danach nachholen",
    },
}


def _ages(values: Any) -> str:
    """"cover: vor N min" for monotonic timestamps, or a dash.

    The brightness phases and the hand moves are kept on the monotonic clock;
    the age is the only thing that means anything outside this process, and it
    is exactly what a report about a missed evening drive needs.
    """
    if not isinstance(values, dict) or not values:
        return "–"
    now = time.monotonic()
    parts = []
    for key, stamp in sorted(values.items()):
        try:
            minutes = max(0.0, (now - float(stamp)) / 60.0)
        except (TypeError, ValueError):
            continue
        parts.append(f"{key}: vor {minutes:.0f} min")
    return ", ".join(parts) or "–"


def _fmt_labelled(key: str, value: Any) -> str:
    text = _fmt(value)
    label = _VALUE_LABELS.get(key, {}).get(text)
    return f"{text} ({label})" if label else text


def _settings_table(obj: dict[str, Any]) -> list[str]:
    """All stored keys of one area or shutter, as a markdown table."""
    rows = [
        f"| `{key}` | {_fmt_labelled(key, value)} |"
        for key, value in sorted(obj.items())
        if key not in _SKIP_KEYS and not key.startswith("_") and _is_set(value)
    ]
    if not rows:
        return ["_keine abweichenden Einstellungen_", ""]
    return ["| Einstellung | Wert |", "| --- | --- |", *rows, ""]


def _memory_copy(
    data: dict[str, Any], area_id: str, cover_entity_id: str | None = None
) -> dict[str, Any]:
    """A copy of the hysteresis memory, without creating it.

    `condition_memory()` sets the entry up on first access, which for an export
    would mean writing runtime state just by looking at it – and the copy would
    then be of something this call itself brought into existence.
    """
    key = f"{area_id}|{cover_entity_id}" if cover_entity_id else area_id
    stored = data.get("sun_cond_state", {})
    return dict(stored.get(key, {})) if isinstance(stored, dict) else {}


def _shielded(data: dict[str, Any], area_id: str) -> dict[str, Any]:
    """A stand-in runtime dict whose hysteresis memory cannot be written back.

    `automated_up_blocked()` and `resolve_shade_role()` run the real condition
    evaluation, and that records whether a slot was met. Handing them the live
    dict would let the report nudge the very state it documents – the same rule
    _memory_copy() exists for, only one level up: these two take `data`, not the
    memory itself.
    """
    return {"sun_cond_state": {area_id: _memory_copy(data, area_id)}}


def _state_of(hass: HomeAssistant, entity_id: str) -> str:
    """The sensor value as it reads right now, with its unit.

    The unit is the point. Two reports in a row set five-digit lux thresholds
    on a sensor that measures W/m² and tops out near 1000 – the numbers look
    fine side by side until the unit is next to them.
    """
    state = hass.states.get(entity_id)
    if state is None:
        return "**Entität gibt es nicht**"
    if state.state in ("unknown", "unavailable"):
        return f"**{state.state}**"
    unit = str(state.attributes.get("unit_of_measurement") or "").strip()
    return f"{state.state} {unit}".strip()


def _kind_word(shutter: dict[str, Any]) -> str:
    """Wie die Geraeteart im Bericht heisst."""
    if is_window(shutter):
        return "Dachfenster"
    return "Markise" if is_awning(shutter) else "Rollladen"


def _condition_note(
    hass: HomeAssistant, cfg: dict[str, Any], slot: str, entity_id: str
) -> str:
    """Warn about the two ways a condition passes without meaning anything."""
    state = hass.states.get(entity_id)
    if state is None or state.state in ("unknown", "unavailable"):
        # Shading conditions fail open by design, so this reads as a tick in
        # the table – which looks like the condition was checked and held.
        return "Sensor liefert nichts – blockiert nicht (fail open)"

    _, on_key, off_key, states_key = sun_condition_keys(slot)
    if _is_set(cfg.get(states_key)):
        return ""
    try:
        on_above = float(cfg.get(on_key))
        off_below = float(cfg.get(off_key))
    except (TypeError, ValueError):
        return ""
    inverted = numeric_inverted(cfg, slot)
    if (off_below > on_above) if not inverted else (off_below < on_above):
        # Same clamp helpers.py applies, spelled out where it is visible.
        return (
            f"⚠️ „auf unter\" liegt auf der falschen Seite und wird verworfen – "
            f"die Bedingung heißt nur noch „{'≤' if inverted else '≥'} "
            f"{on_above:.10g}\""
        )
    # Ein Aufhebepunkt bei null oder darunter ist rechnerisch gültig und
    # deshalb ohne Warnung – nur erreicht ihn ein Helligkeits-, Strahlungs-
    # oder Windsensor nie, und die Bedingung bleibt nach dem ersten Auslösen
    # bis zum Neustart erfüllt. Bis 2.18.0 entstand genau dieser Wert, wenn
    # jemand das Feld leerte: der Feld-Helfer des Panels machte aus "" eine 0,
    # während der Hinweis darunter „leer = gleicher Wert" versprach.
    if not inverted and off_below <= 0 < on_above:
        return (
            f"⚠️ Aufhebepunkt {off_below:.10g}: einmal erfüllt, bleibt die "
            f"Bedingung erfüllt, bis der Sensor *unter* {off_below:.10g} "
            f"fällt – ein Helligkeits-, Strahlungs- oder Windsensor tut das "
            f"nie. "
            f"Für „gleicher Wert wie ab {on_above:.10g}\" das Feld leeren "
            f"(seit 2.19.0 bleibt es leer)"
        )
    return ""


# The area conditions with a job of their own, as the report names them.
_OWN_CONDITION_LABELS = {
    CLOSE_CONDITION_SLOTS[0]: "Abweichendes Schließen",
    CLOSE_CONDITION_SLOTS[1]: "Abweichendes Schließen 2",
    FROST_CONDITION_SLOT: "Frostschutz",
    NO_UP_CONDITION_SLOT: "Nicht hochfahren",
    NO_DOWN_CONDITION_SLOT: "Noch nicht schließen",
    SUN_PROTECT_ALT_CONDITION_SLOT: "Zweite Beschattungsposition",
    **{
        slot: f"Beschattungsstufe {level}"
        for level, slot in enumerate(SHADE_LEVEL_CONDITION_SLOTS, start=1)
    },
    VENT_CONDITION_SLOTS[0]: "Lüften",
    VENT_CONDITION_SLOTS[1]: "Lüften 2",
}


def _condition_rows(
    hass: HomeAssistant,
    cfg: dict[str, Any],
    memory: dict[str, Any],
    labels: dict[str, str] | None = None,
) -> tuple[list[str], bool]:
    """The extra shading conditions of one config, with their live values.

    With `labels` the area's own conditions are listed instead; those are fail
    closed, so an unreadable sensor shows as not met.

    Returns the markdown rows and whether every condition holds. `memory` must
    be a copy – see the module docstring.
    """
    # Imported here so the private evaluator stays private to helpers.
    from .helpers import _condition_slot_met, _slot_reading

    rows: list[str] = []
    all_met = True
    for slot in labels or SUN_CONDITION_SLOTS:
        entity_key, on_key, off_key, states_key = sun_condition_keys(slot)
        entity_id = str(cfg.get(entity_key) or "").strip()
        if not entity_id:
            continue
        if labels:
            met = _slot_reading(hass, cfg, slot, memory) is True
        else:
            met = _condition_slot_met(hass, cfg, slot, memory)
        all_met = all_met and met
        allowed = cfg.get(states_key)
        if _is_set(allowed):
            limits = f"Zustände: {_fmt(allowed)}"
        elif entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
            # Ohne diesen Zweig stünde hier „ab – / auf unter –" und sähe nach
            # einer vergessenen Einstellung aus. An/aus braucht keine Schwelle.
            limits = "an = erfüllt"
        else:
            # Dieselbe Richtung, die _condition_note() unten schon berechnet,
            # aber dort nur fuer den Warnhinweis - die Beschriftung selbst
            # blieb bisher hart auf "nicht invertiert" stehen. Seit die
            # Invertierung per Checkbox fuer jeden Slot einstellbar ist (nicht
            # mehr nur Frost/Eis mit fester Vorgabe), waere das eine
            # Beschriftung, die fuer jeden invertierten Slot das Gegenteil
            # dessen sagt, was tatsaechlich gilt.
            inverted = numeric_inverted(cfg, slot)
            limits = (
                f"unter {_fmt(cfg.get(on_key))} / auf ab {_fmt(cfg.get(off_key))}"
                if inverted
                else f"ab {_fmt(cfg.get(on_key))} / auf unter {_fmt(cfg.get(off_key))}"
            )
        note = _condition_note(hass, cfg, slot, entity_id)
        state = hass.states.get(entity_id)
        if labels and (state is None or state.state in ("unknown", "unavailable")):
            note = "Sensor liefert nichts – gilt als nicht erfüllt"
        if (
            not labels
            and cfg.get(CONF_AREA_SHADE_NEEDS_SENSORS)
            and (state is None or state.state in ("unknown", "unavailable"))
        ):
            met = all_met = False
            note = "Sensor liefert nichts – Beschattung beginnt nicht"
        rows.append(
            f"| {labels[slot] if labels else slot} | `{entity_id}` | "
            f"{_state_of(hass, entity_id)} | "
            f"{limits} | {'✅' if met else '❌'} | {note or '–'} |"
        )
    if not rows:
        return [], True
    return (
        [
            "| Bed. | Sensor | Wert jetzt | Schwellen | erfüllt | Hinweis |",
            "| --- | --- | --- | --- | --- | --- |",
            *rows,
            "",
        ],
        all_met,
    )


def _keep_note(shutter: dict[str, Any]) -> list[str]:
    """Which states leave the height or the slats alone, in plain words.

    "It only moves the slats" is exactly the behaviour that looks like a
    missing drive in a report: the position row says 21 %, nothing moved.
    """
    if not shutter.get(CONF_TILT_ENABLED):
        return []
    names = (("open", "auf"), ("closed", "zu"), ("sun_protect", "Sonnenschutz"))
    kept_h = [n for k, n in names if shutter.get(f"keep_position_{k}")]
    kept_t = [n for k, n in names if shutter.get(f"keep_tilt_{k}")]
    after = bool(shutter.get(CONF_TILT_AFTER_POSITION))
    if not (kept_h or kept_t or after):
        return []
    rows = ["Höhe und Lamellen getrennt:", ""]
    if kept_h:
        rows.append(f"- Höhe bleibt unverändert bei: {', '.join(kept_h)} (es fahren nur die Lamellen)")
    if kept_t:
        rows.append(f"- Lamellen bleiben unverändert bei: {', '.join(kept_t)}")
    if after:
        rows.append("- Lamellen werden erst nach erreichter Höhe gesendet")
    rows.append("")
    return rows


def _guard_rows(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
    shutter: dict[str, Any],
    slots: tuple[str, ...] = AWNING_GUARD_SLOTS,
    title: str = "Wind-, Regen- und Frostschutz:",
    state_key: str | None = None,
) -> list[str]:
    """The protection verdict for one awning, with values and units.

    Reads the guard's last decision rather than making a new one: evaluating
    writes hysteresis and lockout timers, and a report that moved the state it
    documents would be measuring its own measurement. Same split as
    `_memory_copy()` above.
    """
    # "darf ausfahren" ist Markisen-Sprache; Frostsperre und Sturmposition
    # sind keine Ausfahrt.
    free_word = "darf ausfahren" if slots == AWNING_GUARD_SLOTS else "frei"
    from .awning_guard import guard_status, resolve_guard_config

    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "")
    config = resolve_guard_config(dict(entry.options or {}), shutter, slots)
    status = (
        guard_status(data, cover, state_key) if state_key else guard_status(data, cover)
    )

    rows: list[str] = []
    for slot in slots:
        entity_key, on_key, off_key, states_key = sun_condition_keys(slot)
        entity_id = str(config.get(entity_key) or "").strip()
        if not entity_id:
            rows.append(f"| {slot} | – | – | – | nicht eingerichtet |")
            continue
        # Vorher hart auf "nicht invertiert" beschriftet - fuer den
        # Eis-Slot (Vorgabe: invertiert) stand hier "einfahren ab -2 / frei
        # unter 2", tatsaechlich gilt genau das Gegenteil ("Gefahr unter -2,
        # frei ab 2"). Seit die Invertierung per Checkbox auch fuer Wind und
        # Regen einstellbar ist, waere das an jedem invertierten Slot falsch,
        # nicht nur an einem, den ohnehin niemand liest.
        if _is_set(config.get(states_key)):
            limits = f"Zustände: {_fmt(config.get(states_key))}"
        elif entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
            invert_stored = config.get(sun_condition_invert_key(slot))
            limits = "aus = Gefahr" if invert_stored else "an = Gefahr"
        else:
            inverted = numeric_inverted(config, slot)
            limits = (
                f"Gefahr unter {_fmt(config.get(on_key))} / "
                f"frei ab {_fmt(config.get(off_key))}"
                if inverted
                else f"einfahren ab {_fmt(config.get(on_key))} / "
                f"frei unter {_fmt(config.get(off_key))}"
            )
        hit = [r for r in (status.get("reasons") or []) if r.split(":")[0] == slot]
        verdict = "⛔ " + ", ".join(hit) if hit else "✅ frei"
        rows.append(
            f"| {slot} | `{entity_id}` | {_state_of(hass, entity_id)} | "
            f"{limits} | {verdict} |"
        )

    out = [
        title,
        "",
        "| Schutz | Sensor | Wert jetzt | Schwellen | Ergebnis |",
        "| --- | --- | --- | --- | --- |",
        *rows,
        "",
    ]

    # Ein Wort statt einer Zahl und keine Zustandsliste dahinter: in dieser
    # Funktion ist "nicht auswertbar" die Gefahr, die Markise faehrt also ein
    # und nie wieder aus – und in der Tabelle daneben steht eine Schwelle, die
    # so aussieht, als wuerde sie geprueft. Gemeldet als "mein Regensensor
    # liefert nur nass und trocken".
    for slot in slots:
        entity_key, _on, _off, states_key = sun_condition_keys(slot)
        entity_id = str(config.get(entity_key) or "").strip()
        if not entity_id or _is_set(config.get(states_key)):
            continue
        if entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
            continue
        state = hass.states.get(entity_id)
        if state is None or state.state in ("unknown", "unavailable"):
            continue
        try:
            float(state.state)
        except (TypeError, ValueError):
            out += [
                f"> ⚠️ `{entity_id}` meldet **{state.state}** – keine Zahl, und "
                f"für **{slot}** ist keine Zustandsliste hinterlegt. Ein Wert, "
                "der sich nicht mit der Schwelle vergleichen lässt, gilt hier "
                "als **Gefahr**: der Schutz greift. Im "
                "Formular die Zustände ankreuzen, die Gefahr bedeuten.",
                "",
            ]

    if not status:
        out += [
            "> ℹ️ Der Schutz hat in diesem Lauf noch nicht ausgewertet – nach "
            "der nächsten Minute steht hier ein Ergebnis.",
            "",
        ]
    else:
        release_at = status.get("release_at")
        if release_at is not None:
            remaining = max(0, int(round((release_at - time.monotonic()) / 60)))
            out.append(f"Freigabe frühestens in {remaining} min.")
            out.append("")
        out.append(
            f"**Ergebnis: {'gesperrt' if status.get('barred') else free_word}**"
            + (
                f" · Grund: {', '.join(status.get('reasons') or [])}"
                if status.get("barred")
                else ""
            )
        )
        out.append("")

    # Die Einheitenprüfung steht bewusst *hinter* dem Ergebnis, aber nicht
    # hinter einem Ausstieg: gerade die frisch eingerichtete Markise, deren
    # Schutz noch nie ausgewertet hat, ist der Fall, in dem die Schwelle noch
    # nie zugeschlagen hat – und genau der, in dem sie falsch stehen kann.
    # Ein Windwert in m/s neben einer Schwelle in km/h ist der W/m²-Fehler noch
    # einmal, nur gefaehrlicher: Faktor 3,6 daneben heisst, dass die Markise
    # nie einfaehrt. Der Wert allein sagt es nicht – die Einheit schon.
    # Eine Shutter-Pilot-eigene Entität als Schutzsensor ist immer ein
    # Fehlklick, und ein folgenschwerer: der Auto-Schalter eines Bereichs steht
    # dauerhaft auf "on", also gilt die Gefahr als dauerhaft vorliegend und die
    # Markise fährt nie wieder aus. Von aussen sieht das aus wie ein defekter
    # Antrieb. Die Domäne `switch` bleibt zulässig – ein eigener Sperrschalter
    # ist ein sinnvoller Windwächter-Ersatz –, nur die eigenen nicht.
    own_prefixes = ("switch.shutter_pilot_", "sensor.shutter_pilot_")
    for slot in AWNING_GUARD_SLOTS:
        entity_id = str(config.get(sun_condition_keys(slot)[0]) or "").strip()
        if entity_id.startswith(own_prefixes):
            out += [
                f"> ⚠️ Als **{slot}**-Sensor steht `{entity_id}` – das ist eine "
                "Entität von Shutter Pilot selbst, kein Messwert. Ein "
                "Auto-Schalter steht dauerhaft auf \u201eon\u201c, die Gefahr gilt damit "
                "als dauerhaft vorliegend und die Markise fährt **nie wieder "
                "aus**. Hier gehört der Sensor der Wetterstation hin.",
                "",
            ]

    wind_entity = str(
        config.get(sun_condition_keys(AWNING_GUARD_WIND)[0]) or ""
    ).strip()
    if wind_entity:
        state = hass.states.get(wind_entity)
        unit = str((state.attributes.get("unit_of_measurement") if state else "") or "")
        try:
            threshold = float(
                config.get(sun_condition_keys(AWNING_GUARD_WIND)[1])
            )
        except (TypeError, ValueError):
            threshold = None
        if unit.lower() in ("m/s", "m/s²") and threshold is not None and threshold > 25:
            out += [
                f"> ⚠️ `{wind_entity}` misst in **{unit}**, die Einfahrschwelle "
                f"steht auf **{threshold:.10g}**. In m/s sind das "
                f"{threshold * 3.6:.0f} km/h – dieser Wert wird nie erreicht, "
                "die Markise fährt also nie ein. 25 km/h entsprechen rund "
                "7 m/s.",
                "",
            ]

    # Derselbe Fehler wie beim Wind, nur in beide Richtungen möglich: eine
    # Regenrate (mm/h) mit einer Schwelle aus dem Bereich einer Tagessumme
    # verwechselt lässt den Schutz kaum greifen – eine Tagessumme mit einer
    # Raten-Schwelle verwechselt sperrt dagegen ab dem ersten Tropfen bis
    # Mitternacht, nicht nur während es tatsächlich regnet. Beides sieht von
    # außen wie ein defekter Antrieb aus, ist aber eine Einheit, die zur
    # Schwelle nicht passt – der Ecowitt-Fall aus 2.20.0, nur am Export
    # gefunden statt im Forum gemeldet.
    rain_entity = str(
        config.get(sun_condition_keys(AWNING_GUARD_RAIN)[0]) or ""
    ).strip()
    if rain_entity:
        state = hass.states.get(rain_entity)
        unit = str((state.attributes.get("unit_of_measurement") if state else "") or "").lower()
        try:
            threshold = float(config.get(sun_condition_keys(AWNING_GUARD_RAIN)[1]))
        except (TypeError, ValueError):
            threshold = None
        if unit == "mm/h" and threshold is not None and threshold > 15:
            out += [
                f"> ⚠️ `{rain_entity}` misst eine **Regenrate** (mm/h), die "
                f"Einfahrschwelle steht auf **{threshold:.10g}**. Das entspricht "
                "schon Starkregen – ein gewöhnlicher Schauer erreicht das kaum, "
                "der Schutz greift also selten. Übliche Werte liegen bei "
                "0,1–2 mm/h.",
                "",
            ]
        elif unit in ("mm", "l/m²") and threshold is not None and threshold < 0.5:
            out += [
                f"> ⚠️ `{rain_entity}` misst eine **Regensumme**, keine Rate. "
                f"Die Schwelle **{threshold:.10g}** wird oft schon vom ersten "
                "Tropfen überschritten – der Schutz sperrt dann ab dem ersten "
                "Regen bis zum Reset des Sensors, nicht nur während es "
                "tatsächlich regnet.",
                "",
            ]

    # Analog zum Wind: eine Frostschwelle, die nach °C gedacht ist, aber an
    # einem °F-Sensor hängt, wird so gut wie nie erreicht – der Schutz greift
    # dann praktisch nie.
    ice_entity = str(
        config.get(sun_condition_keys(AWNING_GUARD_ICE)[0]) or ""
    ).strip()
    if ice_entity:
        state = hass.states.get(ice_entity)
        unit = str((state.attributes.get("unit_of_measurement") if state else "") or "")
        try:
            threshold = float(config.get(sun_condition_keys(AWNING_GUARD_ICE)[1]))
        except (TypeError, ValueError):
            threshold = None
        if unit in ("°F", "F") and threshold is not None and -20 <= threshold <= 20:
            celsius_equivalent = (threshold - 32) * 5 / 9
            out += [
                f"> ⚠️ `{ice_entity}` misst in **°F**, die Frostschwelle "
                f"**{threshold:.10g}** sieht nach einem in °C gedachten Wert "
                f"aus. In °F entspricht das {celsius_equivalent:.1f} °C – ein "
                "Frost, der so gut wie nie erreicht wird.",
                "",
            ]
    return out


def _dusk_row(
    hass: HomeAssistant, shutter: dict[str, Any], data: dict[str, Any]
) -> list[str]:
    """The dusk-retract verdict for one awning, value and threshold included.

    Reads the raw evaluation, not the runtime "already retracted" flag: the
    condition can hold every minute for hours, and this line should say so
    every time it is read, not only once.
    """
    entity_key, on_key, off_key, states_key = sun_condition_keys(AWNING_DUSK_SLOT)
    entity_id = str(shutter.get(entity_key) or "").strip()
    if not entity_id:
        return []

    if _is_set(shutter.get(states_key)):
        limits = f"Zustände: {_fmt(shutter.get(states_key))}"
    elif entity_id.startswith(BOOLEAN_CONDITION_DOMAINS):
        invert_stored = shutter.get(sun_condition_invert_key(AWNING_DUSK_SLOT))
        limits = "aus = dunkel" if invert_stored else "an = dunkel"
    else:
        invert_stored = shutter.get(sun_condition_invert_key(AWNING_DUSK_SLOT))
        inverted = bool(
            invert_stored
            if invert_stored is not None
            else AWNING_DUSK_SLOT in INVERTED_BY_DEFAULT_SLOTS
        )
        limits = (
            f"dunkel unter {_fmt(shutter.get(on_key))} / hell ab {_fmt(shutter.get(off_key))}"
            if inverted
            else f"dunkel ab {_fmt(shutter.get(on_key))} / hell unter {_fmt(shutter.get(off_key))}"
        )

    met = awning_dusk_condition_met(hass, shutter, data)
    verdict = "⛔ eingefahren gehalten" if met else "✅ frei"
    return [
        "Dämmerungs-Automatik:",
        "",
        f"`{entity_id}` meldet {_state_of(hass, entity_id)} · {limits} · {verdict}",
        "",
    ]


def _drive_command_note(
    hass: HomeAssistant, shutter: dict[str, Any]
) -> list[str]:
    """Which cover service this drive actually receives.

    "It goes the wrong way" is a question nobody can answer from the positions
    alone: on a drive without positioning Shutter Pilot cannot send a number,
    it sends open_cover or close_cover – and which of the two ends up meaning
    "extend" is a property of the wiring, not of this configuration. Naming the
    two commands turns the question into something the reporter can check in
    two clicks under Developer Tools.
    """
    entity_id = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not entity_id:
        return []
    state = hass.states.get(entity_id)
    try:
        features = int((state.attributes.get("supported_features") if state else 0) or 0)
    except (TypeError, ValueError):
        features = 0
    # CoverEntityFeature.SET_POSITION == 4. Unknown (no state) is treated as
    # "can position": that is what _send_position() does too.
    if not state or features & 4:
        return []

    guarded = has_guard(shutter)
    rest = get_position_for_role(shutter, rest_role(shutter))
    active = get_position_for_role(
        shutter, ROLE_SUN_PROTECT if guarded else ROLE_CLOSED
    )

    def _service(pos: float) -> str:
        return "cover.open_cover" if pos >= 50 else "cover.close_cover"

    # Drei Geraetearten, drei Wortpaare. Die Ruhestellung ist bei der Markise
    # "eingefahren", beim Dachfenster "geschlossen" und beim Rollladen "offen"
    # – dieselbe Rolle, drei Bedeutungen.
    if is_window(shutter):
        rest_word, active_word = "Schließen", "Öffnen"
    elif is_awning(shutter):
        rest_word, active_word = "Einfahren", "Ausfahren"
    else:
        rest_word, active_word = "Öffnen", "Schließen"
    lines = [
        f"> ℹ️ `{entity_id}` meldet keine Positionierung. Gefahren wird deshalb "
        f"nicht die Zahl, sondern ein Kommando: **{rest_word}** "
        f"({rest:.0f} %) = `{_service(rest)}`, **{active_word}** "
        f"({active:.0f} %) = `{_service(active)}`. Fährt der Antrieb "
        "verkehrt herum, sind die beiden Positionen zu tauschen – oder das "
        "Kommando stimmt schon und die Verdrahtung dreht es um; das lässt sich "
        "unter Werkzeuge ▸ Aktionen mit beiden Diensten einzeln prüfen.",
    ]
    my_entity = str(shutter.get(CONF_MY_POSITION_ENTITY) or "").strip()
    if my_entity:
        try:
            my_pct = float(shutter.get(CONF_MY_POSITION_PCT, DEFAULT_MY_POSITION_PCT))
        except (TypeError, ValueError):
            my_pct = float(DEFAULT_MY_POSITION_PCT)
        lines.append(
            f"> ℹ️ Zwischenstellungen im Bereich {my_pct - MY_POSITION_TOLERANCE_PCT:.0f}"
            f"–{my_pct + MY_POSITION_TOLERANCE_PCT:.0f} % werden über "
            f"`{my_entity}` als angelernte „My\"-Position gefahren."
        )
    elif is_awning(shutter) and shutter.get(CONF_AWNING_TRACK_ENABLED):
        lines.append(
            "> ⚠️ „Ausfahrlänge nach Sonnenhöhe\" ist eingeschaltet, aber dieser "
            "Antrieb kann keine Zwischenstellung anfahren – jeder Wert ab 50 % "
            "wird zu „ganz ausfahren\". Entweder eine „My\"-Position "
            "hinterlegen oder die Nachführung ausschalten."
        )
    return [*lines, ""]


def _awning_silent_notes(shutter: dict[str, Any]) -> list[str]:
    """Shutter settings left on an awning, where they mean nothing.

    Same class as `_silent_setting_notes()`: stored, shown in the table above,
    and never read. Converting a shutter deletes them, but a configuration
    written by hand or carried over from an older version can still have them.
    """
    leftovers = [key for key in AWNING_UNUSED_KEYS if _is_set(shutter.get(key))]
    if not leftovers:
        return []
    return [
        "> ⚠️ An dieser Markise stehen Rollladen-Einstellungen, die hier nichts "
        f"bedeuten und nicht gelesen werden: `{'`, `'.join(leftovers)}`. "
        "Sie einmal im Formular zu speichern räumt sie weg.",
        "",
    ]


def _window_silent_notes(
    shutter: dict[str, Any], area: dict[str, Any] | None
) -> list[str]:
    """Warum ein frisch angelegtes Dachfenster nichts tut.

    Es faehrt in keinem Zeitplan mit – geoeffnet wird es allein ueber den
    Sonnenschutz seines Bereichs. Ist der aus oder steht dort keine Bedingung,
    passiert schlicht nie etwas, und von aussen sieht das wie ein Defekt aus:
    "nachdem ich ein Rollo zu Dachfenster importiert hatte gab es leider
    keinerlei Funktion" (hollizone).
    """
    out: list[str] = []
    leftovers = [key for key in WINDOW_UNUSED_KEYS if _is_set(shutter.get(key))]
    if leftovers:
        out.append(
            "> ⚠️ An diesem Dachfenster stehen Rollladen-Einstellungen, die "
            "hier nichts bedeuten und nicht gelesen werden: "
            f"`{'`, `'.join(leftovers)}`. Sie einmal im Formular zu speichern "
            "räumt sie weg."
        )
    if area is None:
        out.append(
            "> ⚠️ Diesem Dachfenster ist kein Bereich zugeordnet – es öffnet "
            "nie."
        )
    elif not area.get(CONF_AREA_SUN_PROTECT_ENABLED, False):
        out.append(
            "> ⚠️ Im Bereich dieses Dachfensters ist der **Sonnenschutz aus**. "
            "Ein Dachfenster fährt in keinem Zeitplan mit – geöffnet wird es "
            "allein darüber. So bleibt es dauerhaft geschlossen; der Regen-, "
            "Wind- und Frostschutz gilt weiterhin."
        )
    elif not any(
        str(area.get(sun_condition_keys(slot)[0]) or "").strip()
        for slot in SUN_CONDITION_SLOTS
    ):
        out.append(
            "> ℹ️ Im Bereich dieses Dachfensters steht **keine Bedingung**. "
            "Ohne eine – üblich ist die Innentemperatur – entscheidet nur noch "
            "der Sonnenstand darüber, wann es öffnet."
        )
    return [*out, ""] if out else []


def _window_contact_note(
    hass: HomeAssistant, shutter: dict[str, Any]
) -> list[str]:
    """Ein Kipp-Zustand, den der Kontakt gar nicht melden kann.

    Ein `binary_sensor` kennt nur on und off. Steht dort trotzdem ein
    Kipp-Zustand wie „gekippt", passiert zweierlei, und beides sieht nach
    einem Fehler der Integration aus:

    * die Kipp-Position wird nie gefahren, weil der Zustand nie eintritt, und
    * der Wechsel offen -> gekippt ist fuer den Sensor **keine Aenderung**.
      Home Assistant feuert dann kein Ereignis, und es sieht aus, als
      reagiere die Steuerung nicht mehr auf den Griff.

    Gemeldet von bjoerg als „nur die Abfrage des Fenstergriffs scheint zu
    haengen". Dieselbe Klasse wie heinzies `open` an einem Binaersensor in
    2.8.1 – nur am anderen Ende der Zustandsliste.
    """
    entity_id = _first_window_entity(shutter.get(CONF_WINDOW_ENTITY_ID))
    if not entity_id:
        return []
    tilted = str(shutter.get(CONF_WINDOW_TILTED_STATE) or "").strip()
    if not tilted or tilted.lower() == "none":
        return []
    if not entity_id.startswith("binary_sensor."):
        return []
    if _canonical_state(tilted) in ("on", "off"):
        return []
    state = hass.states.get(entity_id)
    now = f" (meldet gerade `{state.state}`)" if state is not None else ""
    return [
        f"> ⚠️ `{entity_id}` ist ein Binärsensor{now} und kennt nur „an“ "
        f"und „aus“ – der eingetragene Kipp-Zustand `{tilted}` kann dort nie "
        "eintreten. Die Kipp-Position wird deshalb nie gefahren, und der "
        "Wechsel von offen auf gekippt ist für den Sensor **keine Änderung**: "
        "es kommt kein Ereignis an, und es sieht aus, als reagiere die "
        "Steuerung nicht mehr auf den Griff. Kipp-Zustand leeren (dann gilt "
        "der Kontakt als zweiwertig) oder eine Entität eintragen, die den "
        "Griff wirklich dreistufig meldet.",
        "",
    ]


def _has_window_contact(shutter: dict[str, Any]) -> bool:
    """True if any of the three possible contacts is configured."""
    return bool(
        _first_window_entity(shutter.get(CONF_WINDOW_ENTITY_ID))
        or _first_window_entity(shutter.get(CONF_WINDOW_ENTITY_ID_2))
        or get_tilt_entity_id(shutter)
    )


def _deferred_close_note(hass: HomeAssistant, shutter: dict[str, Any]) -> list[str]:
    """Warum zur Schliesszeit gar nichts faehrt, obwohl alles eingestellt ist.

    "Nachholen wenn Fenster offen" merkt die Abendfahrt vor und laesst den
    Rollladen stehen; erst der Haken darunter faehrt ihn schon jetzt auf die
    Fensterposition. Beide Beschriftungen sprachen lange nur von "offen" – der
    Fahrweg fragt aber `is_window_open_or_tilted()`. Mit einem gekippten
    Fenster sieht "es passiert gar nichts" deshalb nach einem Defekt aus, und
    genau so kam es zweimal an: bjoerg zu 2.18.0 ("im Schlafzimmer hat sich gar
    nichts bewegt") und c.radi ("wenn das Fenster auf gekippt steht, wird der
    Rollladen gar nicht geschlossen"). Beide Male war nichts kaputt.
    """
    if has_guard(shutter):
        # Markise und Dachfenster haben keinen Fensterkontakt; ein
        # uebriggebliebener Schluessel wird schon als solcher gemeldet.
        return []
    if not shutter.get(CONF_DRIVE_AFTER_CLOSE):
        return []
    if shutter.get(CONF_WINDOW_VENT_WHILE_OPEN):
        return []
    if not _has_window_contact(shutter):
        # Ohne Kontakt tritt "Fenster offen" nie ein – der Haken tut nichts,
        # und ein Hinweis darauf waere Rauschen.
        return []

    tilt_pos = _fmt(shutter.get(CONF_POSITION_WHEN_WINDOW_TILTED, 50))
    if has_tilt_state(shutter):
        open_pos = _fmt(shutter.get(CONF_POSITION_WHEN_WINDOW_OPEN, 100))
        would = (
            f"auf `position_when_window_open` ({open_pos} %) bzw. "
            f"`position_when_window_tilted` ({tilt_pos} %)"
        )
    else:
        would = f"auf `position_when_window_tilted` ({tilt_pos} %)"

    state = get_window_state(hass, shutter)
    now = ""
    if state in ("open", "tilted"):
        word = "offen" if state == "open" else "gekippt"
        now = f" Das Fenster steht **gerade {word}**."

    return [
        "> ℹ️ **„Nachholen wenn Fenster offen oder gekippt“ ist an**, **„Bei "
        "offenem oder gekipptem Fenster schon auf die Lüftungsposition "
        "fahren“ ist aus** – "
        "solange das Fenster offen *oder gekippt* ist, fährt dieser Rollladen "
        "zur Schließzeit **gar nicht**. Die volle Fahrt wird vorgemerkt und "
        "erst beim Schließen des Fensters ausgeführt. Mit dem zweiten Haken "
        f"fährt er schon jetzt {would}.{now}",
        "",
    ]


def _silent_setting_notes(shutter: dict[str, Any]) -> list[str]:
    """Settings that are stored, look like they work, and do nothing.

    Both come from the same trap: a value the form still shows – or showed in
    an older version – while a switch next to it decides that something else
    is read instead. In the table below they sit next to the values that do
    apply, and nothing tells them apart.
    """
    notes: list[str] = []

    if not shutter.get(CONF_SUN_GEOMETRY_OVERRIDE):
        own = [key for key in _GEOMETRY_KEYS if _is_set(shutter.get(key))]
        # Nur das *ausgeschaltete* Häkchen ist eine Abweichung. Eingeschaltet
        # steht es auf der Vorgabe und beschreibt nichts, was der Bereich nicht
        # ohnehin täte – als Warnung wäre es Rauschen an fast jedem Rollladen.
        if shutter.get(CONF_AREA_ELEVATION_ENABLED) is False:
            own.insert(0, CONF_AREA_ELEVATION_ENABLED)
        if own:
            notes.append(
                "> ⚠️ Eigene Werte für Sonnenhöhe/Fensterrichtung sind "
                f"hinterlegt ({', '.join(f'`{k}`' for k in own)}), aber "
                "**„Eigene Ausrichtung\" ist aus** – es gelten die Werte des "
                "Bereichs."
            )

    window_id = shutter.get(CONF_WINDOW_ENTITY_ID)
    if _is_set(window_id) and not has_tilt_state(shutter):
        open_pos = shutter.get(CONF_POSITION_WHEN_WINDOW_OPEN)
        tilt_pos = shutter.get(CONF_POSITION_WHEN_WINDOW_TILTED)
        if _is_set(open_pos) and _is_set(tilt_pos) and open_pos != tilt_pos:
            notes.append(
                "> ⚠️ Ohne Kipp-Zustand ist der Kontakt zweiwertig, gefahren "
                f"wird immer `position_when_window_tilted` ({_fmt(tilt_pos)} %) "
                f"– auch bei „offen\". `position_when_window_open` "
                f"({_fmt(open_pos)} %) wird nie benutzt."
            )

    return [*notes, ""] if notes else []


def _shade_position_note(
    hass: HomeAssistant,
    area: dict[str, Any],
    shutter: dict[str, Any],
    data: dict[str, Any],
) -> list[str]:
    """Which shading position applies right now, and where it came from.

    With three possible sources – a helper entity, the second position behind
    its condition, the ordinary one – "it went to 40 %" stops being
    self-explanatory. And a second position stored without the area ever
    carrying its condition is the silent-setting class again: saved, visible,
    never used.
    """
    if is_awning(shutter):
        return []
    pos, why = resolve_shade_position(
        hass, area, shutter, _shielded(data, str(area.get(CONF_AREA_ID) or ""))
    )
    out: list[str] = []
    if why == "entity":
        entity_id = str(shutter.get(CONF_POSITION_SUN_PROTECT_ENTITY) or "").strip()
        out.append(
            f"Beschattungsposition jetzt: **{pos:.0f} %** – aus `{entity_id}`, "
            "die festen Positionen gelten nicht."
        )
    elif why in ROLE_SUN_PROTECT_LEVELS:
        level = ROLE_SUN_PROTECT_LEVELS.index(why) + 1
        shown = (
            "Höhe unverändert"
            if position_kept(shutter, why)
            else f"**{pos:.0f} %**"
        )
        out.append(
            f"Beschattungsposition jetzt: {shown} – **Stufe {level}**, "
            "ihre Bedingung im Bereich trifft zu."
        )
    elif why == ROLE_SUN_PROTECT_ALT:
        out.append(
            f"Beschattungsposition jetzt: **{pos:.0f} %** – zweite Position, "
            "die Bedingung des Bereichs trifft zu."
        )
    elif has_alt_shade_position(shutter):
        out.append(
            f"Beschattungsposition jetzt: **{pos:.0f} %** – normale Position, "
            "die Bedingung für die zweite trifft nicht zu."
        )
    if has_alt_shade_position(shutter) and not str(
        area.get(sun_condition_keys(SUN_PROTECT_ALT_CONDITION_SLOT)[0]) or ""
    ).strip():
        out.append(
            "> ⚠️ Eine zweite Beschattungsposition ist hinterlegt "
            f"(`{CONF_POSITION_SUN_PROTECT_ALT}`), aber im Bereich steht keine "
            "Bedingung dafür – sie wird nie gefahren."
        )
    if burglar_active(hass, shutter):
        out.append(
            "> ℹ️ Einbruchschutz **aktiv** – der Rollladen bleibt auf seiner "
            "Einbruchschutz-Position; Hochfahren, Beschattung und Lüften warten."
        )
    elif privacy_active(hass, shutter):
        stage = " (zweite Stufe)" if privacy2_active(hass, shutter) else ""
        out.append(
            f"> ℹ️ Sichtschutz **aktiv**{stage} – der Rollladen steht auf der "
            "Sichtschutz-Position; Hochfahren, Beschattung und Lüften warten."
        )
    for level in SHADE_LEVELS:
        if has_shade_level(shutter, level) and not str(
            area.get(sun_condition_keys(SHADE_LEVEL_CONDITION_SLOTS[level - 1])[0]) or ""
        ).strip():
            out.append(
                f"> ⚠️ Beschattungsstufe {level} ist am Rollladen hinterlegt, aber "
                "im Bereich steht keine Bedingung dafür – sie wird nie gefahren."
            )
    if not shading_enabled(shutter):
        out.append(
            "> ℹ️ Dieser Rollladen ist von der Beschattung **abgemeldet** "
            "(Haken „An der Beschattung teilnehmen\"). Zeitplan, Lüften und "
            "Fensterkontakt laufen weiter."
        )
    return [*out, ""] if out else []


def _drive_verdict(
    hass: HomeAssistant,
    entry: ConfigEntry,
    shutter: dict[str, Any],
    area: dict[str, Any] | None,
    data: dict[str, Any],
    sun_protect_area_ids: set[str],
    now: datetime,
) -> list[str]:
    """Why an automated opening would not run for this shutter right now.

    "It never goes up in the morning" is the second most reported thing after
    "it never shades", and until now nothing in this report answered it: every
    gate on that path is silent. It leaves no trace in the runtime markers
    either – all you saw was that nothing had been driven, which is the
    symptom, not the cause.

    Read-only throughout. should_skip_automated_up() only reads the position
    store, and automated_up_blocked() goes through the same _memory_copy() the
    shading check uses.
    """
    if has_guard(shutter):
        return []
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
    if not cover or area is None:
        return []

    lines = ["Automatisches Hochfahren, Stand jetzt:", ""]
    reasons: list[str] = []

    if not is_system_enabled(hass, entry):
        reasons.append("Der Hauptschalter steht auf **aus**.")
    if not is_auto_enabled(hass, entry, area):
        reasons.append(
            f"Die Automatik des Bereichs "
            f"„{area.get(CONF_AREA_NAME) or area.get(CONF_AREA_ID)}\" steht auf **aus**."
        )
    if not is_shutter_automation_enabled(hass, entry, shutter):
        reasons.append("Die Automatik **dieses Rollladens** steht auf aus.")

    blocked = automated_up_blocked(
        hass, area, _shielded(data, str(area.get(CONF_AREA_ID) or "")), now
    )
    if blocked == "weekend":
        reasons.append(
            "„Am Wochenende nicht hochfahren\" greift – heute gilt der "
            "Wochenend-Zeitplan (Kalender oder Sondertage-Sensor)."
        )
    elif blocked == "condition":
        reasons.append("Die Bedingung „nicht hochfahren\" trifft gerade zu.")

    pause_end = hand_pause_until(hass, entry, area, cover)
    if pause_end is not None:
        reasons.append(
            "Pause nach einer Handfahrt bis "
            f"{dt_util.as_local(pause_end).strftime('%H:%M')} – eine ausfallende "
            "Fahrt wird danach nachgeholt."
        )

    # The manual override, spelled out. It is the one gate that keeps working
    # after everything else has been ruled out, and the report used to show
    # only "Quelle: manual" – true, and no help at all.
    if pause_end is None and should_skip_automated_up(
        hass, entry, shutter, data, sun_protect_area_ids, within_up_window=True,
        area=area,
    ):
        if is_cover_sun_protected(data, cover):
            reasons.append(
                "Der Rollladen steht unter Beschattung – ganz zu öffnen würde "
                "sie aufheben."
            )
        else:
            store = get_position_store(hass, entry.entry_id)
            pos = store.get_position_sync(cover)
            reasons.append(
                "Eine **von Hand gefahrene Position** "
                + (f"({pos:.0f} %) " if pos is not None else "")
                + "blockiert das Öffnen (Einstellung „Manuelle Übersteuerung\" "
                "im Bereich)."
            )

    if reasons:
        lines += [f"- ❌ {r}" for r in reasons]
    else:
        lines.append(
            "- ✅ Nichts hält das Öffnen auf. Ob heute schon gefahren wurde, "
            "steht unter „Laufender Zustand\"."
        )
    lines.append("")
    return lines


def _shading_verdict(
    hass: HomeAssistant,
    area: dict[str, Any],
    shutter: dict[str, Any],
    data: dict[str, Any],
    elev: float | None,
    azim: float | None,
    blocked: str = "",
    fresh_runtime: bool = False,
) -> list[str]:
    """Run the real shading decision for one shutter and explain the outcome.

    `blocked` names the switch that stops this shutter from being driven at
    all. The decision is still worth printing – it is what the configuration
    says – but on its own it reads like a promise the integration will not keep.

    `fresh_runtime` says the markers were wiped moments ago by a reload, which
    makes a divergence the expected reading rather than a finding.
    """
    cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "")
    geo = resolve_shading_config(area, shutter)

    # A copy, so documenting the state does not change it.
    memory = _memory_copy(data, str(area.get(CONF_AREA_ID) or ""), cover)

    geometry_ok = sun_protect_conditions_met(elev, azim, geo)
    season_ok = season_allows_shading(area)
    cond_rows, conditions_ok = _condition_rows(hass, geo, memory)

    e_min, e_max = get_elevation_bounds(geo)
    a_min, a_max = get_azimuth_bounds(geo)
    az_used = bool(geo.get("azimuth_enabled", False))

    elev_txt = "–" if elev is None else f"{elev:.1f}°"
    lines = [
        "- Sonnenhöhe: nicht geprüft (Option aus), gemessen " + elev_txt
        if not elevation_used(geo)
        else (
            f"- Elevation {elev_txt} in [{e_min:.1f}° – {e_max:.1f}°]: "
            f"{'✅' if elev is not None and e_min <= elev <= e_max else '❌'}"
        ),
        # Die eigene Prüfung, nicht geometry_ok: das ist Höhe *und* Richtung
        # zusammen, also stand hier abends ein ❌ an einer Richtung, die
        # tagsüber gepasst hatte – und daneben, in derselben Klammer, der Wert
        # samt Bereich, der das Gegenteil zeigte. Ein Bericht, dessen Zeilen
        # sich widersprechen, kostet mehr Zeit als er spart.
        "- Fensterrichtung: "
        + (
            f"{'✅' if azimuth_in_sun_protect_range(azim, geo) else '❌'} "
            f"({'–' if azim is None else f'{azim:.1f}°'} in "
            f"[{a_min:.0f}° – {a_max:.0f}°])"
            if az_used
            else "nicht geprüft (Option aus)"
        ),
        f"- Beschattungszeitraum: {'✅' if season_ok else '❌'}",
    ]
    # Die Uhrzeit-Grenze steht nur da, wenn sie gesetzt ist – sonst stünde an
    # jedem Rollladen eine Zeile, die nichts beschreibt.
    moment = dt_util.as_local(dt_util.now())
    window_ok = shading_time_window_ok(geo, moment)
    if _is_set(geo.get(CONF_AREA_SHADE_FROM)) or _is_set(geo.get(CONF_AREA_SHADE_TO)):
        lines.append(
            f"- Uhrzeit {moment.strftime('%H:%M')} in "
            f"[{_fmt(geo.get(CONF_AREA_SHADE_FROM))} – "
            f"{_fmt(geo.get(CONF_AREA_SHADE_TO))}]: "
            f"{'✅' if window_ok else '❌'}"
        )
    lines.append(f"- Zusätzliche Bedingungen: {'✅' if conditions_ok else '❌'}")
    should = geometry_ok and season_ok and conditions_ok and window_ok
    lines.append("")
    lines.append(
        f"**Ergebnis: {'beschatten' if should else 'nicht beschatten'}** · "
        f"gemerkter Zustand: "
        f"{'beschattet' if is_cover_sun_protected(data, cover) else 'nicht beschattet'}"
    )
    if blocked:
        lines.append("")
        lines.append(
            f"> ⚠️ {blocked} steht auf **aus**. Diese Entscheidung wird berechnet, "
            "aber nicht gefahren – die Beschattung bleibt aus, egal was hier steht."
        )
    elif should != is_cover_sun_protected(data, cover) and fresh_runtime:
        lines.append("")
        lines.append(
            "> ℹ️ Entscheidung und gemerkter Zustand gehen auseinander, weil die "
            "Integration gerade neu geladen wurde – der Merker ist dabei leer "
            "geworden und steht nach der nächsten Minute wieder. Kein Fehler."
        )
    elif should != is_cover_sun_protected(data, cover):
        lines.append("")
        lines.append(
            "> ⚠️ Entscheidung und gemerkter Zustand gehen auseinander. Das ist "
            "normal, solange eine Haltezeit läuft oder die Minute noch nicht "
            "vorbei ist – bleibt es so, gehört es in den Fehlerbericht."
        )
    lines.append("")
    return lines + cond_rows


async def async_build_export(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, Any]:
    """Build the export as markdown plus the raw options behind it."""
    data = hass.data.get(DOMAIN, {}).get(entry.entry_id, {})
    if not isinstance(data, dict):
        data = {}

    areas = entry.options.get(CONF_AREAS, [])
    areas = [a for a in areas if isinstance(a, dict)] if isinstance(areas, list) else []
    shutters = entry.options.get(CONF_SHUTTERS, [])
    shutters = (
        [s for s in shutters if isinstance(s, dict)] if isinstance(shutters, list) else []
    )
    areas_by_id = {str(a.get(CONF_AREA_ID) or ""): a for a in areas}

    elev, azim = get_sun_angles(hass)
    sun_protect_area_ids = sun_protect_area_ids_from_options(areas)
    store = get_position_store(hass, entry.entry_id)
    now = dt_util.as_local(dt_util.now())

    # Jedes Speichern im Panel laedt den Entry neu, und dabei gehen alle
    # Laufzeit-Merker verloren. Wer danach exportiert – also fast jeder, der
    # gerade etwas umgestellt hat – bekam eine Tabelle voller Striche und die
    # Aufforderung, das zu melden.
    started = data.get("_runtime_started")
    age_minutes: float | None = None
    if isinstance(started, datetime):
        age_minutes = max(0.0, (dt_util.utcnow() - started).total_seconds() / 60.0)
    fresh_runtime = age_minutes is not None and age_minutes < 5

    # Which build produced this report matters more than anything else in it –
    # half the answers in the forum are "that is fixed in the newer version".
    version = "?"
    try:
        integration = await async_get_integration(hass, DOMAIN)
        version = str(integration.version or "?")
    except Exception:  # pragma: no cover - version is nice to have, not vital
        pass

    out: list[str] = [
        f"## Shutter Pilot {version} – Einstellungs-Export",
        "",
        f"Erstellt: {now.strftime('%Y-%m-%d %H:%M %Z')} · "
        f"Home Assistant {HA_VERSION} · "
        f"Sonne: Elevation {'–' if elev is None else f'{elev:.1f}°'}, "
        f"Azimut {'–' if azim is None else f'{azim:.1f}°'}",
        "",
        f"System aktiv: {'ja' if is_system_enabled(hass, entry) else '**nein**'}",
        "",
        # Im einfachen Modus sieht der Nutzer nur einen Teil der Felder – wer
        # im Forum antwortet, muss wissen, ob "das Feld gibt es bei mir nicht"
        # daran liegt.
        "Panel-Modus: "
        + (
            "einfach (Experten-Felder ausgeblendet, soweit nicht benutzt)"
            if effective_ui_mode(entry.options) == UI_MODE_SIMPLE
            else "Experte"
        ),
        "",
    ]

    globals_ = {
        key: value
        for key, value in (entry.options or {}).items()
        if key not in (CONF_AREAS, CONF_SHUTTERS)
    }
    if globals_:
        out += ["### Allgemeine Einstellungen", "", *_settings_table(globals_)]

    for area in areas:
        area_id = str(area.get(CONF_AREA_ID) or "")
        name = str(area.get(CONF_AREA_NAME) or area_id)
        out += [
            f"### Bereich „{name}\" (`{area_id}`)",
            "",
            f"Modus: `{_fmt(area.get(CONF_AREA_MODE))}` · "
            f"Automatik: {'an' if is_auto_enabled(hass, entry, area) else '**aus**'} · "
            f"Sonnenschutz: "
            + (
                "aus (nicht eingerichtet)"
                if not area.get(CONF_AREA_SUN_PROTECT_ENABLED)
                else (
                    "an"
                    if is_sun_protect_enabled(hass, entry, area)
                    else "**per Schalter abgeschaltet**"
                )
            ),
            "",
            *_settings_table(area),
        ]
        rows, _ = _condition_rows(hass, area, _memory_copy(data, area_id))
        if rows:
            out += ["Bedingungen des Bereichs, Werte von jetzt:", "", *rows]
        own_rows, _ = _condition_rows(
            hass, area, _memory_copy(data, area_id), _OWN_CONDITION_LABELS
        )
        if own_rows:
            out += ["Weitere Bedingungen des Bereichs, Werte von jetzt:", "", *own_rows]
        # "Warum ist der Rollladen heute unten geblieben" ist sonst nirgends
        # ablesbar: beide Sperren wirken lautlos und lassen keine Spur in den
        # Merkern – da steht dann nur, dass nichts gefahren ist.
        blocked_up = automated_up_blocked(hass, area, _shielded(data, area_id), now)
        if blocked_up:
            out += [
                "> ℹ️ Automatisches **Hochfahren ist heute gesperrt** "
                + (
                    "(Wochenende bzw. Sondertag)."
                    if blocked_up == "weekend"
                    else "(Bedingung \u201enicht hochfahren\u201c trifft zu)."
                )
                + " Runterfahren und Beschattung laufen weiter.",
                "",
            ]

        # Ein Bereich ohne Zeitplan faehrt nur ueber die Beschattung. Ist auch
        # die aus, tut er gar nichts – und das steht sonst nirgends, weil jede
        # einzelne Einstellung fuer sich plausibel aussieht.
        if str(area.get(CONF_AREA_MODE) or "") == AREA_MODE_NONE:
            if area.get(CONF_AREA_SUN_PROTECT_ENABLED):
                out += [
                    "> ℹ️ Kein Zeitplan: dieser Bereich fährt weder nach "
                    "Uhrzeit noch nach Helligkeit oder Sonnenstand. Es gelten nur "
                    "Beschattung und Lüften; am Ende des Beschattungstags wird "
                    "immer geöffnet.",
                    "",
                ]
            else:
                out += [
                    "> ⚠️ Kein Zeitplan **und** kein Sonnenschutz – dieser "
                    "Bereich fährt nichts. Entweder einen Steuerungsmodus wählen "
                    "oder den Sonnenschutz einschalten.",
                    "",
                ]

    # Derselbe Rollladen zweimal angelegt: seit 2.11.1 laesst das Panel es
    # nicht mehr zu, bestehende Konfigurationen tragen es aber weiter. Mit
    # verschiedenen Bereichen faehrt er im Minutentakt hin und her, und in der
    # Liste sieht man zwei Zeilen, die sich auf nichts berufen.
    cover_counts: dict[str, int] = {}
    for entry_shutter in shutters:
        if isinstance(entry_shutter, dict):
            key = str(entry_shutter.get(CONF_COVER_ENTITY_ID) or "").strip()
            if key:
                cover_counts[key] = cover_counts.get(key, 0) + 1

    for shutter in shutters:
        cover = str(shutter.get(CONF_COVER_ENTITY_ID) or "")
        name = str(shutter.get(CONF_NAME) or "")
        up_id = str(shutter.get(CONF_AREA_UP_ID) or "")
        down_id = str(shutter.get(CONF_AREA_DOWN_ID) or "")
        pos = get_cover_current_position(hass, cover)
        record = store.get_record(cover) or {}

        awning = is_awning(shutter)
        heading = f"### {_kind_word(shutter)} `{cover}`"
        if name:
            heading += f" – „{name}\""
        out += [
            heading,
            "",
            f"Position jetzt: {'–' if pos is None else f'{pos:.0f} %'} · "
            f"zuletzt gespeichert: {_fmt(record.get('position'))} "
            f"(Quelle: {_fmt(record.get('source'))}) · "
            f"Automatik: "
            f"{'an' if is_shutter_automation_enabled(hass, entry, shutter) else '**aus**'}",
            "",
        ]
        if awning:
            out += [
                f"Ruhestellung (eingefahren): "
                f"{get_position_for_role(shutter, ROLE_OPEN):.0f} % · "
                f"Beschattung (ausgefahren): "
                f"{get_position_for_role(shutter, ROLE_SUN_PROTECT):.0f} %",
                "",
                f"Beschattungsbereich: `{down_id or '–'}`",
                "",
            ]
        else:
            out += [
                f"Bereich hoch: `{up_id or '–'}` · Bereich runter: `{down_id or '–'}` "
                "(der Runter-Bereich entscheidet über die Beschattung)",
                "",
            ]

        if cover_counts.get(cover.strip(), 0) > 1:
            out += [
                f"> ⚠️ `{cover}` ist **{cover_counts[cover.strip()]}-mal** "
                "angelegt. Jeder Eintrag entscheidet für sich – stehen "
                "verschiedene Bereiche daran, fährt der Rollladen im "
                "Minutentakt hin und her. Einen der Einträge löschen.",
                "",
            ]

        down_area = areas_by_id.get(down_id)
        if down_area is None and down_id:
            out += [
                f"> ⚠️ Bereich `{down_id}` gibt es nicht mehr – dieser Rollladen "
                "wird nie beschattet.",
                "",
            ]
        elif down_area is not None and not down_area.get(
            CONF_AREA_SUN_PROTECT_ENABLED
        ):
            has_own = any(
                str(shutter.get(sun_condition_keys(slot)[0]) or "").strip()
                for slot in SUN_CONDITION_SLOTS
            )
            if has_own or shutter.get(CONF_SUN_GEOMETRY_OVERRIDE):
                out += [
                    "> ⚠️ Hier sind eigene Beschattungs-Einstellungen hinterlegt, "
                    f"aber im Bereich „{down_area.get(CONF_AREA_NAME) or down_id}\" "
                    "ist der Sonnenschutz **aus**. Damit greift keine davon.",
                    "",
                ]

        out += _settings_table(shutter)
        out += _silent_setting_notes(shutter)
        out += _window_contact_note(hass, shutter)
        out += _deferred_close_note(hass, shutter)
        out += _drive_command_note(hass, shutter)

        if awning:
            # Vor die Beschattung, nicht dahinter: die haeufigste Frage an einer
            # Markise ist „warum ist sie nicht draussen", und die Antwort steht
            # oefter hier als in der Geometrie darunter.
            out += _awning_silent_notes(shutter)
            out += _guard_rows(hass, entry, data, shutter)
            out += _dusk_row(hass, shutter, data)
        elif is_window(shutter):
            out += _window_silent_notes(shutter, down_area)
            out += _guard_rows(hass, entry, data, shutter)
        else:
            out += _keep_note(shutter)
            if has_storm_guard(shutter):
                out += _guard_rows(
                    hass, entry, data, shutter, STORM_GUARD_SLOTS,
                    "Windschutz (Raffstore):",
                )
            if has_frost_lock(shutter):
                out += _guard_rows(
                    hass, entry, data, shutter, FROST_LOCK_SLOTS,
                    "Frostsperre:", FROST_LOCK_STATE_KEY,
                )
            lock_id = str(shutter.get(CONF_AUTOMATION_LOCK_ENTITY) or "").strip()
            if lock_id:
                held = "⛔ **gesperrt**, es fährt nichts Automatisches" if (
                    is_shutter_locked(hass, shutter)
                ) else "✅ frei"
                out += [
                    f"Sperr-Entität: `{lock_id}` ({_state_of(hass, lock_id)}) – {held}",
                    "",
                ]

        if down_area is not None and down_area.get(CONF_AREA_SUN_PROTECT_ENABLED):
            if not is_system_enabled(hass, entry):
                blocked = "Der Hauptschalter"
            elif not is_auto_enabled(hass, entry, down_area):
                blocked = (
                    f"Die Automatik des Bereichs "
                    f"„{down_area.get(CONF_AREA_NAME) or down_id}\""
                )
            elif not is_shutter_automation_enabled(hass, entry, shutter):
                blocked = "Die Automatik dieses Rollladens"
            else:
                blocked = ""
            out += [
                "Beschattungs-Prüfung mit den Werten von jetzt:",
                "",
                *_shading_verdict(
                    hass, down_area, shutter, data, elev, azim, blocked,
                    fresh_runtime,
                ),
            ]
            out += _shade_position_note(hass, down_area, shutter, data)

        # Der Fahrplan, unabhaengig von der Beschattung: auch ein Bereich ohne
        # Sonnenschutz faehrt morgens hoch, und genau das war die Frage.
        up_area = areas_by_id.get(up_id)
        out += _drive_verdict(
            hass, entry, shutter, up_area, data, sun_protect_area_ids, now
        )

    out += [
        "### Laufender Zustand",
        "",
        "| Merker | Wert |",
        "| --- | --- |",
        f"| beschattete Rollläden | {_fmt(sorted(data.get('sun_protect_covers', set())))} |",
        f"| gilt als oben | {_fmt(sorted(data.get('covers_driven_up', set())))} |",
        f"| gilt als unten | {_fmt(sorted(data.get('covers_driven_down', set())))} |",
        f"| wartende Nachhol-Fahrten | {_fmt(sorted(data.get('drive_after_close_pending', {})))} |",
        f"| Helligkeits-Phase seit | {_ages(data.get('_b_cond_since'))} |",
        f"| vorgemerkte Hochfahrt (Helligkeit) | {_fmt(sorted(data.get('_pending_up', {})))} |",
        f"| zuletzt von Hand bewegt | {_ages(data.get('_hand_moved_at'))} |",
        f"| Pause nach Handfahrt bis | {_fmt([f'{c}: {t[11:16]}' for c, t in pause_status(hass, entry).items()])} |",
        "| wegen der Pause ausgefallene Fahrten | "
        + _fmt([
            f"{c}: {r.get('direction')}"
            for c, r in data.get("_hand_pause", {}).get("missed", {}).items()
        ])
        + " |",
        f"| Minuten-Ticker läuft | {_fmt(bool(data.get('_minute_ticker_unsub')))} |",
        "| zuletzt geladen | "
        + ("–" if age_minutes is None else f"vor {age_minutes:.0f} min")
        + " |",
        "",
    ]
    if fresh_runtime:
        out += [
            "> ℹ️ Die Integration wurde gerade neu geladen – jedes Speichern im "
            "Panel tut das. Die Merker oben fangen danach wieder bei null an "
            "und füllen sich im Lauf des Tages. Leere Zeilen sind hier also "
            "kein Befund.",
            "",
        ]

    return {
        "markdown": "\n".join(out),
        "options": {"areas": areas, "shutters": shutters, "settings": globals_},
    }
