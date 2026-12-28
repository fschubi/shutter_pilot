# CLAUDE.md – Arbeitsgrundlage & Fortschritts-Doku

Diese Datei führt Claude (Entwickler-KI) als eigene Projektdokumentation:
Funktionsumfang, Konventionen und ein fortlaufendes Fortschritts-Log. Sie wird
bei jedem größeren Arbeitsschritt aktualisiert und mit gepusht.

**Größenlimit:** CLAUDE.md wird bei jeder Session komplett in den Kontext
geladen, deshalb bewusst klein gehalten. Das Fortschritts-Log unten enthält
nur die **letzten fünf Einträge**; die vollständige Historie steht in
`docs/CHANGELOG_DEV.md`. Beim Hinzufügen eines neuen Eintrags: den ältesten
der fünf hier herausnehmen und (unverändert) an den Anfang der Log-Einträge in
`docs/CHANGELOG_DEV.md` setzen, sonst wächst diese Datei wieder über das
Limit.

## Projekt

**Shutter Pilot** – Custom Integration für Home Assistant, die Rollläden nach
Zeit, Helligkeit oder Sonnenstand fährt. Konfiguriert wird nicht über
YAML oder Options-Flow, sondern über ein **eigenes Sidebar-Panel**.

- Repo: https://github.com/fschubi/shutter_pilot (Branch `master`)
- Verteilung über HACS · Mindestversion Home Assistant 2024.6.0
- `single_config_entry: true` – es gibt genau einen Config-Entry
- Sprache im Projekt: **Deutsch** (Commits, Changelog, Kommentare, Forumstexte).
  Code-Bezeichner und Docstrings im Python-Teil sind englisch.

## Aufbau

```
custom_components/shutter_pilot/
  __init__.py        Setup, Panel-Registrierung, WebSocket-API, Minutentakt
  const.py           Alle Config-Keys, Defaults, Events – die Referenz
  helpers.py         Herzstück: Beschattungslogik, Positionen, Sperren (~980 Z.)
  scheduler.py       Zeit- und Sonnenmodus: Fahrten planen und auslösen
  brightness.py      Helligkeitsmodus mit erlaubten Zeitfenstern
  elevation.py       Beschattung: Elevation, Azimut, Bedingungen, pro Rollladen
  ventilation.py     Automatisches Lüften nach Bedingungen
  awning_guard.py    Markisen: Wind-, Regen- und Frostschutz (Sperre + Zwangsfahrt)
  awning_dusk.py     Markisen: bei Dämmerung einfahren, nie automatisch wieder aus
  open_stage2.py     Zweite Öffnungsstufe: später ganz hoch
  close_stage2.py    Zweite Schließstufe: bei Dunkelheit in die Nachtstellung
  close_hold.py      Noch nicht schließen: Abendfahrt aufschieben, später nachholen
  hand_pause.py      Pause nach Handfahrt, Verpasstes nachholen
  group_drive.py     Gruppenknöpfe des Panels: Abfolge im Hintergrund, Stop, Ersetzen
  advent.py          Adventszeit: abends Adventsstellung, später ganz zu
  insect_guard.py    Insektenschutz: einmal am Tag kurz ganz hoch und zurück
  schedule_times.py  Zeitmathematik: Wochenende, Jitter, Zeitklammern
  window_trigger.py  Reaktion auf Fensterkontakte
  emergency.py       Notfallöffnung: Auslöser, gespeicherter Latch, Quittieren
  notifications.py   Benachrichtigungen: hört auf die Events, nie in einem Fahrweg
  window_helper.py   Fensterzustand und Aussperrschutz
  cover_tracker.py   Positionen mitschreiben, nach Neustart wiederherstellen
  cover_verify.py    Fahrtkontrolle: erreicht der Rollladen die Position?
  position_store.py  JSON-Speicher der letzten Positionen
  privacy.py         Sichtschutz: Entität stellt den Rollladen auf eigene Position
  reference_run.py   Referenzfahrt für Raffstores (auf, zu, zurück)
  weather_data.py    Tagesvorhersage über weather.get_forecasts
  group_actions.py   Folgeaktion Licht je Bereich
  switch/sensor/binary_sensor/button.py   Entitäten
  services.py        Dienste (Gruppenaktionen)
  frontend/shutter-pilot-panel.js  Das komplette Panel (~8000 Z., ein File)
tests/               pytest-Suite (1452 Tests)
tests/panel/         Panel in Node rendern – laeuft in der CI mit
```

