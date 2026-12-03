"""Push notifications through Home Assistant's notify services.

Asked for by hamanni (simon42 #285): a shutter did not close one evening and
nobody noticed. Shutter Pilot already knows about such things - it fires
events for a failed drive, a protection drive and the emergency, and the guard
knows when a sensor goes silent. Until now turning that into a message on the
phone meant writing an automation; this module does it from the settings.

Decoupled on purpose: it listens to the existing events and reads the guard
state, it never sits in a drive path. A broken notify service can therefore
cost a message, never a drive.
"""

from __future__ import annotations

import logging
import time
from copy import deepcopy
from datetime import datetime
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .const import (
    AWNING_GUARD_STATE_KEY,
    CONF_COVER_ENTITY_ID,
    CONF_NAME,
    CONF_NOTIFY_EMERGENCY,
    CONF_NOTIFY_ENABLED,
    CONF_NOTIFY_FAILED,
    CONF_NOTIFY_QUIET_FROM,
    CONF_NOTIFY_QUIET_TO,
    CONF_NOTIFY_SENSOR,
    CONF_NOTIFY_TARGETS,
    CONF_NOTIFY_WEATHER,
    CONF_SHUTTERS,
    DOMAIN,
    EVENT_AWNING_RETRACTED,
    EVENT_COVER_FAILED,
    EVENT_EMERGENCY,
    FROST_LOCK_STATE_KEY,
    GUARD_REASON_UNAVAILABLE,
    NOTIFY_THROTTLE_SECONDS,
)
from .helpers import register_minute_callback

_LOGGER = logging.getLogger(__name__)

TITLE = "Shutter Pilot"

# Occasions. The settings keys hold one tick each, all on by default: whoever
# switches notifications on wants to hear about trouble.
FAILED = "failed"
WEATHER = "weather"
EMERGENCY = "emergency"
SENSOR = "sensor"
_OCCASION_KEYS = {
    FAILED: CONF_NOTIFY_FAILED,
    WEATHER: CONF_NOTIFY_WEATHER,
    EMERGENCY: CONF_NOTIFY_EMERGENCY,
    SENSOR: CONF_NOTIFY_SENSOR,
}

