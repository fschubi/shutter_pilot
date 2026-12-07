# Graph Report - shutter_pilot  (2026-12-07)

## Corpus Check
- 174 files · ~341,048 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 4579 nodes · 11187 edges · 191 communities (166 shown, 22 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 86 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a638abe3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- test_brightness_lux_hold.py
- evaluate_guard
- emergency.py
- __init__.py
- test_wishes_2_46.py
- _area_window
- Any
- _ForecastSensorBase
- test_raffstore_storm_and_lock.py
- cover_verify.py
- test_forum_2_18.py
- manifest.json
- test_ventilation.py
- test_awning_excluded.py
- _setup
- get_weather_data
- note_manual_position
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
- _three_state
- test_forum_2_21_3.py
- test_close_stage2.py
- _status
- shutter-pilot-panel.js
- resolve_shading_config
- sun_extra_conditions_met
- ._note
- test_forum_findings.py
- TestSecondWindowContact
- test_insect_guard.py
- .test_neighbour_in_the_same_area_is_not
- test_init.py
- test_tilt_hand_detect.py
- sun_protect_conditions_met
- is_weekend_schedule
- test_area_mode_none.py
- test_min_drive_gap.py
- ._coverAction
- _setup
- test_reorder_shutters.py
- ._renderAreaForm
- Bereichs-Karte (Area Card)
- test_keep_position_and_tilt.py
- _setup
- i18n_parity.mjs
- set_cover_position
- test_sensor_names.py
- CLAUDE.md Project Doc
- Shutter List Table (Name, Cover-Entity, Bereich Hoch/Runter, Fenster)
- test_minute_tick_order_independence.py
- _setup_drive
- CLAUDE.md – Fortschritts-Log (Archiv)
- _setup
- test_panel.py
- _silent_setting_notes
- _shutter
- window_trigger.py
- README.md
- _set
- test_drive_after_close_phase.py
- _condition_note
- test_services.py
- async_build_export
- _setup
- test_forum_2_15.py
- _setup
- Any
- test_frost_lock.py
- _run
- set_cover_sun_protected
- test_door_lock_raffstore.py
- ._setup
- switch.py
- Shutter Pilot Sidebar Panel
- Sonnenschutz / Beschattung
- ._renderShutterForm
- test_lock_replay_restore.py
- _ws_set_shutter_automation
- test_elevation_log_disabled.py
- get_tracked_position
- resolve_open_role
- helpers.py
- CHANGELOG.md
- remember_drive_after_close
- schedule_times.py
- notifications.py
- test_brightness_pending_evening.py
- Antworten auf die offenen GitHub-Issues (Entwurf, Stand 2026-10-27)
- get_position_store
- test_open_stage2.py
- conftest.py
- Gesamtplan Raffstores
- ShutterPositionStore
- _shutter
- TestHysteresis
- Sondertage-Sensor (Workday-Sensor)
- sun_condition_invert_key
- test_emergency.py
- test_reference_run.py
- elevation_in_sun_protect_range
- test_manual_move_clears_window_cycle.py
- TestSwitchEntity
- test_my_position_blind_drive.py
- services.yaml Service Definitions
- const.py
- Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig)
- Bug Report Issue Template
- test_window_trigger_shaded_manual_reopen.py
- HomeAssistant
- Shutter Pilot Integration (Brand/Concept)
- sun_condition_keys
- clamp_to_bounds
- test_manual_move_clears_pending_drive.py
- frost_condition_met
- insect_guard.py
- Tests GitHub Workflow
- _shutter
- TestWithoutFeedback
- advent_role
- .test_scheduler_skips_disabled_shutter
- test_window_parked_and_late_report.py
- _shutter
- export.py
- async_setup_entry
- .make_guard_entry
- TestWebSocketToggle
- usability_2_49.mjs
- _local_timezone
- TestHelperEntities
- close_condition_met
- fixture.mjs
- drive_delay.mjs
- copy_from.mjs
- sorting.mjs
- guard_slot.mjs
- test_slat_buttons_on_the_dashboard_row
- reorder.mjs
- test_window_trigger_stale_restore.py
- resolve_shade_position
- insect_frost.mjs
- awning_guard.py
- tilt_buttons.mjs
- test_insect_guard_and_frost_opening_form
- get_elevation_bounds
- _canonical_state
- test_sun_button_drives_the_current_shade_target
- _ws_shade_targets
- emergency.mjs
- async_setup_entry
- privacy2.mjs
- resolve_sun_geometry
- notify.mjs
- get_window_state
- TestNextActionWithoutASchedule
- ._renderCondDetail
- no_up_condition_blocks
- TestTheExportExplainsAQuietWindow
- TestPerShutterOverride
- _ws_delete_shutter
- shade_button.mjs
- test_sun_conditions.py
- _specificity
- test_the_copy_button_carries_the_right_keys
- TestHeinziesSetup
- test_advent.py
- test_drive_delay_applies_to_the_dashboard_buttons
- render
- advent_season
- test_close_stage2_form
- test_services_forget_window_cycle.py
- test_switch_restore.py
- async_setup_emergency_services
- test_emergency_open_panel
- test_new_area_fields_of_2_46
- test_edit_form_starts_with_the_automation_switch
- test_the_guard_form_warns_about_missing_and_reversed_thresholds
- test_empty_sliders_show_what_the_backend_drives
- test_notifications_panel
- TestParseTime

## God Nodes (most connected - your core abstractions)
1. `ShutterPilotPanel` - 160 edges
2. `async_build_export()` - 129 edges
3. `sun_condition_keys()` - 103 edges
4. `CLAUDE.md – Fortschritts-Log (Archiv)` - 91 edges
5. `set_cover_position()` - 77 edges
6. `get_position_store()` - 59 edges
7. `is_cover_sun_protected()` - 58 edges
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

## Communities (191 total, 22 thin omitted)