## Funktionsumfang

### Bereiche und Modi

Ein **Bereich** bündelt Rollläden und legt fest, *wann* gefahren wird. Jeder
Rollladen hat einen Bereich fürs Hochfahren und einen fürs Runterfahren – die
dürfen verschieden sein (morgens raumweise, abends alle zusammen).

| Modus | Auslöser |
| --- | --- |
| `time` | feste Uhrzeiten, getrennt für Woche und Wochenende |
| `brightness` | Helligkeitssensor mit Schwellen, nur in erlaubten Zeitfenstern |
| `sun` | Sonnenauf-/-untergang plus Offset oder feste Sonnenhöhe (`sun_by_elevation`, 2.46.0), optional in Zeitklammern |
| `none` | gar nichts – nur Beschattung und Lüften (2.16.0) |

Zwei Sperren je Bereich unterbinden das **Hochfahren** ganz (Runterfahren und
Beschattung laufen weiter): ein Wochenendhaken, der an `is_weekend_schedule()`
hängt und damit auch Feiertage und Ferien erfasst, und der Bedingungs-Slot
`no_up` – ausgewertet über `_own_slot_met()`, also „nicht gesetzt = nein, toter
Sensor = nein". Beide fragt `automated_up_blocked()` an genau zwei Stellen ab:
`scheduler._run_up_async` und `brightness._run_up`. Spiegelbild seit 2.50.0: Slot `no_down`
hält die **Abendfahrt** (`close_hold.py`), mit Nachlaufzeit, und holt sie immer nach.

Wochenendwerte fallen immer auf die Wochentagswerte zurück, wenn sie leer
bleiben. Statt Samstag/Sonntag kann ein **Workday-Sensor** entscheiden
(Feiertage, Schichtdienst). Eine **Präsenzsimulation** streut die Zeiten um bis
zu N Minuten; der Wert ist pro Tag stabil, nicht pro Fahrt.

### Rollläden

Je Rollladen: Positionen für offen, geschlossen und Sonnenschutz, optional eine
**abweichende Schließposition** für laue Abende und eine **Frostposition**,
optional **Lamellenwinkel** (Raffstore). Fenstersensor mit Aussperrschutz, dazu
optional ein **zweiter Fensterkontakt** (Doppelflügel, ODER-verknüpft, der
offenere gewinnt) und ein zweiter Kontakt, wenn „gekippt" als eigene Entität
gemeldet wird (der behält Vorrang und wird *nicht* mitgerankt – er ist ein
Modifikator, kein zweiter Flügel),
und eine **Entprellung** (0–30 s), bevor auf „geschlossen" reagiert wird.
Optional fährt eine vorgemerkte Nachholfahrt schon jetzt auf die
Lüftungsposition (`window_vent_while_open`, Vorgabe aus) – ohne den Haken
passiert bei offenem Fenster gar nichts.
Zwei weitere Haken (2.24.0, beide ohne Migration): `window_react` (Vorgabe an;
aus = der Kontakt bewegt nichts, hält nur automatische Fahrten zurück) und
`drive_after_close_up` (Vorgabe aus; hält auch die **Hochfahrt** zurück –
bewusst nicht unter `drive_after_close`, das würde bestehenden Nutzern die
Morgenfahrt nehmen).
Dazu `window_keep_open_minutes` (2.37.0, Vorgabe 0): schließt das Fenster kurz vor
der Hochfahrt des Up-Bereichs, entfällt die Rückfahrt (`opening_follows_soon()`).
Windschutz für Raffstores (2.25.0, `storm_guard`, eigener Slot `rwind`), Sperr-Entität
(`automation_lock_entity`) und Frostsperre (2.38.0, `frost_lock`, globaler Slot `cold`,
fail open): alle Opt-in; die Abfrage steht in `shutter_held()` neben
`is_shutter_automation_enabled()`.
Höhe/Lamellen je Zustand "unverändert" (2.26.0, `keep_*`, `role_position()`)
und `tilt_after_position`: ebenfalls Opt-in, `set_cover_position(position=None)`.

An einem Antrieb ohne Positionierung gibt es eine dritte Stellung: die am Motor
angelernte **„My"-Position** (`my_position_entity` + `my_position_pct`, RTS über
Overkiz als `button.*`). `my_position_target()` greift im Rückfallzweig
von `_send_position()` und, seit 2.27.1, auch bei `blind_drive` an einem
Antrieb, der Positionen kann; sonst ist die Zahl die genauere Anweisung.