# Backend texts, in the eleven panel languages. The panel's I18N object is not
# reachable from Python, and a message on a phone must not come out in English
# for a German household.
_TEXTS: dict[str, dict[str, str]] = {
    "de": {
        "failed": "{name} hat {requested} % nicht erreicht, steht bei {actual} %.",
        "failed_unknown": "{name} hat {requested} % nicht erreicht, die Position ist unbekannt.",
        "weather": "{name} ist zum Schutz gefahren: {reasons}.",
        "emergency": "Notfallöffnung ausgelöst durch {sources}.",
        "emergency_failed": "Notfallöffnung: nicht geöffnet: {covers}.",
        "sensor": "{name}: Der Sensor für {slot} liefert keinen Wert.",
        "test": "Testnachricht: Die Benachrichtigungen funktionieren.",
        "wind": "Wind", "rain": "Regen", "ice": "Frost", "rwind": "Sturm",
        "cold": "Frost", "unavailable": "Sensor ohne Wert",
    },
    "en": {
        "failed": "{name} did not reach {requested} %, it is at {actual} %.",
        "failed_unknown": "{name} did not reach {requested} %, its position is unknown.",
        "weather": "{name} moved to safety: {reasons}.",
        "emergency": "Emergency open triggered by {sources}.",
        "emergency_failed": "Emergency open: not opened: {covers}.",
        "sensor": "{name}: the sensor for {slot} reports no value.",
        "test": "Test message: notifications are working.",
        "wind": "wind", "rain": "rain", "ice": "frost", "rwind": "storm",
        "cold": "frost", "unavailable": "sensor without value",
    },
    "fr": {
        "failed": "{name} n'a pas atteint {requested} %, il est à {actual} %.",
        "failed_unknown": "{name} n'a pas atteint {requested} %, sa position est inconnue.",
        "weather": "{name} s'est mis en sécurité : {reasons}.",
        "emergency": "Ouverture d'urgence déclenchée par {sources}.",
        "emergency_failed": "Ouverture d'urgence : non ouverts : {covers}.",
        "sensor": "{name} : le capteur pour {slot} ne fournit aucune valeur.",
        "test": "Message de test : les notifications fonctionnent.",
        "wind": "vent", "rain": "pluie", "ice": "gel", "rwind": "tempête",
        "cold": "gel", "unavailable": "capteur sans valeur",
    },
    "es": {
        "failed": "{name} no alcanzó el {requested} %, está en el {actual} %.",
        "failed_unknown": "{name} no alcanzó el {requested} %, su posición es desconocida.",
        "weather": "{name} se puso a salvo: {reasons}.",
        "emergency": "Apertura de emergencia activada por {sources}.",
        "emergency_failed": "Apertura de emergencia: no abiertas: {covers}.",
        "sensor": "{name}: el sensor de {slot} no da ningún valor.",
        "test": "Mensaje de prueba: las notificaciones funcionan.",
        "wind": "viento", "rain": "lluvia", "ice": "helada", "rwind": "tormenta",
        "cold": "helada", "unavailable": "sensor sin valor",
    },
    "it": {
        "failed": "{name} non ha raggiunto il {requested} %, è al {actual} %.",
        "failed_unknown": "{name} non ha raggiunto il {requested} %, posizione sconosciuta.",
        "weather": "{name} si è messa in sicurezza: {reasons}.",
        "emergency": "Apertura d'emergenza attivata da {sources}.",
        "emergency_failed": "Apertura d'emergenza: non aperte: {covers}.",
        "sensor": "{name}: il sensore per {slot} non fornisce alcun valore.",
        "test": "Messaggio di prova: le notifiche funzionano.",
        "wind": "vento", "rain": "pioggia", "ice": "gelo", "rwind": "tempesta",
        "cold": "gelo", "unavailable": "sensore senza valore",
    },
    "nl": {
        "failed": "{name} heeft {requested} % niet bereikt, staat op {actual} %.",
        "failed_unknown": "{name} heeft {requested} % niet bereikt, positie onbekend.",
        "weather": "{name} is in veiligheid gebracht: {reasons}.",
        "emergency": "Noodopening geactiveerd door {sources}.",
        "emergency_failed": "Noodopening: niet geopend: {covers}.",
        "sensor": "{name}: de sensor voor {slot} levert geen waarde.",
        "test": "Testbericht: meldingen werken.",
        "wind": "wind", "rain": "regen", "ice": "vorst", "rwind": "storm",
        "cold": "vorst", "unavailable": "sensor zonder waarde",
    },
    "da": {
        "failed": "{name} nåede ikke {requested} %, står på {actual} %.",
        "failed_unknown": "{name} nåede ikke {requested} %, positionen er ukendt.",
        "weather": "{name} er kørt i sikkerhed: {reasons}.",
        "emergency": "Nødåbning udløst af {sources}.",
        "emergency_failed": "Nødåbning: ikke åbnet: {covers}.",
        "sensor": "{name}: sensoren for {slot} leverer ingen værdi.",
        "test": "Testbesked: notifikationerne virker.",
        "wind": "vind", "rain": "regn", "ice": "frost", "rwind": "storm",
        "cold": "frost", "unavailable": "sensor uden værdi",
    },
    "sv": {
        "failed": "{name} nådde inte {requested} %, står på {actual} %.",
        "failed_unknown": "{name} nådde inte {requested} %, positionen är okänd.",
        "weather": "{name} har körts i säkerhet: {reasons}.",
        "emergency": "Nödöppning utlöst av {sources}.",
        "emergency_failed": "Nödöppning: inte öppnade: {covers}.",
        "sensor": "{name}: sensorn för {slot} ger inget värde.",
        "test": "Testmeddelande: aviseringarna fungerar.",
        "wind": "vind", "rain": "regn", "ice": "frost", "rwind": "storm",
        "cold": "frost", "unavailable": "sensor utan värde",
    },
    "pl": {
        "failed": "{name} nie osiągnęła {requested} %, stoi na {actual} %.",
        "failed_unknown": "{name} nie osiągnęła {requested} %, pozycja nieznana.",
        "weather": "{name} zjechała w bezpieczne położenie: {reasons}.",
        "emergency": "Otwarcie awaryjne wywołane przez {sources}.",
        "emergency_failed": "Otwarcie awaryjne: nie otwarto: {covers}.",
        "sensor": "{name}: czujnik dla {slot} nie podaje wartości.",
        "test": "Wiadomość testowa: powiadomienia działają.",
        "wind": "wiatr", "rain": "deszcz", "ice": "mróz", "rwind": "burza",
        "cold": "mróz", "unavailable": "czujnik bez wartości",
    },
    "pt": {
        "failed": "{name} não atingiu {requested} %, está em {actual} %.",
        "failed_unknown": "{name} não atingiu {requested} %, posição desconhecida.",
        "weather": "{name} foi posto em segurança: {reasons}.",
        "emergency": "Abertura de emergência acionada por {sources}.",
        "emergency_failed": "Abertura de emergência: não abertos: {covers}.",
        "sensor": "{name}: o sensor de {slot} não fornece valor.",
        "test": "Mensagem de teste: as notificações funcionam.",
        "wind": "vento", "rain": "chuva", "ice": "geada", "rwind": "tempestade",
        "cold": "geada", "unavailable": "sensor sem valor",
    },
    "nb": {
        "failed": "{name} nådde ikke {requested} %, står på {actual} %.",
        "failed_unknown": "{name} nådde ikke {requested} %, posisjonen er ukjent.",
        "weather": "{name} er kjørt i sikkerhet: {reasons}.",
        "emergency": "Nødåpning utløst av {sources}.",
        "emergency_failed": "Nødåpning: ikke åpnet: {covers}.",
        "sensor": "{name}: sensoren for {slot} gir ingen verdi.",
        "test": "Testmelding: varslene fungerer.",
        "wind": "vind", "rain": "regn", "ice": "frost", "rwind": "storm",
        "cold": "frost", "unavailable": "sensor uten verdi",
    },
}


