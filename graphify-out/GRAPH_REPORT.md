# Graph Report - shutter_pilot  (2026-12-03)

## Corpus Check
- 170 files · ~328,890 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 4389 nodes · 10666 edges · 194 communities (166 shown, 26 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 84 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c9158dc2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- test_brightness_lux_hold.py
- evaluate_guard
- emergency.py
- setup_brightness_listener
- test_wishes_2_46.py
- _area_window
- switch.py
- sensor.py
- test_raffstore_storm_and_lock.py
- cover_verify.py
- test_forum_2_18.py
- manifest.json
- test_ventilation.py
- awning_guard.py
- is_cover_sun_protected
- get_weather_data
- test_hand_lift_new_episode.py
- _positions
- ShutterPilotPanel
- harness.mjs
- test_awning_dusk.py
- _latest_deadline
- test_shade_hours.py
- get_sun_mode_triggers
- test_awning_shading.py
- test_sun_protect_areas.py
- ShutterPilotAwningGuardSensor
- test_resume_automation.py
- get_position_store
- test_forum_2_21_3.py
- test_close_stage2.py
- _status
- shutter-pilot-panel.js
- resolve_shading_config
- sun_extra_conditions_met
- ._note
- test_forum_findings.py
- TestReloadIsNotAFinding
- test_insect_guard.py
- get_elevation_bounds
- test_init.py
- test_tilt_hand_detect.py
- sun_protect_conditions_met
- is_weekend_schedule
- _setup
- test_min_drive_gap.py
- ._coverAction
- _setup
- test_reorder_shutters.py
- ._renderSettings
- Bereichs-Karte (Area Card)
- test_keep_position_and_tilt.py
- _setup
- i18n_parity.mjs
- set_cover_position
- test_sensor_names.py
- CLAUDE.md Project Doc
- Shutter List Table (Name, Cover-Entity, Bereich Hoch/Runter, Fenster)
- test_minute_tick_order_independence.py
- test_forum_2_17.py
- CLAUDE.md – Fortschritts-Log (Archiv)
- test_duplicate_cover.py
- test_panel.py
- test_export_notes.py
- window_trigger.py
- test_window_trigger_stale_restore.py
- README.md
- _set
- Catch-up Drive Bookkeeping (heinzie)
- _condition_note
- test_services.py
- TestDriveVerdictInExport
- TestShadingOptOut
- automated_up_blocked
- manual_position_is_a_close
- async_build_export
- test_frost_lock.py
- _run
- set_cover_sun_protected
- test_door_lock_raffstore.py
- ._setup
- .test_saved_value_survives
- Shutter Pilot Sidebar Panel
- Sonnenschutz / Beschattung
- ._renderShutterForm
- test_lock_replay_restore.py
- test_shared_automation_switch.py
- test_elevation_log_disabled.py
- test_services_forget_window_cycle.py
- resolve_open_role
- helpers.py
- CHANGELOG.md
- season_allows_shading
- schedule_times.py
- notifications.py
- test_brightness_pending_evening.py
- Antworten auf die offenen GitHub-Issues (Entwurf, Stand 2026-10-27)
- fixture
- test_open_stage2.py
- conftest.py
- Gesamtplan Raffstores
- ShutterPositionStore
- setup_elevation_listener
- cover_tracker.py
- Sondertage-Sensor (Workday-Sensor)
- sun_condition_invert_key
- test_emergency.py
- test_reference_run.py
- elevation_in_sun_protect_range
- test_window_parked_and_late_report.py
- TestSecondWindowContact
- TestSwitchEntity
- test_my_position_blind_drive.py
- services.yaml Service Definitions
- test_blind_drive.py
- Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig)
- Bug Report Issue Template
- test_window_trigger_shaded_manual_reopen.py
- __init__.py
- Shutter Pilot Integration (Brand/Concept)
- sun_condition_keys
- test_sun_bounds.py
- test_manual_move_clears_pending_drive.py
- frost_condition_met
- is_cover_ventilating
- Tests GitHub Workflow
- _shutter
- test_manual_move_clears_window_cycle.py
- _setup
- ShutterPilotNextActionSensor
- get_effective_close_position
- get_window_state
- test_awning_excluded.py
- brightness.py
- TestAwningReport
- TestWebSocketToggle
- test_area_mode_none.py
- note_manual_position
- TestHelperEntities
- TestSecondCloseCondition
- render
- drive_delay.mjs
- copy_from.mjs
- sorting.mjs
- guard_slot.mjs
- TestAlternativeClosePosition
- reorder.mjs
- .make_guard_entry
- resolve_shade_position
- insect_frost.mjs
- const.py
- tilt_buttons.mjs
- TestMyPosition
- slider_fallback.mjs
- TestExportReadsTheWayTheReportWasMeant
- set_sun_protect_active
- test_shade_button_and_export.py
- entry
- async_setup_entry
- privacy2.mjs
- test_geometry_and_season.py
- notify.mjs
- test_lock_protection_tilt.py
- TestKinds
- ._renderCondDetail
- test_forum_2_15.py
- TestTheExportExplainsAQuietWindow
- TestPerShutterOverride
- _Connection
- shade_button.mjs
- test_sun_conditions.py
- _specificity
- test_the_copy_button_carries_the_right_keys
- test_drive_delay_applies_to_the_dashboard_buttons
- _condition_slot_met
- test_shutters_can_be_reordered_on_the_dashboard
- emergency.mjs
- TestParseTime
- test_simple_and_expert_view_and_the_guided_setup
- TestHouseWideServices
- TestHysteresis
- test_emergency_open_panel
- only_awnings
- test_new_area_fields_of_2_46
- test_edit_form_starts_with_the_automation_switch
- cover_calls
- _read_manifest_version
- test_the_lists_are_sorted_without_losing_the_index
- test_the_guard_form_warns_about_missing_and_reversed_thresholds
- test_empty_sliders_show_what_the_backend_drives
- test_second_privacy_stage_form
- test_notifications_panel

## God Nodes (most connected - your core abstractions)
1. `ShutterPilotPanel` - 150 edges
2. `async_build_export()` - 129 edges
3. `sun_condition_keys()` - 103 edges
4. `CLAUDE.md – Fortschritts-Log (Archiv)` - 86 edges
5. `set_cover_position()` - 75 edges
6. `is_cover_sun_protected()` - 58 edges
7. `get_position_store()` - 58 edges
8. `setup_elevation_listener()` - 53 edges
9. `get_position_for_role()` - 49 edges
10. `get_window_state()` - 47 edges

## Surprising Connections (you probably didn't know these)
- `Panel: Rollläden (Shutters) Tab` --conceptually_related_to--> `Bereich / Area`  [AMBIGUOUS]
  docs/screenshots/shutters.png → CLAUDE.md
- `Fensterkontakt (binary_sensor) je Rollladen` --implements--> `CONF_WINDOW_CONTACT / Fensterkontakt Config Key`  [INFERRED]
  docs/screenshots/shutters.png → custom_components/shutter_pilot/const.py
- `Getrennter Bereich Hoch/Runter je Rollladen` --conceptually_related_to--> `helpers.py (Beschattungslogik, Positionen, Sperren)`  [INFERRED]
  docs/screenshots/shutters.png → custom_components/shutter_pilot/helpers.py
- `Getrennter Bereich Hoch/Runter je Rollladen` --conceptually_related_to--> `scheduler.py (Zeit- und Sonnenmodus)`  [INFERRED]
  docs/screenshots/shutters.png → custom_components/shutter_pilot/scheduler.py
- `setup_awning_dusk()` --calls--> `_evaluate()`  [INFERRED]
  custom_components/shutter_pilot/awning_dusk.py → tests/test_ventilation.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **HACS-Release- und Zertifizierungs-Pipeline** — release_releaseguide, changelog_changelog, github_workflows_tests_testsworkflow, github_workflows_validate_validateworkflow, concept_hacs_store_pr [INFERRED 0.75]
- **Geräteart-Polymorphie: Rollladen / Markise / Dachfenster teilen sich einen Fahrweg** — concept_sun_protection, concept_awning, concept_roof_window, concept_awning_guard [INFERRED 0.85]
- **Drei Antworten eines toten/unlesbaren Sensors je Kontext (fail open / fail closed / fail danger)** — concept_sun_protection, concept_drive_after_close, concept_frost_protection, concept_awning_guard, concept_automatic_ventilation [INFERRED 0.85]

## Communities (194 total, 26 thin omitted)