Seit 2.45.0 außerdem `window_open_delay` (warten, bevor auf „offen/gekippt“
reagiert wird) und die **Notfallöffnung**: ein Latch, der Rollläden öffnet und ihre
Automatik hält. Ein neuer Fahrweg, den ein Mensch ausdrücklich verlangt, braucht
`by_hand=True`, sonst lehnt ihn `set_cover_position()` während des Notfalls ab.

### Beschattung

Aktiv, wenn **alle** Bedingungen zugleich gelten:

1. Sonnenhöhe im konfigurierten Bereich (min/max)
2. Sonne steht vor den Fenstern (Azimut, Kompass-Schnellwahl)
3. bis zu **vier Zusatzbedingungen** – Binärsensor, Zahlenwert mit Ein-/
   Ausschaltschwelle oder Textzustand (Wetterlage). Dieselbe Mechanik trägt die
   eigenen Slots `close`, `frost` und `vent_a`/`vent_b` – die sind aber **fail
   closed**, ein toter Sensor löst dort nichts aus.
4. Datum liegt im konfigurierten **Beschattungszeitraum** (Jahreswechsel möglich)
5. Uhrzeit liegt im **Beschattungs-Zeitfenster** (`shade_from`/`shade_to`, beide
   einzeln optional, je Bereich und je Rollladen). Die einzige der fünf
   Prüfungen, die nicht die Sonne beschreibt, sondern den Haushalt – und
   bewusst **ohne** Wrap über Mitternacht

Dazu drei Einstellungen, die nicht die Sonne beschreiben, sondern das
Verhalten – alle je Bereich, alle mit Vorgabe „wie bisher":

* **Sonnenschutz-Schalter** (`switch.shutter_pilot_sonnenschutz_<bereich>`),
  getrennt vom Automatik-Schalter. Ausschalten *gibt frei*, es friert nicht ein.
* **Am Ende des Beschattungstags öffnen** – sonst steht der Rollladen bei
  `elev < e_min` bis zum Abendplan auf Beschattungshöhe. Im Sonnenmodus sind
  das Minuten, sonst Stunden.
* **Nur beschatten, was schon offen ist** – `set_cover_position(50)` ist von
  unten derselbe Befehl wie von oben; die Richtung steht nur in der aktuellen
  Position.

Die Beschattungsposition ist nicht eine Zahl, sondern drei Quellen, spezifisch
zuerst: eine **Entität** (0–100, unlesbar = Rückfall statt Aussetzer), eine
**zweite feste Position** hinter dem Slot `sp_alt` (Bedingung am Bereich,
Position am Rollladen – das Paar von `closed_alt`), sonst die normale. Sie
greift **sofort**, auch mitten in einer laufenden Beschattung; `_shade_pos_last`
verhindert dabei, dass der Motor jede Minute ein Prozent nachfährt. Ein
Rollladen kann über `shading_enabled` ganz aussteigen – anders als der
Automatik-Schalter hält das nur die Beschattung an, nicht den Zeitplan.

Geometrie und Bedingungen lassen sich **pro Rollladen** überschreiben. Der
Rückfall wirkt je Bedingungs-Slot: gesetzt am Rollladen ersetzt den Slot,
leer erbt den Bereichswert. Die Hysterese liegt deshalb pro Cover, nicht pro
Bereich – sonst hebt eine Wolke vor einem Fenster die Beschattung des anderen
auf. Ein fehlender oder toter Sensor blockiert nie (fail open).

### Markisen

Ein Eintrag in derselben `shutters`-Liste, unterschieden durch `device_kind`
(fehlt = Rollladen, keine Migration). Der Fahrweg ist **derselbe**: die
Beschattung fährt auf `position_sun_protect` und gibt auf `position_open` frei,
und welche Zahl das ist, entscheidet die Konfiguration – bei der Markise 100
bzw. 0. Nur die *Rückfallwerte* in `get_position_for_role()` drehen sich.

Anders sind zwei Dinge:

1. **Kein Zeitplan.** Scheduler, Helligkeit, Lüften und Fenstertrigger filtern
   Markisen aus (`only_shutters()`), der Aussperrschutz steigt früh aus – er
   klemmt nach unten, und unten ist bei einer Markise die *sichere* Seite.