def notify_signal(entry_id: str) -> str:
    """Dispatcher signal for the switch entity."""
    return f"{DOMAIN}_notify_{entry_id}"


def _lang(hass: HomeAssistant) -> str:
    raw = str(getattr(hass.config, "language", "") or "en").lower()
    code = raw.replace("_", "-").split("-")[0]
    if code in ("no", "nn"):
        code = "nb"
    return code if code in _TEXTS else "en"


def text(hass: HomeAssistant, key: str, **values: Any) -> str:
    """One message in the language of Home Assistant, English as fallback."""
    table = _TEXTS[_lang(hass)]
    template = table.get(key) or _TEXTS["en"].get(key) or key
    return template.format(**values)


def notify_targets(options: dict[str, Any]) -> list[str]:
    """Service names without the domain, blanks and doubles removed."""
    raw = options.get(CONF_NOTIFY_TARGETS) or []
    if isinstance(raw, str):
        raw = [raw]
    out: list[str] = []
    for item in raw if isinstance(raw, list) else []:
        name = str(item or "").strip()
        if name.startswith("notify."):
            name = name[len("notify."):]
        if name and name not in out:
            out.append(name)
    return out


def notify_enabled(entry: ConfigEntry) -> bool:
    return bool((entry.options or {}).get(CONF_NOTIFY_ENABLED, False))


@callback
def async_set_notify_enabled(hass: HomeAssistant, entry: ConfigEntry, enabled: bool) -> None:
    """Switch notifications on or off - the one path for panel and entity."""
    opts = deepcopy(dict(entry.options or {}))
    if bool(opts.get(CONF_NOTIFY_ENABLED, False)) == bool(enabled):
        return
    opts[CONF_NOTIFY_ENABLED] = bool(enabled)
    hass.config_entries.async_update_entry(entry, options=opts)
    async_dispatcher_send(hass, notify_signal(entry.entry_id))