### Community 0 - "test_brightness_lux_hold.py"
Cohesion: 0.21
Nodes (15): _area(), clock(), drive(), _lux(), _positions(), fixture, Mindestdauer an der Lux-Schwelle im Helligkeitsmodus. bjoerg (community-…, Monotone Uhr von Hand: die Frist rechnet in Sekunden seit der ersten… (+7 more)

### Community 1 - "evaluate_guard"
Cohesion: 0.06
Nodes (44): evaluate_guard(), Merge the global protection settings with this awning's overrides. Most…, Decide whether this awning may be out, and say why not. `fail_open` is for the…, resolve_guard_config(), _awning(), _data(), make_entry(), fixture (+36 more)

### Community 2 - "emergency.py"
Cohesion: 0.09
Nodes (56): _announce(), _arrived(), async_load_emergency(), async_maybe_auto_reset(), async_reset_emergency(), async_setup_emergency(), async_setup_emergency_services(), async_trigger_emergency() (+48 more)

### Community 3 - "setup_brightness_listener"
Cohesion: 0.05
Nodes (87): ConfigEntry, HomeAssistant, Watch every awning's own dusk condition, if it has one configured., setup_awning_dusk(), ConfigEntry, Set up brightness sensor listener., setup_brightness_listener(), ConfigEntry (+79 more)

### Community 4 - "test_wishes_2_46.py"
Cohesion: 0.15
Nodes (15): _at(), _berlin(), _blocked_morning(), drives(), _later(), datetime, fixture, Drei Wünsche von GitHub: Sonnenhöhe (#27), Nachholen (#14), toter Sensor (#22). (+7 more)

### Community 5 - "_area_window"
Cohesion: 0.08
Nodes (36): _area_window(), datetime, HomeAssistant, True unless a sun-relative bound still blocks this direction. The clock windows…, True if `now` lies inside the allowed window. direction: 'up' or 'down'., _sun_bound_ok(), _area(), _at() (+28 more)

### Community 6 - "switch.py"
Cohesion: 0.05
Nodes (40): emergency_signal(), Dispatcher signal for the entity: the state changed., async_set_notify_enabled(), notify_signal(), callback, Dispatcher signal for the switch entity., Switch notifications on or off - the one path for panel and entity., async_setup_entry() (+32 more)

### Community 7 - "sensor.py"
Cohesion: 0.09
Nodes (20): async_setup_entry(), _ForecastSensorBase, AddEntitiesCallback, Any, ConfigEntry, HomeAssistant, Sensor entities exposing the next scheduled movement per area., Today's forecast high, ready to use as a shading condition. (+12 more)

### Community 8 - "test_raffstore_storm_and_lock.py"
Cohesion: 0.14
Nodes (17): _blind(), calls(), _morning_tick(), _positions(), fixture, Wind protection for venetian blinds and a lock entity (simon42 #193, #196,…, Die Markisen-Windeinstellung gehoert den Markisen., Fail open wie der Rollladenschalter. (+9 more)

### Community 9 - "cover_verify.py"
Cohesion: 0.07
Nodes (36): cancel_all(), cancel_verification(), _current_position(), is_enabled(), _opt_int(), Any, ConfigEntry, HomeAssistant (+28 more)

### Community 10 - "test_forum_2_18.py"
Cohesion: 0.11
Nodes (17): _awning(), Forum-Runde vom 29.08.2026 – pcsv17, Smons/Linos, Wolf und bjoerg. Vier…, „Wurde das Rollo manuell auf z. B. 45 % gefahren, passiert nichts., Der eigentliche Zweck der Prüfung bleibt: mittags nicht zufahren., 100 % offen, Mindesthöhe 95: nach unten fahren wäre falsch., Der bisherige Weg – aus dem geschlossenen Zustand – bleibt gleich., „Müsste dann aber nicht die Jalousie auf die Position für gekippt fahren?, Linos: eine Entität fürs HA-Dashboard, Primär- und Sekundärstatus. (+9 more)

### Community 11 - "manifest.json"
Cohesion: 0.10
Nodes (20): after_dependencies, codeowners, config_flow, dependencies, documentation, domain, integration_type, iot_class (+12 more)

### Community 12 - "test_ventilation.py"
Cohesion: 0.12
Nodes (25): _area(), _blocked_setup(), _conditions(), cover_calls(), _evaluate(), _fast_startup_restore(), _positions(), fixture (+17 more)

### Community 13 - "awning_guard.py"
Cohesion: 0.08
Nodes (51): Dusk retract for awnings: drive in once, never back out on its own. Asked for…, async_enforce_guard(), async_frost_hold(), async_frost_release(), async_retract_awning(), async_retract_storm(), clamp_to_rest(), describe_reasons() (+43 more)

### Community 14 - "is_cover_sun_protected"
Cohesion: 0.10
Nodes (21): is_cover_sun_protected(), True if shading currently holds this specific cover., Die Tagesmerker des Schedulers loeschen. Beim Aufbau gilt jede heute schon…, charly166 und Linos: nicht beschatten, was noch gar nicht offen ist., Das bisherige Verhalten – und genau das, was gemeldet wurde., bjoerg: die Beschattung wurde bei sinkender Sonne nie aufgeloest., Das alte Verhalten: Merker faellt, gefahren wird nicht., MartyBr: die Beschattung je Bereich abschalten, ohne die Automatik. (+13 more)

### Community 15 - "get_weather_data"
Cohesion: 0.10
Nodes (26): async_fetch_forecast(), _configured_entity(), get_weather_data(), _peak_today(), Any, ConfigEntry, HomeAssistant, Fetch today's weather forecast for use as a shading condition. Since Home… (+18 more)

### Community 16 - "test_hand_lift_new_episode.py"
Cohesion: 0.13
Nodes (29): _area(), clock(), drive(), _drives(), _hand_open(), _lux(), fixture, Ein von Hand geoeffneter Rollladen bleibt im Helligkeitsmodus abends offen.… (+21 more)

### Community 17 - "_positions"
Cohesion: 0.05
Nodes (74): _close_delay_seconds(), _debounce_seconds(), How long "closed" has to hold before we act on it., Debounce plus the configured "I'll be right back" wait, in seconds., _door(), parametrize, Rueckfahrt nach dem Schliessen verzoegern (heinzel, #252). Im Winter abends…, Tuer auf (hier: gekippt), der Rollladen steht danach auf 50 %. (+66 more)

### Community 20 - "harness.mjs"
Cohesion: 0.11
Nodes (6): e, p, code, DEFAULT_PANEL, Host, Stub

### Community 21 - "test_awning_dusk.py"
Cohesion: 0.08
Nodes (35): is_dusk_retracted(), Any, True while dusk retract alone is holding this awning in. Read by elevation.py…, awning_dusk_condition_met(), True when this awning's own "get dark, retract" condition holds. Lives on the…, _area(), _awning(), cover_calls() (+27 more)

### Community 22 - "_latest_deadline"
Cohesion: 0.13
Nodes (22): _latest_deadline(), time, The clock time this direction runs at regardless of the lux value. None means…, _area(), _as_local(), _berlin(), _monday(), datetime (+14 more)

### Community 23 - "test_shade_hours.py"
Cohesion: 0.16
Nodes (14): True if the clock allows shading right now. Elevation, azimuth, conditions and…, shading_time_window_ok(), _at(), cover_calls(), _fast_startup_restore(), datetime, fixture, Beschattung nur innerhalb bestimmter Uhrzeiten. Aus GitHub-Diskussion #5… (+6 more)

### Community 24 - "get_sun_mode_triggers"
Cohesion: 0.15
Nodes (19): get_sun_mode_triggers(), Return (up, down) datetimes for a sun-mode area, jitter and bounds included.…, _area(), _hm(), parametrize, Midsummer: the sun is up at 05:10, the shutters wait until 07:30., Midwinter: sunrise at 08:40 would be too late, so 09:00 caps it., Existing setups must not shift at all. (+11 more)

### Community 25 - "test_awning_shading.py"
Cohesion: 0.14
Nodes (23): awning_lockout_key(), Return the lockout option key for a guard slot., awning_shade_position(), Extension for the current sun height. A high sun is shaded by a short…, _area(), _awning(), cover_calls(), _fast_startup_restore() (+15 more)

### Community 26 - "test_sun_protect_areas.py"
Cohesion: 0.13
Nodes (24): is_sun_protect_active(), Runtime flag: sun protection currently active for an area., _area(), _positions(), Beschattung bei getrennten Hoch- und Runter-Bereichen (GitHub #4). Gemeldet als…, Den gemeinsamen Minutentakt so auslösen, wie Home Assistant es tut., Der gemeldete Fall: Hoch- und Runter-Bereich widersprechen sich. Der Hoch-…, Fällt die Bedingung des *Runter*-Bereichs weg, wird freigegeben. (+16 more)

### Community 27 - "ShutterPilotAwningGuardSensor"
Cohesion: 0.11
Nodes (13): BinarySensorEntity, async_setup_entry(), AddEntitiesCallback, Any, callback, ConfigEntry, datetime, HomeAssistant (+5 more)

### Community 28 - "test_resume_automation.py"
Cohesion: 0.08
Nodes (29): cover_calls(), _drive_from_outside(), _fast_startup(), _in(), fixture, Die Automatik nach einem Eingriff von aussen wieder uebernehmen lassen. pcsv17…, Was pcsv17s eigener Schalter tut: den Cover von aussen verstellen., Genau sein Ablauf, gegen die echte Beschattung gefahren. (+21 more)

### Community 29 - "get_position_store"
Cohesion: 0.20
Nodes (14): Note a drive that waits for the window, in memory and on disk. The shutter…, Bring remembered catch-up drives back after a restart. Only covers that still…, remember_drive_after_close(), restore_drive_after_close(), get_position_store(), Return or create the position store for a config entry., _data(), entry() (+6 more)

### Community 30 - "test_forum_2_21_3.py"
Cohesion: 0.14
Nodes (23): cover_calls(), _gated_sleep(), _moving(), _positions(), fixture, c.radis Fall: der Rollladen parkt auf 74 %, einer Zahl, die nirgends steht.…, Der Rollladen ist unterwegs – die gemeldete Position ist eine Momentaufnahme., Fenster wird angefasst, waehrend der Abendlauf noch faehrt. (+15 more)

### Community 31 - "test_close_stage2.py"
Cohesion: 0.09
Nodes (44): _at_closed_position(), _condition_met(), has_trigger(), _lux_dark(), _night_minutes(), _number(), Any, datetime (+36 more)

### Community 32 - "_status"
Cohesion: 0.14
Nodes (16): _berlin_offset(), _options(), date, Tests for the area_triggers block in the get_status WebSocket payload. Xerenas…, The reported case: 07:30 must be sent, not the 06:07 sunrise., The panel falls back to its own display – but must get everything else., bjoerg und charly166: die Markisen-Einstellungen standen wieder leer da.…, GitHub #9: Entität im Formular gewählt, Speichern gedrückt, Feld wieder leer.… (+8 more)

### Community 33 - "shutter-pilot-panel.js"
Cohesion: 0.07
Nodes (27): AWNING_GUARD_SLOTS, AWNING_UNUSED_KEYS, BOOL_COND_DOMAINS, COMPASS_PRESETS, COND_DOMAINS, COND_SLOTS, FORCED_BELOW_SLOTS, HINTS (+19 more)

### Community 34 - "resolve_shading_config"
Cohesion: 0.16
Nodes (14): Merge area and shutter shading settings into one config dict. Geometry follows…, resolve_shading_config(), _area(), data(), fixture, Tests for per-shutter conditions falling back to the area. Forum discussion:…, South is in its dead band and holds; west never engaged., The point of the whole design: brightness per window, weather once. (+6 more)

### Community 35 - "sun_extra_conditions_met"
Cohesion: 0.16
Nodes (11): True when every configured extra condition for shading is satisfied. Pass the…, sun_extra_conditions_met(), _area(), Nicknol's case: real sunshine AND a warm day., A broken sensor must not disable shading permanently., A sensor alone cannot decide anything without a threshold., Still fails open – but no longer silently., TestBinarySensor (+3 more)

### Community 36 - "._note"
Cohesion: 0.11
Nodes (12): bjoerg: „nur die Abfrage des Fenstergriffs scheint zu haengen." Sein Kontakt…, Ohne Kipp-Zustand ist alles in Ordnung – dafuer gibt es 2.8.2., Ein `sensor` darf melden, was er will – kein Hinweis., „auf" faltet auf on – erreichbar, also kein Hinweis., c.radis Fall: „wenn das Fenster auf gekippt steht, wird der Rolladen gar nicht…, Steht das Fenster gerade gekippt, ist das die halbe Antwort., Mit dem Haken faehrt er – dann gibt es nichts zu erklaeren., Ohne Kontakt tritt „Fenster offen" nie ein – der Haken tut nichts. (+4 more)

### Community 37 - "test_forum_findings.py"
Cohesion: 0.13
Nodes (14): drives(), fixture, Die fünf Funde aus der Forum-Runde vom 08.08.2026 – und der Export. Zwei…, Aufgezeichnete Fahrbefehle – ohne echte Cover-Integration., Ein Bereich mit Sonnenschutz, Haltezeit 30 min und einer Lux-Bedingung., Eine Runde der Sonnenschutz-Auswertung., F1: der Merker wurde gesetzt, bevor gefahren wurde., F5: die Haltezeit hielt auch das berechtigte Ende auf. (+6 more)

### Community 38 - "TestReloadIsNotAFinding"
Cohesion: 0.33
Nodes (3): Jedes Speichern im Panel laedt neu und leert die Merker. Wer danach exportiert…, Bestandsinstallation, die den Schluessel noch nicht kennt., TestReloadIsNotAFinding

### Community 39 - "test_insect_guard.py"
Cohesion: 0.15
Nodes (28): calls(), _fast(), _positions(), fixture, parametrize, Insektenschutz (Claus, simon42 #267). Wespen nisten in Raffstore-Kaesten, die…, Hintergrund-Aufgaben werden von async_block_till_done nicht abgewartet., Claus: ein "nicht hochfahren"-Helfer muss "aus" sein, damit sie faehrt. Ein… (+20 more)

### Community 40 - "get_elevation_bounds"
Cohesion: 0.27
Nodes (5): get_elevation_bounds(), Return (min, max) elevation for sun protection range., Ticken ohne eigene Werte kippte den Bereich auf die Vorgabe (1°–4°)., TestGeometryOverrideKeepsAreaBounds, TestElevationBounds

### Community 41 - "test_init.py"
Cohesion: 0.10
Nodes (19): async_get_config_entry_diagnostics(), Any, ConfigEntry, HomeAssistant, Return diagnostics for a config entry., End-to-end setup tests: the integration must load with all platforms., Master switch plus one auto switch per area., The next-action sensor exists and reports a direction. (+11 more)

### Community 42 - "test_tilt_hand_detect.py"
Cohesion: 0.23
Nodes (22): _blind(), fixture, Handverstellung nur der Lamellen (Raffstore, Stufe 4, simon42 #172 Claus). Der…, Die Hoehe steht seit Ewigkeit still - nur der Winkel aendert sich., Bestandsschutz: ohne Haken bleibt der Tracker fuer Winkel blind., Nach einer Hoehenfahrt melden manche Aktoren kurz falsche Winkel., Die Hoehe hat niemand angefasst - ihr Ziel bleibt gueltig., Claus #225: MDT JAL-0810M "Lamellen nach Fahrtende 0 %". Nach jeder… (+14 more)

### Community 43 - "sun_protect_conditions_met"
Cohesion: 0.17
Nodes (12): azimuth_in_sun_protect_range(), True when the sun stands in front of this area's windows. Ranges may wrap…, True when both elevation and compass direction call for shading., sun_protect_conditions_met(), _area(), parametrize, Tests for elevation + azimuth based sun protection., The bug azimuth support fixes: 0–15° elevation is hit twice a day. (+4 more)

### Community 44 - "is_weekend_schedule"
Cohesion: 0.13
Nodes (15): get_random_offset(), get_time_mode_triggers(), is_weekend_schedule(), date, Return (up, down) times for a time-mode area, jitter included., True if the weekend schedule applies. When a workday sensor is configured it…, Return the presence-simulation jitter in minutes for one day. Deterministic per…, _area() (+7 more)

### Community 46 - "_setup"
Cohesion: 0.19
Nodes (11): Vergangene Uhrzeiten gelten beim Aufbau als erledigt – sonst holte ein Reload…, Gegenprobe: dieselben Zeiten, nur mit Modus., Der Punkt der ganzen Uebung., Ohne Zeitplan holt niemand den Rollladen von der halben Hoehe. Im Zeitmodus…, c.radi im Forum: "Mein Rolladen Schlafzimmer links faehrt abends nicht…, Gegenprobe zur vorigen: im Zeitmodus bleibt er stehen wie bisher., _rearm_scheduler(), _setup() (+3 more)

### Community 47 - "test_min_drive_gap.py"
Cohesion: 0.15
Nodes (14): _drive_all(), drive_log(), _entry(), fixture, MockConfigEntry, parametrize, Globaler Mindestabstand zwischen Fahrbefehlen (Wunsch von Linos). Bei Funk (433…, Nach einer Pause muss die nächste Fahrt sofort raus. (+6 more)

### Community 49 - "_setup"
Cohesion: 0.09
Nodes (17): _data(), _failed(), _fast(), _fire(), fixture, Benachrichtigungen aufs Handy (hamanni, simon42 #285). Shutter Pilot kennt…, The 2.46.2 bug, for notifications: the form holds an old copy., (service, title, message) of every notification. (+9 more)

### Community 50 - "test_reorder_shutters.py"
Cohesion: 0.14
Nodes (14): The stored list in the requested order. Covers named in `order` come first, in…, _reordered_shutters(), _Connection, _covers(), entry(), fixture, Die Reihenfolge der Rollllaeden im Bereich festlegen (DerTomm, GitHub #17). Die…, Ein Neuladen setzt die Merker zurueck - ohne Grund nicht. (+6 more)

### Community 52 - "Bereichs-Karte (Area Card)"
Cohesion: 0.18
Nodes (18): Bereichs-Karte (Area Card), Area Add/Edit/Delete Actions, Area Mode: Brightness (Helligkeit), Area Mode: Sun (Sonnenstand), Area Mode: Time (Zeit), Area-to-Shutter Association (Rollläden count per area), Automatik-Schalter je Bereich, Dashboard Tab (+10 more)

### Community 53 - "test_keep_position_and_tilt.py"
Cohesion: 0.17
Nodes (14): _blind(), calls(), _positions(), fixture, Hoehe und Lamellen getrennt (simon42 #172, #196, Claus). Ein Raffstore, der den…, _setup(), TestGroupServiceAndWaitingDrive, TestScheduleHonoursIt (+6 more)

### Community 54 - "_setup"
Cohesion: 0.06
Nodes (36): default_area(), callback, ConfigEntry, Config flow for Shutter Pilot integration. All real configuration happens in…, Handle a config flow for Shutter Pilot., Handle the initial step. Location is taken from Home Assistant., Return the options flow handler., Minimal options flow – configuration lives in the sidebar panel. (+28 more)

### Community 55 - "i18n_parity.mjs"
Cohesion: 0.12
Nodes (7): code, codes, de, DEFAULT_PANEL, Host, I18N, Stub

### Community 56 - "set_cover_position"
Cohesion: 0.13
Nodes (14): _position_reached(), Set cover position (and optionally slat angle) and persist the result. Returns…, True if the cover is already at the target, or cannot be asked., set_cover_position(), calls(), entry(), fixture, Antriebe, die keine Position kennen. Viele Markisenmotoren – und etliche… (+6 more)

### Community 57 - "test_sensor_names.py"
Cohesion: 0.15
Nodes (11): MockConfigEntry, parametrize, Die Vorhersagesensoren heissen jetzt in der Sprache der Oberfläche. Vorher…, Sonst stünden sie dauerhaft auf „unbekannt"., Ein fehlender Schlüssel macht die Entität namenlos – das faellt sonst erst in…, Eine bestehende Installation behält ihre Entitäts-IDs., Kein hart kodierter Name mehr – der Schlüssel entscheidet., _setup() (+3 more)

### Community 58 - "CLAUDE.md Project Doc"
Cohesion: 0.16
Nodes (16): CLAUDE.md Project Doc, Automatisches Lüften, Event shutter_pilot_awning_retracted, Helligkeitsmodus (brightness), Event shutter_pilot_cover_failed, Event shutter_pilot_cover_moved, Dashboard-Block für das ganze Haus, Diagnose-Download (diagnostics.py) (+8 more)

### Community 59 - "Shutter List Table (Name, Cover-Entity, Bereich Hoch/Runter, Fenster)"
Cohesion: 0.16
Nodes (14): "Rollladen hinzufügen" Button, Bereich / Area, Getrennter Bereich Hoch/Runter je Rollladen, Cover-Entity Konzept (Rollladen-Antrieb), Panel: Bereiche (Areas) Tab, Panel: Dashboard Tab, Panel: Rollläden (Shutters) Tab, Edit/Delete Row Actions (pencil/trash icons) (+6 more)

### Community 60 - "test_minute_tick_order_independence.py"
Cohesion: 0.18
Nodes (14): cover_calls(), _fast_startup(), _positions(), fixture, parametrize, Punkt 5 der Analyse: kein bestaetigter Fehler, aber eine offene Frage.…, Wind-Gefahr + Dunkelheit + erfuellte Beschattungsbedingung, alle drei…, Gegenprobe zur vorigen Klasse: ohne Gefahr und ohne Dunkelheit muss die… (+6 more)

### Community 61 - "test_forum_2_17.py"
Cohesion: 0.13
Nodes (19): cover_calls(), entry(), _fast_startup_restore(), _positions(), fixture, Die vier Forumsmeldungen zu 2.16.0, jede mit ihrem eigenen Beweis. Leichter…, Gegenprobe: derselbe Aufbau, nur der Haken fehlt., Abwaehlen mitten am Nachmittag ist genau der Moment, in dem jemand diesen… (+11 more)

### Community 62 - "CLAUDE.md – Fortschritts-Log (Archiv)"
Cohesion: 0.02
Nodes (86): 2026-08-02 – 2.4.1: Hauptschalter und Menü-Knopf, 2026-08-02 – 2.4.2: Rechteprüfung (Review von frenck), 2026-08-02 – 2.5.0: Automatik pro Rollladen (Feedback von Linos), 2026-08-06 – 2.6.0, Teil 1: Zeitzone im Sonnenmodus (Meldung von Xerenas), 2026-08-06 – 2.6.0, Teil 2: drei Features aus dem Forum, 2026-08-07 – 2.7.0, Teil 1: zwei GitHub-Issues, 2026-08-07 – 2.7.0, Teil 2: die Restliste abgearbeitet, 2026-08-07 – 2.7.1: die drei Restpunkte (+78 more)

### Community 63 - "test_duplicate_cover.py"
Cohesion: 0.25
Nodes (9): MockConfigEntry, Denselben Rollladen zweimal anlegen – der Riegel und der Hinweis. Forum,…, Beim Bearbeiten ist der eigene Eintrag natuerlich derselbe Rollladen., Zwei leere Felder sind kein Doppeleintrag, sondern ein halbes Formular., _save(), _setup(), _shutter(), TestExportNamesExistingDuplicates (+1 more)

### Community 64 - "test_panel.py"
Cohesion: 0.12
Nodes (13): Das Panel rendern, ohne Home Assistant zu starten. Warum das hier steht und…, Eine 0 bei den Sonnengrenzen ist eine Grenze, nur leer ist keine (Linos). Ohne…, Windschutz fuer Raffstores und Sperr-Entitaet (2.25.0)., `window_react` und `drive_after_close_up` (Raffstore, Florian/Claus). Das…, Hoehe/Lamellen "unveraendert" und der Winkel nach der Hoehe (2.26.0)., Der Spiegel im Panel darf nicht von helpers.py wegdriften., bjoerg (Forum): eine leere Stelle statt eines Icons vor „Hochfahren…, test_door_lock_hooks_are_in_the_form_and_the_unused_key_lists() (+5 more)

### Community 65 - "test_export_notes.py"
Cohesion: 0.09
Nodes (14): Settings that are stored, look like they work, and do nothing. Both come from…, _silent_setting_notes(), _entry_with_area(), Hinweise im Export, die ohne laufende Automatik pruefbar sind. Bewusst nicht in…, Eingeschaltet ist die Vorgabe – als Warnung waere das Rauschen., Beides aus Wolfs Export: gespeichert, sichtbar, wirkungslos., bjoergs Export: „Fensterrichtung: ❌ (295,4° in [225° – 315°])". Die Zeile las…, bjoerg hatte `switch.shutter_pilot_auto_balkon` als Windsensor. Der steht… (+6 more)

### Community 66 - "window_trigger.py"
Cohesion: 0.05
Nodes (46): commanded_position(), is_shutter_automation_enabled(), positions_differ_significantly(), privacy_hold_tilt(), True if two positions differ by more than tolerance percent., The position we last sent to this cover, or None. Dropped as soon as somebody…, True if automated driving is allowed for this single shutter. Third level below…, The slat angle an automatic close may send while privacy holds. The height… (+38 more)

### Community 67 - "test_window_trigger_stale_restore.py"
Cohesion: 0.25
Nodes (9): cover_calls(), _fast_startup(), _positions(), fixture, Der Fenstertrigger merkte sich nach einer nachgeholten Fahrt eine veraltete…, Fahrten mitschreiben und die Position tatsaechlich im State nachziehen., _setup(), _shutter() (+1 more)

### Community 68 - "README.md"
Cohesion: 0.22
Nodes (12): Markise (device_kind awning), Bei Dämmerung einfahren (awning_dusk), Wind-/Regen-/Frostschutz (awning_guard), Frostschutz, My-Position (Somfy RTS dritte Stellung), Dienst retract_awnings, Dachfenster (device_kind roof_window), Lamellensteuerung (Raffstore/Jalousie) (+4 more)

### Community 69 - "_set"
Cohesion: 0.07
Nodes (49): _area(), calls(), _prepare(), _raff(), Schliesst der Zeitplan waehrend des Sichtschutzes, bleiben die Lamellen. Claus…, Ausdruecklich verlangt, also ohne Zurueckhalten., _scheduled_close(), TestBrightness (+41 more)

### Community 70 - "Catch-up Drive Bookkeeping (heinzie)"
Cohesion: 0.23
Nodes (11): cover_calls(), _driven(), entry(), datetime, fixture, heinzies dritte Meldung: der nachgeholte Rollladen blieb morgens unten. Sein…, Genau heinzies Ablauf, vier Schritte., Der Merker darf nicht bei jedem Durchlauf neu geschrieben werden. (+3 more)

### Community 71 - "_condition_note"
Cohesion: 0.13
Nodes (14): _condition_note(), Warn about the two ways a condition passes without meaning anything., _area(), data(), fixture, Forum 2.19.0 – der Aufhebepunkt, der aus einem leeren Feld entstand. bjoerg im…, Frost fragt "kaelter als" – dort ist 0 als Aufhebepunkt normal., Ein leeres Feld faellt auf den Einschaltpunkt zurueck. (+6 more)

### Community 72 - "test_services.py"
Cohesion: 0.19
Nodes (12): cover_calls(), _positions(), fixture, Tests for the group services. Regression guard: open_group/close_group used to…, Each shutter gets its own shading angle, not the first one's., Ventilation reuses the position configured for a tilted window., Users can hook their own automations onto the movement event., test_close_group_uses_per_shutter_positions() (+4 more)

### Community 73 - "TestDriveVerdictInExport"
Cohesion: 0.18
Nodes (4): „Warum faehrt er morgens nicht hoch" stand bisher nirgends im Bericht. Jede…, Gespeichert, sichtbar, wirkungslos – die bekannte Klasse., _remember(), TestDriveVerdictInExport

### Community 74 - "TestShadingOptOut"
Cohesion: 0.27
Nodes (3): Der Vertrag aus 2.8.0, jetzt eine Ebene hoeher. `_memory_copy()` schuetzt die…, TestShadingOptOut, TestTheReportDoesNotMoveWhatItMeasures

### Community 75 - "automated_up_blocked"
Cohesion: 0.23
Nodes (8): automated_up_blocked(), datetime, True if this area must not open automatically today because it is a weekend.…, Reason the automated opening of this whole area is off today, or None. One call…, weekend_blocks_up(), c.radi, Linos, hollsten: am Wochenende gar nicht hochfahren., hollstens Fall: samstags arbeiten, sonntags ausschlafen. Der Sondertage-Sensor…, TestWeekendBlocksUp

### Community 76 - "manual_position_is_a_close"
Cohesion: 0.12
Nodes (14): manual_position_is_a_close(), True if a hand-driven position is simply "closed", not an override. The manual…, Von Hand ganz hochgefahren gilt nicht als "zu" (Claus, simon42 #217). Seine…, Florian: auf und zu sind dieselbe Position, nur die Lamellen., Bestandsschutz: wo auf und zu weit auseinander liegen, bleibt es., 0 = oben, 70 = zu: weiter nach unten (100) ist weiter zu., Dreissig Prozent Abstand: die Regel greift weiter., _shutter() (+6 more)

### Community 77 - "async_build_export"
Cohesion: 0.08
Nodes (58): _ages(), async_build_export(), _condition_rows(), _deferred_close_note(), _drive_command_note(), _drive_verdict(), _dusk_row(), _fmt() (+50 more)

### Community 78 - "test_frost_lock.py"
Cohesion: 0.20
Nodes (36): _cover(), cover_calls(), _held(), _no_schedule(), _positions(), fixture, Frostsperre für Rollläden (eurofinder, simon42 #237). Der bestehende…, Ein leerer Akku darf das Haus nicht den ganzen Winter stilllegen. (+28 more)

### Community 79 - "_run"
Cohesion: 0.17
Nodes (12): CompletedProcess, Lamellen +/- je Raffstore in der Zeile (Claus, simon42 #225)., Zweite Schliessstufe (Claus, simon42 #267): Felder, Warnung ohne Ausloeser,…, Insektenschutz (Claus #267) und Frostschutz beim Oeffnen (MartyBr #268)., Der Knopf kennt zweite Position und Stufen (GitHub #10)., _run(), test_all_eleven_languages_carry_the_same_keys(), test_close_stage2_form() (+4 more)

### Community 80 - "set_cover_sun_protected"
Cohesion: 0.16
Nodes (13): Track shading per cover, so windows facing different ways act apart., set_cover_sun_protected(), cover_calls(), fixture, Die zweite Forum-Runde vom 08.08.2026 – heinzies Fensterkontakt. Zwei getrennte…, Der Rollladen steht auf Beschattung, das Fenster geht auf., Der Grund für die Prüfung bleibt bestehen: tagsüber nicht anfassen., Aussperrschutz an, Kipp-Position darunter – wer gewinnt? Der Fenstertrigger ist… (+5 more)

### Community 81 - "test_door_lock_raffstore.py"
Cohesion: 0.17
Nodes (15): calls(), _morning_tick(), _positions(), fixture, _raffstore(), Tuer als reiner Aussperrschutz (Raffstore, simon42 #191 Florian, #196 Claus).…, Der Scheduler um 07:00 des naechsten Tages (vermeidet das Vormarkieren beim…, Bestandsschutz: ohne den neuen Haken faehrt die Hochfahrt wie bisher. (+7 more)

### Community 82 - "._setup"
Cohesion: 0.30
Nodes (5): hollizone: „nachdem ich ein Rollo zu Dachfenster importiert hatte gab es leider…, Derselbe Fall wie `TestGuardBeatsShading` in test_awning_shading.py, nur an der…, Erst auf (trocken), dann Regen – der Schutz faehrt genau einmal zu. Die…, TestGuardBeatsShadingForAWindow, TestOpeningAndClosingByConditions

### Community 84 - "Shutter Pilot Sidebar Panel"
Cohesion: 0.20
Nodes (11): Admin-Rechteprüfung (require_admin), Entitätsauswahl (Suchfeld statt lange Liste), HACS Default Store PR hacs/default#9592, i18n: 11 Sprachen im Panel, Mac Catalyst native Picker Absturz, Shutter Pilot Sidebar Panel, Shutter Pilot info.md (HACS store text), FUNDING.yml Sponsor Button (+3 more)

### Community 85 - "Sonnenschutz / Beschattung"
Cohesion: 0.20
Nodes (11): Fahrtkontrolle (cover_verify), Mindestabstand zwischen Fahrbefehlen, An der Beschattung teilnehmen (shading_enabled), Beschattungs-Zeitfenster (shade_from/shade_to), Beschattungszeitraum (Monate), Sonnenschutz / Beschattung, Wetter & Vorhersage (weather_data.py Konzept), FORUM_POST.md Draft Posts (+3 more)

### Community 87 - "test_lock_replay_restore.py"
Cohesion: 0.28
Nodes (16): _blind(), calls(), _door_cycle_under_lock(), fixture, Rueckfahrt nach der Tuer, wenn die Sperre sie zurueckgehalten hat. Claus…, Tuer auf (faehrt hoch), Aktor sperrt sich, Tuer zu - die Sperre steht noch., Wer die Sperre als Handsperre nutzt, schaltet das Nachholen ab., Bestandsschutz: eine Sperre allein fuehrt zu keiner Fahrt. (+8 more)

### Community 88 - "test_shared_automation_switch.py"
Cohesion: 0.22
Nodes (8): _Connection, _keys(), Rollladen und Dachfenster teilten sich einen Automatik-Schalter (Fatmax,…, _run(), _setup(), TestTheStoredKeyHeals, TestToggleAndSaveUseTheOwnSwitch, _User

### Community 89 - "test_elevation_log_disabled.py"
Cohesion: 0.31
Nodes (7): cover_calls(), _fast_startup(), fixture, Die Beschattungs-Logzeile behauptete auch dann einen Elevationsbereich, wenn…, _setup(), TestElevationLogReflectsWhetherItDecided, _tick_elevation()

### Community 90 - "test_services_forget_window_cycle.py"
Cohesion: 0.23
Nodes (13): cover_calls(), _night_cycle(), fixture, parametrize, Die Dienste verwerfen die Rueckfahrhoehe des Fenstertriggers (StephanD77,…, Kontrolle: stop_group faehrt keine Position, es ist keine neue Entscheidung…, Rollladen zu, Fenster geht auf: der Trigger merkt sich die Hoehe., _service() (+5 more)

### Community 91 - "resolve_open_role"
Cohesion: 0.14
Nodes (14): frost_opening_applies(), has_frost_open_position(), True if this shutter defines a frost-protection opening position., Frost would stop this shutter short of the top right now. For the drives that…, Pick how far this shutter opens: fully, or frost-safe. The counterpart of…, resolve_open_role(), _morning(), parametrize (+6 more)

### Community 92 - "helpers.py"
Cohesion: 0.03
Nodes (124): Binary sensor entities exposing the sun protection state per area., apply_covers_driven_from_persisted(), awning_track_step(), close_condition_met(), commanded_tilt(), condition_memory(), _cover_is_travelling(), elevation_used() (+116 more)

### Community 93 - "CHANGELOG.md"
Cohesion: 0.31
Nodes (8): Manuelle Übersteuerung (manual_override), Dienst shutter_pilot.resume_automation, Zweite Beschattungsposition (sp_alt), Forum Answers 2.17.0, Forum Answers 2.18.0, c.radi (Forumsnutzer), pcsv17 (Forumsnutzer), Smons (Forumsnutzer)

### Community 94 - "season_allows_shading"
Cohesion: 0.33
Nodes (5): True if today lies inside the configured shading season. Months are inclusive…, season_allows_shading(), parametrize, October to March must wrap, like the azimuth range does., TestSeason

### Community 95 - "schedule_times.py"
Cohesion: 0.11
Nodes (30): Diagnostics support for Shutter Pilot., _bound(), _clamp_with_reason(), _elevation_time(), get_next_action(), get_sun_mode_trigger_details(), infer_today_sun_time(), _local_sun_time() (+22 more)

### Community 96 - "notifications.py"
Cohesion: 0.15
Nodes (28): async_send_test(), _cover_name(), _dead_slots(), _deliver(), in_quiet_hours(), _lang(), _may_send(), _minutes() (+20 more)

### Community 97 - "test_brightness_pending_evening.py"
Cohesion: 0.23
Nodes (19): drive(), _drives(), _lux(), fixture, Die Vormerkung "heute noch hochfahren" endet mit der Abendfahrt (Claus, #249).…, Der gemeldete Tag, Meldung fuer Meldung., Vorgemerkt und nie eingeloest (Automatik des Rollladens war morgens aus)., Gilt der Rollladen schon als unten, faehrt abends nichts - trotzdem Schluss. (+11 more)

### Community 98 - "Antworten auf die offenen GitHub-Issues (Entwurf, Stand 2026-10-27)"
Cohesion: 0.17
Nodes (11): #11 (offen lassen, Zwischenstand), #13 (schließen), #14 (offen lassen), #15 (offen lassen, Rückfragen), #16 (offen lassen), #17 (schließen), #18 (schließen), #19 (schließen, Englisch) (+3 more)

### Community 99 - "fixture"
Cohesion: 0.12
Nodes (8): entry(), fixture, Wolfs Fall: Nachführung 50–100 % an einem Antrieb ohne Zwischenstopp., Ein Entry mit hingestelltem Laufzeit-Dict – kein echtes Setup., Der Daemmerungs-Verdikt einer Markise - bjoergs Wunsch aus dem Forum (abends…, bjoerg: „an der Fahrtrichtung ändert es nichts". Aus den Positionen allein…, TestDriveCommandNote, TestDuskRow

### Community 100 - "test_open_stage2.py"
Cohesion: 0.20
Nodes (24): calls(), _fast(), _positions(), fixture, Zweite Oeffnungsstufe (simon42 #225 Claus). Morgens nur die Lamellen (normale…, Wochenend-Sperre, Sichtschutz, "nicht hochfahren": keine Hochfahrt, keine Stufe…, MartyBr #268: bei Frost morgens nicht in den Kasten - Stufe 2 auch nicht. Nicht…, _setup() (+16 more)

### Community 101 - "conftest.py"
Cohesion: 0.33
Nodes (6): auto_enable_custom_integrations(), entry(), fixture, Shared fixtures for the Shutter Pilot test suite., Let Home Assistant load custom_components/ during tests., Set up a Shutter Pilot config entry. The sidebar panel needs the real…

### Community 102 - "Gesamtplan Raffstores"
Cohesion: 0.09
Nodes (21): 2a – Raffstore-Sturm, 2b – Sperr-Entität (Claus), Außerhalb der Raffstores (Claus #172), Befund im Code, Bestandsschutz, Bestandsschutz, Entwurf Stufe 2 — umgesetzt in 2.25.0 (lokal) (2026-10-24, nach Antworten #200 Florian und #202 Claus), Entwurf Stufe 4 – Handbedienung nur an den Lamellen (2026-11-01, noch nichts gebaut) (+13 more)

### Community 103 - "ShutterPositionStore"
Cohesion: 0.08
Nodes (25): manual_override_still_blocks(), True if a manual position should keep blocking automated opening. The behaviour…, Any, callback, Drop a remembered drive, because it ran or is no longer wanted., Remember that the frost lock holds this cover, and where it stood., Return remembered drives that are still worth running. A catch-up from days ago…, Update one cover and persist. (+17 more)

### Community 104 - "setup_elevation_listener"
Cohesion: 0.18
Nodes (10): ConfigEntry, HomeAssistant, Set up periodic sun evaluation for sun protection., setup_elevation_listener(), awning_tracks_sun(), True if the end of the shading day should drive the cover open. Without a…, True when this awning extends further as the sun sinks., shade_release_opens() (+2 more)

### Community 105 - "cover_tracker.py"
Cohesion: 0.11
Nodes (19): async_restore_positions_on_startup(), _collect_cover_entity_ids(), ConfigEntry, HomeAssistant, Track cover positions and restore after Home Assistant restart., After HA start, restore persisted positions if cover integration restored wrong…, HomeAssistant, Persistent cover position storage across Home Assistant restarts. (+11 more)

### Community 106 - "Sondertage-Sensor (Workday-Sensor)"
Cohesion: 0.40
Nodes (6): Bedingung 'Hochfahren unterbinden' (no_up), Am Wochenende gar nicht hochfahren, Sondertage-Sensor (Workday-Sensor), Forum Answers 2.15.0, hollsten / Roland (Forumsnutzer), MartyBr (Forumsnutzer)

### Community 107 - "sun_condition_invert_key"
Cohesion: 0.12
Nodes (14): Return the "compare downwards" option key for a slot., sun_condition_invert_key(), numeric_inverted(), Whether a slot's numeric branch compares "colder / darker than". Frost, ice and…, Ein an/aus-Helfer hat keine Schwellen – und das muss dastehen. Sonst zeigt die…, Slots a-d haben keine Vorgabe-Invertierung, sind aber seit 2.21.5 per Checkbox…, TestHelperConditionInTheReport, _cfg() (+6 more)

### Community 108 - "test_emergency.py"
Cohesion: 0.14
Nodes (17): _active(), _data(), drives(), _evening(), _fast(), fixture, parametrize, Notfallöffnung (Christian / wildcs, GitHub #37). Ein Auslöser öffnet alle… (+9 more)

### Community 109 - "test_reference_run.py"
Cohesion: 0.16
Nodes (29): calls(), _fast(), _old(), _positions(), fixture, Referenzfahrt (Raffstore, Stufe 7, simon42 #172 Claus). In festem Abstand…, Hintergrund-Aufgaben werden von async_block_till_done nicht abgewartet., Kein Lauf in der ersten Nacht nach dem Einschalten. (+21 more)

### Community 110 - "elevation_in_sun_protect_range"
Cohesion: 0.18
Nodes (7): elevation_in_sun_protect_range(), True when sun elevation is within the configured protection window. Switched…, Beschattung allein nach Helligkeitssensor (Forum, charly166). Wer an jedem…, Ohne Sonnenhöhe gibt es nichts zu prüfen – also auch nichts zu sperren., Bestandsanlagen kennen den Schlüssel nicht – die prüfen weiter., Nur die Höhe faellt weg, die Fensterrichtung bleibt in Kraft., TestElevationCanBeSwitchedOff

### Community 111 - "test_window_parked_and_late_report.py"
Cohesion: 0.27
Nodes (11): calls(), _park(), fixture, bjoerg (community-smarthome.com/11378/166): zwei Fehler an der Abendfahrt bei…, Tagsueber offen, nichts vorgemerkt: das Fenster zieht ihn nicht herunter., _setup(), test_late_report_near_target_stays_automation(), test_open_cover_without_pending_drive_is_not_pulled_down() (+3 more)

### Community 112 - "TestSecondWindowContact"
Cohesion: 0.27
Nodes (4): Ein Fluegel gekippt, der andere ganz auf – das Fenster ist auf., Eine Entitaet, die es nicht gibt, gilt als geschlossen – nicht als offen., Thsu: Doppelfluegelfenster, ein Kontakt je Fluegel., TestSecondWindowContact

### Community 113 - "TestSwitchEntity"
Cohesion: 0.33
Nodes (3): Bereich "Wohnbereich" und Rollladen dürfen sich nicht ins Gehege kommen. Beide…, Je Rollladen ein eigener Schalter, benannt nach dem Namensfeld., TestSwitchEntity

### Community 114 - "test_my_position_blind_drive.py"
Cohesion: 0.27
Nodes (10): calls(), _drive(), fixture, My-Position bei einem Antrieb ohne Rueckmeldung, der trotzdem Positionen kann…, Bestandsschutz: ein Antrieb mit Rueckmeldung bleibt bei der Zahl., test_a_target_far_from_my_is_driven_by_position(), test_a_target_within_the_tolerance_still_presses_it(), test_the_shade_button_is_pressed_for_a_blind_drive() (+2 more)

### Community 115 - "services.yaml Service Definitions"
Cohesion: 0.40
Nodes (5): Dienste open_group / close_group, Dienst stop_group, Dienst sun_protect_group, Dienst ventilate_group, services.yaml Service Definitions

### Community 116 - "test_blind_drive.py"
Cohesion: 0.12
Nodes (13): _blind(), entry(), _normal(), fixture, parametrize, Rollläden ohne Positionsrückmeldung (Wunsch von Viktor, ESP Somfy RTS).…, Der Antrieb meldet keine Position – nur `state`, kein current_position., Bisheriges Verhalten für alle anderen Rollläden. (+5 more)

### Community 117 - "Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig)"
Cohesion: 0.67
Nodes (4): Nachholfunktion (drive_after_close), Zweiter Fensterkontakt (Doppelflügel, ODER-Verknüpfung), Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig), heinzie (Forumsnutzer)

### Community 118 - "Bug Report Issue Template"
Cohesion: 0.50
Nodes (3): Bug Report Issue Template, Issue Template Config, Feature Request Issue Template

### Community 119 - "test_window_trigger_shaded_manual_reopen.py"
Cohesion: 0.23
Nodes (10): cover_calls(), _fast_startup(), _positions(), fixture, Ein Beschattungs-Merker (shaded=True) ueberlebt eine manuelle Fahrt.…, Rollladen ist von Hand voll offen (100%), der Beschattungs-Merker aus der…, Gegenprobe zum Fix: steht der Rollladen tatsaechlich noch an seiner…, _setup() (+2 more)

### Community 120 - "__init__.py"
Cohesion: 0.07
Nodes (85): ActiveConnection, async_response, _apply_shutter_automation_state(), _area_registry_uids(), async_migrate_entry(), _async_register_panel(), _async_register_websocket(), async_setup() (+77 more)

### Community 121 - "Shutter Pilot Integration (Brand/Concept)"
Cohesion: 0.67
Nodes (3): Shutter Pilot Brand Icon (2x), Shutter Pilot Brand Icon (256x256 PNG), Shutter Pilot Integration (Brand/Concept)

### Community 122 - "sun_condition_keys"
Cohesion: 0.11
Nodes (18): Return (entity, on_above, off_below, states) option keys for a slot., sun_condition_keys(), Read one condition slot's raw comparison, or None if it cannot be judged. None…, _slot_reading(), _area(), Die drei Polaritäten der Bedingungs-Slots, an einer Stelle geprüft.…, Jeder "nicht auswertbar"-Fall gibt None zurück, nicht True oder False., Sobald etwas auszuwerten ist, kommt ein echtes True/False - kein None mehr, das… (+10 more)

### Community 123 - "test_sun_bounds.py"
Cohesion: 0.21
Nodes (10): clamp_to_bounds(), Pull a computed moment into the configured clock window. Lets an area drive by…, _local_timezone(), datetime, fixture, Tests for the earliest/latest clock bounds in sun mode. MartyBr's case from the…, The exact setup described in the forum., Run these tests in Berlin. The default test timezone is US/Pacific, but… (+2 more)

### Community 124 - "test_manual_move_clears_pending_drive.py"
Cohesion: 0.29
Nodes (8): cover_calls(), _fast_startup(), _positions(), fixture, Eine vorgemerkte Nachhol-Fahrt (drive_after_close_pending) darf keine spaetere…, _setup(), _shutter(), TestStalePendingDriveAfterManualMove

### Community 125 - "frost_condition_met"
Cohesion: 0.08
Nodes (27): frost_condition_met(), True when the area's frost condition applies. Same evaluation as the shading…, _area(), _frost_area(), parametrize, Frostschutz – Anregung von Linos aus dem Forum. Bei erfüllter Bedingung soll…, Fail closed: wer nichts einstellt, merkt nichts., Umgekehrt zur Beschattung: ein toter Sensor darf nicht jede Nacht einen Spalt… (+19 more)

### Community 126 - "is_cover_ventilating"
Cohesion: 0.67
Nodes (3): is_cover_ventilating(), Any, True while automatic ventilation holds this cover.

### Community 128 - "_shutter"
Cohesion: 0.17
Nodes (8): parametrize, Ein „geschlossen"-Kontakt meldet `off`, wenn das Fenster offen ist., „tilted" ist kein Synonym von on/off und darf keins werden., `cover.buro`: beschattet auf 80 %, Kontakt „open" an einem binary_sensor. Beide…, heinzies Einstellung: Zustand „offen" = `open`, Kontakt meldet `on`., _shutter(), TestBinarySensorOpenSynonyms, TestHeinziesSetup

### Community 129 - "test_manual_move_clears_window_cycle.py"
Cohesion: 0.20
Nodes (13): cover_calls(), _fast_startup(), _hours_pass(), _positions(), fixture, Der Rueckfahr-Merker des Fenstertriggers darf keine manuelle Fahrt ueberleben -…, Die Karenz der eigenen Fahrt (90 s) ist am Morgen laengst vorbei., Tag 1 aus c.radis Bericht - war schon richtig, bleibt es. (+5 more)

### Community 130 - "_setup"
Cohesion: 0.22
Nodes (8): Alles andere spricht fuer Beschattung – nur die Uhr nicht., Eine Uhrzeitgrenze kommt nicht zurueck – anders als eine Wolke. Wuerde die…, Was entscheidet, muss im Bericht stehen – sonst sucht wieder jemand., Sonst stuende an jedem Rollladen eine Zeile, die nichts beschreibt., _setup(), TestAgainstTheRealShading, TestExport, _ticks()

### Community 131 - "ShutterPilotNextActionSensor"
Cohesion: 0.21
Nodes (4): callback, datetime, Timestamp of the next scheduled up/down movement for one area., ShutterPilotNextActionSensor

### Community 132 - "get_effective_close_position"
Cohesion: 0.13
Nodes (10): get_effective_close_position(), Apply lock protection (Aussperrschutz): - If lock_protection and window…, parametrize, Tests for per-shutter positions, slats and lock protection., The group services used to hard-code 100/0 and ignore these values., _shutter(), TestLockProtection, TestRolePositions (+2 more)

### Community 133 - "get_window_state"
Cohesion: 0.18
Nodes (8): get_window_state(), Return: "closed" | "tilted" | "open" Supports both binary_sensor and sensor…, The existing single-contact behaviour must not shift at all., While tilted, many contacts also read 'open' – tilt must win., A configured but absent tilt entity must not break detection., _shutter(), TestSeparateTiltEntity, TestSingleContactUnchanged

### Community 134 - "test_awning_excluded.py"
Cohesion: 0.10
Nodes (19): _awning(), cover_calls(), _fast_startup_restore(), fixture, Was eine Markise nicht mitmacht. Sie steht in derselben Liste wie die…, `close_group` an einer Markise heisst „einfahren" – ein Knopfdruck., Gegenprobe zum Filter durch den echten Scheduler. Beide Uhrzeiten liegen in der…, Der Deckel klemmt nach unten – an einer Markise die falsche Richtung. (+11 more)

### Community 135 - "brightness.py"
Cohesion: 0.07
Nodes (48): guard_status(), is_barred(), Read the last decision without touching it. Deliberately does not evaluate:…, True while this awning must not extend., Brightness sensor logic - per area (brightness mode)., Listen to cover state changes and persist positions., setup_cover_position_tracker(), ConfigEntry (+40 more)

### Community 136 - "TestAwningReport"
Cohesion: 0.13
Nodes (7): _awning_silent_notes(), Shutter settings left on an awning, where they mean nothing. Same class as…, Die haeufigste Frage an einer Markise ist „warum ist sie nicht draussen". Die…, 559,7 neben 30000 erklaert nichts, 559,7 W/m² neben 30000 alles., Faktor 3,6 daneben heisst: die Markise faehrt nie ein., Wie beim Hysterese-Speicher: der Bericht darf nichts verschieben., TestAwningReport

### Community 137 - "TestWebSocketToggle"
Cohesion: 0.40
Nodes (3): Der Schalter im Panel geht über einen eigenen Befehl, wie bei Bereichen., Ohne Administratorrechte wird der Befehl abgewiesen., TestWebSocketToggle

### Community 138 - "test_area_mode_none.py"
Cohesion: 0.21
Nodes (7): cover_calls(), _fast_startup_restore(), fixture, malleYay: Shutter Pilot nur fuer den Sonnenschutz. „Gibt es eine Moeglichkeit,…, Der Sensor „naechste Fahrt" darf nichts versprechen. Das ist die eine Stelle,…, Gegenprobe: dieselben Zeiten, nur mit Modus., TestNextActionWithoutASchedule

### Community 139 - "note_manual_position"
Cohesion: 0.25
Nodes (6): note_manual_position(), Book a hand-driven end position into the up/down bookkeeping. covers_driven_up…, Eine blockierte Richtung fror bisher die andere ein. `covers_driven_down` haelt…, Dazwischen ist weder "oben" noch "unten": der Oben-Merker bleibt wie er war,…, Neu zuweisen haenge den Scheduler an ein totes Set (2.10.0)., TestManualDriveIsBooked

### Community 140 - "TestHelperEntities"
Cohesion: 0.14
Nodes (7): parametrize, Helpers as a condition (DocSpider). A house mode, a cinema flag or a cleaning-…, No on_above/off_below configured, and none needed., The panel stores the option verbatim, HA reports it verbatim., Nothing to compare against – it must not block, but it warns., Mirrors the order the panel renders – list first, domain second., TestHelperEntities

### Community 141 - "TestSecondCloseCondition"
Cohesion: 0.22
Nodes (4): Zwei Bedingungen fürs abweichende Schliessen (Forum, Linos). „Der Tag war warm"…, Bestandsanlagen haben nur die erste – die muss unverändert wirken., Fail closed: ein toter Sensor darf nicht alles halb offen lassen., TestSecondCloseCondition

### Community 142 - "render"
Cohesion: 0.13
Nodes (12): base, form(), out, { p }, makePanel(), render(), ok(), { p, areas, shutters } (+4 more)

### Community 143 - "drive_delay.mjs"
Cohesion: 0.25
Nodes (4): areas, calls, p, waits

### Community 144 - "copy_from.mjs"
Cohesion: 0.29
Nodes (5): p, src, target, win, winSrc

### Community 145 - "sorting.mjs"
Cohesion: 0.29
Nodes (5): aw, d, names, p, rows

### Community 146 - "guard_slot.mjs"
Cohesion: 0.40
Nodes (4): h, p, render(), flat()

### Community 149 - ".make_guard_entry"
Cohesion: 0.24
Nodes (4): `_guard_rows()` beschriftete die Schwellen bisher immer als "nicht invertiert"…, Derselbe Fehler wie beim Wind (Faktor 3,6 daneben), nur an zwei weiteren…, TestGuardTableRespectsInversion, TestRainAndIceUnitPlausibility

### Community 150 - "resolve_shade_position"
Cohesion: 0.10
Nodes (29): The shading position for this shutter right now, plus how it was picked. Three…, resolve_shade_position(), parametrize, Eine Beschattung, die wegen eines Templates aussetzt, waere schlimmer., TestSecondShadingPosition, _area(), calls(), _fast() (+21 more)

### Community 151 - "insect_frost.mjs"
Cohesion: 0.29
Nodes (4): base, form(), out, { p }

### Community 152 - "const.py"
Cohesion: 0.11
Nodes (26): Constants for Shutter Pilot integration., _canonical_state(), _first_entity_id(), get_deferred_close_position(), get_tilt_entity_id(), get_ventilation_position(), has_separate_tilt_entity(), has_tilt_state() (+18 more)

### Community 153 - "tilt_buttons.mjs"
Cohesion: 0.29
Nodes (4): calls, p, without, withTilt

### Community 154 - "TestMyPosition"
Cohesion: 0.25
Nodes (5): cover_calls(), fixture, Somfy RTS über Overkiz: `button.<markise>_my_position` als dritte Stellung., My wäre dort nur ungenauer – die Zahl ist die bessere Anweisung. Ein Antrieb,…, TestMyPosition

### Community 155 - "slider_fallback.mjs"
Cohesion: 0.29
Nodes (3): out, { p }, warn()

### Community 156 - "TestExportReadsTheWayTheReportWasMeant"
Cohesion: 0.12
Nodes (9): deepcopy_options(), Eine Frage zu stellen darf die Antwort nicht verändern., Der stille Fall: eigene Bedingungen, Sonnenschutz im Bereich aus., Was MartyBrs Export offenliess, obwohl alles darin stand., Fünfstellige Lux-Schwellen an einem Sensor in W/m². Nebeneinander sehen 559,7…, Ein ✅ hinter „unknown" liest sich wie eine bestandene Prüfung., „Ergebnis: beschatten" bei ausgeschalteter Automatik ist ein Versprechen., TestExport (+1 more)

### Community 157 - "set_sun_protect_active"
Cohesion: 0.36
Nodes (5): Update runtime sun protection state for dashboard and skip logic., set_sun_protect_active(), Ein beschattetes Fenster sperrte den ganzen Bereich., cover.b steht auf seiner Beschattungsposition, ist aber frei., TestOpenBlockerIsPerCover

### Community 158 - "test_shade_button_and_export.py"
Cohesion: 0.31
Nodes (6): Sonnenschutz-Knopf im Dashboard (Alfe-66, GitHub #10) und Export (#33). Der…, _row(), _setup(), _targets(), TestExport, TestShadeTargets

### Community 160 - "async_setup_entry"
Cohesion: 0.20
Nodes (9): ButtonEntity, async_setup_entry(), AddEntitiesCallback, ConfigEntry, HomeAssistant, Button to acknowledge the emergency open., Set up the Shutter Pilot buttons for a config entry., Acknowledges only, for a dashboard where a toggle is one tap too many. The… (+1 more)

### Community 161 - "privacy2.mjs"
Cohesion: 0.29
Nodes (4): base, form(), out, { p }

### Community 162 - "test_geometry_and_season.py"
Cohesion: 0.17
Nodes (11): get_azimuth_bounds(), Merge area and shutter shading geometry into one config dict. A room can have…, Return (min, max) azimuth for the windows of this area, in degrees., resolve_sun_geometry(), Tests for per-shutter shading geometry, season window and partial close. Forum…, Der Haken „Sonnenhöhe prüfen" sitzt seit 2.10.1 auch am Rollladen. Gespeichert…, Wolfs Fall: Haken am Rollladen aus, „Eigene Ausrichtung" auch., The case Linos described: one room, south and west windows. (+3 more)

### Community 163 - "notify.mjs"
Cohesion: 0.29
Nodes (5): out, { p }, s, saved, ws

### Community 164 - "test_lock_protection_tilt.py"
Cohesion: 0.13
Nodes (14): get_position_for_window_state(), Target position for one window state, or None while the window is shut. A two-…, Der Aussperrschutz und das gekippte Fenster. bjoerg im Forum, nachdem er seinen…, Wolfs Fall aus 2.10.2 darf sich nicht aendern. Ein zweiwertiger Kontakt meldet…, bjoergs Aufbau: ein Griff mit open / tilted / closed., Wolfs Aufbau aus 2.10.2: zweiwertiger Kontakt, kein Kipp-Zustand., bjoergs Fall: 30 % muessen 30 % bleiben., Die Gegenrichtung – dafuer ist der Aussperrschutz da. (+6 more)

### Community 165 - "TestKinds"
Cohesion: 0.29
Nodes (3): Bestandsdaten tragen keinen `device_kind` – keine Migration., „Zu" an einem Dachfenster heisst schliessen – ein Knopfdruck., TestKinds

### Community 167 - "test_forum_2_15.py"
Cohesion: 0.22
Nodes (9): no_up_condition_blocks(), True while a configured condition forbids the automated opening. "Whatever my…, cover_calls(), _fast_startup_restore(), fixture, Die Meldungen aus dem Forum vom August, gegen den echten Code gehalten. Vier…, Linos: eine Bedingung, die das morgendliche Oeffnen blockiert., Die eine Richtung, in der ein Fehler nicht wehtun darf. Andersherum bliebe… (+1 more)

### Community 169 - "TestPerShutterOverride"
Cohesion: 0.29
Nodes (3): Gefragt war „single shutter" – ein Kinderzimmer, nicht der ganze Bereich., Sonst erzwaenge ein Zeitfenster eine voellig unabhaengige Einstellung., TestPerShutterOverride

### Community 170 - "_Connection"
Cohesion: 0.29
Nodes (3): _Connection, Nimmt entgegen, was der Befehl zurueckmeldet. `user` braucht es, weil beide…, _User

### Community 171 - "shade_button.mjs"
Cohesion: 0.33
Nodes (3): calls, p, targets

### Community 172 - "test_sun_conditions.py"
Cohesion: 0.29
Nodes (5): data(), fixture, Tests for the extra shading conditions. Forum feedback (Nicknol): shading…, Extra conditions gate shading; they never widen the sun window., TestGeometryStillApplies

### Community 173 - "_specificity"
Cohesion: 0.50
Nodes (4): (ids, classes/attributes/pseudo-classes, elements) nach CSS-Regeln. `:not(...)`…, bjoerg (Forum): am Lux-Feld war der Schieber winzig, das Zahlenfeld riesig.…, _specificity(), test_the_slider_row_keeps_its_own_input_styling()

### Community 176 - "_condition_slot_met"
Cohesion: 0.40
Nodes (4): _condition_slot_met(), Evaluate one extra shading condition. Unreadable never blocks shading., MartyBr trug beim Azimut 40 / 130 ein und meinte den Bereich 40°–130°., TestHysteresisTheWrongWayRound

### Community 178 - "emergency.mjs"
Cohesion: 0.33
Nodes (4): live, out, { p }, settings()

### Community 182 - "TestHysteresis"
Cohesion: 0.33
Nodes (3): A passing cloud must not make the shutters bounce., A nonsensical configuration must not create a trap., TestHysteresis

### Community 184 - "only_awnings"
Cohesion: 0.40
Nodes (3): only_awnings(), Return just the awnings, in configuration order., Der eigentliche Fund: `not is_awning` haette das Fenster mitgenommen.

### Community 187 - "cover_calls"
Cohesion: 0.67
Nodes (3): cover_calls(), _fast_startup_restore(), fixture

## Ambiguous Edges - Review These
- `Bereich / Area` → `Panel: Rollläden (Shutters) Tab`  [AMBIGUOUS]
  docs/screenshots/shutters.png · relation: conceptually_related_to

## Knowledge Gaps
- **243 isolated node(s):** `LIT_HOSTS`, `LitElement`, `MODE_ICONS`, `WIN_OPEN_OPTS`, `WIN_TILT_OPTS` (+238 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1476 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Bereich / Area` and `Panel: Rollläden (Shutters) Tab`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Bereiche Tab Screenshot` connect `Bereichs-Karte (Area Card)` to `shutter-pilot-panel.js`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Why does `sun_condition_keys()` connect `sun_condition_keys` to `evaluate_guard`, `setup_brightness_listener`, `test_raffstore_storm_and_lock.py`, `test_ventilation.py`, `awning_guard.py`, `TestSecondCloseCondition`, `TestAlternativeClosePosition`, `test_awning_dusk.py`, `.make_guard_entry`, `resolve_shade_position`, `const.py`, `test_awning_shading.py`, `test_sun_protect_areas.py`, `test_resume_automation.py`, `test_forum_2_21_3.py`, `resolve_shading_config`, `test_geometry_and_season.py`, `test_forum_2_15.py`, `TestTheExportExplainsAQuietWindow`, `test_sun_conditions.py`, `test_minute_tick_order_independence.py`, `test_forum_2_17.py`, `test_export_notes.py`, `_condition_note`, `TestDriveVerdictInExport`, `TestShadingOptOut`, `async_build_export`, `test_frost_lock.py`, `._setup`, `resolve_open_role`, `helpers.py`, `fixture`, `sun_condition_invert_key`, `frost_condition_met`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Why does `ShutterPilotPanel` connect `ShutterPilotPanel` to `shutter-pilot-panel.js`, `._renderCondDetail`, `._entityField`, `._coverAction`, `.t`, `._renderSettings`, `._renderShutterForm`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **What connects `LIT_HOSTS`, `LitElement`, `MODE_ICONS` to the rest of the system?**
  _243 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `evaluate_guard` be split into smaller, more focused modules?**
  _Cohesion score 0.060144346431435444 - nodes in this community are weakly interconnected._
- **Should `emergency.py` be split into smaller, more focused modules?**
  _Cohesion score 0.09437386569872959 - nodes in this community are weakly interconnected._