### Community 0 - "test_brightness_lux_hold.py"
Cohesion: 0.21
Nodes (15): _area(), clock(), drive(), _lux(), _positions(), fixture, Mindestdauer an der Lux-Schwelle im Helligkeitsmodus. bjoerg (community-…, Monotone Uhr von Hand: die Frist rechnet in Sekunden seit der ersten… (+7 more)

### Community 1 - "evaluate_guard"
Cohesion: 0.05
Nodes (51): async_enforce_guard(), evaluate_guard(), _lockout_seconds(), Merge the global protection settings with this awning's overrides. Most…, Decide whether this awning may be out, and say why not. `fail_open` is for the…, Evaluate every awning and pull in the ones that must not be out., resolve_guard_config(), awning_lockout_key() (+43 more)

### Community 2 - "emergency.py"
Cohesion: 0.11
Nodes (51): _announce(), _arrived(), async_load_emergency(), async_maybe_auto_reset(), async_reset_emergency(), async_setup_emergency(), async_trigger_emergency(), _check_and_retry() (+43 more)

### Community 3 - "__init__.py"
Cohesion: 0.05
Nodes (74): ConfigEntry, Advent mode: in the evening only part way, later fully closed. Asked for by…, The late full close for the shutters that took part in the evening., setup_advent(), Watch the guard sensors and hold the minute tick as a safety net., setup_awning_guard(), ConfigEntry, Second closing stage: the evening drive first, later a night position. Asked… (+66 more)

### Community 4 - "test_wishes_2_46.py"
Cohesion: 0.15
Nodes (15): _at(), _berlin(), _blocked_morning(), drives(), _later(), datetime, fixture, Drei Wünsche von GitHub: Sonnenhöhe (#27), Nachholen (#14), toter Sensor (#22). (+7 more)

### Community 5 - "_area_window"
Cohesion: 0.08
Nodes (36): _area_window(), datetime, HomeAssistant, True unless a sun-relative bound still blocks this direction. The clock windows…, True if `now` lies inside the allowed window. direction: 'up' or 'down'., _sun_bound_ok(), _area(), _at() (+28 more)

### Community 6 - "Any"
Cohesion: 0.10
Nodes (14): Any, Global switch to enable/disable all Shutter Pilot automation., Switch to enable/disable automation for an area., Switch to enable/disable the sun protection of one area. Separate from the…, Mirror state and entity id into runtime data. Deliberately *not* written back…, Switch to enable/disable automation for a single shutter. For a shutter that…, Mirror the state into runtime data, keyed by cover entity id., Return the restored switch state, defaulting to on. (+6 more)

### Community 7 - "_ForecastSensorBase"
Cohesion: 0.07
Nodes (23): async_setup_entry(), _ForecastSensorBase, AddEntitiesCallback, Any, callback, ConfigEntry, datetime, HomeAssistant (+15 more)

### Community 8 - "test_raffstore_storm_and_lock.py"
Cohesion: 0.14
Nodes (17): _blind(), calls(), _morning_tick(), _positions(), fixture, Wind protection for venetian blinds and a lock entity (simon42 #193, #196,…, Die Markisen-Windeinstellung gehoert den Markisen., Fail open wie der Rollladenschalter. (+9 more)

### Community 9 - "cover_verify.py"
Cohesion: 0.08
Nodes (34): cancel_verification(), _current_position(), is_enabled(), _opt_int(), Any, ConfigEntry, HomeAssistant, Check that a cover actually reached the requested position. Radio-driven… (+26 more)

### Community 10 - "test_forum_2_18.py"
Cohesion: 0.07
Nodes (24): _awning(), cover_calls(), fixture, Forum-Runde vom 29.08.2026 – pcsv17, Smons/Linos, Wolf und bjoerg. Vier…, „Wurde das Rollo manuell auf z. B. 45 % gefahren, passiert nichts., Der eigentliche Zweck der Prüfung bleibt: mittags nicht zufahren., 100 % offen, Mindesthöhe 95: nach unten fahren wäre falsch., Der bisherige Weg – aus dem geschlossenen Zustand – bleibt gleich. (+16 more)

### Community 11 - "manifest.json"
Cohesion: 0.10
Nodes (20): after_dependencies, codeowners, config_flow, dependencies, documentation, domain, integration_type, iot_class (+12 more)

### Community 12 - "test_ventilation.py"
Cohesion: 0.11
Nodes (27): True when every configured ventilation condition holds. All conditions are…, vent_conditions_met(), _area(), _blocked_setup(), _conditions(), cover_calls(), _evaluate(), _fast_startup_restore() (+19 more)

### Community 13 - "test_awning_excluded.py"
Cohesion: 0.10
Nodes (19): _awning(), cover_calls(), _fast_startup_restore(), fixture, Was eine Markise nicht mitmacht. Sie steht in derselben Liste wie die…, `close_group` an einer Markise heisst „einfahren" – ein Knopfdruck., Gegenprobe zum Filter durch den echten Scheduler. Beide Uhrzeiten liegen in der…, Der Deckel klemmt nach unten – an einer Markise die falsche Richtung. (+11 more)

### Community 14 - "_setup"
Cohesion: 0.10
Nodes (19): Die Tagesmerker des Schedulers loeschen. Beim Aufbau gilt jede heute schon…, charly166 und Linos: nicht beschatten, was noch gar nicht offen ist., Das bisherige Verhalten – und genau das, was gemeldet wurde., bjoerg: die Beschattung wurde bei sinkender Sonne nie aufgeloest., Das alte Verhalten: Merker faellt, gefahren wird nicht., MartyBr: die Beschattung je Bereich abschalten, ohne die Automatik., Der Punkt der ganzen Uebung: die Rollladen kommen wieder hoch. Stehenlassen…, Die zwei Schalter sind getrennt – das war der ganze Wunsch. (+11 more)

### Community 15 - "get_weather_data"
Cohesion: 0.10
Nodes (26): async_fetch_forecast(), _configured_entity(), get_weather_data(), _peak_today(), Any, ConfigEntry, HomeAssistant, Fetch today's weather forecast for use as a shading condition. Since Home… (+18 more)

### Community 16 - "note_manual_position"
Cohesion: 0.06
Nodes (49): manual_position_is_a_close(), note_manual_position(), True if a hand-driven position is simply "closed", not an override. The manual…, Book a hand-driven end position into the up/down bookkeeping. covers_driven_up…, _area(), clock(), drive(), _drives() (+41 more)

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
Cohesion: 0.10
Nodes (22): True if the clock allows shading right now. Elevation, azimuth, conditions and…, shading_time_window_ok(), _at(), cover_calls(), _fast_startup_restore(), datetime, fixture, Beschattung nur innerhalb bestimmter Uhrzeiten. Aus GitHub-Diskussion #5… (+14 more)

### Community 24 - "get_sun_mode_triggers"
Cohesion: 0.13
Nodes (22): get_sun_mode_triggers(), Return (up, down) datetimes for a sun-mode area, jitter and bounds included.…, _area(), _hm(), parametrize, Tests for the earliest/latest clock bounds in sun mode. MartyBr's case from the…, Midsummer: the sun is up at 05:10, the shutters wait until 07:30., Midwinter: sunrise at 08:40 would be too late, so 09:00 caps it. (+14 more)

### Community 25 - "test_awning_shading.py"
Cohesion: 0.15
Nodes (21): awning_shade_position(), Extension for the current sun height. A high sun is shaded by a short…, _area(), _awning(), cover_calls(), _fast_startup_restore(), _positions(), fixture (+13 more)

### Community 26 - "test_sun_protect_areas.py"
Cohesion: 0.13
Nodes (25): _area(), cover_calls(), _fast_startup_restore(), _positions(), fixture, Beschattung bei getrennten Hoch- und Runter-Bereichen (GitHub #4). Gemeldet als…, Den gemeinsamen Minutentakt so auslösen, wie Home Assistant es tut., Der gemeldete Fall: Hoch- und Runter-Bereich widersprechen sich. Der Hoch-… (+17 more)

### Community 27 - "ShutterPilotAwningGuardSensor"
Cohesion: 0.11
Nodes (13): BinarySensorEntity, async_setup_entry(), AddEntitiesCallback, Any, callback, ConfigEntry, datetime, HomeAssistant (+5 more)

### Community 28 - "test_resume_automation.py"
Cohesion: 0.08
Nodes (29): cover_calls(), _drive_from_outside(), _fast_startup(), _in(), fixture, Die Automatik nach einem Eingriff von aussen wieder uebernehmen lassen. pcsv17…, Was pcsv17s eigener Schalter tut: den Cover von aussen verstellen., Genau sein Ablauf, gegen die echte Beschattung gefahren. (+21 more)

### Community 29 - "_three_state"
Cohesion: 0.21
Nodes (7): bjoergs Aufbau: ein Griff mit open / tilted / closed., bjoergs Fall: 30 % muessen 30 % bleiben., Die Gegenrichtung – dafuer ist der Aussperrschutz da., Wer die Kipp-Position hoeher legt, merkt von der Aenderung nichts., TestTiltedWindow, TestWithoutLockProtection, _three_state()

### Community 30 - "test_forum_2_21_3.py"
Cohesion: 0.14
Nodes (23): cover_calls(), _gated_sleep(), _moving(), _positions(), fixture, c.radis Fall: der Rollladen parkt auf 74 %, einer Zahl, die nirgends steht.…, Der Rollladen ist unterwegs – die gemeldete Position ist eine Momentaufnahme., Fenster wird angefasst, waehrend der Abendlauf noch faehrt. (+15 more)

### Community 31 - "test_close_stage2.py"
Cohesion: 0.08
Nodes (48): _at_closed_position(), _condition_met(), has_trigger(), _lux_dark(), _night_minutes(), _number(), Any, datetime (+40 more)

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
Cohesion: 0.12
Nodes (12): bjoerg: „nur die Abfrage des Fenstergriffs scheint zu haengen." Sein Kontakt…, Ohne Kipp-Zustand ist alles in Ordnung – dafuer gibt es 2.8.2., Ein `sensor` darf melden, was er will – kein Hinweis., „auf" faltet auf on – erreichbar, also kein Hinweis., c.radis Fall: „wenn das Fenster auf gekippt steht, wird der Rolladen gar nicht…, Steht das Fenster gerade gekippt, ist das die halbe Antwort., Mit dem Haken faehrt er – dann gibt es nichts zu erklaeren., Ohne Kontakt tritt „Fenster offen" nie ein – der Haken tut nichts. (+4 more)

### Community 37 - "test_forum_findings.py"
Cohesion: 0.06
Nodes (27): _condition_slot_met(), Evaluate one extra shading condition. Unreadable never blocks shading., deepcopy_options(), drives(), fixture, Die fünf Funde aus der Forum-Runde vom 08.08.2026 – und der Export. Zwei…, Aufgezeichnete Fahrbefehle – ohne echte Cover-Integration., Ein Bereich mit Sonnenschutz, Haltezeit 30 min und einer Lux-Bedingung. (+19 more)

### Community 38 - "TestSecondWindowContact"
Cohesion: 0.27
Nodes (4): Ein Fluegel gekippt, der andere ganz auf – das Fenster ist auf., Eine Entitaet, die es nicht gibt, gilt als geschlossen – nicht als offen., Thsu: Doppelfluegelfenster, ein Kontakt je Fluegel., TestSecondWindowContact

### Community 39 - "test_insect_guard.py"
Cohesion: 0.15
Nodes (28): calls(), _fast(), _positions(), fixture, parametrize, Insektenschutz (Claus, simon42 #267). Wespen nisten in Raffstore-Kaesten, die…, Hintergrund-Aufgaben werden von async_block_till_done nicht abgewartet., Claus: ein "nicht hochfahren"-Helfer muss "aus" sein, damit sie faehrt. Ein… (+20 more)

### Community 40 - ".test_neighbour_in_the_same_area_is_not"
Cohesion: 0.48
Nodes (3): Ein beschattetes Fenster sperrte den ganzen Bereich., cover.b steht auf seiner Beschattungsposition, ist aber frei., TestOpenBlockerIsPerCover

### Community 41 - "test_init.py"
Cohesion: 0.10
Nodes (19): async_get_config_entry_diagnostics(), Any, ConfigEntry, HomeAssistant, Return diagnostics for a config entry., End-to-end setup tests: the integration must load with all platforms., Master switch plus one auto switch per area., The next-action sensor exists and reports a direction. (+11 more)

### Community 42 - "test_tilt_hand_detect.py"
Cohesion: 0.23
Nodes (22): _blind(), fixture, Handverstellung nur der Lamellen (Raffstore, Stufe 4, simon42 #172 Claus). Der…, Die Hoehe steht seit Ewigkeit still - nur der Winkel aendert sich., Bestandsschutz: ohne Haken bleibt der Tracker fuer Winkel blind., Nach einer Hoehenfahrt melden manche Aktoren kurz falsche Winkel., Die Hoehe hat niemand angefasst - ihr Ziel bleibt gueltig., Claus #225: MDT JAL-0810M "Lamellen nach Fahrtende 0 %". Nach jeder… (+14 more)

### Community 43 - "sun_protect_conditions_met"
Cohesion: 0.17
Nodes (10): True when both elevation and compass direction call for shading., sun_protect_conditions_met(), _area(), parametrize, Tests for elevation + azimuth based sun protection., The bug azimuth support fixes: 0–15° elevation is hit twice a day., Legacy behaviour: without the azimuth check nothing is blocked., A north-facing room spans 315°–45°, crossing the 0° boundary. (+2 more)

### Community 44 - "is_weekend_schedule"
Cohesion: 0.13
Nodes (15): get_random_offset(), get_time_mode_triggers(), is_weekend_schedule(), date, Return (up, down) times for a time-mode area, jitter included., True if the weekend schedule applies. When a workday sensor is configured it…, Return the presence-simulation jitter in minutes for one day. Deterministic per…, _area() (+7 more)

### Community 46 - "test_area_mode_none.py"
Cohesion: 0.11
Nodes (19): True if the end of the shading day should drive the cover open. Without a…, shade_release_opens(), cover_calls(), _fast_startup_restore(), fixture, malleYay: Shutter Pilot nur fuer den Sonnenschutz. „Gibt es eine Moeglichkeit,…, Ohne Zeitplan gibt es keinen Abendplan, der die Beschattung abloest., Vergangene Uhrzeiten gelten beim Aufbau als erledigt – sonst holte ein Reload… (+11 more)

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
Cohesion: 0.15
Nodes (12): Set cover position (and optionally slat angle) and persist the result. Returns…, set_cover_position(), calls(), entry(), fixture, Antriebe, die keine Position kennen. Viele Markisenmotoren – und etliche…, Vier Markisen mal zehn Sekunden waeren eine halbe Minute im Sturm., Alle drei Dienste mitschreiben, damit sichtbar wird, welcher lief. (+4 more)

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

### Community 61 - "_setup_drive"
Cohesion: 0.16
Nodes (13): _positions(), Gegenprobe: derselbe Aufbau, nur der Haken fehlt., Abwaehlen mitten am Nachmittag ist genau der Moment, in dem jemand diesen…, Binaer geschaltet heisst sofort, nicht bei der naechsten Freigabe., Der Aussperrschutz galt an jedem Fahrweg – nur hier nicht., Die Verdrahtung, nicht nur die Funktion. Der Merker ist nur dann etwas wert,…, Genau c.radis Fall: von Hand hochgezogen, abends faehrt wieder was., _setup_drive() (+5 more)

### Community 62 - "CLAUDE.md – Fortschritts-Log (Archiv)"
Cohesion: 0.02
Nodes (91): 2026-08-02 – 2.4.1: Hauptschalter und Menü-Knopf, 2026-08-02 – 2.4.2: Rechteprüfung (Review von frenck), 2026-08-02 – 2.5.0: Automatik pro Rollladen (Feedback von Linos), 2026-08-06 – 2.6.0, Teil 1: Zeitzone im Sonnenmodus (Meldung von Xerenas), 2026-08-06 – 2.6.0, Teil 2: drei Features aus dem Forum, 2026-08-07 – 2.7.0, Teil 1: zwei GitHub-Issues, 2026-08-07 – 2.7.0, Teil 2: die Restliste abgearbeitet, 2026-08-07 – 2.7.1: die drei Restpunkte (+83 more)

### Community 63 - "_setup"
Cohesion: 0.26
Nodes (8): MockConfigEntry, Beim Bearbeiten ist der eigene Eintrag natuerlich derselbe Rollladen., Zwei leere Felder sind kein Doppeleintrag, sondern ein halbes Formular., _save(), _setup(), _shutter(), TestExportNamesExistingDuplicates, TestSaveShutterRejectsDuplicates

### Community 64 - "test_panel.py"
Cohesion: 0.12
Nodes (13): Das Panel rendern, ohne Home Assistant zu starten. Warum das hier steht und…, Eine 0 bei den Sonnengrenzen ist eine Grenze, nur leer ist keine (Linos). Ohne…, Windschutz fuer Raffstores und Sperr-Entitaet (2.25.0)., `window_react` und `drive_after_close_up` (Raffstore, Florian/Claus). Das…, Hoehe/Lamellen "unveraendert" und der Winkel nach der Hoehe (2.26.0)., Der Spiegel im Panel darf nicht von helpers.py wegdriften., bjoerg (Forum): eine leere Stelle statt eines Icons vor „Hochfahren…, test_door_lock_hooks_are_in_the_form_and_the_unused_key_lists() (+5 more)

### Community 65 - "_silent_setting_notes"
Cohesion: 0.21
Nodes (6): Settings that are stored, look like they work, and do nothing. Both come from…, _silent_setting_notes(), Eingeschaltet ist die Vorgabe – als Warnung waere das Rauschen., Beides aus Wolfs Export: gespeichert, sichtbar, wirkungslos., Ohne „Eigene Ausrichtung" liest die Beschattung den Haken nie., TestSilentSettings

### Community 66 - "_shutter"
Cohesion: 0.18
Nodes (9): Rollladen-Datensatz. `cover.spare` hat bewusst keinen Schalter und keinen…, Reihenfolge: Laufzeitwert (Schalter) → Schalter-Entität → gespeicherter Wert.…, Bestandsanlagen kennen den Schlüssel nicht – die müssen weiterlaufen., Der Schalter ist die lebende Wahrheit, der gespeicherte Wert der Start., Der eigene Schalter des Rollladens hat den Laufzeitwert schon gesetzt., Fail open: Ein toter Schalter darf keinen Rollladen stilllegen., Umgelegter Schalter wirkt sofort, ohne Reload des Config-Entry., _shutter() (+1 more)

### Community 67 - "window_trigger.py"
Cohesion: 0.08
Nodes (31): is_shutter_automation_enabled(), positions_differ_significantly(), privacy_hold_tilt(), True if two positions differ by more than tolerance percent., True if automated driving is allowed for this single shutter. Third level below…, The slat angle an automatic close may send while privacy holds. The height…, get_tilt_entity_id(), Entity id of the optional separate tilt contact, or empty string. (+23 more)

### Community 68 - "README.md"
Cohesion: 0.22
Nodes (12): Markise (device_kind awning), Bei Dämmerung einfahren (awning_dusk), Wind-/Regen-/Frostschutz (awning_guard), Frostschutz, My-Position (Somfy RTS dritte Stellung), Dienst retract_awnings, Dachfenster (device_kind roof_window), Lamellensteuerung (Raffstore/Jalousie) (+4 more)

### Community 69 - "_set"
Cohesion: 0.06
Nodes (56): _area(), calls(), _prepare(), _raff(), Schliesst der Zeitplan waehrend des Sichtschutzes, bleiben die Lamellen. Claus…, Ausdruecklich verlangt, also ohne Zurueckhalten., _scheduled_close(), TestBrightness (+48 more)

### Community 70 - "test_drive_after_close_phase.py"
Cohesion: 0.23
Nodes (11): cover_calls(), _driven(), entry(), datetime, fixture, heinzies dritte Meldung: der nachgeholte Rollladen blieb morgens unten. Sein…, Genau heinzies Ablauf, vier Schritte., Der Merker darf nicht bei jedem Durchlauf neu geschrieben werden. (+3 more)

### Community 71 - "_condition_note"
Cohesion: 0.13
Nodes (14): _condition_note(), Warn about the two ways a condition passes without meaning anything., _area(), data(), fixture, Forum 2.19.0 – der Aufhebepunkt, der aus einem leeren Feld entstand. bjoerg im…, Frost fragt "kaelter als" – dort ist 0 als Aufhebepunkt normal., Ein leeres Feld faellt auf den Einschaltpunkt zurueck. (+6 more)

### Community 72 - "test_services.py"
Cohesion: 0.19
Nodes (12): cover_calls(), _positions(), fixture, Tests for the group services. Regression guard: open_group/close_group used to…, Each shutter gets its own shading angle, not the first one's., Ventilation reuses the position configured for a tilted window., Users can hook their own automations onto the movement event., test_close_group_uses_per_shutter_positions() (+4 more)

### Community 73 - "async_build_export"
Cohesion: 0.04
Nodes (35): async_build_export(), _awning_silent_notes(), ConfigEntry, Build the export as markdown plus the raw options behind it., Shutter settings left on an awning, where they mean nothing. Same class as…, entry(), _entry_with_area(), Hinweise im Export, die ohne laufende Automatik pruefbar sind. Bewusst nicht in… (+27 more)

### Community 74 - "_setup"
Cohesion: 0.53
Nodes (3): _morning(), _setup(), TestMorningDrive

### Community 75 - "test_forum_2_15.py"
Cohesion: 0.10
Nodes (18): automated_up_blocked(), datetime, True if this area must not open automatically today because it is a weekend.…, Reason the automated opening of this whole area is off today, or None. One call…, True if today lies inside the configured shading season. Months are inclusive…, season_allows_shading(), weekend_blocks_up(), cover_calls() (+10 more)

### Community 76 - "_setup"
Cohesion: 0.16
Nodes (12): _evening(), Late time 00:30 counts after an evening at 17:00., Unload and set up again at the given time: memory gone, disk stays., MartyBr (simon42 #291): nach einem Neustart blieb der Rollladen auf 50 %., Abends gefahren, dann bis zum naechsten Nachmittag aus., _restart(), _setup(), TestDecisionsInBetween (+4 more)

### Community 77 - "Any"
Cohesion: 0.09
Nodes (37): _ages(), _condition_rows(), _deferred_close_note(), _dusk_row(), _fmt(), _fmt_labelled(), _guard_rows(), _has_window_contact() (+29 more)

### Community 78 - "test_frost_lock.py"
Cohesion: 0.18
Nodes (38): frost_target(), Where a shutter goes when the frost lock engages; None = stay as it is., _cover(), cover_calls(), _held(), _no_schedule(), _positions(), fixture (+30 more)

### Community 79 - "_run"
Cohesion: 0.12
Nodes (16): CompletedProcess, Sortiert angezeigt, aber der Index zeigt auf die volle Liste – sonst loescht…, Reihenfolge verschieben (GitHub #17)., Der Modus blendet nur aus: jeder Abschnitt ist eingestuft, ein leeres Formular…, Zweite Sichtschutz-Stufe (Claus #276)., Adventszeit: Bereichsabschnitt, Rollladenfelder, Datumsfeld, Dashboardzeile., Usability-Paket (Tristan, Forum #197): Bereich im Namen, vergebene Entitaeten…, _run() (+8 more)

### Community 80 - "set_cover_sun_protected"
Cohesion: 0.16
Nodes (13): Track shading per cover, so windows facing different ways act apart., set_cover_sun_protected(), cover_calls(), fixture, Die zweite Forum-Runde vom 08.08.2026 – heinzies Fensterkontakt. Zwei getrennte…, Der Rollladen steht auf Beschattung, das Fenster geht auf., Der Grund für die Prüfung bleibt bestehen: tagsüber nicht anfassen., Aussperrschutz an, Kipp-Position darunter – wer gewinnt? Der Fenstertrigger ist… (+5 more)

### Community 81 - "test_door_lock_raffstore.py"
Cohesion: 0.17
Nodes (15): calls(), _morning_tick(), _positions(), fixture, _raffstore(), Tuer als reiner Aussperrschutz (Raffstore, simon42 #191 Florian, #196 Claus).…, Der Scheduler um 07:00 des naechsten Tages (vermeidet das Vormarkieren beim…, Bestandsschutz: ohne den neuen Haken faehrt die Hochfahrt wie bisher. (+7 more)

### Community 82 - "._setup"
Cohesion: 0.30
Nodes (5): hollizone: „nachdem ich ein Rollo zu Dachfenster importiert hatte gab es leider…, Derselbe Fall wie `TestGuardBeatsShading` in test_awning_shading.py, nur an der…, Erst auf (trocken), dann Regen – der Schutz faehrt genau einmal zu. Die…, TestGuardBeatsShadingForAWindow, TestOpeningAndClosingByConditions

### Community 83 - "switch.py"
Cohesion: 0.10
Nodes (14): emergency_signal(), Dispatcher signal for the entity: the state changed., async_set_notify_enabled(), notify_signal(), callback, Dispatcher signal for the switch entity., Switch notifications on or off - the one path for panel and entity., callback (+6 more)

### Community 84 - "Shutter Pilot Sidebar Panel"
Cohesion: 0.20
Nodes (11): Admin-Rechteprüfung (require_admin), Entitätsauswahl (Suchfeld statt lange Liste), HACS Default Store PR hacs/default#9592, i18n: 11 Sprachen im Panel, Mac Catalyst native Picker Absturz, Shutter Pilot Sidebar Panel, Shutter Pilot info.md (HACS store text), FUNDING.yml Sponsor Button (+3 more)

### Community 85 - "Sonnenschutz / Beschattung"
Cohesion: 0.20
Nodes (11): Fahrtkontrolle (cover_verify), Mindestabstand zwischen Fahrbefehlen, An der Beschattung teilnehmen (shading_enabled), Beschattungs-Zeitfenster (shade_from/shade_to), Beschattungszeitraum (Monate), Sonnenschutz / Beschattung, Wetter & Vorhersage (weather_data.py Konzept), FORUM_POST.md Draft Posts (+3 more)

### Community 87 - "test_lock_replay_restore.py"
Cohesion: 0.28
Nodes (16): _blind(), calls(), _door_cycle_under_lock(), fixture, Rueckfahrt nach der Tuer, wenn die Sperre sie zurueckgehalten hat. Claus…, Tuer auf (faehrt hoch), Aktor sperrt sich, Tuer zu - die Sperre steht noch., Wer die Sperre als Handsperre nutzt, schaltet das Nachholen ab., Bestandsschutz: eine Sperre allein fuehrt zu keiner Fahrt. (+8 more)

### Community 88 - "_ws_set_shutter_automation"
Cohesion: 0.18
Nodes (12): _own_automation_switch(), Toggle automation for a single shutter, straight from the panel., The automation switch that belongs to this cover, or "". Looked up in the…, _ws_set_shutter_automation(), _Connection, _keys(), Rollladen und Dachfenster teilten sich einen Automatik-Schalter (Fatmax,…, _run() (+4 more)

### Community 89 - "test_elevation_log_disabled.py"
Cohesion: 0.31
Nodes (7): cover_calls(), _fast_startup(), fixture, Die Beschattungs-Logzeile behauptete auch dann einen Elevationsbereich, wenn…, _setup(), TestElevationLogReflectsWhetherItDecided, _tick_elevation()

### Community 90 - "get_tracked_position"
Cohesion: 0.11
Nodes (21): _cover_is_travelling(), get_tracked_position(), _persisted_position(), privacy_role(), True if driving to `target` would *open* this cover rather than shade it.…, True if automated full-open should not run (active sun protection at cover).…, The position to reason with: what the cover reports, else what we sent. A one-…, True while the cover reports that it is on its way somewhere. Bewusst nur der… (+13 more)

### Community 91 - "resolve_open_role"
Cohesion: 0.19
Nodes (9): has_frost_open_position(), True if this shutter defines a frost-protection opening position., Pick how far this shutter opens: fully, or frost-safe. The counterpart of…, resolve_open_role(), parametrize, Frostschutz beim Oeffnen (MartyBr, simon42 #268). MartyBr faehrt seine…, Fail closed wie der Frostschutz beim Schliessen., Bestandsschutz: wer nur die Abend-Position hat, faehrt morgens ganz auf. (+1 more)

### Community 92 - "helpers.py"
Cohesion: 0.04
Nodes (110): ConfigEntry, HomeAssistant, Set up periodic sun evaluation for sun protection., setup_elevation_listener(), awning_track_step(), awning_tracks_sun(), azimuth_in_sun_protect_range(), device_kind() (+102 more)

### Community 93 - "CHANGELOG.md"
Cohesion: 0.31
Nodes (8): Manuelle Übersteuerung (manual_override), Dienst shutter_pilot.resume_automation, Zweite Beschattungsposition (sp_alt), Forum Answers 2.17.0, Forum Answers 2.18.0, c.radi (Forumsnutzer), pcsv17 (Forumsnutzer), Smons (Forumsnutzer)

### Community 94 - "remember_drive_after_close"
Cohesion: 0.24
Nodes (10): Note a drive that waits for the window, in memory and on disk. The shutter…, Bring remembered catch-up drives back after a restart. Only covers that still…, remember_drive_after_close(), restore_drive_after_close(), _data(), Nachhol-Fahrten überstehen den Neustart. Stand die Schließzeit an, während das…, Eine Fahrt von vorgestern sagt nichts mehr darüber, was jetzt gilt., Nicht die Kopie von der Platte – die wäre inzwischen veraltet. (+2 more)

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

### Community 99 - "get_position_store"
Cohesion: 0.13
Nodes (18): get_position_store(), Return or create the position store for a config entry., entry(), fixture, parametrize, TestFlagParsing, entry(), fixture (+10 more)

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
Cohesion: 0.06
Nodes (29): manual_override_still_blocks(), True if a manual position should keep blocking automated opening. The behaviour…, Any, callback, HomeAssistant, Remember a drive that waits for the window to close. Only the plain values are…, Drop a remembered drive, because it ran or is no longer wanted., Remember that the frost lock holds this cover, and where it stood. (+21 more)

### Community 104 - "_shutter"
Cohesion: 0.18
Nodes (5): parametrize, _shutter(), TestLockProtection, TestTilt, TestWindowState

### Community 105 - "TestHysteresis"
Cohesion: 0.33
Nodes (3): A passing cloud must not make the shutters bounce., A nonsensical configuration must not create a trap., TestHysteresis

### Community 106 - "Sondertage-Sensor (Workday-Sensor)"
Cohesion: 0.40
Nodes (6): Bedingung 'Hochfahren unterbinden' (no_up), Am Wochenende gar nicht hochfahren, Sondertage-Sensor (Workday-Sensor), Forum Answers 2.15.0, hollsten / Roland (Forumsnutzer), MartyBr (Forumsnutzer)

### Community 107 - "sun_condition_invert_key"
Cohesion: 0.17
Nodes (11): Return the "compare downwards" option key for a slot., sun_condition_invert_key(), numeric_inverted(), Whether a slot's numeric branch compares "colder / darker than". Frost, ice and…, _cfg(), Frostschutz und Eisschutz fragen bei Zahlen immer „kälter als". eurofinder…, eurofinders Werte: einschalten unter 2, ausschalten über 3., Bei einem Kontakt beschreibt der Haken das Gerät – der bleibt. (+3 more)

### Community 108 - "test_emergency.py"
Cohesion: 0.14
Nodes (17): _active(), _data(), drives(), _evening(), _fast(), fixture, parametrize, Notfallöffnung (Christian / wildcs, GitHub #37). Ein Auslöser öffnet alle… (+9 more)

### Community 109 - "test_reference_run.py"
Cohesion: 0.16
Nodes (29): calls(), _fast(), _old(), _positions(), fixture, Referenzfahrt (Raffstore, Stufe 7, simon42 #172 Claus). In festem Abstand…, Hintergrund-Aufgaben werden von async_block_till_done nicht abgewartet., Kein Lauf in der ersten Nacht nach dem Einschalten. (+21 more)

### Community 110 - "elevation_in_sun_protect_range"
Cohesion: 0.18
Nodes (7): elevation_in_sun_protect_range(), True when sun elevation is within the configured protection window. Switched…, Beschattung allein nach Helligkeitssensor (Forum, charly166). Wer an jedem…, Ohne Sonnenhöhe gibt es nichts zu prüfen – also auch nichts zu sperren., Bestandsanlagen kennen den Schlüssel nicht – die prüfen weiter., Nur die Höhe faellt weg, die Fensterrichtung bleibt in Kraft., TestElevationCanBeSwitchedOff

### Community 112 - "test_manual_move_clears_window_cycle.py"
Cohesion: 0.20
Nodes (13): cover_calls(), _fast_startup(), _hours_pass(), _positions(), fixture, Der Rueckfahr-Merker des Fenstertriggers darf keine manuelle Fahrt ueberleben -…, Die Karenz der eigenen Fahrt (90 s) ist am Morgen laengst vorbei., Tag 1 aus c.radis Bericht - war schon richtig, bleibt es. (+5 more)

### Community 113 - "TestSwitchEntity"
Cohesion: 0.33
Nodes (3): Bereich "Wohnbereich" und Rollladen dürfen sich nicht ins Gehege kommen. Beide…, Je Rollladen ein eigener Schalter, benannt nach dem Namensfeld., TestSwitchEntity

### Community 114 - "test_my_position_blind_drive.py"
Cohesion: 0.27
Nodes (10): calls(), _drive(), fixture, My-Position bei einem Antrieb ohne Rueckmeldung, der trotzdem Positionen kann…, Bestandsschutz: ein Antrieb mit Rueckmeldung bleibt bei der Zahl., test_a_target_far_from_my_is_driven_by_position(), test_a_target_within_the_tolerance_still_presses_it(), test_the_shade_button_is_pressed_for_a_blind_drive() (+2 more)

### Community 115 - "services.yaml Service Definitions"
Cohesion: 0.40
Nodes (5): Dienste open_group / close_group, Dienst stop_group, Dienst sun_protect_group, Dienst ventilate_group, services.yaml Service Definitions

### Community 116 - "const.py"
Cohesion: 0.05
Nodes (61): ConfigEntry, Brightness sensor logic - per area (brightness mode)., Set up brightness sensor listener., setup_brightness_listener(), Constants for Shutter Pilot integration., ConfigEntry, HomeAssistant, Helper functions for area-based follow-up actions (e.g. lights). (+53 more)

### Community 117 - "Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig)"
Cohesion: 0.67
Nodes (4): Nachholfunktion (drive_after_close), Zweiter Fensterkontakt (Doppelflügel, ODER-Verknüpfung), Fensterkontakt-Zustände (offen/gekippt/zu, 2- vs 3-wertig), heinzie (Forumsnutzer)

### Community 118 - "Bug Report Issue Template"
Cohesion: 0.50
Nodes (3): Bug Report Issue Template, Issue Template Config, Feature Request Issue Template

### Community 119 - "test_window_trigger_shaded_manual_reopen.py"
Cohesion: 0.23
Nodes (10): cover_calls(), _fast_startup(), _positions(), fixture, Ein Beschattungs-Merker (shaded=True) ueberlebt eine manuelle Fahrt.…, Rollladen ist von Hand voll offen (100%), der Beschattungs-Merker aus der…, Gegenprobe zum Fix: steht der Rollladen tatsaechlich noch an seiner…, _setup() (+2 more)

### Community 120 - "HomeAssistant"
Cohesion: 0.12
Nodes (50): ActiveConnection, async_response, _async_register_websocket(), async_setup(), _find_entry_data(), callback, HomeAssistant, Create or update a shutter. Pass index to update, omit to create. (+42 more)

### Community 121 - "Shutter Pilot Integration (Brand/Concept)"
Cohesion: 0.67
Nodes (3): Shutter Pilot Brand Icon (2x), Shutter Pilot Brand Icon (256x256 PNG), Shutter Pilot Integration (Brand/Concept)

### Community 122 - "sun_condition_keys"
Cohesion: 0.10
Nodes (19): Return (entity, on_above, off_below, states) option keys for a slot., sun_condition_keys(), Read one condition slot's raw comparison, or None if it cannot be judged. None…, _slot_reading(), _area(), Die drei Polaritäten der Bedingungs-Slots, an einer Stelle geprüft.…, Jeder "nicht auswertbar"-Fall gibt None zurück, nicht True oder False., Sobald etwas auszuwerten ist, kommt ein echtes True/False - kein None mehr, das… (+11 more)

### Community 123 - "clamp_to_bounds"
Cohesion: 0.42
Nodes (4): clamp_to_bounds(), Pull a computed moment into the configured clock window. Lets an area drive by…, datetime, TestClampHelper

### Community 124 - "test_manual_move_clears_pending_drive.py"
Cohesion: 0.29
Nodes (8): cover_calls(), _fast_startup(), _positions(), fixture, Eine vorgemerkte Nachhol-Fahrt (drive_after_close_pending) darf keine spaetere…, _setup(), _shutter(), TestStalePendingDriveAfterManualMove

### Community 125 - "frost_condition_met"
Cohesion: 0.08
Nodes (29): condition_memory(), frost_condition_met(), True when the area's frost condition applies. Same evaluation as the shading…, Hysteresis memory for one area, or for one cover inside it. Two windows of the…, _area(), _frost_area(), parametrize, Frostschutz – Anregung von Linos aus dem Forum. Bei erfüllter Bedingung soll… (+21 more)

### Community 126 - "insect_guard.py"
Cohesion: 0.22
Nodes (15): _clock(), condition_met(), _current_tilt(), in_window(), Any, datetime, HomeAssistant, Insect guard: once a day briefly all the way up, then back. Asked for by Claus… (+7 more)

### Community 128 - "_shutter"
Cohesion: 0.24
Nodes (6): parametrize, Ein „geschlossen"-Kontakt meldet `off`, wenn das Fenster offen ist., „tilted" ist kein Synonym von on/off und darf keins werden., heinzies Einstellung: Zustand „offen" = `open`, Kontakt meldet `on`., _shutter(), TestBinarySensorOpenSynonyms

### Community 129 - "TestWithoutFeedback"
Cohesion: 0.18
Nodes (8): _blind(), _normal(), Der Antrieb meldet keine Position – nur `state`, kein current_position., Bisheriges Verhalten für alle anderen Rollläden., Vor der ersten Fahrt weiss auch die Buchführung nichts., Meldet der Antrieb eine Position, gilt sie – auch im Blind-Modus., TestWithFeedback, TestWithoutFeedback

### Community 130 - "advent_role"
Cohesion: 0.20
Nodes (19): advent_role(), advent_status(), evening_date(), late_reached(), late_time(), _night_minutes(), _parse(), Any (+11 more)

### Community 131 - ".test_scheduler_skips_disabled_shutter"
Cohesion: 0.40
Nodes (4): _positions(), Der wichtigste Fall: Von Hand muss er weiter fahren., Geplante Fahrt: der abgeschaltete bleibt stehen, der andere fährt., TestDrivePaths

### Community 132 - "test_window_parked_and_late_report.py"
Cohesion: 0.27
Nodes (11): calls(), _park(), fixture, bjoerg (community-smarthome.com/11378/166): zwei Fehler an der Abendfahrt bei…, Tagsueber offen, nichts vorgemerkt: das Fenster zieht ihn nicht herunter., _setup(), test_late_report_near_target_stays_automation(), test_open_cover_without_pending_drive_is_not_pulled_down() (+3 more)

### Community 133 - "_shutter"
Cohesion: 0.19
Nodes (9): _night(), datetime, One minute of the shared ticker, both modules., Adventszeit und zweite Schliessstufe am selben Rollladen. Die zweite Stufe…, Raffstore: Advent = unten mit offenen Lamellen. Gleiche Hoehe wie zu., Abends stehen lassen, Antrieb ohne Positionsmeldung., _shutter(), TestRoles (+1 more)

### Community 134 - "export.py"
Cohesion: 0.06
Nodes (43): _drive_verdict(), datetime, Settings export – a forum-ready report of what is actually configured. Every…, Which shading position applies right now, and where it came from. With three…, Why an automated opening would not run for this shutter right now. "It never…, _shade_position_note(), is_auto_enabled(), is_cover_sun_protected() (+35 more)

### Community 135 - "async_setup_entry"
Cohesion: 0.23
Nodes (7): async_setup_entry(), _kind_label(), AddEntitiesCallback, ConfigEntry, HomeAssistant, The German word this switch is named after., Set up Shutter Pilot switches for a config entry.

### Community 136 - ".make_guard_entry"
Cohesion: 0.24
Nodes (4): `_guard_rows()` beschriftete die Schwellen bisher immer als "nicht invertiert"…, Derselbe Fehler wie beim Wind (Faktor 3,6 daneben), nur an zwei weiteren…, TestGuardTableRespectsInversion, TestRainAndIceUnitPlausibility

### Community 137 - "TestWebSocketToggle"
Cohesion: 0.40
Nodes (3): Der Schalter im Panel geht über einen eigenen Befehl, wie bei Bereichen., Ohne Administratorrechte wird der Befehl abgewiesen., TestWebSocketToggle

### Community 138 - "usability_2_49.mjs"
Cohesion: 0.18
Nodes (9): copyBox, list, n, out, own, { p, states }, s, set (+1 more)

### Community 139 - "_local_timezone"
Cohesion: 0.67
Nodes (3): _local_timezone(), fixture, Run these tests in Berlin. The default test timezone is US/Pacific, but…

### Community 140 - "TestHelperEntities"
Cohesion: 0.14
Nodes (7): parametrize, Helpers as a condition (DocSpider). A house mode, a cinema flag or a cleaning-…, No on_above/off_below configured, and none needed., The panel stores the option verbatim, HA reports it verbatim., Nothing to compare against – it must not block, but it warns., Mirrors the order the panel renders – list first, domain second., TestHelperEntities

### Community 141 - "close_condition_met"
Cohesion: 0.15
Nodes (8): close_condition_met(), True when the area's conditions for a partial evening close apply. Same…, Unlike shading conditions, an unset close condition means "no"., Zwei Bedingungen fürs abweichende Schliessen (Forum, Linos). „Der Tag war warm"…, Bestandsanlagen haben nur die erste – die muss unverändert wirken., Fail closed: ein toter Sensor darf nicht alles halb offen lassen., TestAlternativeClosePosition, TestSecondCloseCondition

### Community 142 - "fixture.mjs"
Cohesion: 0.11
Nodes (11): base, form(), out, { p }, makePanel(), ok(), { p, areas, shutters }, R() (+3 more)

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

### Community 149 - "test_window_trigger_stale_restore.py"
Cohesion: 0.25
Nodes (9): cover_calls(), _fast_startup(), _positions(), fixture, Der Fenstertrigger merkte sich nach einer nachgeholten Fahrt eine veraltete…, Fahrten mitschreiben und die Position tatsaechlich im State nachziehen., _setup(), _shutter() (+1 more)

### Community 150 - "resolve_shade_position"
Cohesion: 0.09
Nodes (30): The shading position for this shutter right now, plus how it was picked. Three…, resolve_shade_position(), parametrize, Eine Beschattung, die wegen eines Templates aussetzt, waere schlimmer., TestSecondShadingPosition, _area(), calls(), _fast() (+22 more)

### Community 151 - "insect_frost.mjs"
Cohesion: 0.29
Nodes (4): base, form(), out, { p }

### Community 152 - "awning_guard.py"
Cohesion: 0.04
Nodes (93): ConfigEntry, HomeAssistant, Dusk retract for awnings: drive in once, never back out on its own. Asked for…, Watch every awning's own dusk condition, if it has one configured., setup_awning_dusk(), async_frost_hold(), async_frost_release(), async_retract_awning() (+85 more)

### Community 153 - "tilt_buttons.mjs"
Cohesion: 0.29
Nodes (4): calls, p, without, withTilt

### Community 155 - "get_elevation_bounds"
Cohesion: 0.27
Nodes (5): get_elevation_bounds(), Return (min, max) elevation for sun protection range., Ticken ohne eigene Werte kippte den Bereich auf die Vorgabe (1°–4°)., TestGeometryOverrideKeepsAreaBounds, TestElevationBounds

### Community 156 - "_canonical_state"
Cohesion: 0.36
Nodes (8): _canonical_state(), _normalize_state(), Any, State of one window contact, using this shutter's configured vocabulary. Both…, Fold on/off vocabulary onto one token; leave anything else untouched. Words…, True if the dedicated tilt contact currently reports 'tilted'., _separate_tilt_active(), _single_window_state()

### Community 158 - "_ws_shade_targets"
Cohesion: 0.26
Nodes (8): Where the dashboard's sun protection button should drive each cover now. Asked…, _ws_shade_targets(), Sonnenschutz-Knopf im Dashboard (Alfe-66, GitHub #10) und Export (#33). Der…, _row(), _setup(), _targets(), TestExport, TestShadeTargets

### Community 159 - "emergency.mjs"
Cohesion: 0.33
Nodes (4): live, out, { p }, settings()

### Community 160 - "async_setup_entry"
Cohesion: 0.20
Nodes (9): ButtonEntity, async_setup_entry(), AddEntitiesCallback, ConfigEntry, HomeAssistant, Button to acknowledge the emergency open., Set up the Shutter Pilot buttons for a config entry., Acknowledges only, for a dashboard where a toggle is one tap too many. The… (+1 more)

### Community 161 - "privacy2.mjs"
Cohesion: 0.29
Nodes (4): base, form(), out, { p }

### Community 162 - "resolve_sun_geometry"
Cohesion: 0.20
Nodes (8): Merge area and shutter shading geometry into one config dict. A room can have…, resolve_sun_geometry(), Der Haken „Sonnenhöhe prüfen" sitzt seit 2.10.1 auch am Rollladen. Gespeichert…, Wolfs Fall: Haken am Rollladen aus, „Eigene Ausrichtung" auch., The case Linos described: one room, south and west windows., TestElevationSwitchPerShutter, TestResolveSunGeometry, TestWindowsFacingDifferentWays

### Community 163 - "notify.mjs"
Cohesion: 0.20
Nodes (8): all, filtered, opened, out, { p }, s, saved, ws

### Community 164 - "get_window_state"
Cohesion: 0.18
Nodes (8): get_window_state(), Return: "closed" | "tilted" | "open" Supports both binary_sensor and sensor…, The existing single-contact behaviour must not shift at all., While tilted, many contacts also read 'open' – tilt must win., A configured but absent tilt entity must not break detection., _shutter(), TestSeparateTiltEntity, TestSingleContactUnchanged

### Community 165 - "TestNextActionWithoutASchedule"
Cohesion: 0.47
Nodes (3): Der Sensor „naechste Fahrt" darf nichts versprechen. Das ist die eine Stelle,…, Gegenprobe: dieselben Zeiten, nur mit Modus., TestNextActionWithoutASchedule

### Community 167 - "no_up_condition_blocks"
Cohesion: 0.36
Nodes (5): no_up_condition_blocks(), True while a configured condition forbids the automated opening. "Whatever my…, Linos: eine Bedingung, die das morgendliche Oeffnen blockiert., Die eine Richtung, in der ein Fehler nicht wehtun darf. Andersherum bliebe…, TestNoUpCondition

### Community 169 - "TestPerShutterOverride"
Cohesion: 0.29
Nodes (3): Gefragt war „single shutter" – ein Kinderzimmer, nicht der ganze Bereich., Sonst erzwaenge ein Zeitfenster eine voellig unabhaengige Einstellung., TestPerShutterOverride

### Community 170 - "_ws_delete_shutter"
Cohesion: 0.10
Nodes (24): _area_registry_uids(), _drop_registry_entries(), Delete a shutter by index., Remove our own entities from the registry after a delete. Home Assistant keeps…, Every entity one area owns. Keep in step with switch/sensor/binary_sensor., Every entity one shutter or awning owns., Delete an area by id., _shutter_registry_uids() (+16 more)

### Community 171 - "shade_button.mjs"
Cohesion: 0.33
Nodes (3): calls, p, targets

### Community 172 - "test_sun_conditions.py"
Cohesion: 0.29
Nodes (5): data(), fixture, Tests for the extra shading conditions. Forum feedback (Nicknol): shading…, Extra conditions gate shading; they never widen the sun window., TestGeometryStillApplies

### Community 173 - "_specificity"
Cohesion: 0.50
Nodes (4): (ids, classes/attributes/pseudo-classes, elements) nach CSS-Regeln. `:not(...)`…, bjoerg (Forum): am Lux-Feld war der Schieber winzig, das Zahlenfeld riesig.…, _specificity(), test_the_slider_row_keeps_its_own_input_styling()

### Community 176 - "test_advent.py"
Cohesion: 0.15
Nodes (13): _at(), drives(), _fast(), _morning(), moves(), fixture, Adventszeit (eurofinder, simon42 #286, nach ASC_Adv aus FHEM). Abends nur auf…, (cover, position, tilt) per command; the cover follows. (+5 more)

### Community 178 - "render"
Cohesion: 0.13
Nodes (13): area, areaForm(), base, change(), fns(), form(), obj, out (+5 more)

### Community 179 - "advent_season"
Cohesion: 0.23
Nodes (10): advent_season(), first_advent(), _month_day(), _on_date(), date, First Sunday of Advent: four Sundays before Christmas Day. The fourth is the…, MM-DD' (also 'YYYY-MM-DD' from a date picker) or None., True inside the area's Advent season. Off = never. The end usually lies in the… (+2 more)

### Community 181 - "test_services_forget_window_cycle.py"
Cohesion: 0.23
Nodes (13): cover_calls(), _night_cycle(), fixture, parametrize, Die Dienste verwerfen die Rueckfahrhoehe des Fenstertriggers (StephanD77,…, Kontrolle: stop_group faehrt keine Position, es ist keine neue Entscheidung…, Rollladen zu, Fenster geht auf: der Trigger merkt sich die Hoehe., _service() (+5 more)

### Community 182 - "test_switch_restore.py"
Cohesion: 0.33
Nodes (5): SimpleNamespace, parametrize, Der Hauptschalter muss nach einer Neuinstallation eingeschaltet starten., _state(), test_restored_is_on()

### Community 183 - "async_setup_emergency_services"
Cohesion: 0.40
Nodes (5): async_setup_emergency_services(), async_unload_emergency(), callback, Stop listening and cancel the running check. Used when unloading., Register emergency_open and emergency_reset (idempotent).

## Ambiguous Edges - Review These
- `Bereich / Area` → `Panel: Rollläden (Shutters) Tab`  [AMBIGUOUS]
  docs/screenshots/shutters.png · relation: conceptually_related_to

## Knowledge Gaps
- **265 isolated node(s):** `LIT_HOSTS`, `LitElement`, `MODE_ICONS`, `WIN_OPEN_OPTS`, `WIN_TILT_OPTS` (+260 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1537 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Bereich / Area` and `Panel: Rollläden (Shutters) Tab`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Bereiche Tab Screenshot` connect `Bereichs-Karte (Area Card)` to `shutter-pilot-panel.js`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Why does `ShutterPilotPanel` connect `ShutterPilotPanel` to `shutter-pilot-panel.js`, `._renderCondDetail`, `._entityField`, `._renderPanel`, `._coverAction`, `.t`, `._renderAreaForm`, `._renderShutterForm`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Why does `async_build_export()` connect `async_build_export` to `__init__.py`, `test_wishes_2_46.py`, `export.py`, `.make_guard_entry`, `test_raffstore_storm_and_lock.py`, `note_manual_position`, `resolve_shade_position`, `test_shade_hours.py`, `awning_guard.py`, `_ws_shade_targets`, `._note`, `test_forum_findings.py`, `test_keep_position_and_tilt.py`, `_setup`, `_setup`, `_silent_setting_notes`, `window_trigger.py`, `test_forum_2_15.py`, `Any`, `test_frost_lock.py`, `helpers.py`, `get_position_store`, `const.py`, `HomeAssistant`, `sun_condition_keys`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **What connects `LIT_HOSTS`, `LitElement`, `MODE_ICONS` to the rest of the system?**
  _265 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `evaluate_guard` be split into smaller, more focused modules?**
  _Cohesion score 0.05416666666666667 - nodes in this community are weakly interconnected._
- **Should `emergency.py` be split into smaller, more focused modules?**
  _Cohesion score 0.11010558069381599 - nodes in this community are weakly interconnected._