def _minutes(raw: Any) -> int | None:
    value = str(raw or "").strip()
    if not value:
        return None
    try:
        at = datetime.strptime(value[:5], "%H:%M")
    except ValueError:
        return None
    return at.hour * 60 + at.minute


def in_quiet_hours(options: dict[str, Any], now: datetime) -> bool:
    """True inside the quiet hours. Unset or equal bounds = never quiet."""
    start = _minutes(options.get(CONF_NOTIFY_QUIET_FROM))
    end = _minutes(options.get(CONF_NOTIFY_QUIET_TO))
    if start is None or end is None or start == end:
        return False
    current = now.hour * 60 + now.minute
    if start < end:
        return start <= current < end
    return current >= start or current < end


def _cover_name(hass: HomeAssistant, entry: ConfigEntry, cover: str) -> str:
    for shutter in (entry.options or {}).get(CONF_SHUTTERS, []) or []:
        if isinstance(shutter, dict) and str(shutter.get(CONF_COVER_ENTITY_ID) or "").strip() == cover:
            name = str(shutter.get(CONF_NAME) or "").strip()
            if name:
                return name
    state = hass.states.get(cover)
    friendly = state.attributes.get("friendly_name") if state is not None else None
    return str(friendly or cover)


def _pct(value: Any) -> str:
    try:
        return str(int(round(float(value))))
    except (TypeError, ValueError):
        return "?"


async def _deliver(hass: HomeAssistant, targets: list[str], message: str) -> int:
    """Send to every target that exists. Returns how many were sent."""
    sent = 0
    for service in targets:
        if not hass.services.has_service("notify", service):
            _LOGGER.warning("Notification target notify.%s does not exist", service)
            continue
        try:
            await hass.services.async_call(
                "notify", service, {"title": TITLE, "message": message}, blocking=True
            )
            sent += 1
        except Exception:  # noqa: BLE001 - a dead phone must not break anything
            _LOGGER.exception("Notification via notify.%s failed", service)
    return sent


def _may_send(
    hass: HomeAssistant,
    entry: ConfigEntry,
    data: dict[str, Any],
    occasion: str,
    key: str | None,
) -> bool:
    """Switch, target, tick, quiet hours and throttle - in that order."""
    options = dict(entry.options or {})
    if not notify_enabled(entry) or not notify_targets(options):
        return False
    if not bool(options.get(_OCCASION_KEYS[occasion], True)):
        return False
    if occasion != EMERGENCY and in_quiet_hours(options, dt_util.now()):
        return False
    if key is None:
        return True
    sent: dict[str, float] = data.setdefault("_notify_sent", {})
    now = time.monotonic()
    last = sent.get(f"{occasion}|{key}")
    if last is not None and now - last < NOTIFY_THROTTLE_SECONDS:
        return False
    sent[f"{occasion}|{key}"] = now
    return True


def _send(hass: HomeAssistant, entry: ConfigEntry, message: str) -> None:
    targets = notify_targets(dict(entry.options or {}))
    _LOGGER.info("Notification: %s", message)
    hass.async_create_task(_deliver(hass, targets, message))


async def async_send_test(hass: HomeAssistant, targets: list[str]) -> int:
    """The panel's test button: to the targets in the form, saved or not."""
    clean = notify_targets({CONF_NOTIFY_TARGETS: targets})
    return await _deliver(hass, clean, text(hass, "test"))


def _reason_words(hass: HomeAssistant, reasons: list[Any]) -> str:
    words: list[str] = []
    for raw in reasons or []:
        slot, _, why = str(raw).partition(":")
        word = text(hass, slot) if slot in _TEXTS["en"] else slot
        if why == GUARD_REASON_UNAVAILABLE:
            word = f"{word} ({text(hass, 'unavailable')})"
        if word not in words:
            words.append(word)
    return ", ".join(words) or "?"