2. **`awning_guard.py`.** Wind, Regen, Frost global unter Einstellungen; **nur
   der Wind** ist je Markise überschreibbar (örtlich verschieden), Regen und
   Frost fallen übers ganze Haus gleich. Slots derselben Mechanik, mit
   der Bedeutung **„Gefahr liegt vor"** statt „Bedingung erfüllt" – dadurch
   passen Binärsensor, Zahlenhysterese und Textzustände ohne eine einzige
   Änderung an `_condition_slot_met()`. Dazu eine **Sperrzeit** je Slot, die
   die Wertehysterese nicht leisten kann (eine Bö ist nach 20 s vorbei).

Optional: **Ausfahrlänge nach Sonnenhöhe**, zwei Stützpunkte linear
interpoliert, mit Mindeständerung gegen den Minutentakt am Getriebe.

Optional (2.22.0): **`awning_dusk.py`**, bei Dämmerung einfahren. Eigener
Bedingungs-Slot je Markise (`AWNING_DUSK_SLOT`), unabhängig vom
Sonnenschutz-Schalter des Bereichs und unabhängig vom Wetterschutz. Anders
als `awning_guard.py` respektiert er Hauptschalter, Bereichsautomatik und die
Automatik der Markise – eine Komfortfunktion, keine Sicherheitsfunktion, und
deshalb bewusst kein vierter Guard-Slot neben Wind/Regen/Eis. Fährt nur
**einmal ein**, wenn die Bedingung eintritt; die Freigabe (Bedingung fällt
weg) löst **keine** Fahrt aus – ausfahren bleibt Sache der Beschattung
(falls eingeschaltet) oder von Hand. Der Speicher hängt am Cover
(`condition_memory(data, "dusk", cover)`), nicht an einer Bereichs-ID, sonst
würden Markisen ohne echten Bereich in denselben Hysterese-Topf fallen.

### Adventszeit (2.48.0)

Bereich sagt *wann* (Saison, späte Uhrzeit Woche/Wochenende, Auslöser-Entität), Rollladen *ob* und
*wie weit* (`advent`, `position_advent`/`tilt_advent`). Kein eigener Abendweg: `advent_role()`
sitzt in `resolve_close_role()` nach Frost. Abends `closed_advent` oder `closed_advent_stay` (keine
Fahrt), später einmal je Nacht ganz zu über den Minutentakt. Handfahrt danach = Schluss für die Nacht.

### Manuelle Übersteuerung

Vier Modi je Bereich: `pause` (2.52.0: feste Zeit, hält beide Richtungen samt Beschattung und
Lüften, holt Verpasstes nach), `never` (manuelle Position blockiert bis zum nächsten
Schließen), `daily` (gilt nur am selben Tag), `next_action` (Automatik gewinnt
immer). Dafür trennt die Integration eigene Fahrten von fremden – über
Pending-Marker und ein Zeitfenster („recent automation").

### Fahrtkontrolle

Optional: nach jeder automatischen Fahrt prüfen, ob die Position tatsächlich
erreicht wurde, sonst wiederholen. Am Ende wird der gespeicherte Wert
korrigiert und `shutter_pilot_cover_failed` gefeuert. Rollläden ohne
Positionsmeldung werden übersprungen. Einstellbar: Wartezeit, Toleranz,
Wiederholungen.

### Weiteres

- **Positionsspeicher**: letzte Positionen überleben den Neustart; beim Start
  wird korrigiert, wenn die Cover-Integration falsch wiederhergestellt hat.
- **Wetter**: eigene Tagesvorhersage über `weather.get_forecasts`, ausgegeben
  als drei Sensoren (Höchst-, Tiefsttemperatur, Wetterlage) – direkt als
  Bedingung nutzbar.
- **Frostschutz**: eigener Bedingungs-Slot, der **nach unten** vergleicht, plus
  Rolle `closed_frost`. Gewinnt gegen die abweichende Schließposition.
- **Automatisches Lüften**: eigener Bedingungs-Slot je Bereich. Rangfolge
  Fensterkontakt > Beschattung > Lüften; zurück auf die vorherige Position.
- **Licht-Folgeaktion** je Bereich beim Runterfahren.
- **Minutentakt**: ein einziger `async_track_time_change` versorgt Scheduler,
  Wetter, Beschattung und Lüften – nicht pro Modul einen eigenen Timer anlegen.

### Entitäten, Dienste, Events

| Art | Entität |
| --- | --- |
| Schalter | `switch.shutter_pilot_system` (Hauptschalter), je Bereich und je Rollladen ein Auto-Schalter, je Bereich mit Beschattung ein Sonnenschutz-Schalter |
| Sensor | je Bereich „nächste Fahrt"; **einer fürs ganze Haus** (`shutter_pilot_status`: offen/geschlossen/teilweise, dazu Zahlen je Gruppe und die beschatteten Bereiche); Vorhersage Höchst-/Tiefsttemperatur und Wetterlage nur, wenn eine Wetter-Entität hinterlegt ist |
| Notfall | `switch.shutter_pilot_notfalloffnung_ausgelost`, `button.shutter_pilot_notfalloffnung_quittieren` |
| Benachrichtigungen | `switch.shutter_pilot_benachrichtigungen` – zeigt und schreibt `notify_enabled`, kein eigener Zustand |
| Binärsensor | je Bereich „Sonnenschutz aktiv"; je Markise „Sperre" mit Grund und Restzeit |

Dienste: `open_group`, `close_group`, `sun_protect_group`, `ventilate_group`,
`stop_group`, `retract_awnings`, `resume_automation`, `emergency_open`,
`emergency_reset` (`force`). **Bereich überall
optional** – ohne ihn gelten sie fürs ganze Haus.
Events: `shutter_pilot_cover_moved`, `shutter_pilot_cover_failed`,
`shutter_pilot_awning_retracted`, `shutter_pilot_emergency`.

### Panel

Ein einzelnes JS-File, kein Build-Schritt. Tabs: Dashboard · Bereiche ·
Rollläden · Markisen · Dachfenster · Einstellungen. Besonderheiten, die man kennen muss:

- **LitElement kommt aus der Prototypenkette** eines geladenen HA-Elements –
  Home Assistant stellt kein Modul dafür bereit. Der Resolver probiert zehn
  Kandidaten und läuft an Mixins vorbei; findet er nichts, zeigt das Panel eine
  Meldung statt einer weißen Seite. `render()` liegt in einem try/catch.
- **macOS-App (Mac Catalyst)**: native `<input type="time">` und `<select>`
  sind dort kaputt (Absturz bzw. öffnet nicht). `NATIVE_PICKERS_BROKEN`
  erkennt die Plattform, dann werden eigene Bedienelemente gerendert.
- **Rechte**: Ohne Administrator zeigt das Panel nur das Dashboard mit den
  Bedienknöpfen. Das ist Bequemlichkeit – die Grenze liegt auf dem Server.
- **Über den Bereichskarten steht ein Block fürs ganze Haus** (2.18.0): dieselben
  fünf Fahrknöpfe für alle Rollläden, Automatik und Beschattung für alle Bereiche,
  dazu Sonnenauf-/-untergang, Elevation, Azimut und die Tagesvorhersage. Die
  Schalter laufen über die WebSocket-Befehle und sind deshalb Admin-only, die
  Fahrknöpfe nicht – dieselbe Trennung wie auf den Karten.
- **Gruppenknöpfe laufen seit 2.52.0 über `group_drive`** im Backend (Abfolge, Stop, Riegel dort).
- **Die Zeilenknöpfe rufen die `cover`-Dienste direkt auf** (damit HA die Rechte
  je Entität prüft). Sie kommen damit an *jedem* Riegel im Backend vorbei.
  Doppelt gebaut: Markisensperre und Aussperrschutz. Bei
  einem neuen Riegel ist die erste Frage, ob das Panel ihn kennt. Trennung:
  **Gruppenknopf = Bereich handelt** (Rollladenschalter gilt), **Zeilenknopf und
  Dienste = von Hand** (gilt nicht – sonst ist ein reparierter Antrieb nicht
  prüfbar).
- **Einfache / Experten-Ansicht** (2.40.0): reine Anzeige. Jeder Abschnitt steht in
  `BASIC_SECS`, `EXPERT_SECS` oder `UNFILTERED_SECS`; Experten-Abschnitte über `_xsec(used,…)`,
  Experten-Felder über `_adv(used, tpl)`. `used` hält sichtbar, was vom Standard abweicht.
  Ein neues Feld ohne Einstufung steht in beiden Ansichten.
- **Hilfetexte** (2.53.0): Erklärung zu einem Feld immer als Paar `_hl(T("f_x"),"f_x_hint")` an der
  Beschriftung und `_ht("f_x_hint")` darunter, nie als nacktes `.hint`. Nur Warnungen, gemeldete Werte
  und Abschnitts-Einleitungen stehen offen.
- **Assistenten** (2.51.0): Bereich, Rollladen/Markise/Dachfenster, Einstellungen; Kapitel in
  `_gChapters()`, lesen/schreiben dieselben Schlüssel wie die Formulare. Ein neues Formularfeld mit
  Bedeutung braucht ein Kapitel (oder `keys` eines vorhandenen) und, wenn es eine Frage beantwortet,
  einen Eintrag in `GUIDE_KEY_LABEL`. `guide.mjs` prüft jeden Schlüssel gegen `const.py`. Erster Start = Bereich-Assistent (`_wizardActive`).
- **i18n**: 11 Sprachen (de, en, fr, es, it, nl, da, sv, pl, pt, nb) im Objekt
  `I18N`. Jeder neue sichtbare Text braucht einen Schlüssel in **allen** elf;
  `t()` fällt sonst auf Englisch zurück. Seit 2.7.1 sind alle elf **vollständig**
  (Stand 2.53.0: je 970 Schlüssel) – das gilt es zu halten. Prüfskript: alle
  Sprachmengen gegen `de` halten, ist in zwanzig Zeilen geschrieben.

### WebSocket-API

| Befehl | Rechte |
| --- | --- |
| `shutter_pilot/get_status`, `shade_targets` | alle (lesend) |
| `group_drive` | alle – fährt im Benutzerkontext, HA prüft je Rollladen |
| `save_area`, `delete_area`, `save_shutter`, `delete_shutter` | **Admin** |
| `save_settings`, `set_master_enabled`, `set_auto_mode`, `set_shutter_automation`, `set_sun_protect` | **Admin** |
| `emergency_open`, `emergency_reset` | **Admin** |
| `set_notify_enabled` (ohne Neuladen), `notify_test` | **Admin** |
| `set_ui_mode` (Ansicht, ohne Neuladen), `quick_setup` (Bereich + Rollläden in einem Zug) | **Admin** |

Alle ändernden Befehle tragen `@websocket_api.require_admin` (außen, darunter
`websocket_command` – Reihenfolge wie in HA Core). Kommt ein neuer schreibender
Befehl dazu: **nicht vergessen**.

## Konventionen

- Kommentare erklären **warum**, nicht was. Keine Doppelung des Codes.
- Neue Config-Keys immer in `const.py`, mit Default daneben.
- Panel und Backend gehören zusammen: neues Feld → Key, Panel-Feld, i18n×11,
  Test, README (beide Sprachen), Changelog.
- Tests für jede Logikänderung. Die Suite ist die Absicherung gegen Regressionen
  in einer Integration, die niemand hier im Wohnzimmer nachstellen kann.
- Commit-Nachrichten deutsch, Fließtext statt Stichpunktliste, mit Begründung.

## Entwicklung

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-test.txt
.venv/bin/pytest            # 1452 Tests, ~90 s
```

`.venv/` ist in `.gitignore`. In `pytest.ini` steht `-q` schon in `addopts` –
ein zusätzliches `-q` ergibt `-qq` und verschluckt die Zusammenfassung, also
ohne Argument aufrufen. Die CI ([tests.yaml](.github/workflows/tests.yaml))
fährt dieselbe Suite bei jedem Push auf `master` mit Python 3.13.

**Panel testen ohne Home Assistant:** Das JS lässt sich in Node mit einem
Stub für `customElements`/LitElement auswerten und rendern. Seit 2.21.1 liegt
das **im Repo** (`tests/panel/`, angebunden über `tests/test_panel.py`) und
läuft in der CI mit – vorher war es Wegwerf-Werkzeug im Scratchpad, und genau
deshalb ging ein ReferenceError raus, den es gefunden hätte. Der Renderer
deckt alle Ansichten, alle Formulare und alle Bereichsmodi ab, **mit zwei
Einträgen je Geräteart**: der Kopierknopf wird erst ab dem zweiten gerendert.

## Release

1. `manifest.json` Version hochziehen, `CHANGELOG.md` ergänzen
2. committen, `git push origin master`, CI grün abwarten
3. `git tag -a vX.Y.Z -m "…"` + `git push origin vX.Y.Z`
4. `gh release create vX.Y.Z --title "…" --notes-file …`

**Ohne GitHub-Release zieht HACS die Version nicht.** Die Release-Notes sind
für Endnutzer geschrieben (Emoji-Überschriften, Tabellen, „was ändert sich für
mich"), nicht als Commit-Log.

## Projektstand

Version **2.53.0**, im Forum aktiv genutzt. Seit 18.10.2026 im
**HACS-Default-Store** (PR [hacs/default#9592](https://github.com/hacs/default/pull/9592), von frenck gemergt).

## Fortschritts-Log

Vollständige Historie (ältere Einträge) steht in `docs/CHANGELOG_DEV.md` – hier nur die letzten fünf, damit diese Datei nicht wieder über das Kontextlimit wächst. Neuer Eintrag kommt hier dazu; wird die Liste hier zu lang, wandert der älteste nach `docs/CHANGELOG_DEV.md`.

### 2026-12-28 – 2.53.0: Hilfe hinter dem Fragezeichen (Tristan, smarthome #206)

Panel-only. `_hl(label,id)` hängt das Fragezeichen an die Beschriftung, `_ht(id)` steht, wo der Text
aufklappt; `id` = Textschlüssel, mehrere mit `+`, `#slot` bei mehrfach verwendeten Bausteinen. Im
Assistenten (`__gInline`) offen und ohne Knopf. Sichtbar bleiben `.hint.warn`, gemeldete Werte,
Abschnitts-Einleitungen. `_renderSunInfo`: kein Versatz, wenn `up_bound`/`down_bound` gesetzt ist.
`knowsTilt()`/`winHelp()`: `…_2state`-Texte ohne Kippzustand – die Verzögerungen selbst bleiben, sie
wirken auch dort. `pctRange` hat jetzt eine Vorgabe (Entprellung zeigte 0 statt 5 s). i18n: 3 neue
Schlüssel (je 970). **Verifiziert:** `tests/panel/help_buttons.mjs` (Paarung Knopf/Text je
Formular), elf Gegenproben je ≥1 rot, Ansicht im Browser mit Lit-Ersatz (390/720 px). Nicht im
echten HA geprüft.

### 2026-12-15 – 2.52.1: Gleiche Höhe offen/zu, Stufe 2 nach Neustart (Claus #309)

Raff mit offen = zu = 0 % (nur Lamellen 40/60): `note_manual_position()` fragte zuerst „offen?“
und buchte die Startwiederherstellung auf 0 % als „oben“. Jetzt `_same_height_side()`: bei
gleicher Höhe entscheiden die Lamellen (`tilt` als neuer optionaler Parameter, Tracker und
Wiederherstellung reichen `current_tilt_position` durch), ohne lesbaren/unterscheidbaren Winkel
bleiben die Merker unverändert. `open_stage2`: „heute gefahren“ als `EveningMemory` „open2“ (Tag
statt Abend). Startwiederherstellung: `done`-Menge, jeder Rollladen höchstens ein Befehl,
Wiederholung nur bei nicht erreichbar oder `set_cover_position` = False (vorher bis zu vier
gleiche Befehle, weil KNX erst nach dem Fahren meldet). **Verifiziert:**
`tests/test_same_height_restart.py` (12, darunter der ganze Abend von Claus), sieben Gegenproben
je ≥1 rot. Nicht im echten HA geprüft.

### 2026-12-10 – 2.52.0: Pause nach Handfahrt, Gruppenfahrt im Backend, Sichtschutz-Neustart

**Sichtschutz** (Claus #300): `data["_privacy"]` liegt gespiegelt im Positionsspeicher
(`RECORD_PRIVACY`); `_persist()` nach jedem `_sync`, `_restore_stored()` nur bei frischem `data`,
`_not_back_yet()` wartet bis 5 min auf Entität und Cover. `cover_tracker`: erste Meldung nach dem
Start nahe der gespeicherten Position – oder ohne jede gespeicherte – ist keine Handfahrt (fand erst
die CI mit HA 2026.2.3; lokal lief 2026.8). Echter Minutentakt jetzt zentral in `conftest.py` aus. **Gruppenfahrt** (GitHub #38):
`group_drive.py`, Register in `hass.data` außerhalb des Entrys (übersteht Speichern); neuere Anfrage
nimmt ihre Cover aus älteren Läufen, `drop` vom Zeilenknopf; Fahrten über `cover`-Dienste im
Benutzerkontext (Rechte, zählt als Handfahrt). Browser-Staffelung im Panel entfernt. **Pause**
(octek0815 #289): vierter Modus `pause` + `manual_pause_minutes`, Ende aus `source`/`updated` des
Positionsspeichers (kein eigener Merker), `hand_pause.py` holt nur *verpasste* Fahrten über den
Bereichs-Fahrweg mit `only` nach. Wer einen neuen automatischen Fahrweg baut, fragt auch
`hand_pause_until()`. i18n: 6 neue Schlüssel (je 967). **Verifiziert:** `test_privacy_restart.py`
(13), `test_group_drive.py` (24), `test_hand_pause.py` (22), `drive_delay.mjs`/`shade_button.mjs`
umgeschrieben, 32 Gegenproben (eine überlebt: doppelte Pausenprüfung, der Fahrweg fragt selbst).
Nicht im echten HA geprüft.

### 2026-12-08 – 2.51.0: Assistenten für Bereich, Rollladen, Einstellungen

Panel-only. `_gOpen()` öffnet einen von drei Assistenten über eine Kopie (`g.o`/`g.orig`); Kapitel
aus `_gChapters(g)` mit `ty` yn/ch/info, `get`/`set` auf denselben Schlüsseln wie die Formulare,
`keys` für Zusammenfassung und „Eigene Einstellung“ (`get` → null, `__custom` stellt `keys` aus dem
Original wieder her). Dieselbe Antwort wie im Original schreibt keine Vorgabe (`_gAnswer`).
Vorlagen `GUIDE_TPL` je Art, `_gCoverPick` für neue Bereiche (quick_setup in einem Zug, danach
Fertig-Seite). Einstellungen: `save_settings` nur bei sonstigen Änderungen, Ansicht und
Benachrichtigung über ihre eigenen Befehle. ✨ je Listenzeile, `_gSecBtn()` je Abschnitt über
`GUIDE_SEC` (Schlüssel in Anführungszeichen, sonst zählt `test_storm_and_lock_fields…` falsch),
`__gInline` rendert mitbenutzte Abschnitte ohne Klappkopf. Erster Start = Bereich-Assistent.
Nachgezogen: Sonnenhöhe/Zeitklammern (`SUN_BRACKET_KEYS`), WE-Fenster, Zeitraum (`_gSeason`),
`a_sun_lvl`/`r_sun_lvl` (`SHADE_VARIANT_SLOTS`, Bedingung am Bereich, Höhe am Rollladen),
`position_sun_protect_entity`, `privacy2_*`, `a_members` (`_gToMember` fragt bei Ungespeichertem).
i18n: 271 neue Schlüssel (je 961). **Verifiziert:** `tests/panel/guide.mjs` (127: rendert jedes
Kapitel in jeder Antwort mit echtem Deutsch, jeder Schlüssel gegen `const.py`, Rundprobe
schreiben→lesen je Antwort), `wizard_again.mjs`/`ui_mode.mjs` umgeschrieben, 30 Gegenproben je
≥1 rot. Nicht im echten HA geprüft.

### 2026-12-07 – 2.50.0: Noch nicht schließen (Tristan, Forum #197)

`close_hold.py`: Slot `no_down` am Bereich (Polarität wie `no_up`: leer/tot hält nicht) plus
`no_down_delay` (Vorgabe 5 min) und `no_down_latest` (optional, ab Mittag gezählt: danach hält nichts
mehr, `latest_reached()`). `close_hold_active()` sitzt in `scheduler._run_down_async` und
oben in `brightness._run_down` (deckt Lux und Frist), merkt per `note_close_held()` den Abend je
Bereich (`EveningMemory` „no_down“, übersteht Neustart). Eigener Minutentakt „close_hold“: fragt
jede Minute (Nachlauf zählt ab dem ersten „aus“), holt nach über `register_down_runner()` – nicht
mehr, wenn `scheduled_role_now(area, area)` schon OPEN sagt, nicht bei Auto aus. Immer nachgeholt,
kein Haken wie `no_up_catch_up`. Panel: Abschnitt `sec_nodown` (Experte), 8 Schlüssel (je 687).
**Verifiziert:** `tests/test_close_hold.py` (28), `tests/panel/no_down.mjs` (11), zwölf Gegenproben
je ≥1 rot. Dazu: Assistent erneut startbar (`_wizStart()`, `tests/panel/wizard_again.mjs`, zwei Gegenproben rot).
Nicht im echten HA geprüft.

## graphify

This project has a knowledge graph at `graphify-out/` with god nodes,
community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when
  `graphify-out/graph.json` exists. Use `graphify path "<A>" "<B>"` for
  relationships and `graphify explain "<concept>"` for focused concepts.
  These return a scoped subgraph, usually much smaller than
  `GRAPH_REPORT.md` or raw grep output.
- If `graphify-out/wiki/index.md` exists, use it for broad navigation instead
  of raw source browsing.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review or
  when `query`/`path`/`explain` do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current
  (AST-only, no API cost).