def _dead_slots(data: dict[str, Any]) -> set[tuple[str, str]]:
    """(cover, slot) pairs whose guard sensor reports nothing right now."""
    dead: set[tuple[str, str]] = set()
    guard = data.get(AWNING_GUARD_STATE_KEY)
    if isinstance(guard, dict):
        for cover, state in guard.items():
            if not isinstance(state, dict):
                continue
            for reason in state.get("reasons") or []:
                slot, _, why = str(reason).partition(":")
                if why == GUARD_REASON_UNAVAILABLE:
                    dead.add((cover, slot))
    frost = data.get(FROST_LOCK_STATE_KEY)
    if isinstance(frost, dict):
        for cover, state in frost.items():
            if isinstance(state, dict) and state.get("unreadable"):
                dead.add((cover, "cold"))
    return dead


async def setup_notifications(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Listen to the events while notifications are on and have a target."""
    data = hass.data[DOMAIN].get(entry.entry_id)
    if not data:
        return
    for unsub in data.get("_notify_unsubs", []):
        try:
            unsub()
        except Exception:  # noqa: BLE001
            pass
    data["_notify_unsubs"] = []
    # Nothing to listen to while switched off. The switch and the panel write
    # the option, and every options update runs this setup again.
    if not (notify_enabled(entry) and notify_targets(dict(entry.options or {}))):
        register_minute_callback(data, "notify", None)
        data.pop("_notify_dead", None)
        return

    @callback
    def _on_failed(event: Event) -> None:
        cover = str(event.data.get("entity_id") or "")
        if not _may_send(hass, entry, data, FAILED, cover):
            return
        name = _cover_name(hass, entry, cover)
        requested = _pct(event.data.get("requested"))
        actual = event.data.get("actual")
        if actual is None:
            message = text(hass, "failed_unknown", name=name, requested=requested)
        else:
            message = text(hass, "failed", name=name, requested=requested, actual=_pct(actual))
        _send(hass, entry, message)

    @callback
    def _on_retracted(event: Event) -> None:
        cover = str(event.data.get("entity_id") or "")
        if not _may_send(hass, entry, data, WEATHER, cover):
            return
        reasons = _reason_words(hass, list(event.data.get("reasons") or []))
        _send(hass, entry, text(hass, "weather", name=_cover_name(hass, entry, cover), reasons=reasons))

    @callback
    def _on_emergency(event: Event) -> None:
        if not event.data.get("active"):
            data.pop("_notify_emergency_since", None)
            return
        failed = [str(c) for c in event.data.get("failed_covers") or []]
        if failed:
            if not _may_send(hass, entry, data, EMERGENCY, None):
                return
            names = ", ".join(_cover_name(hass, entry, c) for c in failed)
            _send(hass, entry, text(hass, "emergency_failed", covers=names))
            return
        # The event also comes for each further source and after a restart is
        # restored; one message per emergency is what was asked for.
        since = str(event.data.get("since") or "")
        if data.get("_notify_emergency_since") == since:
            return
        if not _may_send(hass, entry, data, EMERGENCY, None):
            return
        data["_notify_emergency_since"] = since
        sources = ", ".join(str(s) for s in event.data.get("sources") or []) or "?"
        _send(hass, entry, text(hass, "emergency", sources=sources))

    data["_notify_unsubs"] = [
        hass.bus.async_listen(EVENT_COVER_FAILED, _on_failed),
        hass.bus.async_listen(EVENT_AWNING_RETRACTED, _on_retracted),
        hass.bus.async_listen(EVENT_EMERGENCY, _on_emergency),
    ]

    known: set[tuple[str, str]] = data.setdefault("_notify_dead", set())

    @callback
    def _tick(_now: Any) -> None:
        dead = _dead_slots(data)
        # Only the change from "reports" to "silent" is news. Forgetting a
        # sensor that came back lets its next dropout be reported again, the
        # throttle keeps a flapping one quiet.
        for pair in dead - known:
            cover, slot = pair
            if _may_send(hass, entry, data, SENSOR, f"{cover}|{slot}"):
                _send(
                    hass,
                    entry,
                    text(hass, "sensor", name=_cover_name(hass, entry, cover), slot=text(hass, slot)),
                )
        known.clear()
        known.update(dead)

    register_minute_callback(data, "notify", _tick)
