/**
 * Shutter Pilot – Home Assistant Sidebar Panel v5
 * 11 languages · Tabs: Dashboard | Areas | Shutters
 */
/* Home Assistant liefert kein Modul, aus dem sich LitElement importieren
   liesse. Die Klasse ist nur über die Prototypenkette eines bereits
   registrierten HA-Elements erreichbar. Welche Elemente geladen sind, hängt
   davon ab, welche Seite der Browser vorher offen hatte, und wie tief
   LitElement in der Kette steckt, hängt von der Frontend-Version ab (manche
   Elemente sitzen hinter Mixins). Deshalb mehrere Kandidaten durchgehen und
   die Kette hochlaufen, bis die Klasse gefunden ist, die html und css selbst
   mitbringt. Wird nichts gefunden, darf das Panel NICHT einfach weiterlaufen:
   ohne echtes css() ist static styles ungültig, Lit wirft beim ersten Rendern
   und der Nutzer sieht nur eine weisse Seite. In dem Fall wird unten eine
   lesbare Meldung angezeigt. */
const LIT_HOSTS = ["ha-panel-lovelace","hui-masonry-view","hui-view","ha-panel-config",
  "home-assistant-main","ha-sidebar","ha-card","ha-icon","ha-textfield","ha-switch"];
const LitElement = (() => {
  const usable = c => typeof c?.prototype?.html === "function" && typeof c?.prototype?.css === "function";
  for (const name of LIT_HOSTS) {
    let cur = customElements.get(name);
    if (!usable(cur)) continue;
    // Höchste Klasse der Kette nehmen, die html und css noch kennt – das ist
    // LitElement selbst und nicht das konkrete Element oder ein Mixin.
    let best = null;
    while (usable(cur)) { best = cur; cur = Object.getPrototypeOf(cur); }
    if (best && best !== customElements.get(name)) return best;
    if (best) return Object.getPrototypeOf(best);
  }
  return null;
})();
const LIT_MISSING = !LitElement;
if (LIT_MISSING) {
  console.error("[shutter_pilot] LitElement nicht gefunden – Home-Assistant-Frontend inkompatibel oder Panel zu früh geladen.");
}
const html = LitElement?.prototype?.html ?? ((s,...v)=>s.reduce((a,b,i)=>a+v[i-1]+b));
const css  = LitElement?.prototype?.css  ?? ((s)=>s);

/* Notfall-Basisklasse: kein Lit, aber auch keine weisse Seite. */
const PanelBase = LitElement ?? class extends HTMLElement {
  connectedCallback(){
    this.innerHTML =
      '<div style="padding:24px;font-family:sans-serif;color:var(--primary-text-color,#212121);'
      + 'background:var(--card-background-color,#fff);border-radius:12px;line-height:1.5">'
      + '<h2 style="margin:0 0 8px">Shutter Pilot</h2>'
      + '<p>Das Panel konnte die Frontend-Basis von Home Assistant nicht laden.</p>'
      + '<p>Bitte zuerst ein Dashboard öffnen und dann erneut hierher wechseln, '
      + 'oder die Seite mit Strg+F5 (Mac: Cmd+Shift+R) neu laden.</p>'
      + '<p style="color:var(--secondary-text-color,#727272);font-size:13px">'
      + 'Bleibt es dabei, hilft die Fehlermeldung aus der Browser-Konsole (F12) im Issue weiter.</p>'
      + '</div>';
  }
};

const MODE_ICONS = {time:"mdi:clock-outline",brightness:"mdi:white-balance-sunny",sun:"mdi:weather-sunset",none:"mdi:calendar-remove-outline"};
const WIN_OPEN_OPTS = ["on","off","open","true","offen"];
const WIN_TILT_OPTS = ["none","tilted","gekippt","kipp","2"];
// Mirrors _STATE_SYNONYMS in window_helper.py. Used only to tell the user
// whether the picked word can ever match what the contact reports.
const WIN_STATE_SYNONYMS = {on:"on",true:"on",1:"on",open:"on",offen:"on","geöffnet":"on",geoeffnet:"on",auf:"on",
  off:"off",false:"off",0:"off",closed:"off",geschlossen:"off",zu:"off"};
const winCanon = v => { const t=String(v??"").toLowerCase().trim(); return WIN_STATE_SYNONYMS[t]||t; };
const TILT_STEP = 10;
const OVERRIDE_OPTS = ["never","daily","next_action"];
/* Kompassrichtungen als Schnellwahl für den Azimut-Bereich (Fensterrichtung) */
const COMPASS_PRESETS = [
  {key:"north", min:315, max:45},
  {key:"east",  min:45,  max:135},
  {key:"south", min:135, max:225},
  {key:"west",  min:225, max:315},
];
const REFRESH_MS = 30000;
const COND_SLOTS = ["a","b","c","d"];
/* Domänen, die in einem Bedingungsfeld zur Auswahl stehen. Helfer gehören
   ausdrücklich dazu: "Hausmodus", "Kino" oder "Reinigungsdienst" legt man in
   Home Assistant als input_boolean bzw. input_select an, und wer die hier
   nicht findet, hält die ganze Bedingungsmechanik für unbrauchbar. Weich
   vorsortiert wird über HINTS, ausgeblendet wird nichts. */
const COND_DOMAINS = ["binary_sensor","sensor","weather","input_boolean",
  "input_select","input_number","number","switch","schedule"];
/* Zustand ist an/aus und sonst nichts – die Bedingung ist damit direkt
   beantwortet, ohne Schwellen. Spiegelt BOOLEAN_CONDITION_DOMAINS in
   const.py; laufen die beiden Listen auseinander, zeigt das Formular
   Zahlenfelder für etwas, das das Backend als Schalter liest. */
const BOOL_COND_DOMAINS = ["binary_sensor","input_boolean","switch","schedule"];
const isBoolEntity = eid => BOOL_COND_DOMAINS.some(d => String(eid||"").startsWith(d+"."));
/* Spiegelt INVERTED_BY_DEFAULT_SLOTS in const.py - gilt dort wie hier nur
   fuer den Zahlenzweig (Frost/Eis fragen von sich aus "kaelter als"). Ein
   boolescher Sensor bekommt nie einen Default-Dreh: sein "an" ist bereits
   die eigene Zusage des Geraets, unabhaengig vom Slot. */
const INVERTED_BY_DEFAULT_SLOTS = ["frost","ice","cold"];
/* Spiegelt FORCED_BELOW_SLOTS in const.py: im Zahlenzweig immer "kaelter als",
   der Haken wird dort nicht gelesen und deshalb auch nicht angezeigt. Abgewaehlt
   machte er aus Frostschutz, Eisschutz und Frostsperre einen Waermeschalter
   (eurofinder, simon42 #244 und #262). */
const FORCED_BELOW_SLOTS = ["frost","ice","cold"];
/* Was das Backend faehrt, wenn ein Schieber nie bewegt und deshalb nie
   gespeichert wurde - Spiegel von _ROLE_POSITION_KEYS, _ROLE_TILT_KEYS,
   _AWNING_ROLE_FALLBACK und _WINDOW_ROLE_FALLBACK in helpers.py. Vorher zeigte
   jeder leere Schieber 0 %, das Backend fuhr aber z. B. 30 % fuer den
   Sichtschutz: Claus sah 0, liess es stehen, und sein Raffstore fuhr auf 30
   (simon42 #267). Ein gespeicherter Wert gewinnt immer, auch eine 0. */
const PCT_FALLBACK = {
  position_open:100, position_closed:0, position_sun_protect:50,
  position_open_stage2:100, position_closed_stage2:0, position_privacy:30, position_privacy_sun:30, position_privacy2:0,
  position_closed_alt:50, position_closed_frost:10, position_open_frost:80, position_sun_protect_alt:30, position_advent:50,
  position_when_window_open:100, position_when_window_tilted:50,
  min_position_when_open:20, my_position_pct:50,
  tilt_open:100, tilt_closed:0, tilt_sun_protect:30, tilt_open_stage2:100, tilt_closed_stage2:0,
  tilt_privacy:50, tilt_privacy_sun:0, tilt_privacy2:0, tilt_advent:0, storm_position:100, storm_tilt:100,
  awning_track_high_pos:60, awning_track_low_pos:100,
};
const PCT_FALLBACK_KIND = {
  awning:{position_open:0, position_sun_protect:100},
  window:{position_open:100, position_closed:0, position_sun_protect:30},
};
/* Stufen ohne eigenen Lamellenwinkel fahren den der normalen Beschattung. */
const pctFallback = (obj,k) => {
  const kind = PCT_FALLBACK_KIND[kindOf(obj)] || {};
  if (k in kind) return kind[k];
  if (k in PCT_FALLBACK) return PCT_FALLBACK[k];
  if (/^position_sun_protect_l\d$/.test(k)) return 50;
  if (/^tilt_sun_protect_l\d$/.test(k)) return pctFallback(obj,"tilt_sun_protect");
  return 0;
};
/* Hoch unter Runter ("hoch ab 50, runter schon bei 100") ist nur dann ein
   Problem, wenn beide Fenster zur selben Uhrzeit offen sind: dazwischen gilt
   dann beides, und der Rollladen pendelt. Getrennte Fenster - morgens hoch,
   abends runter - sind genau das, was Claus wollte (simon42 #267). Ein
   Fenster ueber Mitternacht gilt vorsichtshalber als Ueberschneidung. */
const luxWindowsOverlap = a => {
  const hm = v => { const m = /^(\d{1,2}):(\d{2})/.exec(String(v||"")); return m ? (+m[1])*60 + (+m[2]) : null; };
  const pair = (uf,ut,df,dt) => {
    const [a1,a2,b1,b2] = [uf,ut,df,dt].map(hm);
    if ([a1,a2,b1,b2].some(x => x === null)) return true;
    if (a1 > a2 || b1 > b2) return true;
    return a1 < b2 && b1 < a2;
  };
  /* Wie _area_window() in brightness.py: ein fehlendes Feld heisst dort
     00:00 bzw. 23:59, also den ganzen Tag. */
  const g = k => a[k] || (k.endsWith("_from") ? "00:00" : "23:59");
  return pair(g("w_up_from"),g("w_up_to"),g("w_down_from"),g("w_down_to"))
      || pair(g("we_up_from"),g("we_up_to"),g("we_down_from"),g("we_down_to"));
};
const pctValue = (obj,k) => {
  const v = obj[k];
  return v === undefined || v === null || v === "" ? pctFallback(obj,k) : v;
};
const WEATHER_CONDITIONS = ["sunny","partlycloudy","cloudy","rainy","pouring",
  "snowy","snowy-rainy","fog","hail","lightning","lightning-rainy","windy",
  "windy-variant","clear-night","exceptional"];
const MONTHS = [1,2,3,4,5,6,7,8,9,10,11,12];
/* Markisen stehen in derselben Liste wie die Rollläden – nur der Tab und das
   Formular sind getrennt. Ein fehlender Schlüssel ist ein Rollladen, damit
   kein Bestand angefasst werden muss. Spiegelt const.py. */
const KIND_SHUTTER = "shutter";
const KIND_AWNING = "awning";
const KIND_WINDOW = "window";
/* Spiegelt GUARDED_KINDS in const.py: die Arten, an denen der Wind-, Regen-
   und Frostschutz haengt. Positiv gefragt, nicht als "kein Rollladen" – ein
   Filter, der die Ausnahme nennt statt der Teilnehmer, nimmt jede kuenftige
   Art stillschweigend mit. */
const kindOf = s => String(s?.device_kind||KIND_SHUTTER);
const isAwning = s => kindOf(s) === KIND_AWNING;
const isWindow = s => kindOf(s) === KIND_WINDOW;
const hasGuard = s => kindOf(s) === KIND_AWNING || kindOf(s) === KIND_WINDOW;
const AWNING_GUARD_SLOTS = ["wind","rain","ice"];
/* Spiegelt DEFAULT_AREA_DRIVE_DELAY in const.py: ein Bereich ohne gespeicherten
   Wert faehrt im Backend mit dieser Verzoegerung, und die Knoepfe sollen
   dasselbe tun. */
const DEFAULT_AREA_DRIVE_DELAY = 10;
/* Schlüssel, die an einer Markise nichts bedeuten. Beim Übernehmen eines
   bestehenden Rollladens werden sie gelöscht statt stehengelassen – gespeichert,
   sichtbar und wirkungslos ist genau die Sorte Einstellung, die der Export seit
   2.10.2 anprangert. Spiegelt AWNING_UNUSED_KEYS in const.py. */
const AWNING_UNUSED_KEYS = ["area_up_id","position_closed","position_closed_alt",
  "position_closed_frost","position_open_frost","window_entity_id","window_entity_id_2","window_open_state",
  "window_tilted_state","window_tilted_entity_id","window_tilted_entity_state",
  "position_when_window_open","position_when_window_tilted","lock_protection",
  "min_position_when_open","window_close_debounce","window_open_delay","window_keep_open_minutes","window_close_delay_minutes","frost_lock","frost_lock_position","frost_lock_tilt","window_vent_while_open","drive_after_close","drive_after_close_up","window_react","lock_replay_restore","tilt_hand_detect","position_sun_protect_l1","tilt_sun_protect_l1","keep_position_sun_protect_l1","keep_tilt_sun_protect_l1","position_sun_protect_l2","tilt_sun_protect_l2","keep_position_sun_protect_l2","keep_tilt_sun_protect_l2","position_sun_protect_l3","tilt_sun_protect_l3","keep_position_sun_protect_l3","keep_tilt_sun_protect_l3","open_stage2","open_stage2_time","open_stage2_entity","position_open_stage2","tilt_open_stage2","keep_position_open_stage2","keep_tilt_open_stage2","close_stage2","close_stage2_lux_entity","close_stage2_lux","close_stage2_minutes","close_stage2_time","close_stage2_entity","advent","position_advent","tilt_advent","keep_position_advent","keep_tilt_advent","position_closed_stage2","tilt_closed_stage2","keep_position_closed_stage2","keep_tilt_closed_stage2","insect_guard","insect_guard_from","insect_guard_to","insect_guard_entity","insect_guard_invert","insect_guard_temp_entity","insect_guard_temp_min","privacy_entity","privacy_invert","privacy_sun","position_privacy_sun","tilt_privacy_sun","keep_position_privacy_sun","keep_tilt_privacy_sun","position_privacy","tilt_privacy","keep_position_privacy","keep_tilt_privacy","privacy2_entity","privacy2_invert","position_privacy2","tilt_privacy2","keep_position_privacy2","keep_tilt_privacy2","reference_run","reference_run_days","reference_run_time","reference_run_weekday","reference_run_monthday","reference_run_full","keep_position_open","keep_position_closed","keep_position_sun_protect","keep_tilt_open","keep_tilt_closed","keep_tilt_sun_protect","tilt_after_position","storm_guard","storm_position","storm_tilt","automation_lock_entity",
  "tilt_enabled","tilt_open","tilt_closed","tilt_sun_protect","emergency_ignore"];
/* Dasselbe fuer das Dachfenster. Es behaelt `position_closed` – zu ist dort
   die Ruhestellung –, verliert aber die Fensterkontakt-Schluessel: der Cover
   *ist* das Fenster. Spiegelt WINDOW_UNUSED_KEYS in const.py. */
const WINDOW_UNUSED_KEYS = ["area_up_id","position_closed_alt",
  "position_closed_frost","position_open_frost","window_entity_id","window_entity_id_2","window_open_state",
  "window_tilted_state","window_tilted_entity_id","window_tilted_entity_state",
  "position_when_window_open","position_when_window_tilted","lock_protection",
  "min_position_when_open","window_close_debounce","window_open_delay","window_keep_open_minutes","window_close_delay_minutes","frost_lock","frost_lock_position","frost_lock_tilt","window_vent_while_open","drive_after_close","drive_after_close_up","window_react","lock_replay_restore","tilt_hand_detect","position_sun_protect_l1","tilt_sun_protect_l1","keep_position_sun_protect_l1","keep_tilt_sun_protect_l1","position_sun_protect_l2","tilt_sun_protect_l2","keep_position_sun_protect_l2","keep_tilt_sun_protect_l2","position_sun_protect_l3","tilt_sun_protect_l3","keep_position_sun_protect_l3","keep_tilt_sun_protect_l3","open_stage2","open_stage2_time","open_stage2_entity","position_open_stage2","tilt_open_stage2","keep_position_open_stage2","keep_tilt_open_stage2","close_stage2","close_stage2_lux_entity","close_stage2_lux","close_stage2_minutes","close_stage2_time","close_stage2_entity","advent","position_advent","tilt_advent","keep_position_advent","keep_tilt_advent","position_closed_stage2","tilt_closed_stage2","keep_position_closed_stage2","keep_tilt_closed_stage2","insect_guard","insect_guard_from","insect_guard_to","insect_guard_entity","insect_guard_invert","insect_guard_temp_entity","insect_guard_temp_min","privacy_entity","privacy_invert","privacy_sun","position_privacy_sun","tilt_privacy_sun","keep_position_privacy_sun","keep_tilt_privacy_sun","position_privacy","tilt_privacy","keep_position_privacy","keep_tilt_privacy","privacy2_entity","privacy2_invert","position_privacy2","tilt_privacy2","keep_position_privacy2","keep_tilt_privacy2","reference_run","reference_run_days","reference_run_time","reference_run_weekday","reference_run_monthday","reference_run_full","keep_position_open","keep_position_closed","keep_position_sun_protect","keep_tilt_open","keep_tilt_closed","keep_tilt_sun_protect","tilt_after_position","storm_guard","storm_position","storm_tilt","automation_lock_entity",
  "tilt_enabled","tilt_open","tilt_closed","tilt_sun_protect","emergency_ignore"];

/* Vorfilterung je Feld. `classes` prüft device_class, `pattern` den
   Anzeigenamen samt Entity-ID. Beides nur zum Vorsortieren – nichts wird
   ausgeblendet, denn längst nicht jeder setzt eine device_class. */
const HINTS = {
  smoke:       {classes:["smoke","carbon_monoxide","gas","safety"], pattern:/rauch|smoke|brand|fire|melder|alarm|\bco\b|gas/i},
  window:      {classes:["window","door","opening","garage_door"], pattern:/fenster|window|t[uü]r|door|kontakt|contact|kipp|tilt/i},
  illuminance: {classes:["illuminance"], pattern:/illumin|lux|helligkeit|brightness|einstrahl|radiation|solar|\blx\b/i},
  temperature: {classes:["temperature"], pattern:/temp|grad|celsius/i},
  workday:     {classes:[], pattern:/workday|arbeitstag|werktag|feiertag|holiday/i},
  condition:   {classes:["illuminance","temperature","irradiance","power"],
                pattern:/illumin|lux|helligkeit|brightness|einstrahl|radiation|solar|temp|\blx\b/i},
};

/* In der Home-Assistant-App für macOS (Mac Catalyst) sind native Formular-
   Popups defekt: <input type="time"> beendet die App (UIPickerView ist im
   Mac-Idiom nicht unterstützt), und <select>-Dropdowns öffnen sich gar nicht
   erst – man sieht nur die Pfeile. Auf dieser Plattform werden deshalb
   eigene Bedienelemente aus reinem HTML gerendert. iPhone, iPad, Android und
   normale Browser sind nicht betroffen und behalten die nativen Elemente.
   Erkennung: Companion-App + macOS + keine Touch-Punkte. Ein iPad meldet
   maxTouchPoints > 0 und bleibt damit bei den nativen Elementen. */
const NATIVE_PICKERS_BROKEN = (() => {
  try {
    const inApp = !!(window.webkit?.messageHandlers?.externalBus || window.externalApp);
    if (!inApp) return false;
    const plat = navigator.platform || navigator.userAgent || "";
    return /Mac/i.test(plat) && (navigator.maxTouchPoints || 0) === 0;
  } catch (_) {
    return false;
  }
})();

/* ─── i18n ─── */
/* Schieber, der durch null geht (Sonnenoffset -60…+60): ein Strich markiert
   die Null, sonst sieht man nicht, ob +3 oder -3 eingestellt ist (Tristan).
   Die Daumenbreite (16 px) steckt in der Rechnung, damit der Strich unter dem
   Daumen steht, wenn der Wert 0 ist. */
const zeroMarked=(min,max,input)=>min<0&&max>0
  ?html`<span class="zero-rng" style="--z:${(-min)/(max-min)}">${input}</span>`
  :input;

const I18N = {
de:{
  wiz_again:"Bereich mit Assistent anlegen",wiz_intro_again:"In drei Schritten: Bereich, Zeiten, Rollläden. Bereits eingerichtete Rollläden stehen nicht zur Wahl.",wiz_covers_all_done:"Alle Rollläden aus Home Assistant sind schon eingerichtet.",
  f_no_down_latest:"Spätestens schließen um",f_no_down_latest_hint:"Dann schließt der Bereich trotzdem, auch wenn die Bedingung noch zutrifft – falls ein Präsenzmelder hängt oder jemand auf dem Sofa einschläft. Nach Mitternacht möglich (z. B. 00:30). Leer: keine Grenze.",
  sec_nodown:"Noch nicht schließen",sec_nodown_sub:"Anwesenheit, Fernseher – die Abendfahrt wartet",f_no_down_cond:"Nicht schließen, solange",f_no_down_hint:"Solange das zutrifft, wartet die Abendfahrt dieses Bereichs, z. B. ein Präsenzmelder im Wohnzimmer. Danach wird sie nachgeholt, solange die Nacht läuft. Gilt für Zeit, Sonne und Helligkeit; Handfahrten und Dienste bleiben frei. Nicht eingetragen oder Sensor nicht lesbar heißt: schließen.",f_no_down_delay:"Nachlaufzeit",f_no_down_delay_hint:"So lange muss die Bedingung vorbei sein, bevor geschlossen wird – etwa fünf Minuten leerer Raum. Kommt jemand zurück, beginnt die Zeit von vorn.",
  f_window_none:"Ohne Fensterkontakt gibt es hier keine Fenstereinstellungen. Wähle oben einen Kontakt, um Lüftungsposition, Aussperrschutz und Nachholen einzustellen.",f_privacy_tv:"Auch ein Fernseher (media_player) geht: Abspielen, Pause und Leerlauf zählen als an.",f_privacy_keep_hint:"Für Blendschutz am Fernseher: Ohne Sonne bleibt der Rollladen, wo er ist. Erst wenn die Sonne vor dem Fenster steht, fährt er auf die Position bei Sonne und danach zurück.",f_notify_add:"+ Empfänger hinzufügen",f_copy_pick_area:"– Bereich wählen –",f_copy_hint_area:"Kopiert Modus, Zeiten, Beschattung, Bedingungen und alle übrigen Einstellungen. Name, ID und das Licht der Folgeaktion bleiben unverändert; welche Rollläden zum Bereich gehören, ändert sich nicht.",
  f_emg_autoreset:"Automatisch quittieren",f_emg_autoreset_hint:"Sobald alle Auslöser wieder zurückgesetzt sind, wird die Notfallöffnung von selbst quittiert. Gilt nur, wenn Melder sie ausgelöst haben – wer sie selbst per Dienst, Schalter oder Panel ausgelöst hat, quittiert auch selbst. Ein ausgefallener Melder zählt nicht als zurückgesetzt.",f_emg_entities_hint:"Zum Quittieren von Hand gibt es den Schalter „Shutter Pilot Notfallöffnung ausgelöst“ und den Button „Shutter Pilot Notfallöffnung quittieren“. Beide lassen sich in ein Dashboard einbinden.",
  sec_notify:"Benachrichtigungen",sec_notify_sub:"Meldungen aufs Handy, z. B. über die Companion App",f_notify_intro:"Shutter Pilot schickt eine Nachricht, wenn etwas nicht klappt. Empfänger sind Benachrichtigungsdienste von Home Assistant; für die Companion App heißen sie notify.mobile_app_….",f_notify_enabled:"Benachrichtigungen senden",f_notify_enabled_hint:"Wirkt sofort, ohne Speichern. Auch als Schalter switch.shutter_pilot_benachrichtigungen fürs Dashboard und für Automationen.",f_notify_targets:"Empfänger",f_notify_none:"Kein Benachrichtigungsdienst gefunden. Installiere die Companion App auf dem Handy und melde sie in Home Assistant an.",f_notify_occasions:"Anlässe",f_notify_failed:"Fahrt fehlgeschlagen",f_notify_failed_hint:"Braucht „Fahrten überprüfen“ und einen Rollladen, der seine Position meldet. Ein blind fahrender Antrieb kann keinen Fehler melden.",f_notify_weather:"Schutzfahrt bei Wind, Regen oder Frost",f_notify_emergency:"Notfallöffnung",f_notify_sensor:"Schutzsensor liefert keinen Wert",f_notify_quiet_from:"Ruhezeit ab",f_notify_quiet_to:"Ruhezeit bis",f_notify_quiet_hint:"In dieser Zeit wird nichts geschickt, außer bei der Notfallöffnung. Leer = keine Ruhezeit.",f_notify_throttle:"Je Rollladen und Anlass höchstens eine Nachricht pro Stunde.",btn_notify_test:"Testnachricht senden",notify_test_sent:"Gesendet an {n} Empfänger.",notify_test_none:"Nichts gesendet – erst einen Empfänger wählen.",
  sec_advent:"Adventszeit",sec_advent_sub:"Abends erst teilweise, später ganz zu – für die Fensterdeko",f_advent_intro:"Vom 1. Advent bis Heilige Drei Könige fahren die beteiligten Rollläden abends nur auf ihre Adventsstellung (oder gar nicht) und schließen erst später ganz. Frostschutz geht vor, eine Handfahrt am Abend gilt bis morgen.",f_advent_enable:"Adventszeit für diesen Bereich",f_advent_from:"Beginn (TT.MM.)",f_advent_first:"leer = 1. Advent",f_advent_to:"Ende (TT.MM.)",f_advent_evening:"Abends",f_advent_ev_pos:"auf die Adventsstellung der Rollläden fahren",f_advent_ev_stay:"gar nicht fahren, offen lassen",f_advent_time:"Ganz schließen um",f_advent_time_we:"Ganz schließen am Wochenende um (leer = wie unter der Woche)",f_advent_entity:"Oder sofort ganz schließen, wenn diese Entität an ist",f_advent_invert:"Umkehren: schließen, wenn sie ausgeht (z. B. Lichterkette)",f_advent_no_trigger:"Ohne Uhrzeit und ohne Entität bleiben die Rollläden die ganze Nacht auf der Adventsstellung.",f_advent_shutters_hint:"Welche Rollläden mitmachen und wie weit sie abends fahren, stellst du am Rollladen ein.",f_advent_shutter:"Nimmt an der Adventszeit teil",f_advent_shutter_hint:"Abends nur auf die Adventsstellung, ganz zu erst zur Zeit des Bereichs.",f_advent_area_off:"Im Bereich fürs Runterfahren ist die Adventszeit nicht eingeschaltet – so passiert nichts.",f_advent_pos:"Adventsstellung",f_advent_tilt:"Lamellen in der Adventsstellung",f_md_invalid:"Bitte als TT.MM. eingeben, z. B. 06.01.",dash_advent_late:"ganz zu um",dash_advent_trigger:"oder per",dash_advent_done:"jetzt ganz zu",
  sec_emergency:"Notfallöffnung",sec_emergency_sub:"ein Alarm öffnet alle Rollläden",f_emg_intro:"Meldet einer dieser Auslöser (z. B. ein Rauchmelder) „an“, öffnet Shutter Pilot sofort alle Rollläden – auch von Hand zugefahrene – und startet für sie keine automatische Fahrt mehr, bis du quittierst. Von Hand bleibt alles möglich. Markisen und Dachfenster nehmen nicht teil. Das ersetzt keine zertifizierte Brandschutzlösung.",f_emg_entity:"Auslöser {n}",f_emg_resume:"Nach dem Quittieren Automatik wieder übernehmen",f_emg_resume_hint:"Aus: Nach dem Quittieren wird nichts nachgeholt, die nächste planmäßige Fahrt gilt. An: Die Rollläden fahren sofort dorthin, wo die Automatik sie jetzt haben will (wie der Dienst „Automatik wieder übernehmen“).",btn_emg_test:"Notfallöffnung jetzt testen",f_emg_test_hint:"Löst die Notfallöffnung wirklich aus: alle Rollläden fahren auf. Danach im Kopfbereich quittieren. Gilt für die gespeicherten Einstellungen – erst speichern.",f_emg_test_confirm:"Alle Rollläden fahren jetzt wirklich auf. Fortfahren?",emg_banner_title:"Notfallöffnung aktiv",emg_banner_since:"seit {t} – Automatik der Rollläden angehalten",emg_banner_trigger:"Ausgelöst durch: {s}",emg_btn_reset:"Quittieren",emg_reset_blocked:"Ein Auslöser meldet noch: {s}. Trotzdem quittieren?",f_emg_ignore:"Notfallöffnung ignorieren",f_emg_ignore_hint:"Aus (Vorgabe): Bei einer Notfallöffnung fährt dieser Rollladen auf und seine Automatik ruht. An: Er bleibt bei seiner Automatik, als gäbe es keinen Notfall.",
  f_copy_pick_window:"– Dachfenster wählen –",
  f_copy_hint_window:"Kopiert Stellungen, Bedingungen, den Bereich und den Regen-, Wind- und Frostschutz. Fenster-Entität und Name bleiben unverändert.",
  tab_windows:"Dachfenster",
  add_window:"Dachfenster hinzufügen",
  edit_window:"Dachfenster bearbeiten",
  empty_windows_list:"Noch kein Dachfenster angelegt.",
  f_cover_window:"Fenster-Entität",
  sec_window:"Grunddaten",
  sec_window_sub:"Entität, Name, Bereich",
  sec_window_pos:"Stellungen",
  sec_window_pos_sub:"geschlossen, Lüftungsweite, ganz offen",
  f_pos_window_closed:"Geschlossen",
  f_pos_window_closed_hint:"Die sichere Stellung. Dorthin fährt der Schutz bei Regen, Wind oder Frost.",
  f_pos_window_vent:"Lüftungsstellung",
  f_pos_window_vent_hint:"So weit öffnet das Fenster, solange die Bedingungen des Bereichs zutreffen.",
  f_pos_window_open:"Ganz offen",
  f_pos_window_open_hint:"Nur für den Auf-Knopf von Hand. Die Automatik fährt die Lüftungsstellung.",
  f_window_auto:"Automatik für dieses Dachfenster",
  f_window_auto_hint:"Aus heisst: nur von Hand. Der Schutz gilt trotzdem.",
  sec_window_guard:"Regen-, Wind- und Frostschutz",
  sec_window_guard_sub:"schliesst das Fenster, wenn es sein muss",
  f_window_guard_intro:"Der Schutz schliesst das Fenster sofort und hält es die eingestellte Sperrzeit zu. Die Sensoren stehen unter Einstellungen; nur der Wind lässt sich je Fenster überschreiben.",
  f_window_safety_hint:"⚠️ Verlass dich nicht allein darauf: zwischen dem ersten Tropfen und dem geschlossenen Fenster liegen Wetterstation, Home Assistant und die Laufzeit des Motors. Ein Regensensor am Fenster selbst schliesst ohne diese Kette.",
  sec_window_sun:"Wann geöffnet wird",
  sec_window_sun_sub:"Bedingungen, Zeitfenster",
  f_window_cond_hint:"Ohne Bedingung öffnet das Fenster nie von selbst. Üblich ist die Innentemperatur; Höhe und Richtung der Sonne lassen sich abschalten.",
  f_convert_to_window:"Als Dachfenster übernehmen",
  f_bound_none:"keine Grenze – zum Festlegen tippen",
  f_bounds_title:"Frühestens / spätestens",
  f_bounds_hint:"Klemmt den aus dem Sonnenstand berechneten Zeitpunkt in ein Uhrzeitfenster. Beispiel: nach Sonnenstand fahren, aber nie vor 7:30 und nie nach 9:00. Leer heisst keine Grenze.",
  f_bounds_we_hint:"Wochenende – leer bedeutet, dass der Wochentagswert gilt.",
  f_earliest_up:"Hoch frühestens",
  f_latest_up:"Hoch spätestens",
  f_earliest_down:"Runter frühestens",
  f_latest_down:"Runter spätestens",
  f_we_earliest_up:"WE Hoch frühestens",
  f_we_latest_up:"WE Hoch spätestens",
  f_we_earliest_down:"WE Runter frühestens",
  f_we_latest_down:"WE Runter spätestens",
  f_shutter_cond_hint:"Eigene Bedingungen nur für dieses Fenster, etwa ein Helligkeitssensor direkt am Fenster oder die Raumtemperatur. Leer lassen heisst: die Bedingung des Bereichs gilt.",
  sec_verify:"Fahrten überprüfen",
  sec_verify_sub:"für Rollläden, die Befehle verlieren",
  f_verify_hint:"Prüft nach jeder automatischen Fahrt, ob die Position tatsächlich erreicht wurde, und wiederholt den Befehl sonst. Sinnvoll bei Funk-Rollläden, bei denen gelegentlich ein Befehl verlorengeht.",
  f_verify_enabled:"Fahrten überprüfen",
  f_verify_after:"Prüfen nach",
  f_verify_tolerance:"Erlaubte Abweichung",
  f_verify_retries:"Wiederholungen",
  f_verify_event_hint:"Schlägt es endgültig fehl, wird der gespeicherte Wert korrigiert und das Ereignis shutter_pilot_cover_failed gefeuert.",
  tab_settings:"Einstellungen",
  sec_weather:"Wetter",
  sec_weather_sub:"Grundlage für Beschattungsbedingungen",
  f_weather_entity:"Wetter-Entität",
  f_weather_hint:"Optional. Ist sie gesetzt, holt Shutter Pilot die Tagesvorhersage selbst ab und stellt daraus zwei Sensoren bereit, die du unten bei den Bedingungen auswählen kannst.",
  f_weather_sensors_hint:"Verfügbar als: Vorhersage Höchsttemperatur und Vorhersage Wetterlage.",
  w_temp_max:"Höchsttemperatur heute",
  w_condition:"Wetterlage heute",
  w_updated:"Zuletzt abgerufen",
  f_sun_cond_n:"Bedingung {n} (optional)",
  f_sun_cond_states:"Erlaubte Zustände",
  f_sun_cond_states_hint:"Beschattet wird nur, wenn der Sensor einen der ausgewählten Zustände meldet.",
  f_season:"Beschattungszeitraum",
  f_season_all:"ganzjährig",
  f_season_hint:"Nur in diesen Monaten beschatten. Zeiträume über den Jahreswechsel sind möglich, z. B. Oktober bis März.",
  sec_altclose:"Abweichendes Schliessen",
  sec_altclose_sub:"z. B. abends bei Hitze nur teilweise",
  f_close_cond:"Bedingung (optional)",
  f_close_cond_hint:"Ist diese Bedingung abends erfüllt, schliessen Rollläden mit hinterlegter Teilposition nur so weit statt ganz.",
  f_pos_closed_alt:"Abweichende Schliessposition nutzen",
  f_pos_closed_alt_val:"Teilweise geschlossen",
  f_pos_closed_alt_hint:"Greift nur, wenn im Bereich eine Schliessbedingung hinterlegt ist und diese zutrifft.",
  sec_shutter_sun:"Sonnenschutz",
  sec_shutter_sun_sub:"nur nötig bei abweichender Fensterrichtung",
  f_geo_override:"Eigene Ausrichtung für diesen Rollladen",
  f_geo_override_hint:"Normalerweise gelten die Werte des Bereichs. Aktiviere das nur, wenn dieses Fenster in eine andere Richtung zeigt als die übrigen im Bereich.",
  month_1:"Januar",
  month_2:"Februar",
  month_3:"März",
  month_4:"April",
  month_5:"Mai",
  month_6:"Juni",
  month_7:"Juli",
  month_8:"August",
  month_9:"September",
  month_10:"Oktober",
  month_11:"November",
  month_12:"Dezember",
  sec_basics:"Grunddaten",sec_basics_sub:"Name, Modus, Abstand zwischen den Fahrten",sec_calendar_sub:"Feiertage, Zufallsversatz, manuelle Übersteuerung",sec_sunprotect_sub:"Sonnenhöhe, Richtung, Bedingungen",sec_shutter_sub:"Entität, Name, Automatik",sec_positions_sub:"offen, geschlossen, Sonnenschutz, Frost",
  sec_schedule:"Zeitplan",
  sec_schedule_time:"nach Uhrzeit",
  sec_schedule_brightness:"nach Helligkeit",
  sec_schedule_sun:"nach Sonnenstand",
  sec_calendar:"Kalender & manuelle Bedienung",
  sec_sunprotect:"Sonnenschutz",
  sec_light:"Licht",
  sec_light_sub:"beim Schliessen einschalten",
  sec_shutter:"Rollladen",
  sec_areas:"Bereiche",
  sec_areas_sub:"welcher Bereich steuert hoch bzw. runter",
  sec_positions:"Positionen",
  sec_window:"Fenster & Lüftung",
  sec_window_sub:"Kontakte, Lüftungsposition, Aussperrschutz",
  sec_slats:"Lamellen",
  sec_storm:"Windschutz Raffstore",sec_storm_sub:"fährt bei Sturm hoch und hält still",f_storm_guard:"Windschutz für diesen Raffstore",f_storm_guard_hint:"Aus: wie bisher. An: Bei Wind fährt er sofort auf die Sturmposition und führt keine automatische Fahrt aus (Zeit, Helligkeit, Beschattung), solange der Sturm anhält. Von Hand bleibt alles möglich. Nach dem Sturm wird nur die Sperre aufgehoben, nichts nachgeholt. Der Schutz gilt auch bei ausgeschalteter Automatik.",f_storm_position:"Sturmposition",f_storm_tilt:"Lamellen bei Sturm",f_guard_rwind:"Wind-Sensor Raffstore",f_guard_lockout_hint_rwind:"Nach dem letzten Alarm bleibt der Raffstore noch so lange gesperrt. Jeder neue Alarm startet die Zeit von vorn.",sec_rwind:"Wind-Sensor für Raffstores",sec_rwind_sub:"getrennt von den Markisen",f_rwind_intro:"Ein Windgeschwindigkeits-Sensor mit eigener Schwelle oder ein Alarm-Binärsensor (on = Sturm), zum Beispiel von der Wetterstation. Gilt für alle Raffstores mit Windschutz, die keinen eigenen Sensor eingetragen haben. Die Markisen-Einstellungen bleiben unberührt.",f_lock_entity:"Sperr-Entität",f_lock_entity_hint:"Solange sie on ist, sendet Shutter Pilot diesem Cover nichts Automatisches, zum Beispiel bei einem Windalarm am Aktor oder beim Fensterputzen. Von Hand fahren geht weiter. Nach dem Aufheben wird nichts nachgeholt; die nächste planmäßige Fahrt gilt.",
  f_keep_position:"Höhe unverändert lassen",f_keep_position_on:"Die Höhe bleibt, wo sie ist – es werden nur die Lamellen gefahren.",f_keep_tilt:"Lamellen unverändert lassen",f_keep_tilt_on:"Die Lamellen bleiben, wie sie sind – es wird nur die Höhe gefahren.",f_tilt_after_position:"Lamellen erst nach erreichter Höhe senden",f_tilt_after_position_hint:"Viele KNX-Aktoren setzen den Winkel nach einer Höhenfahrt zurück. Mit diesem Haken wartet Shutter Pilot, bis die Höhe erreicht ist, und sendet den Lamellenwinkel dann. Nach spätestens drei Minuten wird er in jedem Fall gesendet.",
  btn_reorder:"Reihenfolge ändern",btn_reorder_done:"Fertig",reorder_hint:"Die Rollläden fahren von oben nach unten, mit der Verzögerung des Bereichs dazwischen. Mit den Pfeilen verschieben; gespeichert wird nach ein paar Sekunden.",btn_move_up:"Nach oben",btn_move_down:"Nach unten",f_guard_no_threshold:"Es ist kein Schwellwert eingetragen. Ohne Schwelle gilt der Sensor als Gefahr: Die Markise bleibt eingefahren.",f_guard_wrong_way:"Die beiden Werte passen nicht zusammen: Der zweite ist der Aufhebepunkt und muss auf der sicheren Seite des ersten liegen. Prüfe auch das Häkchen Bedeutung umkehren: Bei einer Temperatur, die zu kalt ist, muss es gesetzt sein.",
  sec_slats_sub:"nur für Jalousien und Raffstores",
  ent_matching:"Passende",
  ent_others:"Alle weiteren",
  ent_more:"… und {n} weitere – bitte Suche verfeinern",
  clear:"Auswahl löschen",
  menu:"Menü",
  admin_only:"Konfiguration ist Administratoren vorbehalten.",
  f_shutter_auto:"Automatik aktiv",
  f_shutter_auto_hint:"Aus: Dieser Rollladen wird von keiner Automatik mehr gefahren – weder nach Zeit noch nach Helligkeit, Sonnenstand oder Fensterkontakt. Von Hand und über die Knöpfe im Dashboard fährt er weiterhin. Gedacht für einen defekten Rollladen, ohne seine Einstellungen zu verlieren.",
  dash_shutter_auto_off:"Automatik aus",
  btn_vent:"Lüften",
  f_window_tilt_sensor:"Zusätzlicher Sensor für „gekippt“ (optional)",
  f_window_tilt_sensor_hint:"Nur nötig, wenn dein Fenster zwei getrennte Entitäten hat: eine für „offen“ und eine für „gekippt“. Bei einem Kontakt mit drei Zuständen bleibt dieses Feld leer.",
  f_sun_cond_title:"Zusätzliche Bedingungen",
  f_sun_cond_hint:"Beschattet nur, wenn diese Bedingungen erfüllt sind – z. B. wirklich Sonne oder wirklich warm. Leer lassen heisst: keine Bedingung.",
  f_sun_cond_a:"Bedingung 1 (optional)",
  f_sun_cond_b:"Bedingung 2 (optional)",
  f_sun_cond_on:"Beschatten ab",
  f_sun_cond_off:"Aufheben unter",
  f_cond_on:"Trifft zu ab",
  f_cond_off:"Aufheben unter",
  f_cond_num_hint:"„Aufheben unter“ darf niedriger sein als „Trifft zu ab“ – der Abstand verhindert Flattern, wenn der Wert um die Schwelle pendelt. Leer = gleicher Wert.",
  f_close_cond_both_hint:"Sind beide Bedingungen eingetragen, muss abends auch beides zutreffen.",
  f_sun_cond_num_hint:"„Aufheben unter“ darf niedriger sein als „Beschatten ab“ – der Abstand verhindert Flattern bei durchziehenden Wolken. Leer = gleicher Wert.",
  f_sun_cond_wrong_way:"Die beiden Werte stehen verkehrt herum. Das ist ein Einschaltpunkt mit einem Aufhebepunkt DARUNTER, kein Bereich von–bis. So wie es dasteht, wird der zweite Wert verworfen und die Bedingung ist praktisch immer erfüllt. Für einen Bereich von Himmelsrichtungen gibt es „Nur bei passender Fensterrichtung“.",
  f_geo_override_values_hint:"Diese beiden Werte gelten jetzt statt derer des Bereichs – auch wenn du sie nicht anfasst.",
  sec_export:"Einstellungen exportieren",
  sec_export_sub:"für Fehlerberichte im Forum",
  f_export_hint:"Erzeugt einen Bericht mit allen Einstellungen, den aktuellen Sensorwerten und der Beschattungs-Entscheidung von genau jetzt – je Rollladen mit Begründung. Den Text ins Forum stellen, dann muss niemand raten, was eingestellt ist. Enthalten sind nur Shutter Pilots eigene Einstellungen und die Namen der von dir gewählten Entitäten, keine Zugangsdaten und kein Standort.",
  btn_export:"Bericht erzeugen",
  btn_export_copy:"Kopieren",
  btn_export_copied:"Kopiert ✓",
  btn_export_download:"Herunterladen",
  f_sun_cond_bin_hint:"Schalter oder Binärsensor: erfüllt, solange er „an“ ist – keine Schwellen nötig.",
  f_cond_invert_label:"Bedeutung umkehren",
  f_cond_invert_hint:"Ankreuzen, wenn dieser Sensor das Gegenteil meldet – z. B. wenn „aus“ hier eigentlich Regen oder Kälte bedeutet.",
  filter_entity:"Suchen…",no_match:"Kein Treffer",
  entity_missing:"Entität nicht gefunden – sie wurde umbenannt oder ist nicht verfügbar.",
  own_entity_warn:"Das ist ein Schalter bzw. Sensor von Shutter Pilot selbst – er zeigt an, was die Automatik gerade entschieden hat. Als Messwert gelesen entsteht daraus eine Rückkopplung (ein Auto-Schalter meldet dauerhaft „an\", also gälte dauerhaft Sturm). Hier gehört der echte Sensor hin.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sondertage-Sensor (optional)",
  f_workday_hint:"Ein Binärsensor, der an normalen Tagen „an\" meldet. Bei „aus\" gilt der Wochenend-Zeitplan – damit lassen sich Feiertage, Urlaub, Schichtdienst und **Schulferien** abbilden. Beispiel: Ferien-Sensor „an\" = Schule; „Hoch Wochenende\" auf 09:00 stellen und „Runter Wochenende\" leer lassen, dann bleibt der Rollladen in den Ferien bis neun unten. Ohne Sensor zählen Samstag und Sonntag.",
  f_random_offset:"Zufalls-Offset (Anwesenheitssimulation)",
  f_random_offset_hint:"Verschiebt die Fahrzeiten täglich zufällig um bis zu ± diesen Wert. 0 = aus.",
  f_manual_override:"Manuelle Position",
  f_manual_override_hint:"Wie lange eine von Hand gesetzte Position die Automatik blockiert.",
  f_override_never:"Bis zur nächsten Schließfahrt",
  f_override_daily:"Nur am selben Tag",
  f_override_next_action:"Automatik hat Vorrang",
  f_azimuth:"Nur bei passender Fensterrichtung",
  f_azimuth_hint:"Beschattet nur, wenn die Sonne wirklich vor den Fenstern steht. Ohne diese Option wird auch morgens beschattet, wenn die Sonne hinter dem Haus steht.",
  f_azimuth_preset:"Himmelsrichtung",
  f_azimuth_min:"Azimut von",
  f_azimuth_max:"Azimut bis",
  compass_north:"Nord",
  compass_east:"Ost",
  compass_south:"Süd",
  compass_west:"West",
  f_tilt:"Lamellen steuern (Jalousie/Raffstore)",
  f_tilt_hint:"Zusätzlich zur Höhe wird der Lamellenwinkel gesetzt.",
  f_tilt_unsupported:"Diese Entität meldet keine Lamellen-Unterstützung – die Einstellung wird ignoriert.",
  f_tilt_open:"Lamellen Offen",
  f_tilt_closed:"Lamellen Geschlossen",
  f_tilt_sun:"Lamellen Sonnenschutz",
  sun_prot_direction:"Fensterrichtung",
  sun_azimuth:"Sonnen-Azimut",
  sun_prot_wrong_dir:"Sonne steht nicht vor den Fenstern",
  tab_dashboard:"Dashboard",tab_areas:"Bereiche",tab_shutters:"Rollläden",
  subtitle:"{a} Bereiche, {s} Rollläden",
  loading:"Laden…",
  mode_time:"Zeit",mode_brightness:"Helligkeit",mode_sun:"Sonnenstand",mode_none:"Kein Zeitplan",
  mode_none_hint:"Der Bereich fährt weder nach Uhrzeit noch nach Helligkeit oder Sonnenstand – es gelten nur Beschattung und Lüften. Die Automatik des Bereichs muss dafür eingeschaltet bleiben. Am Ende des Beschattungstags wird immer geöffnet, sonst bliebe der Rollladen auf Beschattungshöhe stehen.",
  f_needs_schedule:"Ohne Steuerungsmodus wirkt das hier nicht: es gibt keine Fahrt nach oben oder unten, an die es sich hängen könnte. Die Werte bleiben gespeichert und gelten wieder, sobald ein Modus gewählt ist.",
  shutter_s:"Rollladen",no_shutters:"Keine Rollläden",
  auto:"Automatik",
  btn_up:"Hoch",btn_stop:"Stop",btn_down:"Runter",btn_sun:"Sonnenschutz",
  btn_add:"hinzufügen",btn_save:"Speichern",btn_cancel:"Abbrechen",
  empty_areas:"Keine Bereiche konfiguriert. Wechsle zum Tab \"Bereiche\".",
  empty_areas_list:"Noch keine Bereiche angelegt.",
  empty_shutters_list:"Noch keine Rollläden angelegt.",
  add_area:"Bereich hinzufügen",edit_area:"Bereich bearbeiten",
  add_shutter:"Rollladen hinzufügen",edit_shutter:"Rollladen bearbeiten",
  col_name:"Name",col_id:"ID",col_mode:"Modus",col_shutters:"Rollläden",
  col_cover:"Cover-Entity",col_area_up:"Bereich Hoch",col_area_down:"Bereich Runter",col_window:"Fenster",
  f_name:"Name",f_mode:"Steuerungsmodus",
  f_drive_delay:"Verzögerung zwischen Rollläden (Sek.)",
  f_sun_protect:"Sonnenschutz aktivieren",f_elev_thresh:"Elevation-Schwellwert (°)",
  f_elev_min:"Sonnenschutz ab Elevation (°)",
  f_elev_enabled:"Sonnenhöhe prüfen",
  f_elev_enabled_hint:"Aus: die Sonnenhöhe spielt keine Rolle, es entscheiden allein die Bedingungen. Sinnvoll, wenn ein Helligkeitssensor am Fenster hängt – der misst die Sonne bereits.",
  f_temp_sensor:"Raumtemperatur (nur Anzeige, optional)",
  f_temp_sensor_hint:"Wird auf der Karte im Dashboard angezeigt und entscheidet nichts. Als Bedingung gehört ein Temperatursensor unter „Sonnenschutz“ oder „Abweichendes Schliessen“.",
  dash_room_temp:"Raumtemperatur",f_elev_max:"Sonnenschutz bis Elevation (°)",
  master_switch:"System aktiv",
  sun_prot_active:"Sonnenschutz aktiv",sun_prot_inactive:"Sonnenschutz inaktiv",
  sun_prot_range:"Elevation-Bereich",
  sun_prot_cond_pending:"Sonnenhöhe passt – Bedingungen noch nicht erfüllt",f_sun_off_hint:"Plus verschiebt nach hinten, Minus nach vorn: −15 fährt eine Viertelstunde vor Sonnenaufgang bzw. Sonnenuntergang, +15 eine Viertelstunde danach.",btn_duplicate:"Duplizieren",copy_suffix:"(Kopie)",sun_prot_waiting:"Warte auf passende Sonnenhöhe",
  f_light_entity:"Lampe/Schalter bei Runter (optional)",f_light_brightness:"Lampe Helligkeit (%)",
  f_time_up:"Woche Hoch",f_time_down:"Woche Runter",
  f_time_we_up:"Wochenende Hoch",f_time_we_down:"Wochenende Runter",
  f_sunrise_off:"Offset Sonnenaufgang (Min.)",f_sunset_off:"Offset Sonnenuntergang (Min.)",
  sun_next_rise:"Nächster Sonnenaufgang",sun_next_set:"Nächster Sonnenuntergang",
  sun_trigger_up:"Hoch-Fahrt um",sun_trigger_down:"Runter-Fahrt um",
  f_sun_cond_add:"Zustand eintragen und Enter",f_sun_cond_add_hint:"Ein Textsensor meldet immer nur seinen aktuellen Zustand – die übrigen lassen sich hier von Hand ergänzen. Gross- und Kleinschreibung ist egal.",
  f_blind_drive:"Antrieb meldet keine Position (blind fahren)",f_blind_drive_hint:"Für einseitigen Funk wie Somfy RTS. Shutter Pilot rechnet dann mit der zuletzt gesendeten Position, statt aufzugeben – nur so funktionieren Fenstertrigger und automatisches Lüften auch bei solchen Antrieben.",
  f_copy_from:"Einstellungen übernehmen von",f_copy_pick:"– Rollladen wählen –",f_copy_btn:"Übernehmen",f_copy_hint:"Kopiert Positionen, Lamellen, Beschattung, Bedingungen, Bereiche und Fenster-Einstellungen. Cover-Entität, Name und Fenstersensoren bleiben unverändert.",
  f_sunbound_empty:"Leer = keine Grenze. Eine 0 ist eine Grenze: Fahrt erst ab Sonnenaufgang bzw. Sonnenuntergang, nie davor. Minus erlaubt früher.",f_sunbound_zero:"Eine 0 sperrt die Fahrt bis Sonnenaufgang bzw. Sonnenuntergang – kein Eintrag wäre „keine Grenze“. Soll früher gefahren werden: Feld leeren oder einen Minus-Wert eintragen.",
  f_sunbound_title:"Zusätzliche Sonnengrenzen",f_sunbound_hint:"Verhindert Fahrten am helllichten Tag, etwa wenn ein Gewitter die Helligkeit einbrechen lässt. Leer = keine Grenze.",f_b_down_sunset:"Runter frühestens X Min. vor Sonnenuntergang",f_b_up_sunrise:"Hoch frühestens X Min. vor Sonnenaufgang",
  f_blatest_title:"Feste Zeit ohne Lux-Wert",f_blatest_hint:"In der dunklen Jahreszeit wird die Lux-Schwelle manchmal nie erreicht – die Zeitfenster oben erlauben eine Fahrt nur, sie lösen keine aus. Diese Zeit fährt unabhängig vom Helligkeitswert, einmal am Tag. Wochenende leer = Wert der Woche.",f_blatest_up_enabled:"Spätestens hochfahren um",f_blatest_down_enabled:"Spätestens runterfahren um",
  f_shade_hold:"Beschattung halten (Min.)",f_shade_hold_hint:"Zieht eine Wolke durch, endet die Bedingung sofort und der Rollladen fährt auf. So lange bleibt die Beschattung trotzdem stehen. 0 = sofort auffahren.",
  sec_drive:"Fahrbefehle",sec_drive_sub:"Abstand zwischen zwei Befehlen",f_min_gap:"Mindestabstand zwischen Fahrbefehlen",f_min_gap_hint:"Funk-Empfänger (433 MHz, HmIP) verschlucken Befehle, die gleichzeitig ankommen. Die Verzögerung im Bereich hilft dort nicht: jeder Bereich fährt für sich. Hier wird jeder Fahrbefehl gedrosselt – automatisch wie von Hand. 0 = aus.",f_min_gap_off:"aus",
  f_frost_cond_sensor:"Tipp: Bei hinterlegter Wetter-Entität stellt Shutter Pilot dafür den Sensor „Shutter Pilot Vorhersage Tiefsttemperatur\" bereit.",
  sec_vent:"Automatisches Lüften",sec_vent_sub:"Auf die Lüftungsposition fahren, wenn Bedingungen erfüllt sind",f_vent_enabled:"Automatisch lüften",f_vent_hint:"Sind alle Bedingungen erfüllt, fahren die Rollläden des Bereichs auf ihre Lüftungsposition und danach wieder zurück. Ein offenes Fenster und der Sonnenschutz haben Vorrang.",f_vent_cond:"Bedingung",
  sec_frost:"Frostschutz beim Schließen",sec_frost_sub:"abends nur bis zur Frostschutz-Position schließen",f_frost_cond:"Bedingung (optional)",f_frost_cond_hint:"Ist diese Bedingung erfüllt, schließen Rollläden mit hinterlegter Frostschutz-Position (am Rollladen unter „Positionen“) abends nur so weit. So frieren die Lamellen nicht am Rahmen fest. Sonst fährt alles wie geplant. Gewinnt gegen das abweichende Schließen. Soll bei Frost gar nichts fahren, ist das die Frostsperre (Einstellungen und am Rollladen) – eine eigene Funktion.",f_pos_closed_frost:"Frostschutz-Position hinterlegen",f_pos_closed_frost_hint:"Ein Spalt bleibt offen, damit der Rollladen nicht festfriert.",f_pos_closed_frost_val:"Frostschutz-Position (abends)",f_sun_cond_on_below:"Einschalten unter",f_sun_cond_off_above:"Ausschalten über",f_sun_cond_num_inv_hint:"Der Frostschutz greift unterhalb des ersten Werts und bleibt aktiv, bis der zweite überschritten wird.",
  sun_bound_earliest:"frühestens",sun_bound_latest:"spätestens",sun_jitter:"Präsenz",
  sun_elevation:"Aktuelle Elevation",sun_offset:"Offset",
  dash_shutter_role_up:"Nur Hochfahren über diesen Bereich",
  dash_shutter_role_down:"Nur Runterfahren über diesen Bereich",
  dash_shutter_role_both:"Hoch- und Runterfahren über diesen Bereich",
  dash_current_lux:"Aktuell",
  f_brightness_sensor:"Helligkeitssensor",f_lux_up:"Lux Hoch-Schwelle",f_lux_down:"Lux Runter-Schwelle",
  f_lux_hint:"Der Schieber deckt den Feinbereich ab; im Feld daneben steht jeder Wert. Aussensensoren melden im Sommer Zehntausende Lux – dort sind ein paar hundert als Schwelle zu niedrig.",
  f_lux_hold:"Mindestdauer an der Schwelle",f_lux_hold_hint:"0 = die erste Meldung fährt. Sonst muss der Lux-Wert so viele Minuten am Stück unter der Runter- bzw. über der Hoch-Schwelle liegen. Fängt einen Ausreißer des Sensors ab (Wetterstation startet neu, Funkaussetzer meldet 0 lx) – der fuhr sonst am helllichten Tag das ganze Haus zu. 2–3 Minuten reichen.",
  f_lux_wrong_way:"Die Hoch-Schwelle sollte über der Runter-Schwelle liegen: hoch geht es oberhalb, runter unterhalb. Liegt sie darunter, gilt zwischen den beiden Werten beides gleichzeitig – überschneiden sich dann noch die Zeitfenster, pendelt der Rollladen.",
  f_w_up_from:"Woche Hoch ab",f_w_up_to:"Woche Hoch bis",f_w_down_from:"Woche Runter ab",f_w_down_to:"Woche Runter bis",
  f_we_up_from:"WE Hoch ab",f_we_up_to:"WE Hoch bis",f_we_down_from:"WE Runter ab",f_we_down_to:"WE Runter bis",
  f_cover:"Rollladen / Cover",f_cover_dup:"Diese Cover-Entität ist bereits als „{name}“ angelegt. Zweimal derselbe Rollladen in verschiedenen Bereichen fährt im Minutentakt hin und her.",f_window_sensor:"Fenster-/Türsensor (optional)",
  f_win_open:"Fenster-Status 'offen'",f_win_tilt:"Fenster-Status 'gekippt'",
  f_win_tilt_none:"Deaktiviert (kein Kipp-Status)",
  f_win_state_now:"Der Kontakt meldet gerade:",f_win_state_mismatch:"Dieser Zustand kann bei einem binary_sensor nie auftreten – der Kontakt gilt dann dauerhaft als geschlossen. Wähle „on“ oder „off“.",
  f_pos_win_open:"Position bei Fenster offen",f_pos_win_tilt:"Position bei Fenster gekippt",f_pos_win_2state:"Position bei offenem Fenster",
  f_pos_win_tilt_2state_hint:"Dein Kontakt meldet nur offen und zu – „gekippt“ kann er nicht unterscheiden. Deshalb gilt dieser eine Wert für beides. Trägst du oben einen Kipp-Zustand ein, bekommst du zwei getrennte Positionen.",
  f_lock:"Aussperrschutz (verhindert vollständiges Schließen bei offener Tür)",
  f_min_pos:"Mindest-Position wenn Tür offen",
  f_area_up:"Bereich (Hoch)",f_area_down:"Bereich (Runter)",
  f_pos_open:"Position Offen",f_pos_closed:"Position Geschlossen",f_pos_sun:"Sonnenschutz-Position",
  f_refrun:"Referenzfahrt (Raffstore)",f_refrun_hint:"In festem Abstand fährt der Rollladen nachts einmal auf die konfigurierte „auf“- und „zu“-Position und zurück, damit Position und Lamellenwinkel nicht über die Monate abdriften. Wird übersprungen (und später wiederholt), wenn Automatik aus, Sperre, Sturm, Sichtschutz oder ein offenes Fenster dagegen sprechen. Ein Testlauf geht über den Dienst „Referenzfahrt“.",f_refrun_days:"Abstand (Tage)",f_refrun_time:"Uhrzeit",f_refrun_weekday:"Wochentag",f_refrun_any:"beliebig",f_refrun_monthday:"Tag im Monat (0 = aus)",f_refrun_day_hint:"Mit Wochentag fährt er am ersten passenden Tag, nachdem der Abstand um ist. Mit Tag im Monat einmal im Monat an diesem Tag (31 = letzter Tag des Monats); der Abstand gilt dann nicht.",f_refrun_full:"Bis zu den echten Endanschlägen fahren",f_refrun_full_hint:"Statt der eigenen „auf“- und „zu“-Position ganz nach oben (100 %) und ganz nach unten (0 %), bei umgekehrter Skala andersherum.",f_open2:"Zweite Öffnungsstufe (später ganz hochfahren)",f_open2_hint:"Die normale Hochfahrt bleibt wie eingestellt (z. B. nur die Lamellen öffnen, Höhe unverändert). Ab der Uhrzeit hier und wenn die Bedingung gilt, fährt der Rollladen einmal am Tag in die zweite Stellung. Nur nach einer wirklich erfolgten Morgenfahrt, nicht nach Handfahrt, bei offenem Fenster, Sichtschutz oder Beschattung.",f_open2_time:"Uhrzeit",f_open2_entity:"Bedingung (leer = keine)",f_open2_pos:"Position (zweite Stufe)",f_open2_tilt:"Lamellen (zweite Stufe)",f_close2:"Zweite Schließstufe (später in eine Nachtstellung)",f_close2_hint:"Die normale Abendfahrt bleibt wie eingestellt (z. B. Höhe 0, Lamellen 80). Wenn es draußen ganz dunkel ist – oder ab der Uhrzeit, oder wenn die Bedingung gilt; was gesetzt ist, muss alles zutreffen –, fährt der Rollladen einmal je Nacht in die zweite Stellung. Nur nach einer Abendfahrt, die wirklich auf die normale Schließposition gefahren ist (nicht bei lauem Abend oder Frost), und nicht nach Handfahrt, bei offenem Fenster, Sichtschutz oder Sperre.",f_close2_lux_entity:"Helligkeitssensor (leer = keiner)",f_close2_lux:"Dunkel bei höchstens (lx)",f_close2_minutes:"So lange dunkel",f_close2_time:"Frühestens ab (leer = jederzeit)",f_close2_no_trigger:"Ohne Helligkeitssensor, Uhrzeit oder Bedingung fährt die zweite Schließstufe nie.",f_close2_pos:"Position (zweite Schließstufe)",f_close2_tilt:"Lamellen (zweite Schließstufe)",f_pos_open_frost:"Frostschutz-Position beim Öffnen hinterlegen",f_pos_open_frost_hint:"Bei Frost fährt der Rollladen morgens nur bis zu dieser Position statt ganz in den Kasten, wo er bei Schnee festfrieren kann. Es gilt dieselbe Frost-Bedingung wie beim Schließen, und zwar die des Bereichs, der den Rollladen hochfährt.",f_pos_open_frost_val:"Frostschutz-Position (morgens)",f_insect:"Insektenschutz (einmal am Tag kurz ganz hoch)",f_insect_hint:"Gegen Wespennester im Kasten: einmal am Tag im Zeitfenster fährt der Rollladen bis zum oberen Anschlag und gleich wieder zurück, Lamellen eingeschlossen – auch aus der Beschattung. Entfällt, wenn er an dem Tag ohnehin ganz oben war, und wartet bei offenem Fenster, Sichtschutz, Sperre, Sturm, Frost oder ausgeschalteter Automatik.",f_insect_from:"Frühestens ab",f_insect_to:"Spätestens bis",f_insect_temp_entity:"Temperatursensor (leer = keiner)",f_insect_temp_min:"Erst ab (°C)",f_insect_entity:"Bedingung, z. B. niemand zu Hause (leer = keine)",f_privacy_sun:"Zweite Stellung, wenn die Sonne vor dem Fenster steht",f_privacy_sun_hint:"Nimmt Sonnenhöhe und Himmelsrichtung der Beschattung dieses Bereichs. Steht die Sonne vor dem Fenster (Blendung auf dem Fernseher), fährt der Sichtschutz diese zweite Stellung statt der ersten und wechselt zurück, wenn sie weiterzieht.",f_privacy_sun_pos:"Position bei Sonne",f_privacy_sun_tilt:"Lamellen bei Sonne",btn_tilt_less:"Lamellen −10 %",btn_tilt_more:"Lamellen +10 %",
  f_insect_invert:"Bedeutung umkehren: fahren, wenn die Bedingung „aus“ ist",
  f_privacy_entity:"Sichtschutz-Entität",f_privacy_hint:"Solange diese Entität „an“ ist (Badbelegung, Licht), steht der Rollladen auf der Sichtschutz-Position. Das hat Vorrang vor Morgenfahrt, Beschattung und Lüften; das Zufahren am Abend läuft weiter. Danach fährt er zurück oder holt die ausgefallene Morgenfahrt nach.",f_privacy_invert:"Bedeutung umkehren (aktiv, wenn „aus“)",f_privacy_pos:"Sichtschutz-Position",f_privacy_tilt:"Sichtschutz-Lamellen",
  f_privacy2_entity:"Zweite Sichtschutz-Entität (Vorrang)",f_privacy2_hint:"Optional, z. B. Baden oder Duschen. Solange sie „an“ ist, gilt diese Stellung statt der ersten. Geht sie aus und die erste ist noch an, gilt wieder die erste.",f_privacy2_pos:"Position der zweiten Stufe",f_privacy2_tilt:"Lamellen der zweiten Stufe",
  f_sp_lvl_title:"Beschattungsstufen",f_sp_lvl_hint:"Bis zu drei weitere Stufen über der normalen Beschattung, jede mit eigener Bedingung (z. B. Helligkeit 2.000 / 4.000 / 6.000 lx). Die höchste zutreffende Stufe gewinnt, auch gegen die zweite Position. Position und Lamellen stellst du je Rollladen ein; eine Stufe ohne Eintrag am Rollladen wird für ihn übersprungen.",f_sp_lvl_cond:"Bedingung Stufe",f_sp_lvl_hold:"Haltezeit der Stufen (min.)",f_shade_pause:"Nach einer Handfahrt pausieren",f_shade_pause_hint:"Verstellst du Höhe oder Lamellen von Hand, während die Sonne vor dem Fenster steht, lässt die Beschattung diesen Rollladen in Ruhe, bis die Sonne das Fenster verlässt (Himmelsrichtung, Sonnenhöhe, Zeitraum, Zeitfenster). Eine wegfallende Bedingung wie eine Wolke beendet die Pause nicht. Die Abendfahrt kommt trotzdem.",f_shade_pause_max:"Höchstdauer der Pause (0 = bis die Sonne weg ist)",f_sp_lvl_hold_hint:"Fällt die Bedingung einer höheren Stufe weg, bleibt der Rollladen so lange dort, bevor er zur niedrigeren zurückfährt (Wolken). 0 = sofort.",f_pos_lvl:"Beschattungsstufe",f_pos_lvl_hint:"Fährt zur Stufe, sobald ihre Bedingung im Bereich zutrifft. Eine Stufe ohne Eintrag wird für diesen Rollladen übersprungen.",f_pos_lvl_val:"Position dieser Stufe",f_tilt_lvl:"Lamellen dieser Stufe",
  f_tilt_hand:"Handverstellung der Lamellen erkennen",f_tilt_hand_hint:"Wird nur der Lamellenwinkel von Hand verstellt (Höhe unverändert), zählt das wie eine Handfahrt: ausstehende Nachholfahrten und der Fensterzyklus werden verworfen, und die Übersteuerungs-Einstellung des Bereichs gilt. Nach jeder Höhenfahrt wird 15 s lang nichts erkannt, weil manche Aktoren dann kurz falsche Winkel melden. Aus: Winkeländerungen werden wie bisher ignoriert.",
  f_lock_replay:"Rückfahrt nach der Sperre nachholen",f_lock_replay_hint:"Hält die Sperr-Entität die Rückfahrt nach dem Schließen des Fensters zurück (etwa ein Aktor, der sich bei offener Tür selbst sperrt), fährt der Rollladen auf die gemerkte Höhe zurück, sobald die Sperre endet und das Fenster zu ist. Aus: Er bleibt stehen.",
  f_window_react:"Beim Öffnen des Fensters auf die Lüftungsposition fahren",f_window_react_hint:"An: Wird das Fenster geöffnet oder gekippt, fährt der Rollladen auf die Position oben und nach dem Schließen zurück. Aus: Der Kontakt bewegt nichts, er hält nur automatische Fahrten zurück, solange das Fenster offen ist (mit Nachholen). Sinnvoll für Türen und Raffstores.",f_drive_after_up:"Auch das Hochfahren nachholen",f_drive_after_up_hint:"Ist die Hochfahrt (Zeit oder Helligkeit) fällig, das Fenster aber offen oder gekippt, wird sie nach dem Schließen ausgeführt, samt Lamellenwinkel. Sinnvoll, wenn auf und zu dieselbe Position haben (Raffstore). Unabhängig vom Haken Nachholen.",
  f_drive_after:"Nachholen wenn Fenster offen oder gekippt",
  f_drive_after_hint:"Ist das Fenster offen oder gekippt, wenn der Rollladen schließen soll, wartet die Fahrt und läuft, sobald das Fenster zu ist. Bis dahin bleibt der Rollladen stehen – außer der nächste Haken („schon auf die Lüftungsposition fahren“) ist gesetzt.",
  f_win_debounce:"Verzögerung beim Schließen (Sek.)",f_win_debounce_hint:"Beim Drehen des Griffs von „gekippt“ auf „offen“ meldet der Kontakt kurz „geschlossen“. So lange muss „geschlossen“ anhalten, bevor der Rollladen zurückfährt. 0 = sofort reagieren.",
  f_win_open_delay:"Verzögerung beim Öffnen (Sek.)",f_win_open_delay_hint:"Manche Sensoren melden „gekippt“ und „offen“ nacheinander. So lange muss der Zustand anhalten, bevor der Rollladen fährt – danach wird der Kontakt erneut gelesen und der Rollladen fährt einmal an die richtige Position. 0 = sofort reagieren.",
  f_win_keep_open:"Offen lassen vor der Hochfahrt (Min.)",f_win_keep_open_hint:"Kommt die planmäßige Hochfahrt innerhalb dieser Zeit, fährt der Rollladen beim Schließen des Fensters nicht zurück, sondern bleibt oben. Gilt nicht im Helligkeitsmodus und nicht, wenn die Hochfahrt gesperrt ist. 0 = aus.",
  f_win_close_delay:"Rückfahrt nach dem Schließen verzögern (Min.)",f_win_close_delay_hint:"So lange wartet der Rollladen nach dem Schließen von Fenster oder Tür, bevor er zurückfährt – zusätzlich zur Verzögerung oben. Gedacht für die Terrassentür im Winter: kurz raus, Tür hinter sich zu, ohne ausgesperrt zu werden. Öffnest du die Tür wieder, beginnt die Zeit von vorn. 0 = aus.",
  mode_label:"Ansicht",mode_simple:"Einfach",mode_expert:"Experte",mode_simple_hint:"Zeigt nur Zeitplan, Positionen und Fensterkontakt. Was du schon benutzt, bleibt sichtbar.",mode_expert_hint:"Zeigt alle Funktionen.",mode_badge:"Experte",mode_hidden:"Einfache Ansicht: {n} weitere Einstellungen gibt es in der Experten-Ansicht.",mode_show_all:"Alle anzeigen",wiz_title:"Willkommen bei Shutter Pilot",wiz_intro:"In drei Schritten zur ersten Automatik. Alles lässt sich später ändern.",wiz_area_title:"Welcher Bereich?",wiz_area_hint:"Ein Bereich fasst Rollläden zusammen, die gemeinsam fahren – zum Beispiel ein Stockwerk oder das ganze Haus.",wiz_area_new:"Neuer Bereich",wiz_area_default:"Wohnbereich",wiz_mode_title:"Wonach soll gefahren werden?",wiz_covers_title:"Welche Rollläden gehören dazu?",wiz_covers_none:"In Home Assistant wurde kein Rollladen gefunden.",wiz_need_name:"Bitte einen Namen eintragen.",wiz_need_cover:"Bitte mindestens einen Rollladen auswählen.",wiz_need_sensor:"Bitte einen Helligkeitssensor auswählen.",wiz_back:"Zurück",wiz_next:"Weiter",wiz_finish:"Einrichten",wiz_skip:"Überspringen",wiz_start:"Geführte Einrichtung",wiz_done_hint:"Weitere Bereiche und Rollläden legst du in den Reitern oben an. Mehr Funktionen zeigt die Experten-Ansicht.",
  sec_cold:"Frostsperre für Rollläden",sec_cold_sub:"hält die automatischen Fahrten an, solange es friert",f_cold_intro:"Ein Außentemperatursensor für alle Rollläden, bei denen die Frostsperre angehakt ist. Fällt die Temperatur unter den ersten Wert, wird gesperrt; steigt sie über den zweiten, wird freigegeben. Ein ausgefallener Sensor löst keine Sperre aus und beendet auch keine laufende.",guard_reason_cold:"Frostsperre",f_guard_cold:"Außentemperatur (Frostsperre)",f_guard_lockout_hint_cold:"Nach dem Frost bleibt die Sperre noch so lange bestehen. 0 = sofort freigeben, die Temperatur-Schwellen genügen meist.",f_cold_catch_up:"Nach dem Frost nachholen",f_cold_catch_up_hint:"Ist die Sperre vorbei, fährt der Rollladen dorthin, wo der Zeitplan ihn jetzt haben will (zum Beispiel morgens geöffnet). Nicht nachgeholt wird, wenn du ihn zwischendurch von Hand gefahren hast, ein Fenster offen ist oder die Automatik aus ist.",sec_frostlock:"Verriegelungen",sec_frostlock_sub:"halten automatische Fahrten an",f_frost_lock:"Frostsperre für diesen Rollladen",f_frost_lock_hint:"Aus: wie bisher. An: Solange es friert (Einstellungen → Frostsperre für Rollläden), startet Shutter Pilot für diesen Rollladen keine Fahrt von sich aus – weder Zeitplan, Beschattung, Lüften, Fensterkontakt, Sichtschutz, zweite Öffnungsstufe noch Referenzfahrt. Ausnahme: die Position bei Frost, die er beim Einsetzen des Frosts anfährt (nur bei eingeschalteter Automatik und geschlossenem Fenster). Von Hand und über die Dienste geht immer alles.",f_frost_lock_pos_on:"Bei Frost eine Position anfahren",f_frost_lock_position:"Position bei Frost",f_frost_lock_tilt_on:"Bei Frost die Lamellen stellen",f_frost_lock_tilt:"Lamellen bei Frost",f_guard_no_threshold_cold:"Es ist kein Schwellwert eingetragen. Ohne „Sperren unter“ sperrt die Frostsperre nie.",f_guard_wrong_way_cold:"Die beiden Werte passen nicht zusammen: „Wieder freigeben über“ muss gleich oder höher sein als „Sperren unter“, sonst wird er ignoriert.",f_guard_bin_hint_cold:"„on“ bedeutet Frost – die Frostsperre gilt, solange der Sensor „on“ meldet.",f_guard_states_hint_cold:"Meldet der Sensor einen dieser Zustände, gilt Frost und die Frostsperre ist aktiv.",f_guard_lockout_cold:"Sperrzeit nach Frostende",f_cold_high_warn:"„Sperren unter {x}“ ist ungewöhnlich hoch – die Rollläden stehen dann oft still.",f_frost_lock_no_sensor:"In den Einstellungen ist noch kein Temperatursensor für die Frostsperre eingetragen – sie bleibt wirkungslos.",
  pick_entity:"Entität auswählen…",
  confirm_del_area:"Bereich \"{id}\" wirklich löschen?",confirm_del_shutter:"Rollladen wirklich löschen?",
  /* Markisen */
  tab_awnings:"Markisen",
  f_shade_from:"Beschattung frühestens ab",
  f_shade_to:"Beschattung nur bis",
  f_shade_hours_hint:"Beide einzeln optional. Elevation, Ausrichtung und Bedingungen beschreiben die Sonne – dies hier den Haushalt: „in den Ferien erst ab neun beschatten“. Ein Fenster über Mitternacht gibt es nicht.",
  f_shade_hours_shutter_hint:"Leer heißt: es gilt der Wert des Bereichs. Gedacht für das eine Zimmer, das eine andere Regel braucht.",
  f_guard_global_only:"Regen- und Frostschutz gelten fürs ganze Haus und stehen unter Einstellungen.",
  f_copy_pick_awning:"– Markise wählen –",
  f_copy_hint_awning:"Kopiert Positionen, Ausfahrlänge, Beschattung, Bedingungen, den Beschattungsbereich und den Wind- und Regenschutz. Cover-Entität und Name bleiben unverändert.",
  add_awning:"Markise hinzufügen",
  edit_awning:"Markise bearbeiten",
  empty_awnings_list:"Noch keine Markise angelegt.",
  col_area_shade:"Beschattungsbereich",
  col_guard:"Schutz",
  guard_free:"frei",
  guard_barred:"gesperrt",
  guard_release_in:"Freigabe in {min} min",
  guard_reason_wind:"Wind",
  guard_reason_rain:"Regen",
  guard_reason_ice:"Frost",
  guard_lockout_running:"Sperrzeit läuft",
  guard_sensor_dead:"Sensor liefert nichts",
  sec_awning:"Markise",
  sec_awning_sub:"Entität, Name und Beschattungsbereich",
  sec_awning_pos:"Ausfahren",
  sec_awning_pos_sub:"Ruhestellung, Beschattung und Nachführung",
  sec_awning_guard:"Wind- und Regenschutz",
  sec_awning_guard_sub:"Eigene Sensoren statt der globalen",
  sec_awning_dusk:"Bei Dämmerung einfahren",
  sec_awning_dusk_sub:"Ohne automatische Wiederausfahrt",
  f_awning_dusk_cond:"Dämmerungs-Sensor",
  f_awning_dusk_hint:"Fährt einmal ein, sobald die Bedingung zutrifft, und nie von selbst wieder aus – ausfahren bleibt der Beschattung (falls eingeschaltet) oder von Hand vorbehalten. Ohne Sensor passiert nichts.",
  sec_awning_sun:"Beschattung",
  sec_awning_sun_sub:"Sonnenstand und Bedingungen",
  sec_guard:"Wind- und Regenschutz für Markisen",
  sec_guard_sub:"Gilt für alle Markisen ohne eigenen Sensor",
  sec_guard_none:"Noch keine Markise oder kein Dachfenster angelegt – wirkt erst dann",
  f_cover_awning:"Markisen-Entität",
  f_cover_is_shutter:"„{name}“ ist bereits als Rollladen angelegt. Übernehmen macht daraus eine Markise – Fenster-, Lamellen- und Schließ-Einstellungen werden dabei entfernt.",
  f_convert_to_awning:"Als Markise übernehmen",
  f_awning_auto:"Automatik für diese Markise",
  f_awning_auto_hint:"Aus heißt: keine Beschattung. Der Wind- und Regenschutz gilt trotzdem weiter.",
  f_area_shade:"Beschattungsbereich",
  f_area_shade_hint:"Dieser Bereich liefert Sonnenhöhe, Fensterrichtung, Bedingungen und Haltezeit. Eine Markise fährt in keinem Zeitplan mit.",
  f_pos_retracted:"Ruhestellung (eingefahren)",
  f_pos_retracted_hint:"Wohin die Markise fährt, wenn keine Beschattung nötig ist – meist 0 %.",
  f_pos_extended:"Beschattung (ausgefahren)",
  f_pos_extended_hint:"Wie weit sie zum Beschatten ausfährt. Antriebe ohne Positionsmeldung fahren nur ganz ein oder ganz aus.",
  f_track:"Ausfahrlänge nach Sonnenhöhe",
  f_track_hint:"Steht die Sonne hoch, reicht wenig Ausfall; sinkt sie, braucht dieselbe Fläche mehr. Zwei Stützpunkte, gerade Linie dazwischen.",
  f_track_high_elev:"Sonne steht hoch bei",
  f_track_high_pos:"… dann ausfahren auf",
  f_track_low_elev:"Sonne steht tief bei",
  f_track_low_pos:"… dann ausfahren auf",
  f_track_step:"Mindeständerung",
  f_track_step_hint:"Kleinere Änderungen werden nicht gefahren – sonst läuft der Antrieb jede Minute ein paar Prozent.",
  f_guard_intro:"Schwelle überschritten heißt: sofort einfahren und nicht mehr ausfahren. Ohne Sensor gibt es keinen Schutz; mit einem Sensor, der nichts liefert, bleibt die Markise drin.",
  f_guard_ignores_switches:"⚠️ Der Schutz gilt auch bei ausgeschaltetem Hauptschalter und ausgeschalteter Automatik. Abschalten geht nur, indem der Sensor entfernt wird.",
  f_guard_wind:"Windsensor",
  f_guard_rain:"Regensensor",
  f_guard_ice:"Temperatursensor (Frost)",
  f_guard_inherits:"Leer lassen: dann gilt der Sensor aus den Einstellungen.",
  f_guard_on_above:"Einfahren ab",
  f_guard_off_below:"Wieder freigeben unter",
  f_guard_on_below:"Sperren unter",
  f_guard_off_above:"Wieder freigeben über",
  f_guard_hyst_hint:"Die beiden Werte sind ein Einschaltpunkt und ein Aufhebepunkt dahinter, kein Bereich. Ohne Abstand schaltet der Schutz an der Schwelle ständig hin und her.",
  f_guard_bin_hint:"„on“ gilt als Gefahr – die Markise fährt ein.",
  dash_all_title:"Alle Bereiche",
  dash_sunrise:"Sonnenaufgang",
  dash_sunset:"Sonnenuntergang",
  dash_temp_max:"Höchsttemperatur heute",
  dash_condition:"Wetterlage heute",
  dash_auto_all_on:"Automatik alle an",
  dash_auto_all_off:"Automatik alle aus",
  dash_prot_all_on:"Beschattung alle an",
  dash_prot_all_off:"Beschattung alle aus",
  f_my_position:"„My“-Position (Knopf oder Skript)",
  f_my_position_hint:"Nur für Antriebe ohne Positionsmeldung. Somfy RTS und Verwandte kennen eine angelernte Zwischenstellung; ohne sie wird aus jeder Zwischenposition ein Endanschlag.",
  f_my_position_pct:"Welcher Position entspricht „My“",
  f_my_position_pct_hint:"Weicht eine Fahrt höchstens 15 % davon ab, wird dieser Knopf gedrückt statt eine Position gefahren.",
  f_guard_states_hint:"Die gewählten Zustände gelten als Gefahr – die Markise fährt ein und bleibt drin.",
  f_vent_while_open:"Bei offenem oder gekipptem Fenster schon auf die Lüftungsposition fahren",
  f_vent_while_open_hint:"Ohne diesen Haken bleibt der Rollladen stehen, wo er ist, solange das Fenster offen oder gekippt ist. Mit ihm fährt er auf die Position für „offen“ bzw. „gekippt“, so weit es der Aussperrschutz zulässt; die volle Fahrt bleibt vorgemerkt.",
  f_guard_lockout:"Sperrzeit nach der letzten Überschreitung",
  f_guard_lockout_hint_wind:"Eine Böe ist nach zwanzig Sekunden vorbei, die Markise soll trotzdem nicht sofort wieder heraus. Jede neue Überschreitung startet die Zeit von vorn.",
  f_guard_lockout_hint_rain:"Nach dem letzten Tropfen ist das Tuch noch nass. Diese Zeit hält die Markise drinnen, bis sie abtrocknen konnte. Jeder neue Regen startet sie von vorn.",
  f_guard_lockout_hint_ice:"Frost kommt nicht in Böen – hier reicht meist die Schwelle allein, Vorgabe ist deshalb 0. Eine Zeit setzen nur, wenn die Markise nach dem Auftauen noch warten soll.",
  f_shade_release_opens:"Am Ende des Beschattungstags wieder öffnen",
  f_shade_release_opens_hint:"Sinkt die Sonne unter den eingestellten Bereich, bleibt der Rollladen sonst auf Beschattungshöhe stehen, bis der Abendplan ihn schließt. Im Sonnenmodus sind das Minuten, im Helligkeits- und Zeitmodus können es Stunden sein. Angehakt fährt er stattdessen sofort auf.",
  f_shade_only_when_open:"Nur beschatten, was schon offen ist",
  f_shade_only_when_open_hint:"Beschatten und Öffnen ist derselbe Fahrbefehl mit einer anderen Zahl: ein noch geschlossener Rollladen wird von der Beschattung sonst auf die Beschattungshöhe hochgefahren. Angehakt bleibt er unten, bis er regulär geöffnet hat.",
  f_sp_alt_title:"Zweite Beschattungsposition",
  f_sp_alt_hint:"Trifft diese Bedingung zu, fahren Rollläden mit hinterlegter zweiter Beschattungsposition dorthin statt auf die normale. Gedacht für „bei Hitze tiefer\" – ein Schalter, ein Zeitplan oder ein Temperaturwert genügt. Die Position selbst steht am Rollladen.",
  f_sp_alt_cond:"Bedingung (optional)",
  f_pos_sun_alt:"Zweite Beschattungsposition hinterlegen",
  f_pos_sun_alt_hint:"Wird gefahren, solange die Bedingung „Zweite Beschattungsposition\" des Bereichs zutrifft. Ohne diese Bedingung bleibt sie wirkungslos.",
  f_pos_sun_alt_val:"Position bei zweiter Beschattung",
  f_pos_sun_entity:"Beschattungsposition aus Entität (optional)",
  f_pos_sun_entity_hint:"Eine Zahl von 0 bis 100 aus einem Helfer oder Template. Gewinnt über beide festen Positionen und wirkt sofort, auch während beschattet wird. Ist der Wert unlesbar oder ausserhalb 0–100, gilt weiter die eingestellte Position.",
  f_shading_enabled:"An der Beschattung teilnehmen",
  f_shading_enabled_hint:"Abwählen nimmt nur diesen Rollladen aus der Beschattung – Zeitplan, Lüften und Fensterkontakt laufen weiter. Der Automatik-Schalter am Rollladen hält dagegen alles an, auch das morgendliche Hochfahren.",
  sec_noup:"Hochfahren unterbinden",
  sec_noup_sub:"Wochenende, Ferien, Urlaub",
  f_noup_intro:"Betrifft nur das automatische Hochfahren. Runterfahren und Beschattung laufen weiter – sonst stünde das Haus abends offen.",
  f_sun_by_elev:"Nach Sonnenhöhe statt Versatz fahren",f_sun_by_elev_hint:"Gefahren wird, wenn die Sonne die eingestellte Höhe erreicht. 0° ist etwa Sonnenauf-/-untergang, -6° Ende der bürgerlichen Dämmerung. Zeitgrenzen und Zufallsversatz gelten weiter. Wird die Höhe an einem Tag nie erreicht, gilt Sonnenauf-/-untergang mit Versatz.",f_sun_up_elev:"Hochfahren bei Sonnenhöhe",f_sun_down_elev:"Runterfahren bei Sonnenhöhe",f_no_up_catch_up:"Ausgefallene Hochfahrt nachholen",f_no_up_catch_up_hint:"Hat die Bedingung die Hochfahrt verhindert und fällt sie weg, solange es noch Tag ist, wird einmal hochgefahren. Nach einem Neustart oder Speichern wird nichts nachgeholt.",f_shade_needs_sensors:"Ohne Sensorwert nicht beschatten",f_shade_needs_sensors_hint:"Liefert ein Bedingungssensor nichts, beginnt die Beschattung nicht. Eine laufende Beschattung bleibt bestehen. Ohne Haken wird der Sensor ignoriert.",f_we_no_up:"Am Wochenende gar nicht hochfahren",
  f_we_no_up_hint:"Ausschlafen statt später aufstehen. Ist oben ein Sondertage-Sensor eingetragen, entscheidet der – damit gilt das auch für Feiertage, Ferien und Schichtdienst, und wer samstags arbeitet, kann Sonnabend zum Arbeitstag erklären.",
  f_no_up_cond:"Bedingung „nicht hochfahren\"",
  f_no_up_hint:"Solange das zutrifft, bleibt der Rollladen morgens unten. Passend für einen Ferien- oder Urlaubshelfer (an/aus), einen Zeitplan-Helfer oder eine Auswahlliste. Nicht eingetragen oder Sensor nicht lesbar heißt: fahren.",
  f_window_sensor_2:"Zweiter Fensterkontakt (optional)",
  f_window_sensor_2_hint:"Für Doppelflügelfenster mit einem Kontakt je Flügel. Beide werden zusammen gelesen: offen ist das Fenster, sobald einer der beiden es meldet. Es gelten dieselben Zustände wie oben.",
  sun_prot_switched_off:"Beschattung abgeschaltet",
  f_guard_grace:"Karenz bei totem Sensor",
  f_guard_grace_hint:"Ausfahren ist ab der ersten Sekunde gesperrt. Erst nach dieser Zeit wird eine ausgefahrene Markise auch eingefahren – ein Sensor, der beim Neustart kurz aussetzt, soll nicht das ganze Haus einfahren.",
  f_awning_cond_hint:"Zusätzliche Bedingungen der Markise ersetzen die des Bereichs – leer heißt: der Bereichswert gilt.",
  btn_extend:"Ausfahren",
  btn_retract:"Einfahren",
  btn_extend_barred:"Gesperrt – Wind- oder Regenschutz aktiv",
},
en:{
  wiz_again:"Set up an area with the assistant",wiz_intro_again:"Three steps: area, times, shutters. Shutters that are already set up are not offered.",wiz_covers_all_done:"All shutters from Home Assistant are already set up.",
  f_no_down_latest:"Close at the latest at",f_no_down_latest_hint:"Then the area closes anyway, even if the condition still applies – in case a presence sensor hangs or somebody falls asleep on the sofa. After midnight is possible (e.g. 00:30). Empty: no limit.",
  sec_nodown:"Do not close yet",sec_nodown_sub:"Presence, TV – the evening drive waits",f_no_down_cond:"Do not close while",f_no_down_hint:"While this applies, the evening drive of this area waits, e.g. a presence sensor in the living room. It is made up afterwards, as long as the night is still running. Applies to time, sun and brightness; hand drives and services stay free. Not set or sensor unreadable means: close.",f_no_down_delay:"Grace period",f_no_down_delay_hint:"How long the condition must be over before closing – say five minutes of an empty room. If somebody comes back, the time starts again.",
  f_window_none:"Without a window contact there are no window settings here. Pick a contact above to set ventilation position, lock-out protection and catch-up.",f_privacy_tv:"A TV (media_player) works too: playing, paused and idle count as on.",f_privacy_keep_hint:"For glare on the TV: without sun the shutter stays where it is. Only when the sun is in front of the window does it move to the sun position, and back afterwards.",f_notify_add:"+ Add recipient",f_copy_pick_area:"– choose an area –",f_copy_hint_area:"Copies mode, times, shading, conditions and all other settings. Name, ID and the follow-up light stay unchanged; which shutters belong to the area does not change.",
  f_emg_autoreset:"Acknowledge automatically",f_emg_autoreset_hint:"As soon as all triggers are back to normal, the emergency open is acknowledged by itself. Only applies if detectors triggered it – whoever triggered it by service, switch or panel acknowledges it too. A detector that dropped out does not count as reset.",f_emg_entities_hint:"To acknowledge by hand there is the switch “Shutter Pilot Notfallöffnung ausgelöst” and the button “Shutter Pilot Notfallöffnung quittieren”. Both can be placed on a dashboard.",
  sec_notify:"Notifications",sec_notify_sub:"messages to your phone, e.g. via the Companion app",f_notify_intro:"Shutter Pilot sends a message when something goes wrong. Recipients are Home Assistant notify services; for the Companion app they are called notify.mobile_app_….",f_notify_enabled:"Send notifications",f_notify_enabled_hint:"Takes effect at once, without saving. Also available as the switch switch.shutter_pilot_benachrichtigungen for dashboards and automations.",f_notify_targets:"Recipients",f_notify_none:"No notify service found. Install the Companion app on your phone and sign it in to Home Assistant.",f_notify_occasions:"Occasions",f_notify_failed:"Drive failed",f_notify_failed_hint:"Needs “Verify drives” and a shutter that reports its position. A drive without position feedback cannot report a failure.",f_notify_weather:"Protection drive for wind, rain or frost",f_notify_emergency:"Emergency open",f_notify_sensor:"Protection sensor reports no value",f_notify_quiet_from:"Quiet from",f_notify_quiet_to:"Quiet until",f_notify_quiet_hint:"Nothing is sent during this time, except for the emergency open. Empty = no quiet hours.",f_notify_throttle:"At most one message per shutter and occasion per hour.",btn_notify_test:"Send test message",notify_test_sent:"Sent to {n} recipient(s).",notify_test_none:"Nothing sent – choose a recipient first.",
  sec_advent:"Advent season",sec_advent_sub:"Part way in the evening, fully closed later – for window decorations",f_advent_intro:"From the first Sunday of Advent to Epiphany the participating shutters only go to their Advent position in the evening (or don't move at all) and close fully later. Frost protection comes first; a manual move in the evening holds until morning.",f_advent_enable:"Advent season for this area",f_advent_from:"Start (DD.MM.)",f_advent_first:"empty = 1st Sunday of Advent",f_advent_to:"End (DD.MM.)",f_advent_evening:"In the evening",f_advent_ev_pos:"move the shutters to their Advent position",f_advent_ev_stay:"don't move, leave open",f_advent_time:"Close fully at",f_advent_time_we:"Close fully on weekends at (empty = as on weekdays)",f_advent_entity:"Or close fully at once when this entity is on",f_advent_invert:"Invert: close when it turns off (e.g. fairy lights)",f_advent_no_trigger:"Without a time and without an entity the shutters stay at the Advent position all night.",f_advent_shutters_hint:"Which shutters take part and how far they go in the evening is set on the shutter.",f_advent_shutter:"Takes part in the Advent season",f_advent_shutter_hint:"In the evening only to the Advent position, fully closed at the area's time.",f_advent_area_off:"Advent season is not switched on in the closing area – so nothing happens.",f_advent_pos:"Advent position",f_advent_tilt:"Slats in the Advent position",f_md_invalid:"Please enter as DD.MM., e.g. 06.01.",dash_advent_late:"fully closed at",dash_advent_trigger:"or via",dash_advent_done:"now fully closed",
  sec_emergency:"Emergency open",sec_emergency_sub:"an alarm opens all shutters",f_emg_intro:"When one of these triggers (e.g. a smoke detector) reports “on”, Shutter Pilot opens every shutter at once – including ones closed by hand – and starts no automatic drive for them until you acknowledge. Hand drives stay possible. Awnings and roof windows do not take part. This does not replace a certified fire-safety solution.",f_emg_entity:"Trigger {n}",f_emg_resume:"Resume automation after acknowledging",f_emg_resume_hint:"Off: nothing is caught up after acknowledging, the next scheduled drive applies. On: the shutters drive to where the automation wants them now (like the “Resume automation” service).",btn_emg_test:"Test emergency open now",f_emg_test_hint:"Really triggers the emergency open: all shutters drive up. Acknowledge it afterwards in the header. Uses the saved settings – save first.",f_emg_test_confirm:"All shutters will really open now. Continue?",emg_banner_title:"Emergency open active",emg_banner_since:"since {t} – shutter automation held",emg_banner_trigger:"Triggered by: {s}",emg_btn_reset:"Acknowledge",emg_reset_blocked:"A trigger still reports: {s}. Acknowledge anyway?",f_emg_ignore:"Ignore emergency open",f_emg_ignore_hint:"Off (default): in an emergency open this shutter drives up and its automation rests. On: it keeps following its automation as if there were no emergency.",
  f_copy_pick_window:"– choose a roof window –",
  f_copy_hint_window:"Copies positions, conditions, the area and the rain, wind and frost protection. Window entity and name are left alone.",
  tab_windows:"Roof windows",
  add_window:"Add roof window",
  edit_window:"Edit roof window",
  empty_windows_list:"No roof window configured yet.",
  f_cover_window:"Window entity",
  sec_window:"Basics",
  sec_window_sub:"Entity, name, area",
  sec_window_pos:"Positions",
  sec_window_pos_sub:"shut, airing gap, wide open",
  f_pos_window_closed:"Shut",
  f_pos_window_closed_hint:"The safe position. This is where the protection drives on rain, wind or frost.",
  f_pos_window_vent:"Airing gap",
  f_pos_window_vent_hint:"How far the window opens while the area's conditions hold.",
  f_pos_window_open:"Wide open",
  f_pos_window_open_hint:"For the manual open button only. The automation drives the airing gap.",
  f_window_auto:"Automation for this roof window",
  f_window_auto_hint:"Off means by hand only. The protection still applies.",
  sec_window_guard:"Rain, wind and frost protection",
  sec_window_guard_sub:"shuts the window when it has to",
  f_window_guard_intro:"The protection shuts the window at once and keeps it shut for the configured lockout. The sensors live under Settings; only wind can be overridden per window.",
  f_window_safety_hint:"⚠️ Do not rely on this alone: between the first drop and the shut window sit the weather station, Home Assistant and the motor's travel time. A rain sensor on the window itself shuts without that chain.",
  sec_window_sun:"When it opens",
  sec_window_sun_sub:"Conditions, time window",
  f_window_cond_hint:"Without a condition the window never opens by itself. Indoor temperature is the usual one; sun height and direction can be switched off.",
  f_convert_to_window:"Take over as roof window",
  f_bound_none:"no limit – tap to set",
  f_bounds_title:"Earliest / latest",
  f_bounds_hint:"Clamps the moment computed from the sun position into a clock window. For example: drive by sun position, but never before 07:30 and never after 09:00. Empty means no limit.",
  f_bounds_we_hint:"Weekend – empty means the weekday value applies.",
  f_earliest_up:"Up earliest",
  f_latest_up:"Up latest",
  f_earliest_down:"Down earliest",
  f_latest_down:"Down latest",
  f_we_earliest_up:"WE up earliest",
  f_we_latest_up:"WE up latest",
  f_we_earliest_down:"WE down earliest",
  f_we_latest_down:"WE down latest",
  f_shutter_cond_hint:"Conditions just for this window, e.g. a brightness sensor right at the window or the room temperature. Leave empty to use the area's condition.",
  sec_verify:"Verify drives",
  sec_verify_sub:"for shutters that lose commands",
  f_verify_hint:"Checks after each automated drive whether the position was actually reached, and repeats the command otherwise. Useful for radio-driven shutters that occasionally drop a command.",
  f_verify_enabled:"Verify drives",
  f_verify_after:"Check after",
  f_verify_tolerance:"Allowed deviation",
  f_verify_retries:"Retries",
  f_verify_event_hint:"On final failure the stored value is corrected and the event shutter_pilot_cover_failed is fired.",
  tab_settings:"Settings",
  sec_weather:"Weather",
  sec_weather_sub:"basis for shading conditions",
  f_weather_entity:"Weather entity",
  f_weather_hint:"Optional. When set, Shutter Pilot fetches the daily forecast itself and provides two sensors you can pick in the conditions below.",
  f_weather_sensors_hint:"Available as: forecast high temperature and forecast condition.",
  w_temp_max:"High today",
  w_condition:"Condition today",
  w_updated:"Last fetched",
  f_sun_cond_n:"Condition {n} (optional)",
  f_sun_cond_states:"Allowed states",
  f_sun_cond_states_hint:"Shading only runs while the sensor reports one of the selected states.",
  f_season:"Shading season",
  f_season_all:"all year",
  f_season_hint:"Shade only during these months. Ranges may wrap across the new year, e.g. October to March.",
  sec_altclose:"Partial closing",
  sec_altclose_sub:"e.g. only part way on hot evenings",
  f_close_cond:"Condition (optional)",
  f_close_cond_hint:"When this condition holds in the evening, shutters with a partial position only close that far instead of fully.",
  f_pos_closed_alt:"Use a partial closing position",
  f_pos_closed_alt_val:"Partially closed",
  f_pos_closed_alt_hint:"Only applies when the area has a closing condition and it is met.",
  sec_shutter_sun:"Sun protection",
  sec_shutter_sun_sub:"only needed for a different window direction",
  f_geo_override:"Own orientation for this shutter",
  f_geo_override_hint:"Normally the area values apply. Enable this only if this window faces a different direction than the others in the area.",
  month_1:"January",
  month_2:"February",
  month_3:"March",
  month_4:"April",
  month_5:"May",
  month_6:"June",
  month_7:"July",
  month_8:"August",
  month_9:"September",
  month_10:"October",
  month_11:"November",
  month_12:"December",
  sec_basics:"Basics",sec_basics_sub:"name, mode, gap between drives",sec_calendar_sub:"holidays, random jitter, manual override",sec_sunprotect_sub:"sun height, direction, conditions",sec_shutter_sub:"entity, name, automation",sec_positions_sub:"open, closed, sun protection, frost",
  sec_schedule:"Schedule",
  sec_schedule_time:"by time",
  sec_schedule_brightness:"by brightness",
  sec_schedule_sun:"by sun position",
  sec_calendar:"Calendar & manual control",
  sec_sunprotect:"Sun protection",
  sec_light:"Light",
  sec_light_sub:"turn on when closing",
  sec_shutter:"Shutter",
  sec_areas:"Areas",
  sec_areas_sub:"which area drives up and down",
  sec_positions:"Positions",
  sec_window:"Window & ventilation",
  sec_window_sub:"contacts, ventilation position, lock protection",
  sec_slats:"Slats",
  sec_storm:"Venetian blind wind protection",sec_storm_sub:"goes up in a storm and stays put",f_storm_guard:"Wind protection for this blind",f_storm_guard_hint:"Off: as before. On: in wind it drives to the storm position at once and starts no automatic drive (time, brightness, shading) while the storm lasts. Hand drives stay possible. After the storm only the hold is lifted, nothing is caught up. The protection applies even with the automation switched off.",f_storm_position:"Storm position",f_storm_tilt:"Slats in a storm",f_guard_rwind:"Wind sensor for blinds",f_guard_lockout_hint_rwind:"After the last alarm the blind stays held for this long. Every new alarm restarts the time.",sec_rwind:"Wind sensor for venetian blinds",sec_rwind_sub:"separate from the awnings",f_rwind_intro:"A wind speed sensor with its own threshold or an alarm binary sensor (on = storm), for example from the weather station. Applies to every blind with wind protection that has no sensor of its own. The awning settings stay untouched.",f_lock_entity:"Lock entity",f_lock_entity_hint:"While it is on, Shutter Pilot sends this cover nothing automatic, for example during a wind alarm at the actuator or while cleaning windows. Hand drives still work. Nothing is caught up afterwards; the next scheduled drive applies.",
  f_keep_position:"Leave the height unchanged",f_keep_position_on:"The height stays where it is – only the slats are driven.",f_keep_tilt:"Leave the slats unchanged",f_keep_tilt_on:"The slats stay as they are – only the height is driven.",f_tilt_after_position:"Send the slats only after the height is reached",f_tilt_after_position_hint:"Many KNX actuators reset the slat angle after a height drive. With this option Shutter Pilot waits until the height is reached and then sends the angle. After three minutes at the latest it is sent in any case.",
  btn_reorder:"Change order",btn_reorder_done:"Done",reorder_hint:"The shutters move from top to bottom, with the area delay between them. Move them with the arrows; the order is saved after a few seconds.",btn_move_up:"Move up",btn_move_down:"Move down",f_guard_no_threshold:"No threshold is entered. Without one the sensor counts as danger: the awning stays in.",f_guard_wrong_way:"The two values do not fit together: the second is the release point and must lie on the safe side of the first. Also check the Reverse the meaning box: for a temperature that is too cold it has to be ticked.",
  sec_slats_sub:"venetian blinds only",
  ent_matching:"Matching",
  ent_others:"All others",
  ent_more:"… and {n} more – please refine your search",
  clear:"Clear selection",
  menu:"Menu",
  admin_only:"Configuration is reserved for administrators.",
  f_shutter_auto:"Automation active",
  f_shutter_auto_hint:"Off: this shutter is no longer driven by any automation – not by time, brightness, sun position or window contact. Manual control and the dashboard buttons keep working. Meant for a defective shutter, without losing its settings.",
  dash_shutter_auto_off:"automation off",
  btn_vent:"Ventilate",
  f_window_tilt_sensor:"Extra sensor for tilted (optional)",
  f_window_tilt_sensor_hint:"Only needed if your window exposes two separate entities: one for open and one for tilted. Leave empty for a single 3-state contact.",
  f_sun_cond_title:"Extra conditions",
  f_sun_cond_hint:"Shade only while these conditions hold – e.g. real sunshine or real warmth. Leave empty for no condition.",
  f_sun_cond_a:"Condition 1 (optional)",
  f_sun_cond_b:"Condition 2 (optional)",
  f_sun_cond_on:"Shade above",
  f_sun_cond_off:"Release below",
  f_cond_on:"Applies from",
  f_cond_off:"Release below",
  f_cond_num_hint:"«Release below» may sit lower than «Applies from» – the gap stops flapping when the value hovers around the threshold. Empty = same value.",
  f_close_cond_both_hint:"With both conditions filled in, both have to hold in the evening.",
  f_sun_cond_num_hint:"Release below may be lower than Shade above – the gap prevents flapping when clouds pass. Empty = same value.",
  f_sun_cond_wrong_way:"These two are the wrong way round. This is a switch-on point with a release point BELOW it, not a from–to range. As entered, the second value is discarded and the condition is met practically all the time. For a range of compass directions use “Only when the sun faces this window”.",
  f_geo_override_values_hint:"These two now apply instead of the area's – whether you touch them or not.",
  sec_export:"Export settings",
  sec_export_sub:"for bug reports in the forum",
  f_export_hint:"Builds a report with every setting, the current sensor readings and the shading decision of this very moment – per shutter, with its reasoning. Paste it into the forum and nobody has to guess what is configured. It contains only Shutter Pilot's own settings and the names of the entities you picked: no credentials, no location.",
  btn_export:"Build report",
  btn_export_copy:"Copy",
  btn_export_copied:"Copied ✓",
  btn_export_download:"Download",
  f_sun_cond_bin_hint:"Switch or binary sensor: satisfied while it is on – no thresholds needed.",
  f_cond_invert_label:"Invert meaning",
  f_cond_invert_hint:"Check this if the sensor reports the opposite – e.g. if “off” actually means rain or cold here.",
  filter_entity:"Search…",no_match:"No match",
  entity_missing:"Entity not found – it was renamed or is unavailable.",
  own_entity_warn:"This is a switch or sensor of Shutter Pilot itself – it reports what the automation just decided. Read back as a measurement it forms a feedback loop (an automation switch reports \"on\" permanently, so a storm would be permanent). The real sensor belongs here.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Special-days sensor (optional)",
  f_workday_hint:"A binary sensor that reports \"on\" on normal days. \"off\" switches to the weekend schedule – which covers public holidays, vacation, shift work and **school holidays**. Example: a holidays sensor that is \"on\" while school is on; set \"weekend up\" to 09:00 and leave \"weekend down\" empty, and the shutter stays down until nine during the holidays. Without a sensor, Saturday and Sunday count.",
  f_random_offset:"Random offset (presence simulation)",
  f_random_offset_hint:"Shifts the scheduled times by up to ± this value, chosen once per day. 0 = off.",
  f_manual_override:"Manual position",
  f_manual_override_hint:"How long a manually set position blocks the automation.",
  f_override_never:"Until the next closing run",
  f_override_daily:"Only on the same day",
  f_override_next_action:"Automation always wins",
  f_azimuth:"Only when the sun faces the windows",
  f_azimuth_hint:"Shades only while the sun actually stands in front of the windows. Without this, shading also triggers in the morning when the sun is behind the house.",
  f_azimuth_preset:"Compass direction",
  f_azimuth_min:"Azimuth from",
  f_azimuth_max:"Azimuth to",
  compass_north:"North",
  compass_east:"East",
  compass_south:"South",
  compass_west:"West",
  f_tilt:"Control slats (venetian blind)",
  f_tilt_hint:"Sets the slat angle in addition to the height.",
  f_tilt_unsupported:"This entity reports no tilt support – the setting will be ignored.",
  f_tilt_open:"Slats Open",
  f_tilt_closed:"Slats Closed",
  f_tilt_sun:"Slats sun protection",
  sun_prot_direction:"Window direction",
  sun_azimuth:"Sun azimuth",
  sun_prot_wrong_dir:"sun is not facing the windows",
  tab_dashboard:"Dashboard",tab_areas:"Areas",tab_shutters:"Shutters",
  subtitle:"{a} areas, {s} shutters",
  loading:"Loading…",
  mode_time:"Time",mode_brightness:"Brightness",mode_sun:"Sun position",mode_none:"No schedule",
  mode_none_hint:"The area drives neither by clock nor by brightness or sun position – only shading and ventilation apply. Leave the area automation switched on for those. At the end of the shading day the cover always opens; nothing else would ever move it again.",
  f_needs_schedule:"Without a control mode this has no effect: there is no upward or downward drive for it to attach to. The values stay stored and apply again as soon as a mode is chosen.",
  shutter_s:"shutter",no_shutters:"No shutters",
  auto:"Automation",
  btn_up:"Up",btn_stop:"Stop",btn_down:"Down",btn_sun:"Sun protect",
  btn_add:"Add",btn_save:"Save",btn_cancel:"Cancel",
  empty_areas:"No areas configured. Switch to the \"Areas\" tab.",
  empty_areas_list:"No areas created yet.",
  empty_shutters_list:"No shutters created yet.",
  add_area:"Add area",edit_area:"Edit area",
  add_shutter:"Add shutter",edit_shutter:"Edit shutter",
  col_name:"Name",col_id:"ID",col_mode:"Mode",col_shutters:"Shutters",
  col_cover:"Cover entity",col_area_up:"Area Up",col_area_down:"Area Down",col_window:"Window",
  f_name:"Name",f_mode:"Control mode",
  f_drive_delay:"Delay between shutters (sec.)",
  f_sun_protect:"Enable sun protection",f_elev_thresh:"Elevation threshold (°)",
  f_elev_min:"Sun protect from elevation (°)",
  f_elev_enabled:"Check the sun's height",
  f_elev_enabled_hint:"Off: the sun's height plays no part, the conditions alone decide. Useful when a brightness sensor sits at the window – it already measures the sun.",
  f_temp_sensor:"Room temperature (display only, optional)",
  f_temp_sensor_hint:"Shown on the dashboard card and decides nothing. As a condition, a temperature sensor belongs under “Sun protection” or “Partial closing”.",
  dash_room_temp:"Room temperature",f_elev_max:"Sun protect until elevation (°)",
  master_switch:"System active",
  sun_prot_active:"Sun protection active",sun_prot_inactive:"Sun protection inactive",
  sun_prot_range:"Elevation range",
  sun_prot_cond_pending:"Sun height fits – conditions not met yet",f_sun_off_hint:"Plus shifts later, minus earlier: −15 drives a quarter of an hour before sunrise or sunset, +15 a quarter of an hour after.",btn_duplicate:"Duplicate",copy_suffix:"(copy)",sun_prot_waiting:"Waiting for matching sun elevation",
  f_light_entity:"Light/switch on close (optional)",f_light_brightness:"Light brightness (%)",
  f_time_up:"Weekday Up",f_time_down:"Weekday Down",
  f_time_we_up:"Weekend Up",f_time_we_down:"Weekend Down",
  f_sunrise_off:"Sunrise offset (min.)",f_sunset_off:"Sunset offset (min.)",
  sun_next_rise:"Next sunrise",sun_next_set:"Next sunset",
  sun_trigger_up:"Up trigger at",sun_trigger_down:"Down trigger at",
  f_sun_cond_add:"Type a state and press Enter",f_sun_cond_add_hint:"A text sensor only ever reports its current state – add the others by hand here. Case does not matter.",
  f_blind_drive:"Drive reports no position (blind)",f_blind_drive_hint:"For one-way radio such as Somfy RTS. Shutter Pilot then reasons with the position it last sent instead of giving up – that is what makes window triggers and automatic ventilation work with such drives.",
  f_copy_from:"Copy settings from",f_copy_pick:"– choose a shutter –",f_copy_btn:"Apply",f_copy_hint:"Copies positions, slats, shading, conditions, areas and window settings. Cover entity, name and window sensors are left alone.",
  f_sunbound_empty:"Empty = no limit. A 0 is a limit: drive only from sunrise or sunset onwards, never before. A negative value allows earlier.",f_sunbound_zero:"A 0 blocks driving until sunrise or sunset – an empty field means “no limit”. To drive earlier, clear the field or enter a negative value.",
  f_sunbound_title:"Extra sun bounds",f_sunbound_hint:"Prevents movements in broad daylight, e.g. when a thunderstorm drops the brightness. Empty = no bound.",f_b_down_sunset:"Down no earlier than X min. before sunset",f_b_up_sunrise:"Up no earlier than X min. before sunrise",
  f_blatest_title:"Fixed time, regardless of lux",f_blatest_hint:"In the dark half of the year the lux threshold is sometimes never reached – the windows above only permit a drive, they never trigger one. This time drives regardless of brightness, once a day. Weekend empty = weekday value.",f_blatest_up_enabled:"Open at the latest at",f_blatest_down_enabled:"Close at the latest at",
  f_shade_hold:"Hold shading (min.)",f_shade_hold_hint:"A passing cloud ends the condition at once and the shutter opens. This keeps the shading up for that long anyway. 0 = open immediately.",
  sec_drive:"Drive commands",sec_drive_sub:"Spacing between two commands",f_min_gap:"Minimum gap between drive commands",f_min_gap_hint:"Radio receivers (433 MHz, HmIP) swallow commands that arrive together. The per-area delay does not help: each area drives on its own. This throttles every drive command, automated or manual. 0 = off.",f_min_gap_off:"off",
  f_frost_cond_sensor:"Tip: with a weather entity configured, Shutter Pilot provides the sensor \"Shutter Pilot Vorhersage Tiefsttemperatur\" for exactly this.",
  sec_vent:"Automatic ventilation",sec_vent_sub:"Drive to the ventilation position when conditions hold",f_vent_enabled:"Ventilate automatically",f_vent_hint:"While every condition holds, the shutters of this area move to their ventilation position and back afterwards. An open window and sun protection take precedence.",f_vent_cond:"Condition",
  sec_frost:"Frost protection when closing",sec_frost_sub:"close only to the frost-protection position in the evening",f_frost_cond:"Condition (optional)",f_frost_cond_hint:"When this condition holds, shutters with a frost-protection position (on the shutter under “Positions”) close only that far in the evening, so the slats cannot freeze to the frame. Everything else runs as scheduled. Wins over partial closing. If nothing should move at all during frost, that is the frost lock (settings and on the shutter) – a separate feature.",f_pos_closed_frost:"Set a frost-protection position",f_pos_closed_frost_hint:"Leaves a gap so the shutter cannot freeze shut.",f_pos_closed_frost_val:"Frost-protection position (evening)",f_sun_cond_on_below:"Switch on below",f_sun_cond_off_above:"Switch off above",f_sun_cond_num_inv_hint:"Frost protection kicks in below the first value and stays on until the second is exceeded.",
  sun_bound_earliest:"no earlier than",sun_bound_latest:"no later than",sun_jitter:"Presence",
  sun_elevation:"Current elevation",sun_offset:"Offset",
  dash_shutter_role_up:"Up drives only via this area",
  dash_shutter_role_down:"Down drives only via this area",
  dash_shutter_role_both:"Up and down drives via this area",
  dash_current_lux:"Current",
  f_brightness_sensor:"Brightness sensor",f_lux_up:"Lux up threshold",f_lux_down:"Lux down threshold",
  f_lux_hint:"The slider covers the fine range; the field beside it takes any value. Outdoor sensors report tens of thousands of lux in summer, where a few hundred is far too low a threshold.",
  f_lux_hold:"Minimum time at the threshold",f_lux_hold_hint:"0 = the first reading drives. Otherwise the lux value has to stay below the down threshold (or above the up threshold) for this many minutes in a row. Catches a stray sensor reading (weather station rebooting, a radio hiccup reporting 0 lx) that would otherwise close the whole house in broad daylight. 2–3 minutes are enough.",
  f_lux_wrong_way:"The up threshold belongs above the down threshold: up happens above it, down below. Put it lower and both rules hold between the two values at once – once the time windows overlap as well, the shutter starts oscillating.",
  f_w_up_from:"Weekday up from",f_w_up_to:"Weekday up to",f_w_down_from:"Weekday down from",f_w_down_to:"Weekday down to",
  f_we_up_from:"Weekend up from",f_we_up_to:"Weekend up to",f_we_down_from:"Weekend down from",f_we_down_to:"Weekend down to",
  f_cover:"Shutter / Cover",f_cover_dup:"This cover entity is already configured as “{name}”. The same shutter twice, in different areas, drives back and forth every minute.",f_window_sensor:"Window/door sensor (optional)",
  f_win_open:"Window state 'open'",f_win_tilt:"Window state 'tilted'",
  f_win_tilt_none:"Disabled (no tilt state)",
  f_win_state_now:"The contact currently reports:",f_win_state_mismatch:"A binary_sensor can never report this state – the contact would always count as closed. Pick \"on\" or \"off\".",
  f_pos_win_open:"Position when window open",f_pos_win_tilt:"Position when window tilted",f_pos_win_2state:"Position when the window is open",
  f_pos_win_tilt_2state_hint:"Your contact only reports open and closed – it cannot tell \"tilted\" apart. So this single value covers both. Set a tilted state above and you get two separate positions.",
  f_lock:"Lock protection (prevents full close when door is open)",
  f_min_pos:"Minimum position when door open",
  f_area_up:"Area (Up)",f_area_down:"Area (Down)",
  f_pos_open:"Position Open",f_pos_closed:"Position Closed",f_pos_sun:"Sun protection position",
  f_refrun:"Reference run (venetian blind)",f_refrun_hint:"At a fixed interval the shutter drives once at night to its configured open and closed positions and back, so position and slat angle do not drift over the months. Skipped (and retried later) if automation is off, lock, storm, privacy or an open window speak against it. For a test run use the \"Reference run\" service.",f_refrun_days:"Interval (days)",f_refrun_time:"Time",f_refrun_weekday:"Weekday",f_refrun_any:"any",f_refrun_monthday:"Day of month (0 = off)",f_refrun_day_hint:"With a weekday it runs on the first matching day once the interval has passed. With a day of month it runs once a month on that day (31 = last day of the month); the interval then does not apply.",f_refrun_full:"Drive to the real end stops",f_refrun_full_hint:"Instead of the shutter's own open and closed positions, drive fully up (100 %) and fully down (0 %); reversed for an inverted scale.",f_open2:"Second opening stage (go fully up later)",f_open2_hint:"The ordinary morning opening stays as set (e.g. only open the slats, height unchanged). From the time set here and when the condition holds, the shutter goes to the second position once a day. Only after a morning drive that really happened, not after a hand move, with an open window, privacy or shading.",f_open2_time:"Time",f_open2_entity:"Condition (empty = none)",f_open2_pos:"Position (second stage)",f_open2_tilt:"Slats (second stage)",f_close2:"Second closing stage (later a night position)",f_close2_hint:"The ordinary evening drive stays as set (e.g. height 0, slats 80). Once it is fully dark outside – or from the time set, or while the condition holds; whatever is set must all apply – the shutter goes to the second position once a night. Only after an evening drive that really reached the ordinary closed position (not on a mild evening or in frost), and not after a hand move, with an open window, privacy or a lock.",f_close2_lux_entity:"Brightness sensor (empty = none)",f_close2_lux:"Dark at most (lx)",f_close2_minutes:"Dark for",f_close2_time:"Not before (empty = any time)",f_close2_no_trigger:"Without a brightness sensor, a time or a condition the second closing stage never runs.",f_close2_pos:"Position (second closing stage)",f_close2_tilt:"Slats (second closing stage)",f_pos_open_frost:"Set a frost-protection opening position",f_pos_open_frost_hint:"In frost the shutter only goes up to this position in the morning instead of all the way into its box, where it can freeze under snow. The same frost condition as for closing applies – the one of the area that drives the shutter up.",f_pos_open_frost_val:"Frost-protection position (morning)",f_insect:"Insect guard (briefly fully up once a day)",f_insect_hint:"Against wasp nests in the box: once a day within the time window the shutter goes to its top stop and straight back, slats included – out of shading too. Skipped when it was fully up that day anyway, and waits with an open window, privacy, a lock, storm, frost or the automation switched off.",f_insect_from:"Not before",f_insect_to:"Not after",f_insect_temp_entity:"Temperature sensor (empty = none)",f_insect_temp_min:"Only from (°C)",f_insect_entity:"Condition, e.g. nobody home (empty = none)",f_privacy_sun:"Second position when the sun is in front of the window",f_privacy_sun_hint:"Uses the sun height and compass direction of this area's shading. While the sun is in front of the window (glare on the TV) privacy uses this second position instead of the first, and switches back when it moves on.",f_privacy_sun_pos:"Position with sun",f_privacy_sun_tilt:"Slats with sun",btn_tilt_less:"Slats −10 %",btn_tilt_more:"Slats +10 %",
  f_insect_invert:"Invert: drive while the condition is “off”",
  f_privacy_entity:"Privacy entity",f_privacy_hint:"While this entity is on (bathroom occupied, light), the shutter stands at the privacy position. It outranks the morning opening, shading and ventilation; the evening close keeps running. Afterwards it returns, or catches up a held morning opening.",f_privacy_invert:"Invert (active when off)",f_privacy_pos:"Privacy position",f_privacy_tilt:"Privacy slats",
  f_privacy2_entity:"Second privacy entity (takes priority)",f_privacy2_hint:"Optional, e.g. bath or shower. While it is on, this position applies instead of the first. When it goes off and the first is still on, the first applies again.",f_privacy2_pos:"Position of the second stage",f_privacy2_tilt:"Slats of the second stage",
  f_sp_lvl_title:"Shading levels",f_sp_lvl_hint:"Up to three more levels above the ordinary shading, each with its own condition (e.g. brightness 2,000 / 4,000 / 6,000 lx). The highest level that holds wins, also against the second position. Set position and slats per shutter; a level a shutter has no entry for is skipped for it.",f_sp_lvl_cond:"Condition level",f_sp_lvl_hold:"Level hold time (min.)",f_shade_pause:"Pause after a hand move",f_shade_pause_hint:"If you change height or slats by hand while the sun is in front of the window, the shading leaves this shutter alone until the sun leaves the window (direction, height, season, time window). A condition dropping out, such as a cloud, does not end the pause. The evening drive still runs.",f_shade_pause_max:"Longest pause (0 = until the sun has gone)",f_sp_lvl_hold_hint:"When a higher level's condition drops out, the shutter stays there this long before returning to the lower one (clouds). 0 = at once.",f_pos_lvl:"Shading level",f_pos_lvl_hint:"Drives to this level as soon as its condition in the area holds. A level without an entry is skipped for this shutter.",f_pos_lvl_val:"Position of this level",f_tilt_lvl:"Slats of this level",
  f_tilt_hand:"Detect slat changes made by hand",f_tilt_hand_hint:"If only the slat angle is changed by hand (height unchanged), it counts like a hand drive: pending catch-up drives and the window cycle are dropped, and the area's override setting applies. For 15 s after any height drive nothing is detected, as some actuators briefly report wrong angles. Off: angle changes are ignored as before.",
  f_lock_replay:"Catch up the restore after the lock",f_lock_replay_hint:"If the lock entity holds back the restore when the window closes (for example an actuator that locks itself while the door is open), the shutter returns to the saved height as soon as the lock ends and the window is closed. Off: it stays where it is.",
  f_window_react:"Move to the ventilation position when the window opens",f_window_react_hint:"On: when the window is opened or tilted, the shutter drives to the position above and back after closing. Off: the contact moves nothing, it only holds back automatic drives while the window is open (with catch-up). Useful for doors and venetian blinds.",f_drive_after_up:"Catch up opening too",f_drive_after_up_hint:"When an opening drive (time or brightness) is due but the window is open or tilted, it runs after the window closes, slat angle included. Useful when open and closed share the same position (venetian blind). Independent of the catch-up option above.",
  f_drive_after:"Catch up when window open or tilted",
  f_drive_after_hint:"If the window is open or tilted when the shutter should close, the drive waits and runs as soon as the window is shut. Until then the shutter stays where it is – unless the next checkbox (“already move to the ventilation position”) is set.",
  f_win_debounce:"Close delay (sec.)",f_win_debounce_hint:"Turning the handle from tilted to open makes the contact report \"closed\" for a moment. This is how long \"closed\" has to hold before the shutter drives back. 0 = react immediately.",
  f_win_open_delay:"Open delay (sec.)",f_win_open_delay_hint:"Some sensors report \"tilted\" and \"open\" one after the other. This is how long the state has to hold before the shutter drives – the contact is then read again and the shutter drives once, to the right position. 0 = react immediately.",
  f_win_keep_open:"Keep open before opening (min.)",f_win_keep_open_hint:"If the scheduled opening is due within this time, the shutter stays up when the window closes instead of driving back down. Not used in brightness mode or when the opening is blocked. 0 = off.",
  f_win_close_delay:"Delay the return after closing (min.)",f_win_close_delay_hint:"How long the shutter waits after the window or door closed before it drives back – on top of the delay above. Meant for the patio door in winter: step out, pull the door shut, and do not get locked out. Opening the door again restarts the wait. 0 = off.",
  mode_label:"View",mode_simple:"Simple",mode_expert:"Expert",mode_simple_hint:"Shows only schedule, positions and window contact. Whatever you already use stays visible.",mode_expert_hint:"Shows every feature.",mode_badge:"Expert",mode_hidden:"Simple view: {n} more settings are available in the expert view.",mode_show_all:"Show all",wiz_title:"Welcome to Shutter Pilot",wiz_intro:"Three steps to your first automation. Everything can be changed later.",wiz_area_title:"Which area?",wiz_area_hint:"An area groups shutters that move together – a floor, for example, or the whole house.",wiz_area_new:"New area",wiz_area_default:"Living area",wiz_mode_title:"What should drive the shutters?",wiz_covers_title:"Which shutters belong to it?",wiz_covers_none:"No cover was found in Home Assistant.",wiz_need_name:"Please enter a name.",wiz_need_cover:"Please select at least one shutter.",wiz_need_sensor:"Please select a brightness sensor.",wiz_back:"Back",wiz_next:"Next",wiz_finish:"Set up",wiz_skip:"Skip",wiz_start:"Guided setup",wiz_done_hint:"Add more areas and shutters in the tabs above. The expert view shows more features.",
  sec_cold:"Frost lock for shutters",sec_cold_sub:"holds automatic drives while it freezes",f_cold_intro:"One outdoor temperature sensor for every shutter with the frost lock ticked. When the temperature falls below the first value it locks; above the second it releases. A failed sensor starts no lock and does not end a running one.",guard_reason_cold:"Frost lock",f_guard_cold:"Outdoor temperature (frost lock)",f_guard_lockout_hint_cold:"After the frost the lock stays on for this long. 0 = release at once, the temperature thresholds are usually enough.",f_cold_catch_up:"Catch up after the frost",f_cold_catch_up_hint:"When the lock ends the shutter drives to where the schedule wants it now (for instance open in the morning). Nothing is caught up if you drove it by hand meanwhile, a window is open or the automation is off.",sec_frostlock:"Interlocks",sec_frostlock_sub:"hold automatic drives",f_frost_lock:"Frost lock for this shutter",f_frost_lock_hint:"Off: as before. On: while it freezes (Settings → Frost lock for shutters) Shutter Pilot starts no drive of its own for this shutter – no schedule, shading, ventilation, window contact, privacy, second opening stage or reference run. The one exception is the frost position it drives to when the frost sets in (only with the automation on and the window closed). By hand and through the services everything always works.",f_frost_lock_pos_on:"Drive to a position in frost",f_frost_lock_position:"Position in frost",f_frost_lock_tilt_on:"Set the slats in frost",f_frost_lock_tilt:"Slats in frost",f_guard_no_threshold_cold:"No threshold is set. Without “Lock below” the frost lock never locks.",f_guard_wrong_way_cold:"The two values do not fit: “Release above” must be equal to or higher than “Lock below”, otherwise it is ignored.",f_guard_bin_hint_cold:"“on” means frost – the frost lock applies while the sensor reports “on”.",f_guard_states_hint_cold:"If the sensor reports one of these states it counts as frost and the frost lock is active.",f_guard_lockout_cold:"Lock time after the frost ends",f_cold_high_warn:"“Lock below {x}” is unusually high – the shutters would often stand still.",f_frost_lock_no_sensor:"No temperature sensor is set for the frost lock in the settings yet – it stays without effect.",
  pick_entity:"Select entity…",
  confirm_del_area:"Really delete area \"{id}\"?",confirm_del_shutter:"Really delete shutter?",
  /* Markisen */
  tab_awnings:"Awnings",
  f_shade_from:"Shade no earlier than",
  f_shade_to:"Shade only until",
  f_shade_hours_hint:"Each bound is optional on its own. Elevation, direction and conditions describe the sun – this describes the household: “during the holidays, do not shade before nine”. A window across midnight does not exist.",
  f_shade_hours_shutter_hint:"Empty means the area's value applies. Meant for the one room that needs a different rule.",
  f_guard_global_only:"Rain and frost protection apply house-wide and live under Settings.",
  f_copy_pick_awning:"– choose an awning –",
  f_copy_hint_awning:"Copies positions, extension, shading, conditions, the shading area and the wind and rain protection. Cover entity and name are left alone.",
  add_awning:"Add awning",
  edit_awning:"Edit awning",
  empty_awnings_list:"No awning configured yet.",
  col_area_shade:"Shading area",
  col_guard:"Protection",
  guard_free:"clear",
  guard_barred:"barred",
  guard_release_in:"released in {min} min",
  guard_reason_wind:"Wind",
  guard_reason_rain:"Rain",
  guard_reason_ice:"Frost",
  guard_lockout_running:"lockout running",
  guard_sensor_dead:"sensor reports nothing",
  sec_awning:"Awning",
  sec_awning_sub:"Entity, name and shading area",
  sec_awning_pos:"Extension",
  sec_awning_pos_sub:"Rest position, shading and sun tracking",
  sec_awning_guard:"Wind and rain protection",
  sec_awning_guard_sub:"Own sensors instead of the global ones",
  sec_awning_dusk:"Retract at dusk",
  sec_awning_dusk_sub:"Without an automatic re-extend",
  f_awning_dusk_cond:"Dusk sensor",
  f_awning_dusk_hint:"Retracts once when the condition holds, and never automatically extends again – extending stays shading's job (if enabled) or a manual one. Without a sensor nothing happens.",
  sec_awning_sun:"Shading",
  sec_awning_sun_sub:"Sun position and conditions",
  sec_guard:"Wind and rain protection for awnings",
  sec_guard_sub:"Applies to every awning without its own sensor",
  sec_guard_none:"No awning or roof window yet – takes effect once you add one",
  f_cover_awning:"Awning entity",
  f_cover_is_shutter:"“{name}” is already configured as a shutter. Converting turns it into an awning – window, slat and closing settings are removed.",
  f_convert_to_awning:"Convert to awning",
  f_awning_auto:"Automation for this awning",
  f_awning_auto_hint:"Off means no shading. Wind and rain protection still applies.",
  f_area_shade:"Shading area",
  f_area_shade_hint:"This area supplies sun elevation, window direction, conditions and hold time. An awning never runs on a schedule.",
  f_pos_retracted:"Rest position (retracted)",
  f_pos_retracted_hint:"Where the awning goes when no shading is needed – usually 0%.",
  f_pos_extended:"Shading (extended)",
  f_pos_extended_hint:"How far it extends to shade. Drives without position feedback only go fully in or fully out.",
  f_track:"Extend further as the sun sinks",
  f_track_hint:"A high sun needs little projection; as it sinks the same area needs more. Two anchor points with a straight line between them.",
  f_track_high_elev:"Sun is high at",
  f_track_high_pos:"… then extend to",
  f_track_low_elev:"Sun is low at",
  f_track_low_pos:"… then extend to",
  f_track_step:"Minimum change",
  f_track_step_hint:"Smaller changes are not driven – otherwise the motor runs a few percent every single minute.",
  f_guard_intro:"Above the threshold means: retract at once and do not extend again. Without a sensor there is no protection; with a sensor that reports nothing the awning stays in.",
  f_guard_ignores_switches:"⚠️ Protection applies even with the master switch and the automation switched off. The only way to switch it off is to remove the sensor.",
  f_guard_wind:"Wind sensor",
  f_guard_rain:"Rain sensor",
  f_guard_ice:"Temperature sensor (frost)",
  f_guard_inherits:"Leave empty to use the sensor from the settings.",
  f_guard_on_above:"Retract above",
  f_guard_off_below:"Release again below",
  f_guard_on_below:"Bar below",
  f_guard_off_above:"Release again above",
  f_guard_hyst_hint:"These two are a switch-on point and a release point behind it, not a range. Without a gap the protection keeps flipping at the threshold.",
  f_guard_bin_hint:"“on” counts as danger – the awning retracts.",
  dash_all_title:"All areas",
  dash_sunrise:"Sunrise",
  dash_sunset:"Sunset",
  dash_temp_max:"High today",
  dash_condition:"Condition today",
  dash_auto_all_on:"Automation all on",
  dash_auto_all_off:"Automation all off",
  dash_prot_all_on:"Shading all on",
  dash_prot_all_off:"Shading all off",
  f_my_position:"“My” position (button or script)",
  f_my_position_hint:"Only for drives that report no position. Somfy RTS and relatives know one taught intermediate stop; without it every intermediate position becomes an end stop.",
  f_my_position_pct:"Which position “My” stands for",
  f_my_position_pct_hint:"When a drive is no more than 15 % away from it, this button is pressed instead of a position being sent.",
  f_guard_states_hint:"The selected states count as danger – the awning retracts and stays in.",
  f_vent_while_open:"Move to the ventilation position while the window is open or tilted",
  f_vent_while_open_hint:"Without this the shutter stays where it is while the window is open or tilted. With it, it moves to the position for “open” or “tilted”, as far as the lock protection allows; the full drive stays pending.",
  f_guard_lockout:"Lockout after the last exceedance",
  f_guard_lockout_hint_wind:"A gust is over in twenty seconds, the awning still must not go straight back out. Every new exceedance restarts the clock.",
  f_guard_lockout_hint_rain:"The fabric is still wet after the last drop. This time keeps the awning in until it can dry. Every new shower restarts it.",
  f_guard_lockout_hint_ice:"Frost does not gust – the threshold alone is usually the whole story, which is why the default is 0. Set a time only if the awning should wait after thawing.",
  f_shade_release_opens:"Open again when the shading day ends",
  f_shade_release_opens_hint:"Once the sun drops below the configured range the shutter otherwise stays at the shading height until the evening schedule closes it. In sun mode that is minutes; in brightness and time mode it can be hours. Ticked, it opens straight away instead.",
  f_shade_only_when_open:"Only shade what is already open",
  f_shade_only_when_open_hint:"Shading and opening are the same drive command with a different number, so a shutter still closed gets driven up to the shading height by the shading rule. Ticked, it stays down until it has opened normally.",
  f_sp_alt_title:"Second shading position",
  f_sp_alt_hint:"While this condition holds, shutters that have a second shading position drive there instead of the ordinary one. Meant for \"go deeper when it is hot\" – a switch, a schedule or a temperature will do. The position itself lives on the shutter.",
  f_sp_alt_cond:"Condition (optional)",
  f_pos_sun_alt:"Set a second shading position",
  f_pos_sun_alt_hint:"Driven while the area's \"second shading position\" condition holds. Without that condition it has no effect.",
  f_pos_sun_alt_val:"Position for the second shading",
  f_pos_sun_entity:"Shading position from an entity (optional)",
  f_pos_sun_entity_hint:"A number from 0 to 100 out of a helper or a template. Wins over both fixed positions and takes effect straight away, even while shading is running. An unreadable value, or one outside 0–100, leaves the configured position in force.",
  f_shading_enabled:"Takes part in the shading",
  f_shading_enabled_hint:"Unticking takes only this shutter out of the shading – schedule, ventilation and window contact keep running. The automation switch on the shutter stops everything instead, the morning opening included.",
  sec_noup:"Block opening",
  sec_noup_sub:"weekend, holidays, leave",
  f_noup_intro:"Affects the automated opening only. Closing and shading keep running – otherwise the house would stand open all evening.",
  f_sun_by_elev:"Drive by sun elevation instead of offset",f_sun_by_elev_hint:"Drives when the sun reaches the set elevation. 0° is about sunrise/sunset, -6° the end of civil twilight. Time bounds and random offset still apply. On a day the elevation is never reached, sunrise/sunset plus offset is used.",f_sun_up_elev:"Open at sun elevation",f_sun_down_elev:"Close at sun elevation",f_no_up_catch_up:"Make up a held-back opening",f_no_up_catch_up_hint:"If the condition kept the shutters down and ends while it is still daytime, they open once. Nothing is made up after a restart or after saving.",f_shade_needs_sensors:"No shading without a sensor value",f_shade_needs_sensors_hint:"If a condition sensor delivers nothing, shading does not start. A running shading stays. Unticked, the sensor is ignored.",f_we_no_up:"Never open on a weekend",
  f_we_no_up_hint:"Sleeping in rather than getting up later. If a special-days sensor is configured above, that one decides – which covers public holidays, school breaks and shift work, and lets anyone who works Saturdays declare it a working day.",
  f_no_up_cond:"Condition \\u201cdo not open\\u201d",
  f_no_up_hint:"While this holds, the shutter stays down in the morning. Suits a holiday or leave helper (on/off), a schedule helper or a select list. Not configured, or an unreadable sensor, means: drive.",
  f_window_sensor_2:"Second window contact (optional)",
  f_window_sensor_2_hint:"For double-casement windows with one contact per leaf. Both are read together: the window counts as open as soon as either reports it. The same states as above apply.",
  sun_prot_switched_off:"Shading switched off",
  f_guard_grace:"Grace for a dead sensor",
  f_guard_grace_hint:"Extending is barred from the first second. Only after this time is an extended awning also pulled in – a sensor blinking out during a restart should not retract the whole house.",
  f_awning_cond_hint:"Conditions set on the awning replace the area's – empty means the area value applies.",
  btn_extend:"Extend",
  btn_retract:"Retract",
  btn_extend_barred:"Barred – wind or rain protection active",
},
fr:{
  wiz_again:"Créer une zone avec l'assistant",wiz_intro_again:"En trois étapes : zone, horaires, volets. Les volets déjà configurés ne sont pas proposés.",wiz_covers_all_done:"Tous les volets de Home Assistant sont déjà configurés.",
  f_no_down_latest:"Fermer au plus tard à",f_no_down_latest_hint:"La zone ferme alors quand même, même si la condition s'applique encore – au cas où un détecteur de présence reste bloqué ou quelqu'un s'endort sur le canapé. Après minuit possible (p. ex. 00:30). Vide : pas de limite.",
  sec_nodown:"Ne pas encore fermer",sec_nodown_sub:"Présence, télé – la fermeture du soir attend",f_no_down_cond:"Ne pas fermer tant que",f_no_down_hint:"Tant que c'est le cas, la fermeture du soir de cette zone attend, p. ex. un détecteur de présence au salon. Elle est rattrapée ensuite, tant que la nuit dure. Vaut pour heure, soleil et luminosité ; les commandes manuelles et les services restent libres. Non renseigné ou capteur illisible : fermer.",f_no_down_delay:"Délai",f_no_down_delay_hint:"Durée pendant laquelle la condition doit être terminée avant de fermer – p. ex. cinq minutes de pièce vide. Si quelqu'un revient, le délai recommence.",
  f_window_none:"Sans contact de fenêtre, il n'y a pas de réglages de fenêtre ici. Choisissez un contact ci-dessus pour régler la position d'aération, la protection anti-blocage et le rattrapage.",f_privacy_tv:"Un téléviseur (media_player) fonctionne aussi : lecture, pause et inactif comptent comme activé.",f_privacy_keep_hint:"Contre l'éblouissement de la télé : sans soleil, le volet reste en place. Ce n'est que lorsque le soleil est devant la fenêtre qu'il va à la position soleil, puis revient.",f_notify_add:"+ Ajouter un destinataire",f_copy_pick_area:"– choisir une zone –",f_copy_hint_area:"Copie le mode, les horaires, l'ombrage, les conditions et tous les autres réglages. Nom, ID et la lumière de suivi restent inchangés ; les volets de la zone ne changent pas.",
  f_emg_autoreset:"Acquitter automatiquement",f_emg_autoreset_hint:"Dès que tous les déclencheurs sont revenus à la normale, l'ouverture d'urgence est acquittée d'elle-même. Seulement si des détecteurs l'ont déclenchée – qui l'a déclenchée par service, interrupteur ou panneau l'acquitte aussi. Un détecteur hors service ne compte pas comme réinitialisé.",f_emg_entities_hint:"Pour acquitter à la main : l'interrupteur « Shutter Pilot Notfallöffnung ausgelöst » et le bouton « Shutter Pilot Notfallöffnung quittieren ». Les deux peuvent figurer sur un tableau de bord.",
  sec_notify:"Notifications",sec_notify_sub:"messages sur le téléphone, p. ex. via l'app Companion",f_notify_intro:"Shutter Pilot envoie un message quand quelque chose ne marche pas. Les destinataires sont des services de notification de Home Assistant ; pour l'app Companion ils s'appellent notify.mobile_app_….",f_notify_enabled:"Envoyer des notifications",f_notify_enabled_hint:"Effet immédiat, sans enregistrer. Aussi disponible comme interrupteur switch.shutter_pilot_benachrichtigungen pour les tableaux de bord et automatisations.",f_notify_targets:"Destinataires",f_notify_none:"Aucun service de notification trouvé. Installez l'app Companion sur le téléphone et connectez-la à Home Assistant.",f_notify_occasions:"Occasions",f_notify_failed:"Mouvement échoué",f_notify_failed_hint:"Nécessite « Vérifier les commandes » et un volet qui indique sa position. Un moteur sans retour de position ne peut pas signaler d'échec.",f_notify_weather:"Mise en sécurité pour vent, pluie ou gel",f_notify_emergency:"Ouverture d'urgence",f_notify_sensor:"Le capteur de protection ne fournit aucune valeur",f_notify_quiet_from:"Silence à partir de",f_notify_quiet_to:"Silence jusqu'à",f_notify_quiet_hint:"Rien n'est envoyé pendant cette période, sauf pour l'ouverture d'urgence. Vide = pas de silence.",f_notify_throttle:"Au plus un message par volet et par occasion et par heure.",btn_notify_test:"Envoyer un message de test",notify_test_sent:"Envoyé à {n} destinataire(s).",notify_test_none:"Rien envoyé – choisissez d'abord un destinataire.",
  sec_advent:"Période de l'Avent",sec_advent_sub:"Le soir partiellement, plus tard entièrement fermé – pour les décorations",f_advent_intro:"Du premier dimanche de l'Avent à l'Épiphanie, les volets concernés ne vont le soir qu'à leur position de l'Avent (ou ne bougent pas) et se ferment entièrement plus tard. La protection antigel passe avant ; un mouvement manuel le soir vaut jusqu'au matin.",f_advent_enable:"Période de l'Avent pour cette zone",f_advent_from:"Début (JJ.MM.)",f_advent_first:"vide = 1er dimanche de l'Avent",f_advent_to:"Fin (JJ.MM.)",f_advent_evening:"Le soir",f_advent_ev_pos:"aller à la position de l'Avent des volets",f_advent_ev_stay:"ne pas bouger, laisser ouvert",f_advent_time:"Fermer entièrement à",f_advent_time_we:"Fermer entièrement le week-end à (vide = comme en semaine)",f_advent_entity:"Ou fermer entièrement dès que cette entité est active",f_advent_invert:"Inverser : fermer quand elle s'éteint (p. ex. guirlande)",f_advent_no_trigger:"Sans heure ni entité, les volets restent toute la nuit en position de l'Avent.",f_advent_shutters_hint:"Les volets participants et leur position du soir se règlent sur chaque volet.",f_advent_shutter:"Participe à la période de l'Avent",f_advent_shutter_hint:"Le soir seulement en position de l'Avent, entièrement fermé à l'heure de la zone.",f_advent_area_off:"La période de l'Avent n'est pas activée dans la zone de fermeture – rien ne se passe.",f_advent_pos:"Position de l'Avent",f_advent_tilt:"Lamelles en position de l'Avent",f_md_invalid:"Veuillez saisir JJ.MM., p. ex. 06.01.",dash_advent_late:"fermé entièrement à",dash_advent_trigger:"ou via",dash_advent_done:"maintenant entièrement fermé",
  sec_emergency:"Ouverture d'urgence",sec_emergency_sub:"une alarme ouvre tous les volets",f_emg_intro:"Quand l'un de ces déclencheurs (p. ex. un détecteur de fumée) passe à « on », Shutter Pilot ouvre aussitôt tous les volets – même ceux fermés à la main – et ne lance plus aucun mouvement automatique pour eux jusqu'à acquittement. La commande manuelle reste possible. Stores bannes et fenêtres de toit ne participent pas. Cela ne remplace pas une solution certifiée de protection incendie.",f_emg_entity:"Déclencheur {n}",f_emg_resume:"Reprendre l'automatisme après l'acquittement",f_emg_resume_hint:"Désactivé : rien n'est rattrapé après l'acquittement, le prochain mouvement prévu s'applique. Activé : les volets vont là où l'automatisme les veut maintenant (comme le service « Reprendre l'automatisme »).",btn_emg_test:"Tester l'ouverture d'urgence",f_emg_test_hint:"Déclenche vraiment l'ouverture d'urgence : tous les volets montent. Acquittez ensuite dans l'en-tête. Valable pour les réglages enregistrés – enregistrez d'abord.",f_emg_test_confirm:"Tous les volets vont vraiment s'ouvrir. Continuer ?",emg_banner_title:"Ouverture d'urgence active",emg_banner_since:"depuis {t} – automatisme des volets suspendu",emg_banner_trigger:"Déclenchée par : {s}",emg_btn_reset:"Acquitter",emg_reset_blocked:"Un déclencheur signale encore : {s}. Acquitter quand même ?",f_emg_ignore:"Ignorer l'ouverture d'urgence",f_emg_ignore_hint:"Désactivé (défaut) : en cas d'ouverture d'urgence ce volet monte et son automatisme est suspendu. Activé : il suit son automatisme comme s'il n'y avait pas d'urgence.",
  f_copy_pick_window:"– choisir une fenêtre de toit –",
  f_copy_hint_window:"Copie positions, conditions, la zone et la protection pluie, vent et gel. Entité et nom restent inchangés.",
  tab_windows:"Fenêtres de toit",
  add_window:"Ajouter une fenêtre de toit",
  edit_window:"Modifier la fenêtre de toit",
  empty_windows_list:"Aucune fenêtre de toit configurée.",
  f_cover_window:"Entité fenêtre",
  sec_window:"Général",
  sec_window_sub:"Entité, nom, zone",
  sec_window_pos:"Positions",
  sec_window_pos_sub:"fermée, entrebâillement, grande ouverte",
  f_pos_window_closed:"Fermée",
  f_pos_window_closed_hint:"La position sûre. C'est là que la protection l'amène en cas de pluie, de vent ou de gel.",
  f_pos_window_vent:"Entrebâillement",
  f_pos_window_vent_hint:"Ouverture tant que les conditions de la zone sont remplies.",
  f_pos_window_open:"Grande ouverte",
  f_pos_window_open_hint:"Uniquement pour le bouton manuel. L'automatisme vise l'entrebâillement.",
  f_window_auto:"Automatisme pour cette fenêtre",
  f_window_auto_hint:"Désactivé : commande manuelle seule. La protection reste active.",
  sec_window_guard:"Protection pluie, vent et gel",
  sec_window_guard_sub:"ferme la fenêtre quand il le faut",
  f_window_guard_intro:"La protection ferme la fenêtre immédiatement et la maintient fermée pendant le délai configuré. Les capteurs sont dans les réglages ; seul le vent peut être défini par fenêtre.",
  f_window_safety_hint:"⚠️ Ne comptez pas uniquement là-dessus : entre la première goutte et la fenêtre fermée il y a la station météo, Home Assistant et le temps de course du moteur. Un capteur de pluie sur la fenêtre ferme sans cette chaîne.",
  sec_window_sun:"Quand elle s'ouvre",
  sec_window_sun_sub:"Conditions, plage horaire",
  f_window_cond_hint:"Sans condition la fenêtre ne s'ouvre jamais d'elle-même. La température intérieure est la plus courante ; hauteur et orientation du soleil sont désactivables.",
  f_convert_to_window:"Reprendre comme fenêtre de toit",
  f_sun_cond_wrong_way:"Ces deux valeurs sont inversées. Il s’agit d’un seuil de déclenchement avec un seuil de levée EN DESSOUS, pas d’une plage de–à. Telle quelle, la seconde valeur est ignorée et la condition est remplie pratiquement en permanence. Pour une plage d’orientations, utilisez « Seulement si la fenêtre est bien orientée ».",
  f_geo_override_values_hint:"Ces deux valeurs remplacent désormais celles de la zone – même si vous n’y touchez pas.",
  sec_export:"Exporter les réglages",
  sec_export_sub:"pour les rapports d’erreur du forum",
  f_export_hint:"Génère un rapport avec tous les réglages, les valeurs actuelles des capteurs et la décision d’ombrage de cet instant précis – volet par volet, avec sa justification. Collez-le sur le forum et personne n’aura à deviner ce qui est configuré. Il ne contient que les réglages propres à Shutter Pilot et les noms des entités que vous avez choisies : aucun identifiant, aucune localisation.",
  btn_export:"Générer le rapport",
  btn_export_copy:"Copier",
  btn_export_copied:"Copié ✓",
  btn_export_download:"Télécharger",
  tab_settings:"Réglages",
  f_season_all:"toute l'année",
  month_1:"Janvier",
  month_2:"Février",
  month_3:"Mars",
  month_4:"Avril",
  month_5:"Mai",
  month_6:"Juin",
  month_7:"Juillet",
  month_8:"Août",
  month_9:"Septembre",
  month_10:"Octobre",
  month_11:"Novembre",
  month_12:"Décembre",
  sec_basics:"Général",sec_basics_sub:"nom, mode, intervalle entre les mouvements",sec_calendar_sub:"jours fériés, décalage aléatoire, priorité manuelle",sec_sunprotect_sub:"hauteur du soleil, direction, conditions",sec_shutter_sub:"entité, nom, automatisation",sec_positions_sub:"ouvert, fermé, protection solaire, gel",
  sec_schedule:"Horaire",
  sec_schedule_time:"par heure",
  sec_schedule_brightness:"par luminosité",
  sec_schedule_sun:"par position solaire",
  sec_calendar:"Calendrier & commande manuelle",
  sec_sunprotect:"Protection solaire",
  sec_light:"Lumière",
  sec_light_sub:"allumer à la fermeture",
  sec_shutter:"Volet",
  sec_areas:"Zones",
  sec_areas_sub:"quelle zone commande la montée et la descente",
  sec_positions:"Positions",
  sec_window:"Fenêtre & aération",
  sec_window_sub:"contacts, position d'aération, anti-enfermement",
  sec_slats:"Lames",
  sec_storm:"Protection vent store à lamelles",sec_storm_sub:"monte en cas de tempête et reste immobile",f_storm_guard:"Protection vent pour ce store",f_storm_guard_hint:"Désactivé : comme avant. Activé : par vent il monte aussitôt à la position tempête et ne lance aucun mouvement automatique (heure, luminosité, ombrage) tant que la tempête dure. La commande manuelle reste possible. Après la tempête seule la retenue est levée, rien n'est rattrapé. La protection agit même avec l'automatisme éteint.",f_storm_position:"Position tempête",f_storm_tilt:"Lamelles en cas de tempête",f_guard_rwind:"Capteur de vent pour stores",f_guard_lockout_hint_rwind:"Après la dernière alarme le store reste retenu aussi longtemps. Chaque nouvelle alarme relance le délai.",sec_rwind:"Capteur de vent pour stores à lamelles",sec_rwind_sub:"séparé des stores bannes",f_rwind_intro:"Un capteur de vitesse du vent avec son propre seuil ou un capteur binaire d'alarme (on = tempête), par exemple de la station météo. Valable pour tous les stores avec protection vent sans capteur propre. Les réglages des stores bannes restent inchangés.",f_lock_entity:"Entité de blocage",f_lock_entity_hint:"Tant qu'elle est on, Shutter Pilot n'envoie rien d'automatique à ce volet, par exemple lors d'une alarme vent de l'actionneur ou du nettoyage des vitres. La commande manuelle fonctionne toujours. Rien n'est rattrapé ensuite ; le prochain mouvement prévu s'applique.",
  f_keep_position:"Laisser la hauteur inchangée",f_keep_position_on:"La hauteur reste où elle est – seules les lamelles bougent.",f_keep_tilt:"Laisser les lamelles inchangées",f_keep_tilt_on:"Les lamelles restent comme elles sont – seule la hauteur bouge.",f_tilt_after_position:"N'envoyer les lamelles qu'une fois la hauteur atteinte",f_tilt_after_position_hint:"De nombreux actionneurs KNX réinitialisent l'angle après un déplacement en hauteur. Avec cette option Shutter Pilot attend que la hauteur soit atteinte, puis envoie l'angle. Au bout de trois minutes au plus il est envoyé dans tous les cas.",
  btn_reorder:"Modifier l'ordre",btn_reorder_done:"Terminé",reorder_hint:"Les volets partent de haut en bas, avec le délai de la zone entre eux. Déplacez-les avec les flèches ; l'ordre est enregistré après quelques secondes.",btn_move_up:"Monter",btn_move_down:"Descendre",f_guard_no_threshold:"Aucun seuil n'est saisi. Sans seuil, le capteur compte comme danger : le store reste rentré.",f_guard_wrong_way:"Les deux valeurs ne vont pas ensemble : la seconde est le point de levée et doit se trouver du côté sûr de la première. Vérifiez aussi la case Inverser le sens : pour une température trop froide, elle doit être cochée.",
  sec_slats_sub:"stores vénitiens uniquement",
  ent_matching:"Correspondants",
  ent_others:"Tous les autres",
  ent_more:"… et {n} de plus – affinez la recherche",
  clear:"Effacer",
  menu:"Menu",
  admin_only:"La configuration est réservée aux administrateurs.",
  f_shutter_auto:"Automatisme actif",
  f_shutter_auto_hint:"Désactivé : ce volet n'est plus commandé par aucun automatisme – ni par l'heure, la luminosité, la position du soleil ou le contact de fenêtre. La commande manuelle et les boutons du tableau de bord restent actifs. Prévu pour un volet défectueux, sans perdre ses réglages.",
  dash_shutter_auto_off:"automatisme désactivé",
  btn_vent:"Aérer",
  f_window_tilt_sensor:"Capteur supplémentaire basculé (optionnel)",
  f_window_tilt_sensor_hint:"Nécessaire uniquement si votre fenêtre expose deux entités distinctes.",
  f_sun_cond_title:"Conditions supplémentaires",
  f_sun_cond_hint:"N'ombrage que si ces conditions sont remplies. Vide = aucune condition.",
  f_sun_cond_a:"Condition 1 (optionnel)",
  f_sun_cond_b:"Condition 2 (optionnel)",
  f_sun_cond_on:"Ombrager au-dessus de",
  f_sun_cond_off:"Lever en dessous de",
  f_cond_on:"S'applique à partir de",
  f_cond_off:"Annuler en dessous de",
  f_cond_num_hint:"« Annuler en dessous de » peut être inférieur à « S'applique à partir de » – l'écart évite les oscillations autour du seuil. Vide = même valeur.",
  f_close_cond_both_hint:"Si les deux conditions sont renseignées, les deux doivent être remplies le soir.",
  f_sun_cond_num_hint:"L'écart entre les deux seuils évite les oscillations. Vide = même valeur.",
  f_sun_cond_bin_hint:"Interrupteur ou capteur binaire : rempli tant qu'il est actif – aucun seuil nécessaire.",
  f_cond_invert_label:"Inverser le sens",
  f_cond_invert_hint:"À cocher si ce capteur indique le contraire – par ex. si « off » signifie ici pluie ou froid.",
  filter_entity:"Rechercher…",no_match:"Aucun résultat",
  entity_missing:"Entité introuvable – renommée ou indisponible.",
  own_entity_warn:"C’est un interrupteur ou capteur de Shutter Pilot lui-même : il indique ce que l’automatisme vient de décider. Relu comme mesure, cela crée une boucle. Indiquez ici le vrai capteur.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Capteur jours particuliers (optionnel)",
  f_workday_hint:"Un capteur binaire qui indique « on » les jours normaux. « off » active l'horaire du week-end – jours fériés, vacances, travail posté et **vacances scolaires**. Exemple : capteur vacances « on » pendant l'école ; régler « montée week-end » sur 09:00 et laisser « descente week-end » vide, le volet reste baissé jusqu'à neuf heures pendant les vacances. Sans capteur, samedi et dimanche comptent.",
  f_random_offset:"Décalage aléatoire (simulation de présence)",
  f_random_offset_hint:"Décale les horaires de ± cette valeur, tiré une fois par jour. 0 = désactivé.",
  f_manual_override:"Position manuelle",
  f_manual_override_hint:"Durée pendant laquelle une position manuelle bloque l'automatisme.",
  f_override_never:"Jusqu'à la prochaine fermeture",
  f_override_daily:"Seulement le même jour",
  f_override_next_action:"L'automatisme est prioritaire",
  f_azimuth:"Uniquement si le soleil fait face aux fenêtres",
  f_azimuth_hint:"N'ombrage que lorsque le soleil est réellement devant les fenêtres.",
  f_azimuth_preset:"Point cardinal",
  f_azimuth_min:"Azimut de",
  f_azimuth_max:"Azimut à",
  compass_north:"Nord",
  compass_east:"Est",
  compass_south:"Sud",
  compass_west:"Ouest",
  f_tilt:"Piloter les lames (store vénitien)",
  f_tilt_hint:"Règle l'angle des lames en plus de la hauteur.",
  f_tilt_unsupported:"Cette entité n'indique aucune prise en charge des lames – le réglage sera ignoré.",
  f_tilt_open:"Lames Ouvertes",
  f_tilt_closed:"Lames Fermées",
  f_tilt_sun:"Lames protection solaire",
  sun_prot_direction:"Orientation des fenêtres",
  sun_azimuth:"Azimut solaire",
  sun_prot_wrong_dir:"le soleil ne fait pas face aux fenêtres",
  tab_dashboard:"Tableau de bord",tab_areas:"Zones",tab_shutters:"Volets",
  subtitle:"{a} zones, {s} volets",loading:"Chargement…",
  mode_time:"Horaire",mode_brightness:"Luminosité",mode_sun:"Position solaire",mode_none:"Aucun horaire",
  mode_none_hint:"La zone ne se déplace ni à l’heure, ni selon la luminosité ou la position du soleil – seuls l’ombrage et l’aération s’appliquent. L’automatisme de la zone doit rester activé. À la fin de la journée d’ombrage, le volet s’ouvre toujours, sinon rien ne le déplacerait plus.",
  f_needs_schedule:"Sans mode de commande, cela n’a aucun effet : il n’y a aucune montée ni descente à laquelle se rattacher. Les valeurs restent enregistrées.",
  shutter_s:"volet",no_shutters:"Aucun volet",auto:"Automatique",
  btn_up:"Monter",btn_stop:"Stop",btn_down:"Descendre",btn_sun:"Protection solaire",
  btn_add:"Ajouter",btn_save:"Enregistrer",btn_cancel:"Annuler",
  empty_areas:"Aucune zone configurée.",empty_areas_list:"Aucune zone créée.",empty_shutters_list:"Aucun volet créé.",
  add_area:"Ajouter zone",edit_area:"Modifier zone",add_shutter:"Ajouter volet",edit_shutter:"Modifier volet",
  col_name:"Nom",col_id:"ID",col_mode:"Mode",col_shutters:"Volets",
  col_cover:"Entité cover",col_area_up:"Zone Montée",col_area_down:"Zone Descente",col_window:"Fenêtre",
  f_name:"Nom",f_mode:"Mode de contrôle",f_drive_delay:"Délai entre volets (sec.)",
  f_sun_protect:"Protection solaire",f_elev_thresh:"Seuil élévation (°)",
  f_light_entity:"Lampe/interrupteur descente",f_light_brightness:"Luminosité lampe (%)",
  f_time_up:"Semaine montée",f_time_down:"Semaine descente",
  f_time_we_up:"Week-end montée",f_time_we_down:"Week-end descente",
  f_sunrise_off:"Décalage lever (min.)",f_sunset_off:"Décalage coucher (min.)",
  sun_next_rise:"Prochain lever",sun_next_set:"Prochain coucher",
  sun_trigger_up:"Montée à",sun_trigger_down:"Descente à",
  f_sun_cond_add:"Saisir un état puis Entrée",f_sun_cond_add_hint:"Un capteur texte n’indique que son état actuel – ajoutez les autres à la main ici. La casse n’a pas d’importance.",
  f_bound_none:"aucune limite – toucher pour définir",f_bounds_title:"Au plus tôt / au plus tard",f_bounds_hint:"Ramène l’instant calculé d’après le soleil dans une plage horaire. Par exemple : suivre le soleil, mais jamais avant 07:30 ni après 09:00. Vide = aucune limite.",f_bounds_we_hint:"Week-end – vide signifie que la valeur de semaine s’applique.",f_earliest_up:"Montée au plus tôt",f_latest_up:"Montée au plus tard",f_earliest_down:"Descente au plus tôt",f_latest_down:"Descente au plus tard",f_we_earliest_up:"WE montée au plus tôt",f_we_latest_up:"WE montée au plus tard",f_we_earliest_down:"WE descente au plus tôt",f_we_latest_down:"WE descente au plus tard",f_shutter_cond_hint:"Conditions propres à cette fenêtre, par ex. un capteur de luminosité juste à la fenêtre ou la température de la pièce. Laisser vide pour utiliser la condition de la zone.",sec_verify:"Vérifier les commandes",sec_verify_sub:"pour les volets qui perdent des ordres",f_verify_hint:"Vérifie après chaque commande automatique si la position a réellement été atteinte, et répète sinon. Utile pour les volets radio qui perdent parfois un ordre.",f_verify_enabled:"Vérifier les commandes",f_verify_after:"Vérifier après",f_verify_tolerance:"Écart toléré",f_verify_retries:"Nouvelles tentatives",f_verify_event_hint:"En cas d’échec définitif, la valeur enregistrée est corrigée et l’événement shutter_pilot_cover_failed est émis.",sec_weather:"Météo",sec_weather_sub:"base des conditions d’ombrage",f_weather_entity:"Entité météo",f_weather_hint:"Facultatif. Si renseignée, Shutter Pilot récupère lui-même les prévisions du jour et fournit des capteurs utilisables dans les conditions ci-dessous.",f_weather_sensors_hint:"Disponible comme : température maximale, température minimale et condition prévues.",w_temp_max:"Maximale du jour",w_condition:"Temps du jour",w_updated:"Dernière récupération",f_sun_cond_n:"Condition {n} (facultatif)",f_sun_cond_states:"États autorisés",f_sun_cond_states_hint:"L’ombrage ne fonctionne que tant que le capteur indique l’un des états sélectionnés.",f_season:"Saison d’ombrage",f_season_hint:"N’ombrager que pendant ces mois. La plage peut passer le nouvel an, par ex. octobre à mars.",sec_altclose:"Fermeture partielle",sec_altclose_sub:"par ex. partiellement les soirs chauds",f_close_cond:"Condition (facultatif)",f_close_cond_hint:"Si cette condition est remplie le soir, les volets avec une position partielle ne se ferment que jusque-là.",f_pos_closed_alt:"Utiliser une position de fermeture partielle",f_pos_closed_alt_val:"Partiellement fermé",f_pos_closed_alt_hint:"Ne s’applique que si la zone a une condition de fermeture et qu’elle est remplie.",sec_shutter_sun:"Protection solaire",sec_shutter_sun_sub:"utile seulement pour une autre orientation",f_geo_override:"Orientation propre à ce volet",f_geo_override_hint:"Normalement les valeurs de la zone s’appliquent. À activer uniquement si cette fenêtre est orientée autrement que les autres de la zone.",f_elev_min:"Protection solaire à partir de (°)",
  f_elev_enabled:"Vérifier la hauteur du soleil",
  f_elev_enabled_hint:"Désactivé : la hauteur du soleil n'intervient pas, seules les conditions décident. Utile si un capteur de luminosité est posé à la fenêtre – il mesure déjà le soleil.",
  f_temp_sensor:"Température de la pièce (affichage seul, facultatif)",
  f_temp_sensor_hint:"Affichée sur la carte du tableau de bord, sans aucun effet. Comme condition, un capteur de température se règle sous « Protection solaire » ou « Fermeture partielle ».",
  dash_room_temp:"Température",f_elev_max:"Protection solaire jusqu’à (°)",master_switch:"Système actif",sun_prot_active:"Protection solaire active",sun_prot_inactive:"Protection solaire inactive",sun_prot_range:"Plage de hauteur",
  sun_prot_cond_pending:"Hauteur du soleil correcte – conditions pas encore remplies",f_sun_off_hint:"Plus décale plus tard, moins plus tôt : −15 agit un quart d'heure avant le lever ou le coucher, +15 un quart d'heure après.",btn_duplicate:"Dupliquer",copy_suffix:"(copie)",sun_prot_waiting:"En attente de la hauteur du soleil",
  f_blind_drive:"Le moteur ne renvoie pas de position (à l’aveugle)",f_blind_drive_hint:"Pour la radio unidirectionnelle comme Somfy RTS. Shutter Pilot utilise alors la dernière position envoyée.",
  f_copy_from:"Reprendre les réglages de",f_copy_pick:"– choisir un volet –",f_copy_btn:"Appliquer",f_copy_hint:"Copie positions, lamelles, ombrage, conditions, zones et réglages de fenêtre. Entité, nom et capteurs restent inchangés.",
  f_sunbound_empty:"Vide = aucune limite. Un 0 est une limite : trajet seulement à partir du lever ou du coucher du soleil, jamais avant. Une valeur négative autorise plus tôt.",f_sunbound_zero:"Un 0 bloque le trajet jusqu’au lever ou au coucher du soleil – un champ vide signifie « aucune limite ». Pour rouler plus tôt, videz le champ ou saisissez une valeur négative.",
  f_sunbound_title:"Limites solaires supplémentaires",f_sunbound_hint:"Empêche les mouvements en plein jour, par ex. lors d’un orage. Vide = aucune limite.",f_b_down_sunset:"Descente au plus tôt X min. avant le coucher",f_b_up_sunrise:"Montée au plus tôt X min. avant le lever",
  f_blatest_title:"Heure fixe, sans le lux",f_blatest_hint:"En hiver le seuil de luminosité n’est parfois jamais atteint – les plages ci-dessus autorisent seulement, elles ne déclenchent rien. Cette heure agit indépendamment de la luminosité, une fois par jour. Week-end vide = valeur de semaine.",f_blatest_up_enabled:"Monter au plus tard à",f_blatest_down_enabled:"Descendre au plus tard à",
  f_shade_hold:"Maintenir l’ombrage (min.)",f_shade_hold_hint:"Un nuage met fin à la condition immédiatement. L’ombrage est malgré tout maintenu pendant cette durée. 0 = ouvrir tout de suite.",
  sec_drive:"Commandes",sec_drive_sub:"Espacement entre deux commandes",f_min_gap:"Écart minimal entre commandes",f_min_gap_hint:"Les récepteurs radio ignorent les commandes simultanées. Le délai par zone n’y suffit pas. Ici chaque commande est espacée. 0 = désactivé.",f_min_gap_off:"désactivé",
  f_frost_cond_sensor:"Astuce : avec une entité météo configurée, Shutter Pilot fournit le capteur « Shutter Pilot Vorhersage Tiefsttemperatur ».",
  sec_vent:"Aération automatique",sec_vent_sub:"Aller en position d’aération si les conditions sont remplies",f_vent_enabled:"Aérer automatiquement",f_vent_hint:"Tant que toutes les conditions sont remplies, les volets vont en position d’aération puis reviennent. Une fenêtre ouverte et la protection solaire sont prioritaires.",f_vent_cond:"Condition",
  sec_frost:"Antigel à la fermeture",sec_frost_sub:"le soir, fermer seulement jusqu'à la position antigel",f_frost_cond:"Condition (optionnel)",f_frost_cond_hint:"Si cette condition est remplie, les volets avec une position antigel (sur le volet, sous « Positions ») ne se ferment le soir que jusque-là, pour que les lames ne gèlent pas contre le cadre. Le reste suit le programme. Prioritaire sur la fermeture partielle. Si rien ne doit bouger pendant le gel, c'est le blocage gel (paramètres et sur le volet) – une fonction distincte.",f_pos_closed_frost:"Définir une position antigel",f_pos_closed_frost_hint:"Laisse un jeu pour éviter le gel.",f_pos_closed_frost_val:"Position antigel (le soir)",f_sun_cond_on_below:"Activer en dessous de",f_sun_cond_off_above:"Désactiver au-dessus de",f_sun_cond_num_inv_hint:"La protection s’active sous la première valeur et reste active jusqu’au dépassement de la seconde.",
  sun_bound_earliest:"au plus tôt",sun_bound_latest:"au plus tard",sun_jitter:"Présence",
  sun_elevation:"Élévation actuelle",sun_offset:"Décalage",
  dash_shutter_role_up:"Montée seulement via cette zone",
  dash_shutter_role_down:"Descente seulement via cette zone",
  dash_shutter_role_both:"Montée et descente via cette zone",
  dash_current_lux:"Actuel",
  f_brightness_sensor:"Capteur luminosité",f_lux_up:"Seuil lux montée",f_lux_down:"Seuil lux descente",
  f_lux_hint:"Le curseur couvre la plage fine ; le champ à côté accepte n’importe quelle valeur. Les capteurs extérieurs relèvent des dizaines de milliers de lux en été.",
  f_lux_hold:"Durée minimale au seuil",f_lux_hold_hint:"0 = la première mesure déclenche. Sinon la valeur lux doit rester sous le seuil de descente (ou au-dessus du seuil de montée) pendant autant de minutes d’affilée. Filtre une mesure aberrante du capteur (station météo qui redémarre, coupure radio à 0 lx) qui fermerait sinon toute la maison en plein jour. 2–3 minutes suffisent.",
  f_lux_wrong_way:"Le seuil de montée doit être au-dessus du seuil de descente : on monte au-dessus, on descend en dessous. S'il est plus bas, les deux règles s'appliquent en même temps entre les deux valeurs – et si les plages horaires se recoupent, le volet oscille.",
  f_w_up_from:"Sem. montée de",f_w_up_to:"Sem. montée à",f_w_down_from:"Sem. descente de",f_w_down_to:"Sem. descente à",
  f_we_up_from:"WE montée de",f_we_up_to:"WE montée à",f_we_down_from:"WE descente de",f_we_down_to:"WE descente à",
  f_cover:"Volet / Cover",f_cover_dup:"Cette entité cover est déjà configurée sous « {name} ». Le même volet deux fois, dans des zones différentes, monte et descend chaque minute.",f_window_sensor:"Capteur fenêtre (optionnel)",
  f_win_open:"État fenêtre 'ouverte'",f_win_tilt:"État fenêtre 'basculée'",f_win_tilt_none:"Désactivé",
  f_win_state_now:"Le contact indique actuellement :",f_win_state_mismatch:"Un binary_sensor ne peut jamais avoir cet état – le contact serait toujours considéré comme fermé. Choisissez « on » ou « off ».",
  f_pos_win_open:"Position fenêtre ouverte",f_pos_win_tilt:"Position fenêtre basculée",f_pos_win_2state:"Position quand la fenêtre est ouverte",
  f_pos_win_tilt_2state_hint:"Votre contact ne signale qu'ouvert et fermé – il ne distingue pas « basculé ». Cette valeur unique couvre donc les deux cas. Renseignez un état basculé ci-dessus pour obtenir deux positions distinctes.",
  f_lock:"Protection anti-enfermement",f_min_pos:"Position min. porte ouverte",
  f_area_up:"Zone (Montée)",f_area_down:"Zone (Descente)",
  f_pos_open:"Position Ouvert",f_pos_closed:"Position Fermé",f_pos_sun:"Position protection solaire",
  f_refrun:"Course de référence (store à lamelles)",f_refrun_hint:"À intervalle fixe, le volet se rend une fois la nuit aux positions ouverte et fermée configurées puis revient, pour que position et angle ne dérivent pas au fil des mois. Ignoré (et repris plus tard) si automatisation coupée, verrou, tempête, confidentialité ou fenêtre ouverte s'y opposent. Pour un essai, utilisez le service « Course de référence ».",f_refrun_days:"Intervalle (jours)",f_refrun_time:"Heure",f_refrun_weekday:"Jour de la semaine",f_refrun_any:"indifférent",f_refrun_monthday:"Jour du mois (0 = désactivé)",f_refrun_day_hint:"Avec un jour de la semaine, il part le premier jour correspondant après l'intervalle. Avec un jour du mois, une fois par mois ce jour-là (31 = dernier jour du mois) ; l'intervalle ne s'applique alors pas.",f_refrun_full:"Aller jusqu'aux vraies butées",f_refrun_full_hint:"Au lieu des positions ouverte et fermée propres, aller tout en haut (100 %) et tout en bas (0 %), inversé pour une échelle inversée.",f_open2:"Seconde étape d'ouverture (monter ensuite complètement)",f_open2_hint:"L'ouverture du matin reste comme réglée (par ex. seulement ouvrir les lamelles, hauteur inchangée). À partir de l'heure indiquée et si la condition est remplie, le volet va une fois par jour à la seconde position. Seulement après une ouverture du matin effectivement faite, pas après un déplacement manuel, ni avec fenêtre ouverte, confidentialité ou ombrage.",f_open2_time:"Heure",f_open2_entity:"Condition (vide = aucune)",f_open2_pos:"Position (seconde étape)",f_open2_tilt:"Lamelles (seconde étape)",f_close2:"Seconde étape de fermeture (ensuite une position de nuit)",f_close2_hint:"La fermeture du soir reste comme réglée (par ex. hauteur 0, lamelles 80). Quand il fait complètement nuit dehors – ou à partir de l'heure, ou si la condition est remplie ; tout ce qui est réglé doit s'appliquer –, le volet va une fois par nuit à la seconde position. Seulement après une fermeture du soir réellement arrivée à la position fermée normale (pas en soirée douce ni par gel), pas après un déplacement manuel, ni avec fenêtre ouverte, confidentialité ou verrou.",f_close2_lux_entity:"Capteur de luminosité (vide = aucun)",f_close2_lux:"Nuit à partir de (lx, au plus)",f_close2_minutes:"Durée d'obscurité",f_close2_time:"Pas avant (vide = à toute heure)",f_close2_no_trigger:"Sans capteur de luminosité, heure ou condition, la seconde étape de fermeture ne s'exécute jamais.",f_close2_pos:"Position (seconde étape de fermeture)",f_close2_tilt:"Lamelles (seconde étape de fermeture)",f_pos_open_frost:"Définir une position anti-gel à l'ouverture",f_pos_open_frost_hint:"Par gel, le volet ne monte le matin que jusqu'à cette position au lieu de rentrer complètement dans le caisson, où il peut geler sous la neige. La même condition de gel qu'à la fermeture s'applique – celle de la zone qui fait monter le volet.",f_pos_open_frost_val:"Position anti-gel (matin)",f_insect:"Protection insectes (brièvement tout en haut une fois par jour)",f_insect_hint:"Contre les nids de guêpes dans le caisson : une fois par jour dans la plage horaire, le volet va jusqu'à la butée haute et revient aussitôt, lamelles comprises – même depuis l'ombrage. Ignoré s'il a déjà été tout en haut ce jour-là, et attend en cas de fenêtre ouverte, confidentialité, verrou, tempête, gel ou automatisation coupée.",f_insect_from:"Pas avant",f_insect_to:"Pas après",f_insect_temp_entity:"Capteur de température (vide = aucun)",f_insect_temp_min:"Seulement à partir de (°C)",f_insect_entity:"Condition, p. ex. personne à la maison (vide = aucune)",f_privacy_sun:"Seconde position quand le soleil est devant la fenêtre",f_privacy_sun_hint:"Utilise la hauteur et la direction du soleil de l'ombrage de cette zone. Quand le soleil est devant la fenêtre (éblouissement sur la télé), la confidentialité prend cette seconde position et revient à la première quand il s'éloigne.",f_privacy_sun_pos:"Position avec soleil",f_privacy_sun_tilt:"Lamelles avec soleil",btn_tilt_less:"Lamelles −10 %",btn_tilt_more:"Lamelles +10 %",
  f_insect_invert:"Inverser : rouler quand la condition est désactivée",
  f_privacy_entity:"Entité de confidentialité",f_privacy_hint:"Tant que cette entité est active (salle de bains occupée, lumière), le volet reste en position de confidentialité. Prioritaire sur l'ouverture du matin, l'ombrage et l'aération ; la fermeture du soir continue. Ensuite il revient, ou rattrape l'ouverture retenue.",f_privacy_invert:"Inverser (actif si désactivé)",f_privacy_pos:"Position de confidentialité",f_privacy_tilt:"Lamelles de confidentialité",
  f_privacy2_entity:"Seconde entité de confidentialité (prioritaire)",f_privacy2_hint:"Facultatif, p. ex. bain ou douche. Tant qu’elle est active, cette position remplace la première. Quand elle s’éteint et que la première est encore active, la première s’applique de nouveau.",f_privacy2_pos:"Position du second niveau",f_privacy2_tilt:"Lamelles du second niveau",
  f_sp_lvl_title:"Niveaux d'ombrage",f_sp_lvl_hint:"Jusqu'à trois niveaux au-dessus de l'ombrage normal, chacun avec sa condition (p. ex. luminosité 2 000 / 4 000 / 6 000 lx). Le niveau le plus élevé qui s'applique l'emporte, y compris sur la deuxième position. Position et lamelles se règlent par volet ; un niveau sans valeur est ignoré pour ce volet.",f_sp_lvl_cond:"Condition niveau",f_sp_lvl_hold:"Maintien des niveaux (min.)",f_shade_pause:"Pause après un déplacement manuel",f_shade_pause_hint:"Si vous réglez la hauteur ou les lamelles à la main pendant que le soleil est devant la fenêtre, l'ombrage laisse ce volet tranquille jusqu'à ce que le soleil quitte la fenêtre (direction, hauteur, période, plage horaire). Une condition qui disparaît, comme un nuage, ne met pas fin à la pause. La fermeture du soir a lieu quand même.",f_shade_pause_max:"Durée maximale de la pause (0 = jusqu'au départ du soleil)",f_sp_lvl_hold_hint:"Quand la condition d'un niveau supérieur disparaît, le volet y reste ce temps avant de revenir au niveau inférieur (nuages). 0 = immédiat.",f_pos_lvl:"Niveau d'ombrage",f_pos_lvl_hint:"Va au niveau dès que sa condition dans la zone est remplie. Un niveau sans valeur est ignoré pour ce volet.",f_pos_lvl_val:"Position de ce niveau",f_tilt_lvl:"Lamelles de ce niveau",
  f_tilt_hand:"Détecter le réglage manuel des lamelles",f_tilt_hand_hint:"Si seul l'angle des lamelles est modifié à la main (hauteur inchangée), cela compte comme un mouvement manuel : les rattrapages en attente et le cycle de fenêtre sont abandonnés, et le réglage de priorité manuelle de la zone s'applique. Pendant 15 s après tout déplacement en hauteur rien n'est détecté, certains actionneurs signalant brièvement de faux angles. Désactivé : ignoré comme avant.",
  f_lock_replay:"Rattraper le retour après le verrou",f_lock_replay_hint:"Si l'entité de verrouillage retient le retour à la fermeture de la fenêtre (par exemple un actionneur qui se verrouille lui-même porte ouverte), le volet revient à la hauteur mémorisée dès que le verrou cesse et que la fenêtre est fermée. Désactivé : il reste en place.",
  f_window_react:"Aller en position d'aération à l'ouverture de la fenêtre",f_window_react_hint:"Activé : quand la fenêtre est ouverte ou basculée, le volet va à la position ci-dessus et revient après la fermeture. Désactivé : le contact ne bouge rien, il retient seulement les mouvements automatiques tant que la fenêtre est ouverte (avec rattrapage). Utile pour les portes et les stores à lamelles.",f_drive_after_up:"Rattraper aussi l'ouverture",f_drive_after_up_hint:"Si l'ouverture (heure ou luminosité) est due alors que la fenêtre est ouverte ou entrebâillée, elle est exécutée à la fermeture, angle des lamelles compris. Utile quand ouvert et fermé ont la même position (store à lamelles). Indépendant de l'option de rattrapage ci-dessus.",
  f_drive_after:"Rattraper si fenêtre ouverte ou entrebâillée",f_drive_after_hint:"Si la fenêtre est ouverte ou basculée au moment de fermer, le mouvement attend et s'exécute dès que la fenêtre est fermée. Jusque-là le volet reste en place – sauf si la case suivante (« aller déjà en position d'aération ») est cochée.",
  f_win_debounce:"Délai à la fermeture (sec.)",f_win_debounce_hint:"Durée pendant laquelle « fermé » doit se maintenir avant le retour du volet. 0 = immédiat.",
  f_win_open_delay:"Délai à l'ouverture (sec.)",f_win_open_delay_hint:"Certains capteurs signalent « oscillo-battant » et « ouvert » l'un après l'autre. Durée pendant laquelle l'état doit se maintenir avant que le volet ne bouge ; le contact est ensuite relu et le volet se déplace une seule fois. 0 = immédiat.",
  f_win_keep_open:"Laisser ouvert avant l'ouverture (min)",f_win_keep_open_hint:"Si l'ouverture programmée est due dans ce délai, le volet reste ouvert à la fermeture de la fenêtre. Sans effet en mode luminosité ou si l'ouverture est bloquée. 0 = désactivé.",
  f_win_close_delay:"Retarder le retour après la fermeture (min)",f_win_close_delay_hint:"Durée d'attente après la fermeture de la fenêtre ou de la porte avant le retour du volet, en plus du délai ci-dessus. Pour la porte-fenêtre en hiver : sortir, refermer la porte, sans rester dehors. Rouvrir la porte relance l'attente. 0 = désactivé.",
  mode_label:"Affichage",mode_simple:"Simple",mode_expert:"Expert",mode_simple_hint:"Affiche uniquement l'horaire, les positions et le contact de fenêtre. Ce que vous utilisez déjà reste visible.",mode_expert_hint:"Affiche toutes les fonctions.",mode_badge:"Expert",mode_hidden:"Affichage simple : {n} autres réglages sont disponibles dans l'affichage expert.",mode_show_all:"Tout afficher",wiz_title:"Bienvenue dans Shutter Pilot",wiz_intro:"Trois étapes jusqu'à la première automatisation. Tout peut être modifié plus tard.",wiz_area_title:"Quelle zone ?",wiz_area_hint:"Une zone regroupe les volets qui bougent ensemble – un étage, par exemple, ou toute la maison.",wiz_area_new:"Nouvelle zone",wiz_area_default:"Séjour",wiz_mode_title:"Selon quoi faut-il piloter ?",wiz_covers_title:"Quels volets en font partie ?",wiz_covers_none:"Aucun volet trouvé dans Home Assistant.",wiz_need_name:"Veuillez saisir un nom.",wiz_need_cover:"Veuillez sélectionner au moins un volet.",wiz_need_sensor:"Veuillez sélectionner un capteur de luminosité.",wiz_back:"Retour",wiz_next:"Suivant",wiz_finish:"Configurer",wiz_skip:"Ignorer",wiz_start:"Configuration guidée",wiz_done_hint:"Ajoutez d'autres zones et volets dans les onglets ci-dessus. L'affichage expert montre plus de fonctions.",
  sec_cold:"Blocage gel pour volets",sec_cold_sub:"bloque les déplacements automatiques pendant le gel",f_cold_intro:"Un capteur de température extérieure pour tous les volets avec blocage gel coché. Sous la première valeur il bloque, au-dessus de la seconde il libère. Un capteur en panne ne déclenche aucun blocage et n'en termine aucun.",guard_reason_cold:"Blocage gel",f_guard_cold:"Température extérieure (blocage gel)",f_guard_lockout_hint_cold:"Après le gel, le blocage reste actif pendant ce délai. 0 = libérer aussitôt, les seuils suffisent en général.",f_cold_catch_up:"Rattraper après le gel",f_cold_catch_up_hint:"À la fin du blocage, le volet va là où le programme le veut maintenant (par exemple ouvert le matin). Rien n'est rattrapé si tu l'as déplacé à la main entre-temps, si une fenêtre est ouverte ou si l'automatisme est coupé.",sec_frostlock:"Verrouillages",sec_frostlock_sub:"bloquent les déplacements automatiques",f_frost_lock:"Blocage gel pour ce volet",f_frost_lock_hint:"Désactivé : comme avant. Activé : tant qu'il gèle (Réglages → Blocage gel pour volets), Shutter Pilot ne lance aucun déplacement de lui-même pour ce volet – ni programme, ombrage, aération, contact de fenêtre, intimité, seconde ouverture ni course de référence. Seule exception : la position par gel, rejointe au début du gel (seulement automatisme actif et fenêtre fermée). À la main et par les services, tout reste possible.",f_frost_lock_pos_on:"Aller à une position par gel",f_frost_lock_position:"Position par gel",f_frost_lock_tilt_on:"Régler les lamelles par gel",f_frost_lock_tilt:"Lamelles par gel",f_guard_no_threshold_cold:"Aucun seuil n'est renseigné. Sans « Bloquer en dessous de », le blocage gel ne bloque jamais.",f_guard_wrong_way_cold:"Les deux valeurs ne vont pas ensemble : « Libérer au-dessus de » doit être égal ou supérieur à « Bloquer en dessous de », sinon il est ignoré.",f_guard_bin_hint_cold:"« on » signifie gel – le blocage gel s'applique tant que le capteur indique « on ».",f_guard_states_hint_cold:"Si le capteur indique l'un de ces états, c'est le gel et le blocage gel est actif.",f_guard_lockout_cold:"Durée de blocage après la fin du gel",f_cold_high_warn:"« Bloquer en dessous de {x} » est inhabituellement haut – les volets resteraient souvent immobiles.",f_frost_lock_no_sensor:"Aucun capteur de température n'est encore défini pour le blocage gel dans les réglages – il reste sans effet.",
  pick_entity:"Sélectionner…",confirm_del_area:"Supprimer la zone \"{id}\" ?",confirm_del_shutter:"Supprimer le volet ?",
  /* Markisen */
  tab_awnings:"Stores bannes",
  f_shade_from:"Ombrer au plus tôt à",
  f_shade_to:"Ombrer seulement jusqu'à",
  f_shade_hours_hint:"Chaque borne est optionnelle. Hauteur, orientation et conditions décrivent le soleil – ceci décrit le foyer : « pendant les vacances, pas d'ombrage avant neuf heures ». Une plage passant minuit n'existe pas.",
  f_shade_hours_shutter_hint:"Vide : la valeur de la zone s'applique. Prévu pour la seule pièce qui a besoin d'une autre règle.",
  f_guard_global_only:"Les protections pluie et gel valent pour toute la maison et se trouvent dans les réglages.",
  f_copy_pick_awning:"– choisir un store –",
  f_copy_hint_awning:"Copie positions, déploiement, ombrage, conditions, la zone d'ombrage et la protection vent et pluie. Entité et nom restent inchangés.",
  add_awning:"Ajouter un store",
  edit_awning:"Modifier le store",
  empty_awnings_list:"Aucun store configuré.",
  col_area_shade:"Zone d'ombrage",
  col_guard:"Protection",
  guard_free:"libre",
  guard_barred:"bloqué",
  guard_release_in:"libéré dans {min} min",
  guard_reason_wind:"Vent",
  guard_reason_rain:"Pluie",
  guard_reason_ice:"Gel",
  guard_lockout_running:"délai en cours",
  guard_sensor_dead:"le capteur ne renvoie rien",
  sec_awning:"Store banne",
  sec_awning_sub:"Entité, nom et zone d'ombrage",
  sec_awning_pos:"Déploiement",
  sec_awning_pos_sub:"Position de repos, ombrage et suivi du soleil",
  sec_awning_guard:"Protection vent et pluie",
  sec_awning_guard_sub:"Capteurs propres au lieu des capteurs globaux",
  sec_awning_dusk:"Rentrer au crépuscule",
  sec_awning_dusk_sub:"Sans ressortie automatique",
  f_awning_dusk_cond:"Capteur de crépuscule",
  f_awning_dusk_hint:"Rentre une fois la condition remplie, et ne ressort plus jamais automatiquement – ressortir reste la tâche de l'ombrage (si activé) ou une action manuelle. Sans capteur, rien ne se passe.",
  sec_awning_sun:"Ombrage",
  sec_awning_sun_sub:"Position du soleil et conditions",
  sec_guard:"Protection vent et pluie des stores",
  sec_guard_sub:"S'applique à tout store sans capteur propre",
  sec_guard_none:"Aucun store ni fenêtre de toit pour l'instant – n'agit qu'après ajout",
  f_cover_awning:"Entité du store",
  f_cover_is_shutter:"« {name} » est déjà configuré comme volet. La conversion en fait un store – les réglages fenêtre, lames et fermeture sont supprimés.",
  f_convert_to_awning:"Convertir en store",
  f_awning_auto:"Automatisation de ce store",
  f_awning_auto_hint:"Désactivé : pas d'ombrage. La protection vent et pluie reste active.",
  f_area_shade:"Zone d'ombrage",
  f_area_shade_hint:"Cette zone fournit hauteur du soleil, orientation, conditions et temps de maintien. Un store ne suit aucun horaire.",
  f_pos_retracted:"Position de repos (replié)",
  f_pos_retracted_hint:"Où va le store quand aucun ombrage n'est nécessaire – en général 0 %.",
  f_pos_extended:"Ombrage (déployé)",
  f_pos_extended_hint:"Jusqu'où il se déploie pour ombrager. Les moteurs sans retour de position vont seulement tout dedans ou tout dehors.",
  f_track:"Déployer davantage quand le soleil baisse",
  f_track_hint:"Un soleil haut demande peu d'avancée ; quand il baisse, la même surface en demande plus. Deux points d'appui, droite entre les deux.",
  f_track_high_elev:"Soleil haut à",
  f_track_high_pos:"… déployer alors à",
  f_track_low_elev:"Soleil bas à",
  f_track_low_pos:"… déployer alors à",
  f_track_step:"Variation minimale",
  f_track_step_hint:"Les variations plus faibles ne sont pas exécutées – sinon le moteur bouge de quelques pour cent chaque minute.",
  f_guard_intro:"Au-dessus du seuil : rentrer aussitôt et ne plus se déployer. Sans capteur, aucune protection ; avec un capteur muet, le store reste rentré.",
  f_guard_ignores_switches:"⚠️ La protection s'applique même avec l'interrupteur principal et l'automatisation désactivés. Pour la désactiver, il faut retirer le capteur.",
  f_guard_wind:"Capteur de vent",
  f_guard_rain:"Capteur de pluie",
  f_guard_ice:"Capteur de température (gel)",
  f_guard_inherits:"Laisser vide : le capteur des réglages s'applique.",
  f_guard_on_above:"Rentrer au-dessus de",
  f_guard_off_below:"Libérer sous",
  f_guard_on_below:"Bloquer sous",
  f_guard_off_above:"Libérer au-dessus de",
  f_guard_hyst_hint:"Ces deux valeurs sont un point de déclenchement et un point de libération derrière, pas une plage. Sans écart, la protection bascule sans cesse au seuil.",
  f_guard_bin_hint:"« on » vaut danger – le store rentre.",
  dash_all_title:"Toutes les zones",
  dash_sunrise:"Lever du soleil",
  dash_sunset:"Coucher du soleil",
  dash_temp_max:"Maximum aujourd'hui",
  dash_condition:"Temps aujourd'hui",
  dash_auto_all_on:"Automatisme tout activé",
  dash_auto_all_off:"Automatisme tout désactivé",
  dash_prot_all_on:"Ombrage tout activé",
  dash_prot_all_off:"Ombrage tout désactivé",
  f_my_position:"Position « My » (bouton ou script)",
  f_my_position_hint:"Uniquement pour les moteurs qui ne renvoient pas de position. Somfy RTS et apparentés connaissent une position intermédiaire apprise ; sans elle, toute position intermédiaire devient une butée.",
  f_my_position_pct:"À quelle position correspond « My »",
  f_my_position_pct_hint:"Si une course s'en écarte de 15 % au plus, ce bouton est actionné au lieu d'envoyer une position.",
  f_guard_states_hint:"Les états choisis valent danger – le store rentre et y reste.",
  f_vent_while_open:"Aller à la position d'aération quand la fenêtre est ouverte ou entrebâillée",
  f_vent_while_open_hint:"Sans cette option, le volet reste où il est tant que la fenêtre est ouverte ou entrebâillée. Avec elle, il va à la position « ouverte » ou « entrebâillée », autant que la protection anti-enfermement le permet ; la course complète reste en attente.",
  f_guard_lockout:"Délai après le dernier dépassement",
  f_guard_lockout_hint_wind:"Une rafale passe en vingt secondes, le store ne doit pas ressortir aussitôt. Chaque nouveau dépassement relance le délai.",
  f_guard_lockout_hint_rain:"Après la dernière goutte, la toile est encore mouillée. Ce délai garde le store rentré le temps qu'il sèche. Chaque nouvelle averse le relance.",
  f_guard_lockout_hint_ice:"Le gel n'arrive pas en rafales – le seuil suffit généralement, d'où la valeur par défaut 0. Ne fixez un délai que si le store doit attendre après le dégel.",
  f_shade_release_opens:"Rouvrir à la fin de la journée d'ombrage",
  f_shade_release_opens_hint:"Quand le soleil descend sous la plage réglée, le volet reste sinon à la hauteur d'ombrage jusqu'à la fermeture du soir. En mode soleil ce sont des minutes, en mode luminosité ou horaire cela peut être des heures. Coché, il remonte aussitôt.",
  f_shade_only_when_open:"N'ombrager que ce qui est déjà ouvert",
  f_shade_only_when_open_hint:"Ombrager et ouvrir, c'est la même commande avec un autre chiffre : un volet encore fermé est donc remonté à la hauteur d'ombrage. Coché, il reste baissé jusqu'à son ouverture normale.",
  f_sp_alt_title:"Deuxième position d'ombrage",
  f_sp_alt_hint:"Tant que cette condition est remplie, les volets ayant une deuxième position d'ombrage s'y placent au lieu de la position habituelle. Pensé pour « descendre plus bas quand il fait chaud » : un interrupteur, un planning ou une température suffisent. La position elle-même se règle sur le volet.",
  f_sp_alt_cond:"Condition (optionnel)",
  f_pos_sun_alt:"Définir une deuxième position d'ombrage",
  f_pos_sun_alt_hint:"Utilisée tant que la condition « deuxième position d'ombrage » de la zone est remplie. Sans cette condition, elle reste sans effet.",
  f_pos_sun_alt_val:"Position du deuxième ombrage",
  f_pos_sun_entity:"Position d'ombrage depuis une entité (optionnel)",
  f_pos_sun_entity_hint:"Un nombre de 0 à 100 issu d'un assistant ou d'un modèle. Prioritaire sur les deux positions fixes et pris en compte immédiatement, même pendant l'ombrage. Une valeur illisible ou hors 0–100 laisse la position configurée en vigueur.",
  f_shading_enabled:"Participe à l'ombrage",
  f_shading_enabled_hint:"Décocher ne retire que ce volet de l'ombrage : planning, aération et contact de fenêtre continuent. L'interrupteur d'automatisation du volet arrête tout, y compris l'ouverture du matin.",
  sec_noup:"Empêcher l'ouverture",
  sec_noup_sub:"week-end, vacances, congés",
  f_noup_intro:"Ne concerne que l'ouverture automatique. La fermeture et l'ombrage continuent – sinon la maison resterait ouverte toute la soirée.",
  f_sun_by_elev:"Piloter selon la hauteur du soleil au lieu du décalage",f_sun_by_elev_hint:"Le mouvement a lieu quand le soleil atteint la hauteur réglée. 0° correspond environ au lever/coucher, -6° à la fin du crépuscule civil. Les limites horaires et le décalage aléatoire restent valables. Si la hauteur n’est jamais atteinte, le lever/coucher avec décalage s’applique.",f_sun_up_elev:"Ouvrir à la hauteur du soleil",f_sun_down_elev:"Fermer à la hauteur du soleil",f_no_up_catch_up:"Rattraper l’ouverture empêchée",f_no_up_catch_up_hint:"Si la condition a empêché l’ouverture et cesse pendant la journée, les volets s’ouvrent une fois. Rien n’est rattrapé après un redémarrage ou un enregistrement.",f_shade_needs_sensors:"Pas d’ombrage sans valeur de capteur",f_shade_needs_sensors_hint:"Si un capteur de condition ne renvoie rien, l’ombrage ne démarre pas. Un ombrage en cours reste actif. Sans la case, le capteur est ignoré.",f_we_no_up:"Ne jamais ouvrir le week-end",
  f_we_no_up_hint:"Faire la grasse matinée plutôt que se lever plus tard. Si un capteur de jours particuliers est réglé plus haut, c'est lui qui décide – ce qui couvre jours fériés, vacances scolaires et travail posté, et permet à qui travaille le samedi d'en faire un jour ouvré.",
  f_no_up_cond:"Condition « ne pas ouvrir »",
  f_no_up_hint:"Tant qu'elle est vraie, le volet reste baissé le matin. Convient à un assistant vacances ou congés (marche/arrêt), à un planning ou à une liste de choix. Non renseignée, ou capteur illisible : on ouvre.",
  f_window_sensor_2:"Deuxième contact de fenêtre (facultatif)",
  f_window_sensor_2_hint:"Pour les fenêtres à deux vantaux avec un contact par vantail. Les deux sont lus ensemble : la fenêtre est ouverte dès que l'un des deux le signale. Les mêmes états qu'au-dessus s'appliquent.",
  sun_prot_switched_off:"Ombrage désactivé",
  f_guard_grace:"Tolérance capteur muet",
  f_guard_grace_hint:"Le déploiement est bloqué dès la première seconde. Ce n'est qu'après ce délai qu'un store déployé est aussi rentré – un capteur absent au démarrage ne doit pas tout rentrer.",
  f_awning_cond_hint:"Les conditions du store remplacent celles de la zone – vide signifie que la valeur de la zone s'applique.",
  btn_extend:"Déployer",
  btn_retract:"Rentrer",
  btn_extend_barred:"Bloqué – protection vent ou pluie active",
},
es:{
  wiz_again:"Crear una zona con el asistente",wiz_intro_again:"En tres pasos: zona, horarios, persianas. Las persianas ya configuradas no se ofrecen.",wiz_covers_all_done:"Todas las persianas de Home Assistant ya están configuradas.",
  f_no_down_latest:"Cerrar como muy tarde a las",f_no_down_latest_hint:"Entonces la zona cierra igualmente, aunque la condición siga cumpliéndose – por si un sensor de presencia se queda colgado o alguien se duerme en el sofá. Se admite después de medianoche (p. ej. 00:30). Vacío: sin límite.",
  sec_nodown:"Aún no cerrar",sec_nodown_sub:"Presencia, tele – el cierre de la tarde espera",f_no_down_cond:"No cerrar mientras",f_no_down_hint:"Mientras se cumpla, el cierre de la tarde de esta zona espera, p. ej. un sensor de presencia en el salón. Después se recupera, mientras dure la noche. Vale para hora, sol y luminosidad; los movimientos manuales y los servicios quedan libres. Sin configurar o sensor ilegible significa: cerrar.",f_no_down_delay:"Tiempo de espera",f_no_down_delay_hint:"Cuánto tiempo debe haber terminado la condición antes de cerrar – p. ej. cinco minutos con la sala vacía. Si alguien vuelve, el tiempo empieza de nuevo.",
  f_window_none:"Sin contacto de ventana no hay ajustes de ventana aquí. Elige un contacto arriba para ajustar la posición de ventilación, la protección antibloqueo y la recuperación.",f_privacy_tv:"También sirve un televisor (media_player): reproduciendo, en pausa e inactivo cuentan como encendido.",f_privacy_keep_hint:"Contra el deslumbramiento en la tele: sin sol la persiana se queda donde está. Solo cuando el sol está delante de la ventana va a la posición con sol y luego vuelve.",f_notify_add:"+ Añadir destinatario",f_copy_pick_area:"– elegir zona –",f_copy_hint_area:"Copia modo, horarios, sombreado, condiciones y el resto de ajustes. Nombre, ID y la luz de seguimiento no cambian; las persianas de la zona tampoco.",
  f_emg_autoreset:"Confirmar automáticamente",f_emg_autoreset_hint:"En cuanto todos los disparadores vuelven a la normalidad, la apertura de emergencia se confirma sola. Solo si la dispararon detectores – quien la disparó por servicio, interruptor o panel también la confirma. Un detector caído no cuenta como restablecido.",f_emg_entities_hint:"Para confirmar a mano hay el interruptor «Shutter Pilot Notfallöffnung ausgelöst» y el botón «Shutter Pilot Notfallöffnung quittieren». Ambos se pueden poner en un panel.",
  sec_notify:"Notificaciones",sec_notify_sub:"mensajes al móvil, p. ej. con la app Companion",f_notify_intro:"Shutter Pilot envía un mensaje cuando algo falla. Los destinatarios son servicios de notificación de Home Assistant; para la app Companion se llaman notify.mobile_app_….",f_notify_enabled:"Enviar notificaciones",f_notify_enabled_hint:"Tiene efecto al instante, sin guardar. También como interruptor switch.shutter_pilot_benachrichtigungen para paneles y automatizaciones.",f_notify_targets:"Destinatarios",f_notify_none:"No se encontró ningún servicio de notificación. Instala la app Companion en el móvil e inicia sesión en Home Assistant.",f_notify_occasions:"Motivos",f_notify_failed:"Movimiento fallido",f_notify_failed_hint:"Requiere «Verificar movimientos» y una persiana que informe de su posición. Un motor sin posición no puede informar de un fallo.",f_notify_weather:"Movimiento de protección por viento, lluvia o helada",f_notify_emergency:"Apertura de emergencia",f_notify_sensor:"El sensor de protección no da ningún valor",f_notify_quiet_from:"Silencio desde",f_notify_quiet_to:"Silencio hasta",f_notify_quiet_hint:"En este horario no se envía nada, salvo la apertura de emergencia. Vacío = sin silencio.",f_notify_throttle:"Como máximo un mensaje por persiana y motivo cada hora.",btn_notify_test:"Enviar mensaje de prueba",notify_test_sent:"Enviado a {n} destinatario(s).",notify_test_none:"No se envió nada – elige primero un destinatario.",
  sec_advent:"Adviento",sec_advent_sub:"Por la tarde a medias, más tarde cerrada del todo – para la decoración",f_advent_intro:"Desde el primer domingo de Adviento hasta Reyes, las persianas participantes solo van por la tarde a su posición de Adviento (o no se mueven) y se cierran del todo más tarde. La protección antiheladas tiene prioridad; un movimiento manual por la tarde vale hasta la mañana.",f_advent_enable:"Adviento para esta zona",f_advent_from:"Inicio (DD.MM.)",f_advent_first:"vacío = 1.er domingo de Adviento",f_advent_to:"Fin (DD.MM.)",f_advent_evening:"Por la tarde",f_advent_ev_pos:"llevar las persianas a su posición de Adviento",f_advent_ev_stay:"no mover, dejar abierta",f_advent_time:"Cerrar del todo a las",f_advent_time_we:"Cerrar del todo el fin de semana a las (vacío = como entre semana)",f_advent_entity:"O cerrar del todo en cuanto esta entidad esté activa",f_advent_invert:"Invertir: cerrar cuando se apague (p. ej. guirnalda)",f_advent_no_trigger:"Sin hora ni entidad, las persianas se quedan toda la noche en la posición de Adviento.",f_advent_shutters_hint:"Qué persianas participan y hasta dónde bajan por la tarde se ajusta en cada persiana.",f_advent_shutter:"Participa en el Adviento",f_advent_shutter_hint:"Por la tarde solo a la posición de Adviento, cerrada del todo a la hora de la zona.",f_advent_area_off:"El Adviento no está activado en la zona de cierre – no pasa nada.",f_advent_pos:"Posición de Adviento",f_advent_tilt:"Lamas en la posición de Adviento",f_md_invalid:"Introduce DD.MM., p. ej. 06.01.",dash_advent_late:"cerrada del todo a las",dash_advent_trigger:"o mediante",dash_advent_done:"ahora cerrada del todo",
  sec_emergency:"Apertura de emergencia",sec_emergency_sub:"una alarma abre todas las persianas",f_emg_intro:"Cuando uno de estos disparadores (p. ej. un detector de humo) indica «on», Shutter Pilot abre todas las persianas al instante – también las cerradas a mano – y no inicia más movimientos automáticos para ellas hasta que confirmes. A mano sigue siendo posible. Toldos y ventanas de tejado no participan. No sustituye una solución certificada de protección contra incendios.",f_emg_entity:"Disparador {n}",f_emg_resume:"Retomar la automatización tras confirmar",f_emg_resume_hint:"Desactivado: tras confirmar no se recupera nada, vale el siguiente movimiento programado. Activado: las persianas van a donde la automatización las quiere ahora (como el servicio «Retomar la automatización»).",btn_emg_test:"Probar la apertura de emergencia",f_emg_test_hint:"Activa de verdad la apertura de emergencia: todas las persianas suben. Confirma después en la cabecera. Usa los ajustes guardados – guarda primero.",f_emg_test_confirm:"Todas las persianas se abrirán de verdad. ¿Continuar?",emg_banner_title:"Apertura de emergencia activa",emg_banner_since:"desde {t} – automatización de las persianas detenida",emg_banner_trigger:"Activada por: {s}",emg_btn_reset:"Confirmar",emg_reset_blocked:"Un disparador sigue indicando: {s}. ¿Confirmar de todos modos?",f_emg_ignore:"Ignorar la apertura de emergencia",f_emg_ignore_hint:"Desactivado (por defecto): en una apertura de emergencia esta persiana sube y su automatización descansa. Activado: sigue su automatización como si no hubiera emergencia.",
  f_copy_pick_window:"– elegir ventana de tejado –",
  f_copy_hint_window:"Copia posiciones, condiciones, la zona y la protección de lluvia, viento y helada. Entidad y nombre no cambian.",
  tab_windows:"Ventanas de tejado",
  add_window:"Añadir ventana de tejado",
  edit_window:"Editar ventana de tejado",
  empty_windows_list:"Todavía no hay ninguna ventana de tejado.",
  f_cover_window:"Entidad de la ventana",
  sec_window:"Datos básicos",
  sec_window_sub:"Entidad, nombre, zona",
  sec_window_pos:"Posiciones",
  sec_window_pos_sub:"cerrada, apertura de ventilación, abierta del todo",
  f_pos_window_closed:"Cerrada",
  f_pos_window_closed_hint:"La posición segura. Ahí la lleva la protección con lluvia, viento o helada.",
  f_pos_window_vent:"Apertura de ventilación",
  f_pos_window_vent_hint:"Cuánto abre la ventana mientras se cumplen las condiciones de la zona.",
  f_pos_window_open:"Abierta del todo",
  f_pos_window_open_hint:"Solo para el botón manual. La automatización usa la apertura de ventilación.",
  f_window_auto:"Automatización para esta ventana",
  f_window_auto_hint:"Desactivado significa solo manual. La protección sigue vigente.",
  sec_window_guard:"Protección de lluvia, viento y helada",
  sec_window_guard_sub:"cierra la ventana cuando hace falta",
  f_window_guard_intro:"La protección cierra la ventana de inmediato y la mantiene cerrada durante el bloqueo configurado. Los sensores están en Ajustes; solo el viento puede definirse por ventana.",
  f_window_safety_hint:"⚠️ No confíes solo en esto: entre la primera gota y la ventana cerrada están la estación meteorológica, Home Assistant y el tiempo de recorrido del motor. Un sensor de lluvia en la propia ventana cierra sin esa cadena.",
  sec_window_sun:"Cuándo se abre",
  sec_window_sun_sub:"Condiciones, franja horaria",
  f_window_cond_hint:"Sin condición la ventana nunca se abre sola. Lo habitual es la temperatura interior; la altura y la dirección del sol se pueden desactivar.",
  f_convert_to_window:"Adoptar como ventana de tejado",
  f_sun_cond_wrong_way:"Estos dos valores están al revés. Es un punto de activación con un punto de liberación POR DEBAJO, no un rango de–a. Tal como está, el segundo valor se descarta y la condición se cumple prácticamente siempre. Para un rango de orientaciones usa «Solo con la orientación adecuada de la ventana».",
  f_geo_override_values_hint:"Estos dos valores sustituyen ahora a los de la zona, los toques o no.",
  sec_export:"Exportar ajustes",
  sec_export_sub:"para informes de fallos en el foro",
  f_export_hint:"Genera un informe con todos los ajustes, los valores actuales de los sensores y la decisión de sombreado de este mismo momento – por persiana y con su motivo. Pégalo en el foro y nadie tendrá que adivinar qué hay configurado. Solo contiene los ajustes propios de Shutter Pilot y los nombres de las entidades que has elegido: ni credenciales ni ubicación.",
  btn_export:"Generar informe",
  btn_export_copy:"Copiar",
  btn_export_copied:"Copiado ✓",
  btn_export_download:"Descargar",
  tab_settings:"Ajustes",
  f_season_all:"todo el año",
  month_1:"Enero",
  month_2:"Febrero",
  month_3:"Marzo",
  month_4:"Abril",
  month_5:"Mayo",
  month_6:"Junio",
  month_7:"Julio",
  month_8:"Agosto",
  month_9:"Septiembre",
  month_10:"Octubre",
  month_11:"Noviembre",
  month_12:"Diciembre",
  sec_basics:"Datos básicos",sec_basics_sub:"nombre, modo, intervalo entre movimientos",sec_calendar_sub:"festivos, desfase aleatorio, anulación manual",sec_sunprotect_sub:"altura solar, dirección, condiciones",sec_shutter_sub:"entidad, nombre, automatización",sec_positions_sub:"abierto, cerrado, protección solar, helada",
  sec_schedule:"Horario",
  sec_schedule_time:"por hora",
  sec_schedule_brightness:"por luminosidad",
  sec_schedule_sun:"por posición solar",
  sec_calendar:"Calendario y control manual",
  sec_sunprotect:"Protección solar",
  sec_light:"Luz",
  sec_light_sub:"encender al cerrar",
  sec_shutter:"Persiana",
  sec_areas:"Zonas",
  sec_areas_sub:"qué zona controla subida y bajada",
  sec_positions:"Posiciones",
  sec_window:"Ventana y ventilación",
  sec_window_sub:"contactos, posición de ventilación, antibloqueo",
  sec_slats:"Lamas",
  sec_storm:"Protección contra el viento de la persiana veneciana",sec_storm_sub:"sube con tormenta y se queda quieta",f_storm_guard:"Protección contra el viento para esta persiana",f_storm_guard_hint:"Desactivado: como antes. Activado: con viento va al instante a la posición de tormenta y no inicia ningún movimiento automático (hora, luminosidad, sombreado) mientras dure. A mano sigue siendo posible. Tras la tormenta solo se levanta el bloqueo, no se recupera nada. La protección actúa aunque la automatización esté apagada.",f_storm_position:"Posición de tormenta",f_storm_tilt:"Lamas con tormenta",f_guard_rwind:"Sensor de viento para persianas",f_guard_lockout_hint_rwind:"Tras la última alarma la persiana sigue retenida este tiempo. Cada alarma nueva reinicia el tiempo.",sec_rwind:"Sensor de viento para persianas venecianas",sec_rwind_sub:"separado de los toldos",f_rwind_intro:"Un sensor de velocidad del viento con su propio umbral o un sensor binario de alarma (on = tormenta), por ejemplo de la estación meteorológica. Vale para todas las persianas con protección que no tengan sensor propio. Los ajustes de los toldos no cambian.",f_lock_entity:"Entidad de bloqueo",f_lock_entity_hint:"Mientras esté on, Shutter Pilot no envía nada automático a este cover, por ejemplo con una alarma de viento en el actuador o al limpiar ventanas. A mano sigue funcionando. Después no se recupera nada; vale el siguiente movimiento programado.",
  f_keep_position:"Dejar la altura sin cambios",f_keep_position_on:"La altura se queda donde está – solo se mueven las lamas.",f_keep_tilt:"Dejar las lamas sin cambios",f_keep_tilt_on:"Las lamas se quedan como están – solo se mueve la altura.",f_tilt_after_position:"Enviar las lamas solo tras alcanzar la altura",f_tilt_after_position_hint:"Muchos actuadores KNX reinician el ángulo tras un movimiento en altura. Con esta opción Shutter Pilot espera a que se alcance la altura y entonces envía el ángulo. Como máximo a los tres minutos se envía en cualquier caso.",
  btn_reorder:"Cambiar el orden",btn_reorder_done:"Listo",reorder_hint:"Las persianas se mueven de arriba abajo, con el retraso de la zona entre ellas. Muévelas con las flechas; el orden se guarda tras unos segundos.",btn_move_up:"Subir",btn_move_down:"Bajar",f_guard_no_threshold:"No hay umbral. Sin umbral el sensor cuenta como peligro: el toldo se queda recogido.",f_guard_wrong_way:"Los dos valores no encajan: el segundo es el punto de liberación y debe estar en el lado seguro del primero. Revisa también la casilla Invertir el significado: para una temperatura demasiado fría debe estar marcada.",
  sec_slats_sub:"solo persianas venecianas",
  ent_matching:"Coincidencias",
  ent_others:"Todos los demás",
  ent_more:"… y {n} más – refina la búsqueda",
  clear:"Borrar",
  menu:"Menú",
  admin_only:"La configuración está reservada a los administradores.",
  f_shutter_auto:"Automatización activa",
  f_shutter_auto_hint:"Desactivado: esta persiana ya no se mueve por ninguna automatización – ni por hora, luminosidad, posición del sol o contacto de ventana. El manejo manual y los botones del panel siguen funcionando. Pensado para una persiana averiada, sin perder su configuración.",
  dash_shutter_auto_off:"automatización desactivada",
  btn_vent:"Ventilar",
  f_window_tilt_sensor:"Sensor adicional inclinada (opcional)",
  f_window_tilt_sensor_hint:"Solo necesario si tu ventana expone dos entidades separadas.",
  f_sun_cond_title:"Condiciones adicionales",
  f_sun_cond_hint:"Sombrea solo si se cumplen estas condiciones. Vacío = sin condición.",
  f_sun_cond_a:"Condición 1 (opcional)",
  f_sun_cond_b:"Condición 2 (opcional)",
  f_sun_cond_on:"Sombrear por encima de",
  f_sun_cond_off:"Liberar por debajo de",
  f_cond_on:"Se aplica a partir de",
  f_cond_off:"Anular por debajo de",
  f_cond_num_hint:"«Anular por debajo de» puede ser menor que «Se aplica a partir de»: la diferencia evita oscilaciones alrededor del umbral. Vacío = mismo valor.",
  f_close_cond_both_hint:"Si se rellenan ambas condiciones, por la tarde deben cumplirse las dos.",
  f_sun_cond_num_hint:"La diferencia entre umbrales evita oscilaciones. Vacío = mismo valor.",
  f_sun_cond_bin_hint:"Interruptor o sensor binario: se cumple mientras esté activo, sin umbrales.",
  f_cond_invert_label:"Invertir el significado",
  f_cond_invert_hint:"Marcar si este sensor indica lo contrario – p. ej. si «off» significa aquí lluvia o frío.",
  filter_entity:"Buscar…",no_match:"Sin resultados",
  entity_missing:"Entidad no encontrada: fue renombrada o no está disponible.",
  own_entity_warn:"Es un interruptor o sensor del propio Shutter Pilot: indica lo que la automatización acaba de decidir. Leerlo como medición crea un bucle. Aquí debe ir el sensor real.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor de días especiales (opcional)",
  f_workday_hint:"Un sensor binario que indica «on» en días normales. «off» activa el horario de fin de semana: festivos, vacaciones, turnos y **vacaciones escolares**. Ejemplo: sensor de vacaciones «on» mientras hay colegio; pon «subir fin de semana» a las 09:00 y deja «bajar fin de semana» vacío, y la persiana se queda bajada hasta las nueve en vacaciones. Sin sensor cuentan sábado y domingo.",
  f_random_offset:"Desfase aleatorio (simulación de presencia)",
  f_random_offset_hint:"Desplaza los horarios ± este valor, elegido una vez al día. 0 = desactivado.",
  f_manual_override:"Posición manual",
  f_manual_override_hint:"Cuánto tiempo una posición manual bloquea la automatización.",
  f_override_never:"Hasta el próximo cierre",
  f_override_daily:"Solo el mismo día",
  f_override_next_action:"La automatización tiene prioridad",
  f_azimuth:"Solo cuando el sol da a las ventanas",
  f_azimuth_hint:"Sombrea solo cuando el sol está realmente frente a las ventanas.",
  f_azimuth_preset:"Punto cardinal",
  f_azimuth_min:"Azimut desde",
  f_azimuth_max:"Azimut hasta",
  compass_north:"Norte",
  compass_east:"Este",
  compass_south:"Sur",
  compass_west:"Oeste",
  f_tilt:"Controlar lamas (persiana veneciana)",
  f_tilt_hint:"Ajusta el ángulo de las lamas además de la altura.",
  f_tilt_unsupported:"Esta entidad no indica compatibilidad con lamas – el ajuste se ignorará.",
  f_tilt_open:"Lamas Abiertas",
  f_tilt_closed:"Lamas Cerradas",
  f_tilt_sun:"Lamas protección solar",
  sun_prot_direction:"Orientación de ventanas",
  sun_azimuth:"Azimut solar",
  sun_prot_wrong_dir:"el sol no da a las ventanas",
  tab_dashboard:"Panel",tab_areas:"Zonas",tab_shutters:"Persianas",
  subtitle:"{a} zonas, {s} persianas",loading:"Cargando…",
  mode_time:"Horario",mode_brightness:"Brillo",mode_sun:"Posición solar",mode_none:"Sin horario",
  mode_none_hint:"La zona no se mueve ni por hora ni por brillo o posición solar: solo se aplican sombreado y ventilación. La automatización de la zona debe seguir encendida. Al final del día de sombreado siempre se abre; de lo contrario nada volvería a moverla.",
  f_needs_schedule:"Sin modo de control esto no tiene efecto: no hay ninguna subida o bajada a la que asociarse. Los valores siguen guardados.",
  shutter_s:"persiana",no_shutters:"Sin persianas",auto:"Automático",
  btn_up:"Subir",btn_stop:"Parar",btn_down:"Bajar",btn_sun:"Protección solar",
  btn_add:"Añadir",btn_save:"Guardar",btn_cancel:"Cancelar",
  empty_areas:"No hay zonas configuradas.",empty_areas_list:"No hay zonas.",empty_shutters_list:"No hay persianas.",
  add_area:"Añadir zona",edit_area:"Editar zona",add_shutter:"Añadir persiana",edit_shutter:"Editar persiana",
  col_name:"Nombre",col_id:"ID",col_mode:"Modo",col_shutters:"Persianas",
  col_cover:"Entidad cover",col_area_up:"Zona Subida",col_area_down:"Zona Bajada",col_window:"Ventana",
  f_name:"Nombre",f_mode:"Modo de control",f_drive_delay:"Retraso entre persianas (seg.)",
  f_sun_protect:"Protección solar",f_elev_thresh:"Umbral elevación (°)",
  f_light_entity:"Luz/interruptor al bajar",f_light_brightness:"Brillo luz (%)",
  f_time_up:"L-V subida",f_time_down:"L-V bajada",
  f_time_we_up:"Fin de semana subida",f_time_we_down:"Fin de semana bajada",
  f_sunrise_off:"Desfase amanecer (min.)",f_sunset_off:"Desfase atardecer (min.)",
  sun_next_rise:"Próximo amanecer",sun_next_set:"Próximo atardecer",
  sun_trigger_up:"Subida a las",sun_trigger_down:"Bajada a las",
  f_sun_cond_add:"Escribe un estado y pulsa Intro",f_sun_cond_add_hint:"Un sensor de texto solo informa su estado actual – añade los demás a mano aquí. Mayúsculas y minúsculas dan igual.",
  f_bound_none:"sin límite – toca para definir",f_bounds_title:"Como pronto / como tarde",f_bounds_hint:"Ajusta el momento calculado por el sol a una franja horaria. Por ejemplo: seguir el sol, pero nunca antes de las 07:30 ni después de las 09:00. Vacío = sin límite.",f_bounds_we_hint:"Fin de semana – vacío significa que se aplica el valor entre semana.",f_earliest_up:"Subir como pronto",f_latest_up:"Subir como tarde",f_earliest_down:"Bajar como pronto",f_latest_down:"Bajar como tarde",f_we_earliest_up:"FS subir como pronto",f_we_latest_up:"FS subir como tarde",f_we_earliest_down:"FS bajar como pronto",f_we_latest_down:"FS bajar como tarde",f_shutter_cond_hint:"Condiciones solo para esta ventana, p. ej. un sensor de luz junto a la ventana o la temperatura de la habitación. Déjalo vacío para usar la condición de la zona.",sec_verify:"Verificar movimientos",sec_verify_sub:"para persianas que pierden órdenes",f_verify_hint:"Comprueba tras cada movimiento automático si se alcanzó la posición y repite la orden si no. Útil para persianas por radio que pierden alguna orden.",f_verify_enabled:"Verificar movimientos",f_verify_after:"Comprobar después de",f_verify_tolerance:"Desviación permitida",f_verify_retries:"Reintentos",f_verify_event_hint:"Si falla definitivamente se corrige el valor guardado y se lanza el evento shutter_pilot_cover_failed.",sec_weather:"Meteorología",sec_weather_sub:"base de las condiciones de sombreado",f_weather_entity:"Entidad meteorológica",f_weather_hint:"Opcional. Si se indica, Shutter Pilot obtiene la previsión diaria y ofrece sensores que puedes elegir en las condiciones de abajo.",f_weather_sensors_hint:"Disponible como: temperatura máxima, mínima y condición previstas.",w_temp_max:"Máxima de hoy",w_condition:"Tiempo de hoy",w_updated:"Última consulta",f_sun_cond_n:"Condición {n} (opcional)",f_sun_cond_states:"Estados permitidos",f_sun_cond_states_hint:"El sombreado solo actúa mientras el sensor informe uno de los estados seleccionados.",f_season:"Temporada de sombreado",f_season_hint:"Sombrear solo durante estos meses. El rango puede cruzar el año nuevo, p. ej. de octubre a marzo.",sec_altclose:"Cierre parcial",sec_altclose_sub:"p. ej. solo a medias en noches cálidas",f_close_cond:"Condición (opcional)",f_close_cond_hint:"Si esta condición se cumple por la noche, las persianas con posición parcial solo cierran hasta ahí.",f_pos_closed_alt:"Usar una posición de cierre parcial",f_pos_closed_alt_val:"Parcialmente cerrada",f_pos_closed_alt_hint:"Solo se aplica si la zona tiene una condición de cierre y se cumple.",sec_shutter_sun:"Protección solar",sec_shutter_sun_sub:"solo necesario con otra orientación",f_geo_override:"Orientación propia de esta persiana",f_geo_override_hint:"Normalmente valen los valores de la zona. Actívalo solo si esta ventana mira en otra dirección que las demás de la zona.",f_elev_min:"Protección solar desde elevación (°)",
  f_elev_enabled:"Comprobar la altura del sol",
  f_elev_enabled_hint:"Desactivado: la altura solar no interviene, deciden solo las condiciones. Útil si hay un sensor de luminosidad en la ventana: ya mide el sol.",
  f_temp_sensor:"Temperatura de la sala (solo visualización, opcional)",
  f_temp_sensor_hint:"Se muestra en la tarjeta del panel y no decide nada. Como condición, un sensor de temperatura va en «Protección solar» o «Cierre parcial».",
  dash_room_temp:"Temperatura",f_elev_max:"Protección solar hasta elevación (°)",master_switch:"Sistema activo",sun_prot_active:"Protección solar activa",sun_prot_inactive:"Protección solar inactiva",sun_prot_range:"Rango de elevación",
  sun_prot_cond_pending:"La altura solar encaja: aún no se cumplen las condiciones",f_sun_off_hint:"Más desplaza hacia después, menos hacia antes: −15 actúa un cuarto de hora antes del amanecer o del atardecer, +15 un cuarto de hora después.",btn_duplicate:"Duplicar",copy_suffix:"(copia)",sun_prot_waiting:"Esperando la elevación solar adecuada",
  f_blind_drive:"El motor no informa posición (a ciegas)",f_blind_drive_hint:"Para radio unidireccional como Somfy RTS. Shutter Pilot usa entonces la última posición enviada.",
  f_copy_from:"Copiar ajustes de",f_copy_pick:"– elegir persiana –",f_copy_btn:"Aplicar",f_copy_hint:"Copia posiciones, lamas, sombreado, condiciones, zonas y ajustes de ventana. Entidad, nombre y sensores no cambian.",
  f_sunbound_empty:"Vacío = sin límite. Un 0 es un límite: solo se mueve desde la salida o la puesta del sol, nunca antes. Un valor negativo permite antes.",f_sunbound_zero:"Un 0 bloquea el movimiento hasta la salida o la puesta del sol; un campo vacío significa «sin límite». Para mover antes, vacía el campo o introduce un valor negativo.",
  f_sunbound_title:"Límites solares adicionales",f_sunbound_hint:"Evita movimientos a plena luz del día, p. ej. con una tormenta. Vacío = sin límite.",f_b_down_sunset:"Bajar como pronto X min. antes del ocaso",f_b_up_sunrise:"Subir como pronto X min. antes del amanecer",
  f_blatest_title:"Hora fija, sin valor lux",f_blatest_hint:"En la estación oscura el umbral de lux a veces no se alcanza nunca; las franjas de arriba solo permiten, no activan nada. Esta hora actúa con independencia del brillo, una vez al día. Fin de semana vacío = valor entre semana.",f_blatest_up_enabled:"Subir a más tardar a las",f_blatest_down_enabled:"Bajar a más tardar a las",
  f_shade_hold:"Mantener sombreado (min.)",f_shade_hold_hint:"Una nube termina la condición al instante. El sombreado se mantiene igualmente ese tiempo. 0 = abrir enseguida.",
  sec_drive:"Órdenes de marcha",sec_drive_sub:"Separación entre dos órdenes",f_min_gap:"Separación mínima entre órdenes",f_min_gap_hint:"Los receptores de radio pierden órdenes que llegan a la vez. El retardo por área no basta. Aquí se espacia cada orden. 0 = desactivado.",f_min_gap_off:"desactivado",
  f_frost_cond_sensor:"Consejo: con una entidad meteorológica configurada, Shutter Pilot ofrece el sensor «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Ventilación automática",sec_vent_sub:"Ir a la posición de ventilación si se cumplen las condiciones",f_vent_enabled:"Ventilar automáticamente",f_vent_hint:"Mientras se cumplan todas las condiciones, las persianas van a su posición de ventilación y luego vuelven. Una ventana abierta y la protección solar tienen prioridad.",f_vent_cond:"Condición",
  sec_frost:"Protección antihielo al cerrar",sec_frost_sub:"por la noche, cerrar solo hasta la posición antihielo",f_frost_cond:"Condición (opcional)",f_frost_cond_hint:"Si se cumple esta condición, las persianas con posición antihielo (en la persiana, en «Posiciones») solo cierran hasta ahí por la noche, para que las lamas no se congelen contra el marco. Todo lo demás sigue el horario. Tiene prioridad sobre el cierre parcial. Si con helada no debe moverse nada, eso es el bloqueo por helada (ajustes y en la persiana), una función aparte.",f_pos_closed_frost:"Definir posición antihielo",f_pos_closed_frost_hint:"Deja una holgura para que no se congele.",f_pos_closed_frost_val:"Posición antihielo (noche)",f_sun_cond_on_below:"Activar por debajo de",f_sun_cond_off_above:"Desactivar por encima de",f_sun_cond_num_inv_hint:"La protección se activa por debajo del primer valor y sigue activa hasta superar el segundo.",
  sun_bound_earliest:"no antes de",sun_bound_latest:"no después de",sun_jitter:"Presencia",
  sun_elevation:"Elevación actual",sun_offset:"Desfase",
  dash_shutter_role_up:"Solo subida por esta zona",
  dash_shutter_role_down:"Solo bajada por esta zona",
  dash_shutter_role_both:"Subida y bajada por esta zona",
  dash_current_lux:"Actual",
  f_brightness_sensor:"Sensor brillo",f_lux_up:"Umbral lux subida",f_lux_down:"Umbral lux bajada",
  f_lux_hint:"El deslizador cubre el rango fino; el campo contiguo acepta cualquier valor. Los sensores exteriores miden decenas de miles de lux en verano.",
  f_lux_hold:"Duración mínima en el umbral",f_lux_hold_hint:"0 = la primera lectura mueve. Si no, el valor lux debe permanecer bajo el umbral de bajada (o sobre el de subida) tantos minutos seguidos. Filtra una lectura errónea del sensor (estación meteorológica que reinicia, corte de radio con 0 lx) que de otro modo cerraría toda la casa a plena luz del día. Con 2–3 minutos basta.",
  f_lux_wrong_way:"El umbral de subida debe estar por encima del de bajada: se sube por encima y se baja por debajo. Si queda más bajo, entre ambos valores se cumplen las dos reglas a la vez, y si además se solapan las franjas horarias la persiana oscila.",
  f_w_up_from:"L-V subida desde",f_w_up_to:"L-V subida hasta",f_w_down_from:"L-V bajada desde",f_w_down_to:"L-V bajada hasta",
  f_we_up_from:"Fin sem. subida desde",f_we_up_to:"Fin sem. subida hasta",f_we_down_from:"Fin sem. bajada desde",f_we_down_to:"Fin sem. bajada hasta",
  f_cover:"Persiana / Cover",f_cover_dup:"Esta entidad cover ya está configurada como «{name}». La misma persiana dos veces, en zonas distintas, sube y baja cada minuto.",f_window_sensor:"Sensor ventana (opcional)",
  f_win_open:"Estado ventana 'abierta'",f_win_tilt:"Estado ventana 'inclinada'",f_win_tilt_none:"Desactivado",
  f_win_state_now:"El contacto informa ahora mismo:",f_win_state_mismatch:"Un binary_sensor nunca puede tener este estado: el contacto contaría siempre como cerrado. Elige «on» u «off».",
  f_pos_win_open:"Posición ventana abierta",f_pos_win_tilt:"Posición ventana inclinada",f_pos_win_2state:"Posición con la ventana abierta",
  f_pos_win_tilt_2state_hint:"Tu contacto solo informa abierto y cerrado: no distingue «inclinado». Por eso este único valor cubre ambos casos. Define arriba un estado inclinado y tendrás dos posiciones separadas.",
  f_lock:"Protección anti-bloqueo",f_min_pos:"Posición mín. puerta abierta",
  f_area_up:"Zona (Subida)",f_area_down:"Zona (Bajada)",
  f_pos_open:"Posición Abierta",f_pos_closed:"Posición Cerrada",f_pos_sun:"Posición protección solar",
  f_refrun:"Recorrido de referencia (persiana veneciana)",f_refrun_hint:"A intervalos fijos la persiana va una vez por la noche a sus posiciones abierta y cerrada configuradas y vuelve, para que posición y ángulo no se desvíen con los meses. Se omite (y se repite después) si lo impiden automatización apagada, bloqueo, tormenta, privacidad o ventana abierta. Para probar, use el servicio «Recorrido de referencia».",f_refrun_days:"Intervalo (días)",f_refrun_time:"Hora",f_refrun_weekday:"Día de la semana",f_refrun_any:"cualquiera",f_refrun_monthday:"Día del mes (0 = desactivado)",f_refrun_day_hint:"Con día de la semana se ejecuta el primer día que coincida tras el intervalo. Con día del mes, una vez al mes ese día (31 = último día del mes); entonces no rige el intervalo.",f_refrun_full:"Ir hasta los topes reales",f_refrun_full_hint:"En lugar de las posiciones abierta y cerrada propias, ir del todo arriba (100 %) y del todo abajo (0 %), al revés con escala invertida.",f_open2:"Segunda etapa de apertura (subir del todo más tarde)",f_open2_hint:"La apertura de la mañana sigue como está ajustada (p. ej. solo abrir las lamas, altura sin cambiar). Desde la hora indicada y si se cumple la condición, la persiana va una vez al día a la segunda posición. Solo tras una subida matinal realizada, no tras un movimiento manual, ni con ventana abierta, privacidad o sombreado.",f_open2_time:"Hora",f_open2_entity:"Condición (vacío = ninguna)",f_open2_pos:"Posición (segunda etapa)",f_open2_tilt:"Lamas (segunda etapa)",f_close2:"Segunda etapa de cierre (después una posición nocturna)",f_close2_hint:"El cierre de la tarde sigue como está ajustado (p. ej. altura 0, lamas 80). Cuando fuera esté completamente oscuro – o desde la hora, o si se cumple la condición; todo lo ajustado debe cumplirse –, la persiana va una vez por noche a la segunda posición. Solo tras un cierre que llegó de verdad a la posición cerrada normal (no en una tarde templada ni con helada), y no tras un movimiento manual, con ventana abierta, privacidad o bloqueo.",f_close2_lux_entity:"Sensor de brillo (vacío = ninguno)",f_close2_lux:"Oscuro con como máximo (lx)",f_close2_minutes:"Tiempo a oscuras",f_close2_time:"No antes de (vacío = a cualquier hora)",f_close2_no_trigger:"Sin sensor de brillo, hora ni condición, la segunda etapa de cierre nunca se ejecuta.",f_close2_pos:"Posición (segunda etapa de cierre)",f_close2_tilt:"Lamas (segunda etapa de cierre)",f_pos_open_frost:"Definir una posición antihelada al abrir",f_pos_open_frost_hint:"Con helada la persiana sube por la mañana solo hasta esta posición en lugar de entrar del todo en el cajón, donde puede congelarse con nieve. Rige la misma condición de helada que al cerrar: la de la zona que sube la persiana.",f_pos_open_frost_val:"Posición antihelada (mañana)",f_insect:"Protección contra insectos (una vez al día arriba del todo un momento)",f_insect_hint:"Contra nidos de avispas en el cajón: una vez al día dentro de la franja horaria la persiana sube hasta el tope superior y vuelve enseguida, lamas incluidas – también desde el sombreado. Se omite si ese día ya estuvo arriba del todo, y espera con ventana abierta, privacidad, bloqueo, tormenta, helada o automatización apagada.",f_insect_from:"No antes de",f_insect_to:"No después de",f_insect_temp_entity:"Sensor de temperatura (vacío = ninguno)",f_insect_temp_min:"Solo desde (°C)",f_insect_entity:"Condición, p. ej. nadie en casa (vacío = ninguna)",f_privacy_sun:"Segunda posición cuando el sol está frente a la ventana",f_privacy_sun_hint:"Usa la altura y la dirección del sol del sombreado de esta zona. Mientras el sol esté frente a la ventana (reflejo en la tele), la privacidad usa esta segunda posición y vuelve a la primera cuando se aleja.",f_privacy_sun_pos:"Posición con sol",f_privacy_sun_tilt:"Lamas con sol",btn_tilt_less:"Lamas −10 %",btn_tilt_more:"Lamas +10 %",
  f_insect_invert:"Invertir: moverse cuando la condición está apagada",
  f_privacy_entity:"Entidad de privacidad",f_privacy_hint:"Mientras esta entidad esté activa (baño ocupado, luz), la persiana queda en la posición de privacidad. Tiene prioridad sobre la apertura de la mañana, el sombreado y la ventilación; el cierre de la tarde sigue. Después vuelve o recupera la apertura retenida.",f_privacy_invert:"Invertir (activo si apagado)",f_privacy_pos:"Posición de privacidad",f_privacy_tilt:"Lamas de privacidad",
  f_privacy2_entity:"Segunda entidad de privacidad (con prioridad)",f_privacy2_hint:"Opcional, p. ej. baño o ducha. Mientras esté activa, rige esta posición en lugar de la primera. Al apagarse, si la primera sigue activa, vuelve a regir la primera.",f_privacy2_pos:"Posición del segundo nivel",f_privacy2_tilt:"Lamas del segundo nivel",
  f_sp_lvl_title:"Niveles de sombreado",f_sp_lvl_hint:"Hasta tres niveles por encima del sombreado normal, cada uno con su condición (p. ej. luminosidad 2.000 / 4.000 / 6.000 lx). Gana el nivel más alto que se cumpla, también frente a la segunda posición. Posición y lamas se ajustan por persiana; un nivel sin valor se omite para ella.",f_sp_lvl_cond:"Condición nivel",f_sp_lvl_hold:"Retención de niveles (min.)",f_shade_pause:"Pausa tras un movimiento manual",f_shade_pause_hint:"Si cambia la altura o las lamas a mano mientras el sol está frente a la ventana, el sombreado deja en paz esta persiana hasta que el sol abandone la ventana (dirección, altura, periodo, franja horaria). Una condición que cae, como una nube, no termina la pausa. La bajada de la tarde se hace igualmente.",f_shade_pause_max:"Duración máxima de la pausa (0 = hasta que el sol se vaya)",f_sp_lvl_hold_hint:"Si deja de cumplirse la condición de un nivel superior, la persiana se queda ese tiempo antes de volver al inferior (nubes). 0 = al instante.",f_pos_lvl:"Nivel de sombreado",f_pos_lvl_hint:"Va al nivel en cuanto se cumple su condición en el área. Un nivel sin valor se omite para esta persiana.",f_pos_lvl_val:"Posición de este nivel",f_tilt_lvl:"Lamas de este nivel",
  f_tilt_hand:"Detectar el ajuste manual de las lamas",f_tilt_hand_hint:"Si solo se cambia a mano el ángulo de las lamas (altura sin cambios), cuenta como un movimiento manual: se descartan las recuperaciones pendientes y el ciclo de ventana, y se aplica el ajuste de anulación del área. Durante 15 s tras cualquier movimiento de altura no se detecta nada, porque algunos actuadores informan brevemente de ángulos erróneos. Desactivado: se ignora como antes.",
  f_lock_replay:"Recuperar la vuelta tras el bloqueo",f_lock_replay_hint:"Si la entidad de bloqueo retiene la vuelta al cerrar la ventana (por ejemplo un actuador que se bloquea solo con la puerta abierta), la persiana vuelve a la altura guardada en cuanto termina el bloqueo y la ventana está cerrada. Desactivado: se queda donde está.",
  f_window_react:"Ir a la posición de ventilación al abrir la ventana",f_window_react_hint:"Activado: al abrir o inclinar la ventana, la persiana va a la posición de arriba y vuelve tras cerrarla. Desactivado: el contacto no mueve nada, solo retiene los movimientos automáticos mientras la ventana está abierta (con recuperación). Útil para puertas y persianas venecianas.",f_drive_after_up:"Recuperar también la subida",f_drive_after_up_hint:"Si toca subir (hora o luminosidad) y la ventana está abierta o basculante, se ejecuta al cerrarla, con el ángulo de las lamas. Útil cuando abierto y cerrado tienen la misma posición (persiana veneciana). Independiente de la opción de recuperación anterior.",
  f_drive_after:"Recuperar si ventana abierta o basculante",f_drive_after_hint:"Si la ventana está abierta o inclinada cuando la persiana debe cerrarse, el movimiento espera y se ejecuta en cuanto se cierra la ventana. Hasta entonces la persiana no se mueve, salvo que esté marcada la siguiente casilla («ir ya a la posición de ventilación»).",
  f_win_debounce:"Retardo al cerrar (seg.)",f_win_debounce_hint:"Tiempo que debe mantenerse «cerrado» antes de que la persiana vuelva. 0 = inmediato.",
  f_win_open_delay:"Retardo al abrir (seg.)",f_win_open_delay_hint:"Algunos sensores informan «inclinada» y «abierta» uno tras otro. Tiempo que debe mantenerse el estado antes de que la persiana se mueva; después se vuelve a leer el contacto y la persiana se mueve una sola vez. 0 = inmediato.",
  f_win_keep_open:"Dejar abierta antes de la apertura (min)",f_win_keep_open_hint:"Si la apertura programada llega dentro de este tiempo, la persiana se queda arriba al cerrar la ventana. No vale en modo brillo ni si la apertura está bloqueada. 0 = desactivado.",
  f_win_close_delay:"Retrasar el regreso tras cerrar (min)",f_win_close_delay_hint:"Tiempo que espera la persiana tras cerrarse la ventana o la puerta antes de volver, además del retardo de arriba. Pensado para la puerta de la terraza en invierno: salir, cerrar la puerta y no quedarse fuera. Abrir la puerta de nuevo reinicia la espera. 0 = desactivado.",
  mode_label:"Vista",mode_simple:"Sencilla",mode_expert:"Experto",mode_simple_hint:"Muestra solo horario, posiciones y contacto de ventana. Lo que ya usas sigue visible.",mode_expert_hint:"Muestra todas las funciones.",mode_badge:"Experto",mode_hidden:"Vista sencilla: hay {n} ajustes más en la vista de experto.",mode_show_all:"Mostrar todo",wiz_title:"Bienvenido a Shutter Pilot",wiz_intro:"Tres pasos hasta la primera automatización. Todo se puede cambiar después.",wiz_area_title:"¿Qué zona?",wiz_area_hint:"Una zona agrupa las persianas que se mueven juntas: una planta, por ejemplo, o toda la casa.",wiz_area_new:"Nueva zona",wiz_area_default:"Salón",wiz_mode_title:"¿Según qué deben moverse?",wiz_covers_title:"¿Qué persianas pertenecen a ella?",wiz_covers_none:"No se encontró ninguna persiana en Home Assistant.",wiz_need_name:"Introduce un nombre.",wiz_need_cover:"Selecciona al menos una persiana.",wiz_need_sensor:"Selecciona un sensor de luminosidad.",wiz_back:"Atrás",wiz_next:"Siguiente",wiz_finish:"Configurar",wiz_skip:"Omitir",wiz_start:"Configuración guiada",wiz_done_hint:"Añade más zonas y persianas en las pestañas de arriba. La vista de experto muestra más funciones.",
  sec_cold:"Bloqueo por helada para persianas",sec_cold_sub:"detiene los movimientos automáticos mientras hiela",f_cold_intro:"Un sensor de temperatura exterior para todas las persianas con el bloqueo por helada marcado. Por debajo del primer valor bloquea, por encima del segundo libera. Un sensor averiado no inicia ningún bloqueo ni termina uno en curso.",guard_reason_cold:"Bloqueo por helada",f_guard_cold:"Temperatura exterior (bloqueo por helada)",f_guard_lockout_hint_cold:"Tras la helada el bloqueo sigue este tiempo. 0 = liberar enseguida, los umbrales suelen bastar.",f_cold_catch_up:"Recuperar tras la helada",f_cold_catch_up_hint:"Al terminar el bloqueo la persiana va a donde el horario la quiere ahora (por ejemplo abierta por la mañana). No se recupera nada si la moviste a mano entretanto, hay una ventana abierta o la automatización está apagada.",sec_frostlock:"Bloqueos",sec_frostlock_sub:"detienen los movimientos automáticos",f_frost_lock:"Bloqueo por helada para esta persiana",f_frost_lock_hint:"Desactivado: como antes. Activado: mientras hiela (Ajustes → Bloqueo por helada para persianas), Shutter Pilot no inicia ningún movimiento por su cuenta para esta persiana: ni horario, sombreado, ventilación, contacto de ventana, privacidad, segunda apertura ni recorrido de referencia. Única excepción: la posición con helada, a la que va al empezar el hielo (solo con la automatización activa y la ventana cerrada). A mano y con los servicios todo sigue posible.",f_frost_lock_pos_on:"Ir a una posición con helada",f_frost_lock_position:"Posición con helada",f_frost_lock_tilt_on:"Ajustar las lamas con helada",f_frost_lock_tilt:"Lamas con helada",f_guard_no_threshold_cold:"No hay umbral. Sin «Bloquear por debajo de», el bloqueo por helada nunca bloquea.",f_guard_wrong_way_cold:"Los dos valores no encajan: «Liberar por encima de» debe ser igual o mayor que «Bloquear por debajo de»; si no, se ignora.",f_guard_bin_hint_cold:"«on» significa helada: el bloqueo se aplica mientras el sensor indique «on».",f_guard_states_hint_cold:"Si el sensor indica uno de estos estados cuenta como helada y el bloqueo está activo.",f_guard_lockout_cold:"Tiempo de bloqueo tras terminar la helada",f_cold_high_warn:"«Bloquear por debajo de {x}» es inusualmente alto: las persianas estarían a menudo quietas.",f_frost_lock_no_sensor:"Aún no hay sensor de temperatura para el bloqueo por helada en los ajustes: no tiene efecto.",
  pick_entity:"Seleccionar…",confirm_del_area:"¿Eliminar zona \"{id}\"?",confirm_del_shutter:"¿Eliminar persiana?",
  /* Markisen */
  tab_awnings:"Toldos",
  f_shade_from:"Sombrear no antes de",
  f_shade_to:"Sombrear solo hasta",
  f_shade_hours_hint:"Cada límite es opcional por separado. Altura, orientación y condiciones describen el sol; esto describe la casa: «en vacaciones no sombrear antes de las nueve». No existe una ventana que cruce la medianoche.",
  f_shade_hours_shutter_hint:"Vacío: vale el valor de la zona. Pensado para la única habitación que necesita otra regla.",
  f_guard_global_only:"La protección de lluvia y helada vale para toda la casa y está en los ajustes.",
  f_copy_pick_awning:"– elegir un toldo –",
  f_copy_hint_awning:"Copia posiciones, extensión, sombreado, condiciones, la zona de sombreado y la protección de viento y lluvia. Entidad y nombre no se tocan.",
  add_awning:"Añadir toldo",
  edit_awning:"Editar toldo",
  empty_awnings_list:"Todavía no hay ningún toldo.",
  col_area_shade:"Zona de sombreado",
  col_guard:"Protección",
  guard_free:"libre",
  guard_barred:"bloqueado",
  guard_release_in:"libre en {min} min",
  guard_reason_wind:"Viento",
  guard_reason_rain:"Lluvia",
  guard_reason_ice:"Helada",
  guard_lockout_running:"espera en curso",
  guard_sensor_dead:"el sensor no responde",
  sec_awning:"Toldo",
  sec_awning_sub:"Entidad, nombre y zona de sombreado",
  sec_awning_pos:"Extensión",
  sec_awning_pos_sub:"Posición de reposo, sombreado y seguimiento solar",
  sec_awning_guard:"Protección de viento y lluvia",
  sec_awning_guard_sub:"Sensores propios en lugar de los globales",
  sec_awning_dusk:"Recoger al anochecer",
  sec_awning_dusk_sub:"Sin salida automática posterior",
  f_awning_dusk_cond:"Sensor de anochecer",
  f_awning_dusk_hint:"Se recoge una vez que se cumple la condición y nunca vuelve a salir automáticamente: salir sigue siendo tarea de la sombra (si está activada) o una acción manual. Sin sensor no ocurre nada.",
  sec_awning_sun:"Sombreado",
  sec_awning_sun_sub:"Posición del sol y condiciones",
  sec_guard:"Protección de viento y lluvia para toldos",
  sec_guard_sub:"Vale para todo toldo sin sensor propio",
  sec_guard_none:"Aún no hay toldo ni ventana de tejado – actúa cuando añadas uno",
  f_cover_awning:"Entidad del toldo",
  f_cover_is_shutter:"«{name}» ya está configurado como persiana. Al convertirlo pasa a ser un toldo: se eliminan los ajustes de ventana, lamas y cierre.",
  f_convert_to_awning:"Convertir en toldo",
  f_awning_auto:"Automatización de este toldo",
  f_awning_auto_hint:"Desactivado: sin sombreado. La protección de viento y lluvia sigue activa.",
  f_area_shade:"Zona de sombreado",
  f_area_shade_hint:"Esta zona aporta altura solar, orientación, condiciones y tiempo de espera. Un toldo no sigue ningún horario.",
  f_pos_retracted:"Posición de reposo (recogido)",
  f_pos_retracted_hint:"Adónde va el toldo cuando no hace falta sombra: normalmente 0 %.",
  f_pos_extended:"Sombreado (extendido)",
  f_pos_extended_hint:"Cuánto se extiende para dar sombra. Los motores sin posición solo van del todo dentro o del todo fuera.",
  f_track:"Extender más cuando baja el sol",
  f_track_hint:"Con el sol alto basta poco vuelo; al bajar, la misma superficie pide más. Dos puntos de apoyo y una recta entre ellos.",
  f_track_high_elev:"Sol alto en",
  f_track_high_pos:"… extender entonces a",
  f_track_low_elev:"Sol bajo en",
  f_track_low_pos:"… extender entonces a",
  f_track_step:"Cambio mínimo",
  f_track_step_hint:"Los cambios menores no se ejecutan; si no, el motor se mueve unos puntos cada minuto.",
  f_guard_intro:"Por encima del umbral: recoger de inmediato y no volver a extender. Sin sensor no hay protección; con un sensor mudo el toldo se queda dentro.",
  f_guard_ignores_switches:"⚠️ La protección vale incluso con el interruptor principal y la automatización apagados. Solo se desactiva quitando el sensor.",
  f_guard_wind:"Sensor de viento",
  f_guard_rain:"Sensor de lluvia",
  f_guard_ice:"Sensor de temperatura (helada)",
  f_guard_inherits:"Déjalo vacío: se usa el sensor de los ajustes.",
  f_guard_on_above:"Recoger por encima de",
  f_guard_off_below:"Liberar por debajo de",
  f_guard_on_below:"Bloquear por debajo de",
  f_guard_off_above:"Liberar por encima de",
  f_guard_hyst_hint:"Los dos valores son un punto de activación y otro de liberación detrás, no un rango. Sin separación la protección conmuta sin parar en el umbral.",
  f_guard_bin_hint:"«on» cuenta como peligro: el toldo se recoge.",
  dash_all_title:"Todas las zonas",
  dash_sunrise:"Amanecer",
  dash_sunset:"Atardecer",
  dash_temp_max:"Máxima de hoy",
  dash_condition:"Tiempo de hoy",
  dash_auto_all_on:"Automatización toda activada",
  dash_auto_all_off:"Automatización toda desactivada",
  dash_prot_all_on:"Sombreado todo activado",
  dash_prot_all_off:"Sombreado todo desactivado",
  f_my_position:"Posición «My» (botón o script)",
  f_my_position_hint:"Solo para motores que no informan de la posición. Somfy RTS y similares conocen una posición intermedia memorizada; sin ella, cualquier posición intermedia acaba en un tope.",
  f_my_position_pct:"A qué posición corresponde «My»",
  f_my_position_pct_hint:"Si un recorrido se desvía como mucho un 15 %, se pulsa este botón en lugar de enviar una posición.",
  f_guard_states_hint:"Los estados elegidos cuentan como peligro: el toldo se recoge y permanece dentro.",
  f_vent_while_open:"Ir a la posición de ventilación con la ventana abierta o basculante",
  f_vent_while_open_hint:"Sin esta opción la persiana se queda donde está mientras la ventana esté abierta o basculante. Con ella va a la posición de «abierta» o «basculante», hasta donde permite la protección antibloqueo; el recorrido completo queda pendiente.",
  f_guard_lockout:"Espera tras el último exceso",
  f_guard_lockout_hint_wind:"Una racha pasa en veinte segundos y el toldo no debe salir de nuevo enseguida. Cada exceso reinicia el tiempo.",
  f_guard_lockout_hint_rain:"Tras la última gota la lona sigue mojada. Este tiempo mantiene el toldo recogido hasta que pueda secarse. Cada nueva lluvia lo reinicia.",
  f_guard_lockout_hint_ice:"La helada no llega a rachas: normalmente basta el umbral, por eso el valor por defecto es 0. Fije un tiempo solo si el toldo debe esperar tras el deshielo.",
  f_shade_release_opens:"Volver a abrir al terminar el día de sombreado",
  f_shade_release_opens_hint:"Cuando el sol baja del rango configurado, la persiana se queda si no a la altura de sombreado hasta que el plan de la tarde la cierre. En modo sol son minutos; en modo luminosidad y horario pueden ser horas. Marcado, sube de inmediato.",
  f_shade_only_when_open:"Sombrear solo lo que ya está abierto",
  f_shade_only_when_open_hint:"Sombrear y abrir son la misma orden con otra cifra: una persiana aún cerrada la sube el sombreado hasta la altura de sombreado. Marcado, se queda abajo hasta que abra normalmente.",
  f_sp_alt_title:"Segunda posición de sombreado",
  f_sp_alt_hint:"Mientras se cumpla esta condición, las persianas con una segunda posición de sombreado van a ella en lugar de a la habitual. Pensado para «bajar más cuando hace calor»: basta un interruptor, un horario o una temperatura. La posición se define en la persiana.",
  f_sp_alt_cond:"Condición (opcional)",
  f_pos_sun_alt:"Definir una segunda posición de sombreado",
  f_pos_sun_alt_hint:"Se usa mientras se cumple la condición «segunda posición de sombreado» del área. Sin esa condición no tiene efecto.",
  f_pos_sun_alt_val:"Posición del segundo sombreado",
  f_pos_sun_entity:"Posición de sombreado desde una entidad (opcional)",
  f_pos_sun_entity_hint:"Un número de 0 a 100 de un ayudante o una plantilla. Tiene prioridad sobre ambas posiciones fijas y actúa de inmediato, incluso durante el sombreado. Un valor ilegible o fuera de 0–100 deja vigente la posición configurada.",
  f_shading_enabled:"Participa en el sombreado",
  f_shading_enabled_hint:"Desmarcar saca solo esta persiana del sombreado: horario, ventilación y contacto de ventana siguen. El interruptor de automatización de la persiana lo detiene todo, también la apertura matinal.",
  sec_noup:"Impedir la apertura",
  sec_noup_sub:"fin de semana, vacaciones, permisos",
  f_noup_intro:"Afecta solo a la apertura automática. El cierre y el sombreado siguen funcionando; de lo contrario la casa quedaría abierta toda la tarde.",
  f_sun_by_elev:"Mover según la altura del sol en vez del desfase",f_sun_by_elev_hint:"Se mueve cuando el sol alcanza la altura indicada. 0° es aproximadamente el amanecer/atardecer, -6° el final del crepúsculo civil. Los límites horarios y el desfase aleatorio siguen vigentes. Si la altura no se alcanza ese día, se usa amanecer/atardecer con desfase.",f_sun_up_elev:"Subir a la altura solar",f_sun_down_elev:"Bajar a la altura solar",f_no_up_catch_up:"Recuperar la subida bloqueada",f_no_up_catch_up_hint:"Si la condición impidió subir y deja de cumplirse cuando aún es de día, se sube una vez. Tras reiniciar o guardar no se recupera nada.",f_shade_needs_sensors:"Sin valor del sensor no sombrear",f_shade_needs_sensors_hint:"Si un sensor de condición no da valor, el sombreado no empieza. Un sombreado activo se mantiene. Sin marcar, el sensor se ignora.",f_we_no_up:"No abrir nunca en fin de semana",
  f_we_no_up_hint:"Dormir hasta tarde en lugar de levantarse más tarde. Si arriba hay un sensor de días especiales, decide ese: cubre festivos, vacaciones escolares y turnos, y quien trabaje los sábados puede declararlo laborable.",
  f_no_up_cond:"Condición «no abrir»",
  f_no_up_hint:"Mientras se cumpla, la persiana se queda abajo por la mañana. Sirve un ayudante de vacaciones (on/off), un ayudante de horario o una lista de selección. Sin configurar, o sensor ilegible: se abre.",
  f_window_sensor_2:"Segundo contacto de ventana (opcional)",
  f_window_sensor_2_hint:"Para ventanas de dos hojas con un contacto por hoja. Se leen juntos: la ventana está abierta en cuanto uno de los dos lo indica. Se aplican los mismos estados de arriba.",
  sun_prot_switched_off:"Sombreado desactivado",
  f_guard_grace:"Margen con sensor mudo",
  f_guard_grace_hint:"Extender queda bloqueado desde el primer segundo. Solo después de este tiempo se recoge también un toldo extendido: un sensor que falla al arrancar no debe recogerlo todo.",
  f_awning_cond_hint:"Las condiciones del toldo sustituyen a las de la zona; vacío significa que vale el valor de la zona.",
  btn_extend:"Extender",
  btn_retract:"Recoger",
  btn_extend_barred:"Bloqueado: protección de viento o lluvia activa",
},
it:{
  wiz_again:"Crea un'area con l'assistente",wiz_intro_again:"In tre passi: area, orari, tapparelle. Le tapparelle già configurate non vengono proposte.",wiz_covers_all_done:"Tutte le tapparelle di Home Assistant sono già configurate.",
  f_no_down_latest:"Chiudere al più tardi alle",f_no_down_latest_hint:"Allora l'area chiude comunque, anche se la condizione vale ancora – nel caso un sensore di presenza resti bloccato o qualcuno si addormenti sul divano. Possibile dopo mezzanotte (ad es. 00:30). Vuoto: nessun limite.",
  sec_nodown:"Non chiudere ancora",sec_nodown_sub:"Presenza, TV – la chiusura serale attende",f_no_down_cond:"Non chiudere finché",f_no_down_hint:"Finché vale, la chiusura serale di quest'area attende, ad es. un sensore di presenza in soggiorno. Viene recuperata dopo, finché dura la notte. Vale per orario, sole e luminosità; movimenti manuali e servizi restano liberi. Non impostato o sensore illeggibile significa: chiudere.",f_no_down_delay:"Tempo di attesa",f_no_down_delay_hint:"Quanto deve essere terminata la condizione prima di chiudere – ad es. cinque minuti di stanza vuota. Se qualcuno torna, il tempo riparte.",
  f_window_none:"Senza contatto finestra qui non ci sono impostazioni della finestra. Scegli un contatto sopra per impostare posizione di aerazione, protezione anti-chiusura e recupero.",f_privacy_tv:"Va bene anche un televisore (media_player): riproduzione, pausa e inattivo contano come acceso.",f_privacy_keep_hint:"Contro i riflessi sulla TV: senza sole la tapparella resta dov'è. Solo quando il sole è davanti alla finestra va alla posizione con sole e poi torna.",f_notify_add:"+ Aggiungi destinatario",f_copy_pick_area:"– scegli un'area –",f_copy_hint_area:"Copia modalità, orari, ombreggiatura, condizioni e tutte le altre impostazioni. Nome, ID e la luce collegata restano invariati; le tapparelle dell'area non cambiano.",
  f_emg_autoreset:"Conferma automatica",f_emg_autoreset_hint:"Appena tutti gli attivatori sono tornati alla normalità, l'apertura d'emergenza viene confermata da sola. Solo se l'hanno attivata dei rilevatori – chi l'ha attivata con servizio, interruttore o pannello la conferma anche da sé. Un rilevatore non raggiungibile non conta come ripristinato.",f_emg_entities_hint:"Per confermare a mano ci sono l'interruttore «Shutter Pilot Notfallöffnung ausgelöst» e il pulsante «Shutter Pilot Notfallöffnung quittieren». Entrambi si possono mettere in una dashboard.",
  sec_notify:"Notifiche",sec_notify_sub:"messaggi sul telefono, ad es. con l'app Companion",f_notify_intro:"Shutter Pilot invia un messaggio quando qualcosa non funziona. I destinatari sono servizi di notifica di Home Assistant; per l'app Companion si chiamano notify.mobile_app_….",f_notify_enabled:"Invia notifiche",f_notify_enabled_hint:"Ha effetto subito, senza salvare. Disponibile anche come interruttore switch.shutter_pilot_benachrichtigungen per dashboard e automazioni.",f_notify_targets:"Destinatari",f_notify_none:"Nessun servizio di notifica trovato. Installa l'app Companion sul telefono e collegala a Home Assistant.",f_notify_occasions:"Occasioni",f_notify_failed:"Movimento non riuscito",f_notify_failed_hint:"Richiede «Verifica le corse» e una tapparella che comunica la sua posizione. Un motore senza posizione non può segnalare un errore.",f_notify_weather:"Movimento di protezione per vento, pioggia o gelo",f_notify_emergency:"Apertura d'emergenza",f_notify_sensor:"Il sensore di protezione non fornisce valori",f_notify_quiet_from:"Silenzio dalle",f_notify_quiet_to:"Silenzio fino alle",f_notify_quiet_hint:"In questo periodo non viene inviato nulla, tranne per l'apertura d'emergenza. Vuoto = nessun silenzio.",f_notify_throttle:"Al massimo un messaggio per tapparella e occasione ogni ora.",btn_notify_test:"Invia messaggio di prova",notify_test_sent:"Inviato a {n} destinatari.",notify_test_none:"Nulla inviato – scegli prima un destinatario.",
  sec_advent:"Periodo d'Avvento",sec_advent_sub:"La sera a metà, più tardi chiusa del tutto – per le decorazioni",f_advent_intro:"Dalla prima domenica d'Avvento all'Epifania le tapparelle coinvolte la sera vanno solo alla posizione d'Avvento (o non si muovono) e si chiudono del tutto più tardi. La protezione antigelo ha la precedenza; un movimento manuale la sera vale fino al mattino.",f_advent_enable:"Periodo d'Avvento per quest'area",f_advent_from:"Inizio (GG.MM.)",f_advent_first:"vuoto = 1ª domenica d'Avvento",f_advent_to:"Fine (GG.MM.)",f_advent_evening:"La sera",f_advent_ev_pos:"portare le tapparelle alla posizione d'Avvento",f_advent_ev_stay:"non muovere, lasciare aperta",f_advent_time:"Chiudere del tutto alle",f_advent_time_we:"Chiudere del tutto nel fine settimana alle (vuoto = come nei feriali)",f_advent_entity:"Oppure chiudere subito del tutto quando questa entità è attiva",f_advent_invert:"Invertire: chiudere quando si spegne (es. luci natalizie)",f_advent_no_trigger:"Senza orario né entità le tapparelle restano tutta la notte nella posizione d'Avvento.",f_advent_shutters_hint:"Quali tapparelle partecipano e quanto scendono la sera si imposta sulla tapparella.",f_advent_shutter:"Partecipa al periodo d'Avvento",f_advent_shutter_hint:"La sera solo alla posizione d'Avvento, chiusa del tutto all'orario dell'area.",f_advent_area_off:"Nell'area di chiusura il periodo d'Avvento non è attivo – non succede nulla.",f_advent_pos:"Posizione d'Avvento",f_advent_tilt:"Lamelle nella posizione d'Avvento",f_md_invalid:"Inserire come GG.MM., es. 06.01.",dash_advent_late:"chiusa del tutto alle",dash_advent_trigger:"oppure tramite",dash_advent_done:"ora chiusa del tutto",
  sec_emergency:"Apertura d'emergenza",sec_emergency_sub:"un allarme apre tutte le tapparelle",f_emg_intro:"Quando uno di questi attivatori (ad es. un rilevatore di fumo) segnala «on», Shutter Pilot apre subito tutte le tapparelle – anche quelle chiuse a mano – e non avvia più movimenti automatici per esse finché non confermi. A mano resta tutto possibile. Tende da sole e finestre da tetto non partecipano. Non sostituisce una soluzione antincendio certificata.",f_emg_entity:"Attivatore {n}",f_emg_resume:"Riprendi l'automazione dopo la conferma",f_emg_resume_hint:"Disattivato: dopo la conferma non si recupera nulla, vale il prossimo movimento programmato. Attivato: le tapparelle vanno dove l'automazione le vuole ora (come il servizio «Riprendi l'automazione»).",btn_emg_test:"Prova l'apertura d'emergenza",f_emg_test_hint:"Attiva davvero l'apertura d'emergenza: tutte le tapparelle salgono. Conferma poi nell'intestazione. Vale per le impostazioni salvate – salva prima.",f_emg_test_confirm:"Tutte le tapparelle si apriranno davvero. Continuare?",emg_banner_title:"Apertura d'emergenza attiva",emg_banner_since:"dalle {t} – automazione delle tapparelle sospesa",emg_banner_trigger:"Attivata da: {s}",emg_btn_reset:"Conferma",emg_reset_blocked:"Un attivatore segnala ancora: {s}. Confermare comunque?",f_emg_ignore:"Ignora l'apertura d'emergenza",f_emg_ignore_hint:"Disattivato (predefinito): in un'apertura d'emergenza questa tapparella sale e la sua automazione riposa. Attivato: segue la sua automazione come se non ci fosse emergenza.",
  f_copy_pick_window:"– scegli una finestra da tetto –",
  f_copy_hint_window:"Copia posizioni, condizioni, l'area e la protezione pioggia, vento e gelo. Entità e nome restano invariati.",
  tab_windows:"Finestre da tetto",
  add_window:"Aggiungi finestra da tetto",
  edit_window:"Modifica finestra da tetto",
  empty_windows_list:"Nessuna finestra da tetto configurata.",
  f_cover_window:"Entità finestra",
  sec_window:"Dati di base",
  sec_window_sub:"Entità, nome, area",
  sec_window_pos:"Posizioni",
  sec_window_pos_sub:"chiusa, apertura di ventilazione, tutta aperta",
  f_pos_window_closed:"Chiusa",
  f_pos_window_closed_hint:"La posizione sicura. È lì che la protezione la porta con pioggia, vento o gelo.",
  f_pos_window_vent:"Apertura di ventilazione",
  f_pos_window_vent_hint:"Quanto si apre la finestra finché valgono le condizioni dell'area.",
  f_pos_window_open:"Tutta aperta",
  f_pos_window_open_hint:"Solo per il pulsante manuale. L'automazione usa l'apertura di ventilazione.",
  f_window_auto:"Automazione per questa finestra",
  f_window_auto_hint:"Disattivata significa solo manuale. La protezione resta valida.",
  sec_window_guard:"Protezione pioggia, vento e gelo",
  sec_window_guard_sub:"chiude la finestra quando serve",
  f_window_guard_intro:"La protezione chiude subito la finestra e la tiene chiusa per il blocco impostato. I sensori sono nelle impostazioni; solo il vento si può definire per finestra.",
  f_window_safety_hint:"⚠️ Non fidarti solo di questo: tra la prima goccia e la finestra chiusa ci sono la stazione meteo, Home Assistant e il tempo di corsa del motore. Un sensore di pioggia sulla finestra stessa chiude senza questa catena.",
  sec_window_sun:"Quando si apre",
  sec_window_sun_sub:"Condizioni, fascia oraria",
  f_window_cond_hint:"Senza condizione la finestra non si apre mai da sola. Di solito è la temperatura interna; altezza e direzione del sole si possono disattivare.",
  f_convert_to_window:"Converti in finestra da tetto",
  f_sun_cond_wrong_way:"I due valori sono invertiti. È un punto di attivazione con un punto di rilascio SOTTO di esso, non un intervallo da–a. Così com’è, il secondo valore viene scartato e la condizione risulta soddisfatta praticamente sempre. Per un intervallo di orientamenti usa «Solo con l’orientamento giusto della finestra».",
  f_geo_override_values_hint:"Questi due valori valgono ora al posto di quelli della zona, che li tocchi o no.",
  sec_export:"Esporta impostazioni",
  sec_export_sub:"per le segnalazioni sul forum",
  f_export_hint:"Crea un rapporto con tutte le impostazioni, i valori attuali dei sensori e la decisione di ombreggiatura di questo preciso momento – per ogni tapparella, con la sua motivazione. Incollalo nel forum e nessuno dovrà indovinare che cosa è configurato. Contiene solo le impostazioni di Shutter Pilot e i nomi delle entità che hai scelto: nessuna credenziale, nessuna posizione.",
  btn_export:"Crea rapporto",
  btn_export_copy:"Copia",
  btn_export_copied:"Copiato ✓",
  btn_export_download:"Scarica",
  tab_settings:"Impostazioni",
  f_season_all:"tutto l'anno",
  month_1:"Gennaio",
  month_2:"Febbraio",
  month_3:"Marzo",
  month_4:"Aprile",
  month_5:"Maggio",
  month_6:"Giugno",
  month_7:"Luglio",
  month_8:"Agosto",
  month_9:"Settembre",
  month_10:"Ottobre",
  month_11:"Novembre",
  month_12:"Dicembre",
  sec_basics:"Dati di base",sec_basics_sub:"nome, modalità, intervallo tra le corse",sec_calendar_sub:"festivi, scarto casuale, comando manuale",sec_sunprotect_sub:"altezza del sole, direzione, condizioni",sec_shutter_sub:"entità, nome, automazione",sec_positions_sub:"aperto, chiuso, protezione solare, gelo",
  sec_schedule:"Orario",
  sec_schedule_time:"per orario",
  sec_schedule_brightness:"per luminosità",
  sec_schedule_sun:"per posizione solare",
  sec_calendar:"Calendario e comando manuale",
  sec_sunprotect:"Protezione solare",
  sec_light:"Luce",
  sec_light_sub:"accendi alla chiusura",
  sec_shutter:"Tapparella",
  sec_areas:"Zone",
  sec_areas_sub:"quale zona comanda salita e discesa",
  sec_positions:"Posizioni",
  sec_window:"Finestra e aerazione",
  sec_window_sub:"contatti, posizione di aerazione, antichiusura",
  sec_slats:"Lamelle",
  sec_storm:"Protezione dal vento frangisole",sec_storm_sub:"sale con la tempesta e resta ferma",f_storm_guard:"Protezione dal vento per questo frangisole",f_storm_guard_hint:"Disattivato: come prima. Attivato: con il vento va subito alla posizione di tempesta e non avvia movimenti automatici (orario, luminosità, ombreggiamento) finché dura. A mano resta possibile. Dopo la tempesta si toglie solo il blocco, nulla viene recuperato. La protezione vale anche con l'automazione spenta.",f_storm_position:"Posizione di tempesta",f_storm_tilt:"Lamelle con tempesta",f_guard_rwind:"Sensore vento per frangisole",f_guard_lockout_hint_rwind:"Dopo l'ultimo allarme il frangisole resta bloccato per questo tempo. Ogni nuovo allarme riavvia il tempo.",sec_rwind:"Sensore vento per frangisole",sec_rwind_sub:"separato dalle tende da sole",f_rwind_intro:"Un sensore di velocità del vento con soglia propria o un sensore binario di allarme (on = tempesta), ad esempio della stazione meteo. Vale per tutti i frangisole con protezione senza sensore proprio. Le impostazioni delle tende restano invariate.",f_lock_entity:"Entità di blocco",f_lock_entity_hint:"Finché è on, Shutter Pilot non invia nulla di automatico a questo cover, ad esempio con un allarme vento sull'attuatore o durante la pulizia dei vetri. A mano funziona ancora. Dopo non si recupera nulla; vale il prossimo movimento programmato.",
  f_keep_position:"Lascia l'altezza invariata",f_keep_position_on:"L'altezza resta dov'è – si muovono solo le lamelle.",f_keep_tilt:"Lascia le lamelle invariate",f_keep_tilt_on:"Le lamelle restano come sono – si muove solo l'altezza.",f_tilt_after_position:"Invia le lamelle solo dopo aver raggiunto l'altezza",f_tilt_after_position_hint:"Molti attuatori KNX azzerano l'angolo dopo un movimento in altezza. Con questa opzione Shutter Pilot attende che l'altezza sia raggiunta e poi invia l'angolo. Dopo tre minuti al massimo viene inviato comunque.",
  btn_reorder:"Cambia ordine",btn_reorder_done:"Fatto",reorder_hint:"Le tapparelle si muovono dall'alto verso il basso, con il ritardo dell'area tra l'una e l'altra. Spostale con le frecce; l'ordine viene salvato dopo alcuni secondi.",btn_move_up:"Su",btn_move_down:"Giù",f_guard_no_threshold:"Nessuna soglia inserita. Senza soglia il sensore conta come pericolo: la tenda resta chiusa.",f_guard_wrong_way:"I due valori non sono coerenti: il secondo è il punto di rilascio e deve stare sul lato sicuro del primo. Controlla anche la casella Inverti il significato: per una temperatura troppo bassa deve essere spuntata.",
  sec_slats_sub:"solo veneziane",
  ent_matching:"Corrispondenti",
  ent_others:"Tutti gli altri",
  ent_more:"… e altri {n} – affina la ricerca",
  clear:"Cancella",
  menu:"Menu",
  admin_only:"La configurazione è riservata agli amministratori.",
  f_shutter_auto:"Automazione attiva",
  f_shutter_auto_hint:"Disattivata: questa tapparella non viene più mossa da alcuna automazione – né per orario, luminosità, posizione del sole o contatto finestra. Il comando manuale e i pulsanti della dashboard restano attivi. Pensato per una tapparella guasta, senza perderne le impostazioni.",
  dash_shutter_auto_off:"automazione disattivata",
  btn_vent:"Aerare",
  f_window_tilt_sensor:"Sensore aggiuntivo ribaltata (opzionale)",
  f_window_tilt_sensor_hint:"Serve solo se la finestra espone due entità separate.",
  f_sun_cond_title:"Condizioni aggiuntive",
  f_sun_cond_hint:"Ombreggia solo se queste condizioni sono soddisfatte. Vuoto = nessuna condizione.",
  f_sun_cond_a:"Condizione 1 (opzionale)",
  f_sun_cond_b:"Condizione 2 (opzionale)",
  f_sun_cond_on:"Ombreggia sopra",
  f_sun_cond_off:"Rilascia sotto",
  f_cond_on:"Vale a partire da",
  f_cond_off:"Annulla sotto",
  f_cond_num_hint:"«Annulla sotto» può essere inferiore a «Vale a partire da»: la distanza evita oscillazioni attorno alla soglia. Vuoto = stesso valore.",
  f_close_cond_both_hint:"Se sono indicate entrambe le condizioni, la sera devono valere tutte e due.",
  f_sun_cond_num_hint:"Il divario tra le soglie evita oscillazioni. Vuoto = stesso valore.",
  f_sun_cond_bin_hint:"Interruttore o sensore binario: soddisfatta finché è attivo, senza soglie.",
  f_cond_invert_label:"Inverti il significato",
  f_cond_invert_hint:"Da spuntare se questo sensore indica il contrario – ad es. se «off» qui significa pioggia o gelo.",
  filter_entity:"Cerca…",no_match:"Nessun risultato",
  entity_missing:"Entità non trovata: rinominata o non disponibile.",
  own_entity_warn:"È un interruttore o sensore di Shutter Pilot stesso: mostra ciò che l’automazione ha appena deciso. Letto come misura crea un anello di retroazione. Qui va il sensore reale.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensore giorni particolari (opzionale)",
  f_workday_hint:"Un sensore binario che segnala «on» nei giorni normali. «off» attiva l'orario del fine settimana: festivi, ferie, turni e **vacanze scolastiche**. Esempio: sensore vacanze «on» quando c'è scuola; imposta «salita fine settimana» alle 09:00 e lascia vuoto «discesa fine settimana», così la tapparella resta giù fino alle nove durante le vacanze. Senza sensore contano sabato e domenica.",
  f_random_offset:"Scarto casuale (simulazione di presenza)",
  f_random_offset_hint:"Sposta gli orari di ± questo valore, scelto una volta al giorno. 0 = disattivato.",
  f_manual_override:"Posizione manuale",
  f_manual_override_hint:"Per quanto tempo una posizione manuale blocca l'automazione.",
  f_override_never:"Fino alla prossima chiusura",
  f_override_daily:"Solo lo stesso giorno",
  f_override_next_action:"L'automazione ha la priorità",
  f_azimuth:"Solo quando il sole è di fronte alle finestre",
  f_azimuth_hint:"Ombreggia solo quando il sole è realmente davanti alle finestre.",
  f_azimuth_preset:"Punto cardinale",
  f_azimuth_min:"Azimut da",
  f_azimuth_max:"Azimut a",
  compass_north:"Nord",
  compass_east:"Est",
  compass_south:"Sud",
  compass_west:"Ovest",
  f_tilt:"Controllo lamelle (veneziana)",
  f_tilt_hint:"Imposta l'angolo delle lamelle oltre all'altezza.",
  f_tilt_unsupported:"Questa entità non segnala supporto per le lamelle – l'impostazione sarà ignorata.",
  f_tilt_open:"Lamelle Aperte",
  f_tilt_closed:"Lamelle Chiuse",
  f_tilt_sun:"Lamelle protezione solare",
  sun_prot_direction:"Orientamento finestre",
  sun_azimuth:"Azimut solare",
  sun_prot_wrong_dir:"il sole non è di fronte alle finestre",
  tab_dashboard:"Pannello",tab_areas:"Zone",tab_shutters:"Tapparelle",
  subtitle:"{a} zone, {s} tapparelle",loading:"Caricamento…",
  mode_time:"Orario",mode_brightness:"Luminosità",mode_sun:"Posizione solare",mode_none:"Nessun orario",
  mode_none_hint:"L’area non si muove né a orario né per luminosità o posizione solare: valgono solo ombreggiamento e ventilazione. L’automazione dell’area deve restare accesa. A fine giornata di ombreggiamento si apre sempre, altrimenti nulla la muoverebbe più.",
  f_needs_schedule:"Senza modalità di comando questo non ha effetto: non c’è alcuna corsa in salita o discesa a cui agganciarsi. I valori restano salvati.",
  shutter_s:"tapparella",no_shutters:"Nessuna tapparella",auto:"Automatico",
  btn_up:"Su",btn_stop:"Stop",btn_down:"Giù",btn_sun:"Protezione solare",
  btn_add:"Aggiungi",btn_save:"Salva",btn_cancel:"Annulla",
  empty_areas:"Nessuna zona configurata.",empty_areas_list:"Nessuna zona creata.",empty_shutters_list:"Nessuna tapparella.",
  add_area:"Aggiungi zona",edit_area:"Modifica zona",add_shutter:"Aggiungi tapparella",edit_shutter:"Modifica tapparella",
  col_name:"Nome",col_id:"ID",col_mode:"Modalità",col_shutters:"Tapparelle",
  col_cover:"Entità cover",col_area_up:"Zona Su",col_area_down:"Zona Giù",col_window:"Finestra",
  f_name:"Nome",f_mode:"Modalità",f_drive_delay:"Ritardo tra tapparelle (sec.)",
  f_sun_protect:"Protezione solare",f_elev_thresh:"Soglia elevazione (°)",
  f_light_entity:"Luce/interruttore alla chiusura",f_light_brightness:"Luminosità luce (%)",
  f_time_up:"Feriale apertura",f_time_down:"Feriale chiusura",
  f_time_we_up:"Weekend apertura",f_time_we_down:"Weekend chiusura",
  f_sunrise_off:"Offset alba (min.)",f_sunset_off:"Offset tramonto (min.)",
  sun_next_rise:"Prossima alba",sun_next_set:"Prossimo tramonto",
  sun_trigger_up:"Apertura alle",sun_trigger_down:"Chiusura alle",
  f_sun_cond_add:"Digita uno stato e premi Invio",f_sun_cond_add_hint:"Un sensore testuale riporta solo lo stato attuale – aggiungi qui gli altri a mano. Maiuscole e minuscole non contano.",
  f_bound_none:"nessun limite – tocca per impostare",f_bounds_title:"Non prima / non oltre",f_bounds_hint:"Riporta l’orario calcolato dal sole dentro una finestra oraria. Ad esempio: segui il sole, ma mai prima delle 07:30 né dopo le 09:00. Vuoto = nessun limite.",f_bounds_we_hint:"Fine settimana – vuoto significa che vale il valore feriale.",f_earliest_up:"Su non prima di",f_latest_up:"Su non oltre",f_earliest_down:"Giù non prima di",f_latest_down:"Giù non oltre",f_we_earliest_up:"FS su non prima di",f_we_latest_up:"FS su non oltre",f_we_earliest_down:"FS giù non prima di",f_we_latest_down:"FS giù non oltre",f_shutter_cond_hint:"Condizioni solo per questa finestra, ad es. un sensore di luminosità sulla finestra o la temperatura della stanza. Lascia vuoto per usare la condizione della zona.",sec_verify:"Verifica delle corse",sec_verify_sub:"per tapparelle che perdono comandi",f_verify_hint:"Dopo ogni corsa automatica verifica se la posizione è stata davvero raggiunta e altrimenti ripete il comando. Utile per tapparelle radio che perdono qualche comando.",f_verify_enabled:"Verifica le corse",f_verify_after:"Verifica dopo",f_verify_tolerance:"Scostamento ammesso",f_verify_retries:"Tentativi",f_verify_event_hint:"In caso di esito negativo definitivo il valore memorizzato viene corretto e viene emesso l’evento shutter_pilot_cover_failed.",sec_weather:"Meteo",sec_weather_sub:"base delle condizioni di ombreggiatura",f_weather_entity:"Entità meteo",f_weather_hint:"Facoltativo. Se impostata, Shutter Pilot recupera da sé le previsioni del giorno e fornisce sensori selezionabili nelle condizioni qui sotto.",f_weather_sensors_hint:"Disponibile come: temperatura massima, minima e condizione previste.",w_temp_max:"Massima di oggi",w_condition:"Tempo di oggi",w_updated:"Ultimo aggiornamento",f_sun_cond_n:"Condizione {n} (facoltativa)",f_sun_cond_states:"Stati ammessi",f_sun_cond_states_hint:"L’ombreggiatura funziona solo finché il sensore riporta uno degli stati selezionati.",f_season:"Stagione di ombreggiatura",f_season_hint:"Ombreggia solo in questi mesi. L’intervallo può attraversare il capodanno, ad es. da ottobre a marzo.",sec_altclose:"Chiusura parziale",sec_altclose_sub:"ad es. solo a metà nelle sere calde",f_close_cond:"Condizione (facoltativa)",f_close_cond_hint:"Se la sera questa condizione è soddisfatta, le tapparelle con posizione parziale si chiudono solo fin lì.",f_pos_closed_alt:"Usa una posizione di chiusura parziale",f_pos_closed_alt_val:"Parzialmente chiusa",f_pos_closed_alt_hint:"Vale solo se la zona ha una condizione di chiusura ed è soddisfatta.",sec_shutter_sun:"Protezione solare",sec_shutter_sun_sub:"serve solo con un altro orientamento",f_geo_override:"Orientamento proprio di questa tapparella",f_geo_override_hint:"Normalmente valgono i valori della zona. Attiva solo se questa finestra è esposta diversamente dalle altre della zona.",f_elev_min:"Protezione solare da elevazione (°)",
  f_elev_enabled:"Verificare l'altezza del sole",
  f_elev_enabled_hint:"Disattivato: l'altezza del sole non conta, decidono solo le condizioni. Utile con un sensore di luminosità alla finestra: misura già il sole.",
  f_temp_sensor:"Temperatura del locale (solo visualizzazione, opzionale)",
  f_temp_sensor_hint:"Mostrata sulla scheda della dashboard, non decide nulla. Come condizione, un sensore di temperatura va sotto «Protezione solare» o «Chiusura parziale».",
  dash_room_temp:"Temperatura",f_elev_max:"Protezione solare fino a elevazione (°)",master_switch:"Sistema attivo",sun_prot_active:"Protezione solare attiva",sun_prot_inactive:"Protezione solare non attiva",sun_prot_range:"Intervallo di elevazione",
  sun_prot_cond_pending:"Altezza del sole corretta – condizioni non ancora soddisfatte",f_sun_off_hint:"Più sposta più tardi, meno più presto: −15 agisce un quarto d'ora prima dell'alba o del tramonto, +15 un quarto d'ora dopo.",btn_duplicate:"Duplica",copy_suffix:"(copia)",sun_prot_waiting:"In attesa dell’elevazione solare adatta",
  f_blind_drive:"Il motore non riporta la posizione (alla cieca)",f_blind_drive_hint:"Per radio unidirezionale come Somfy RTS. Shutter Pilot usa allora l’ultima posizione inviata.",
  f_copy_from:"Copia impostazioni da",f_copy_pick:"– scegli tapparella –",f_copy_btn:"Applica",f_copy_hint:"Copia posizioni, lamelle, ombreggiatura, condizioni, aree e impostazioni finestra. Entità, nome e sensori restano invariati.",
  f_sunbound_empty:"Vuoto = nessun limite. Uno 0 è un limite: si muove solo dall’alba o dal tramonto, mai prima. Un valore negativo consente prima.",f_sunbound_zero:"Uno 0 blocca il movimento fino all’alba o al tramonto; un campo vuoto significa «nessun limite». Per muovere prima, svuota il campo o inserisci un valore negativo.",
  f_sunbound_title:"Limiti solari aggiuntivi",f_sunbound_hint:"Evita movimenti in pieno giorno, ad es. durante un temporale. Vuoto = nessun limite.",f_b_down_sunset:"Giù non prima di X min. dal tramonto",f_b_up_sunrise:"Su non prima di X min. dall’alba",
  f_blatest_title:"Orario fisso, senza il lux",f_blatest_hint:"Nella stagione buia la soglia lux a volte non viene mai raggiunta: le finestre sopra permettono soltanto, non attivano nulla. Questo orario agisce indipendentemente dalla luminosità, una volta al giorno. Weekend vuoto = valore feriale.",f_blatest_up_enabled:"Salire al più tardi alle",f_blatest_down_enabled:"Scendere al più tardi alle",
  f_shade_hold:"Mantieni ombreggiatura (min.)",f_shade_hold_hint:"Una nuvola interrompe subito la condizione. L’ombreggiatura resta comunque per questo tempo. 0 = apri subito.",
  sec_drive:"Comandi di marcia",sec_drive_sub:"Distanza tra due comandi",f_min_gap:"Distanza minima tra i comandi",f_min_gap_hint:"I ricevitori radio perdono i comandi che arrivano insieme. Il ritardo per area non basta. Qui ogni comando viene distanziato. 0 = disattivato.",f_min_gap_off:"disattivato",
  f_frost_cond_sensor:"Suggerimento: con un\u2019entità meteo configurata, Shutter Pilot fornisce il sensore «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Ventilazione automatica",sec_vent_sub:"Vai in posizione di ventilazione se le condizioni sono soddisfatte",f_vent_enabled:"Ventila automaticamente",f_vent_hint:"Finché tutte le condizioni sono soddisfatte, le tapparelle vanno in posizione di ventilazione e poi tornano. Una finestra aperta e la protezione solare hanno la precedenza.",f_vent_cond:"Condizione",
  sec_frost:"Antigelo in chiusura",sec_frost_sub:"la sera chiudere solo fino alla posizione antigelo",f_frost_cond:"Condizione (opzionale)",f_frost_cond_hint:"Se la condizione è soddisfatta, le tapparelle con una posizione antigelo (sulla tapparella, in «Posizioni») la sera si chiudono solo fin lì, così le lamelle non gelano contro il telaio. Il resto segue il programma. Prevale sulla chiusura parziale. Se con il gelo non deve muoversi nulla, è il blocco gelo (impostazioni e sulla tapparella), una funzione a sé.",f_pos_closed_frost:"Imposta una posizione antigelo",f_pos_closed_frost_hint:"Lascia una fessura per evitare il congelamento.",f_pos_closed_frost_val:"Posizione antigelo (sera)",f_sun_cond_on_below:"Attiva sotto",f_sun_cond_off_above:"Disattiva sopra",f_sun_cond_num_inv_hint:"La protezione si attiva sotto il primo valore e resta attiva finché non si supera il secondo.",
  sun_bound_earliest:"non prima delle",sun_bound_latest:"non oltre le",sun_jitter:"Presenza",
  sun_elevation:"Elevazione attuale",sun_offset:"Offset",
  dash_shutter_role_up:"Solo apertura da questa zona",
  dash_shutter_role_down:"Solo chiusura da questa zona",
  dash_shutter_role_both:"Apertura e chiusura da questa zona",
  dash_current_lux:"Attuale",
  f_brightness_sensor:"Sensore luminosità",f_lux_up:"Soglia lux apertura",f_lux_down:"Soglia lux chiusura",
  f_lux_hint:"Il cursore copre l’intervallo fine; il campo accanto accetta qualsiasi valore. I sensori esterni misurano decine di migliaia di lux d’estate.",
  f_lux_hold:"Durata minima alla soglia",f_lux_hold_hint:"0 = la prima lettura muove. Altrimenti il valore lux deve restare sotto la soglia di chiusura (o sopra quella di apertura) per tanti minuti di fila. Filtra una lettura anomala del sensore (stazione meteo che si riavvia, interruzione radio con 0 lx) che altrimenti chiuderebbe tutta la casa in pieno giorno. Bastano 2–3 minuti.",
  f_lux_wrong_way:"La soglia di apertura va sopra quella di chiusura: si apre al di sopra, si chiude al di sotto. Se sta più in basso, fra i due valori valgono entrambe le regole insieme e, se si sovrappongono anche le fasce orarie, la tapparella oscilla.",
  f_w_up_from:"Feriale su da",f_w_up_to:"Feriale su a",f_w_down_from:"Feriale giù da",f_w_down_to:"Feriale giù a",
  f_we_up_from:"Weekend su da",f_we_up_to:"Weekend su a",f_we_down_from:"Weekend giù da",f_we_down_to:"Weekend giù a",
  f_cover:"Tapparella / Cover",f_cover_dup:"Questa entità cover è già configurata come «{name}». La stessa tapparella due volte, in aree diverse, sale e scende ogni minuto.",f_window_sensor:"Sensore finestra (opzionale)",
  f_win_open:"Stato finestra 'aperta'",f_win_tilt:"Stato finestra 'ribaltata'",f_win_tilt_none:"Disattivato",
  f_win_state_now:"Il contatto segnala ora:",f_win_state_mismatch:"Un binary_sensor non può mai avere questo stato: il contatto risulterebbe sempre chiuso. Scegli «on» oppure «off».",
  f_pos_win_open:"Posizione finestra aperta",f_pos_win_tilt:"Posizione finestra ribaltata",f_pos_win_2state:"Posizione a finestra aperta",
  f_pos_win_tilt_2state_hint:"Il contatto segnala solo aperto e chiuso: non distingue «ribaltato». Questo singolo valore vale quindi per entrambi. Imposta sopra uno stato ribaltato per avere due posizioni separate.",
  f_lock:"Protezione anti-blocco",f_min_pos:"Posizione min. porta aperta",
  f_area_up:"Zona (Su)",f_area_down:"Zona (Giù)",
  f_pos_open:"Posizione Aperta",f_pos_closed:"Posizione Chiusa",f_pos_sun:"Posizione protezione solare",
  f_refrun:"Corsa di riferimento (frangisole)",f_refrun_hint:"A intervalli fissi la tapparella va una volta di notte alle posizioni aperta e chiusa configurate e torna indietro, così posizione e angolo non derivano nei mesi. Saltata (e ripetuta dopo) se lo impediscono automazione spenta, blocco, tempesta, privacy o finestra aperta. Per una prova usa il servizio «Corsa di riferimento».",f_refrun_days:"Intervallo (giorni)",f_refrun_time:"Ora",f_refrun_weekday:"Giorno della settimana",f_refrun_any:"qualsiasi",f_refrun_monthday:"Giorno del mese (0 = off)",f_refrun_day_hint:"Con il giorno della settimana parte il primo giorno corrispondente dopo l'intervallo. Con il giorno del mese una volta al mese in quel giorno (31 = ultimo giorno del mese); l'intervallo non vale più.",f_refrun_full:"Andare ai veri fine corsa",f_refrun_full_hint:"Invece delle posizioni aperta e chiusa proprie, andare del tutto su (100 %) e del tutto giù (0 %), al contrario con scala invertita.",f_open2:"Seconda fase di apertura (salire del tutto più tardi)",f_open2_hint:"L'apertura del mattino resta come impostata (ad es. aprire solo le lamelle, altezza invariata). Dall'ora indicata e se la condizione vale, la tapparella va una volta al giorno alla seconda posizione. Solo dopo una salita mattutina avvenuta, non dopo un movimento manuale, né con finestra aperta, privacy o ombreggiatura.",f_open2_time:"Ora",f_open2_entity:"Condizione (vuoto = nessuna)",f_open2_pos:"Posizione (seconda fase)",f_open2_tilt:"Lamelle (seconda fase)",f_close2:"Seconda fase di chiusura (poi una posizione notturna)",f_close2_hint:"La chiusura serale resta come impostata (ad es. altezza 0, lamelle 80). Quando fuori è completamente buio – o dall'ora indicata, o se vale la condizione; tutto ciò che è impostato deve valere –, la tapparella va una volta per notte alla seconda posizione. Solo dopo una chiusura serale arrivata davvero alla posizione chiusa normale (non in una sera mite o col gelo), e non dopo un movimento manuale, con finestra aperta, privacy o blocco.",f_close2_lux_entity:"Sensore di luminosità (vuoto = nessuno)",f_close2_lux:"Buio con al massimo (lx)",f_close2_minutes:"Buio per",f_close2_time:"Non prima delle (vuoto = sempre)",f_close2_no_trigger:"Senza sensore di luminosità, ora o condizione la seconda fase di chiusura non parte mai.",f_close2_pos:"Posizione (seconda fase di chiusura)",f_close2_tilt:"Lamelle (seconda fase di chiusura)",f_pos_open_frost:"Imposta una posizione antigelo all'apertura",f_pos_open_frost_hint:"Con il gelo la tapparella al mattino sale solo fino a questa posizione invece di entrare del tutto nel cassonetto, dove con la neve può congelarsi. Vale la stessa condizione di gelo della chiusura – quella della zona che fa salire la tapparella.",f_pos_open_frost_val:"Posizione antigelo (mattino)",f_insect:"Protezione insetti (una volta al giorno brevemente tutta su)",f_insect_hint:"Contro i nidi di vespe nel cassonetto: una volta al giorno nella fascia oraria la tapparella sale al fine corsa superiore e torna subito indietro, lamelle comprese – anche dall'ombreggiatura. Saltata se quel giorno è già stata tutta su, e attende con finestra aperta, privacy, blocco, tempesta, gelo o automazione spenta.",f_insect_from:"Non prima delle",f_insect_to:"Non dopo le",f_insect_temp_entity:"Sensore di temperatura (vuoto = nessuno)",f_insect_temp_min:"Solo da (°C)",f_insect_entity:"Condizione, ad es. nessuno in casa (vuoto = nessuna)",f_privacy_sun:"Seconda posizione quando il sole è davanti alla finestra",f_privacy_sun_hint:"Usa altezza e direzione del sole dell'ombreggiatura di questa zona. Con il sole davanti alla finestra (riflesso sulla TV) la privacy usa questa seconda posizione e torna alla prima quando si sposta.",f_privacy_sun_pos:"Posizione con sole",f_privacy_sun_tilt:"Lamelle con sole",btn_tilt_less:"Lamelle −10 %",btn_tilt_more:"Lamelle +10 %",
  f_insect_invert:"Inverti: muovi quando la condizione è spenta",
  f_privacy_entity:"Entità privacy",f_privacy_hint:"Finché questa entità è attiva (bagno occupato, luce), la tapparella resta nella posizione privacy. Ha la precedenza su apertura del mattino, ombreggiatura e aerazione; la chiusura serale continua. Poi torna indietro o recupera l'apertura trattenuta.",f_privacy_invert:"Inverti (attivo se spento)",f_privacy_pos:"Posizione privacy",f_privacy_tilt:"Lamelle privacy",
  f_privacy2_entity:"Seconda entità privacy (con precedenza)",f_privacy2_hint:"Facoltativa, ad es. bagno o doccia. Finché è attiva, vale questa posizione al posto della prima. Quando si spegne e la prima è ancora attiva, torna a valere la prima.",f_privacy2_pos:"Posizione del secondo livello",f_privacy2_tilt:"Lamelle del secondo livello",
  f_sp_lvl_title:"Livelli di ombreggiatura",f_sp_lvl_hint:"Fino a tre livelli sopra l'ombreggiatura normale, ciascuno con la propria condizione (es. luminosità 2.000 / 4.000 / 6.000 lx). Vince il livello più alto che vale, anche rispetto alla seconda posizione. Posizione e lamelle si impostano per tapparella; un livello senza valore viene saltato.",f_sp_lvl_cond:"Condizione livello",f_sp_lvl_hold:"Mantenimento dei livelli (min.)",f_shade_pause:"Pausa dopo un movimento manuale",f_shade_pause_hint:"Se regoli a mano altezza o lamelle mentre il sole è davanti alla finestra, l'ombreggiatura lascia stare questa tapparella finché il sole non lascia la finestra (direzione, altezza, periodo, fascia oraria). Una condizione che cade, come una nuvola, non termina la pausa. La chiusura serale avviene comunque.",f_shade_pause_max:"Durata massima della pausa (0 = finché il sole non se ne va)",f_sp_lvl_hold_hint:"Quando la condizione di un livello superiore cade, la tapparella resta lì per questo tempo prima di tornare al livello inferiore (nuvole). 0 = subito.",f_pos_lvl:"Livello di ombreggiatura",f_pos_lvl_hint:"Va al livello appena vale la sua condizione nell'area. Un livello senza valore viene saltato per questa tapparella.",f_pos_lvl_val:"Posizione di questo livello",f_tilt_lvl:"Lamelle di questo livello",
  f_tilt_hand:"Rileva la regolazione manuale delle lamelle",f_tilt_hand_hint:"Se si modifica a mano solo l'angolo delle lamelle (altezza invariata), conta come movimento manuale: i recuperi in sospeso e il ciclo finestra vengono scartati e vale l'impostazione di priorità manuale dell'area. Per 15 s dopo ogni movimento in altezza non viene rilevato nulla, perché alcuni attuatori segnalano brevemente angoli errati. Disattivato: ignorato come prima.",
  f_lock_replay:"Recupera il ritorno dopo il blocco",f_lock_replay_hint:"Se l'entità di blocco trattiene il ritorno alla chiusura della finestra (ad esempio un attuatore che si blocca da solo a porta aperta), la tapparella torna all'altezza salvata appena il blocco termina e la finestra è chiusa. Disattivato: resta dov'è.",
  f_window_react:"All'apertura della finestra andare in posizione di aerazione",f_window_react_hint:"Attivo: quando la finestra viene aperta o ribaltata, la tapparella va alla posizione sopra e torna dopo la chiusura. Disattivo: il contatto non muove nulla, trattiene solo i movimenti automatici finché la finestra è aperta (con recupero). Utile per porte e frangisole.",f_drive_after_up:"Recupera anche l'apertura",f_drive_after_up_hint:"Se l'apertura (orario o luminosità) è dovuta ma la finestra è aperta o a vasistas, viene eseguita alla chiusura, con l'angolo delle lamelle. Utile quando aperto e chiuso hanno la stessa posizione (frangisole). Indipendente dall'opzione di recupero sopra.",
  f_drive_after:"Recupera se finestra aperta o a vasistas",f_drive_after_hint:"Se la finestra è aperta o ribaltata quando la tapparella dovrebbe chiudersi, il movimento attende e parte appena la finestra è chiusa. Fino ad allora la tapparella resta ferma – a meno che non sia spuntata la casella successiva («andare già in posizione di aerazione»).",
  f_win_debounce:"Ritardo alla chiusura (sec.)",f_win_debounce_hint:"Per quanto tempo deve permanere «chiuso» prima che la tapparella torni indietro. 0 = subito.",
  f_win_open_delay:"Ritardo all'apertura (sec.)",f_win_open_delay_hint:"Alcuni sensori segnalano «ribaltata» e «aperta» uno dopo l'altro. Per quanto tempo lo stato deve permanere prima che la tapparella si muova; poi il contatto viene riletto e la tapparella si muove una sola volta. 0 = subito.",
  f_win_keep_open:"Lascia aperta prima dell'apertura (min)",f_win_keep_open_hint:"Se l'apertura programmata è prevista entro questo tempo, la tapparella resta alzata alla chiusura della finestra. Non vale in modalità luminosità o se l'apertura è bloccata. 0 = spento.",
  f_win_close_delay:"Ritarda il ritorno dopo la chiusura (min)",f_win_close_delay_hint:"Per quanto tempo la tapparella attende dopo la chiusura di finestra o porta prima di tornare, oltre al ritardo qui sopra. Pensato per la portafinestra in inverno: uscire, chiudere la porta, senza restare fuori. Riaprire la porta fa ripartire l'attesa. 0 = spento.",
  mode_label:"Vista",mode_simple:"Semplice",mode_expert:"Esperto",mode_simple_hint:"Mostra solo orari, posizioni e contatto finestra. Ciò che usi già resta visibile.",mode_expert_hint:"Mostra tutte le funzioni.",mode_badge:"Esperto",mode_hidden:"Vista semplice: altre {n} impostazioni sono disponibili nella vista esperto.",mode_show_all:"Mostra tutto",wiz_title:"Benvenuto in Shutter Pilot",wiz_intro:"Tre passaggi fino alla prima automazione. Tutto si può modificare in seguito.",wiz_area_title:"Quale zona?",wiz_area_hint:"Una zona raggruppa le tapparelle che si muovono insieme: un piano, ad esempio, o tutta la casa.",wiz_area_new:"Nuova zona",wiz_area_default:"Zona giorno",wiz_mode_title:"In base a cosa devono muoversi?",wiz_covers_title:"Quali tapparelle ne fanno parte?",wiz_covers_none:"Nessuna tapparella trovata in Home Assistant.",wiz_need_name:"Inserisci un nome.",wiz_need_cover:"Seleziona almeno una tapparella.",wiz_need_sensor:"Seleziona un sensore di luminosità.",wiz_back:"Indietro",wiz_next:"Avanti",wiz_finish:"Configura",wiz_skip:"Salta",wiz_start:"Configurazione guidata",wiz_done_hint:"Aggiungi altre zone e tapparelle nelle schede in alto. La vista esperto mostra più funzioni.",
  sec_cold:"Blocco gelo per tapparelle",sec_cold_sub:"ferma i movimenti automatici finché gela",f_cold_intro:"Un sensore di temperatura esterna per tutte le tapparelle con blocco gelo attivo. Sotto il primo valore blocca, sopra il secondo libera. Un sensore guasto non avvia alcun blocco e non ne termina uno in corso.",guard_reason_cold:"Blocco gelo",f_guard_cold:"Temperatura esterna (blocco gelo)",f_guard_lockout_hint_cold:"Dopo il gelo il blocco resta per questo tempo. 0 = libera subito, di solito bastano le soglie.",f_cold_catch_up:"Recupera dopo il gelo",f_cold_catch_up_hint:"Quando il blocco finisce la tapparella va dove il programma la vuole ora (per esempio aperta al mattino). Non si recupera nulla se l'hai mossa a mano nel frattempo, se una finestra è aperta o se l'automazione è spenta.",sec_frostlock:"Blocchi",sec_frostlock_sub:"fermano i movimenti automatici",f_frost_lock:"Blocco gelo per questa tapparella",f_frost_lock_hint:"Disattivato: come prima. Attivato: finché gela (Impostazioni → Blocco gelo per tapparelle), Shutter Pilot non avvia alcun movimento da sé per questa tapparella: né programma, ombreggiatura, aerazione, contatto finestra, privacy, seconda apertura né corsa di riferimento. Unica eccezione: la posizione col gelo, raggiunta all'inizio del gelo (solo con automazione attiva e finestra chiusa). A mano e con i servizi tutto resta possibile.",f_frost_lock_pos_on:"Vai a una posizione col gelo",f_frost_lock_position:"Posizione col gelo",f_frost_lock_tilt_on:"Imposta le lamelle col gelo",f_frost_lock_tilt:"Lamelle col gelo",f_guard_no_threshold_cold:"Nessuna soglia impostata. Senza «Blocca sotto» il blocco gelo non blocca mai.",f_guard_wrong_way_cold:"I due valori non sono coerenti: «Rilascia sopra» deve essere uguale o maggiore di «Blocca sotto», altrimenti viene ignorato.",f_guard_bin_hint_cold:"«on» significa gelo: il blocco vale finché il sensore indica «on».",f_guard_states_hint_cold:"Se il sensore indica uno di questi stati vale come gelo e il blocco è attivo.",f_guard_lockout_cold:"Tempo di blocco dopo la fine del gelo",f_cold_high_warn:"«Blocca sotto {x}» è insolitamente alto: le tapparelle starebbero spesso ferme.",f_frost_lock_no_sensor:"Nelle impostazioni non c'è ancora un sensore di temperatura per il blocco gelo: resta senza effetto.",
  pick_entity:"Seleziona…",confirm_del_area:"Eliminare zona \"{id}\"?",confirm_del_shutter:"Eliminare tapparella?",
  /* Markisen */
  tab_awnings:"Tende da sole",
  f_shade_from:"Ombreggiare non prima di",
  f_shade_to:"Ombreggiare solo fino a",
  f_shade_hours_hint:"Ogni limite è opzionale da solo. Altezza, orientamento e condizioni descrivono il sole; questo descrive la casa: «in vacanza non ombreggiare prima delle nove». Una finestra che attraversa la mezzanotte non esiste.",
  f_shade_hours_shutter_hint:"Vuoto: vale il valore della zona. Pensato per l'unica stanza che ha bisogno di un'altra regola.",
  f_guard_global_only:"Le protezioni pioggia e gelo valgono per tutta la casa e stanno nelle impostazioni.",
  f_copy_pick_awning:"– scegli una tenda –",
  f_copy_hint_awning:"Copia posizioni, estensione, ombreggiatura, condizioni, la zona di ombreggiatura e la protezione vento e pioggia. Entità e nome restano invariati.",
  add_awning:"Aggiungi tenda",
  edit_awning:"Modifica tenda",
  empty_awnings_list:"Nessuna tenda configurata.",
  col_area_shade:"Zona di ombreggiatura",
  col_guard:"Protezione",
  guard_free:"libera",
  guard_barred:"bloccata",
  guard_release_in:"libera tra {min} min",
  guard_reason_wind:"Vento",
  guard_reason_rain:"Pioggia",
  guard_reason_ice:"Gelo",
  guard_lockout_running:"attesa in corso",
  guard_sensor_dead:"il sensore non risponde",
  sec_awning:"Tenda da sole",
  sec_awning_sub:"Entità, nome e zona di ombreggiatura",
  sec_awning_pos:"Estensione",
  sec_awning_pos_sub:"Posizione di riposo, ombreggiatura e inseguimento solare",
  sec_awning_guard:"Protezione vento e pioggia",
  sec_awning_guard_sub:"Sensori propri al posto di quelli globali",
  sec_awning_dusk:"Rientra al crepuscolo",
  sec_awning_dusk_sub:"Senza riuscita automatica",
  f_awning_dusk_cond:"Sensore crepuscolare",
  f_awning_dusk_hint:"Rientra una volta soddisfatta la condizione e non esce mai più automaticamente – uscire resta compito dell'ombreggiatura (se attiva) o un'azione manuale. Senza sensore non succede nulla.",
  sec_awning_sun:"Ombreggiatura",
  sec_awning_sun_sub:"Posizione del sole e condizioni",
  sec_guard:"Protezione vento e pioggia per le tende",
  sec_guard_sub:"Vale per ogni tenda senza sensore proprio",
  sec_guard_none:"Ancora nessuna tenda né finestra da tetto – agisce quando ne aggiungi una",
  f_cover_awning:"Entità della tenda",
  f_cover_is_shutter:"«{name}» è già configurato come tapparella. Convertendolo diventa una tenda: le impostazioni di finestra, lamelle e chiusura vengono rimosse.",
  f_convert_to_awning:"Converti in tenda",
  f_awning_auto:"Automazione di questa tenda",
  f_awning_auto_hint:"Spenta: nessuna ombreggiatura. La protezione vento e pioggia resta attiva.",
  f_area_shade:"Zona di ombreggiatura",
  f_area_shade_hint:"Questa zona fornisce altezza del sole, orientamento, condizioni e tempo di mantenimento. Una tenda non segue nessun orario.",
  f_pos_retracted:"Posizione di riposo (chiusa)",
  f_pos_retracted_hint:"Dove va la tenda quando non serve ombra: di solito 0 %.",
  f_pos_extended:"Ombreggiatura (estesa)",
  f_pos_extended_hint:"Quanto si estende per ombreggiare. I motori senza posizione vanno solo tutto dentro o tutto fuori.",
  f_track:"Estendere di più quando il sole scende",
  f_track_hint:"Con il sole alto basta poco sbraccio; scendendo, la stessa superficie ne chiede di più. Due punti di appoggio e una retta fra loro.",
  f_track_high_elev:"Sole alto a",
  f_track_high_pos:"… estendere allora a",
  f_track_low_elev:"Sole basso a",
  f_track_low_pos:"… estendere allora a",
  f_track_step:"Variazione minima",
  f_track_step_hint:"Le variazioni minori non vengono eseguite, altrimenti il motore si muove di pochi punti ogni minuto.",
  f_guard_intro:"Sopra la soglia: rientrare subito e non estendersi più. Senza sensore non c'è protezione; con un sensore muto la tenda resta dentro.",
  f_guard_ignores_switches:"⚠️ La protezione vale anche con l'interruttore principale e l'automazione spenti. Si disattiva solo togliendo il sensore.",
  f_guard_wind:"Sensore vento",
  f_guard_rain:"Sensore pioggia",
  f_guard_ice:"Sensore temperatura (gelo)",
  f_guard_inherits:"Lascia vuoto: vale il sensore delle impostazioni.",
  f_guard_on_above:"Rientrare sopra",
  f_guard_off_below:"Liberare sotto",
  f_guard_on_below:"Bloccare sotto",
  f_guard_off_above:"Liberare sopra",
  f_guard_hyst_hint:"I due valori sono un punto di attivazione e uno di rilascio dietro, non un intervallo. Senza distacco la protezione commuta di continuo alla soglia.",
  f_guard_bin_hint:"«on» vale come pericolo: la tenda rientra.",
  dash_all_title:"Tutte le zone",
  dash_sunrise:"Alba",
  dash_sunset:"Tramonto",
  dash_temp_max:"Massima di oggi",
  dash_condition:"Meteo di oggi",
  dash_auto_all_on:"Automazione tutto acceso",
  dash_auto_all_off:"Automazione tutto spento",
  dash_prot_all_on:"Ombreggiatura tutto acceso",
  dash_prot_all_off:"Ombreggiatura tutto spento",
  f_my_position:"Posizione «My» (pulsante o script)",
  f_my_position_hint:"Solo per motori che non riportano la posizione. Somfy RTS e simili conoscono una posizione intermedia memorizzata; senza di essa ogni posizione intermedia diventa un finecorsa.",
  f_my_position_pct:"A quale posizione corrisponde «My»",
  f_my_position_pct_hint:"Se una corsa se ne discosta al massimo del 15 %, viene premuto questo pulsante invece di inviare una posizione.",
  f_guard_states_hint:"Gli stati scelti valgono come pericolo: la tenda rientra e ci resta.",
  f_vent_while_open:"Andare in posizione di aerazione con la finestra aperta o a vasistas",
  f_vent_while_open_hint:"Senza questa opzione la tapparella resta dov'è finché la finestra è aperta o a vasistas. Con essa va alla posizione «aperta» o «a vasistas», per quanto consente la protezione antichiusura; la corsa completa resta in attesa.",
  f_guard_lockout:"Attesa dopo l'ultimo superamento",
  f_guard_lockout_hint_wind:"Una raffica passa in venti secondi, la tenda non deve però riuscire subito. Ogni nuovo superamento riavvia il tempo.",
  f_guard_lockout_hint_rain:"Dopo l'ultima goccia il telo è ancora bagnato. Questo tempo tiene dentro la tenda finché non asciuga. Ogni nuova pioggia lo riavvia.",
  f_guard_lockout_hint_ice:"Il gelo non arriva a raffiche: di norma basta la soglia, perciò il valore predefinito è 0. Impostare un tempo solo se la tenda deve attendere dopo il disgelo.",
  f_shade_release_opens:"Riaprire alla fine della giornata di ombreggiatura",
  f_shade_release_opens_hint:"Quando il sole scende sotto l'intervallo impostato, la tapparella resta altrimenti all'altezza di ombreggiatura finché il piano serale non la chiude. In modalità sole sono minuti, in modalità luminosità e orario possono essere ore. Spuntato, risale subito.",
  f_shade_only_when_open:"Ombreggiare solo ciò che è già aperto",
  f_shade_only_when_open_hint:"Ombreggiare e aprire sono lo stesso comando con un numero diverso: una tapparella ancora chiusa viene quindi alzata all'altezza di ombreggiatura. Spuntato, resta giù finché non si apre normalmente.",
  f_sp_alt_title:"Seconda posizione di ombreggiatura",
  f_sp_alt_hint:"Finché questa condizione vale, le tapparelle con una seconda posizione di ombreggiatura vanno lì invece che su quella normale. Pensato per «scendere di più quando fa caldo»: bastano un interruttore, una pianificazione o una temperatura. La posizione si imposta sulla tapparella.",
  f_sp_alt_cond:"Condizione (opzionale)",
  f_pos_sun_alt:"Imposta una seconda posizione di ombreggiatura",
  f_pos_sun_alt_hint:"Usata finché vale la condizione «seconda posizione di ombreggiatura» dell'area. Senza quella condizione resta senza effetto.",
  f_pos_sun_alt_val:"Posizione della seconda ombreggiatura",
  f_pos_sun_entity:"Posizione di ombreggiatura da un'entità (opzionale)",
  f_pos_sun_entity_hint:"Un numero da 0 a 100 da un helper o un template. Prevale su entrambe le posizioni fisse e agisce subito, anche durante l'ombreggiatura. Un valore illeggibile o fuori 0–100 lascia valida la posizione configurata.",
  f_shading_enabled:"Partecipa all'ombreggiatura",
  f_shading_enabled_hint:"Togliere la spunta esclude solo questa tapparella dall'ombreggiatura: pianificazione, ventilazione e contatto finestra restano attivi. L'interruttore di automazione della tapparella ferma invece tutto, apertura mattutina compresa.",
  sec_noup:"Impedire l'apertura",
  sec_noup_sub:"weekend, vacanze, ferie",
  f_noup_intro:"Riguarda solo l'apertura automatica. Chiusura e ombreggiatura continuano, altrimenti la casa resterebbe aperta tutta la sera.",
  f_sun_by_elev:"Muovi in base all’altezza del sole invece dello scostamento",f_sun_by_elev_hint:"Il movimento avviene quando il sole raggiunge l’altezza impostata. 0° è circa alba/tramonto, -6° la fine del crepuscolo civile. Limiti orari e scostamento casuale restano validi. Se l’altezza non viene mai raggiunta, vale alba/tramonto con scostamento.",f_sun_up_elev:"Apri all’altezza del sole",f_sun_down_elev:"Chiudi all’altezza del sole",f_no_up_catch_up:"Recupera l’apertura bloccata",f_no_up_catch_up_hint:"Se la condizione ha impedito l’apertura e termina mentre è ancora giorno, si apre una volta. Dopo un riavvio o un salvataggio non si recupera nulla.",f_shade_needs_sensors:"Niente ombreggiatura senza valore del sensore",f_shade_needs_sensors_hint:"Se un sensore di condizione non fornisce nulla, l’ombreggiatura non inizia. Quella in corso resta. Senza spunta il sensore viene ignorato.",f_we_no_up:"Non aprire mai nel weekend",
  f_we_no_up_hint:"Dormire più a lungo invece di alzarsi più tardi. Se sopra è impostato un sensore giorni speciali, decide quello: copre festivi, vacanze scolastiche e turni, e chi lavora il sabato può dichiararlo feriale.",
  f_no_up_cond:"Condizione «non aprire»",
  f_no_up_hint:"Finché è vera, la tapparella resta giù al mattino. Adatta a un helper vacanze o ferie (on/off), a un helper orario o a una lista di scelta. Non impostata, o sensore illeggibile: si apre.",
  f_window_sensor_2:"Secondo contatto finestra (facoltativo)",
  f_window_sensor_2_hint:"Per finestre a due ante con un contatto per anta. Vengono letti insieme: la finestra è aperta appena uno dei due lo segnala. Valgono gli stessi stati di sopra.",
  sun_prot_switched_off:"Ombreggiatura disattivata",
  f_guard_grace:"Tolleranza per sensore muto",
  f_guard_grace_hint:"L'estensione è bloccata dal primo secondo. Solo dopo questo tempo una tenda estesa viene anche rientrata: un sensore assente all'avvio non deve far rientrare tutto.",
  f_awning_cond_hint:"Le condizioni della tenda sostituiscono quelle della zona; vuoto significa che vale il valore della zona.",
  btn_extend:"Estendi",
  btn_retract:"Rientra",
  btn_extend_barred:"Bloccata: protezione vento o pioggia attiva",
},
nl:{
  wiz_again:"Zone met de assistent aanmaken",wiz_intro_again:"In drie stappen: zone, tijden, rolluiken. Rolluiken die al zijn ingesteld, worden niet aangeboden.",wiz_covers_all_done:"Alle rolluiken uit Home Assistant zijn al ingesteld.",
  f_no_down_latest:"Uiterlijk sluiten om",f_no_down_latest_hint:"Dan sluit de zone toch, ook als de voorwaarde nog geldt – voor het geval een aanwezigheidssensor blijft hangen of iemand op de bank in slaap valt. Na middernacht mogelijk (bijv. 00:30). Leeg: geen grens.",
  sec_nodown:"Nog niet sluiten",sec_nodown_sub:"Aanwezigheid, tv – de avondrit wacht",f_no_down_cond:"Niet sluiten zolang",f_no_down_hint:"Zolang dit geldt, wacht de avondrit van deze zone, bijv. een aanwezigheidssensor in de woonkamer. Daarna wordt hij ingehaald, zolang de nacht loopt. Geldt voor tijd, zon en helderheid; handbediening en diensten blijven vrij. Niet ingesteld of sensor onleesbaar betekent: sluiten.",f_no_down_delay:"Nalooptijd",f_no_down_delay_hint:"Zo lang moet de voorwaarde voorbij zijn voordat er gesloten wordt – bijv. vijf minuten lege kamer. Komt iemand terug, dan begint de tijd opnieuw.",
  f_window_none:"Zonder raamcontact zijn er hier geen raaminstellingen. Kies hierboven een contact om ventilatiestand, buitensluitbeveiliging en inhalen in te stellen.",f_privacy_tv:"Een tv (media_player) werkt ook: afspelen, pauze en inactief tellen als aan.",f_privacy_keep_hint:"Tegen verblinding op de tv: zonder zon blijft het rolluik staan. Pas als de zon voor het raam staat, gaat het naar de zonnestand en daarna terug.",f_notify_add:"+ Ontvanger toevoegen",f_copy_pick_area:"– kies een zone –",f_copy_hint_area:"Kopieert modus, tijden, zonwering, voorwaarden en alle overige instellingen. Naam, ID en het volglicht blijven ongewijzigd; welke rolluiken bij de zone horen verandert niet.",
  f_emg_autoreset:"Automatisch bevestigen",f_emg_autoreset_hint:"Zodra alle triggers weer normaal zijn, wordt de noodopening vanzelf bevestigd. Alleen als melders haar hebben geactiveerd – wie haar via dienst, schakelaar of paneel activeerde, bevestigt ook zelf. Een uitgevallen melder telt niet als hersteld.",f_emg_entities_hint:"Voor handmatig bevestigen zijn er de schakelaar „Shutter Pilot Notfallöffnung ausgelöst” en de knop „Shutter Pilot Notfallöffnung quittieren”. Beide kunnen op een dashboard.",
  sec_notify:"Meldingen",sec_notify_sub:"berichten op de telefoon, bijv. via de Companion-app",f_notify_intro:"Shutter Pilot stuurt een bericht als er iets misgaat. Ontvangers zijn meldingsdiensten van Home Assistant; voor de Companion-app heten ze notify.mobile_app_….",f_notify_enabled:"Meldingen sturen",f_notify_enabled_hint:"Werkt direct, zonder opslaan. Ook beschikbaar als schakelaar switch.shutter_pilot_benachrichtigungen voor dashboards en automatiseringen.",f_notify_targets:"Ontvangers",f_notify_none:"Geen meldingsdienst gevonden. Installeer de Companion-app op de telefoon en meld hem aan bij Home Assistant.",f_notify_occasions:"Aanleidingen",f_notify_failed:"Beweging mislukt",f_notify_failed_hint:"Vereist „Bewegingen controleren” en een rolluik dat zijn positie meldt. Een motor zonder positiemelding kan geen fout melden.",f_notify_weather:"Beveiligingsbeweging bij wind, regen of vorst",f_notify_emergency:"Noodopening",f_notify_sensor:"Beveiligingssensor levert geen waarde",f_notify_quiet_from:"Rust vanaf",f_notify_quiet_to:"Rust tot",f_notify_quiet_hint:"In deze tijd wordt niets gestuurd, behalve bij de noodopening. Leeg = geen rusttijd.",f_notify_throttle:"Hoogstens één bericht per rolluik en aanleiding per uur.",btn_notify_test:"Testbericht sturen",notify_test_sent:"Verstuurd naar {n} ontvanger(s).",notify_test_none:"Niets verstuurd – kies eerst een ontvanger.",
  sec_advent:"Adventstijd",sec_advent_sub:"'s Avonds half, later helemaal dicht – voor de raamdecoratie",f_advent_intro:"Van de eerste adventszondag tot Driekoningen gaan de deelnemende rolluiken 's avonds alleen naar hun adventsstand (of bewegen niet) en sluiten pas later helemaal. Vorstbescherming gaat voor; een handmatige beweging 's avonds geldt tot de ochtend.",f_advent_enable:"Adventstijd voor dit gebied",f_advent_from:"Begin (DD.MM.)",f_advent_first:"leeg = 1e adventszondag",f_advent_to:"Einde (DD.MM.)",f_advent_evening:"'s Avonds",f_advent_ev_pos:"rolluiken naar hun adventsstand",f_advent_ev_stay:"niet bewegen, open laten",f_advent_time:"Helemaal sluiten om",f_advent_time_we:"In het weekend helemaal sluiten om (leeg = als door de week)",f_advent_entity:"Of meteen helemaal sluiten als deze entiteit aan is",f_advent_invert:"Omkeren: sluiten als ze uitgaat (bijv. lichtsnoer)",f_advent_no_trigger:"Zonder tijd en zonder entiteit blijven de rolluiken de hele nacht in de adventsstand.",f_advent_shutters_hint:"Welke rolluiken meedoen en hoe ver ze 's avonds gaan, stel je bij het rolluik in.",f_advent_shutter:"Doet mee aan de adventstijd",f_advent_shutter_hint:"'s Avonds alleen naar de adventsstand, helemaal dicht op de tijd van het gebied.",f_advent_area_off:"In het sluitgebied is de adventstijd niet ingeschakeld – er gebeurt niets.",f_advent_pos:"Adventsstand",f_advent_tilt:"Lamellen in de adventsstand",f_md_invalid:"Voer in als DD.MM., bijv. 06.01.",dash_advent_late:"helemaal dicht om",dash_advent_trigger:"of via",dash_advent_done:"nu helemaal dicht",
  sec_emergency:"Noodopening",sec_emergency_sub:"een alarm opent alle rolluiken",f_emg_intro:"Meldt een van deze triggers (bijv. een rookmelder) „on”, dan opent Shutter Pilot meteen alle rolluiken – ook met de hand gesloten – en start voor hen geen automatische rit meer tot je bevestigt. Met de hand blijft alles mogelijk. Zonneschermen en dakramen doen niet mee. Dit vervangt geen gecertificeerde brandveiligheidsoplossing.",f_emg_entity:"Trigger {n}",f_emg_resume:"Automatisering hervatten na bevestigen",f_emg_resume_hint:"Uit: na bevestigen wordt niets ingehaald, de volgende geplande rit geldt. Aan: de rolluiken rijden naar waar de automatisering ze nu wil (zoals de dienst „Automatisering hervatten”).",btn_emg_test:"Noodopening nu testen",f_emg_test_hint:"Activeert de noodopening echt: alle rolluiken gaan open. Bevestig daarna in de kop. Geldt voor de opgeslagen instellingen – eerst opslaan.",f_emg_test_confirm:"Alle rolluiken gaan nu echt open. Doorgaan?",emg_banner_title:"Noodopening actief",emg_banner_since:"sinds {t} – automatisering van de rolluiken gestopt",emg_banner_trigger:"Geactiveerd door: {s}",emg_btn_reset:"Bevestigen",emg_reset_blocked:"Een trigger meldt nog: {s}. Toch bevestigen?",f_emg_ignore:"Noodopening negeren",f_emg_ignore_hint:"Uit (standaard): bij een noodopening gaat dit rolluik open en rust zijn automatisering. Aan: het blijft zijn automatisering volgen alsof er geen nood is.",
  f_copy_pick_window:"– dakraam kiezen –",
  f_copy_hint_window:"Kopieert standen, voorwaarden, het gebied en de regen-, wind- en vorstbeveiliging. Entiteit en naam blijven ongewijzigd.",
  tab_windows:"Dakramen",
  add_window:"Dakraam toevoegen",
  edit_window:"Dakraam bewerken",
  empty_windows_list:"Nog geen dakraam ingesteld.",
  f_cover_window:"Raam-entiteit",
  sec_window:"Basis",
  sec_window_sub:"Entiteit, naam, gebied",
  sec_window_pos:"Standen",
  sec_window_pos_sub:"dicht, ventilatiestand, helemaal open",
  f_pos_window_closed:"Dicht",
  f_pos_window_closed_hint:"De veilige stand. Daarheen rijdt de beveiliging bij regen, wind of vorst.",
  f_pos_window_vent:"Ventilatiestand",
  f_pos_window_vent_hint:"Hoe ver het raam opent zolang de voorwaarden van het gebied gelden.",
  f_pos_window_open:"Helemaal open",
  f_pos_window_open_hint:"Alleen voor de handmatige open-knop. De automatisering gebruikt de ventilatiestand.",
  f_window_auto:"Automatisering voor dit dakraam",
  f_window_auto_hint:"Uit betekent alleen handmatig. De beveiliging blijft gelden.",
  sec_window_guard:"Regen-, wind- en vorstbeveiliging",
  sec_window_guard_sub:"sluit het raam wanneer het moet",
  f_window_guard_intro:"De beveiliging sluit het raam meteen en houdt het dicht gedurende de ingestelde blokkeertijd. De sensoren staan bij Instellingen; alleen wind is per raam in te stellen.",
  f_window_safety_hint:"⚠️ Vertrouw hier niet alleen op: tussen de eerste druppel en het gesloten raam zitten het weerstation, Home Assistant en de looptijd van de motor. Een regensensor op het raam zelf sluit zonder die keten.",
  sec_window_sun:"Wanneer het opent",
  sec_window_sun_sub:"Voorwaarden, tijdvenster",
  f_window_cond_hint:"Zonder voorwaarde gaat het raam nooit vanzelf open. Meestal is dat de binnentemperatuur; hoogte en richting van de zon kunnen uit.",
  f_convert_to_window:"Overnemen als dakraam",
  f_sun_cond_wrong_way:"Deze twee waarden staan omgekeerd. Dit is een inschakelpunt met een opheffingspunt ERONDER, geen bereik van–tot. Zoals het er nu staat wordt de tweede waarde weggegooid en is de voorwaarde vrijwel altijd vervuld. Voor een bereik van windrichtingen is er «Alleen bij passende raamrichting».",
  f_geo_override_values_hint:"Deze twee waarden gelden nu in plaats van die van de zone – of je ze nu aanraakt of niet.",
  sec_export:"Instellingen exporteren",
  sec_export_sub:"voor foutmeldingen op het forum",
  f_export_hint:"Maakt een rapport met alle instellingen, de huidige sensorwaarden en de zonweringsbeslissing van precies dit moment – per rolluik, met de reden erbij. Plak het op het forum en niemand hoeft te raden wat er ingesteld is. Het bevat alleen de eigen instellingen van Shutter Pilot en de namen van de entiteiten die je gekozen hebt: geen inloggegevens en geen locatie.",
  btn_export:"Rapport maken",
  btn_export_copy:"Kopiëren",
  btn_export_copied:"Gekopieerd ✓",
  btn_export_download:"Downloaden",
  tab_settings:"Instellingen",
  f_season_all:"hele jaar",
  month_1:"Januari",
  month_2:"Februari",
  month_3:"Maart",
  month_4:"April",
  month_5:"Mei",
  month_6:"Juni",
  month_7:"Juli",
  month_8:"Augustus",
  month_9:"September",
  month_10:"Oktober",
  month_11:"November",
  month_12:"December",
  sec_basics:"Basisgegevens",sec_basics_sub:"naam, modus, interval tussen bewegingen",sec_calendar_sub:"feestdagen, willekeurige spreiding, handmatige voorrang",sec_sunprotect_sub:"zonnehoogte, richting, voorwaarden",sec_shutter_sub:"entiteit, naam, automatisering",sec_positions_sub:"open, dicht, zonwering, vorst",
  sec_schedule:"Schema",
  sec_schedule_time:"op tijd",
  sec_schedule_brightness:"op helderheid",
  sec_schedule_sun:"op zonnestand",
  sec_calendar:"Kalender & handbediening",
  sec_sunprotect:"Zonwering",
  sec_light:"Licht",
  sec_light_sub:"inschakelen bij sluiten",
  sec_shutter:"Rolluik",
  sec_areas:"Zones",
  sec_areas_sub:"welke zone stuurt omhoog en omlaag",
  sec_positions:"Posities",
  sec_window:"Raam & ventilatie",
  sec_window_sub:"contacten, ventilatiestand, uitsluitbeveiliging",
  sec_slats:"Lamellen",
  sec_storm:"Windbeveiliging lamellenscherm",sec_storm_sub:"gaat omhoog bij storm en blijft staan",f_storm_guard:"Windbeveiliging voor dit lamellenscherm",f_storm_guard_hint:"Uit: zoals voorheen. Aan: bij wind gaat het direct naar de stormstand en start geen automatische rit (tijd, helderheid, schaduw) zolang de storm duurt. Met de hand blijft alles mogelijk. Na de storm wordt alleen de blokkade opgeheven, er wordt niets ingehaald. De beveiliging werkt ook bij uitgeschakelde automatiek.",f_storm_position:"Stormstand",f_storm_tilt:"Lamellen bij storm",f_guard_rwind:"Windsensor voor lamellenschermen",f_guard_lockout_hint_rwind:"Na het laatste alarm blijft het scherm zo lang geblokkeerd. Elk nieuw alarm start de tijd opnieuw.",sec_rwind:"Windsensor voor lamellenschermen",sec_rwind_sub:"los van de zonneschermen",f_rwind_intro:"Een windsnelheidssensor met eigen drempel of een binaire alarmsensor (on = storm), bijvoorbeeld van het weerstation. Geldt voor alle lamellenschermen met windbeveiliging zonder eigen sensor. De instellingen van de zonneschermen blijven ongewijzigd.",f_lock_entity:"Blokkeer-entiteit",f_lock_entity_hint:"Zolang deze on is, stuurt Shutter Pilot niets automatisch naar deze cover, bijvoorbeeld bij een windalarm in de actuator of bij het ramen zemen. Met de hand rijden kan nog. Er wordt niets ingehaald; de volgende geplande rit geldt.",
  f_keep_position:"Hoogte ongewijzigd laten",f_keep_position_on:"De hoogte blijft waar hij is – alleen de lamellen bewegen.",f_keep_tilt:"Lamellen ongewijzigd laten",f_keep_tilt_on:"De lamellen blijven zoals ze zijn – alleen de hoogte beweegt.",f_tilt_after_position:"Lamellen pas sturen als de hoogte bereikt is",f_tilt_after_position_hint:"Veel KNX-actuatoren zetten de lamelhoek terug na een hoogterit. Met deze optie wacht Shutter Pilot tot de hoogte bereikt is en stuurt dan de hoek. Na uiterlijk drie minuten wordt hij in elk geval gestuurd.",
  btn_reorder:"Volgorde wijzigen",btn_reorder_done:"Klaar",reorder_hint:"De rolluiken rijden van boven naar beneden, met de vertraging van het gebied ertussen. Verschuif ze met de pijlen; de volgorde wordt na enkele seconden opgeslagen.",btn_move_up:"Omhoog",btn_move_down:"Omlaag",f_guard_no_threshold:"Er is geen drempel ingevuld. Zonder drempel geldt de sensor als gevaar: het zonnescherm blijft ingetrokken.",f_guard_wrong_way:"De twee waarden passen niet bij elkaar: de tweede is het vrijgavepunt en moet aan de veilige kant van de eerste liggen. Controleer ook het vakje Betekenis omkeren: bij een te lage temperatuur moet het aangevinkt zijn.",
  sec_slats_sub:"alleen jaloezieën",
  ent_matching:"Passend",
  ent_others:"Alle overige",
  ent_more:"… en nog {n} – verfijn de zoekopdracht",
  clear:"Wissen",
  menu:"Menu",
  admin_only:"Configuratie is voorbehouden aan beheerders.",
  f_shutter_auto:"Automatisering actief",
  f_shutter_auto_hint:"Uit: dit rolluik wordt door geen enkele automatisering meer bediend – niet op tijd, lichtsterkte, zonnestand of raamcontact. Handmatig en via de knoppen op het dashboard blijft het werken. Bedoeld voor een defect rolluik, zonder de instellingen te verliezen.",
  dash_shutter_auto_off:"automatisering uit",
  btn_vent:"Ventileren",
  f_window_tilt_sensor:"Extra sensor voor gekanteld (optioneel)",
  f_window_tilt_sensor_hint:"Alleen nodig als je raam twee aparte entiteiten heeft.",
  f_sun_cond_title:"Extra voorwaarden",
  f_sun_cond_hint:"Beschaduwt alleen als aan deze voorwaarden is voldaan. Leeg = geen voorwaarde.",
  f_sun_cond_a:"Voorwaarde 1 (optioneel)",
  f_sun_cond_b:"Voorwaarde 2 (optioneel)",
  f_sun_cond_on:"Beschaduwen boven",
  f_sun_cond_off:"Opheffen onder",
  f_cond_on:"Geldt vanaf",
  f_cond_off:"Opheffen onder",
  f_cond_num_hint:"«Opheffen onder» mag lager liggen dan «Geldt vanaf» – het verschil voorkomt pendelen rond de drempel. Leeg = zelfde waarde.",
  f_close_cond_both_hint:"Zijn beide voorwaarden ingevuld, dan moeten 's avonds ook beide gelden.",
  f_sun_cond_num_hint:"Het verschil tussen de drempels voorkomt pendelen. Leeg = zelfde waarde.",
  f_sun_cond_bin_hint:"Schakelaar of binaire sensor: voldaan zolang deze aan is – geen drempels nodig.",
  f_cond_invert_label:"Betekenis omkeren",
  f_cond_invert_hint:"Aanvinken als deze sensor het tegenovergestelde meldt – bijv. als „off” hier eigenlijk regen of kou betekent.",
  filter_entity:"Zoeken…",no_match:"Geen resultaat",
  entity_missing:"Entiteit niet gevonden – hernoemd of niet beschikbaar.",
  own_entity_warn:"Dit is een schakelaar of sensor van Shutter Pilot zelf – hij toont wat de automatisering zojuist besloot. Als meetwaarde gelezen ontstaat een terugkoppeling. Hier hoort de echte sensor.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor voor bijzondere dagen (optioneel)",
  f_workday_hint:"Een binaire sensor die op normale dagen „aan” meldt. „uit” schakelt naar het weekendschema – feestdagen, vakantie, ploegendienst en **schoolvakanties**. Voorbeeld: vakantiesensor „aan” tijdens schooltijd; zet „omhoog weekend” op 09:00 en laat „omlaag weekend” leeg, dan blijft het rolluik in de vakantie tot negen uur beneden. Zonder sensor tellen zaterdag en zondag.",
  f_random_offset:"Willekeurige afwijking (aanwezigheidssimulatie)",
  f_random_offset_hint:"Verschuift de tijden met ± deze waarde, één keer per dag gekozen. 0 = uit.",
  f_manual_override:"Handmatige positie",
  f_manual_override_hint:"Hoe lang een handmatig ingestelde positie de automatisering blokkeert.",
  f_override_never:"Tot de volgende sluitbeweging",
  f_override_daily:"Alleen op dezelfde dag",
  f_override_next_action:"Automatisering gaat voor",
  f_azimuth:"Alleen als de zon op de ramen staat",
  f_azimuth_hint:"Beschaduwt alleen wanneer de zon daadwerkelijk voor de ramen staat.",
  f_azimuth_preset:"Windrichting",
  f_azimuth_min:"Azimut van",
  f_azimuth_max:"Azimut tot",
  compass_north:"Noord",
  compass_east:"Oost",
  compass_south:"Zuid",
  compass_west:"West",
  f_tilt:"Lamellen aansturen (jaloezie)",
  f_tilt_hint:"Stelt naast de hoogte ook de lamelhoek in.",
  f_tilt_unsupported:"Deze entiteit meldt geen lamelondersteuning – de instelling wordt genegeerd.",
  f_tilt_open:"Lamellen Open",
  f_tilt_closed:"Lamellen Dicht",
  f_tilt_sun:"Lamellen zonwering",
  sun_prot_direction:"Raamrichting",
  sun_azimuth:"Zon-azimut",
  sun_prot_wrong_dir:"zon staat niet op de ramen",
  tab_dashboard:"Dashboard",tab_areas:"Zones",tab_shutters:"Rolluiken",
  subtitle:"{a} zones, {s} rolluiken",loading:"Laden…",
  mode_time:"Tijd",mode_brightness:"Helderheid",mode_sun:"Zonnestand",mode_none:"Geen schema",
  mode_none_hint:"Het gebied rijdt niet op tijd, helderheid of zonnestand – alleen zonwering en ventilatie gelden. De automatisering van het gebied moet daarvoor aan blijven. Aan het einde van de zonweringsdag gaat het rolluik altijd open, anders zou niets het nog bewegen.",
  f_needs_schedule:"Zonder besturingsmodus heeft dit geen effect: er is geen rit omhoog of omlaag om aan te haken. De waarden blijven opgeslagen.",
  shutter_s:"rolluik",no_shutters:"Geen rolluiken",auto:"Automatisch",
  btn_up:"Omhoog",btn_stop:"Stop",btn_down:"Omlaag",btn_sun:"Zonwering",
  btn_add:"Toevoegen",btn_save:"Opslaan",btn_cancel:"Annuleren",
  empty_areas:"Geen zones geconfigureerd. Ga naar het tabblad \"Zones\".",
  empty_areas_list:"Nog geen zones aangemaakt.",empty_shutters_list:"Nog geen rolluiken aangemaakt.",
  add_area:"Zone toevoegen",edit_area:"Zone bewerken",add_shutter:"Rolluik toevoegen",edit_shutter:"Rolluik bewerken",
  col_name:"Naam",col_id:"ID",col_mode:"Modus",col_shutters:"Rolluiken",
  col_cover:"Cover-entiteit",col_area_up:"Zone Omhoog",col_area_down:"Zone Omlaag",col_window:"Raam",
  f_name:"Naam",f_mode:"Besturingsmodus",f_drive_delay:"Vertraging tussen rolluiken (sec.)",
  f_sun_protect:"Zonwering inschakelen",f_elev_thresh:"Elevatiedrempel (°)",
  f_light_entity:"Lamp/schakelaar bij sluiten (optioneel)",f_light_brightness:"Lamp helderheid (%)",
  f_time_up:"Doordeweeks omhoog",f_time_down:"Doordeweeks omlaag",
  f_time_we_up:"Weekend omhoog",f_time_we_down:"Weekend omlaag",
  f_sunrise_off:"Offset zonsopgang (min.)",f_sunset_off:"Offset zonsondergang (min.)",
  sun_next_rise:"Volgende zonsopgang",sun_next_set:"Volgende zonsondergang",
  sun_trigger_up:"Omhoog om",sun_trigger_down:"Omlaag om",
  f_sun_cond_add:"Toestand invoeren en Enter",f_sun_cond_add_hint:"Een tekstsensor meldt alleen zijn huidige toestand – vul de andere hier met de hand aan. Hoofdletters maken niet uit.",
  f_bound_none:"geen grens – tik om in te stellen",f_bounds_title:"Niet eerder / niet later",f_bounds_hint:"Trekt het uit de zonnestand berekende moment in een tijdvenster. Bijvoorbeeld: op zonnestand rijden, maar nooit vóór 07:30 en nooit na 09:00. Leeg = geen grens.",f_bounds_we_hint:"Weekend – leeg betekent dat de doordeweekse waarde geldt.",f_earliest_up:"Omhoog niet eerder dan",f_latest_up:"Omhoog niet later dan",f_earliest_down:"Omlaag niet eerder dan",f_latest_down:"Omlaag niet later dan",f_we_earliest_up:"WE omhoog niet eerder",f_we_latest_up:"WE omhoog niet later",f_we_earliest_down:"WE omlaag niet eerder",f_we_latest_down:"WE omlaag niet later",f_shutter_cond_hint:"Voorwaarden alleen voor dit raam, bijv. een lichtsensor bij het raam of de kamertemperatuur. Leeg laten om de voorwaarde van de zone te gebruiken.",sec_verify:"Bewegingen controleren",sec_verify_sub:"voor rolluiken die commando’s verliezen",f_verify_hint:"Controleert na elke automatische beweging of de positie echt bereikt is en herhaalt het commando anders. Handig voor rolluiken op radio die af en toe een commando missen.",f_verify_enabled:"Bewegingen controleren",f_verify_after:"Controleren na",f_verify_tolerance:"Toegestane afwijking",f_verify_retries:"Nieuwe pogingen",f_verify_event_hint:"Bij definitief mislukken wordt de opgeslagen waarde gecorrigeerd en de gebeurtenis shutter_pilot_cover_failed verstuurd.",sec_weather:"Weer",sec_weather_sub:"basis voor de zonweringsvoorwaarden",f_weather_entity:"Weer-entiteit",f_weather_hint:"Optioneel. Als deze is ingesteld haalt Shutter Pilot zelf de dagverwachting op en levert sensoren die je hieronder in de voorwaarden kunt kiezen.",f_weather_sensors_hint:"Beschikbaar als: verwachte maximum- en minimumtemperatuur en weertype.",w_temp_max:"Maximum vandaag",w_condition:"Weer vandaag",w_updated:"Laatst opgehaald",f_sun_cond_n:"Voorwaarde {n} (optioneel)",f_sun_cond_states:"Toegestane toestanden",f_sun_cond_states_hint:"De zonwering werkt alleen zolang de sensor een van de gekozen toestanden meldt.",f_season:"Zonweringsseizoen",f_season_hint:"Alleen in deze maanden zonweren. Het bereik mag over de jaarwisseling lopen, bijv. oktober tot maart.",sec_altclose:"Gedeeltelijk sluiten",sec_altclose_sub:"bijv. maar half op warme avonden",f_close_cond:"Voorwaarde (optioneel)",f_close_cond_hint:"Als deze voorwaarde ’s avonds geldt, sluiten rolluiken met een gedeeltelijke positie slechts tot daar.",f_pos_closed_alt:"Gedeeltelijke sluitpositie gebruiken",f_pos_closed_alt_val:"Gedeeltelijk gesloten",f_pos_closed_alt_hint:"Geldt alleen als de zone een sluitvoorwaarde heeft en die vervuld is.",sec_shutter_sun:"Zonwering",sec_shutter_sun_sub:"alleen nodig bij een andere raamrichting",f_geo_override:"Eigen oriëntatie voor dit rolluik",f_geo_override_hint:"Normaal gelden de waarden van de zone. Schakel dit alleen in als dit raam een andere kant op ligt dan de rest van de zone.",f_elev_min:"Zonwering vanaf hoogte (°)",
  f_elev_enabled:"Zonnehoogte controleren",
  f_elev_enabled_hint:"Uit: de zonnehoogte speelt geen rol, alleen de voorwaarden beslissen. Handig als er een lichtsensor bij het raam hangt – die meet de zon al.",
  f_temp_sensor:"Kamertemperatuur (alleen weergave, optioneel)",
  f_temp_sensor_hint:"Wordt op de dashboardkaart getoond en beslist niets. Als voorwaarde hoort een temperatuursensor onder «Zonwering» of «Gedeeltelijk sluiten».",
  dash_room_temp:"Kamertemperatuur",f_elev_max:"Zonwering tot hoogte (°)",master_switch:"Systeem actief",sun_prot_active:"Zonwering actief",sun_prot_inactive:"Zonwering niet actief",sun_prot_range:"Hoogtebereik",
  sun_prot_cond_pending:"Zonnehoogte klopt – voorwaarden nog niet vervuld",f_sun_off_hint:"Plus verschuift naar later, min naar eerder: −15 rijdt een kwartier voor zonsopkomst of zonsondergang, +15 een kwartier erna.",btn_duplicate:"Dupliceren",copy_suffix:"(kopie)",sun_prot_waiting:"Wacht op passende zonnestand",
  f_blind_drive:"Motor meldt geen positie (blind)",f_blind_drive_hint:"Voor eenrichtingsradio zoals Somfy RTS. Shutter Pilot rekent dan met de laatst verzonden positie.",
  f_copy_from:"Instellingen overnemen van",f_copy_pick:"– rolluik kiezen –",f_copy_btn:"Toepassen",f_copy_hint:"Kopieert posities, lamellen, zonwering, voorwaarden, gebieden en raaminstellingen. Entiteit, naam en sensoren blijven ongewijzigd.",
  f_sunbound_empty:"Leeg = geen grens. Een 0 is een grens: pas rijden vanaf zonsopgang of zonsondergang, nooit eerder. Een negatieve waarde staat eerder toe.",f_sunbound_zero:"Een 0 blokkeert rijden tot zonsopgang of zonsondergang – een leeg veld betekent ‘geen grens’. Wil je eerder rijden: maak het veld leeg of vul een negatieve waarde in.",
  f_sunbound_title:"Extra zonnegrenzen",f_sunbound_hint:"Voorkomt bewegingen op klaarlichte dag, bijv. bij onweer. Leeg = geen grens.",f_b_down_sunset:"Omlaag niet eerder dan X min. voor zonsondergang",f_b_up_sunrise:"Omhoog niet eerder dan X min. voor zonsopgang",
  f_blatest_title:"Vaste tijd, zonder luxwaarde",f_blatest_hint:"In het donkere seizoen wordt de luxdrempel soms nooit gehaald – de vensters hierboven staan een rit alleen toe, ze starten er geen. Deze tijd rijdt onafhankelijk van de helderheid, eens per dag. Weekend leeg = waarde doordeweeks.",f_blatest_up_enabled:"Uiterlijk omhoog om",f_blatest_down_enabled:"Uiterlijk omlaag om",
  f_shade_hold:"Zonwering vasthouden (min.)",f_shade_hold_hint:"Een wolk beëindigt de voorwaarde meteen. De zonwering blijft toch zo lang staan. 0 = direct openen.",
  sec_drive:"Rijcommando’s",sec_drive_sub:"Afstand tussen twee commando’s",f_min_gap:"Minimale afstand tussen commando’s",f_min_gap_hint:"Radio-ontvangers missen commando’s die tegelijk aankomen. De vertraging per gebied helpt daar niet. Hier wordt elk commando gespreid. 0 = uit.",f_min_gap_off:"uit",
  f_frost_cond_sensor:"Tip: met een weer-entiteit ingesteld levert Shutter Pilot de sensor «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Automatisch ventileren",sec_vent_sub:"Naar de ventilatiestand als de voorwaarden gelden",f_vent_enabled:"Automatisch ventileren",f_vent_hint:"Zolang alle voorwaarden gelden gaan de rolluiken naar hun ventilatiestand en daarna terug. Een open raam en zonwering gaan voor.",f_vent_cond:"Voorwaarde",
  sec_frost:"Vorstbeveiliging bij sluiten",sec_frost_sub:"'s avonds alleen tot de vorstpositie sluiten",f_frost_cond:"Voorwaarde (optioneel)",f_frost_cond_hint:"Als deze voorwaarde geldt, sluiten rolluiken met een vorstpositie (bij het rolluik onder „Posities”) 's avonds slechts tot daar, zodat de lamellen niet aan het kozijn vastvriezen. De rest loopt volgens schema. Gaat voor op gedeeltelijk sluiten. Mag er bij vorst helemaal niets bewegen, dan is dat de vorstblokkade (instellingen en bij het rolluik) – een aparte functie.",f_pos_closed_frost:"Vorstpositie instellen",f_pos_closed_frost_hint:"Laat een kier zodat het rolluik niet vastvriest.",f_pos_closed_frost_val:"Vorstpositie ('s avonds)",f_sun_cond_on_below:"Inschakelen onder",f_sun_cond_off_above:"Uitschakelen boven",f_sun_cond_num_inv_hint:"De beveiliging treedt in werking onder de eerste waarde en blijft actief tot de tweede wordt overschreden.",
  sun_bound_earliest:"niet vóór",sun_bound_latest:"niet later dan",sun_jitter:"Aanwezigheid",
  sun_elevation:"Huidige elevatie",sun_offset:"Offset",
  dash_shutter_role_up:"Alleen omhoog via deze zone",
  dash_shutter_role_down:"Alleen omlaag via deze zone",
  dash_shutter_role_both:"Omhoog en omlaag via deze zone",
  dash_current_lux:"Huidig",
  f_brightness_sensor:"Helderheidssensor",f_lux_up:"Lux omhoog drempel",f_lux_down:"Lux omlaag drempel",
  f_lux_hint:"De schuif dekt het fijne bereik; het veld ernaast neemt elke waarde. Buitensensoren melden in de zomer tienduizenden lux.",
  f_lux_hold:"Minimale duur op de drempel",f_lux_hold_hint:"0 = de eerste meting rijdt. Anders moet de luxwaarde zoveel minuten achtereen onder de omlaag-drempel (of boven de omhoog-drempel) blijven. Vangt een uitschieter van de sensor af (weerstation herstart, radiostoring meldt 0 lx) die anders op klaarlichte dag het hele huis sluit. 2–3 minuten volstaan.",
  f_lux_wrong_way:"De omhoog-drempel hoort boven de omlaag-drempel: omhoog gebeurt erboven, omlaag eronder. Ligt hij lager, dan gelden tussen beide waarden allebei de regels tegelijk – overlappen ook de tijdvensters, dan gaat het rolluik heen en weer.",
  f_w_up_from:"Doordeweeks omhoog van",f_w_up_to:"Doordeweeks omhoog tot",f_w_down_from:"Doordeweeks omlaag van",f_w_down_to:"Doordeweeks omlaag tot",
  f_we_up_from:"Weekend omhoog van",f_we_up_to:"Weekend omhoog tot",f_we_down_from:"Weekend omlaag van",f_we_down_to:"Weekend omlaag tot",
  f_cover:"Rolluik / Cover",f_cover_dup:"Deze cover-entiteit is al ingesteld als “{name}”. Hetzelfde rolluik twee keer, in verschillende zones, rijdt elke minuut op en neer.",f_window_sensor:"Raam-/deursensor (optioneel)",
  f_win_open:"Raamstatus 'open'",f_win_tilt:"Raamstatus 'gekanteld'",f_win_tilt_none:"Uitgeschakeld (geen kantelstatus)",
  f_win_state_now:"Het contact meldt nu:",f_win_state_mismatch:"Een binary_sensor kan deze status nooit hebben – het contact geldt dan altijd als gesloten. Kies \"on\" of \"off\".",
  f_pos_win_open:"Positie bij raam open",f_pos_win_tilt:"Positie bij raam gekanteld",f_pos_win_2state:"Positie bij een open raam",
  f_pos_win_tilt_2state_hint:"Je contact meldt alleen open en dicht – «gekanteld» kan het niet onderscheiden. Daarom geldt deze ene waarde voor beide. Vul hierboven een kantelstatus in voor twee aparte posities.",
  f_lock:"Buitensluitbeveiliging (voorkomt volledig sluiten bij open deur)",f_min_pos:"Minimumpositie bij open deur",
  f_area_up:"Zone (Omhoog)",f_area_down:"Zone (Omlaag)",
  f_pos_open:"Positie Open",f_pos_closed:"Positie Gesloten",f_pos_sun:"Zonweringpositie",
  f_refrun:"Referentierit (lamellenscherm)",f_refrun_hint:"Met een vast interval rijdt het rolluik 's nachts één keer naar de ingestelde open- en dichtpositie en terug, zodat positie en lamelhoek niet over de maanden afdrijven. Wordt overgeslagen (en later herhaald) bij automatisering uit, vergrendeling, storm, privacy of open raam. Voor een testrit: dienst \"Referentierit\".",f_refrun_days:"Interval (dagen)",f_refrun_time:"Tijd",f_refrun_weekday:"Weekdag",f_refrun_any:"willekeurig",f_refrun_monthday:"Dag van de maand (0 = uit)",f_refrun_day_hint:"Met een weekdag rijdt hij op de eerste passende dag nadat het interval voorbij is. Met een dag van de maand eenmaal per maand op die dag (31 = laatste dag van de maand); het interval geldt dan niet.",f_refrun_full:"Naar de echte eindstops rijden",f_refrun_full_hint:"In plaats van de eigen open- en dichtposities helemaal omhoog (100 %) en helemaal omlaag (0 %), omgekeerd bij een omgekeerde schaal.",f_open2:"Tweede openingsstap (later helemaal omhoog)",f_open2_hint:"De gewone ochtendopening blijft zoals ingesteld (bijv. alleen de lamellen openen, hoogte ongewijzigd). Vanaf de hier ingestelde tijd en als de voorwaarde geldt, gaat het rolluik eenmaal per dag naar de tweede stand. Alleen na een echt uitgevoerde ochtendrit, niet na een handbediening, niet bij open raam, privacy of beschaduwing.",f_open2_time:"Tijd",f_open2_entity:"Voorwaarde (leeg = geen)",f_open2_pos:"Positie (tweede stap)",f_open2_tilt:"Lamellen (tweede stap)",f_close2:"Tweede sluitstap (later een nachtstand)",f_close2_hint:"De gewone avondrit blijft zoals ingesteld (bijv. hoogte 0, lamellen 80). Als het buiten helemaal donker is – of vanaf de tijd, of als de voorwaarde geldt; alles wat is ingesteld moet gelden – gaat het rolluik eenmaal per nacht naar de tweede stand. Alleen na een avondrit die echt de gewone dichtpositie bereikte (niet op een zwoele avond of bij vorst), en niet na een handbediening, bij open raam, privacy of vergrendeling.",f_close2_lux_entity:"Helderheidssensor (leeg = geen)",f_close2_lux:"Donker bij hoogstens (lx)",f_close2_minutes:"Zo lang donker",f_close2_time:"Niet vóór (leeg = altijd)",f_close2_no_trigger:"Zonder helderheidssensor, tijd of voorwaarde rijdt de tweede sluitstap nooit.",f_close2_pos:"Positie (tweede sluitstap)",f_close2_tilt:"Lamellen (tweede sluitstap)",f_pos_open_frost:"Vorstbeschermingspositie bij openen instellen",f_pos_open_frost_hint:"Bij vorst gaat het rolluik 's ochtends alleen tot deze positie omhoog in plaats van helemaal de kast in, waar het bij sneeuw kan vastvriezen. Dezelfde vorstvoorwaarde als bij sluiten geldt – die van het gebied dat het rolluik omhoog stuurt.",f_pos_open_frost_val:"Vorstbeschermingspositie (ochtend)",f_insect:"Insectenbescherming (eenmaal per dag kort helemaal omhoog)",f_insect_hint:"Tegen wespennesten in de kast: eenmaal per dag binnen het tijdvenster rijdt het rolluik naar de bovenste eindstop en direct terug, lamellen inbegrepen – ook vanuit de beschaduwing. Vervalt als het die dag al helemaal boven was, en wacht bij open raam, privacy, vergrendeling, storm, vorst of uitgeschakelde automatisering.",f_insect_from:"Niet vóór",f_insect_to:"Niet na",f_insect_temp_entity:"Temperatuursensor (leeg = geen)",f_insect_temp_min:"Pas vanaf (°C)",f_insect_entity:"Voorwaarde, bijv. niemand thuis (leeg = geen)",f_privacy_sun:"Tweede stand als de zon voor het raam staat",f_privacy_sun_hint:"Gebruikt zonhoogte en windrichting van de beschaduwing van dit gebied. Staat de zon voor het raam (verblinding op de tv), dan gebruikt privacy deze tweede stand en wisselt terug als de zon verder trekt.",f_privacy_sun_pos:"Positie met zon",f_privacy_sun_tilt:"Lamellen met zon",btn_tilt_less:"Lamellen −10 %",btn_tilt_more:"Lamellen +10 %",
  f_insect_invert:"Omkeren: rijden als de voorwaarde uit is",
  f_privacy_entity:"Privacy-entiteit",f_privacy_hint:"Zolang deze entiteit aan is (badkamer bezet, licht), staat het rolluik op de privacypositie. Heeft voorrang op de ochtendrit, beschaduwing en ventilatie; het sluiten 's avonds loopt door. Daarna keert het terug of haalt de vastgehouden ochtendrit in.",f_privacy_invert:"Omkeren (actief als uit)",f_privacy_pos:"Privacypositie",f_privacy_tilt:"Privacylamellen",
  f_privacy2_entity:"Tweede privacy-entiteit (heeft voorrang)",f_privacy2_hint:"Optioneel, bijv. bad of douche. Zolang die aan is, geldt deze positie in plaats van de eerste. Gaat die uit en is de eerste nog aan, dan geldt weer de eerste.",f_privacy2_pos:"Positie van de tweede stand",f_privacy2_tilt:"Lamellen van de tweede stand",
  f_sp_lvl_title:"Beschaduwingsniveaus",f_sp_lvl_hint:"Tot drie extra niveaus boven de gewone beschaduwing, elk met een eigen voorwaarde (bijv. helderheid 2.000 / 4.000 / 6.000 lx). Het hoogste geldende niveau wint, ook van de tweede positie. Positie en lamellen stel je per rolluik in; een niveau zonder invoer wordt overgeslagen.",f_sp_lvl_cond:"Voorwaarde niveau",f_sp_lvl_hold:"Aanhoudtijd niveaus (min.)",f_shade_pause:"Pauze na handbediening",f_shade_pause_hint:"Verstel je hoogte of lamellen met de hand terwijl de zon voor het raam staat, dan laat de beschaduwing dit rolluik met rust tot de zon het raam verlaat (richting, hoogte, periode, tijdvenster). Een voorwaarde die wegvalt, zoals een wolk, beëindigt de pauze niet. De avondrit komt gewoon.",f_shade_pause_max:"Langste pauze (0 = tot de zon weg is)",f_sp_lvl_hold_hint:"Valt de voorwaarde van een hoger niveau weg, dan blijft het rolluik zo lang staan voor het naar het lagere terugkeert (wolken). 0 = direct.",f_pos_lvl:"Beschaduwingsniveau",f_pos_lvl_hint:"Gaat naar het niveau zodra de voorwaarde in het gebied geldt. Een niveau zonder invoer wordt voor dit rolluik overgeslagen.",f_pos_lvl_val:"Positie van dit niveau",f_tilt_lvl:"Lamellen van dit niveau",
  f_tilt_hand:"Handmatige lamelverstelling herkennen",f_tilt_hand_hint:"Wordt alleen de lamelhoek met de hand versteld (hoogte ongewijzigd), dan telt dat als een handmatige rit: wachtende inhaalritten en de raamcyclus vervallen en de overschrijfinstelling van het gebied geldt. 15 s na elke hoogterit wordt niets herkend, omdat sommige actoren dan kort verkeerde hoeken melden. Uit: hoekwijzigingen worden genegeerd zoals voorheen.",
  f_lock_replay:"Terugkeer na de vergrendeling inhalen",f_lock_replay_hint:"Houdt de vergrendelingsentiteit de terugkeer bij het sluiten van het raam tegen (bijvoorbeeld een actor die zichzelf vergrendelt bij open deur), dan gaat het rolluik terug naar de opgeslagen hoogte zodra de vergrendeling eindigt en het raam dicht is. Uit: het blijft staan.",
  f_window_react:"Bij openen van het raam naar de ventilatiestand",f_window_react_hint:"Aan: wordt het raam geopend of gekanteld, dan gaat het rolluik naar de stand hierboven en na het sluiten terug. Uit: het contact beweegt niets, het houdt alleen automatische ritten tegen zolang het raam open is (met inhalen). Handig voor deuren en lamellen.",f_drive_after_up:"Ook openen inhalen",f_drive_after_up_hint:"Is een open-rit (tijd of helderheid) aan de beurt terwijl het raam open of gekiept is, dan wordt die na het sluiten uitgevoerd, inclusief lamelhoek. Handig als open en dicht dezelfde positie hebben (lamellenscherm). Los van de inhaaloptie hierboven.",
  f_drive_after:"Inhalen als raam open of gekiept",f_drive_after_hint:"Staat het raam open of gekanteld wanneer het rolluik moet sluiten, dan wacht de rit en loopt zodra het raam dicht is. Tot dan blijft het rolluik staan – tenzij het volgende vinkje („al naar de ventilatiestand”) aan staat.",
  f_win_debounce:"Vertraging bij sluiten (sec.)",f_win_debounce_hint:"Hoe lang «gesloten» moet aanhouden voordat het rolluik terugkeert. 0 = direct.",
  f_win_open_delay:"Vertraging bij openen (sec.)",f_win_open_delay_hint:"Sommige sensoren melden «kiep» en «open» na elkaar. Hoe lang de status moet aanhouden voordat het rolluik beweegt; daarna wordt het contact opnieuw gelezen en rijdt het rolluik één keer. 0 = direct.",
  f_win_keep_open:"Open laten vóór het openen (min)",f_win_keep_open_hint:"Als het geplande openen binnen deze tijd valt, blijft het rolluik open wanneer het raam sluit. Geldt niet in helderheidsmodus of bij geblokkeerd openen. 0 = uit.",
  f_win_close_delay:"Terugkeer na sluiten vertragen (min)",f_win_close_delay_hint:"Hoe lang het rolluik na het sluiten van raam of deur wacht voordat het terugkeert, bovenop de vertraging hierboven. Bedoeld voor de terrasdeur in de winter: even naar buiten, deur dicht, zonder buitengesloten te raken. De deur opnieuw openen start de wachttijd opnieuw. 0 = uit.",
  mode_label:"Weergave",mode_simple:"Eenvoudig",mode_expert:"Expert",mode_simple_hint:"Toont alleen tijdschema, posities en raamcontact. Wat je al gebruikt, blijft zichtbaar.",mode_expert_hint:"Toont alle functies.",mode_badge:"Expert",mode_hidden:"Eenvoudige weergave: er zijn nog {n} instellingen in de expertweergave.",mode_show_all:"Alles tonen",wiz_title:"Welkom bij Shutter Pilot",wiz_intro:"In drie stappen naar de eerste automatisering. Alles kan later worden gewijzigd.",wiz_area_title:"Welke zone?",wiz_area_hint:"Een zone bundelt rolluiken die samen bewegen – een verdieping bijvoorbeeld, of het hele huis.",wiz_area_new:"Nieuwe zone",wiz_area_default:"Woonruimte",wiz_mode_title:"Waarop moet worden gestuurd?",wiz_covers_title:"Welke rolluiken horen erbij?",wiz_covers_none:"Geen rolluik gevonden in Home Assistant.",wiz_need_name:"Vul een naam in.",wiz_need_cover:"Kies minstens één rolluik.",wiz_need_sensor:"Kies een helderheidssensor.",wiz_back:"Terug",wiz_next:"Verder",wiz_finish:"Instellen",wiz_skip:"Overslaan",wiz_start:"Begeleide installatie",wiz_done_hint:"Meer zones en rolluiken voeg je toe in de tabbladen hierboven. De expertweergave toont meer functies.",
  sec_cold:"Vorstblokkade voor rolluiken",sec_cold_sub:"houdt automatische ritten tegen zolang het vriest",f_cold_intro:"Eén buitentemperatuursensor voor alle rolluiken waarbij de vorstblokkade is aangevinkt. Onder de eerste waarde blokkeert hij, boven de tweede geeft hij vrij. Een uitgevallen sensor start geen blokkade en beëindigt er ook geen lopende.",guard_reason_cold:"Vorstblokkade",f_guard_cold:"Buitentemperatuur (vorstblokkade)",f_guard_lockout_hint_cold:"Na de vorst blijft de blokkade zo lang bestaan. 0 = meteen vrijgeven, de drempels volstaan meestal.",f_cold_catch_up:"Inhalen na de vorst",f_cold_catch_up_hint:"Eindigt de blokkade, dan rijdt het rolluik naar waar het schema het nu wil (bijvoorbeeld 's ochtends open). Er wordt niets ingehaald als je het intussen met de hand hebt versteld, een raam openstaat of de automatisering uit is.",sec_frostlock:"Vergrendelingen",sec_frostlock_sub:"houden automatische ritten tegen",f_frost_lock:"Vorstblokkade voor dit rolluik",f_frost_lock_hint:"Uit: zoals voorheen. Aan: zolang het vriest (Instellingen → Vorstblokkade voor rolluiken) start Shutter Pilot voor dit rolluik zelf geen rit – geen schema, beschaduwing, ventilatie, raamcontact, privacy, tweede opening of referentierit. Enige uitzondering: de positie bij vorst, die bij het begin van de vorst wordt aangereden (alleen met automatisering aan en gesloten raam). Met de hand en via de diensten blijft alles mogelijk.",f_frost_lock_pos_on:"Bij vorst naar een positie rijden",f_frost_lock_position:"Positie bij vorst",f_frost_lock_tilt_on:"Lamellen bij vorst instellen",f_frost_lock_tilt:"Lamellen bij vorst",f_guard_no_threshold_cold:"Er is geen drempel ingevuld. Zonder „Blokkeren onder” blokkeert de vorstblokkade nooit.",f_guard_wrong_way_cold:"De twee waarden passen niet bij elkaar: „Vrijgeven boven” moet gelijk aan of hoger dan „Blokkeren onder” zijn, anders wordt hij genegeerd.",f_guard_bin_hint_cold:"„on” betekent vorst – de vorstblokkade geldt zolang de sensor „on” meldt.",f_guard_states_hint_cold:"Meldt de sensor een van deze toestanden, dan geldt het als vorst en is de vorstblokkade actief.",f_guard_lockout_cold:"Blokkeertijd na het einde van de vorst",f_cold_high_warn:"„Blokkeren onder {x}” is ongewoon hoog – de rolluiken staan dan vaak stil.",f_frost_lock_no_sensor:"In de instellingen is nog geen temperatuursensor voor de vorstblokkade ingevuld – ze blijft zonder werking.",
  pick_entity:"Entiteit selecteren…",confirm_del_area:"Zone \"{id}\" echt verwijderen?",confirm_del_shutter:"Rolluik echt verwijderen?",
  /* Markisen */
  tab_awnings:"Zonneschermen",
  f_shade_from:"Schaduw niet eerder dan",
  f_shade_to:"Schaduw alleen tot",
  f_shade_hours_hint:"Elke grens is los optioneel. Hoogte, richting en voorwaarden beschrijven de zon – dit beschrijft het huishouden: „in de vakantie pas vanaf negen uur schaduwen”. Een venster over middernacht bestaat niet.",
  f_shade_hours_shutter_hint:"Leeg betekent: de waarde van de zone geldt. Bedoeld voor die ene kamer die een andere regel nodig heeft.",
  f_guard_global_only:"Regen- en vorstbeveiliging gelden voor het hele huis en staan bij de instellingen.",
  f_copy_pick_awning:"– zonnescherm kiezen –",
  f_copy_hint_awning:"Kopieert posities, uitschuiflengte, schaduw, voorwaarden, de schaduwzone en de wind- en regenbeveiliging. Entiteit en naam blijven ongewijzigd.",
  add_awning:"Zonnescherm toevoegen",
  edit_awning:"Zonnescherm bewerken",
  empty_awnings_list:"Nog geen zonnescherm ingesteld.",
  col_area_shade:"Schaduwzone",
  col_guard:"Beveiliging",
  guard_free:"vrij",
  guard_barred:"geblokkeerd",
  guard_release_in:"vrij over {min} min",
  guard_reason_wind:"Wind",
  guard_reason_rain:"Regen",
  guard_reason_ice:"Vorst",
  guard_lockout_running:"wachttijd loopt",
  guard_sensor_dead:"sensor geeft niets door",
  sec_awning:"Zonnescherm",
  sec_awning_sub:"Entiteit, naam en schaduwzone",
  sec_awning_pos:"Uitschuiven",
  sec_awning_pos_sub:"Ruststand, schaduw en zonvolging",
  sec_awning_guard:"Wind- en regenbeveiliging",
  sec_awning_guard_sub:"Eigen sensoren in plaats van de globale",
  sec_awning_dusk:"Intrekken bij schemering",
  sec_awning_dusk_sub:"Zonder automatisch weer uitrijden",
  f_awning_dusk_cond:"Schemeringssensor",
  f_awning_dusk_hint:"Trekt één keer in zodra de voorwaarde geldt, en rijdt daarna nooit vanzelf weer uit – uitrijden blijft de taak van de zonwering (indien ingeschakeld) of gebeurt handmatig. Zonder sensor gebeurt er niets.",
  sec_awning_sun:"Schaduw",
  sec_awning_sun_sub:"Zonnestand en voorwaarden",
  sec_guard:"Wind- en regenbeveiliging voor zonneschermen",
  sec_guard_sub:"Geldt voor elk scherm zonder eigen sensor",
  sec_guard_none:"Nog geen zonnescherm of dakraam – werkt pas na het toevoegen",
  f_cover_awning:"Entiteit van het zonnescherm",
  f_cover_is_shutter:"„{name}” is al als rolluik ingesteld. Overnemen maakt er een zonnescherm van – raam-, lamellen- en sluitinstellingen worden verwijderd.",
  f_convert_to_awning:"Als zonnescherm overnemen",
  f_awning_auto:"Automatisering voor dit scherm",
  f_awning_auto_hint:"Uit betekent geen schaduw. De wind- en regenbeveiliging blijft gelden.",
  f_area_shade:"Schaduwzone",
  f_area_shade_hint:"Deze zone levert zonshoogte, raamrichting, voorwaarden en houdtijd. Een zonnescherm loopt in geen enkel schema mee.",
  f_pos_retracted:"Ruststand (ingeschoven)",
  f_pos_retracted_hint:"Waar het scherm naartoe gaat als er geen schaduw nodig is – meestal 0 %.",
  f_pos_extended:"Schaduw (uitgeschoven)",
  f_pos_extended_hint:"Hoe ver het uitschuift om schaduw te geven. Motoren zonder positieterugmelding gaan alleen helemaal in of helemaal uit.",
  f_track:"Verder uitschuiven als de zon zakt",
  f_track_hint:"Bij een hoge zon volstaat weinig uitval; zakt ze, dan vraagt hetzelfde oppervlak meer. Twee steunpunten met een rechte lijn ertussen.",
  f_track_high_elev:"Zon staat hoog bij",
  f_track_high_pos:"… dan uitschuiven tot",
  f_track_low_elev:"Zon staat laag bij",
  f_track_low_pos:"… dan uitschuiven tot",
  f_track_step:"Minimale verandering",
  f_track_step_hint:"Kleinere veranderingen worden niet gereden – anders loopt de motor elke minuut een paar procent.",
  f_guard_intro:"Boven de drempel: meteen inschuiven en niet meer uitschuiven. Zonder sensor is er geen beveiliging; met een sensor die niets meldt blijft het scherm binnen.",
  f_guard_ignores_switches:"⚠️ De beveiliging geldt ook bij uitgeschakelde hoofdschakelaar en automatisering. Uitschakelen kan alleen door de sensor te verwijderen.",
  f_guard_wind:"Windsensor",
  f_guard_rain:"Regensensor",
  f_guard_ice:"Temperatuursensor (vorst)",
  f_guard_inherits:"Leeg laten: dan geldt de sensor uit de instellingen.",
  f_guard_on_above:"Inschuiven vanaf",
  f_guard_off_below:"Weer vrijgeven onder",
  f_guard_on_below:"Blokkeren onder",
  f_guard_off_above:"Weer vrijgeven boven",
  f_guard_hyst_hint:"De twee waarden zijn een inschakelpunt en een vrijgavepunt erachter, geen bereik. Zonder afstand schakelt de bescherming op de drempel voortdurend heen en weer.",
  f_guard_bin_hint:"„on” geldt als gevaar – het scherm schuift in.",
  dash_all_title:"Alle zones",
  dash_sunrise:"Zonsopgang",
  dash_sunset:"Zonsondergang",
  dash_temp_max:"Maximum vandaag",
  dash_condition:"Weer vandaag",
  dash_auto_all_on:"Automatisering alles aan",
  dash_auto_all_off:"Automatisering alles uit",
  dash_prot_all_on:"Beschaduwing alles aan",
  dash_prot_all_off:"Beschaduwing alles uit",
  f_my_position:"„My”-positie (knop of script)",
  f_my_position_hint:"Alleen voor motoren die geen positie melden. Somfy RTS en verwanten kennen één aangeleerde tussenstand; zonder die wordt elke tussenpositie een eindstand.",
  f_my_position_pct:"Met welke positie komt „My” overeen",
  f_my_position_pct_hint:"Wijkt een rit hooguit 15 % af, dan wordt deze knop ingedrukt in plaats van een positie te sturen.",
  f_guard_states_hint:"De gekozen toestanden gelden als gevaar – het scherm schuift in en blijft binnen.",
  f_vent_while_open:"Bij open of gekiept raam alvast naar de ventilatiestand rijden",
  f_vent_while_open_hint:"Zonder dit vinkje blijft het rolluik staan waar het staat zolang het raam open of gekiept is. Met vinkje gaat het naar de stand voor „open“ of „gekiept“, zo ver als de buitensluitbeveiliging toelaat; de volledige rit blijft gepland.",
  f_guard_lockout:"Wachttijd na de laatste overschrijding",
  f_guard_lockout_hint_wind:"Een windvlaag is na twintig seconden voorbij, het scherm mag er toch niet meteen weer uit. Elke nieuwe overschrijding start de tijd opnieuw.",
  f_guard_lockout_hint_rain:"Na de laatste druppel is het doek nog nat. Deze tijd houdt het scherm binnen tot het kan drogen. Elke nieuwe bui start hem opnieuw.",
  f_guard_lockout_hint_ice:"Vorst komt niet in vlagen – de drempel alleen volstaat meestal, vandaar de standaard 0. Stel alleen een tijd in als het scherm na het ontdooien nog moet wachten.",
  f_shade_release_opens:"Weer openen aan het eind van de zonweringsdag",
  f_shade_release_opens_hint:"Zakt de zon onder het ingestelde bereik, dan blijft het rolluik anders op zonweringshoogte staan tot het avondschema het sluit. In zonmodus zijn dat minuten, in helderheids- en tijdmodus kunnen het uren zijn. Aangevinkt gaat het meteen omhoog.",
  f_shade_only_when_open:"Alleen beschaduwen wat al open is",
  f_shade_only_when_open_hint:"Beschaduwen en openen is hetzelfde rijcommando met een ander getal: een nog gesloten rolluik wordt door de zonwering dus omhoog gezet naar de zonweringshoogte. Aangevinkt blijft het beneden tot het normaal geopend heeft.",
  f_sp_alt_title:"Tweede zonweringspositie",
  f_sp_alt_hint:"Zolang deze voorwaarde geldt, rijden rolluiken met een tweede zonweringspositie daarheen in plaats van naar de gewone. Bedoeld voor «dieper bij hitte» – een schakelaar, een schema of een temperatuur volstaat. De positie zelf staat bij het rolluik.",
  f_sp_alt_cond:"Voorwaarde (optioneel)",
  f_pos_sun_alt:"Tweede zonweringspositie instellen",
  f_pos_sun_alt_hint:"Wordt gereden zolang de voorwaarde «tweede zonweringspositie» van het gebied geldt. Zonder die voorwaarde blijft ze zonder effect.",
  f_pos_sun_alt_val:"Positie bij tweede zonwering",
  f_pos_sun_entity:"Zonweringspositie uit een entiteit (optioneel)",
  f_pos_sun_entity_hint:"Een getal van 0 tot 100 uit een helper of template. Gaat voor op beide vaste posities en werkt meteen, ook terwijl er beschaduwd wordt. Een onleesbare waarde of een buiten 0–100 laat de ingestelde positie gelden.",
  f_shading_enabled:"Doet mee aan de zonwering",
  f_shading_enabled_hint:"Uitvinken haalt alleen dit rolluik uit de zonwering – schema, ventilatie en raamcontact blijven lopen. De automatiekschakelaar bij het rolluik stopt daarentegen alles, ook het openen 's ochtends.",
  sec_noup:"Openen verhinderen",
  sec_noup_sub:"weekend, vakantie, verlof",
  f_noup_intro:"Betreft alleen het automatisch openen. Sluiten en zonwering blijven werken – anders stond het huis de hele avond open.",
  f_sun_by_elev:"Op zonnehoogte in plaats van verschuiving",f_sun_by_elev_hint:"Er wordt gereden wanneer de zon de ingestelde hoogte bereikt. 0° is ongeveer zonsopkomst/-ondergang, -6° het einde van de burgerlijke schemering. Tijdgrenzen en willekeurige verschuiving blijven gelden. Wordt de hoogte nooit bereikt, dan geldt zonsopkomst/-ondergang met verschuiving.",f_sun_up_elev:"Openen bij zonnehoogte",f_sun_down_elev:"Sluiten bij zonnehoogte",f_no_up_catch_up:"Geblokkeerde opening inhalen",f_no_up_catch_up_hint:"Heeft de voorwaarde het openen tegengehouden en vervalt die terwijl het nog dag is, dan wordt één keer geopend. Na een herstart of opslaan wordt niets ingehaald.",f_shade_needs_sensors:"Zonder sensorwaarde niet beschaduwen",f_shade_needs_sensors_hint:"Levert een voorwaardesensor niets, dan begint de zonwering niet. Een lopende blijft staan. Zonder vinkje wordt de sensor genegeerd.",f_we_no_up:"In het weekend nooit openen",
  f_we_no_up_hint:"Uitslapen in plaats van later opstaan. Staat hierboven een sensor voor bijzondere dagen, dan beslist die – dat dekt feestdagen, schoolvakanties en ploegendienst, en wie op zaterdag werkt kan die tot werkdag verklaren.",
  f_no_up_cond:"Voorwaarde \\u201eniet openen\\u201d",
  f_no_up_hint:"Zolang dit geldt, blijft het rolluik 's ochtends beneden. Past bij een vakantie- of verlofhelper (aan/uit), een schema-helper of een keuzelijst. Niet ingesteld of sensor onleesbaar betekent: rijden.",
  f_window_sensor_2:"Tweede raamcontact (optioneel)",
  f_window_sensor_2_hint:"Voor dubbele draairamen met één contact per vleugel. Beide worden samen gelezen: het raam is open zodra een van beide dat meldt. Dezelfde toestanden als hierboven gelden.",
  sun_prot_switched_off:"Zonwering uitgeschakeld",
  f_guard_grace:"Tolerantie bij dode sensor",
  f_guard_grace_hint:"Uitschuiven is vanaf de eerste seconde geblokkeerd. Pas na deze tijd wordt een uitgeschoven scherm ook ingehaald – een sensor die bij het opstarten even wegvalt mag niet het hele huis inschuiven.",
  f_awning_cond_hint:"Voorwaarden op het scherm vervangen die van de zone – leeg betekent dat de zonewaarde geldt.",
  btn_extend:"Uitschuiven",
  btn_retract:"Inschuiven",
  btn_extend_barred:"Geblokkeerd – wind- of regenbeveiliging actief",
},
da:{
  wiz_again:"Opret område med assistenten",wiz_intro_again:"I tre trin: område, tider, rullegardiner. Rullegardiner, der allerede er sat op, tilbydes ikke.",wiz_covers_all_done:"Alle rullegardiner fra Home Assistant er allerede sat op.",
  f_no_down_latest:"Luk senest kl.",f_no_down_latest_hint:"Så lukker området alligevel, selv om betingelsen stadig gælder – hvis en tilstedeværelsessensor hænger, eller nogen falder i søvn på sofaen. Efter midnat er muligt (f.eks. 00:30). Tom: ingen grænse.",
  sec_nodown:"Luk ikke endnu",sec_nodown_sub:"Tilstedeværelse, tv – aftenkørslen venter",f_no_down_cond:"Luk ikke, så længe",f_no_down_hint:"Så længe det gælder, venter aftenkørslen for dette område, f.eks. en tilstedeværelsessensor i stuen. Bagefter indhentes den, så længe natten varer. Gælder for tid, sol og lysstyrke; manuelle kørsler og tjenester er frie. Ikke angivet eller sensor ulæselig betyder: luk.",f_no_down_delay:"Efterløbstid",f_no_down_delay_hint:"Så længe skal betingelsen være ovre, før der lukkes – f.eks. fem minutter med tomt rum. Kommer nogen tilbage, starter tiden forfra.",
  f_window_none:"Uden vindueskontakt er der ingen vinduesindstillinger her. Vælg en kontakt ovenfor for at indstille udluftningsposition, udelåsningsbeskyttelse og indhentning.",f_privacy_tv:"Et tv (media_player) virker også: afspiller, pause og inaktiv tæller som tændt.",f_privacy_keep_hint:"Mod blænding på tv'et: uden sol bliver rullegardinet stående. Først når solen står foran vinduet, kører det til solpositionen og bagefter tilbage.",f_notify_add:"+ Tilføj modtager",f_copy_pick_area:"– vælg område –",f_copy_hint_area:"Kopierer tilstand, tider, skygge, betingelser og alle øvrige indstillinger. Navn, ID og følgelyset forbliver uændrede; hvilke rullegardiner der hører til området ændres ikke.",
  f_emg_autoreset:"Kvittér automatisk",f_emg_autoreset_hint:"Så snart alle udløsere er tilbage til normal, kvitteres nødåbningen af sig selv. Gælder kun, hvis detektorer udløste den – den, der udløste den via tjeneste, kontakt eller panel, kvitterer også selv. En udfaldet detektor tæller ikke som nulstillet.",f_emg_entities_hint:"Til manuel kvittering findes kontakten „Shutter Pilot Notfallöffnung ausgelöst” og knappen „Shutter Pilot Notfallöffnung quittieren”. Begge kan lægges på et dashboard.",
  sec_notify:"Notifikationer",sec_notify_sub:"beskeder til telefonen, f.eks. via Companion-appen",f_notify_intro:"Shutter Pilot sender en besked, når noget går galt. Modtagere er notifikationstjenester i Home Assistant; for Companion-appen hedder de notify.mobile_app_….",f_notify_enabled:"Send notifikationer",f_notify_enabled_hint:"Virker straks, uden at gemme. Findes også som kontakten switch.shutter_pilot_benachrichtigungen til dashboards og automatiseringer.",f_notify_targets:"Modtagere",f_notify_none:"Ingen notifikationstjeneste fundet. Installér Companion-appen på telefonen og log den ind i Home Assistant.",f_notify_occasions:"Anledninger",f_notify_failed:"Kørsel mislykkedes",f_notify_failed_hint:"Kræver „Kontrollér kørsler“ og et rullegardin, der melder sin position. Et motor uden positionsmelding kan ikke melde en fejl.",f_notify_weather:"Beskyttelseskørsel ved vind, regn eller frost",f_notify_emergency:"Nødåbning",f_notify_sensor:"Beskyttelsessensor leverer ingen værdi",f_notify_quiet_from:"Ro fra",f_notify_quiet_to:"Ro til",f_notify_quiet_hint:"I dette tidsrum sendes intet, undtagen ved nødåbning. Tom = ingen rotid.",f_notify_throttle:"Højst én besked pr. rullegardin og anledning i timen.",btn_notify_test:"Send testbesked",notify_test_sent:"Sendt til {n} modtager(e).",notify_test_none:"Intet sendt – vælg først en modtager.",
  sec_advent:"Adventstid",sec_advent_sub:"Om aftenen delvist, senere helt lukket – til vinduespynten",f_advent_intro:"Fra første søndag i advent til helligtrekonger kører de deltagende skodder om aftenen kun til deres adventsposition (eller slet ikke) og lukker først helt senere. Frostbeskyttelse går forud; en manuel kørsel om aftenen gælder til morgen.",f_advent_enable:"Adventstid for dette område",f_advent_from:"Start (DD.MM.)",f_advent_first:"tom = 1. søndag i advent",f_advent_to:"Slut (DD.MM.)",f_advent_evening:"Om aftenen",f_advent_ev_pos:"kør skodderne til deres adventsposition",f_advent_ev_stay:"kør ikke, lad være åben",f_advent_time:"Luk helt kl.",f_advent_time_we:"Luk helt i weekenden kl. (tom = som på hverdage)",f_advent_entity:"Eller luk helt med det samme, når denne entitet er tændt",f_advent_invert:"Vend om: luk, når den slukkes (f.eks. lyskæde)",f_advent_no_trigger:"Uden tidspunkt og uden entitet bliver skodderne hele natten i adventspositionen.",f_advent_shutters_hint:"Hvilke skodder der deltager, og hvor langt de kører om aftenen, indstilles på skodden.",f_advent_shutter:"Deltager i adventstiden",f_advent_shutter_hint:"Om aftenen kun til adventspositionen, helt lukket på områdets tidspunkt.",f_advent_area_off:"Adventstid er ikke slået til i lukkeområdet – så sker der intet.",f_advent_pos:"Adventsposition",f_advent_tilt:"Lameller i adventspositionen",f_md_invalid:"Indtast som DD.MM., f.eks. 06.01.",dash_advent_late:"helt lukket kl.",dash_advent_trigger:"eller via",dash_advent_done:"nu helt lukket",
  sec_emergency:"Nødåbning",sec_emergency_sub:"en alarm åbner alle rullegardiner",f_emg_intro:"Melder en af disse udløsere (f.eks. en røgalarm) „on”, åbner Shutter Pilot straks alle rullegardiner – også dem, der er lukket i hånden – og starter ingen automatisk kørsel for dem, før du kvitterer. I hånden er alt muligt. Markiser og ovenlysvinduer deltager ikke. Det erstatter ikke en certificeret brandsikringsløsning.",f_emg_entity:"Udløser {n}",f_emg_resume:"Overtag automatikken igen efter kvittering",f_emg_resume_hint:"Fra: Efter kvittering indhentes intet, den næste planlagte kørsel gælder. Til: Rullegardinerne kører derhen, hvor automatikken vil have dem nu (som tjenesten „Overtag automatikken igen”).",btn_emg_test:"Test nødåbning nu",f_emg_test_hint:"Udløser nødåbningen for alvor: alle rullegardiner kører op. Kvittér bagefter i toppen. Gælder de gemte indstillinger – gem først.",f_emg_test_confirm:"Alle rullegardiner åbner nu for alvor. Fortsæt?",emg_banner_title:"Nødåbning aktiv",emg_banner_since:"siden {t} – rullegardinernes automatik er standset",emg_banner_trigger:"Udløst af: {s}",emg_btn_reset:"Kvittér",emg_reset_blocked:"En udløser melder stadig: {s}. Kvittér alligevel?",f_emg_ignore:"Ignorér nødåbning",f_emg_ignore_hint:"Fra (standard): Ved nødåbning kører dette rullegardin op, og dets automatik hviler. Til: Det følger sin automatik, som om der ikke var nogen nødsituation.",
  f_copy_pick_window:"– vælg ovenlysvindue –",
  f_copy_hint_window:"Kopierer positioner, betingelser, området og regn-, vind- og frostbeskyttelsen. Enhed og navn forbliver uændret.",
  tab_windows:"Ovenlysvinduer",
  add_window:"Tilføj ovenlysvindue",
  edit_window:"Rediger ovenlysvindue",
  empty_windows_list:"Intet ovenlysvindue oprettet endnu.",
  f_cover_window:"Vinduesenhed",
  sec_window:"Grunddata",
  sec_window_sub:"Enhed, navn, område",
  sec_window_pos:"Positioner",
  sec_window_pos_sub:"lukket, udluftningsåbning, helt åben",
  f_pos_window_closed:"Lukket",
  f_pos_window_closed_hint:"Den sikre position. Dertil kører beskyttelsen ved regn, vind eller frost.",
  f_pos_window_vent:"Udluftningsåbning",
  f_pos_window_vent_hint:"Hvor langt vinduet åbner, så længe områdets betingelser gælder.",
  f_pos_window_open:"Helt åben",
  f_pos_window_open_hint:"Kun til den manuelle åbn-knap. Automatikken kører udluftningsåbningen.",
  f_window_auto:"Automatik for dette ovenlysvindue",
  f_window_auto_hint:"Fra betyder kun manuelt. Beskyttelsen gælder alligevel.",
  sec_window_guard:"Regn-, vind- og frostbeskyttelse",
  sec_window_guard_sub:"lukker vinduet, når det skal",
  f_window_guard_intro:"Beskyttelsen lukker vinduet med det samme og holder det lukket i den indstillede spærretid. Sensorerne står under Indstillinger; kun vinden kan sættes per vindue.",
  f_window_safety_hint:"⚠️ Stol ikke kun på dette: mellem den første dråbe og det lukkede vindue ligger vejrstationen, Home Assistant og motorens køretid. En regnsensor på selve vinduet lukker uden den kæde.",
  sec_window_sun:"Hvornår det åbner",
  sec_window_sun_sub:"Betingelser, tidsrum",
  f_window_cond_hint:"Uden en betingelse åbner vinduet aldrig af sig selv. Indendørstemperaturen er den sædvanlige; solens højde og retning kan slås fra.",
  f_convert_to_window:"Overtag som ovenlysvindue",
  f_sun_cond_wrong_way:"De to værdier står omvendt. Det er et tændpunkt med et ophævelsespunkt UNDER, ikke et interval fra–til. Som det står nu, kasseres den anden værdi, og betingelsen er stort set altid opfyldt. Til et interval af verdenshjørner findes «Kun ved passende vinduesretning».",
  f_geo_override_values_hint:"Disse to værdier gælder nu i stedet for områdets – uanset om du rører dem.",
  sec_export:"Eksportér indstillinger",
  sec_export_sub:"til fejlrapporter i forummet",
  f_export_hint:"Laver en rapport med alle indstillinger, de aktuelle sensorværdier og afskærmningsbeslutningen fra netop nu – pr. persienne og med begrundelse. Sæt teksten ind i forummet, så behøver ingen at gætte, hvad der er indstillet. Den indeholder kun Shutter Pilots egne indstillinger og navnene på de entiteter, du har valgt: ingen adgangsoplysninger og ingen placering.",
  btn_export:"Lav rapport",
  btn_export_copy:"Kopiér",
  btn_export_copied:"Kopieret ✓",
  btn_export_download:"Hent",
  tab_settings:"Indstillinger",
  f_season_all:"hele året",
  month_1:"Januar",
  month_2:"Februar",
  month_3:"Marts",
  month_4:"April",
  month_5:"Maj",
  month_6:"Juni",
  month_7:"Juli",
  month_8:"August",
  month_9:"September",
  month_10:"Oktober",
  month_11:"November",
  month_12:"December",
  sec_basics:"Grunddata",sec_basics_sub:"navn, tilstand, interval mellem kørsler",sec_calendar_sub:"helligdage, tilfældig forskydning, manuel tilsidesættelse",sec_sunprotect_sub:"solhøjde, retning, betingelser",sec_shutter_sub:"entitet, navn, automatik",sec_positions_sub:"åben, lukket, solafskærmning, frost",
  sec_schedule:"Tidsplan",
  sec_schedule_time:"efter tid",
  sec_schedule_brightness:"efter lysstyrke",
  sec_schedule_sun:"efter solposition",
  sec_calendar:"Kalender & manuel betjening",
  sec_sunprotect:"Solafskærmning",
  sec_light:"Lys",
  sec_light_sub:"tænd ved lukning",
  sec_shutter:"Persienne",
  sec_areas:"Områder",
  sec_areas_sub:"hvilket område styrer op og ned",
  sec_positions:"Positioner",
  sec_window:"Vindue & udluftning",
  sec_window_sub:"kontakter, udluftningsposition, låsesikring",
  sec_slats:"Lameller",
  sec_storm:"Vindbeskyttelse lamelgardin",sec_storm_sub:"kører op ved storm og bliver stående",f_storm_guard:"Vindbeskyttelse til dette lamelgardin",f_storm_guard_hint:"Fra: som før. Til: ved vind kører det straks til stormposition og starter ingen automatisk kørsel (tid, lysstyrke, skygge), så længe stormen varer. I hånden er alt muligt. Efter stormen ophæves kun spærringen, intet indhentes. Beskyttelsen gælder også ved slukket automatik.",f_storm_position:"Stormposition",f_storm_tilt:"Lameller ved storm",f_guard_rwind:"Vindsensor til lamelgardiner",f_guard_lockout_hint_rwind:"Efter den sidste alarm forbliver gardinet spærret så længe. Hver ny alarm starter tiden forfra.",sec_rwind:"Vindsensor til lamelgardiner",sec_rwind_sub:"adskilt fra markiserne",f_rwind_intro:"En vindhastighedssensor med egen tærskel eller en binær alarmsensor (on = storm), for eksempel fra vejrstationen. Gælder alle lamelgardiner med vindbeskyttelse uden egen sensor. Markisernes indstillinger er uændrede.",f_lock_entity:"Spærre-entitet",f_lock_entity_hint:"Så længe den er on, sender Shutter Pilot intet automatisk til dette cover, for eksempel ved vindalarm i aktuatoren eller under vinduespudsning. Manuel kørsel virker stadig. Intet indhentes bagefter; den næste planlagte kørsel gælder.",
  f_keep_position:"Lad højden være uændret",f_keep_position_on:"Højden bliver, hvor den er – kun lamellerne køres.",f_keep_tilt:"Lad lamellerne være uændrede",f_keep_tilt_on:"Lamellerne bliver, som de er – kun højden køres.",f_tilt_after_position:"Send først lamellerne, når højden er nået",f_tilt_after_position_hint:"Mange KNX-aktuatorer nulstiller vinklen efter en højdekørsel. Med denne indstilling venter Shutter Pilot, til højden er nået, og sender så vinklen. Senest efter tre minutter sendes den under alle omstændigheder.",
  btn_reorder:"Skift rækkefølge",btn_reorder_done:"Færdig",reorder_hint:"Persiennerne kører fra top til bund, med områdets forsinkelse imellem. Flyt dem med pilene; rækkefølgen gemmes efter nogle sekunder.",btn_move_up:"Op",btn_move_down:"Ned",f_guard_no_threshold:"Ingen tærskel er indtastet. Uden tærskel tæller sensoren som fare: markisen bliver indkørt.",f_guard_wrong_way:"De to værdier passer ikke sammen: den anden er frigivelsespunktet og skal ligge på den sikre side af den første. Tjek også feltet Vend betydningen: ved for lav temperatur skal det være sat.",
  sec_slats_sub:"kun persienner",
  ent_matching:"Matchende",
  ent_others:"Alle øvrige",
  ent_more:"… og {n} mere – forfin søgningen",
  clear:"Ryd",
  menu:"Menu",
  admin_only:"Konfiguration er forbeholdt administratorer.",
  f_shutter_auto:"Automatik aktiv",
  f_shutter_auto_hint:"Fra: denne rullejalousi køres ikke længere af nogen automatik – hverken efter tid, lysstyrke, solens position eller vindueskontakt. Manuelt og via knapperne på dashboardet kører den fortsat. Beregnet til en defekt rullejalousi, uden at miste indstillingerne.",
  dash_shutter_auto_off:"automatik fra",
  btn_vent:"Udluft",
  f_window_tilt_sensor:"Ekstra sensor for vippet (valgfri)",
  f_window_tilt_sensor_hint:"Kun nødvendigt hvis dit vindue har to separate enheder.",
  f_sun_cond_title:"Ekstra betingelser",
  f_sun_cond_hint:"Skygger kun når disse betingelser er opfyldt. Tom = ingen betingelse.",
  f_sun_cond_a:"Betingelse 1 (valgfri)",
  f_sun_cond_b:"Betingelse 2 (valgfri)",
  f_sun_cond_on:"Skyg over",
  f_sun_cond_off:"Ophæv under",
  f_cond_on:"Gælder fra",
  f_cond_off:"Ophæv under",
  f_cond_num_hint:"«Ophæv under» må ligge lavere end «Gælder fra» – afstanden forhindrer flakken omkring tærsklen. Tom = samme værdi.",
  f_close_cond_both_hint:"Er begge betingelser udfyldt, skal begge også være opfyldt om aftenen.",
  f_sun_cond_num_hint:"Afstanden mellem tærsklerne forhindrer svingninger. Tom = samme værdi.",
  f_sun_cond_bin_hint:"Kontakt eller binær sensor: opfyldt så længe den er aktiv – ingen grænser nødvendige.",
  f_cond_invert_label:"Vend betydningen om",
  f_cond_invert_hint:"Sæt kryds, hvis denne sensor melder det modsatte – f.eks. hvis „off” her egentlig betyder regn eller kulde.",
  filter_entity:"Søg…",no_match:"Ingen træffer",
  entity_missing:"Enhed ikke fundet – omdøbt eller utilgængelig.",
  own_entity_warn:"Dette er en kontakt eller sensor fra Shutter Pilot selv – den viser, hvad automatikken netop har besluttet. Læst som måleværdi giver det en tilbagekobling. Her hører den rigtige sensor til.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor for særlige dage (valgfri)",
  f_workday_hint:"En binær sensor, der melder „on” på normale dage. „off” bruger weekendplanen – helligdage, ferie, skiftehold og **skoleferier**. Eksempel: feriesensor „on” når der er skole; sæt „op weekend” til 09:00 og lad „ned weekend” stå tom, så bliver rullegardinet nede til klokken ni i ferien. Uden sensor tæller lørdag og søndag.",
  f_random_offset:"Tilfældig forskydning (tilstedeværelsessimulering)",
  f_random_offset_hint:"Forskyder tiderne med ± denne værdi, valgt én gang om dagen. 0 = fra.",
  f_manual_override:"Manuel position",
  f_manual_override_hint:"Hvor længe en manuelt sat position blokerer automatikken.",
  f_override_never:"Indtil næste lukning",
  f_override_daily:"Kun samme dag",
  f_override_next_action:"Automatikken har forrang",
  f_azimuth:"Kun når solen står mod vinduerne",
  f_azimuth_hint:"Skygger kun, når solen faktisk står foran vinduerne.",
  f_azimuth_preset:"Verdenshjørne",
  f_azimuth_min:"Azimut fra",
  f_azimuth_max:"Azimut til",
  compass_north:"Nord",
  compass_east:"Øst",
  compass_south:"Syd",
  compass_west:"Vest",
  f_tilt:"Styr lameller (persienne)",
  f_tilt_hint:"Indstiller lamelvinklen ud over højden.",
  f_tilt_unsupported:"Denne enhed melder ingen lamelunderstøttelse – indstillingen ignoreres.",
  f_tilt_open:"Lameller Åbne",
  f_tilt_closed:"Lameller Lukkede",
  f_tilt_sun:"Lameller solafskærmning",
  sun_prot_direction:"Vinduesretning",
  sun_azimuth:"Sol-azimut",
  sun_prot_wrong_dir:"solen står ikke mod vinduerne",
  tab_dashboard:"Dashboard",tab_areas:"Områder",tab_shutters:"Persienner",
  subtitle:"{a} områder, {s} persienner",loading:"Indlæser…",
  mode_time:"Tid",mode_brightness:"Lysstyrke",mode_sun:"Solposition",mode_none:"Ingen tidsplan",
  mode_none_hint:"Området kører hverken efter klokken, lysstyrke eller solposition – kun afskærmning og udluftning gælder. Områdets automatik skal blive ved med at være tændt. Ved afskærmningsdagens slutning åbnes der altid, ellers ville intet flytte rullegardinet igen.",
  f_needs_schedule:"Uden en styringstilstand virker dette ikke: der er ingen kørsel op eller ned at hænge sig på. Værdierne forbliver gemt.",
  shutter_s:"persienne",no_shutters:"Ingen persienner",auto:"Automatik",
  btn_up:"Op",btn_stop:"Stop",btn_down:"Ned",btn_sun:"Solbeskyttelse",
  btn_add:"Tilføj",btn_save:"Gem",btn_cancel:"Annuller",
  empty_areas:"Ingen områder konfigureret. Skift til fanen \"Områder\".",
  empty_areas_list:"Ingen områder oprettet endnu.",empty_shutters_list:"Ingen persienner oprettet endnu.",
  add_area:"Tilføj område",edit_area:"Rediger område",add_shutter:"Tilføj persienne",edit_shutter:"Rediger persienne",
  col_name:"Navn",col_id:"ID",col_mode:"Tilstand",col_shutters:"Persienner",
  col_cover:"Cover-entitet",col_area_up:"Område Op",col_area_down:"Område Ned",col_window:"Vindue",
  f_name:"Navn",f_mode:"Styringstilstand",f_drive_delay:"Forsinkelse mellem persienner (sek.)",
  f_sun_protect:"Aktivér solbeskyttelse",f_elev_thresh:"Elevationstærskel (°)",
  f_light_entity:"Lampe/kontakt ved lukning (valgfrit)",f_light_brightness:"Lampe lysstyrke (%)",
  f_time_up:"Hverdag op",f_time_down:"Hverdag ned",
  f_time_we_up:"Weekend op",f_time_we_down:"Weekend ned",
  f_sunrise_off:"Solopgang offset (min.)",f_sunset_off:"Solnedgang offset (min.)",
  sun_next_rise:"Næste solopgang",sun_next_set:"Næste solnedgang",
  sun_trigger_up:"Op kl.",sun_trigger_down:"Ned kl.",
  f_sun_cond_add:"Skriv en tilstand og tryk Enter",f_sun_cond_add_hint:"En tekstsensor melder kun sin aktuelle tilstand – tilføj de øvrige manuelt her. Store og små bogstaver er lige meget.",
  f_bound_none:"ingen grænse – tryk for at angive",f_bounds_title:"Tidligst / senest",f_bounds_hint:"Trækker det tidspunkt, der er beregnet ud fra solen, ind i et tidsvindue. For eksempel: kør efter solen, men aldrig før 07:30 og aldrig efter 09:00. Tom = ingen grænse.",f_bounds_we_hint:"Weekend – tom betyder, at hverdagsværdien gælder.",f_earliest_up:"Op tidligst",f_latest_up:"Op senest",f_earliest_down:"Ned tidligst",f_latest_down:"Ned senest",f_we_earliest_up:"WE op tidligst",f_we_latest_up:"WE op senest",f_we_earliest_down:"WE ned tidligst",f_we_latest_down:"WE ned senest",f_shutter_cond_hint:"Betingelser kun for dette vindue, f.eks. en lyssensor lige ved vinduet eller rumtemperaturen. Lad stå tomt for at bruge områdets betingelse.",sec_verify:"Kontrollér kørsler",sec_verify_sub:"til persienner der taber kommandoer",f_verify_hint:"Kontrollerer efter hver automatisk kørsel, om positionen faktisk blev nået, og gentager ellers kommandoen. Nyttigt ved radiostyrede persienner, der af og til taber en kommando.",f_verify_enabled:"Kontrollér kørsler",f_verify_after:"Kontrollér efter",f_verify_tolerance:"Tilladt afvigelse",f_verify_retries:"Gentagelser",f_verify_event_hint:"Ved endelig fejl korrigeres den gemte værdi, og hændelsen shutter_pilot_cover_failed udsendes.",sec_weather:"Vejr",sec_weather_sub:"grundlag for afskærmningsbetingelser",f_weather_entity:"Vejr-entitet",f_weather_hint:"Valgfrit. Er den angivet, henter Shutter Pilot selv dagens prognose og stiller sensorer til rådighed, som du kan vælge i betingelserne nedenfor.",f_weather_sensors_hint:"Findes som: forventet højeste og laveste temperatur samt vejrtype.",w_temp_max:"Dagens højeste",w_condition:"Dagens vejr",w_updated:"Sidst hentet",f_sun_cond_n:"Betingelse {n} (valgfri)",f_sun_cond_states:"Tilladte tilstande",f_sun_cond_states_hint:"Afskærmningen kører kun, så længe sensoren melder en af de valgte tilstande.",f_season:"Afskærmningssæson",f_season_hint:"Afskærm kun i disse måneder. Intervallet må gå hen over nytår, f.eks. oktober til marts.",sec_altclose:"Delvis lukning",sec_altclose_sub:"f.eks. kun halvt på varme aftener",f_close_cond:"Betingelse (valgfri)",f_close_cond_hint:"Er betingelsen opfyldt om aftenen, lukker persienner med en delvis position kun så langt.",f_pos_closed_alt:"Brug en delvis lukkeposition",f_pos_closed_alt_val:"Delvist lukket",f_pos_closed_alt_hint:"Gælder kun, hvis området har en lukkebetingelse, og den er opfyldt.",sec_shutter_sun:"Solbeskyttelse",sec_shutter_sun_sub:"kun nødvendigt ved en anden vinduesretning",f_geo_override:"Egen orientering for denne persienne",f_geo_override_hint:"Normalt gælder områdets værdier. Slå kun til, hvis dette vindue vender anderledes end de øvrige i området.",f_elev_min:"Solbeskyttelse fra højde (°)",
  f_elev_enabled:"Kontrollér solhøjden",
  f_elev_enabled_hint:"Fra: solhøjden spiller ingen rolle, betingelserne alene afgør. Nyttigt når en lyssensor sidder ved vinduet – den måler allerede solen.",
  f_temp_sensor:"Rumtemperatur (kun visning, valgfri)",
  f_temp_sensor_hint:"Vises på dashboard-kortet og afgør intet. Som betingelse hører en temperatursensor under «Solafskærmning» eller «Delvis lukning».",
  dash_room_temp:"Rumtemperatur",f_elev_max:"Solbeskyttelse til højde (°)",master_switch:"System aktivt",sun_prot_active:"Solbeskyttelse aktiv",sun_prot_inactive:"Solbeskyttelse inaktiv",sun_prot_range:"Højdeinterval",
  sun_prot_cond_pending:"Solhøjden passer – betingelserne er endnu ikke opfyldt",f_sun_off_hint:"Plus rykker senere, minus tidligere: −15 kører et kvarter før solopgang eller solnedgang, +15 et kvarter efter.",btn_duplicate:"Dublér",copy_suffix:"(kopi)",sun_prot_waiting:"Venter på passende solhøjde",
  f_blind_drive:"Motoren melder ingen position (blind)",f_blind_drive_hint:"Til envejsradio som Somfy RTS. Shutter Pilot regner så med den sidst sendte position.",
  f_copy_from:"Kopiér indstillinger fra",f_copy_pick:"– vælg rullegardin –",f_copy_btn:"Anvend",f_copy_hint:"Kopierer positioner, lameller, afskærmning, betingelser, områder og vinduesindstillinger. Entitet, navn og sensorer ændres ikke.",
  f_sunbound_empty:"Tom = ingen grænse. Et 0 er en grænse: kør først fra solopgang eller solnedgang, aldrig før. En negativ værdi tillader tidligere.",f_sunbound_zero:"Et 0 blokerer kørsel indtil solopgang eller solnedgang – et tomt felt betyder »ingen grænse«. For at køre tidligere: tøm feltet eller indtast en negativ værdi.",
  f_sunbound_title:"Ekstra solgrænser",f_sunbound_hint:"Forhindrer kørsel ved højlys dag, f.eks. ved tordenvejr. Tom = ingen grænse.",f_b_down_sunset:"Ned tidligst X min. før solnedgang",f_b_up_sunrise:"Op tidligst X min. før solopgang",
  f_blatest_title:"Fast tidspunkt, uden lux",f_blatest_hint:"I den mørke tid nås lux-grænsen nogle gange aldrig – vinduerne ovenfor tillader kun en kørsel, de udløser ingen. Dette tidspunkt kører uafhængigt af lysstyrken, én gang om dagen. Weekend tom = hverdagsværdi.",f_blatest_up_enabled:"Senest op kl.",f_blatest_down_enabled:"Senest ned kl.",
  f_shade_hold:"Fasthold afskærmning (min.)",f_shade_hold_hint:"En sky afslutter betingelsen med det samme. Afskærmningen bliver alligevel stående så længe. 0 = åbn straks.",
  sec_drive:"Kørselskommandoer",sec_drive_sub:"Afstand mellem to kommandoer",f_min_gap:"Mindste afstand mellem kommandoer",f_min_gap_hint:"Radiomodtagere taber kommandoer, der ankommer samtidig. Forsinkelsen pr. område hjælper ikke. Her spredes hver kommando. 0 = fra.",f_min_gap_off:"fra",
  f_frost_cond_sensor:"Tip: med en vejr-entitet angivet leverer Shutter Pilot sensoren «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Automatisk udluftning",sec_vent_sub:"Kør til udluftningsposition når betingelserne er opfyldt",f_vent_enabled:"Udluft automatisk",f_vent_hint:"Så længe alle betingelser er opfyldt, kører rullegardinerne til udluftningsposition og tilbage igen. Et åbent vindue og solafskærmning har forrang.",f_vent_cond:"Betingelse",
  sec_frost:"Frostbeskyttelse ved lukning",sec_frost_sub:"om aftenen kun lukke til frostbeskyttelsespositionen",f_frost_cond:"Betingelse (valgfri)",f_frost_cond_hint:"Når betingelsen er opfyldt, lukker rullegardiner med en frostbeskyttelsesposition (ved rullegardinet under „Positioner“) om aftenen kun så langt, så lamellerne ikke fryser fast til karmen. Alt andet kører efter planen. Vinder over delvis lukning. Skal intet køre ved frost, er det frostspærren (indstillinger og ved rullegardinet) – en separat funktion.",f_pos_closed_frost:"Angiv frostposition",f_pos_closed_frost_hint:"Efterlader en sprække, så rullegardinet ikke fryser fast.",f_pos_closed_frost_val:"Frostbeskyttelsesposition (aften)",f_sun_cond_on_below:"Tænd under",f_sun_cond_off_above:"Sluk over",f_sun_cond_num_inv_hint:"Beskyttelsen aktiveres under den første værdi og forbliver aktiv, indtil den anden overskrides.",
  sun_bound_earliest:"tidligst",sun_bound_latest:"senest",sun_jitter:"Tilstedeværelse",
  sun_elevation:"Aktuel elevation",sun_offset:"Offset",
  dash_shutter_role_up:"Kun op via dette område",
  dash_shutter_role_down:"Kun ned via dette område",
  dash_shutter_role_both:"Op og ned via dette område",
  dash_current_lux:"Aktuel",
  f_brightness_sensor:"Lyssensor",f_lux_up:"Lux op-tærskel",f_lux_down:"Lux ned-tærskel",
  f_lux_hint:"Skyderen dækker finområdet; feltet ved siden af tager enhver værdi. Udendørs sensorer melder titusinder af lux om sommeren.",
  f_lux_hold:"Mindste varighed ved tærsklen",f_lux_hold_hint:"0 = første måling kører. Ellers skal lux-værdien ligge under ned-tærsklen (eller over op-tærsklen) så mange minutter i træk. Fanger en fejlmåling fra sensoren (vejrstation genstarter, radioudfald melder 0 lx), som ellers lukker hele huset ved højlys dag. 2–3 minutter rækker.",
  f_lux_wrong_way:"Op-tærsklen hører over ned-tærsklen: op sker over den, ned under den. Ligger den lavere, gælder begge regler samtidig mellem de to værdier – og overlapper tidsrummene også, kører persiennen frem og tilbage.",
  f_w_up_from:"Hverdag op fra",f_w_up_to:"Hverdag op til",f_w_down_from:"Hverdag ned fra",f_w_down_to:"Hverdag ned til",
  f_we_up_from:"Weekend op fra",f_we_up_to:"Weekend op til",f_we_down_from:"Weekend ned fra",f_we_down_to:"Weekend ned til",
  f_cover:"Persienne / Cover",f_cover_dup:"Denne cover-enhed er allerede oprettet som “{name}”. Den samme persienne to gange, i forskellige områder, kører op og ned hvert minut.",f_window_sensor:"Vinduessensor (valgfrit)",
  f_win_open:"Vinduestilstand 'åben'",f_win_tilt:"Vinduestilstand 'vippet'",f_win_tilt_none:"Deaktiveret",
  f_win_state_now:"Kontakten melder lige nu:",f_win_state_mismatch:"En binary_sensor kan aldrig have denne tilstand – kontakten vil altid tælle som lukket. Vælg \"on\" eller \"off\".",
  f_pos_win_open:"Position ved åbent vindue",f_pos_win_tilt:"Position ved vippet vindue",f_pos_win_2state:"Position når vinduet er åbent",
  f_pos_win_tilt_2state_hint:"Din kontakt melder kun åben og lukket – den kan ikke skelne «vippet». Derfor gælder denne ene værdi for begge. Angiv en vippet tilstand ovenfor for at få to separate positioner.",
  f_lock:"Låsebeskyttelse",f_min_pos:"Minimumposition ved åben dør",
  f_area_up:"Område (Op)",f_area_down:"Område (Ned)",
  f_pos_open:"Position Åben",f_pos_closed:"Position Lukket",f_pos_sun:"Solbeskyttelsesposition",
  f_refrun:"Referencekørsel (lamelgardin)",f_refrun_hint:"Med fast mellemrum kører rullegardinet én gang om natten til de indstillede åben- og lukket-positioner og tilbage, så position og lamelvinkel ikke driver over månederne. Springes over (og gentages senere) ved automatik fra, lås, storm, privatliv eller åbent vindue. Til en prøve brug tjenesten \"Referencekørsel\".",f_refrun_days:"Interval (dage)",f_refrun_time:"Tid",f_refrun_weekday:"Ugedag",f_refrun_any:"vilkårlig",f_refrun_monthday:"Dag i måneden (0 = fra)",f_refrun_day_hint:"Med en ugedag kører den på den første passende dag, når intervallet er gået. Med en dag i måneden én gang om måneden den dag (31 = månedens sidste dag); intervallet gælder så ikke.",f_refrun_full:"Kør til de ægte endestop",f_refrun_full_hint:"I stedet for egne åben- og lukket-positioner helt op (100 %) og helt ned (0 %), omvendt ved omvendt skala.",f_open2:"Andet åbningstrin (kør helt op senere)",f_open2_hint:"Den almindelige morgenåbning forbliver som indstillet (f.eks. kun åbne lamellerne, højde uændret). Fra tidspunktet her og når betingelsen gælder, kører rullegardinet én gang om dagen til anden stilling. Kun efter en faktisk udført morgenkørsel, ikke efter håndkørsel, ved åbent vindue, privatliv eller skygning.",f_open2_time:"Tid",f_open2_entity:"Betingelse (tom = ingen)",f_open2_pos:"Position (andet trin)",f_open2_tilt:"Lameller (andet trin)",f_close2:"Andet lukketrin (senere en natstilling)",f_close2_hint:"Den almindelige aftenkørsel forbliver som indstillet (f.eks. højde 0, lameller 80). Når det er helt mørkt udenfor – eller fra tidspunktet, eller når betingelsen gælder; alt det indstillede skal gælde – kører rullegardinet én gang om natten til anden stilling. Kun efter en aftenkørsel, der faktisk nåede den almindelige lukkede position (ikke en mild aften eller i frost), og ikke efter håndkørsel, ved åbent vindue, privatliv eller lås.",f_close2_lux_entity:"Lyssensor (tom = ingen)",f_close2_lux:"Mørkt ved højst (lx)",f_close2_minutes:"Mørkt i",f_close2_time:"Tidligst fra (tom = når som helst)",f_close2_no_trigger:"Uden lyssensor, tidspunkt eller betingelse kører andet lukketrin aldrig.",f_close2_pos:"Position (andet lukketrin)",f_close2_tilt:"Lameller (andet lukketrin)",f_pos_open_frost:"Angiv en frostsikringsposition ved åbning",f_pos_open_frost_hint:"Ved frost kører rullegardinet om morgenen kun op til denne position i stedet for helt ind i kassen, hvor det kan fryse fast under sne. Samme frostbetingelse som ved lukning gælder – den fra området, der kører rullegardinet op.",f_pos_open_frost_val:"Frostsikringsposition (morgen)",f_insect:"Insektbeskyttelse (én gang om dagen kort helt op)",f_insect_hint:"Mod hvepsereder i kassen: én gang om dagen inden for tidsvinduet kører rullegardinet til det øverste endestop og straks tilbage, lameller inklusive – også fra skygning. Springes over, hvis det allerede var helt oppe den dag, og venter ved åbent vindue, privatliv, lås, storm, frost eller slukket automatik.",f_insect_from:"Tidligst fra",f_insect_to:"Senest til",f_insect_temp_entity:"Temperatursensor (tom = ingen)",f_insect_temp_min:"Først fra (°C)",f_insect_entity:"Betingelse, f.eks. ingen hjemme (tom = ingen)",f_privacy_sun:"Anden stilling, når solen står foran vinduet",f_privacy_sun_hint:"Bruger solhøjde og verdenshjørne fra dette områdes skygning. Står solen foran vinduet (blænding på tv'et), bruger privatlivet denne anden stilling og skifter tilbage, når solen går videre.",f_privacy_sun_pos:"Position med sol",f_privacy_sun_tilt:"Lameller med sol",btn_tilt_less:"Lameller −10 %",btn_tilt_more:"Lameller +10 %",
  f_insect_invert:"Vend om: kør, når betingelsen er slukket",
  f_privacy_entity:"Privatlivsentitet",f_privacy_hint:"Så længe denne entitet er tændt (badeværelse optaget, lys), står rullegardinet i privatlivspositionen. Har forrang over morgenåbning, skygning og udluftning; aftenlukningen kører videre. Bagefter kører det tilbage eller indhenter den holdte morgenåbning.",f_privacy_invert:"Vend om (aktiv når slukket)",f_privacy_pos:"Privatlivsposition",f_privacy_tilt:"Privatlivslameller",
  f_privacy2_entity:"Anden privatlivsentitet (har forrang)",f_privacy2_hint:"Valgfri, fx bad eller brus. Så længe den er tændt, gælder denne position i stedet for den første. Slukkes den, mens den første stadig er tændt, gælder den første igen.",f_privacy2_pos:"Position for andet trin",f_privacy2_tilt:"Lameller for andet trin",
  f_sp_lvl_title:"Skyggeniveauer",f_sp_lvl_hint:"Op til tre niveauer over den normale skygning, hver med sin egen betingelse (fx lysstyrke 2.000 / 4.000 / 6.000 lx). Det højeste gældende niveau vinder, også over den anden position. Position og lameller sættes pr. rullegardin; et niveau uden værdi springes over.",f_sp_lvl_cond:"Betingelse niveau",f_sp_lvl_hold:"Holdetid for niveauer (min.)",f_shade_pause:"Pause efter håndkørsel",f_shade_pause_hint:"Ændrer du højde eller lameller med hånden, mens solen står foran vinduet, lader skygningen dette rullegardin være, til solen forlader vinduet (retning, højde, periode, tidsvindue). En betingelse, der falder væk, som en sky, afslutter ikke pausen. Aftenkørslen kommer alligevel.",f_shade_pause_max:"Længste pause (0 = indtil solen er væk)",f_sp_lvl_hold_hint:"Falder betingelsen for et højere niveau væk, bliver rullegardinet så længe, før det går til det lavere (skyer). 0 = straks.",f_pos_lvl:"Skyggeniveau",f_pos_lvl_hint:"Kører til niveauet, så snart betingelsen i området gælder. Et niveau uden værdi springes over.",f_pos_lvl_val:"Position for dette niveau",f_tilt_lvl:"Lameller for dette niveau",
  f_tilt_hand:"Registrer manuel justering af lameller",f_tilt_hand_hint:"Ændres kun lamelvinklen i hånden (højden uændret), tæller det som en manuel kørsel: ventende indhentninger og vinduescyklussen droppes, og områdets tilsidesættelse gælder. I 15 s efter enhver højdekørsel registreres intet, fordi nogle aktuatorer kortvarigt melder forkerte vinkler. Fra: vinkelændringer ignoreres som før.",
  f_lock_replay:"Indhent tilbagekørslen efter låsen",f_lock_replay_hint:"Holder låseentiteten tilbagekørslen tilbage, når vinduet lukkes (fx en aktuator, der låser sig selv ved åben dør), kører rullegardinet tilbage til den gemte højde, så snart låsen slutter, og vinduet er lukket. Fra: det bliver stående.",
  f_window_react:"Kør til udluftningsposition, når vinduet åbnes",f_window_react_hint:"Til: Når vinduet åbnes eller vippes, kører rullegardinet til positionen ovenfor og tilbage efter lukning. Fra: Kontakten flytter intet, den holder kun automatiske kørsler tilbage, mens vinduet er åbent (med indhentning). Nyttigt til døre og persienner.",f_drive_after_up:"Indhent også åbning",f_drive_after_up_hint:"Hvis en åbnekørsel (tid eller lysstyrke) er forfalden, men vinduet er åbent eller på klem, udføres den efter lukning inklusive lamelvinkel. Nyttigt når åben og lukket har samme position (lamelgardin). Uafhængig af indhentningsvalget ovenfor.",
  f_drive_after:"Indhent hvis vindue åbent eller på klem",f_drive_after_hint:"Er vinduet åbent eller vippet, når rullegardinet skal lukke, venter kørslen og udføres, så snart vinduet er lukket. Indtil da bliver rullegardinet stående – medmindre næste afkrydsning („kør allerede til udluftningsposition“) er sat.",
  f_win_debounce:"Forsinkelse ved lukning (sek.)",f_win_debounce_hint:"Hvor længe «lukket» skal holde, før rullegardinet kører tilbage. 0 = med det samme.",
  f_win_open_delay:"Forsinkelse ved åbning (sek.)",f_win_open_delay_hint:"Nogle sensorer melder «vippet» og «åben» efter hinanden. Hvor længe tilstanden skal holde, før rullegardinet kører; derefter aflæses kontakten igen, og rullegardinet kører én gang. 0 = med det samme.",
  f_win_keep_open:"Hold åben før åbning (min)",f_win_keep_open_hint:"Hvis den planlagte åbning ligger inden for dette tidsrum, bliver rullegardinet oppe, når vinduet lukkes. Gælder ikke i lysstyrketilstand eller ved spærret åbning. 0 = fra.",
  f_win_close_delay:"Forsink returkørslen efter lukning (min)",f_win_close_delay_hint:"Hvor længe rullegardinet venter, efter at vindue eller dør er lukket, før det kører tilbage – oven i forsinkelsen ovenfor. Tænkt til terrassedøren om vinteren: gå ud, luk døren, uden at blive lukket ude. Åbnes døren igen, starter ventetiden forfra. 0 = fra.",
  mode_label:"Visning",mode_simple:"Enkel",mode_expert:"Ekspert",mode_simple_hint:"Viser kun tidsplan, positioner og vindueskontakt. Det, du allerede bruger, forbliver synligt.",mode_expert_hint:"Viser alle funktioner.",mode_badge:"Ekspert",mode_hidden:"Enkel visning: der er {n} flere indstillinger i ekspertvisningen.",mode_show_all:"Vis alle",wiz_title:"Velkommen til Shutter Pilot",wiz_intro:"Tre trin til den første automatik. Alt kan ændres senere.",wiz_area_title:"Hvilket område?",wiz_area_hint:"Et område samler rullegardiner, der kører sammen – for eksempel en etage eller hele huset.",wiz_area_new:"Nyt område",wiz_area_default:"Opholdsområde",wiz_mode_title:"Hvad skal der styres efter?",wiz_covers_title:"Hvilke rullegardiner hører til?",wiz_covers_none:"Der blev ikke fundet noget rullegardin i Home Assistant.",wiz_need_name:"Angiv et navn.",wiz_need_cover:"Vælg mindst ét rullegardin.",wiz_need_sensor:"Vælg en lysstyrkesensor.",wiz_back:"Tilbage",wiz_next:"Næste",wiz_finish:"Opsæt",wiz_skip:"Spring over",wiz_start:"Guidet opsætning",wiz_done_hint:"Flere områder og rullegardiner tilføjer du i fanerne ovenfor. Ekspertvisningen viser flere funktioner.",
  sec_cold:"Frostspærre til rullegardiner",sec_cold_sub:"stopper automatisk kørsel, mens det fryser",f_cold_intro:"Én udendørstemperatursensor til alle rullegardiner med frostspærre sat. Under den første værdi spærrer den, over den anden slipper den. En svigtende sensor starter ingen spærre og afslutter heller ingen igangværende.",guard_reason_cold:"Frostspærre",f_guard_cold:"Udendørstemperatur (frostspærre)",f_guard_lockout_hint_cold:"Efter frosten bliver spærren stående så længe. 0 = slip med det samme, grænserne rækker som regel.",f_cold_catch_up:"Indhent efter frosten",f_cold_catch_up_hint:"Når spærren slutter, kører rullegardinet derhen, hvor tidsplanen vil have det nu (fx åbent om morgenen). Der indhentes intet, hvis du har kørt det i hånden imens, et vindue er åbent, eller automatikken er slået fra.",sec_frostlock:"Spærringer",sec_frostlock_sub:"stopper automatisk kørsel",f_frost_lock:"Frostspærre til dette rullegardin",f_frost_lock_hint:"Fra: som før. Til: så længe det fryser (Indstillinger → Frostspærre til rullegardiner) starter Shutter Pilot ingen kørsel af sig selv for dette rullegardin – hverken tidsplan, skygning, udluftning, vinduskontakt, privatliv, anden åbning eller referencekørsel. Eneste undtagelse: positionen i frost, som køres til, når frosten sætter ind (kun med automatik til og lukket vindue). I hånden og via tjenesterne er alt muligt.",f_frost_lock_pos_on:"Kør til en position i frost",f_frost_lock_position:"Position i frost",f_frost_lock_tilt_on:"Indstil lamellerne i frost",f_frost_lock_tilt:"Lameller i frost",f_guard_no_threshold_cold:"Der er ikke angivet nogen grænse. Uden „Spær under” spærrer frostspærren aldrig.",f_guard_wrong_way_cold:"De to værdier passer ikke sammen: „Slip over” skal være lig med eller højere end „Spær under”, ellers ignoreres den.",f_guard_bin_hint_cold:"„on” betyder frost – frostspærren gælder, så længe sensoren melder „on”.",f_guard_states_hint_cold:"Melder sensoren en af disse tilstande, gælder det som frost, og frostspærren er aktiv.",f_guard_lockout_cold:"Spærretid efter frostens ophør",f_cold_high_warn:"„Spær under {x}” er usædvanligt højt – rullegardinerne ville ofte stå stille.",f_frost_lock_no_sensor:"Der er endnu ikke valgt nogen temperatursensor til frostspærren i indstillingerne – den er uden virkning.",
  pick_entity:"Vælg entitet…",confirm_del_area:"Slet område \"{id}\"?",confirm_del_shutter:"Slet persienne?",
  /* Markisen */
  tab_awnings:"Markiser",
  f_shade_from:"Skygge tidligst fra",
  f_shade_to:"Skygge kun indtil",
  f_shade_hours_hint:"Hver grænse er valgfri for sig. Højde, retning og betingelser beskriver solen – dette beskriver husstanden: „i ferien først skygge fra ni“. Et vindue hen over midnat findes ikke.",
  f_shade_hours_shutter_hint:"Tom betyder: områdets værdi gælder. Tænkt til det ene værelse, der skal have en anden regel.",
  f_guard_global_only:"Regn- og frostbeskyttelse gælder hele huset og står under indstillinger.",
  f_copy_pick_awning:"– vælg en markise –",
  f_copy_hint_awning:"Kopierer positioner, udkørsel, skygge, betingelser, skyggeområdet og vind- og regnbeskyttelsen. Entitet og navn forbliver uændret.",
  add_awning:"Tilføj markise",
  edit_awning:"Rediger markise",
  empty_awnings_list:"Ingen markise oprettet endnu.",
  col_area_shade:"Skyggeområde",
  col_guard:"Beskyttelse",
  guard_free:"fri",
  guard_barred:"spærret",
  guard_release_in:"frigives om {min} min",
  guard_reason_wind:"Vind",
  guard_reason_rain:"Regn",
  guard_reason_ice:"Frost",
  guard_lockout_running:"spærretid kører",
  guard_sensor_dead:"sensoren melder intet",
  sec_awning:"Markise",
  sec_awning_sub:"Entitet, navn og skyggeområde",
  sec_awning_pos:"Udkørsel",
  sec_awning_pos_sub:"Hvilestilling, skygge og solfølgning",
  sec_awning_guard:"Vind- og regnbeskyttelse",
  sec_awning_guard_sub:"Egne sensorer i stedet for de globale",
  sec_awning_dusk:"Kør ind i skumringen",
  sec_awning_dusk_sub:"Uden automatisk genudkørsel",
  f_awning_dusk_cond:"Skumringssensor",
  f_awning_dusk_hint:"Kører ind én gang, når betingelsen er opfyldt, og kører aldrig automatisk ud igen – at køre ud er stadig solafskærmningens opgave (hvis aktiveret) eller en manuel handling. Uden sensor sker der ingenting.",
  sec_awning_sun:"Skygge",
  sec_awning_sun_sub:"Solens position og betingelser",
  sec_guard:"Vind- og regnbeskyttelse for markiser",
  sec_guard_sub:"Gælder alle markiser uden egen sensor",
  sec_guard_none:"Endnu ingen markise eller ovenlysvindue – virker først, når du tilføjer en",
  f_cover_awning:"Markise-entitet",
  f_cover_is_shutter:"„{name}” er allerede oprettet som rullegardin. Konvertering gør den til en markise – vindues-, lamel- og lukkeindstillinger fjernes.",
  f_convert_to_awning:"Konverter til markise",
  f_awning_auto:"Automatik for denne markise",
  f_awning_auto_hint:"Fra betyder ingen skygge. Vind- og regnbeskyttelsen gælder fortsat.",
  f_area_shade:"Skyggeområde",
  f_area_shade_hint:"Dette område leverer solhøjde, vinduesretning, betingelser og holdetid. En markise kører ikke med i nogen tidsplan.",
  f_pos_retracted:"Hvilestilling (kørt ind)",
  f_pos_retracted_hint:"Hvor markisen kører hen, når der ikke er brug for skygge – som regel 0 %.",
  f_pos_extended:"Skygge (kørt ud)",
  f_pos_extended_hint:"Hvor langt den kører ud for at skygge. Motorer uden positionsmelding kører kun helt ind eller helt ud.",
  f_track:"Kør længere ud, når solen falder",
  f_track_hint:"Står solen højt, er lidt udfald nok; falder den, kræver samme areal mere. To støttepunkter med en ret linje imellem.",
  f_track_high_elev:"Solen står højt ved",
  f_track_high_pos:"… kør så ud til",
  f_track_low_elev:"Solen står lavt ved",
  f_track_low_pos:"… kør så ud til",
  f_track_step:"Mindste ændring",
  f_track_step_hint:"Mindre ændringer køres ikke – ellers kører motoren et par procent hvert minut.",
  f_guard_intro:"Over tærsklen betyder: kør ind straks, og kør ikke ud igen. Uden sensor er der ingen beskyttelse; med en sensor, der intet melder, bliver markisen inde.",
  f_guard_ignores_switches:"⚠️ Beskyttelsen gælder også med hovedafbryderen og automatikken slået fra. Den kan kun slås fra ved at fjerne sensoren.",
  f_guard_wind:"Vindsensor",
  f_guard_rain:"Regnsensor",
  f_guard_ice:"Temperatursensor (frost)",
  f_guard_inherits:"Lad stå tom: så gælder sensoren fra indstillingerne.",
  f_guard_on_above:"Kør ind over",
  f_guard_off_below:"Frigiv igen under",
  f_guard_on_below:"Spær under",
  f_guard_off_above:"Frigiv igen over",
  f_guard_hyst_hint:"De to værdier er et tilkoblingspunkt og et frigivelsespunkt bagved, ikke et interval. Uden afstand skifter beskyttelsen hele tiden frem og tilbage ved tærsklen.",
  f_guard_bin_hint:"„on” tæller som fare – markisen kører ind.",
  dash_all_title:"Alle områder",
  dash_sunrise:"Solopgang",
  dash_sunset:"Solnedgang",
  dash_temp_max:"Højeste i dag",
  dash_condition:"Vejr i dag",
  dash_auto_all_on:"Automatik alt til",
  dash_auto_all_off:"Automatik alt fra",
  dash_prot_all_on:"Solafskærmning alt til",
  dash_prot_all_off:"Solafskærmning alt fra",
  f_my_position:"„My“-position (knap eller script)",
  f_my_position_hint:"Kun til motorer uden positionsmelding. Somfy RTS og slægtninge kender én indlært mellemstilling; uden den bliver enhver mellemposition til et endestop.",
  f_my_position_pct:"Hvilken position svarer „My“ til",
  f_my_position_pct_hint:"Afviger en kørsel højst 15 %, trykkes denne knap i stedet for at sende en position.",
  f_guard_states_hint:"De valgte tilstande tæller som fare – markisen kører ind og bliver inde.",
  f_vent_while_open:"Kør til udluftningsposition, mens vinduet er åbent eller på klem",
  f_vent_while_open_hint:"Uden dette flueben bliver rullegardinet stående, så længe vinduet er åbent eller på klem. Med det kører det til positionen for „åbent“ eller „på klem“, så langt som udelukkelsesbeskyttelsen tillader; den fulde kørsel forbliver planlagt.",
  f_guard_lockout:"Spærretid efter sidste overskridelse",
  f_guard_lockout_hint_wind:"Et vindstød er ovre på tyve sekunder, men markisen må alligevel ikke straks ud igen. Hver ny overskridelse starter tiden forfra.",
  f_guard_lockout_hint_rain:"Efter den sidste dråbe er dugen stadig våd. Denne tid holder markisen inde, til den kan tørre. Hver ny byge starter den forfra.",
  f_guard_lockout_hint_ice:"Frost kommer ikke i stød – tærsklen alene er som regel nok, derfor er standarden 0. Sæt kun en tid, hvis markisen skal vente efter optøning.",
  f_shade_release_opens:"Åbn igen, når afskærmningsdagen slutter",
  f_shade_release_opens_hint:"Falder solen under det indstillede område, bliver rullegardinet ellers stående i afskærmningshøjde, indtil aftenplanen lukker det. I soltilstand er det minutter, i lysstyrke- og tidstilstand kan det være timer. Sat flueben kører det op med det samme.",
  f_shade_only_when_open:"Afskærm kun det, der allerede er åbent",
  f_shade_only_when_open_hint:"Afskærmning og åbning er den samme kørselsordre med et andet tal: et endnu lukket rullegardin køres derfor op i afskærmningshøjde. Med flueben bliver det nede, til det er åbnet normalt.",
  f_sp_alt_title:"Anden afskærmningsposition",
  f_sp_alt_hint:"Så længe denne betingelse gælder, kører rullegardiner med en anden afskærmningsposition derhen i stedet for den normale. Tænkt til «dybere når det er varmt» – en kontakt, en tidsplan eller en temperatur er nok. Selve positionen står ved rullegardinet.",
  f_sp_alt_cond:"Betingelse (valgfri)",
  f_pos_sun_alt:"Angiv en anden afskærmningsposition",
  f_pos_sun_alt_hint:"Køres, så længe områdets betingelse «anden afskærmningsposition» gælder. Uden den betingelse har den ingen virkning.",
  f_pos_sun_alt_val:"Position ved anden afskærmning",
  f_pos_sun_entity:"Afskærmningsposition fra en entitet (valgfri)",
  f_pos_sun_entity_hint:"Et tal fra 0 til 100 fra en hjælper eller en skabelon. Vinder over begge faste positioner og virker straks, også mens der afskærmes. En ulæselig værdi eller en uden for 0–100 lader den indstillede position gælde.",
  f_shading_enabled:"Deltager i afskærmningen",
  f_shading_enabled_hint:"Fjerner du fluebenet, tages kun dette rullegardin ud af afskærmningen – tidsplan, udluftning og vindueskontakt kører videre. Automatikkontakten ved rullegardinet stopper derimod alt, også åbningen om morgenen.",
  sec_noup:"Forhindr åbning",
  sec_noup_sub:"weekend, ferie, fridage",
  f_noup_intro:"Vedrører kun den automatiske åbning. Lukning og afskærmning kører videre – ellers stod huset åbent hele aftenen.",
  f_sun_by_elev:"Kør efter solhøjde i stedet for forskydning",f_sun_by_elev_hint:"Der køres, når solen når den indstillede højde. 0° er cirka solopgang/-nedgang, -6° slutningen af den borgerlige tusmørke. Tidsgrænser og tilfældig forskydning gælder stadig. Nås højden aldrig, bruges solopgang/-nedgang med forskydning.",f_sun_up_elev:"Op ved solhøjde",f_sun_down_elev:"Ned ved solhøjde",f_no_up_catch_up:"Indhent en forhindret åbning",f_no_up_catch_up_hint:"Har betingelsen forhindret åbningen, og ophører den mens det stadig er dag, åbnes der én gang. Efter genstart eller gem indhentes intet.",f_shade_needs_sensors:"Ingen afskærmning uden sensorværdi",f_shade_needs_sensors_hint:"Leverer en betingelsessensor intet, starter afskærmningen ikke. En igangværende fortsætter. Uden flueben ignoreres sensoren.",f_we_no_up:"Åbn aldrig i weekenden",
  f_we_no_up_hint:"At sove længe frem for at stå senere op. Er der sat en sensor for særlige dage ovenfor, bestemmer den – det dækker helligdage, skoleferier og skifteholdsarbejde, og den, der arbejder om lørdagen, kan gøre lørdag til arbejdsdag.",
  f_no_up_cond:"Betingelse \\u201eåbn ikke\\u201d",
  f_no_up_hint:"Så længe den gælder, bliver rullegardinet nede om morgenen. Passer til en ferie- eller fridagshjælper (til/fra), en tidsplanhjælper eller en valgliste. Ikke angivet eller ulæselig sensor betyder: kør.",
  f_window_sensor_2:"Anden vindueskontakt (valgfri)",
  f_window_sensor_2_hint:"Til todelte vinduer med én kontakt pr. ramme. Begge læses sammen: vinduet er åbent, så snart en af dem melder det. De samme tilstande som ovenfor gælder.",
  sun_prot_switched_off:"Afskærmning slået fra",
  f_guard_grace:"Nådetid ved død sensor",
  f_guard_grace_hint:"Udkørsel er spærret fra første sekund. Først efter denne tid køres en udkørt markise også ind – en sensor, der falder ud ved genstart, skal ikke trække hele huset ind.",
  f_awning_cond_hint:"Betingelser på markisen erstatter områdets – tom betyder, at områdets værdi gælder.",
  btn_extend:"Kør ud",
  btn_retract:"Kør ind",
  btn_extend_barred:"Spærret – vind- eller regnbeskyttelse aktiv",
},
sv:{
  wiz_again:"Skapa område med assistenten",wiz_intro_again:"I tre steg: område, tider, rullgardiner. Rullgardiner som redan är inställda erbjuds inte.",wiz_covers_all_done:"Alla rullgardiner från Home Assistant är redan inställda.",
  f_no_down_latest:"Stäng senast kl.",f_no_down_latest_hint:"Då stänger området ändå, även om villkoret fortfarande gäller – om en närvarosensor hänger sig eller någon somnar i soffan. Efter midnatt går (t.ex. 00:30). Tomt: ingen gräns.",
  sec_nodown:"Stäng inte än",sec_nodown_sub:"Närvaro, tv – kvällskörningen väntar",f_no_down_cond:"Stäng inte så länge",f_no_down_hint:"Så länge detta gäller väntar kvällskörningen för området, t.ex. en närvarosensor i vardagsrummet. Efteråt körs den i efterhand, så länge natten pågår. Gäller tid, sol och ljusstyrka; manuella körningar och tjänster är fria. Inte angivet eller oläsbar sensor betyder: stäng.",f_no_down_delay:"Eftertid",f_no_down_delay_hint:"Så länge måste villkoret vara över innan det stängs – t.ex. fem minuter tomt rum. Kommer någon tillbaka börjar tiden om.",
  f_window_none:"Utan fönsterkontakt finns inga fönsterinställningar här. Välj en kontakt ovan för att ställa in vädringsläge, utelåsningsskydd och efterkörning.",f_privacy_tv:"En tv (media_player) fungerar också: spelar, paus och inaktiv räknas som på.",f_privacy_keep_hint:"Mot bländning på tv:n: utan sol står rullgardinen kvar. Först när solen står framför fönstret kör den till solläget och sedan tillbaka.",f_notify_add:"+ Lägg till mottagare",f_copy_pick_area:"– välj område –",f_copy_hint_area:"Kopierar läge, tider, avskärmning, villkor och alla övriga inställningar. Namn, ID och följeljuset ändras inte; vilka rullgardiner som hör till området ändras inte.",
  f_emg_autoreset:"Kvittera automatiskt",f_emg_autoreset_hint:"Så fort alla utlösare är tillbaka till normalt kvitteras nödöppningen av sig själv. Gäller bara om detektorer utlöste den – den som utlöste den via tjänst, brytare eller panel kvitterar också själv. En detektor som fallit bort räknas inte som återställd.",f_emg_entities_hint:"För manuell kvittering finns brytaren ”Shutter Pilot Notfallöffnung ausgelöst” och knappen ”Shutter Pilot Notfallöffnung quittieren”. Båda kan läggas på en dashboard.",
  sec_notify:"Aviseringar",sec_notify_sub:"meddelanden till telefonen, t.ex. via Companion-appen",f_notify_intro:"Shutter Pilot skickar ett meddelande när något går fel. Mottagare är aviseringstjänster i Home Assistant; för Companion-appen heter de notify.mobile_app_….",f_notify_enabled:"Skicka aviseringar",f_notify_enabled_hint:"Gäller direkt, utan att spara. Finns även som brytaren switch.shutter_pilot_benachrichtigungen för instrumentpaneler och automationer.",f_notify_targets:"Mottagare",f_notify_none:"Ingen aviseringstjänst hittades. Installera Companion-appen på telefonen och logga in den i Home Assistant.",f_notify_occasions:"Tillfällen",f_notify_failed:"Körning misslyckades",f_notify_failed_hint:"Kräver ”Kontrollera körningar” och en rullgardin som rapporterar sin position. En motor utan positionsåterkoppling kan inte rapportera ett fel.",f_notify_weather:"Skyddskörning vid vind, regn eller frost",f_notify_emergency:"Nödöppning",f_notify_sensor:"Skyddssensorn ger inget värde",f_notify_quiet_from:"Tyst från",f_notify_quiet_to:"Tyst till",f_notify_quiet_hint:"Under denna tid skickas inget, utom vid nödöppning. Tomt = ingen tyst tid.",f_notify_throttle:"Högst ett meddelande per rullgardin och tillfälle i timmen.",btn_notify_test:"Skicka testmeddelande",notify_test_sent:"Skickat till {n} mottagare.",notify_test_none:"Inget skickat – välj först en mottagare.",
  sec_advent:"Adventstid",sec_advent_sub:"På kvällen delvis, senare helt stängd – för fönsterdekorationen",f_advent_intro:"Från första advent till trettondagen kör de deltagande rullgardinerna på kvällen bara till sin adventsposition (eller inte alls) och stänger helt först senare. Frostskydd går före; en manuell körning på kvällen gäller till morgonen.",f_advent_enable:"Adventstid för detta område",f_advent_from:"Start (DD.MM.)",f_advent_first:"tomt = första advent",f_advent_to:"Slut (DD.MM.)",f_advent_evening:"På kvällen",f_advent_ev_pos:"kör rullgardinerna till sin adventsposition",f_advent_ev_stay:"kör inte, låt stå öppen",f_advent_time:"Stäng helt kl.",f_advent_time_we:"Stäng helt på helgen kl. (tomt = som på vardagar)",f_advent_entity:"Eller stäng helt direkt när denna entitet är på",f_advent_invert:"Invertera: stäng när den slocknar (t.ex. ljusslinga)",f_advent_no_trigger:"Utan tid och utan entitet står rullgardinerna hela natten i adventspositionen.",f_advent_shutters_hint:"Vilka rullgardiner som deltar och hur långt de kör på kvällen ställs in på rullgardinen.",f_advent_shutter:"Deltar i adventstiden",f_advent_shutter_hint:"På kvällen bara till adventspositionen, helt stängd vid områdets tid.",f_advent_area_off:"Adventstiden är inte påslagen i stängningsområdet – inget händer.",f_advent_pos:"Adventsposition",f_advent_tilt:"Lameller i adventspositionen",f_md_invalid:"Ange som DD.MM., t.ex. 06.01.",dash_advent_late:"helt stängd kl.",dash_advent_trigger:"eller via",dash_advent_done:"nu helt stängd",
  sec_emergency:"Nödöppning",sec_emergency_sub:"ett larm öppnar alla persienner",f_emg_intro:"Rapporterar en av dessa utlösare (t.ex. en brandvarnare) ”on” öppnar Shutter Pilot genast alla persienner – även de som stängts för hand – och startar ingen automatisk körning för dem förrän du kvitterar. För hand går allt. Markiser och takfönster deltar inte. Det ersätter inte en certifierad brandskyddslösning.",f_emg_entity:"Utlösare {n}",f_emg_resume:"Ta över automatiken igen efter kvittering",f_emg_resume_hint:"Av: Efter kvittering hämtas inget in, nästa planerade körning gäller. På: Persiennerna åker dit automatiken vill ha dem nu (som tjänsten ”Ta över automatiken igen”).",btn_emg_test:"Testa nödöppning nu",f_emg_test_hint:"Utlöser nödöppningen på riktigt: alla persienner åker upp. Kvittera efteråt i huvudet. Gäller de sparade inställningarna – spara först.",f_emg_test_confirm:"Alla persienner öppnas nu på riktigt. Fortsätta?",emg_banner_title:"Nödöppning aktiv",emg_banner_since:"sedan {t} – persiensernas automatik är stoppad",emg_banner_trigger:"Utlöst av: {s}",emg_btn_reset:"Kvittera",emg_reset_blocked:"En utlösare rapporterar fortfarande: {s}. Kvittera ändå?",f_emg_ignore:"Ignorera nödöppning",f_emg_ignore_hint:"Av (standard): Vid nödöppning åker denna persienn upp och dess automatik vilar. På: Den följer sin automatik som om ingen nödsituation fanns.",
  f_copy_pick_window:"– välj takfönster –",
  f_copy_hint_window:"Kopierar lägen, villkor, området och regn-, vind- och frostskyddet. Entitet och namn lämnas orörda.",
  tab_windows:"Takfönster",
  add_window:"Lägg till takfönster",
  edit_window:"Redigera takfönster",
  empty_windows_list:"Inget takfönster är skapat än.",
  f_cover_window:"Fönsterentitet",
  sec_window:"Grunddata",
  sec_window_sub:"Entitet, namn, område",
  sec_window_pos:"Lägen",
  sec_window_pos_sub:"stängt, vädringsglipa, helt öppet",
  f_pos_window_closed:"Stängt",
  f_pos_window_closed_hint:"Det säkra läget. Dit kör skyddet vid regn, vind eller frost.",
  f_pos_window_vent:"Vädringsglipa",
  f_pos_window_vent_hint:"Hur långt fönstret öppnar så länge områdets villkor gäller.",
  f_pos_window_open:"Helt öppet",
  f_pos_window_open_hint:"Endast för den manuella öppna-knappen. Automatiken kör vädringsglipan.",
  f_window_auto:"Automatik för detta takfönster",
  f_window_auto_hint:"Av betyder endast manuellt. Skyddet gäller ändå.",
  sec_window_guard:"Regn-, vind- och frostskydd",
  sec_window_guard_sub:"stänger fönstret när det behövs",
  f_window_guard_intro:"Skyddet stänger fönstret direkt och håller det stängt under den inställda spärrtiden. Sensorerna finns under Inställningar; endast vinden kan anges per fönster.",
  f_window_safety_hint:"⚠️ Lita inte enbart på detta: mellan första droppen och det stängda fönstret finns väderstationen, Home Assistant och motorns gångtid. En regnsensor på själva fönstret stänger utan den kedjan.",
  sec_window_sun:"När det öppnas",
  sec_window_sun_sub:"Villkor, tidsfönster",
  f_window_cond_hint:"Utan villkor öppnas fönstret aldrig av sig självt. Innetemperaturen är det vanliga; solens höjd och riktning kan stängas av.",
  f_convert_to_window:"Ta över som takfönster",
  f_sun_cond_wrong_way:"De två värdena står omvänt. Det här är en påslagspunkt med en frigöringspunkt UNDER, inte ett intervall från–till. Som det står nu kastas det andra värdet och villkoret är uppfyllt praktiskt taget hela tiden. För ett intervall av väderstreck finns «Endast vid passande fönsterriktning».",
  f_geo_override_values_hint:"De här två värdena gäller nu i stället för områdets – vare sig du rör dem eller inte.",
  sec_export:"Exportera inställningar",
  sec_export_sub:"för felrapporter i forumet",
  f_export_hint:"Skapar en rapport med alla inställningar, sensorernas nuvarande värden och solskyddsbeslutet från just nu – per persienn och med motivering. Klistra in texten i forumet, så behöver ingen gissa vad som är inställt. Den innehåller bara Shutter Pilots egna inställningar och namnen på de entiteter du valt: inga inloggningsuppgifter och ingen plats.",
  btn_export:"Skapa rapport",
  btn_export_copy:"Kopiera",
  btn_export_copied:"Kopierat ✓",
  btn_export_download:"Ladda ner",
  tab_settings:"Inställningar",
  f_season_all:"hela året",
  month_1:"Januari",
  month_2:"Februari",
  month_3:"Mars",
  month_4:"April",
  month_5:"Maj",
  month_6:"Juni",
  month_7:"Juli",
  month_8:"Augusti",
  month_9:"September",
  month_10:"Oktober",
  month_11:"November",
  month_12:"December",
  sec_basics:"Grunduppgifter",sec_basics_sub:"namn, läge, intervall mellan körningar",sec_calendar_sub:"helgdagar, slumpmässig spridning, manuell åsidosättning",sec_sunprotect_sub:"solhöjd, riktning, villkor",sec_shutter_sub:"entitet, namn, automatik",sec_positions_sub:"öppet, stängt, solskydd, frost",
  sec_schedule:"Schema",
  sec_schedule_time:"efter tid",
  sec_schedule_brightness:"efter ljusstyrka",
  sec_schedule_sun:"efter solposition",
  sec_calendar:"Kalender & manuell styrning",
  sec_sunprotect:"Solskydd",
  sec_light:"Ljus",
  sec_light_sub:"tänd vid stängning",
  sec_shutter:"Persienn",
  sec_areas:"Områden",
  sec_areas_sub:"vilket område styr upp och ner",
  sec_positions:"Positioner",
  sec_window:"Fönster & vädring",
  sec_window_sub:"kontakter, vädringsläge, utelåsningsskydd",
  sec_slats:"Lameller",
  sec_storm:"Vindskydd persienn",sec_storm_sub:"åker upp vid storm och står still",f_storm_guard:"Vindskydd för denna persienn",f_storm_guard_hint:"Av: som förut. På: vid vind kör den direkt till stormläget och startar ingen automatisk körning (tid, ljusstyrka, solskydd) så länge stormen varar. För hand går allt. Efter stormen hävs bara spärren, inget hämtas in. Skyddet gäller även med avstängd automatik.",f_storm_position:"Stormläge",f_storm_tilt:"Lameller vid storm",f_guard_rwind:"Vindsensor för persienner",f_guard_lockout_hint_rwind:"Efter det senaste larmet förblir persiennen spärrad så länge. Varje nytt larm startar tiden om.",sec_rwind:"Vindsensor för persienner",sec_rwind_sub:"skilt från markiserna",f_rwind_intro:"En vindhastighetssensor med eget tröskelvärde eller en binär larmsensor (on = storm), till exempel från väderstationen. Gäller alla persienner med vindskydd utan egen sensor. Markisernas inställningar är oförändrade.",f_lock_entity:"Spärr-entitet",f_lock_entity_hint:"Så länge den är on skickar Shutter Pilot inget automatiskt till denna cover, till exempel vid vindlarm i ställdonet eller under fönsterputsning. Manuell körning fungerar. Inget hämtas in efteråt; nästa planerade körning gäller.",
  f_keep_position:"Lämna höjden oförändrad",f_keep_position_on:"Höjden förblir där den är – bara lamellerna körs.",f_keep_tilt:"Lämna lamellerna oförändrade",f_keep_tilt_on:"Lamellerna förblir som de är – bara höjden körs.",f_tilt_after_position:"Skicka lamellerna först när höjden är nådd",f_tilt_after_position_hint:"Många KNX-ställdon nollställer vinkeln efter en höjdkörning. Med det här valet väntar Shutter Pilot tills höjden är nådd och skickar sedan vinkeln. Senast efter tre minuter skickas den i alla fall.",
  btn_reorder:"Ändra ordning",btn_reorder_done:"Klar",reorder_hint:"Persiennerna kör uppifrån och ned, med områdets fördröjning emellan. Flytta dem med pilarna; ordningen sparas efter några sekunder.",btn_move_up:"Upp",btn_move_down:"Ned",f_guard_no_threshold:"Inget tröskelvärde är angivet. Utan tröskel räknas sensorn som fara: markisen förblir inkörd.",f_guard_wrong_way:"De två värdena passar inte ihop: det andra är frigivningspunkten och måste ligga på den säkra sidan av det första. Kontrollera också rutan Vänd betydelsen: vid för låg temperatur måste den vara ikryssad.",
  sec_slats_sub:"endast persienner",
  ent_matching:"Matchande",
  ent_others:"Alla övriga",
  ent_more:"… och {n} till – förfina sökningen",
  clear:"Rensa",
  menu:"Meny",
  admin_only:"Konfiguration är förbehållen administratörer.",
  f_shutter_auto:"Automatik aktiv",
  f_shutter_auto_hint:"Av: denna persienn styrs inte längre av någon automatik – varken efter tid, ljusstyrka, solens läge eller fönsterkontakt. Manuellt och via knapparna på instrumentpanelen fungerar den fortfarande. Avsedd för en trasig persienn, utan att förlora inställningarna.",
  dash_shutter_auto_off:"automatik av",
  btn_vent:"Vädra",
  f_window_tilt_sensor:"Extra sensor för vädringsläge (valfri)",
  f_window_tilt_sensor_hint:"Behövs bara om fönstret har två separata entiteter.",
  f_sun_cond_title:"Ytterligare villkor",
  f_sun_cond_hint:"Skuggar bara när dessa villkor är uppfyllda. Tomt = inget villkor.",
  f_sun_cond_a:"Villkor 1 (valfritt)",
  f_sun_cond_b:"Villkor 2 (valfritt)",
  f_sun_cond_on:"Skugga över",
  f_sun_cond_off:"Släpp under",
  f_cond_on:"Gäller från",
  f_cond_off:"Upphäv under",
  f_cond_num_hint:"«Upphäv under» får ligga lägre än «Gäller från» – avståndet hindrar fladder kring tröskeln. Tomt = samma värde.",
  f_close_cond_both_hint:"Är båda villkoren ifyllda måste båda gälla på kvällen.",
  f_sun_cond_num_hint:"Avståndet mellan trösklarna förhindrar pendling. Tomt = samma värde.",
  f_sun_cond_bin_hint:"Brytare eller binär sensor: uppfylld så länge den är aktiv – inga trösklar behövs.",
  f_cond_invert_label:"Invertera betydelsen",
  f_cond_invert_hint:"Kryssa i om sensorn anger motsatsen – t.ex. om ”off” här egentligen betyder regn eller kyla.",
  filter_entity:"Sök…",no_match:"Ingen träff",
  entity_missing:"Entiteten hittades inte – omdöpt eller otillgänglig.",
  own_entity_warn:"Detta är en brytare eller sensor från Shutter Pilot självt – den visar vad automatiken just beslutat. Läst som mätvärde uppstår en återkoppling. Här hör den riktiga givaren hemma.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor för särskilda dagar (valfri)",
  f_workday_hint:"En binär sensor som rapporterar ”on” på vanliga dagar. ”off” använder helgschemat – helgdagar, semester, skiftarbete och **skollov**. Exempel: lovsensor ”on” när det är skola; sätt ”upp helg” till 09:00 och lämna ”ner helg” tomt, så stannar persiennen nere till nio under lovet. Utan sensor räknas lördag och söndag.",
  f_random_offset:"Slumpmässig förskjutning (närvarosimulering)",
  f_random_offset_hint:"Förskjuter tiderna med ± detta värde, valt en gång per dag. 0 = av.",
  f_manual_override:"Manuellt läge",
  f_manual_override_hint:"Hur länge ett manuellt satt läge blockerar automatiken.",
  f_override_never:"Till nästa stängning",
  f_override_daily:"Endast samma dag",
  f_override_next_action:"Automatiken har företräde",
  f_azimuth:"Endast när solen står mot fönstren",
  f_azimuth_hint:"Skuggar bara när solen faktiskt står framför fönstren.",
  f_azimuth_preset:"Väderstreck",
  f_azimuth_min:"Azimut från",
  f_azimuth_max:"Azimut till",
  compass_north:"Norr",
  compass_east:"Öst",
  compass_south:"Syd",
  compass_west:"Väst",
  f_tilt:"Styr lameller (persienn)",
  f_tilt_hint:"Ställer in lamellvinkeln utöver höjden.",
  f_tilt_unsupported:"Den här entiteten rapporterar inget lamellstöd – inställningen ignoreras.",
  f_tilt_open:"Lameller Öppna",
  f_tilt_closed:"Lameller Stängda",
  f_tilt_sun:"Lameller solskydd",
  sun_prot_direction:"Fönsterriktning",
  sun_azimuth:"Sol-azimut",
  sun_prot_wrong_dir:"solen står inte mot fönstren",
  tab_dashboard:"Dashboard",tab_areas:"Områden",tab_shutters:"Persienner",
  subtitle:"{a} områden, {s} persienner",loading:"Laddar…",
  mode_time:"Tid",mode_brightness:"Ljusstyrka",mode_sun:"Solposition",mode_none:"Inget schema",
  mode_none_hint:"Området körs varken efter klocka, ljusstyrka eller solposition – endast solskydd och vädring gäller. Områdets automatik måste vara påslagen. I slutet av solskyddsdagen öppnas det alltid, annars skulle inget flytta det igen.",
  f_needs_schedule:"Utan styrläge har detta ingen effekt: det finns ingen körning upp eller ner att haka på. Värdena förblir sparade.",
  shutter_s:"persienn",no_shutters:"Inga persienner",auto:"Automatik",
  btn_up:"Upp",btn_stop:"Stopp",btn_down:"Ner",btn_sun:"Solskydd",
  btn_add:"Lägg till",btn_save:"Spara",btn_cancel:"Avbryt",
  empty_areas:"Inga områden konfigurerade. Byt till fliken \"Områden\".",
  empty_areas_list:"Inga områden skapade ännu.",empty_shutters_list:"Inga persienner skapade ännu.",
  add_area:"Lägg till område",edit_area:"Redigera område",add_shutter:"Lägg till persienn",edit_shutter:"Redigera persienn",
  col_name:"Namn",col_id:"ID",col_mode:"Läge",col_shutters:"Persienner",
  col_cover:"Cover-entitet",col_area_up:"Område Upp",col_area_down:"Område Ner",col_window:"Fönster",
  f_name:"Namn",f_mode:"Styrläge",f_drive_delay:"Fördröjning mellan persienner (sek.)",
  f_sun_protect:"Aktivera solskydd",f_elev_thresh:"Elevationströskel (°)",
  f_light_entity:"Lampa/kontakt vid stängning (valfritt)",f_light_brightness:"Lampa ljusstyrka (%)",
  f_time_up:"Vardag upp",f_time_down:"Vardag ner",
  f_time_we_up:"Helg upp",f_time_we_down:"Helg ner",
  f_sunrise_off:"Soluppgång offset (min.)",f_sunset_off:"Solnedgång offset (min.)",
  sun_next_rise:"Nästa soluppgång",sun_next_set:"Nästa solnedgång",
  sun_trigger_up:"Upp kl.",sun_trigger_down:"Ner kl.",
  f_sun_cond_add:"Skriv ett tillstånd och tryck Enter",f_sun_cond_add_hint:"En textsensor rapporterar bara sitt nuvarande tillstånd – lägg till de övriga för hand här. Versaler spelar ingen roll.",
  f_bound_none:"ingen gräns – tryck för att ange",f_bounds_title:"Tidigast / senast",f_bounds_hint:"Drar tidpunkten som räknats fram ur solens läge in i ett tidsfönster. Till exempel: kör efter solen, men aldrig före 07:30 och aldrig efter 09:00. Tomt = ingen gräns.",f_bounds_we_hint:"Helg – tomt betyder att vardagsvärdet gäller.",f_earliest_up:"Upp tidigast",f_latest_up:"Upp senast",f_earliest_down:"Ner tidigast",f_latest_down:"Ner senast",f_we_earliest_up:"Helg upp tidigast",f_we_latest_up:"Helg upp senast",f_we_earliest_down:"Helg ner tidigast",f_we_latest_down:"Helg ner senast",f_shutter_cond_hint:"Villkor bara för det här fönstret, t.ex. en ljussensor vid fönstret eller rumstemperaturen. Lämna tomt för att använda områdets villkor.",sec_verify:"Kontrollera körningar",sec_verify_sub:"för persienner som tappar kommandon",f_verify_hint:"Kontrollerar efter varje automatisk körning om positionen verkligen nåddes och upprepar annars kommandot. Bra för radiostyrda persienner som ibland tappar ett kommando.",f_verify_enabled:"Kontrollera körningar",f_verify_after:"Kontrollera efter",f_verify_tolerance:"Tillåten avvikelse",f_verify_retries:"Nya försök",f_verify_event_hint:"Vid slutgiltigt fel korrigeras det sparade värdet och händelsen shutter_pilot_cover_failed skickas.",sec_weather:"Väder",sec_weather_sub:"underlag för solskyddsvillkoren",f_weather_entity:"Väderentitet",f_weather_hint:"Valfritt. Om den anges hämtar Shutter Pilot dagens prognos själv och tillhandahåller sensorer som du kan välja i villkoren nedan.",f_weather_sensors_hint:"Finns som: prognostiserad högsta och lägsta temperatur samt vädertyp.",w_temp_max:"Dagens högsta",w_condition:"Dagens väder",w_updated:"Senast hämtad",f_sun_cond_n:"Villkor {n} (valfritt)",f_sun_cond_states:"Tillåtna tillstånd",f_sun_cond_states_hint:"Solskyddet fungerar bara så länge sensorn rapporterar något av de valda tillstånden.",f_season:"Solskyddssäsong",f_season_hint:"Solskydda bara under dessa månader. Intervallet får gå över nyår, t.ex. oktober till mars.",sec_altclose:"Delvis stängning",sec_altclose_sub:"t.ex. bara halvvägs varma kvällar",f_close_cond:"Villkor (valfritt)",f_close_cond_hint:"Om villkoret gäller på kvällen stänger persienner med en delposition bara så långt.",f_pos_closed_alt:"Använd en delvis stängd position",f_pos_closed_alt_val:"Delvis stängd",f_pos_closed_alt_hint:"Gäller bara om området har ett stängningsvillkor och det är uppfyllt.",sec_shutter_sun:"Solskydd",sec_shutter_sun_sub:"behövs bara vid annan fönsterriktning",f_geo_override:"Egen orientering för den här persiennen",f_geo_override_hint:"Normalt gäller områdets värden. Slå på detta bara om fönstret vetter åt ett annat håll än de övriga i området.",f_elev_min:"Solskydd från höjd (°)",
  f_elev_enabled:"Kontrollera solhöjden",
  f_elev_enabled_hint:"Av: solhöjden spelar ingen roll, villkoren avgör ensamma. Bra när en ljussensor sitter vid fönstret – den mäter redan solen.",
  f_temp_sensor:"Rumstemperatur (endast visning, valfritt)",
  f_temp_sensor_hint:"Visas på dashboard-kortet och avgör ingenting. Som villkor hör en temperatursensor under «Solskydd» eller «Delvis stängning».",
  dash_room_temp:"Rumstemperatur",f_elev_max:"Solskydd till höjd (°)",master_switch:"Systemet aktivt",sun_prot_active:"Solskydd aktivt",sun_prot_inactive:"Solskydd inaktivt",sun_prot_range:"Höjdintervall",
  sun_prot_cond_pending:"Solhöjden stämmer – villkoren är inte uppfyllda än",f_sun_off_hint:"Plus flyttar senare, minus tidigare: −15 kör en kvart före soluppgång eller solnedgång, +15 en kvart efter.",btn_duplicate:"Duplicera",copy_suffix:"(kopia)",sun_prot_waiting:"Väntar på rätt solhöjd",
  f_blind_drive:"Motorn rapporterar ingen position (blint)",f_blind_drive_hint:"För envägsradio som Somfy RTS. Shutter Pilot räknar då med den senast skickade positionen.",
  f_copy_from:"Kopiera inställningar från",f_copy_pick:"– välj jalusi –",f_copy_btn:"Använd",f_copy_hint:"Kopierar positioner, lameller, solskydd, villkor, områden och fönsterinställningar. Entitet, namn och sensorer lämnas orörda.",
  f_sunbound_empty:"Tomt = ingen gräns. En 0 är en gräns: kör först från soluppgång eller solnedgång, aldrig före. Ett negativt värde tillåter tidigare.",f_sunbound_zero:"En 0 blockerar körning till soluppgång eller solnedgång – ett tomt fält betyder ”ingen gräns”. För att köra tidigare: töm fältet eller ange ett negativt värde.",
  f_sunbound_title:"Extra solgränser",f_sunbound_hint:"Förhindrar körningar mitt på dagen, t.ex. vid åska. Tomt = ingen gräns.",f_b_down_sunset:"Ner tidigast X min. före solnedgång",f_b_up_sunrise:"Upp tidigast X min. före soluppgång",
  f_blatest_title:"Fast tid, utan luxvärde",f_blatest_hint:"Under den mörka årstiden nås lux-tröskeln ibland aldrig – fönstren ovan tillåter bara en körning, de utlöser ingen. Den här tiden kör oberoende av ljusstyrkan, en gång per dag. Helg tom = vardagsvärde.",f_blatest_up_enabled:"Senast upp kl.",f_blatest_down_enabled:"Senast ner kl.",
  f_shade_hold:"Behåll solskydd (min.)",f_shade_hold_hint:"Ett moln avslutar villkoret direkt. Solskyddet står kvar så länge ändå. 0 = öppna genast.",
  sec_drive:"Körkommandon",sec_drive_sub:"Avstånd mellan två kommandon",f_min_gap:"Minsta avstånd mellan kommandon",f_min_gap_hint:"Radiomottagare tappar kommandon som kommer samtidigt. Fördröjningen per område räcker inte. Här sprids varje kommando ut. 0 = av.",f_min_gap_off:"av",
  f_frost_cond_sensor:"Tips: med en väderentitet angiven ger Shutter Pilot sensorn «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Automatisk vädring",sec_vent_sub:"Kör till vädringsläget när villkoren gäller",f_vent_enabled:"Vädra automatiskt",f_vent_hint:"Så länge alla villkor gäller går jalusierna till vädringsläget och tillbaka igen. Ett öppet fönster och solskyddet går före.",f_vent_cond:"Villkor",
  sec_frost:"Frostskydd vid stängning",sec_frost_sub:"på kvällen bara stänga till frostskyddspositionen",f_frost_cond:"Villkor (valfritt)",f_frost_cond_hint:"När villkoret gäller stänger jalusier med en frostskyddsposition (vid jalusin under ”Positioner”) på kvällen bara så långt, så att lamellerna inte fryser fast mot karmen. Allt annat körs enligt schemat. Går före delvis stängning. Ska ingenting köras vid frost är det frostspärren (inställningar och vid jalusin) – en egen funktion.",f_pos_closed_frost:"Ange frostposition",f_pos_closed_frost_hint:"Lämnar en springa så att jalusin inte fryser fast.",f_pos_closed_frost_val:"Frostskyddsposition (kväll)",f_sun_cond_on_below:"Slå på under",f_sun_cond_off_above:"Slå av över",f_sun_cond_num_inv_hint:"Skyddet aktiveras under det första värdet och är kvar tills det andra överskrids.",
  sun_bound_earliest:"tidigast",sun_bound_latest:"senast",sun_jitter:"Närvaro",
  sun_elevation:"Aktuell elevation",sun_offset:"Offset",
  dash_shutter_role_up:"Endast upp via detta område",
  dash_shutter_role_down:"Endast ner via detta område",
  dash_shutter_role_both:"Upp och ner via detta område",
  dash_current_lux:"Aktuell",
  f_brightness_sensor:"Ljussensor",f_lux_up:"Lux upp-tröskel",f_lux_down:"Lux ner-tröskel",
  f_lux_hint:"Reglaget täcker finområdet; fältet bredvid tar vilket värde som helst. Utomhusgivare rapporterar tiotusentals lux på sommaren.",
  f_lux_hold:"Minsta tid vid tröskeln",f_lux_hold_hint:"0 = första avläsningen kör. Annars måste luxvärdet ligga under ner-tröskeln (eller över upp-tröskeln) så många minuter i rad. Fångar ett felvärde från givaren (väderstation som startar om, radioavbrott som rapporterar 0 lx) som annars stänger hela huset mitt på ljusa dagen. 2–3 minuter räcker.",
  f_lux_wrong_way:"Upp-tröskeln hör hemma över ner-tröskeln: upp sker ovanför, ner nedanför. Ligger den lägre gäller båda reglerna samtidigt mellan värdena – överlappar dessutom tidsfönstren pendlar persiennen.",
  f_w_up_from:"Vardag upp från",f_w_up_to:"Vardag upp till",f_w_down_from:"Vardag ner från",f_w_down_to:"Vardag ner till",
  f_we_up_from:"Helg upp från",f_we_up_to:"Helg upp till",f_we_down_from:"Helg ner från",f_we_down_to:"Helg ner till",
  f_cover:"Persienn / Cover",f_cover_dup:"Den här cover-enheten är redan upplagd som ”{name}”. Samma persienn två gånger, i olika områden, åker upp och ner varje minut.",f_window_sensor:"Fönstersensor (valfritt)",
  f_win_open:"Fönsterstatus 'öppet'",f_win_tilt:"Fönsterstatus 'vippat'",f_win_tilt_none:"Inaktiverad",
  f_win_state_now:"Kontakten rapporterar just nu:",f_win_state_mismatch:"En binary_sensor kan aldrig ha detta tillstånd – kontakten räknas då alltid som stängd. Välj \"on\" eller \"off\".",
  f_pos_win_open:"Position vid öppet fönster",f_pos_win_tilt:"Position vid vippat fönster",f_pos_win_2state:"Position när fönstret är öppet",
  f_pos_win_tilt_2state_hint:"Din kontakt rapporterar bara öppet och stängt – den kan inte skilja ut «vippat». Därför gäller detta enda värde för båda. Ange ett vippat tillstånd ovan för två separata positioner.",
  f_lock:"Utelåsningsskydd",f_min_pos:"Minimiposition vid öppen dörr",
  f_area_up:"Område (Upp)",f_area_down:"Område (Ner)",
  f_pos_open:"Position Öppen",f_pos_closed:"Position Stängd",f_pos_sun:"Solskyddsposition",
  f_refrun:"Referenskörning (persienn)",f_refrun_hint:"Med fast intervall kör rullgardinen en gång på natten till de inställda öppen- och stängd-lägena och tillbaka, så att position och lamellvinkel inte driver över månaderna. Hoppas över (och upprepas senare) vid automatik av, spärr, storm, sekretess eller öppet fönster. För ett test använd tjänsten \"Referenskörning\".",f_refrun_days:"Intervall (dagar)",f_refrun_time:"Tid",f_refrun_weekday:"Veckodag",f_refrun_any:"valfri",f_refrun_monthday:"Dag i månaden (0 = av)",f_refrun_day_hint:"Med veckodag körs den första passande dagen när intervallet gått. Med dag i månaden en gång i månaden den dagen (31 = månadens sista dag); intervallet gäller då inte.",f_refrun_full:"Kör till de riktiga ändlägena",f_refrun_full_hint:"I stället för egna öppen- och stängd-lägen helt upp (100 %) och helt ned (0 %), tvärtom vid omvänd skala.",f_open2:"Andra öppningssteg (kör upp helt senare)",f_open2_hint:"Den vanliga morgonöppningen förblir som inställd (t.ex. bara öppna lamellerna, höjd oförändrad). Från tiden här och när villkoret gäller kör rullgardinen en gång per dag till andra läget. Bara efter en faktiskt utförd morgonkörning, inte efter handkörning, vid öppet fönster, sekretess eller solskydd.",f_open2_time:"Tid",f_open2_entity:"Villkor (tomt = inget)",f_open2_pos:"Läge (andra steget)",f_open2_tilt:"Lameller (andra steget)",f_close2:"Andra stängningssteg (senare ett nattläge)",f_close2_hint:"Den vanliga kvällskörningen förblir som inställd (t.ex. höjd 0, lameller 80). När det är helt mörkt ute – eller från tiden, eller när villkoret gäller; allt som är inställt måste gälla – kör rullgardinen en gång per natt till andra läget. Bara efter en kvällskörning som verkligen nådde det vanliga stängda läget (inte en mild kväll eller vid frost), och inte efter handkörning, vid öppet fönster, sekretess eller spärr.",f_close2_lux_entity:"Ljussensor (tom = ingen)",f_close2_lux:"Mörkt vid högst (lx)",f_close2_minutes:"Mörkt i",f_close2_time:"Tidigast från (tom = när som helst)",f_close2_no_trigger:"Utan ljussensor, tid eller villkor körs andra stängningssteget aldrig.",f_close2_pos:"Läge (andra stängningssteget)",f_close2_tilt:"Lameller (andra stängningssteget)",f_pos_open_frost:"Ange ett frostskyddsläge vid öppning",f_pos_open_frost_hint:"Vid frost kör rullgardinen på morgonen bara upp till detta läge i stället för helt in i kassetten, där den kan frysa fast under snö. Samma frostvillkor som vid stängning gäller – det från området som kör upp rullgardinen.",f_pos_open_frost_val:"Frostskyddsläge (morgon)",f_insect:"Insektsskydd (en gång om dagen kort helt upp)",f_insect_hint:"Mot getingbon i kassetten: en gång om dagen inom tidsfönstret kör rullgardinen till det övre ändläget och direkt tillbaka, lameller inräknade – även från solskydd. Hoppas över om den redan varit helt uppe den dagen, och väntar vid öppet fönster, sekretess, spärr, storm, frost eller avstängd automatik.",f_insect_from:"Tidigast från",f_insect_to:"Senast till",f_insect_temp_entity:"Temperatursensor (tom = ingen)",f_insect_temp_min:"Först från (°C)",f_insect_entity:"Villkor, t.ex. ingen hemma (tom = inget)",f_privacy_sun:"Andra läge när solen står framför fönstret",f_privacy_sun_hint:"Använder solhöjd och väderstreck från detta områdes solskydd. Står solen framför fönstret (bländning på tv:n) använder sekretessläget detta andra läge och byter tillbaka när solen går vidare.",f_privacy_sun_pos:"Läge med sol",f_privacy_sun_tilt:"Lameller med sol",btn_tilt_less:"Lameller −10 %",btn_tilt_more:"Lameller +10 %",
  f_insect_invert:"Invertera: kör när villkoret är av",
  f_privacy_entity:"Sekretessentitet",f_privacy_hint:"Så länge denna entitet är på (badrum upptaget, ljus) står rullgardinen i sekretessläget. Har företräde framför morgonöppning, skuggning och vädring; kvällsstängningen fortsätter. Sedan återgår den eller hämtar den hållna morgonöppningen.",f_privacy_invert:"Vänd om (aktiv när av)",f_privacy_pos:"Sekretessposition",f_privacy_tilt:"Sekretesslameller",
  f_privacy2_entity:"Andra sekretessentiteten (har företräde)",f_privacy2_hint:"Valfri, t.ex. bad eller dusch. Så länge den är på gäller detta läge i stället för det första. Slås den av medan den första fortfarande är på gäller det första igen.",f_privacy2_pos:"Läge för andra steget",f_privacy2_tilt:"Lameller för andra steget",
  f_sp_lvl_title:"Skuggnivåer",f_sp_lvl_hint:"Upp till tre nivåer över den vanliga skuggningen, var och en med eget villkor (t.ex. ljusstyrka 2 000 / 4 000 / 6 000 lx). Den högsta gällande nivån vinner, även mot den andra positionen. Position och lameller ställs in per rullgardin; en nivå utan värde hoppas över.",f_sp_lvl_cond:"Villkor nivå",f_sp_lvl_hold:"Hålltid för nivåer (min.)",f_shade_pause:"Paus efter handkörning",f_shade_pause_hint:"Ändrar du höjd eller lameller för hand medan solen står framför fönstret låter solskyddet den här persiennen vara tills solen lämnar fönstret (riktning, höjd, period, tidsfönster). Ett villkor som faller bort, som ett moln, avslutar inte pausen. Kvällskörningen kommer ändå.",f_shade_pause_max:"Längsta paus (0 = tills solen är borta)",f_sp_lvl_hold_hint:"Faller villkoret för en högre nivå bort stannar rullgardinen kvar så länge innan den går till den lägre (moln). 0 = direkt.",f_pos_lvl:"Skuggnivå",f_pos_lvl_hint:"Kör till nivån så fort villkoret i området gäller. En nivå utan värde hoppas över för denna rullgardin.",f_pos_lvl_val:"Position för denna nivå",f_tilt_lvl:"Lameller för denna nivå",
  f_tilt_hand:"Känn av manuell justering av lamellerna",f_tilt_hand_hint:"Ändras bara lamellvinkeln för hand (höjden oförändrad) räknas det som en manuell körning: väntande hämtningar och fönstercykeln förkastas och områdets åsidosättning gäller. I 15 s efter varje höjdkörning känns inget av, eftersom vissa ställdon kort rapporterar fel vinkel. Av: vinkeländringar ignoreras som förut.",
  f_lock_replay:"Hämta återkörningen efter spärren",f_lock_replay_hint:"Om spärrentiteten håller tillbaka återkörningen när fönstret stängs (till exempel ett ställdon som spärrar sig självt vid öppen dörr) kör rullgardinen tillbaka till den sparade höjden så snart spärren upphör och fönstret är stängt. Av: den blir stående.",
  f_window_react:"Kör till vädringsläget när fönstret öppnas",f_window_react_hint:"På: När fönstret öppnas eller fälls kör rullgardinen till läget ovan och tillbaka efter stängning. Av: Kontakten flyttar inget, den håller bara tillbaka automatiska körningar medan fönstret är öppet (med efterkörning). Bra för dörrar och persienner.",f_drive_after_up:"Hämta även öppning",f_drive_after_up_hint:"Om en öppningskörning (tid eller ljusstyrka) är aktuell men fönstret är öppet eller på glänt, utförs den efter stängning inklusive lamellvinkel. Bra när öppet och stängt har samma position (persienn). Oberoende av hämtningsvalet ovan.",
  f_drive_after:"Hämta om fönster öppet eller på glänt",f_drive_after_hint:"Är fönstret öppet eller fällt när rullgardinen ska stänga, väntar körningen och sker så snart fönstret är stängt. Fram till dess står rullgardinen still – om inte nästa kryssruta (”kör redan till vädringsläget”) är ikryssad.",
  f_win_debounce:"Fördröjning vid stängning (sek.)",f_win_debounce_hint:"Hur länge «stängt» måste hålla innan jalusin åker tillbaka. 0 = direkt.",
  f_win_open_delay:"Fördröjning vid öppning (sek.)",f_win_open_delay_hint:"Vissa sensorer rapporterar «tippat» och «öppet» efter varandra. Hur länge tillståndet måste hålla innan jalusin åker; sedan läses kontakten av igen och jalusin åker en gång. 0 = direkt.",
  f_win_keep_open:"Håll öppen före öppning (min)",f_win_keep_open_hint:"Om den schemalagda öppningen infaller inom denna tid stannar jalusin uppe när fönstret stängs. Gäller inte i ljusstyrkeläge eller vid spärrad öppning. 0 = av.",
  f_win_close_delay:"Fördröj återgången efter stängning (min)",f_win_close_delay_hint:"Hur länge jalusin väntar efter att fönster eller dörr stängts innan den åker tillbaka, utöver fördröjningen ovan. Tänkt för altandörren på vintern: gå ut, stäng dörren, utan att bli utelåst. Öppnas dörren igen börjar väntan om. 0 = av.",
  mode_label:"Vy",mode_simple:"Enkel",mode_expert:"Expert",mode_simple_hint:"Visar bara tidsschema, positioner och fönsterkontakt. Det du redan använder förblir synligt.",mode_expert_hint:"Visar alla funktioner.",mode_badge:"Expert",mode_hidden:"Enkel vy: det finns {n} fler inställningar i expertvyn.",mode_show_all:"Visa alla",wiz_title:"Välkommen till Shutter Pilot",wiz_intro:"Tre steg till den första automatiken. Allt kan ändras senare.",wiz_area_title:"Vilket område?",wiz_area_hint:"Ett område samlar jalusier som körs tillsammans – till exempel ett våningsplan eller hela huset.",wiz_area_new:"Nytt område",wiz_area_default:"Vardagsrum",wiz_mode_title:"Vad ska styrningen utgå från?",wiz_covers_title:"Vilka jalusier hör dit?",wiz_covers_none:"Ingen jalusi hittades i Home Assistant.",wiz_need_name:"Ange ett namn.",wiz_need_cover:"Välj minst en jalusi.",wiz_need_sensor:"Välj en ljussensor.",wiz_back:"Tillbaka",wiz_next:"Nästa",wiz_finish:"Ställ in",wiz_skip:"Hoppa över",wiz_start:"Guidad installation",wiz_done_hint:"Fler områden och jalusier lägger du till i flikarna ovan. Expertvyn visar fler funktioner.",
  sec_cold:"Frostspärr för persienner",sec_cold_sub:"stoppar automatisk körning medan det fryser",f_cold_intro:"En utomhustemperatursensor för alla persienner med frostspärr ikryssad. Under det första värdet spärrar den, över det andra släpper den. En sensor som slutat fungera startar ingen spärr och avslutar ingen pågående.",guard_reason_cold:"Frostspärr",f_guard_cold:"Utomhustemperatur (frostspärr)",f_guard_lockout_hint_cold:"Efter frosten ligger spärren kvar så länge. 0 = släpp direkt, gränserna räcker oftast.",f_cold_catch_up:"Ta igen efter frosten",f_cold_catch_up_hint:"När spärren upphör åker persiennen dit schemat vill ha den nu (till exempel öppen på morgonen). Inget tas igen om du har kört den för hand under tiden, ett fönster är öppet eller automatiken är av.",sec_frostlock:"Spärrar",sec_frostlock_sub:"stoppar automatisk körning",f_frost_lock:"Frostspärr för denna persienn",f_frost_lock_hint:"Av: som förut. På: så länge det fryser (Inställningar → Frostspärr för persienner) startar Shutter Pilot ingen körning av sig själv för denna persienn – varken schema, skuggning, vädring, fönsterkontakt, sekretess, andra öppning eller referenskörning. Enda undantaget: positionen vid frost, som körs till när frosten sätter in (bara med automatik på och stängt fönster). För hand och via tjänsterna går allt.",f_frost_lock_pos_on:"Kör till en position vid frost",f_frost_lock_position:"Position vid frost",f_frost_lock_tilt_on:"Ställ lamellerna vid frost",f_frost_lock_tilt:"Lameller vid frost",f_guard_no_threshold_cold:"Ingen gräns är angiven. Utan ”Spärra under” spärrar frostspärren aldrig.",f_guard_wrong_way_cold:"De två värdena passar inte ihop: ”Släpp över” måste vara lika med eller högre än ”Spärra under”, annars ignoreras det.",f_guard_bin_hint_cold:"”on” betyder frost – frostspärren gäller så länge sensorn visar ”on”.",f_guard_states_hint_cold:"Visar sensorn något av dessa tillstånd räknas det som frost och frostspärren är aktiv.",f_guard_lockout_cold:"Spärrtid efter frostens slut",f_cold_high_warn:"”Spärra under {x}” är ovanligt högt – persiennerna skulle ofta stå still.",f_frost_lock_no_sensor:"Ingen temperatursensor är ännu vald för frostspärren i inställningarna – den saknar verkan.",
  pick_entity:"Välj entitet…",confirm_del_area:"Ta bort område \"{id}\"?",confirm_del_shutter:"Ta bort persienn?",
  /* Markisen */
  tab_awnings:"Markiser",
  f_shade_from:"Skugga tidigast från",
  f_shade_to:"Skugga bara till",
  f_shade_hours_hint:"Varje gräns är valfri för sig. Höjd, riktning och villkor beskriver solen – detta beskriver hushållet: ”under lovet, skugga inte före nio”. Ett fönster över midnatt finns inte.",
  f_shade_hours_shutter_hint:"Tomt betyder att områdets värde gäller. Tänkt för det enda rum som behöver en annan regel.",
  f_guard_global_only:"Regn- och frostskydd gäller hela huset och finns under inställningar.",
  f_copy_pick_awning:"– välj en markis –",
  f_copy_hint_awning:"Kopierar positioner, utfällning, skugga, villkor, skuggområdet och vind- och regnskyddet. Entitet och namn lämnas orörda.",
  add_awning:"Lägg till markis",
  edit_awning:"Redigera markis",
  empty_awnings_list:"Ingen markis är skapad än.",
  col_area_shade:"Skuggområde",
  col_guard:"Skydd",
  guard_free:"fri",
  guard_barred:"spärrad",
  guard_release_in:"frisläpps om {min} min",
  guard_reason_wind:"Vind",
  guard_reason_rain:"Regn",
  guard_reason_ice:"Frost",
  guard_lockout_running:"spärrtid pågår",
  guard_sensor_dead:"sensorn rapporterar inget",
  sec_awning:"Markis",
  sec_awning_sub:"Entitet, namn och skuggområde",
  sec_awning_pos:"Utfällning",
  sec_awning_pos_sub:"Viloläge, skugga och solföljning",
  sec_awning_guard:"Vind- och regnskydd",
  sec_awning_guard_sub:"Egna sensorer i stället för de globala",
  sec_awning_dusk:"Fäll in i skymningen",
  sec_awning_dusk_sub:"Utan automatisk återutfällning",
  f_awning_dusk_cond:"Skymningssensor",
  f_awning_dusk_hint:"Fälls in en gång när villkoret uppfylls, och fälls aldrig ut igen av sig själv – att fälla ut är fortfarande solskyddets uppgift (om aktiverat) eller en manuell åtgärd. Utan sensor händer ingenting.",
  sec_awning_sun:"Skugga",
  sec_awning_sun_sub:"Solens läge och villkor",
  sec_guard:"Vind- och regnskydd för markiser",
  sec_guard_sub:"Gäller varje markis utan egen sensor",
  sec_guard_none:"Ännu ingen markis eller takfönster – gäller först när du lägger till en",
  f_cover_awning:"Markisens entitet",
  f_cover_is_shutter:"”{name}” är redan upplagd som persienn. Konvertering gör den till en markis – fönster-, lamell- och stängningsinställningar tas bort.",
  f_convert_to_awning:"Konvertera till markis",
  f_awning_auto:"Automatik för denna markis",
  f_awning_auto_hint:"Av betyder ingen skugga. Vind- och regnskyddet gäller ändå.",
  f_area_shade:"Skuggområde",
  f_area_shade_hint:"Området levererar solhöjd, fönsterriktning, villkor och hålltid. En markis följer inget schema.",
  f_pos_retracted:"Viloläge (infälld)",
  f_pos_retracted_hint:"Dit markisen går när ingen skugga behövs – oftast 0 %.",
  f_pos_extended:"Skugga (utfälld)",
  f_pos_extended_hint:"Hur långt den fälls ut för att skugga. Motorer utan lägesåterkoppling går bara helt in eller helt ut.",
  f_track:"Fäll ut mer när solen sjunker",
  f_track_hint:"Med hög sol räcker litet utfall; när den sjunker kräver samma yta mer. Två stödpunkter med en rak linje mellan.",
  f_track_high_elev:"Solen står högt vid",
  f_track_high_pos:"… fäll då ut till",
  f_track_low_elev:"Solen står lågt vid",
  f_track_low_pos:"… fäll då ut till",
  f_track_step:"Minsta ändring",
  f_track_step_hint:"Mindre ändringar körs inte – annars går motorn några procent varje minut.",
  f_guard_intro:"Över tröskeln betyder: fäll in genast och fäll inte ut igen. Utan sensor finns inget skydd; med en sensor som inget rapporterar stannar markisen inne.",
  f_guard_ignores_switches:"⚠️ Skyddet gäller även med huvudbrytaren och automatiken avstängda. Det stängs bara av genom att ta bort sensorn.",
  f_guard_wind:"Vindsensor",
  f_guard_rain:"Regnsensor",
  f_guard_ice:"Temperatursensor (frost)",
  f_guard_inherits:"Lämna tomt: då gäller sensorn från inställningarna.",
  f_guard_on_above:"Fäll in över",
  f_guard_off_below:"Frisläpp igen under",
  f_guard_on_below:"Spärra under",
  f_guard_off_above:"Frisläpp igen över",
  f_guard_hyst_hint:"De två värdena är en tillslagspunkt och en frisläppningspunkt bakom, inte ett intervall. Utan avstånd slår skyddet hela tiden av och på vid tröskeln.",
  f_guard_bin_hint:"”on” räknas som fara – markisen fälls in.",
  dash_all_title:"Alla områden",
  dash_sunrise:"Soluppgång",
  dash_sunset:"Solnedgång",
  dash_temp_max:"Högsta i dag",
  dash_condition:"Väder i dag",
  dash_auto_all_on:"Automatik allt på",
  dash_auto_all_off:"Automatik allt av",
  dash_prot_all_on:"Solskydd allt på",
  dash_prot_all_off:"Solskydd allt av",
  f_my_position:"”My”-position (knapp eller skript)",
  f_my_position_hint:"Endast för motorer utan positionsrapport. Somfy RTS och släktingar känner ett inlärt mellanläge; utan det blir varje mellanposition ett ändläge.",
  f_my_position_pct:"Vilken position motsvarar ”My”",
  f_my_position_pct_hint:"Avviker en körning högst 15 % trycks den här knappen i stället för att en position skickas.",
  f_guard_states_hint:"De valda tillstånden räknas som fara – markisen fälls in och stannar inne.",
  f_vent_while_open:"Kör till vädringsläget medan fönstret står öppet eller på glänt",
  f_vent_while_open_hint:"Utan den här bocken står persiennen kvar så länge fönstret är öppet eller på glänt. Med den går den till läget för ”öppet” eller ”på glänt”, så långt som utelåsningsskyddet tillåter; hela körningen är fortfarande inplanerad.",
  f_guard_lockout:"Spärrtid efter senaste överskridandet",
  f_guard_lockout_hint_wind:"En vindby är över på tjugo sekunder, men markisen får ändå inte ut igen direkt. Varje nytt överskridande startar om tiden.",
  f_guard_lockout_hint_rain:"Efter sista droppen är väven fortfarande blöt. Den här tiden håller markisen inne tills den hinner torka. Varje ny skur startar om den.",
  f_guard_lockout_hint_ice:"Frost kommer inte i byar – tröskeln räcker oftast, därför är standarden 0. Sätt en tid bara om markisen ska vänta efter upptining.",
  f_shade_release_opens:"Öppna igen när solskyddsdagen tar slut",
  f_shade_release_opens_hint:"Sjunker solen under det inställda intervallet står persiennen annars kvar i solskyddshöjd tills kvällsschemat stänger den. I solläge är det minuter, i ljus- och tidsläge kan det vara timmar. Ikryssat åker den upp direkt.",
  f_shade_only_when_open:"Solskydda bara det som redan är öppet",
  f_shade_only_when_open_hint:"Att solskydda och att öppna är samma körkommando med ett annat tal: en ännu stängd persienn körs alltså upp till solskyddshöjd. Ikryssat stannar den nere tills den öppnats normalt.",
  f_sp_alt_title:"Andra solskyddsposition",
  f_sp_alt_hint:"Så länge villkoret gäller kör persienner med en andra solskyddsposition dit i stället för till den vanliga. Tänkt för «djupare när det är varmt» – en brytare, ett schema eller en temperatur räcker. Själva positionen står vid persiennen.",
  f_sp_alt_cond:"Villkor (valfritt)",
  f_pos_sun_alt:"Ange en andra solskyddsposition",
  f_pos_sun_alt_hint:"Körs så länge områdets villkor «andra solskyddsposition» gäller. Utan det villkoret har den ingen verkan.",
  f_pos_sun_alt_val:"Position vid andra solskyddet",
  f_pos_sun_entity:"Solskyddsposition från en entitet (valfritt)",
  f_pos_sun_entity_hint:"Ett tal från 0 till 100 från en hjälpare eller en mall. Går före båda fasta positionerna och verkar direkt, även medan solskyddet är aktivt. Ett oläsbart värde, eller ett utanför 0–100, låter den inställda positionen gälla.",
  f_shading_enabled:"Deltar i solskyddet",
  f_shading_enabled_hint:"Kryssa ur så tas bara den här persiennen ur solskyddet – schema, vädring och fönsterkontakt fortsätter. Automatikbrytaren vid persiennen stoppar däremot allt, även öppningen på morgonen.",
  sec_noup:"Hindra öppning",
  sec_noup_sub:"helg, lov, ledighet",
  f_noup_intro:"Gäller bara den automatiska öppningen. Stängning och solskydd fortsätter – annars stod huset öppet hela kvällen.",
  f_sun_by_elev:"Kör efter solhöjd i stället för förskjutning",f_sun_by_elev_hint:"Körningen sker när solen når inställd höjd. 0° är ungefär soluppgång/-nedgång, -6° slutet av den borgerliga skymningen. Tidsgränser och slumpförskjutning gäller fortfarande. Nås höjden aldrig används soluppgång/-nedgång med förskjutning.",f_sun_up_elev:"Upp vid solhöjd",f_sun_down_elev:"Ner vid solhöjd",f_no_up_catch_up:"Ta igen en förhindrad öppning",f_no_up_catch_up_hint:"Har villkoret hindrat öppningen och upphör det medan det fortfarande är dag, öppnas det en gång. Efter omstart eller sparande tas inget igen.",f_shade_needs_sensors:"Ingen solskuggning utan sensorvärde",f_shade_needs_sensors_hint:"Ger en villkorssensor inget värde startar inte skuggningen. En pågående fortsätter. Utan kryss ignoreras sensorn.",f_we_no_up:"Öppna aldrig på helgen",
  f_we_no_up_hint:"Sova ut i stället för att stiga upp senare. Finns en sensor för särskilda dagar ovan är det den som bestämmer – det täcker helgdagar, skollov och skiftarbete, och den som jobbar på lördagar kan göra lördag till arbetsdag.",
  f_no_up_cond:"Villkor \\u201döppna inte\\u201d",
  f_no_up_hint:"Så länge det gäller stannar persiennen nere på morgonen. Passar en semester- eller ledighetshjälpare (på/av), en schemahjälpare eller en vallista. Ej angivet eller oläslig sensor betyder: kör.",
  f_window_sensor_2:"Andra fönsterkontakt (valfri)",
  f_window_sensor_2_hint:"För tvåluftsfönster med en kontakt per luft. Båda läses tillsammans: fönstret är öppet så snart någon av dem rapporterar det. Samma tillstånd som ovan gäller.",
  sun_prot_switched_off:"Solskydd avstängt",
  f_guard_grace:"Respit vid död sensor",
  f_guard_grace_hint:"Utfällning är spärrad från första sekunden. Först efter denna tid fälls även en utfälld markis in – en sensor som faller bort vid omstart ska inte dra in hela huset.",
  f_awning_cond_hint:"Villkor på markisen ersätter områdets – tomt betyder att områdets värde gäller.",
  btn_extend:"Fäll ut",
  btn_retract:"Fäll in",
  btn_extend_barred:"Spärrad – vind- eller regnskydd aktivt",
},
pl:{
  wiz_again:"Utwórz obszar z asystentem",wiz_intro_again:"W trzech krokach: obszar, godziny, rolety. Już skonfigurowane rolety nie są proponowane.",wiz_covers_all_done:"Wszystkie rolety z Home Assistant są już skonfigurowane.",
  f_no_down_latest:"Zamknąć najpóźniej o",f_no_down_latest_hint:"Wtedy obszar i tak się zamknie, nawet jeśli warunek nadal obowiązuje – na wypadek zawieszenia czujnika obecności albo gdy ktoś zaśnie na kanapie. Możliwe po północy (np. 00:30). Puste: bez limitu.",
  sec_nodown:"Jeszcze nie zamykać",sec_nodown_sub:"Obecność, telewizor – wieczorny zjazd czeka",f_no_down_cond:"Nie zamykać, dopóki",f_no_down_hint:"Dopóki to obowiązuje, wieczorny zjazd tego obszaru czeka, np. czujnik obecności w salonie. Potem zostanie nadrobiony, dopóki trwa noc. Dotyczy czasu, słońca i jasności; ruchy ręczne i usługi pozostają wolne. Nieustawione lub nieczytelny czujnik oznacza: zamknąć.",f_no_down_delay:"Czas opóźnienia",f_no_down_delay_hint:"Tak długo warunek musi być nieaktywny przed zamknięciem – np. pięć minut pustego pokoju. Gdy ktoś wróci, czas liczy się od nowa.",
  f_window_none:"Bez kontaktronu nie ma tu ustawień okna. Wybierz kontaktron powyżej, aby ustawić pozycję wietrzenia, ochronę przed zatrzaśnięciem i nadrabianie.",f_privacy_tv:"Telewizor (media_player) też działa: odtwarzanie, pauza i bezczynność liczą się jako włączony.",f_privacy_keep_hint:"Przeciw odblaskom na telewizorze: bez słońca roleta zostaje na miejscu. Dopiero gdy słońce jest przed oknem, jedzie na pozycję przy słońcu, a potem wraca.",f_notify_add:"+ Dodaj odbiorcę",f_copy_pick_area:"– wybierz obszar –",f_copy_hint_area:"Kopiuje tryb, godziny, zacienianie, warunki i wszystkie pozostałe ustawienia. Nazwa, ID i światło akcji następczej pozostają bez zmian; przypisanie rolet do obszaru się nie zmienia.",
  f_emg_autoreset:"Potwierdzaj automatycznie",f_emg_autoreset_hint:"Gdy tylko wszystkie wyzwalacze wrócą do normy, otwarcie awaryjne zostanie potwierdzone samo. Dotyczy tylko sytuacji, gdy wyzwoliły je czujniki – kto wyzwolił je usługą, przełącznikiem lub panelem, potwierdza też sam. Czujnik, który wypadł z sieci, nie liczy się jako zresetowany.",f_emg_entities_hint:"Do ręcznego potwierdzenia służy przełącznik „Shutter Pilot Notfallöffnung ausgelöst” i przycisk „Shutter Pilot Notfallöffnung quittieren”. Oba można umieścić na dashboardzie.",
  sec_notify:"Powiadomienia",sec_notify_sub:"wiadomości na telefon, np. przez aplikację Companion",f_notify_intro:"Shutter Pilot wysyła wiadomość, gdy coś pójdzie nie tak. Odbiorcami są usługi powiadomień Home Assistant; dla aplikacji Companion nazywają się notify.mobile_app_….",f_notify_enabled:"Wysyłaj powiadomienia",f_notify_enabled_hint:"Działa od razu, bez zapisywania. Dostępne też jako przełącznik switch.shutter_pilot_benachrichtigungen dla pulpitów i automatyzacji.",f_notify_targets:"Odbiorcy",f_notify_none:"Nie znaleziono usługi powiadomień. Zainstaluj aplikację Companion na telefonie i zaloguj ją w Home Assistant.",f_notify_occasions:"Okazje",f_notify_failed:"Ruch nieudany",f_notify_failed_hint:"Wymaga „Sprawdzaj jazdy” i rolety, która zgłasza swoją pozycję. Napęd bez zgłaszania pozycji nie może zgłosić błędu.",f_notify_weather:"Ruch ochronny przy wietrze, deszczu lub mrozie",f_notify_emergency:"Otwarcie awaryjne",f_notify_sensor:"Czujnik ochrony nie podaje wartości",f_notify_quiet_from:"Cisza od",f_notify_quiet_to:"Cisza do",f_notify_quiet_hint:"W tym czasie nic nie jest wysyłane, poza otwarciem awaryjnym. Puste = bez ciszy.",f_notify_throttle:"Najwyżej jedna wiadomość na roletę i okazję na godzinę.",btn_notify_test:"Wyślij wiadomość testową",notify_test_sent:"Wysłano do {n} odbiorców.",notify_test_none:"Nic nie wysłano – najpierw wybierz odbiorcę.",
  sec_advent:"Adwent",sec_advent_sub:"Wieczorem częściowo, później całkiem zamknięte – dla dekoracji okien",f_advent_intro:"Od pierwszej niedzieli Adwentu do Trzech Króli uczestniczące rolety wieczorem jadą tylko do pozycji adwentowej (albo wcale) i zamykają się całkiem dopiero później. Ochrona przed mrozem ma pierwszeństwo; ręczny ruch wieczorem obowiązuje do rana.",f_advent_enable:"Adwent dla tego obszaru",f_advent_from:"Początek (DD.MM.)",f_advent_first:"puste = 1. niedziela Adwentu",f_advent_to:"Koniec (DD.MM.)",f_advent_evening:"Wieczorem",f_advent_ev_pos:"przesuń rolety do pozycji adwentowej",f_advent_ev_stay:"nie ruszaj, zostaw otwarte",f_advent_time:"Zamknij całkiem o",f_advent_time_we:"Zamknij całkiem w weekend o (puste = jak w dni robocze)",f_advent_entity:"Albo zamknij całkiem od razu, gdy ta encja jest włączona",f_advent_invert:"Odwróć: zamknij, gdy się wyłączy (np. lampki)",f_advent_no_trigger:"Bez godziny i bez encji rolety zostają całą noc w pozycji adwentowej.",f_advent_shutters_hint:"Które rolety biorą udział i jak daleko jadą wieczorem, ustawiasz przy rolecie.",f_advent_shutter:"Bierze udział w Adwencie",f_advent_shutter_hint:"Wieczorem tylko do pozycji adwentowej, całkiem zamknięta o godzinie obszaru.",f_advent_area_off:"W obszarze zamykania Adwent nie jest włączony – nic się nie dzieje.",f_advent_pos:"Pozycja adwentowa",f_advent_tilt:"Lamele w pozycji adwentowej",f_md_invalid:"Wpisz jako DD.MM., np. 06.01.",dash_advent_late:"całkiem zamknięte o",dash_advent_trigger:"lub przez",dash_advent_done:"teraz całkiem zamknięte",
  sec_emergency:"Otwarcie awaryjne",sec_emergency_sub:"alarm otwiera wszystkie rolety",f_emg_intro:"Gdy jeden z tych wyzwalaczy (np. czujnik dymu) zgłosi „on”, Shutter Pilot natychmiast otwiera wszystkie rolety – także zamknięte ręcznie – i nie uruchamia dla nich automatycznych przejazdów, dopóki nie potwierdzisz. Ręcznie wszystko nadal możliwe. Markizy i okna dachowe nie biorą udziału. To nie zastępuje certyfikowanego systemu ochrony przeciwpożarowej.",f_emg_entity:"Wyzwalacz {n}",f_emg_resume:"Po potwierdzeniu wznów automatykę",f_emg_resume_hint:"Wyłączone: po potwierdzeniu nic nie jest nadrabiane, obowiązuje następny planowy przejazd. Włączone: rolety jadą tam, gdzie chce je teraz automatyka (jak usługa „Wznów automatykę”).",btn_emg_test:"Przetestuj otwarcie awaryjne",f_emg_test_hint:"Naprawdę uruchamia otwarcie awaryjne: wszystkie rolety jadą w górę. Potem potwierdź w nagłówku. Dotyczy zapisanych ustawień – najpierw zapisz.",f_emg_test_confirm:"Wszystkie rolety naprawdę się teraz otworzą. Kontynuować?",emg_banner_title:"Otwarcie awaryjne aktywne",emg_banner_since:"od {t} – automatyka rolet wstrzymana",emg_banner_trigger:"Wyzwolone przez: {s}",emg_btn_reset:"Potwierdź",emg_reset_blocked:"Wyzwalacz nadal zgłasza: {s}. Potwierdzić mimo to?",f_emg_ignore:"Ignoruj otwarcie awaryjne",f_emg_ignore_hint:"Wyłączone (domyślnie): przy otwarciu awaryjnym ta roleta jedzie w górę, a jej automatyka odpoczywa. Włączone: trzyma się swojej automatyki, jakby nie było awarii.",
  f_copy_pick_window:"– wybierz okno dachowe –",
  f_copy_hint_window:"Kopiuje położenia, warunki, obszar oraz ochronę przed deszczem, wiatrem i mrozem. Encja i nazwa pozostają bez zmian.",
  tab_windows:"Okna dachowe",
  add_window:"Dodaj okno dachowe",
  edit_window:"Edytuj okno dachowe",
  empty_windows_list:"Nie dodano jeszcze żadnego okna dachowego.",
  f_cover_window:"Encja okna",
  sec_window:"Dane podstawowe",
  sec_window_sub:"Encja, nazwa, obszar",
  sec_window_pos:"Położenia",
  sec_window_pos_sub:"zamknięte, szczelina wentylacyjna, całkiem otwarte",
  f_pos_window_closed:"Zamknięte",
  f_pos_window_closed_hint:"Położenie bezpieczne. Tam kieruje ochrona przy deszczu, wietrze lub mrozie.",
  f_pos_window_vent:"Szczelina wentylacyjna",
  f_pos_window_vent_hint:"Jak szeroko okno się otwiera, dopóki spełnione są warunki obszaru.",
  f_pos_window_open:"Całkiem otwarte",
  f_pos_window_open_hint:"Tylko dla ręcznego przycisku otwierania. Automatyka używa szczeliny wentylacyjnej.",
  f_window_auto:"Automatyka dla tego okna dachowego",
  f_window_auto_hint:"Wyłączone oznacza tylko ręcznie. Ochrona nadal obowiązuje.",
  sec_window_guard:"Ochrona przed deszczem, wiatrem i mrozem",
  sec_window_guard_sub:"zamyka okno, gdy trzeba",
  f_window_guard_intro:"Ochrona natychmiast zamyka okno i trzyma je zamknięte przez ustawiony czas blokady. Czujniki są w Ustawieniach; tylko wiatr można ustawić osobno dla okna.",
  f_window_safety_hint:"⚠️ Nie polegaj wyłącznie na tym: między pierwszą kroplą a zamkniętym oknem są stacja pogodowa, Home Assistant i czas pracy silnika. Czujnik deszczu na samym oknie zamyka bez tego łańcucha.",
  sec_window_sun:"Kiedy się otwiera",
  sec_window_sun_sub:"Warunki, okno czasowe",
  f_window_cond_hint:"Bez warunku okno nigdy nie otworzy się samo. Zwykle jest to temperatura wewnętrzna; wysokość i kierunek słońca można wyłączyć.",
  f_convert_to_window:"Przejmij jako okno dachowe",
  f_sun_cond_wrong_way:"Te dwie wartości są odwrócone. To punkt włączenia z punktem wyłączenia PONIŻEJ niego, a nie zakres od–do. W tej postaci druga wartość jest odrzucana, a warunek jest spełniony praktycznie zawsze. Dla zakresu kierunków świata służy «Tylko przy odpowiednim kierunku okna».",
  f_geo_override_values_hint:"Te dwie wartości obowiązują teraz zamiast wartości strefy – niezależnie od tego, czy ich dotkniesz.",
  sec_export:"Eksport ustawień",
  sec_export_sub:"do zgłoszeń błędów na forum",
  f_export_hint:"Tworzy raport ze wszystkimi ustawieniami, bieżącymi odczytami czujników i decyzją o zacienieniu z tej właśnie chwili – dla każdej rolety, wraz z uzasadnieniem. Wklej go na forum, a nikt nie będzie musiał zgadywać, co jest ustawione. Zawiera tylko własne ustawienia Shutter Pilota i nazwy wybranych przez Ciebie encji: żadnych danych logowania ani lokalizacji.",
  btn_export:"Utwórz raport",
  btn_export_copy:"Kopiuj",
  btn_export_copied:"Skopiowano ✓",
  btn_export_download:"Pobierz",
  tab_settings:"Ustawienia",
  f_season_all:"cały rok",
  month_1:"Styczeń",
  month_2:"Luty",
  month_3:"Marzec",
  month_4:"Kwiecień",
  month_5:"Maj",
  month_6:"Czerwiec",
  month_7:"Lipiec",
  month_8:"Sierpień",
  month_9:"Wrzesień",
  month_10:"Październik",
  month_11:"Listopad",
  month_12:"Grudzień",
  sec_basics:"Dane podstawowe",sec_basics_sub:"nazwa, tryb, odstęp między przejazdami",sec_calendar_sub:"święta, losowe przesunięcie, sterowanie ręczne",sec_sunprotect_sub:"wysokość słońca, kierunek, warunki",sec_shutter_sub:"encja, nazwa, automatyka",sec_positions_sub:"otwarte, zamknięte, ochrona przed słońcem, mróz",
  sec_schedule:"Harmonogram",
  sec_schedule_time:"według godziny",
  sec_schedule_brightness:"według jasności",
  sec_schedule_sun:"według położenia słońca",
  sec_calendar:"Kalendarz i obsługa ręczna",
  sec_sunprotect:"Ochrona przeciwsłoneczna",
  sec_light:"Światło",
  sec_light_sub:"włącz przy zamykaniu",
  sec_shutter:"Roleta",
  sec_areas:"Strefy",
  sec_areas_sub:"która strefa steruje w górę i w dół",
  sec_positions:"Pozycje",
  sec_window:"Okno i wietrzenie",
  sec_window_sub:"kontaktrony, pozycja wietrzenia, zabezpieczenie",
  sec_slats:"Lamele",
  sec_storm:"Ochrona przed wiatrem żaluzji",sec_storm_sub:"podnosi się przy wichurze i stoi",f_storm_guard:"Ochrona przed wiatrem dla tej żaluzji",f_storm_guard_hint:"Wyłączone: jak dotąd. Włączone: przy wietrze od razu jedzie do pozycji sztormowej i nie rozpoczyna automatycznych przejazdów (czas, jasność, zacienianie), dopóki trwa wichura. Ręcznie wszystko nadal możliwe. Po wichurze zdejmowana jest tylko blokada, nic nie jest nadrabiane. Ochrona działa także przy wyłączonej automatyce.",f_storm_position:"Pozycja sztormowa",f_storm_tilt:"Lamele podczas wichury",f_guard_rwind:"Czujnik wiatru dla żaluzji",f_guard_lockout_hint_rwind:"Po ostatnim alarmie żaluzja pozostaje zablokowana przez ten czas. Każdy nowy alarm uruchamia czas od nowa.",sec_rwind:"Czujnik wiatru dla żaluzji",sec_rwind_sub:"oddzielnie od markiz",f_rwind_intro:"Czujnik prędkości wiatru z własnym progiem lub binarny czujnik alarmu (on = wichura), na przykład ze stacji pogodowej. Dotyczy wszystkich żaluzji z ochroną bez własnego czujnika. Ustawienia markiz pozostają bez zmian.",f_lock_entity:"Encja blokady",f_lock_entity_hint:"Dopóki jest on, Shutter Pilot nie wysyła temu coverowi nic automatycznego, na przykład przy alarmie wiatru w siłowniku lub podczas mycia okien. Ręczne sterowanie nadal działa. Potem nic nie jest nadrabiane; obowiązuje następny planowy przejazd.",
  f_keep_position:"Pozostaw wysokość bez zmian",f_keep_position_on:"Wysokość zostaje, gdzie jest – jadą tylko lamele.",f_keep_tilt:"Pozostaw lamele bez zmian",f_keep_tilt_on:"Lamele zostają, jak są – jedzie tylko wysokość.",f_tilt_after_position:"Wysyłaj lamele dopiero po osiągnięciu wysokości",f_tilt_after_position_hint:"Wiele siłowników KNX zeruje kąt po przejeździe w pionie. Z tą opcją Shutter Pilot czeka na osiągnięcie wysokości i dopiero wtedy wysyła kąt. Najpóźniej po trzech minutach jest wysyłany w każdym przypadku.",
  btn_reorder:"Zmień kolejność",btn_reorder_done:"Gotowe",reorder_hint:"Rolety jadą od góry do dołu, z opóźnieniem obszaru pomiędzy nimi. Przesuwaj je strzałkami; kolejność zapisuje się po kilku sekundach.",btn_move_up:"W górę",btn_move_down:"W dół",f_guard_no_threshold:"Nie wpisano progu. Bez progu czujnik liczy się jako zagrożenie: markiza pozostaje zwinięta.",f_guard_wrong_way:"Obie wartości do siebie nie pasują: druga to punkt zwolnienia i musi leżeć po bezpiecznej stronie pierwszej. Sprawdź też pole Odwróć znaczenie: przy zbyt niskiej temperaturze musi być zaznaczone.",
  sec_slats_sub:"tylko żaluzje",
  ent_matching:"Pasujące",
  ent_others:"Wszystkie pozostałe",
  ent_more:"… i {n} więcej – uściślij wyszukiwanie",
  clear:"Wyczyść",
  menu:"Menu",
  admin_only:"Konfiguracja jest zastrzeżona dla administratorów.",
  f_shutter_auto:"Automatyka aktywna",
  f_shutter_auto_hint:"Wyłączone: ta roleta nie jest już sterowana przez żadną automatykę – ani według czasu, jasności, położenia słońca, ani kontaktronu okiennego. Ręcznie i przyciskami na pulpicie nadal działa. Przeznaczone dla uszkodzonej rolety, bez utraty jej ustawień.",
  dash_shutter_auto_off:"automatyka wyłączona",
  btn_vent:"Wietrzenie",
  f_window_tilt_sensor:"Dodatkowy czujnik uchylenia (opcjonalnie)",
  f_window_tilt_sensor_hint:"Potrzebne tylko, gdy okno udostępnia dwie osobne encje.",
  f_sun_cond_title:"Dodatkowe warunki",
  f_sun_cond_hint:"Zacienia tylko, gdy warunki są spełnione. Puste = brak warunku.",
  f_sun_cond_a:"Warunek 1 (opcjonalnie)",
  f_sun_cond_b:"Warunek 2 (opcjonalnie)",
  f_sun_cond_on:"Zacieniaj powyżej",
  f_sun_cond_off:"Zwolnij poniżej",
  f_cond_on:"Obowiązuje od",
  f_cond_off:"Anuluj poniżej",
  f_cond_num_hint:"„Anuluj poniżej” może być niższe niż „Obowiązuje od” – odstęp zapobiega migotaniu wokół progu. Puste = ta sama wartość.",
  f_close_cond_both_hint:"Gdy wpisane są oba warunki, wieczorem muszą być spełnione oba.",
  f_sun_cond_num_hint:"Odstęp między progami zapobiega oscylacjom. Puste = ta sama wartość.",
  f_sun_cond_bin_hint:"Przełącznik lub czujnik binarny: spełniony, gdy jest włączony – bez progów.",
  f_cond_invert_label:"Odwróć znaczenie",
  f_cond_invert_hint:"Zaznacz, jeśli ten czujnik zgłasza przeciwieństwo – np. gdy „off” oznacza tutaj w rzeczywistości deszcz lub mróz.",
  filter_entity:"Szukaj…",no_match:"Brak wyników",
  entity_missing:"Nie znaleziono encji – zmieniono nazwę lub jest niedostępna.",
  own_entity_warn:"To przełącznik lub sensor samego Shutter Pilota – pokazuje, co automatyka właśnie zdecydowała. Odczytany jako pomiar tworzy sprzężenie zwrotne. Tutaj należy wskazać prawdziwy czujnik.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Czujnik dni szczególnych (opcjonalnie)",
  f_workday_hint:"Czujnik binarny zgłaszający „on” w zwykłe dni. „off” włącza harmonogram weekendowy – święta, urlop, praca zmianowa i **ferie szkolne**. Przykład: czujnik ferii „on”, gdy trwa szkoła; ustaw „w górę weekend” na 09:00 i zostaw „w dół weekend” puste, wtedy roleta w ferie zostaje opuszczona do dziewiątej. Bez czujnika liczą się sobota i niedziela.",
  f_random_offset:"Losowe przesunięcie (symulacja obecności)",
  f_random_offset_hint:"Przesuwa godziny o ± tę wartość, losowaną raz dziennie. 0 = wyłączone.",
  f_manual_override:"Pozycja ręczna",
  f_manual_override_hint:"Jak długo ręcznie ustawiona pozycja blokuje automatykę.",
  f_override_never:"Do następnego zamknięcia",
  f_override_daily:"Tylko tego samego dnia",
  f_override_next_action:"Automatyka ma pierwszeństwo",
  f_azimuth:"Tylko gdy słońce pada na okna",
  f_azimuth_hint:"Zacienia tylko wtedy, gdy słońce rzeczywiście stoi przed oknami.",
  f_azimuth_preset:"Kierunek świata",
  f_azimuth_min:"Azymut od",
  f_azimuth_max:"Azymut do",
  compass_north:"Północ",
  compass_east:"Wschód",
  compass_south:"Południe",
  compass_west:"Zachód",
  f_tilt:"Sterowanie lamelami (żaluzja)",
  f_tilt_hint:"Ustawia kąt lameli oprócz wysokości.",
  f_tilt_unsupported:"Ta encja nie zgłasza obsługi lameli – ustawienie zostanie zignorowane.",
  f_tilt_open:"Lamele Otwarte",
  f_tilt_closed:"Lamele Zamknięte",
  f_tilt_sun:"Lamele ochrona słoneczna",
  sun_prot_direction:"Kierunek okien",
  sun_azimuth:"Azymut słońca",
  sun_prot_wrong_dir:"słońce nie pada na okna",
  tab_dashboard:"Panel",tab_areas:"Strefy",tab_shutters:"Rolety",
  subtitle:"{a} stref, {s} rolet",loading:"Ładowanie…",
  mode_time:"Czas",mode_brightness:"Jasność",mode_sun:"Pozycja słońca",mode_none:"Bez harmonogramu",
  mode_none_hint:"Strefa nie jeździ ani według godziny, ani jasności czy pozycji słońca – obowiązują tylko zacienianie i wietrzenie. Automatyka strefy musi pozostać włączona. Na koniec dnia zacieniania roleta zawsze się otwiera, w przeciwnym razie nic by jej już nie poruszyło.",
  f_needs_schedule:"Bez trybu sterowania to nie działa: nie ma jazdy w górę ani w dół, do której mogłoby się odnieść. Wartości pozostają zapisane.",
  shutter_s:"roleta",no_shutters:"Brak rolet",auto:"Automatyka",
  btn_up:"W górę",btn_stop:"Stop",btn_down:"W dół",btn_sun:"Osłona słoneczna",
  btn_add:"Dodaj",btn_save:"Zapisz",btn_cancel:"Anuluj",
  empty_areas:"Brak skonfigurowanych stref. Przejdź do zakładki \"Strefy\".",
  empty_areas_list:"Nie utworzono jeszcze żadnych stref.",empty_shutters_list:"Nie utworzono jeszcze żadnych rolet.",
  add_area:"Dodaj strefę",edit_area:"Edytuj strefę",add_shutter:"Dodaj roletę",edit_shutter:"Edytuj roletę",
  col_name:"Nazwa",col_id:"ID",col_mode:"Tryb",col_shutters:"Rolety",
  col_cover:"Encja cover",col_area_up:"Strefa W górę",col_area_down:"Strefa W dół",col_window:"Okno",
  f_name:"Nazwa",f_mode:"Tryb sterowania",f_drive_delay:"Opóźnienie między roletami (sek.)",
  f_sun_protect:"Włącz osłonę słoneczną",f_elev_thresh:"Próg elewacji (°)",
  f_light_entity:"Lampa/przełącznik przy zamykaniu (opcjonalnie)",f_light_brightness:"Jasność lampy (%)",
  f_time_up:"Dzień roboczy w górę",f_time_down:"Dzień roboczy w dół",
  f_time_we_up:"Weekend w górę",f_time_we_down:"Weekend w dół",
  f_sunrise_off:"Offset wschodu (min.)",f_sunset_off:"Offset zachodu (min.)",
  sun_next_rise:"Następny wschód",sun_next_set:"Następny zachód",
  sun_trigger_up:"W górę o",sun_trigger_down:"W dół o",
  f_sun_cond_add:"Wpisz stan i naciśnij Enter",f_sun_cond_add_hint:"Czujnik tekstowy zgłasza tylko swój bieżący stan – pozostałe dodaj tutaj ręcznie. Wielkość liter nie ma znaczenia.",
  f_bound_none:"bez granicy – dotknij, aby ustawić",f_bounds_title:"Najwcześniej / najpóźniej",f_bounds_hint:"Wciąga moment wyliczony z położenia słońca w okno czasowe. Na przykład: jedź według słońca, ale nigdy przed 07:30 i nigdy po 09:00. Puste = bez granicy.",f_bounds_we_hint:"Weekend – puste oznacza, że obowiązuje wartość z dni roboczych.",f_earliest_up:"W górę najwcześniej",f_latest_up:"W górę najpóźniej",f_earliest_down:"W dół najwcześniej",f_latest_down:"W dół najpóźniej",f_we_earliest_up:"WK w górę najwcześniej",f_we_latest_up:"WK w górę najpóźniej",f_we_earliest_down:"WK w dół najwcześniej",f_we_latest_down:"WK w dół najpóźniej",f_shutter_cond_hint:"Warunki tylko dla tego okna, np. czujnik jasności przy oknie albo temperatura pomieszczenia. Zostaw puste, aby użyć warunku strefy.",sec_verify:"Sprawdzanie jazd",sec_verify_sub:"dla rolet gubiących polecenia",f_verify_hint:"Po każdej automatycznej jeździe sprawdza, czy pozycja została faktycznie osiągnięta, i w razie potrzeby powtarza polecenie. Przydatne przy roletach radiowych, które czasem gubią polecenie.",f_verify_enabled:"Sprawdzaj jazdy",f_verify_after:"Sprawdź po",f_verify_tolerance:"Dopuszczalne odchylenie",f_verify_retries:"Ponowne próby",f_verify_event_hint:"Przy ostatecznym niepowodzeniu zapisana wartość zostaje poprawiona i wysłane jest zdarzenie shutter_pilot_cover_failed.",sec_weather:"Pogoda",sec_weather_sub:"podstawa warunków zacienienia",f_weather_entity:"Encja pogodowa",f_weather_hint:"Opcjonalnie. Po wskazaniu Shutter Pilot sam pobiera prognozę na dzień i udostępnia czujniki, które można wybrać w warunkach poniżej.",f_weather_sensors_hint:"Dostępne jako: prognozowana temperatura maksymalna, minimalna i stan pogody.",w_temp_max:"Dzisiejsze maksimum",w_condition:"Dzisiejsza pogoda",w_updated:"Ostatnio pobrano",f_sun_cond_n:"Warunek {n} (opcjonalnie)",f_sun_cond_states:"Dozwolone stany",f_sun_cond_states_hint:"Zacienienie działa tylko wtedy, gdy czujnik zgłasza jeden z wybranych stanów.",f_season:"Sezon zacieniania",f_season_hint:"Zacieniaj tylko w tych miesiącach. Zakres może przechodzić przez nowy rok, np. od października do marca.",sec_altclose:"Zamykanie częściowe",sec_altclose_sub:"np. tylko do połowy w ciepłe wieczory",f_close_cond:"Warunek (opcjonalnie)",f_close_cond_hint:"Gdy warunek jest wieczorem spełniony, rolety z pozycją częściową zamykają się tylko do niej.",f_pos_closed_alt:"Użyj częściowej pozycji zamknięcia",f_pos_closed_alt_val:"Częściowo zamknięta",f_pos_closed_alt_hint:"Obowiązuje tylko, gdy strefa ma warunek zamknięcia i jest on spełniony.",sec_shutter_sun:"Osłona słoneczna",sec_shutter_sun_sub:"potrzebne tylko przy innym kierunku okna",f_geo_override:"Własna orientacja tej rolety",f_geo_override_hint:"Normalnie obowiązują wartości strefy. Włącz tylko wtedy, gdy to okno jest skierowane inaczej niż pozostałe w strefie.",f_elev_min:"Osłona słoneczna od wysokości (°)",
  f_elev_enabled:"Sprawdzaj wysokość słońca",
  f_elev_enabled_hint:"Wyłączone: wysokość słońca nie ma znaczenia, decydują same warunki. Przydatne, gdy przy oknie wisi czujnik jasności – on już mierzy słońce.",
  f_temp_sensor:"Temperatura pomieszczenia (tylko podgląd, opcjonalnie)",
  f_temp_sensor_hint:"Pokazywana na karcie pulpitu i o niczym nie decyduje. Jako warunek czujnik temperatury należy do „Ochrony przed słońcem” lub „Częściowego zamykania”.",
  dash_room_temp:"Temperatura",f_elev_max:"Osłona słoneczna do wysokości (°)",master_switch:"System aktywny",sun_prot_active:"Osłona słoneczna aktywna",sun_prot_inactive:"Osłona słoneczna nieaktywna",sun_prot_range:"Zakres wysokości",
  sun_prot_cond_pending:"Wysokość słońca pasuje – warunki jeszcze niespełnione",f_sun_off_hint:"Plus przesuwa na później, minus na wcześniej: −15 zadziała kwadrans przed wschodem lub zachodem, +15 kwadrans po.",btn_duplicate:"Duplikuj",copy_suffix:"(kopia)",sun_prot_waiting:"Oczekiwanie na odpowiednią wysokość słońca",
  f_blind_drive:"Napęd nie zgłasza pozycji (na ślepo)",f_blind_drive_hint:"Dla radia jednokierunkowego jak Somfy RTS. Shutter Pilot używa wtedy ostatnio wysłanej pozycji.",
  f_copy_from:"Skopiuj ustawienia z",f_copy_pick:"– wybierz roletę –",f_copy_btn:"Zastosuj",f_copy_hint:"Kopiuje pozycje, lamele, zacienienie, warunki, obszary i ustawienia okna. Encja, nazwa i czujniki pozostają bez zmian.",
  f_sunbound_empty:"Puste = brak ograniczenia. Zero jest ograniczeniem: jazda dopiero od wschodu lub zachodu słońca, nigdy wcześniej. Wartość ujemna pozwala wcześniej.",f_sunbound_zero:"Zero blokuje jazdę do wschodu lub zachodu słońca – puste pole oznacza „brak ograniczenia”. Aby jechać wcześniej, wyczyść pole lub wpisz wartość ujemną.",
  f_sunbound_title:"Dodatkowe granice słoneczne",f_sunbound_hint:"Zapobiega jazdom w biały dzień, np. podczas burzy. Puste = bez granicy.",f_b_down_sunset:"W dół nie wcześniej niż X min. przed zachodem",f_b_up_sunrise:"W górę nie wcześniej niż X min. przed wschodem",
  f_blatest_title:"Stała godzina, bez luksów",f_blatest_hint:"W ciemnej porze roku próg luksów bywa nigdy nieosiągnięty – okna powyżej tylko zezwalają, same niczego nie wyzwalają. Ta godzina działa niezależnie od jasności, raz dziennie. Weekend pusty = wartość z tygodnia.",f_blatest_up_enabled:"Najpóźniej w górę o",f_blatest_down_enabled:"Najpóźniej w dół o",
  f_shade_hold:"Utrzymuj zacienienie (min.)",f_shade_hold_hint:"Chmura natychmiast kończy warunek. Zacienienie mimo to pozostaje przez ten czas. 0 = otwórz od razu.",
  sec_drive:"Polecenia jazdy",sec_drive_sub:"Odstęp między dwoma poleceniami",f_min_gap:"Minimalny odstęp między poleceniami",f_min_gap_hint:"Odbiorniki radiowe gubią polecenia docierające jednocześnie. Opóźnienie w obszarze nie wystarcza. Tutaj każde polecenie jest rozdzielane. 0 = wyłączone.",f_min_gap_off:"wyłączone",
  f_frost_cond_sensor:"Wskazówka: po wskazaniu encji pogodowej Shutter Pilot udostępnia czujnik „Shutter Pilot Vorhersage Tiefsttemperatur\".",
  sec_vent:"Automatyczne wietrzenie",sec_vent_sub:"Jazda do pozycji wietrzenia, gdy warunki są spełnione",f_vent_enabled:"Wietrz automatycznie",f_vent_hint:"Dopóki wszystkie warunki są spełnione, rolety jadą do pozycji wietrzenia, a potem wracają. Otwarte okno i ochrona przeciwsłoneczna mają pierwszeństwo.",f_vent_cond:"Warunek",
  sec_frost:"Ochrona przed mrozem przy zamykaniu",sec_frost_sub:"wieczorem zamykać tylko do pozycji ochrony przed mrozem",f_frost_cond:"Warunek (opcjonalnie)",f_frost_cond_hint:"Gdy warunek jest spełniony, rolety z pozycją ochrony przed mrozem (przy rolecie w „Pozycjach”) wieczorem zamykają się tylko do niej, żeby lamele nie przymarzły do ramy. Reszta działa według harmonogramu. Ma pierwszeństwo przed częściowym zamykaniem. Jeśli przy mrozie nic ma się nie ruszać, to jest blokada mrozowa (ustawienia i przy rolecie) – osobna funkcja.",f_pos_closed_frost:"Ustaw pozycję mrozową",f_pos_closed_frost_hint:"Zostawia szczelinę, aby roleta nie przymarzła.",f_pos_closed_frost_val:"Pozycja ochrony przed mrozem (wieczór)",f_sun_cond_on_below:"Włącz poniżej",f_sun_cond_off_above:"Wyłącz powyżej",f_sun_cond_num_inv_hint:"Ochrona włącza się poniżej pierwszej wartości i działa, dopóki nie zostanie przekroczona druga.",
  sun_bound_earliest:"nie wcześniej niż",sun_bound_latest:"nie później niż",sun_jitter:"Obecność",
  sun_elevation:"Aktualna elewacja",sun_offset:"Offset",
  dash_shutter_role_up:"Tylko w górę przez tę strefę",
  dash_shutter_role_down:"Tylko w dół przez tę strefę",
  dash_shutter_role_both:"W górę i w dół przez tę strefę",
  dash_current_lux:"Aktualnie",
  f_brightness_sensor:"Czujnik jasności",f_lux_up:"Próg lux w górę",f_lux_down:"Próg lux w dół",
  f_lux_hint:"Suwak obejmuje zakres precyzyjny; pole obok przyjmuje dowolną wartość. Czujniki zewnętrzne latem podają dziesiątki tysięcy luksów.",
  f_lux_hold:"Minimalny czas przy progu",f_lux_hold_hint:"0 = pierwszy odczyt uruchamia. W przeciwnym razie wartość lux musi utrzymywać się poniżej progu w dół (lub powyżej progu w górę) przez tyle minut z rzędu. Wychwytuje błędny odczyt czujnika (restart stacji pogodowej, zanik radia zgłaszający 0 lx), który inaczej zamknąłby cały dom w biały dzień. Wystarczą 2–3 minuty.",
  f_lux_wrong_way:"Próg podnoszenia powinien być powyżej progu opuszczania: w górę powyżej, w dół poniżej. Jeśli jest niżej, między obiema wartościami obowiązują obie reguły naraz – a gdy nakładają się jeszcze okna czasowe, roleta zaczyna się wahać.",
  f_w_up_from:"Dzień roboczy góra od",f_w_up_to:"Dzień roboczy góra do",f_w_down_from:"Dzień roboczy dół od",f_w_down_to:"Dzień roboczy dół do",
  f_we_up_from:"Weekend góra od",f_we_up_to:"Weekend góra do",f_we_down_from:"Weekend dół od",f_we_down_to:"Weekend dół do",
  f_cover:"Roleta / Cover",f_cover_dup:"Ta encja cover jest już dodana jako „{name}”. Ta sama roleta dwa razy, w różnych strefach, jeździ w górę i w dół co minutę.",f_window_sensor:"Czujnik okna (opcjonalnie)",
  f_win_open:"Stan okna 'otwarte'",f_win_tilt:"Stan okna 'uchylone'",f_win_tilt_none:"Wyłączone",
  f_win_state_now:"Kontaktron zgłasza teraz:",f_win_state_mismatch:"binary_sensor nigdy nie przyjmuje tego stanu – kontaktron byłby zawsze uznawany za zamknięty. Wybierz „on” lub „off”.",
  f_pos_win_open:"Pozycja przy otwartym oknie",f_pos_win_tilt:"Pozycja przy uchylonym oknie",f_pos_win_2state:"Pozycja przy otwartym oknie",
  f_pos_win_tilt_2state_hint:"Twój kontaktron zgłasza tylko otwarte i zamknięte – nie rozróżnia stanu „uchylone”. Dlatego ta jedna wartość obowiązuje w obu przypadkach. Ustaw powyżej stan uchylenia, aby uzyskać dwie osobne pozycje.",
  f_lock:"Blokada bezpieczeństwa",f_min_pos:"Minimalna pozycja przy otwartych drzwiach",
  f_area_up:"Strefa (W górę)",f_area_down:"Strefa (W dół)",
  f_pos_open:"Pozycja Otwarta",f_pos_closed:"Pozycja Zamknięta",f_pos_sun:"Pozycja osłony słonecznej",
  f_refrun:"Przejazd referencyjny (żaluzja)",f_refrun_hint:"W stałych odstępach roleta raz w nocy jedzie do skonfigurowanych pozycji otwartej i zamkniętej i wraca, aby pozycja i kąt lamel nie rozjeżdżały się z miesiącami. Pomijany (i powtarzany później) przy wyłączonej automatyce, blokadzie, burzy, prywatności lub otwartym oknie. Do testu użyj usługi „Przejazd referencyjny”.",f_refrun_days:"Odstęp (dni)",f_refrun_time:"Godzina",f_refrun_weekday:"Dzień tygodnia",f_refrun_any:"dowolny",f_refrun_monthday:"Dzień miesiąca (0 = wył.)",f_refrun_day_hint:"Z dniem tygodnia jedzie w pierwszy pasujący dzień po upływie odstępu. Z dniem miesiąca raz w miesiącu tego dnia (31 = ostatni dzień miesiąca); odstęp wtedy nie obowiązuje.",f_refrun_full:"Jedź do prawdziwych krańców",f_refrun_full_hint:"Zamiast własnych pozycji otwartej i zamkniętej jedź całkiem w górę (100 %) i całkiem w dół (0 %), odwrotnie przy odwróconej skali.",f_open2:"Drugi etap otwarcia (później całkiem w górę)",f_open2_hint:"Zwykłe poranne otwarcie zostaje jak ustawione (np. tylko otwarcie lamel, wysokość bez zmian). Od podanej godziny i gdy warunek jest spełniony, roleta jedzie raz dziennie do drugiej pozycji. Tylko po faktycznie wykonanym porannym przejeździe, nie po ręcznym ruchu, przy otwartym oknie, prywatności lub zacienianiu.",f_open2_time:"Godzina",f_open2_entity:"Warunek (puste = brak)",f_open2_pos:"Pozycja (drugi etap)",f_open2_tilt:"Lamele (drugi etap)",f_close2:"Drugi etap zamykania (później pozycja nocna)",f_close2_hint:"Zwykłe wieczorne zamknięcie zostaje jak ustawione (np. wysokość 0, lamele 80). Gdy na zewnątrz jest całkiem ciemno – albo od podanej godziny, albo gdy warunek jest spełniony; wszystko, co ustawione, musi być spełnione – roleta jedzie raz na noc do drugiej pozycji. Tylko po wieczornym przejeździe, który faktycznie osiągnął zwykłą pozycję zamkniętą (nie w ciepły wieczór ani przy mrozie), i nie po ręcznym ruchu, przy otwartym oknie, prywatności lub blokadzie.",f_close2_lux_entity:"Czujnik jasności (puste = brak)",f_close2_lux:"Ciemno przy najwyżej (lx)",f_close2_minutes:"Ciemno przez",f_close2_time:"Nie wcześniej niż (puste = zawsze)",f_close2_no_trigger:"Bez czujnika jasności, godziny lub warunku drugi etap zamykania nigdy nie ruszy.",f_close2_pos:"Pozycja (drugi etap zamykania)",f_close2_tilt:"Lamele (drugi etap zamykania)",f_pos_open_frost:"Ustaw pozycję przeciwmrozową przy otwieraniu",f_pos_open_frost_hint:"Przy mrozie roleta rano jedzie tylko do tej pozycji zamiast całkiem do skrzynki, gdzie pod śniegiem może przymarznąć. Obowiązuje ten sam warunek mrozu co przy zamykaniu – ten z obszaru, który podnosi roletę.",f_pos_open_frost_val:"Pozycja przeciwmrozowa (rano)",f_insect:"Ochrona przed owadami (raz dziennie na chwilę całkiem w górę)",f_insect_hint:"Przeciw gniazdom os w skrzynce: raz dziennie w oknie czasowym roleta jedzie do górnego krańca i zaraz wraca, łącznie z lamelami – także z zacieniania. Pomijane, jeśli tego dnia już była całkiem na górze, i czeka przy otwartym oknie, prywatności, blokadzie, burzy, mrozie lub wyłączonej automatyce.",f_insect_from:"Nie wcześniej niż",f_insect_to:"Nie później niż",f_insect_temp_entity:"Czujnik temperatury (puste = brak)",f_insect_temp_min:"Dopiero od (°C)",f_insect_entity:"Warunek, np. nikogo w domu (puste = brak)",f_privacy_sun:"Druga pozycja, gdy słońce stoi przed oknem",f_privacy_sun_hint:"Używa wysokości słońca i kierunku świata z zacieniania tego obszaru. Gdy słońce jest przed oknem (odblask na TV), prywatność używa tej drugiej pozycji i wraca do pierwszej, gdy słońce odejdzie.",f_privacy_sun_pos:"Pozycja przy słońcu",f_privacy_sun_tilt:"Lamele przy słońcu",btn_tilt_less:"Lamele −10 %",btn_tilt_more:"Lamele +10 %",
  f_insect_invert:"Odwróć: jedź, gdy warunek jest wyłączony",
  f_privacy_entity:"Encja prywatności",f_privacy_hint:"Dopóki ta encja jest włączona (łazienka zajęta, światło), roleta stoi w pozycji prywatności. Ma pierwszeństwo przed porannym otwarciem, osłoną słoneczną i wietrzeniem; wieczorne zamykanie działa dalej. Potem wraca lub nadrabia wstrzymane otwarcie.",f_privacy_invert:"Odwróć (aktywne, gdy wyłączona)",f_privacy_pos:"Pozycja prywatności",f_privacy_tilt:"Lamele prywatności",
  f_privacy2_entity:"Druga encja prywatności (ma pierwszeństwo)",f_privacy2_hint:"Opcjonalnie, np. kąpiel lub prysznic. Dopóki jest włączona, obowiązuje ta pozycja zamiast pierwszej. Gdy się wyłączy, a pierwsza nadal jest włączona, znów obowiązuje pierwsza.",f_privacy2_pos:"Pozycja drugiego stopnia",f_privacy2_tilt:"Lamele drugiego stopnia",
  f_sp_lvl_title:"Poziomy osłony słonecznej",f_sp_lvl_hint:"Do trzech dodatkowych poziomów ponad zwykłą osłoną, każdy z własnym warunkiem (np. jasność 2 000 / 4 000 / 6 000 lx). Wygrywa najwyższy spełniony poziom, także z drugą pozycją. Pozycję i lamele ustawia się dla każdej rolety; poziom bez wpisu jest pomijany.",f_sp_lvl_cond:"Warunek poziomu",f_sp_lvl_hold:"Czas podtrzymania poziomów (min.)",f_shade_pause:"Pauza po ręcznym ruchu",f_shade_pause_hint:"Jeśli ręcznie zmienisz wysokość lub lamele, gdy słońce stoi przed oknem, zacienianie zostawia tę roletę w spokoju, aż słońce opuści okno (kierunek, wysokość, okres, przedział czasu). Zanikający warunek, np. chmura, nie kończy pauzy. Wieczorny przejazd i tak nastąpi.",f_shade_pause_max:"Najdłuższa pauza (0 = aż słońce odejdzie)",f_sp_lvl_hold_hint:"Gdy warunek wyższego poziomu ustąpi, roleta zostaje tam tyle czasu, zanim wróci do niższego (chmury). 0 = od razu.",f_pos_lvl:"Poziom osłony",f_pos_lvl_hint:"Jedzie na poziom, gdy tylko spełniony jest jego warunek w obszarze. Poziom bez wpisu jest dla tej rolety pomijany.",f_pos_lvl_val:"Pozycja tego poziomu",f_tilt_lvl:"Lamele tego poziomu",
  f_tilt_hand:"Wykrywaj ręczną zmianę lamel",f_tilt_hand_hint:"Jeśli ręcznie zmieniono tylko kąt lamel (wysokość bez zmian), liczy się to jak ręczny przejazd: oczekujące nadrabianie i cykl okna są odrzucane, a obowiązuje ustawienie nadpisania obszaru. Przez 15 s po każdym przejeździe nic nie jest wykrywane, bo niektóre aktory krótko zgłaszają błędne kąty. Wyłączone: zmiany kąta są ignorowane jak dotąd.",
  f_lock_replay:"Nadrabiaj powrót po blokadzie",f_lock_replay_hint:"Jeśli encja blokady wstrzymuje powrót po zamknięciu okna (np. aktor blokujący się sam przy otwartych drzwiach), roleta wraca do zapamiętanej wysokości, gdy tylko blokada ustąpi, a okno jest zamknięte. Wyłączone: zostaje, gdzie jest.",
  f_window_react:"Przy otwarciu okna jechać na pozycję wietrzenia",f_window_react_hint:"Wł.: gdy okno zostanie otwarte lub uchylone, roleta jedzie na pozycję powyżej i wraca po zamknięciu. Wył.: kontaktron niczego nie porusza, tylko wstrzymuje automatyczne ruchy, dopóki okno jest otwarte (z nadrobieniem). Przydatne dla drzwi i żaluzji fasadowych.",f_drive_after_up:"Nadrabiaj także otwieranie",f_drive_after_up_hint:"Jeśli otwarcie (czas lub jasność) jest należne, a okno jest otwarte lub uchylone, zostanie wykonane po zamknięciu, wraz z kątem lamel. Przydatne, gdy otwarte i zamknięte mają tę samą pozycję (żaluzja). Niezależne od opcji nadrabiania powyżej.",
  f_drive_after:"Nadrobić gdy okno otwarte lub uchylone",f_drive_after_hint:"Jeśli okno jest otwarte lub uchylone, gdy roleta ma się zamknąć, ruch czeka i wykona się, gdy tylko okno zostanie zamknięte. Do tego czasu roleta stoi – chyba że zaznaczono następne pole („od razu jechać na pozycję wietrzenia”).",
  f_win_debounce:"Opóźnienie przy zamykaniu (sek.)",f_win_debounce_hint:"Jak długo musi utrzymać się stan „zamknięte”, zanim roleta wróci. 0 = natychmiast.",
  f_win_open_delay:"Opóźnienie przy otwieraniu (sek.)",f_win_open_delay_hint:"Niektóre czujniki zgłaszają „uchylone” i „otwarte” jedno po drugim. Jak długo stan musi się utrzymać, zanim roleta ruszy; potem kontaktron jest odczytywany ponownie i roleta jedzie jeden raz. 0 = natychmiast.",
  f_win_keep_open:"Zostaw otwartą przed otwarciem (min)",f_win_keep_open_hint:"Jeśli planowe otwarcie nastąpi w tym czasie, roleta zostaje podniesiona po zamknięciu okna. Nie dotyczy trybu jasności ani zablokowanego otwarcia. 0 = wył.",
  f_win_close_delay:"Opóźnij powrót po zamknięciu (min)",f_win_close_delay_hint:"Jak długo roleta czeka po zamknięciu okna lub drzwi, zanim wróci – dodatkowo do opóźnienia powyżej. Z myślą o drzwiach tarasowych zimą: wyjść, zamknąć drzwi i nie zostać na zewnątrz. Ponowne otwarcie drzwi zaczyna odliczanie od nowa. 0 = wył.",
  mode_label:"Widok",mode_simple:"Prosty",mode_expert:"Ekspert",mode_simple_hint:"Pokazuje tylko harmonogram, pozycje i kontakt okienny. To, czego już używasz, pozostaje widoczne.",mode_expert_hint:"Pokazuje wszystkie funkcje.",mode_badge:"Ekspert",mode_hidden:"Widok prosty: w widoku eksperta jest jeszcze {n} ustawień.",mode_show_all:"Pokaż wszystko",wiz_title:"Witamy w Shutter Pilot",wiz_intro:"Trzy kroki do pierwszej automatyki. Wszystko można później zmienić.",wiz_area_title:"Która strefa?",wiz_area_hint:"Strefa grupuje rolety, które poruszają się razem – na przykład piętro albo cały dom.",wiz_area_new:"Nowa strefa",wiz_area_default:"Strefa dzienna",wiz_mode_title:"Według czego mają się poruszać?",wiz_covers_title:"Które rolety do niej należą?",wiz_covers_none:"W Home Assistant nie znaleziono żadnej rolety.",wiz_need_name:"Podaj nazwę.",wiz_need_cover:"Wybierz co najmniej jedną roletę.",wiz_need_sensor:"Wybierz czujnik jasności.",wiz_back:"Wstecz",wiz_next:"Dalej",wiz_finish:"Skonfiguruj",wiz_skip:"Pomiń",wiz_start:"Konfiguracja z przewodnikiem",wiz_done_hint:"Kolejne strefy i rolety dodasz w zakładkach powyżej. Widok eksperta pokazuje więcej funkcji.",
  sec_cold:"Blokada mrozowa rolet",sec_cold_sub:"wstrzymuje automatyczne przejazdy podczas mrozu",f_cold_intro:"Jeden czujnik temperatury zewnętrznej dla wszystkich rolet z zaznaczoną blokadą mrozową. Poniżej pierwszej wartości blokuje, powyżej drugiej zwalnia. Uszkodzony czujnik nie uruchamia blokady i nie kończy trwającej.",guard_reason_cold:"Blokada mrozowa",f_guard_cold:"Temperatura zewnętrzna (blokada mrozowa)",f_guard_lockout_hint_cold:"Po mrozie blokada trwa jeszcze tak długo. 0 = zwolnij od razu, zwykle wystarczają progi.",f_cold_catch_up:"Nadrób po mrozie",f_cold_catch_up_hint:"Gdy blokada się kończy, roleta jedzie tam, gdzie chce jej teraz harmonogram (np. rano otwarta). Nic nie jest nadrabiane, jeśli w międzyczasie przesunąłeś ją ręcznie, okno jest otwarte lub automatyka jest wyłączona.",sec_frostlock:"Blokady",sec_frostlock_sub:"wstrzymują automatyczne przejazdy",f_frost_lock:"Blokada mrozowa dla tej rolety",f_frost_lock_hint:"Wyłączone: jak dotąd. Włączone: dopóki mrozi (Ustawienia → Blokada mrozowa rolet), Shutter Pilot nie rozpoczyna sam żadnego przejazdu tej rolety – ani harmonogramu, cieniowania, wietrzenia, kontaktronu, prywatności, drugiego otwarcia ani przejazdu referencyjnego. Jedyny wyjątek: pozycja podczas mrozu, na którą jedzie na początku mrozu (tylko przy włączonej automatyce i zamkniętym oknie). Ręcznie i przez usługi wszystko jest możliwe.",f_frost_lock_pos_on:"Jedź na pozycję podczas mrozu",f_frost_lock_position:"Pozycja podczas mrozu",f_frost_lock_tilt_on:"Ustaw lamele podczas mrozu",f_frost_lock_tilt:"Lamele podczas mrozu",f_guard_no_threshold_cold:"Nie podano progu. Bez „Blokuj poniżej” blokada mrozowa nigdy nie blokuje.",f_guard_wrong_way_cold:"Obie wartości do siebie nie pasują: „Zwolnij powyżej” musi być równe lub wyższe niż „Blokuj poniżej”, inaczej jest ignorowane.",f_guard_bin_hint_cold:"„on” oznacza mróz – blokada działa, dopóki czujnik zgłasza „on”.",f_guard_states_hint_cold:"Jeśli czujnik zgłosi jeden z tych stanów, uznaje się to za mróz i blokada jest aktywna.",f_guard_lockout_cold:"Czas blokady po ustaniu mrozu",f_cold_high_warn:"„Blokuj poniżej {x}” jest nietypowo wysokie – rolety często stałyby w miejscu.",f_frost_lock_no_sensor:"W ustawieniach nie wybrano jeszcze czujnika temperatury dla blokady mrozowej – pozostaje bez efektu.",
  pick_entity:"Wybierz encję…",confirm_del_area:"Usunąć strefę \"{id}\"?",confirm_del_shutter:"Usunąć roletę?",
  /* Markisen */
  tab_awnings:"Markizy",
  f_shade_from:"Zacienianie najwcześniej od",
  f_shade_to:"Zacienianie tylko do",
  f_shade_hours_hint:"Każda granica jest osobno opcjonalna. Wysokość, kierunek i warunki opisują słońce – to opisuje domowników: „w ferie zacieniać dopiero od dziewiątej”. Okno przez północ nie istnieje.",
  f_shade_hours_shutter_hint:"Puste oznacza, że obowiązuje wartość strefy. Pomyślane dla tego jednego pokoju, który potrzebuje innej reguły.",
  f_guard_global_only:"Ochrona przed deszczem i mrozem obowiązuje w całym domu i znajduje się w ustawieniach.",
  f_copy_pick_awning:"– wybierz markizę –",
  f_copy_hint_awning:"Kopiuje położenia, wysunięcie, zacienienie, warunki, strefę zacienienia oraz ochronę przed wiatrem i deszczem. Encja i nazwa pozostają bez zmian.",
  add_awning:"Dodaj markizę",
  edit_awning:"Edytuj markizę",
  empty_awnings_list:"Nie dodano jeszcze żadnej markizy.",
  col_area_shade:"Strefa zacienienia",
  col_guard:"Ochrona",
  guard_free:"wolna",
  guard_barred:"zablokowana",
  guard_release_in:"zwolnienie za {min} min",
  guard_reason_wind:"Wiatr",
  guard_reason_rain:"Deszcz",
  guard_reason_ice:"Mróz",
  guard_lockout_running:"trwa blokada",
  guard_sensor_dead:"czujnik nic nie zgłasza",
  sec_awning:"Markiza",
  sec_awning_sub:"Encja, nazwa i strefa zacienienia",
  sec_awning_pos:"Wysuwanie",
  sec_awning_pos_sub:"Położenie spoczynkowe, zacienienie i podążanie za słońcem",
  sec_awning_guard:"Ochrona przed wiatrem i deszczem",
  sec_awning_guard_sub:"Własne czujniki zamiast globalnych",
  sec_awning_dusk:"Chowaj o zmierzchu",
  sec_awning_dusk_sub:"Bez automatycznego ponownego rozłożenia",
  f_awning_dusk_cond:"Czujnik zmierzchu",
  f_awning_dusk_hint:"Chowa się raz, gdy warunek jest spełniony, i nigdy sama nie rozkłada się ponownie – rozkładanie pozostaje zadaniem osłony przeciwsłonecznej (jeśli włączona) lub czynnością ręczną. Bez czujnika nic się nie dzieje.",
  sec_awning_sun:"Zacienienie",
  sec_awning_sun_sub:"Położenie słońca i warunki",
  sec_guard:"Ochrona markiz przed wiatrem i deszczem",
  sec_guard_sub:"Dotyczy każdej markizy bez własnego czujnika",
  sec_guard_none:"Brak jeszcze markizy ani okna dachowego – działa dopiero po dodaniu",
  f_cover_awning:"Encja markizy",
  f_cover_is_shutter:"„{name}” jest już dodany jako roleta. Konwersja zmieni go w markizę – ustawienia okna, lameli i zamykania zostaną usunięte.",
  f_convert_to_awning:"Zmień na markizę",
  f_awning_auto:"Automatyka tej markizy",
  f_awning_auto_hint:"Wyłączona oznacza brak zacienienia. Ochrona przed wiatrem i deszczem działa dalej.",
  f_area_shade:"Strefa zacienienia",
  f_area_shade_hint:"Ta strefa dostarcza wysokość słońca, kierunek okien, warunki i czas przytrzymania. Markiza nie działa według harmonogramu.",
  f_pos_retracted:"Położenie spoczynkowe (schowana)",
  f_pos_retracted_hint:"Dokąd jedzie markiza, gdy zacienienie nie jest potrzebne – zwykle 0 %.",
  f_pos_extended:"Zacienienie (wysunięta)",
  f_pos_extended_hint:"Jak daleko wysuwa się do zacienienia. Napędy bez informacji o położeniu jadą tylko całkiem do środka lub całkiem na zewnątrz.",
  f_track:"Wysuwaj dalej, gdy słońce opada",
  f_track_hint:"Przy wysokim słońcu wystarczy mały wysięg; gdy opada, ta sama powierzchnia wymaga większego. Dwa punkty oparcia i prosta między nimi.",
  f_track_high_elev:"Słońce wysoko przy",
  f_track_high_pos:"… wysuń wtedy do",
  f_track_low_elev:"Słońce nisko przy",
  f_track_low_pos:"… wysuń wtedy do",
  f_track_step:"Minimalna zmiana",
  f_track_step_hint:"Mniejsze zmiany nie są wykonywane – inaczej napęd pracowałby o kilka procent co minutę.",
  f_guard_intro:"Powyżej progu: natychmiast schować i już nie wysuwać. Bez czujnika nie ma ochrony; przy czujniku, który nic nie zgłasza, markiza zostaje schowana.",
  f_guard_ignores_switches:"⚠️ Ochrona działa nawet przy wyłączonym wyłączniku głównym i wyłączonej automatyce. Wyłączyć ją można tylko usuwając czujnik.",
  f_guard_wind:"Czujnik wiatru",
  f_guard_rain:"Czujnik deszczu",
  f_guard_ice:"Czujnik temperatury (mróz)",
  f_guard_inherits:"Zostaw puste: obowiązuje czujnik z ustawień.",
  f_guard_on_above:"Schowaj powyżej",
  f_guard_off_below:"Zwolnij ponownie poniżej",
  f_guard_on_below:"Zablokuj poniżej",
  f_guard_off_above:"Zwolnij ponownie powyżej",
  f_guard_hyst_hint:"Te dwie wartości to punkt załączenia i punkt zwolnienia za nim, a nie zakres. Bez odstępu ochrona ciągle przełącza się przy progu.",
  f_guard_bin_hint:"„on” liczy się jako zagrożenie – markiza się chowa.",
  dash_all_title:"Wszystkie strefy",
  dash_sunrise:"Wschód słońca",
  dash_sunset:"Zachód słońca",
  dash_temp_max:"Maksimum dzisiaj",
  dash_condition:"Pogoda dzisiaj",
  dash_auto_all_on:"Automatyka wszystko wł.",
  dash_auto_all_off:"Automatyka wszystko wył.",
  dash_prot_all_on:"Zacienianie wszystko wł.",
  dash_prot_all_off:"Zacienianie wszystko wył.",
  f_my_position:"Pozycja „My” (przycisk lub skrypt)",
  f_my_position_hint:"Tylko dla napędów, które nie zgłaszają pozycji. Somfy RTS i pokrewne znają jedną wyuczoną pozycję pośrednią; bez niej każda pozycja pośrednia kończy się na krańcówce.",
  f_my_position_pct:"Jakiej pozycji odpowiada „My”",
  f_my_position_pct_hint:"Jeśli przejazd różni się najwyżej o 15 %, naciskany jest ten przycisk zamiast wysyłania pozycji.",
  f_guard_states_hint:"Wybrane stany liczą się jako zagrożenie – markiza chowa się i zostaje schowana.",
  f_vent_while_open:"Przy otwartym lub uchylonym oknie zjechać do pozycji wietrzenia",
  f_vent_while_open_hint:"Bez tej opcji roleta stoi tam, gdzie jest, dopóki okno jest otwarte lub uchylone. Z nią zjeżdża do pozycji dla „otwarte“ lub „uchylone“, tak nisko, jak pozwala ochrona przed zatrzaśnięciem; pełny przejazd pozostaje zaplanowany.",
  f_guard_lockout:"Blokada po ostatnim przekroczeniu",
  f_guard_lockout_hint_wind:"Podmuch mija w dwadzieścia sekund, a markiza i tak nie powinna od razu wyjechać. Każde nowe przekroczenie uruchamia czas od nowa.",
  f_guard_lockout_hint_rain:"Po ostatniej kropli tkanina jest jeszcze mokra. Ten czas trzyma markizę w środku, aż zdąży wyschnąć. Każdy nowy deszcz uruchamia go od nowa.",
  f_guard_lockout_hint_ice:"Mróz nie przychodzi w podmuchach – zwykle wystarczy sam próg, dlatego domyślnie jest 0. Czas ustaw tylko wtedy, gdy markiza ma poczekać po odmarznięciu.",
  f_shade_release_opens:"Otworzyć ponownie po zakończeniu dnia zacieniania",
  f_shade_release_opens_hint:"Gdy słońce spadnie poniżej ustawionego zakresu, roleta inaczej zostaje na wysokości zacieniania, aż zamknie ją plan wieczorny. W trybie słonecznym to minuty, w trybie jasności i czasowym mogą to być godziny. Zaznaczone – podnosi się od razu.",
  f_shade_only_when_open:"Zacieniać tylko to, co już otwarte",
  f_shade_only_when_open_hint:"Zacienianie i otwieranie to to samo polecenie z inną liczbą: jeszcze zamknięta roleta zostaje więc podniesiona do wysokości zacieniania. Zaznaczone – zostaje na dole, aż otworzy się normalnie.",
  f_sp_alt_title:"Druga pozycja zacieniania",
  f_sp_alt_hint:"Dopóki warunek jest spełniony, rolety z drugą pozycją zacieniania jadą do niej zamiast do zwykłej. Pomyślane pod „niżej przy upale\" – wystarczy przełącznik, harmonogram albo temperatura. Sama pozycja jest ustawiana przy rolecie.",
  f_sp_alt_cond:"Warunek (opcjonalnie)",
  f_pos_sun_alt:"Ustaw drugą pozycję zacieniania",
  f_pos_sun_alt_hint:"Używana, dopóki spełniony jest warunek obszaru „druga pozycja zacieniania\". Bez tego warunku pozostaje bez efektu.",
  f_pos_sun_alt_val:"Pozycja przy drugim zacienianiu",
  f_pos_sun_entity:"Pozycja zacieniania z encji (opcjonalnie)",
  f_pos_sun_entity_hint:"Liczba od 0 do 100 z pomocnika lub szablonu. Ma pierwszeństwo przed obiema stałymi pozycjami i działa od razu, także w trakcie zacieniania. Wartość nieczytelna lub spoza 0–100 pozostawia ustawioną pozycję.",
  f_shading_enabled:"Bierze udział w zacienianiu",
  f_shading_enabled_hint:"Odznaczenie wyłącza z zacieniania tylko tę roletę – harmonogram, wietrzenie i kontaktron okienny działają dalej. Przełącznik automatyki przy rolecie zatrzymuje natomiast wszystko, łącznie z porannym otwieraniem.",
  sec_noup:"Blokada otwierania",
  sec_noup_sub:"weekend, ferie, urlop",
  f_noup_intro:"Dotyczy tylko automatycznego otwierania. Zamykanie i zacienianie działają dalej – inaczej dom stałby otwarty przez cały wieczór.",
  f_sun_by_elev:"Steruj według wysokości słońca zamiast przesunięcia",f_sun_by_elev_hint:"Ruch następuje, gdy słońce osiągnie ustawioną wysokość. 0° to w przybliżeniu wschód/zachód, -6° koniec zmierzchu cywilnego. Granice czasowe i losowe przesunięcie nadal obowiązują. Jeśli wysokość nie zostanie osiągnięta, obowiązuje wschód/zachód z przesunięciem.",f_sun_up_elev:"Otwieraj przy wysokości słońca",f_sun_down_elev:"Zamykaj przy wysokości słońca",f_no_up_catch_up:"Nadrób wstrzymane otwarcie",f_no_up_catch_up_hint:"Jeśli warunek wstrzymał otwarcie i przestaje obowiązywać, gdy wciąż jest dzień, rolety otwierają się raz. Po restarcie lub zapisie nic nie jest nadrabiane.",f_shade_needs_sensors:"Bez wartości czujnika nie zacieniaj",f_shade_needs_sensors_hint:"Jeśli czujnik warunku nic nie podaje, zacienianie się nie rozpoczyna. Trwające pozostaje. Bez zaznaczenia czujnik jest pomijany.",f_we_no_up:"W weekend w ogóle nie otwierać",
  f_we_no_up_hint:"Pospać dłużej zamiast wstawać później. Jeśli powyżej ustawiono czujnik dni szczególnych, decyduje on – obejmuje to święta, ferie i pracę zmianową, a kto pracuje w soboty, może uznać sobotę za dzień roboczy.",
  f_no_up_cond:"Warunek „nie otwierać\\u201d",
  f_no_up_hint:"Dopóki jest spełniony, roleta rano zostaje na dole. Pasuje pomocnik ferii lub urlopu (wł./wył.), pomocnik harmonogramu albo lista wyboru. Brak ustawienia lub nieczytelny czujnik oznacza: jedź.",
  f_window_sensor_2:"Drugi kontaktron okienny (opcjonalnie)",
  f_window_sensor_2_hint:"Do okien dwuskrzydłowych z jednym kontaktronem na skrzydło. Oba są czytane razem: okno jest otwarte, gdy zgłosi to którykolwiek z nich. Obowiązują te same stany co wyżej.",
  sun_prot_switched_off:"Zacienianie wyłączone",
  f_guard_grace:"Karencja przy martwym czujniku",
  f_guard_grace_hint:"Wysuwanie jest zablokowane od pierwszej sekundy. Dopiero po tym czasie wysunięta markiza zostaje też schowana – czujnik, który zniknie przy restarcie, nie powinien schować całego domu.",
  f_awning_cond_hint:"Warunki markizy zastępują warunki strefy – puste oznacza, że obowiązuje wartość strefy.",
  btn_extend:"Wysuń",
  btn_retract:"Schowaj",
  btn_extend_barred:"Zablokowane – aktywna ochrona przed wiatrem lub deszczem",
},
pt:{
  wiz_again:"Criar área com o assistente",wiz_intro_again:"Em três passos: área, horários, estores. Os estores já configurados não são propostos.",wiz_covers_all_done:"Todos os estores do Home Assistant já estão configurados.",
  f_no_down_latest:"Fechar o mais tardar às",f_no_down_latest_hint:"Nessa altura a área fecha na mesma, mesmo que a condição ainda se verifique – caso um sensor de presença fique preso ou alguém adormeça no sofá. Possível depois da meia-noite (p. ex. 00:30). Vazio: sem limite.",
  sec_nodown:"Ainda não fechar",sec_nodown_sub:"Presença, TV – o fecho da noite espera",f_no_down_cond:"Não fechar enquanto",f_no_down_hint:"Enquanto isto se verificar, o fecho da noite desta área espera, p. ex. um sensor de presença na sala. Depois é recuperado, enquanto a noite durar. Vale para hora, sol e luminosidade; movimentos manuais e serviços ficam livres. Não definido ou sensor ilegível significa: fechar.",f_no_down_delay:"Tempo de espera",f_no_down_delay_hint:"Quanto tempo a condição tem de ter terminado antes de fechar – p. ex. cinco minutos de sala vazia. Se alguém voltar, o tempo recomeça.",
  f_window_none:"Sem contacto de janela não há aqui definições de janela. Escolha um contacto acima para definir posição de ventilação, proteção contra bloqueio e recuperação.",f_privacy_tv:"Um televisor (media_player) também serve: a reproduzir, em pausa e inativo contam como ligado.",f_privacy_keep_hint:"Contra o encandeamento na TV: sem sol o estore fica onde está. Só quando o sol está à frente da janela vai para a posição com sol e depois volta.",f_notify_add:"+ Adicionar destinatário",f_copy_pick_area:"– escolher área –",f_copy_hint_area:"Copia modo, horários, sombreamento, condições e todas as outras definições. Nome, ID e a luz de seguimento ficam inalterados; os estores da área não mudam.",
  f_emg_autoreset:"Confirmar automaticamente",f_emg_autoreset_hint:"Assim que todos os acionadores voltarem ao normal, a abertura de emergência é confirmada sozinha. Só se foi acionada por detetores – quem a acionou por serviço, interruptor ou painel também a confirma. Um detetor em falha não conta como reposto.",f_emg_entities_hint:"Para confirmar à mão há o interruptor «Shutter Pilot Notfallöffnung ausgelöst» e o botão «Shutter Pilot Notfallöffnung quittieren». Ambos podem ir para um painel.",
  sec_notify:"Notificações",sec_notify_sub:"mensagens para o telemóvel, p. ex. pela app Companion",f_notify_intro:"O Shutter Pilot envia uma mensagem quando algo corre mal. Os destinatários são serviços de notificação do Home Assistant; para a app Companion chamam-se notify.mobile_app_….",f_notify_enabled:"Enviar notificações",f_notify_enabled_hint:"Tem efeito imediato, sem guardar. Também disponível como interruptor switch.shutter_pilot_benachrichtigungen para painéis e automações.",f_notify_targets:"Destinatários",f_notify_none:"Nenhum serviço de notificação encontrado. Instale a app Companion no telemóvel e inicie sessão no Home Assistant.",f_notify_occasions:"Ocasiões",f_notify_failed:"Movimento falhou",f_notify_failed_hint:"Requer «Verificar movimentos» e um estore que comunique a sua posição. Um motor sem posição não consegue comunicar uma falha.",f_notify_weather:"Movimento de proteção por vento, chuva ou geada",f_notify_emergency:"Abertura de emergência",f_notify_sensor:"O sensor de proteção não fornece valor",f_notify_quiet_from:"Silêncio a partir de",f_notify_quiet_to:"Silêncio até",f_notify_quiet_hint:"Neste período nada é enviado, exceto na abertura de emergência. Vazio = sem silêncio.",f_notify_throttle:"No máximo uma mensagem por estore e ocasião por hora.",btn_notify_test:"Enviar mensagem de teste",notify_test_sent:"Enviado para {n} destinatário(s).",notify_test_none:"Nada enviado – escolha primeiro um destinatário.",
  sec_advent:"Advento",sec_advent_sub:"À noite parcialmente, mais tarde totalmente fechado – para as decorações",f_advent_intro:"Do primeiro domingo do Advento até ao Dia de Reis, os estores participantes vão à noite apenas para a posição de Advento (ou não se movem) e só fecham totalmente mais tarde. A proteção contra geada tem prioridade; um movimento manual à noite vale até de manhã.",f_advent_enable:"Advento para esta área",f_advent_from:"Início (DD.MM.)",f_advent_first:"vazio = 1.º domingo do Advento",f_advent_to:"Fim (DD.MM.)",f_advent_evening:"À noite",f_advent_ev_pos:"levar os estores à posição de Advento",f_advent_ev_stay:"não mover, deixar aberto",f_advent_time:"Fechar totalmente às",f_advent_time_we:"Fechar totalmente ao fim de semana às (vazio = como nos dias úteis)",f_advent_entity:"Ou fechar totalmente de imediato quando esta entidade estiver ligada",f_advent_invert:"Inverter: fechar quando desligar (p. ex. luzes de Natal)",f_advent_no_trigger:"Sem hora nem entidade, os estores ficam toda a noite na posição de Advento.",f_advent_shutters_hint:"Quais estores participam e até onde descem à noite define-se em cada estore.",f_advent_shutter:"Participa no Advento",f_advent_shutter_hint:"À noite só até à posição de Advento, totalmente fechado à hora da área.",f_advent_area_off:"O Advento não está ligado na área de fecho – nada acontece.",f_advent_pos:"Posição de Advento",f_advent_tilt:"Lâminas na posição de Advento",f_md_invalid:"Introduza como DD.MM., p. ex. 06.01.",dash_advent_late:"totalmente fechado às",dash_advent_trigger:"ou através de",dash_advent_done:"agora totalmente fechado",
  sec_emergency:"Abertura de emergência",sec_emergency_sub:"um alarme abre todos os estores",f_emg_intro:"Quando um destes acionadores (p. ex. um detetor de fumo) indica «on», o Shutter Pilot abre logo todos os estores – também os fechados à mão – e não inicia mais manobras automáticas para eles até confirmares. À mão continua tudo possível. Toldos e janelas de telhado não participam. Não substitui uma solução certificada de proteção contra incêndios.",f_emg_entity:"Acionador {n}",f_emg_resume:"Retomar a automação após confirmar",f_emg_resume_hint:"Desligado: após confirmar nada é recuperado, vale a próxima manobra programada. Ligado: os estores vão para onde a automação os quer agora (como o serviço «Retomar a automação»).",btn_emg_test:"Testar a abertura de emergência",f_emg_test_hint:"Aciona mesmo a abertura de emergência: todos os estores sobem. Confirma depois no cabeçalho. Vale para as definições guardadas – guarda primeiro.",f_emg_test_confirm:"Todos os estores vão mesmo abrir. Continuar?",emg_banner_title:"Abertura de emergência ativa",emg_banner_since:"desde {t} – automação dos estores parada",emg_banner_trigger:"Acionada por: {s}",emg_btn_reset:"Confirmar",emg_reset_blocked:"Um acionador ainda indica: {s}. Confirmar mesmo assim?",f_emg_ignore:"Ignorar a abertura de emergência",f_emg_ignore_hint:"Desligado (predefinição): numa abertura de emergência este estore sobe e a sua automação descansa. Ligado: segue a sua automação como se não houvesse emergência.",
  f_copy_pick_window:"– escolher janela de tecto –",
  f_copy_hint_window:"Copia posições, condições, a área e a proteção de chuva, vento e geada. Entidade e nome ficam inalterados.",
  tab_windows:"Janelas de tecto",
  add_window:"Adicionar janela de tecto",
  edit_window:"Editar janela de tecto",
  empty_windows_list:"Ainda não há nenhuma janela de tecto.",
  f_cover_window:"Entidade da janela",
  sec_window:"Dados básicos",
  sec_window_sub:"Entidade, nome, área",
  sec_window_pos:"Posições",
  sec_window_pos_sub:"fechada, abertura de ventilação, totalmente aberta",
  f_pos_window_closed:"Fechada",
  f_pos_window_closed_hint:"A posição segura. É para lá que a proteção a leva com chuva, vento ou geada.",
  f_pos_window_vent:"Abertura de ventilação",
  f_pos_window_vent_hint:"Até onde a janela abre enquanto as condições da área se verificam.",
  f_pos_window_open:"Totalmente aberta",
  f_pos_window_open_hint:"Apenas para o botão manual de abrir. A automação usa a abertura de ventilação.",
  f_window_auto:"Automação para esta janela de tecto",
  f_window_auto_hint:"Desligado significa apenas manual. A proteção continua a valer.",
  sec_window_guard:"Proteção de chuva, vento e geada",
  sec_window_guard_sub:"fecha a janela quando é preciso",
  f_window_guard_intro:"A proteção fecha a janela de imediato e mantém-na fechada durante o bloqueio configurado. Os sensores estão em Definições; só o vento pode ser definido por janela.",
  f_window_safety_hint:"⚠️ Não confies só nisto: entre a primeira gota e a janela fechada estão a estação meteorológica, o Home Assistant e o tempo de percurso do motor. Um sensor de chuva na própria janela fecha sem essa cadeia.",
  sec_window_sun:"Quando abre",
  sec_window_sun_sub:"Condições, intervalo horário",
  f_window_cond_hint:"Sem condição a janela nunca abre sozinha. O habitual é a temperatura interior; a altura e a direção do sol podem ser desligadas.",
  f_convert_to_window:"Adotar como janela de tecto",
  f_sun_cond_wrong_way:"Estes dois valores estão trocados. Trata-se de um ponto de activação com um ponto de libertação ABAIXO dele, não de um intervalo de–a. Assim, o segundo valor é descartado e a condição fica praticamente sempre cumprida. Para um intervalo de orientações existe «Apenas com a orientação certa da janela».",
  f_geo_override_values_hint:"Estes dois valores passam a valer em vez dos da zona – quer lhes toque ou não.",
  sec_export:"Exportar definições",
  sec_export_sub:"para relatos de erro no fórum",
  f_export_hint:"Cria um relatório com todas as definições, os valores actuais dos sensores e a decisão de sombreamento deste preciso momento – por estore e com a respectiva justificação. Cole o texto no fórum e ninguém terá de adivinhar o que está configurado. Contém apenas as definições do próprio Shutter Pilot e os nomes das entidades que escolheu: sem credenciais e sem localização.",
  btn_export:"Criar relatório",
  btn_export_copy:"Copiar",
  btn_export_copied:"Copiado ✓",
  btn_export_download:"Transferir",
  tab_settings:"Definições",
  f_season_all:"todo o ano",
  month_1:"Janeiro",
  month_2:"Fevereiro",
  month_3:"Março",
  month_4:"Abril",
  month_5:"Maio",
  month_6:"Junho",
  month_7:"Julho",
  month_8:"Agosto",
  month_9:"Setembro",
  month_10:"Outubro",
  month_11:"Novembro",
  month_12:"Dezembro",
  sec_basics:"Dados básicos",sec_basics_sub:"nome, modo, intervalo entre movimentos",sec_calendar_sub:"feriados, desfasamento aleatório, comando manual",sec_sunprotect_sub:"altura do sol, direção, condições",sec_shutter_sub:"entidade, nome, automatismo",sec_positions_sub:"aberto, fechado, proteção solar, gelo",
  sec_schedule:"Horário",
  sec_schedule_time:"por hora",
  sec_schedule_brightness:"por luminosidade",
  sec_schedule_sun:"por posição solar",
  sec_calendar:"Calendário e controlo manual",
  sec_sunprotect:"Proteção solar",
  sec_light:"Luz",
  sec_light_sub:"ligar ao fechar",
  sec_shutter:"Estore",
  sec_areas:"Zonas",
  sec_areas_sub:"que zona comanda subida e descida",
  sec_positions:"Posições",
  sec_window:"Janela e ventilação",
  sec_window_sub:"contactos, posição de ventilação, proteção",
  sec_slats:"Lâminas",
  sec_storm:"Proteção contra vento do estore veneziano",sec_storm_sub:"sobe com tempestade e fica parado",f_storm_guard:"Proteção contra vento para este estore",f_storm_guard_hint:"Desligado: como antes. Ligado: com vento vai logo para a posição de tempestade e não inicia movimentos automáticos (hora, luminosidade, sombreamento) enquanto durar. À mão tudo continua possível. Depois da tempestade só se levanta o bloqueio, nada é recuperado. A proteção atua mesmo com a automação desligada.",f_storm_position:"Posição de tempestade",f_storm_tilt:"Lâminas com tempestade",f_guard_rwind:"Sensor de vento para estores",f_guard_lockout_hint_rwind:"Após o último alarme o estore fica retido durante este tempo. Cada novo alarme reinicia o tempo.",sec_rwind:"Sensor de vento para estores venezianos",sec_rwind_sub:"separado dos toldos",f_rwind_intro:"Um sensor de velocidade do vento com limite próprio ou um sensor binário de alarme (on = tempestade), por exemplo da estação meteorológica. Vale para todos os estores com proteção sem sensor próprio. As definições dos toldos ficam inalteradas.",f_lock_entity:"Entidade de bloqueio",f_lock_entity_hint:"Enquanto estiver on, o Shutter Pilot não envia nada automático a este cover, por exemplo com um alarme de vento no atuador ou ao limpar janelas. À mão continua a funcionar. Depois nada é recuperado; vale o próximo movimento programado.",
  f_keep_position:"Deixar a altura inalterada",f_keep_position_on:"A altura fica onde está – só as lâminas se movem.",f_keep_tilt:"Deixar as lâminas inalteradas",f_keep_tilt_on:"As lâminas ficam como estão – só a altura se move.",f_tilt_after_position:"Enviar as lâminas só depois de atingir a altura",f_tilt_after_position_hint:"Muitos atuadores KNX repõem o ângulo depois de um movimento em altura. Com esta opção o Shutter Pilot espera até a altura ser atingida e só então envia o ângulo. No máximo ao fim de três minutos é enviado de qualquer forma.",
  btn_reorder:"Alterar a ordem",btn_reorder_done:"Concluído",reorder_hint:"Os estores movem-se de cima para baixo, com o atraso da área entre eles. Mova-os com as setas; a ordem é guardada após alguns segundos.",btn_move_up:"Para cima",btn_move_down:"Para baixo",f_guard_no_threshold:"Nenhum limite introduzido. Sem limite o sensor conta como perigo: o toldo fica recolhido.",f_guard_wrong_way:"Os dois valores não combinam: o segundo é o ponto de libertação e tem de estar do lado seguro do primeiro. Verifique também a caixa Inverter o significado: para uma temperatura demasiado baixa tem de estar marcada.",
  sec_slats_sub:"apenas estores venezianos",
  ent_matching:"Correspondentes",
  ent_others:"Todos os outros",
  ent_more:"… e mais {n} – refine a pesquisa",
  clear:"Limpar",
  menu:"Menu",
  admin_only:"A configuração é reservada aos administradores.",
  f_shutter_auto:"Automação ativa",
  f_shutter_auto_hint:"Desligado: esta persiana já não é movida por nenhuma automação – nem por hora, luminosidade, posição do sol ou contacto de janela. O comando manual e os botões do painel continuam a funcionar. Pensado para uma persiana avariada, sem perder as suas definições.",
  dash_shutter_auto_off:"automação desligada",
  btn_vent:"Ventilar",
  f_window_tilt_sensor:"Sensor adicional basculante (opcional)",
  f_window_tilt_sensor_hint:"Só é necessário se a janela tiver duas entidades separadas.",
  f_sun_cond_title:"Condições adicionais",
  f_sun_cond_hint:"Sombreia apenas se estas condições se verificarem. Vazio = sem condição.",
  f_sun_cond_a:"Condição 1 (opcional)",
  f_sun_cond_b:"Condição 2 (opcional)",
  f_sun_cond_on:"Sombrear acima de",
  f_sun_cond_off:"Libertar abaixo de",
  f_cond_on:"Aplica-se a partir de",
  f_cond_off:"Anular abaixo de",
  f_cond_num_hint:"«Anular abaixo de» pode ser inferior a «Aplica-se a partir de» – a diferença evita oscilações em torno do limiar. Vazio = mesmo valor.",
  f_close_cond_both_hint:"Se ambas as condições estiverem preenchidas, à noite têm de se verificar as duas.",
  f_sun_cond_num_hint:"A diferença entre limiares evita oscilações. Vazio = mesmo valor.",
  f_sun_cond_bin_hint:"Interruptor ou sensor binário: cumprido enquanto estiver ativo, sem limiares.",
  f_cond_invert_label:"Inverter o significado",
  f_cond_invert_hint:"Marque se este sensor indica o contrário – por ex. se «off» significa aqui na verdade chuva ou frio.",
  filter_entity:"Pesquisar…",no_match:"Sem resultados",
  entity_missing:"Entidade não encontrada – foi renomeada ou está indisponível.",
  own_entity_warn:"Este é um interruptor ou sensor do próprio Shutter Pilot – mostra o que a automação acabou de decidir. Lido como medição cria um ciclo de realimentação. Aqui pertence o sensor real.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor de dias especiais (opcional)",
  f_workday_hint:"Um sensor binário que indica «on» nos dias normais. «off» ativa o horário de fim de semana – feriados, férias, turnos e **férias escolares**. Exemplo: sensor de férias «on» enquanto há aulas; define «subir fim de semana» às 09:00 e deixa «descer fim de semana» vazio, e o estore fica em baixo até às nove nas férias. Sem sensor contam sábado e domingo.",
  f_random_offset:"Desvio aleatório (simulação de presença)",
  f_random_offset_hint:"Desloca os horários em ± este valor, escolhido uma vez por dia. 0 = desligado.",
  f_manual_override:"Posição manual",
  f_manual_override_hint:"Durante quanto tempo uma posição manual bloqueia a automação.",
  f_override_never:"Até ao próximo fecho",
  f_override_daily:"Apenas no mesmo dia",
  f_override_next_action:"A automação tem prioridade",
  f_azimuth:"Apenas quando o sol incide nas janelas",
  f_azimuth_hint:"Sombreia apenas quando o sol está realmente em frente às janelas.",
  f_azimuth_preset:"Ponto cardeal",
  f_azimuth_min:"Azimute de",
  f_azimuth_max:"Azimute até",
  compass_north:"Norte",
  compass_east:"Este",
  compass_south:"Sul",
  compass_west:"Oeste",
  f_tilt:"Controlar lâminas (estore veneziano)",
  f_tilt_hint:"Define o ângulo das lâminas além da altura.",
  f_tilt_unsupported:"Esta entidade não indica suporte a lâminas – a definição será ignorada.",
  f_tilt_open:"Lâminas Abertas",
  f_tilt_closed:"Lâminas Fechadas",
  f_tilt_sun:"Lâminas proteção solar",
  sun_prot_direction:"Orientação das janelas",
  sun_azimuth:"Azimute solar",
  sun_prot_wrong_dir:"o sol não incide nas janelas",
  tab_dashboard:"Painel",tab_areas:"Zonas",tab_shutters:"Estores",
  subtitle:"{a} zonas, {s} estores",loading:"A carregar…",
  mode_time:"Horário",mode_brightness:"Luminosidade",mode_sun:"Posição solar",mode_none:"Sem horário",
  mode_none_hint:"A área não se move por hora, luminosidade ou posição solar – aplicam-se apenas sombreamento e ventilação. A automação da área deve permanecer ligada. No fim do dia de sombreamento abre sempre; caso contrário nada mais a moveria.",
  f_needs_schedule:"Sem um modo de comando isto não tem efeito: não há subida nem descida à qual se ligar. Os valores continuam guardados.",
  shutter_s:"estore",no_shutters:"Sem estores",auto:"Automático",
  btn_up:"Subir",btn_stop:"Parar",btn_down:"Descer",btn_sun:"Proteção solar",
  btn_add:"Adicionar",btn_save:"Guardar",btn_cancel:"Cancelar",
  empty_areas:"Nenhuma zona configurada. Mude para o separador \"Zonas\".",
  empty_areas_list:"Nenhuma zona criada.",empty_shutters_list:"Nenhum estore criado.",
  add_area:"Adicionar zona",edit_area:"Editar zona",add_shutter:"Adicionar estore",edit_shutter:"Editar estore",
  col_name:"Nome",col_id:"ID",col_mode:"Modo",col_shutters:"Estores",
  col_cover:"Entidade cover",col_area_up:"Zona Subir",col_area_down:"Zona Descer",col_window:"Janela",
  f_name:"Nome",f_mode:"Modo de controlo",f_drive_delay:"Atraso entre estores (seg.)",
  f_sun_protect:"Ativar proteção solar",f_elev_thresh:"Limiar de elevação (°)",
  f_light_entity:"Luz/interruptor ao fechar (opcional)",f_light_brightness:"Luminosidade da luz (%)",
  f_time_up:"Semana subir",f_time_down:"Semana descer",
  f_time_we_up:"Fim-de-semana subir",f_time_we_down:"Fim-de-semana descer",
  f_sunrise_off:"Offset nascer do sol (min.)",f_sunset_off:"Offset pôr do sol (min.)",
  sun_next_rise:"Próximo nascer do sol",sun_next_set:"Próximo pôr do sol",
  sun_trigger_up:"Subir às",sun_trigger_down:"Descer às",
  f_sun_cond_add:"Escreva um estado e prima Enter",f_sun_cond_add_hint:"Um sensor de texto só reporta o estado atual – acrescente os restantes à mão aqui. Maiúsculas não importam.",
  f_bound_none:"sem limite – toque para definir",f_bounds_title:"No mínimo / no máximo",f_bounds_hint:"Puxa o momento calculado a partir do sol para dentro de uma janela horária. Por exemplo: seguir o sol, mas nunca antes das 07:30 nem depois das 09:00. Vazio = sem limite.",f_bounds_we_hint:"Fim de semana – vazio significa que vale o valor dos dias úteis.",f_earliest_up:"Subir no mínimo às",f_latest_up:"Subir no máximo às",f_earliest_down:"Descer no mínimo às",f_latest_down:"Descer no máximo às",f_we_earliest_up:"FDS subir no mínimo",f_we_latest_up:"FDS subir no máximo",f_we_earliest_down:"FDS descer no mínimo",f_we_latest_down:"FDS descer no máximo",f_shutter_cond_hint:"Condições apenas para esta janela, p. ex. um sensor de luminosidade junto à janela ou a temperatura da divisão. Deixe vazio para usar a condição da zona.",sec_verify:"Verificar movimentos",sec_verify_sub:"para estores que perdem comandos",f_verify_hint:"Verifica após cada movimento automático se a posição foi realmente atingida e repete o comando caso contrário. Útil para estores por rádio que perdem comandos ocasionalmente.",f_verify_enabled:"Verificar movimentos",f_verify_after:"Verificar após",f_verify_tolerance:"Desvio permitido",f_verify_retries:"Novas tentativas",f_verify_event_hint:"Em caso de falha definitiva o valor guardado é corrigido e o evento shutter_pilot_cover_failed é emitido.",sec_weather:"Meteorologia",sec_weather_sub:"base das condições de sombreamento",f_weather_entity:"Entidade meteorológica",f_weather_hint:"Opcional. Se definida, o Shutter Pilot obtém a previsão do dia e disponibiliza sensores que pode escolher nas condições abaixo.",f_weather_sensors_hint:"Disponível como: temperatura máxima, mínima e condição previstas.",w_temp_max:"Máxima de hoje",w_condition:"Tempo de hoje",w_updated:"Última consulta",f_sun_cond_n:"Condição {n} (opcional)",f_sun_cond_states:"Estados permitidos",f_sun_cond_states_hint:"O sombreamento só funciona enquanto o sensor indicar um dos estados selecionados.",f_season:"Época de sombreamento",f_season_hint:"Sombrear apenas durante estes meses. O intervalo pode atravessar o ano novo, p. ex. de outubro a março.",sec_altclose:"Fecho parcial",sec_altclose_sub:"p. ex. só a meio em noites quentes",f_close_cond:"Condição (opcional)",f_close_cond_hint:"Se esta condição se verificar à noite, os estores com posição parcial fecham apenas até aí.",f_pos_closed_alt:"Usar uma posição de fecho parcial",f_pos_closed_alt_val:"Parcialmente fechado",f_pos_closed_alt_hint:"Só se aplica se a zona tiver uma condição de fecho e esta estiver satisfeita.",sec_shutter_sun:"Proteção solar",sec_shutter_sun_sub:"só necessário com outra orientação",f_geo_override:"Orientação própria deste estore",f_geo_override_hint:"Normalmente valem os valores da zona. Ative apenas se esta janela estiver virada para outro lado que as restantes da zona.",f_elev_min:"Proteção solar a partir da elevação (°)",
  f_elev_enabled:"Verificar a altura do sol",
  f_elev_enabled_hint:"Desligado: a altura do sol não conta, decidem apenas as condições. Útil quando há um sensor de luminosidade na janela – já mede o sol.",
  f_temp_sensor:"Temperatura da divisão (apenas visualização, opcional)",
  f_temp_sensor_hint:"Mostrada no cartão do painel e não decide nada. Como condição, um sensor de temperatura pertence a «Proteção solar» ou «Fecho parcial».",
  dash_room_temp:"Temperatura",f_elev_max:"Proteção solar até à elevação (°)",master_switch:"Sistema ativo",sun_prot_active:"Proteção solar ativa",sun_prot_inactive:"Proteção solar inativa",sun_prot_range:"Intervalo de elevação",
  sun_prot_cond_pending:"A altura do sol encaixa – condições ainda não cumpridas",f_sun_off_hint:"Mais desloca para mais tarde, menos para mais cedo: −15 atua um quarto de hora antes do nascer ou do pôr do sol, +15 um quarto de hora depois.",btn_duplicate:"Duplicar",copy_suffix:"(cópia)",sun_prot_waiting:"À espera da elevação solar adequada",
  f_blind_drive:"O motor não reporta posição (às cegas)",f_blind_drive_hint:"Para rádio unidirecional como Somfy RTS. O Shutter Pilot usa então a última posição enviada.",
  f_copy_from:"Copiar definições de",f_copy_pick:"– escolher estore –",f_copy_btn:"Aplicar",f_copy_hint:"Copia posições, lâminas, sombreamento, condições, áreas e definições de janela. Entidade, nome e sensores ficam iguais.",
  f_sunbound_empty:"Vazio = sem limite. Um 0 é um limite: só move a partir do nascer ou do pôr do sol, nunca antes. Um valor negativo permite mais cedo.",f_sunbound_zero:"Um 0 bloqueia o movimento até ao nascer ou ao pôr do sol; um campo vazio significa «sem limite». Para mover mais cedo, limpe o campo ou introduza um valor negativo.",
  f_sunbound_title:"Limites solares adicionais",f_sunbound_hint:"Evita movimentos em pleno dia, p. ex. durante uma trovoada. Vazio = sem limite.",f_b_down_sunset:"Descer no mínimo X min. antes do pôr do sol",f_b_up_sunrise:"Subir no mínimo X min. antes do nascer do sol",
  f_blatest_title:"Hora fixa, sem valor lux",f_blatest_hint:"Na estação escura o limiar de lux por vezes nunca é atingido – as janelas acima apenas permitem, não desencadeiam nada. Esta hora atua independentemente da luminosidade, uma vez por dia. Fim de semana vazio = valor da semana.",f_blatest_up_enabled:"Subir o mais tardar às",f_blatest_down_enabled:"Descer o mais tardar às",
  f_shade_hold:"Manter sombreamento (min.)",f_shade_hold_hint:"Uma nuvem termina a condição de imediato. O sombreamento fica na mesma durante esse tempo. 0 = abrir logo.",
  sec_drive:"Comandos de marcha",sec_drive_sub:"Espaçamento entre dois comandos",f_min_gap:"Intervalo mínimo entre comandos",f_min_gap_hint:"Os recetores de rádio perdem comandos que chegam ao mesmo tempo. O atraso por área não chega. Aqui cada comando é espaçado. 0 = desligado.",f_min_gap_off:"desligado",
  f_frost_cond_sensor:"Dica: com uma entidade meteorológica definida, o Shutter Pilot fornece o sensor «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Ventilação automática",sec_vent_sub:"Ir para a posição de ventilação quando as condições se verificam",f_vent_enabled:"Ventilar automaticamente",f_vent_hint:"Enquanto todas as condições se verificarem, os estores vão para a posição de ventilação e depois voltam. Uma janela aberta e a proteção solar têm prioridade.",f_vent_cond:"Condição",
  sec_frost:"Proteção antigelo ao fechar",sec_frost_sub:"à noite, fechar só até à posição antigelo",f_frost_cond:"Condição (opcional)",f_frost_cond_hint:"Se esta condição se verificar, os estores com posição antigelo (no estore, em «Posições») à noite só fecham até lá, para as lâminas não congelarem contra o caixilho. O resto segue o horário. Tem prioridade sobre o fecho parcial. Se nada se deve mover com geada, isso é o bloqueio por geada (definições e no estore) – uma função à parte.",f_pos_closed_frost:"Definir posição de gelo",f_pos_closed_frost_hint:"Deixa uma folga para o estore não congelar.",f_pos_closed_frost_val:"Posição antigelo (noite)",f_sun_cond_on_below:"Ligar abaixo de",f_sun_cond_off_above:"Desligar acima de",f_sun_cond_num_inv_hint:"A proteção actua abaixo do primeiro valor e mantém-se até o segundo ser ultrapassado.",
  sun_bound_earliest:"não antes das",sun_bound_latest:"não depois das",sun_jitter:"Presença",
  sun_elevation:"Elevação atual",sun_offset:"Offset",
  dash_shutter_role_up:"Só subir por esta zona",
  dash_shutter_role_down:"Só descer por esta zona",
  dash_shutter_role_both:"Subir e descer por esta zona",
  dash_current_lux:"Atual",
  f_brightness_sensor:"Sensor de luminosidade",f_lux_up:"Limiar lux subir",f_lux_down:"Limiar lux descer",
  f_lux_hint:"O cursor cobre a faixa fina; o campo ao lado aceita qualquer valor. Sensores exteriores medem dezenas de milhares de lux no verão.",
  f_lux_hold:"Duração mínima no limiar",f_lux_hold_hint:"0 = a primeira leitura move. Caso contrário o valor lux tem de ficar abaixo do limiar de descida (ou acima do de subida) durante tantos minutos seguidos. Filtra uma leitura errada do sensor (estação meteorológica a reiniciar, falha de rádio a reportar 0 lx) que de outro modo fecharia a casa inteira em pleno dia. 2–3 minutos chegam.",
  f_lux_wrong_way:"O limiar de subida fica acima do de descida: sobe-se acima dele e desce-se abaixo. Se ficar mais baixo, entre os dois valores valem as duas regras ao mesmo tempo – e se as janelas horárias também se sobrepuserem, a persiana oscila.",
  f_w_up_from:"Semana subir de",f_w_up_to:"Semana subir até",f_w_down_from:"Semana descer de",f_w_down_to:"Semana descer até",
  f_we_up_from:"Fim-de-semana subir de",f_we_up_to:"Fim-de-semana subir até",f_we_down_from:"Fim-de-semana descer de",f_we_down_to:"Fim-de-semana descer até",
  f_cover:"Estore / Cover",f_cover_dup:"Esta entidade cover já está configurada como «{name}». O mesmo estore duas vezes, em áreas diferentes, sobe e desce a cada minuto.",f_window_sensor:"Sensor de janela (opcional)",
  f_win_open:"Estado janela 'aberta'",f_win_tilt:"Estado janela 'basculante'",f_win_tilt_none:"Desativado",
  f_win_state_now:"O contacto indica agora:",f_win_state_mismatch:"Um binary_sensor nunca pode ter este estado – o contacto contaria sempre como fechado. Escolhe «on» ou «off».",
  f_pos_win_open:"Posição janela aberta",f_pos_win_tilt:"Posição janela basculante",f_pos_win_2state:"Posição com a janela aberta",
  f_pos_win_tilt_2state_hint:"O teu contacto só indica aberto e fechado – não distingue «basculante». Por isso este único valor vale para ambos. Define acima um estado basculante para teres duas posições separadas.",
  f_lock:"Proteção anti-bloqueio",f_min_pos:"Posição mín. porta aberta",
  f_area_up:"Zona (Subir)",f_area_down:"Zona (Descer)",
  f_pos_open:"Posição Aberta",f_pos_closed:"Posição Fechada",f_pos_sun:"Posição proteção solar",
  f_refrun:"Percurso de referência (estore veneziano)",f_refrun_hint:"A intervalos fixos o estore vai uma vez à noite às posições aberta e fechada configuradas e volta, para que posição e ângulo não derivem com os meses. Ignorado (e repetido depois) se automatização desligada, bloqueio, tempestade, privacidade ou janela aberta o impedirem. Para testar, use o serviço \"Percurso de referência\".",f_refrun_days:"Intervalo (dias)",f_refrun_time:"Hora",f_refrun_weekday:"Dia da semana",f_refrun_any:"qualquer",f_refrun_monthday:"Dia do mês (0 = desligado)",f_refrun_day_hint:"Com dia da semana corre no primeiro dia correspondente depois do intervalo. Com dia do mês uma vez por mês nesse dia (31 = último dia do mês); o intervalo então não vale.",f_refrun_full:"Ir até aos fins de curso reais",f_refrun_full_hint:"Em vez das posições aberta e fechada próprias, ir totalmente para cima (100 %) e totalmente para baixo (0 %), ao contrário com escala invertida.",f_open2:"Segunda etapa de abertura (subir tudo mais tarde)",f_open2_hint:"A abertura normal da manhã fica como definida (p. ex. só abrir as lamelas, altura sem alterar). A partir da hora indicada e se a condição se verificar, o estore vai uma vez por dia para a segunda posição. Só após uma subida da manhã realmente feita, não após movimento manual, nem com janela aberta, privacidade ou sombreamento.",f_open2_time:"Hora",f_open2_entity:"Condição (vazio = nenhuma)",f_open2_pos:"Posição (segunda etapa)",f_open2_tilt:"Lamelas (segunda etapa)",f_close2:"Segunda etapa de fecho (depois uma posição noturna)",f_close2_hint:"O fecho normal da noite fica como definido (p. ex. altura 0, lamelas 80). Quando lá fora estiver completamente escuro – ou a partir da hora, ou se a condição se verificar; tudo o que estiver definido tem de se verificar –, o estore vai uma vez por noite para a segunda posição. Só após um fecho que chegou mesmo à posição fechada normal (não numa noite amena nem com geada), e não após movimento manual, com janela aberta, privacidade ou bloqueio.",f_close2_lux_entity:"Sensor de luminosidade (vazio = nenhum)",f_close2_lux:"Escuro com no máximo (lx)",f_close2_minutes:"Escuro durante",f_close2_time:"Não antes das (vazio = a qualquer hora)",f_close2_no_trigger:"Sem sensor de luminosidade, hora ou condição, a segunda etapa de fecho nunca é executada.",f_close2_pos:"Posição (segunda etapa de fecho)",f_close2_tilt:"Lamelas (segunda etapa de fecho)",f_pos_open_frost:"Definir uma posição antigeada ao abrir",f_pos_open_frost_hint:"Com geada o estore sobe de manhã só até esta posição em vez de entrar totalmente na caixa, onde pode congelar com neve. Vale a mesma condição de geada do fecho – a da zona que sobe o estore.",f_pos_open_frost_val:"Posição antigeada (manhã)",f_insect:"Proteção contra insetos (uma vez por dia brevemente todo em cima)",f_insect_hint:"Contra ninhos de vespas na caixa: uma vez por dia dentro do intervalo horário o estore vai até ao fim de curso superior e volta logo, lamelas incluídas – também a partir do sombreamento. Ignorado se nesse dia já esteve todo em cima, e espera com janela aberta, privacidade, bloqueio, tempestade, geada ou automatização desligada.",f_insect_from:"Não antes das",f_insect_to:"Não depois das",f_insect_temp_entity:"Sensor de temperatura (vazio = nenhum)",f_insect_temp_min:"Só a partir de (°C)",f_insect_entity:"Condição, p. ex. ninguém em casa (vazio = nenhuma)",f_privacy_sun:"Segunda posição quando o sol está em frente à janela",f_privacy_sun_hint:"Usa a altura e a direção do sol do sombreamento desta zona. Enquanto o sol estiver em frente à janela (reflexo na TV), a privacidade usa esta segunda posição e volta à primeira quando ele se afasta.",f_privacy_sun_pos:"Posição com sol",f_privacy_sun_tilt:"Lamelas com sol",btn_tilt_less:"Lamelas −10 %",btn_tilt_more:"Lamelas +10 %",
  f_insect_invert:"Inverter: mover quando a condição está desligada",
  f_privacy_entity:"Entidade de privacidade",f_privacy_hint:"Enquanto esta entidade estiver ligada (casa de banho ocupada, luz), o estore fica na posição de privacidade. Tem prioridade sobre a abertura da manhã, o sombreamento e a ventilação; o fecho da tarde continua. Depois volta ou recupera a abertura retida.",f_privacy_invert:"Inverter (ativo quando desligado)",f_privacy_pos:"Posição de privacidade",f_privacy_tilt:"Lâminas de privacidade",
  f_privacy2_entity:"Segunda entidade de privacidade (tem prioridade)",f_privacy2_hint:"Opcional, p. ex. banho ou duche. Enquanto estiver ligada, vale esta posição em vez da primeira. Quando se desligar e a primeira continuar ligada, volta a valer a primeira.",f_privacy2_pos:"Posição do segundo nível",f_privacy2_tilt:"Lâminas do segundo nível",
  f_sp_lvl_title:"Níveis de sombreamento",f_sp_lvl_hint:"Até três níveis acima do sombreamento normal, cada um com a sua condição (p. ex. luminosidade 2.000 / 4.000 / 6.000 lx). Ganha o nível mais alto que se cumpra, também sobre a segunda posição. Posição e lâminas definem-se por estore; um nível sem valor é ignorado.",f_sp_lvl_cond:"Condição nível",f_sp_lvl_hold:"Retenção dos níveis (min.)",f_shade_pause:"Pausa após movimento manual",f_shade_pause_hint:"Se alterar a altura ou as lamelas à mão enquanto o sol está em frente à janela, o sombreamento deixa este estore em paz até o sol sair da janela (direção, altura, período, janela horária). Uma condição que deixa de se verificar, como uma nuvem, não termina a pausa. A descida da noite faz-se na mesma.",f_shade_pause_max:"Pausa máxima (0 = até o sol se ir embora)",f_sp_lvl_hold_hint:"Quando a condição de um nível superior deixa de se cumprir, o estore fica nesse tempo antes de voltar ao inferior (nuvens). 0 = de imediato.",f_pos_lvl:"Nível de sombreamento",f_pos_lvl_hint:"Vai para o nível assim que a sua condição na área se cumpre. Um nível sem valor é ignorado neste estore.",f_pos_lvl_val:"Posição deste nível",f_tilt_lvl:"Lâminas deste nível",
  f_tilt_hand:"Detetar ajuste manual das lâminas",f_tilt_hand_hint:"Se apenas o ângulo das lâminas for alterado à mão (altura inalterada), conta como um movimento manual: as recuperações pendentes e o ciclo da janela são descartados e aplica-se a definição de substituição da área. Durante 15 s após qualquer movimento de altura nada é detetado, porque alguns atuadores comunicam brevemente ângulos errados. Desligado: ignorado como antes.",
  f_lock_replay:"Recuperar o regresso após o bloqueio",f_lock_replay_hint:"Se a entidade de bloqueio retiver o regresso ao fechar a janela (por exemplo um atuador que se bloqueia sozinho com a porta aberta), o estore volta à altura guardada assim que o bloqueio termina e a janela está fechada. Desligado: fica onde está.",
  f_window_react:"Ao abrir a janela, ir para a posição de ventilação",f_window_react_hint:"Ligado: quando a janela é aberta ou basculada, o estore vai para a posição acima e volta depois de fechar. Desligado: o contacto não move nada, apenas retém movimentos automáticos enquanto a janela está aberta (com recuperação). Útil para portas e estores de lâminas.",f_drive_after_up:"Recuperar também a abertura",f_drive_after_up_hint:"Se uma abertura (hora ou luminosidade) estiver pendente e a janela estiver aberta ou basculante, é executada ao fechar, com o ângulo das lâminas. Útil quando aberto e fechado têm a mesma posição (estore veneziano). Independente da opção de recuperação acima.",
  f_drive_after:"Recuperar se janela aberta ou basculante",f_drive_after_hint:"Se a janela estiver aberta ou basculada quando o estore deveria fechar, o movimento espera e executa-se assim que a janela fechar. Até lá o estore fica parado – a não ser que a opção seguinte («ir já para a posição de ventilação») esteja marcada.",
  f_win_debounce:"Atraso ao fechar (seg.)",f_win_debounce_hint:"Quanto tempo «fechado» tem de se manter antes de o estore recuar. 0 = imediato.",
  f_win_open_delay:"Atraso ao abrir (seg.)",f_win_open_delay_hint:"Alguns sensores comunicam «basculante» e «aberta» um após o outro. Quanto tempo o estado tem de se manter antes de o estore se mover; depois o contacto é lido de novo e o estore move-se uma só vez. 0 = imediato.",
  f_win_keep_open:"Deixar aberto antes da abertura (min)",f_win_keep_open_hint:"Se a abertura programada ocorrer dentro deste tempo, o estore fica aberto quando a janela fecha. Não vale no modo de luminosidade nem com a abertura bloqueada. 0 = desligado.",
  f_win_close_delay:"Atrasar o regresso após fechar (min)",f_win_close_delay_hint:"Quanto tempo o estore espera depois de a janela ou a porta fechar antes de recuar, além do atraso acima. Pensado para a porta do terraço no inverno: sair, fechar a porta e não ficar trancado lá fora. Abrir a porta de novo reinicia a espera. 0 = desligado.",
  mode_label:"Vista",mode_simple:"Simples",mode_expert:"Especialista",mode_simple_hint:"Mostra apenas horário, posições e contacto de janela. O que já utiliza continua visível.",mode_expert_hint:"Mostra todas as funções.",mode_badge:"Especialista",mode_hidden:"Vista simples: há mais {n} definições na vista de especialista.",mode_show_all:"Mostrar tudo",wiz_title:"Bem-vindo ao Shutter Pilot",wiz_intro:"Três passos até à primeira automatização. Tudo pode ser alterado mais tarde.",wiz_area_title:"Que zona?",wiz_area_hint:"Uma zona agrupa os estores que se movem juntos – um piso, por exemplo, ou a casa toda.",wiz_area_new:"Nova zona",wiz_area_default:"Sala",wiz_mode_title:"Com base em quê devem mover-se?",wiz_covers_title:"Que estores lhe pertencem?",wiz_covers_none:"Não foi encontrado nenhum estore no Home Assistant.",wiz_need_name:"Introduza um nome.",wiz_need_cover:"Selecione pelo menos um estore.",wiz_need_sensor:"Selecione um sensor de luminosidade.",wiz_back:"Voltar",wiz_next:"Seguinte",wiz_finish:"Configurar",wiz_skip:"Ignorar",wiz_start:"Configuração guiada",wiz_done_hint:"Adicione mais zonas e estores nos separadores acima. A vista de especialista mostra mais funções.",
  sec_cold:"Bloqueio de geada para estores",sec_cold_sub:"trava as manobras automáticas enquanto gela",f_cold_intro:"Um sensor de temperatura exterior para todos os estores com o bloqueio de geada marcado. Abaixo do primeiro valor bloqueia, acima do segundo liberta. Um sensor avariado não inicia nenhum bloqueio nem termina um em curso.",guard_reason_cold:"Bloqueio de geada",f_guard_cold:"Temperatura exterior (bloqueio de geada)",f_guard_lockout_hint_cold:"Depois da geada o bloqueio mantém-se este tempo. 0 = libertar logo, os limites costumam bastar.",f_cold_catch_up:"Recuperar depois da geada",f_cold_catch_up_hint:"Quando o bloqueio termina, o estore vai para onde o horário o quer agora (por exemplo aberto de manhã). Nada é recuperado se o moveste à mão entretanto, se uma janela estiver aberta ou se a automação estiver desligada.",sec_frostlock:"Bloqueios",sec_frostlock_sub:"param os movimentos automáticos",f_frost_lock:"Bloqueio de geada para este estore",f_frost_lock_hint:"Desligado: como antes. Ligado: enquanto gela (Definições → Bloqueio de geada para estores), o Shutter Pilot não inicia nenhuma manobra por si para este estore – nem horário, sombreamento, ventilação, contacto de janela, privacidade, segunda abertura nem manobra de referência. Única exceção: a posição com geada, a que vai quando a geada começa (só com a automação ligada e a janela fechada). À mão e pelos serviços tudo continua possível.",f_frost_lock_pos_on:"Ir para uma posição com geada",f_frost_lock_position:"Posição com geada",f_frost_lock_tilt_on:"Ajustar as lâminas com geada",f_frost_lock_tilt:"Lâminas com geada",f_guard_no_threshold_cold:"Não há limite definido. Sem «Bloquear abaixo de» o bloqueio de geada nunca bloqueia.",f_guard_wrong_way_cold:"Os dois valores não combinam: «Libertar acima de» tem de ser igual ou superior a «Bloquear abaixo de», senão é ignorado.",f_guard_bin_hint_cold:"«on» significa geada: o bloqueio vale enquanto o sensor indicar «on».",f_guard_states_hint_cold:"Se o sensor indicar um destes estados conta como geada e o bloqueio fica ativo.",f_guard_lockout_cold:"Tempo de bloqueio após o fim da geada",f_cold_high_warn:"«Bloquear abaixo de {x}» é invulgarmente alto – os estores ficariam muitas vezes parados.",f_frost_lock_no_sensor:"Ainda não há sensor de temperatura para o bloqueio de geada nas definições – fica sem efeito.",
  pick_entity:"Selecionar entidade…",confirm_del_area:"Eliminar zona \"{id}\"?",confirm_del_shutter:"Eliminar estore?",
  /* Markisen */
  tab_awnings:"Toldos",
  f_shade_from:"Sombrear não antes de",
  f_shade_to:"Sombrear apenas até",
  f_shade_hours_hint:"Cada limite é opcional por si. Altura, orientação e condições descrevem o sol; isto descreve a casa: «nas férias, não sombrear antes das nove». Uma janela que atravessa a meia-noite não existe.",
  f_shade_hours_shutter_hint:"Vazio: vale o valor da zona. Pensado para o único quarto que precisa de outra regra.",
  f_guard_global_only:"As proteções de chuva e geada valem para toda a casa e estão nas definições.",
  f_copy_pick_awning:"– escolher um toldo –",
  f_copy_hint_awning:"Copia posições, extensão, sombreamento, condições, a zona de sombreamento e a proteção de vento e chuva. Entidade e nome ficam inalterados.",
  add_awning:"Adicionar toldo",
  edit_awning:"Editar toldo",
  empty_awnings_list:"Ainda não há nenhum toldo.",
  col_area_shade:"Zona de sombreamento",
  col_guard:"Proteção",
  guard_free:"livre",
  guard_barred:"bloqueado",
  guard_release_in:"libertado em {min} min",
  guard_reason_wind:"Vento",
  guard_reason_rain:"Chuva",
  guard_reason_ice:"Geada",
  guard_lockout_running:"tempo de espera a correr",
  guard_sensor_dead:"o sensor não responde",
  sec_awning:"Toldo",
  sec_awning_sub:"Entidade, nome e zona de sombreamento",
  sec_awning_pos:"Extensão",
  sec_awning_pos_sub:"Posição de repouso, sombreamento e seguimento solar",
  sec_awning_guard:"Proteção de vento e chuva",
  sec_awning_guard_sub:"Sensores próprios em vez dos globais",
  sec_awning_dusk:"Recolher ao anoitecer",
  sec_awning_dusk_sub:"Sem saída automática posterior",
  f_awning_dusk_cond:"Sensor de crepúsculo",
  f_awning_dusk_hint:"Recolhe uma vez quando a condição é cumprida e nunca mais sai automaticamente – sair continua a ser tarefa do sombreamento (se ativado) ou uma ação manual. Sem sensor, nada acontece.",
  sec_awning_sun:"Sombreamento",
  sec_awning_sun_sub:"Posição do sol e condições",
  sec_guard:"Proteção de vento e chuva para toldos",
  sec_guard_sub:"Vale para todos os toldos sem sensor próprio",
  sec_guard_none:"Ainda sem toldo nem janela de telhado – só atua depois de adicionar um",
  f_cover_awning:"Entidade do toldo",
  f_cover_is_shutter:"«{name}» já está configurado como estore. Converter transforma-o num toldo – as definições de janela, lâminas e fecho são removidas.",
  f_convert_to_awning:"Converter em toldo",
  f_awning_auto:"Automatização deste toldo",
  f_awning_auto_hint:"Desligada significa sem sombreamento. A proteção de vento e chuva continua a valer.",
  f_area_shade:"Zona de sombreamento",
  f_area_shade_hint:"Esta zona fornece altura do sol, orientação, condições e tempo de retenção. Um toldo não segue nenhum horário.",
  f_pos_retracted:"Posição de repouso (recolhido)",
  f_pos_retracted_hint:"Para onde vai o toldo quando não é preciso sombra – normalmente 0 %.",
  f_pos_extended:"Sombreamento (estendido)",
  f_pos_extended_hint:"Até onde se estende para dar sombra. Motores sem posição vão só totalmente para dentro ou para fora.",
  f_track:"Estender mais quando o sol desce",
  f_track_hint:"Com o sol alto basta pouco avanço; ao descer, a mesma área pede mais. Dois pontos de apoio e uma reta entre eles.",
  f_track_high_elev:"Sol alto a",
  f_track_high_pos:"… estender então até",
  f_track_low_elev:"Sol baixo a",
  f_track_low_pos:"… estender então até",
  f_track_step:"Alteração mínima",
  f_track_step_hint:"Alterações menores não são executadas – caso contrário o motor mexe-se alguns pontos a cada minuto.",
  f_guard_intro:"Acima do limite: recolher de imediato e não voltar a estender. Sem sensor não há proteção; com um sensor mudo o toldo fica recolhido.",
  f_guard_ignores_switches:"⚠️ A proteção vale mesmo com o interruptor principal e a automatização desligados. Só se desliga removendo o sensor.",
  f_guard_wind:"Sensor de vento",
  f_guard_rain:"Sensor de chuva",
  f_guard_ice:"Sensor de temperatura (geada)",
  f_guard_inherits:"Deixar vazio: vale o sensor das definições.",
  f_guard_on_above:"Recolher acima de",
  f_guard_off_below:"Libertar de novo abaixo de",
  f_guard_on_below:"Bloquear abaixo de",
  f_guard_off_above:"Libertar de novo acima de",
  f_guard_hyst_hint:"Os dois valores são um ponto de ativação e um de libertação atrás, não um intervalo. Sem distância a proteção comuta sem parar no limite.",
  f_guard_bin_hint:"«on» conta como perigo – o toldo recolhe.",
  dash_all_title:"Todas as zonas",
  dash_sunrise:"Nascer do sol",
  dash_sunset:"Pôr do sol",
  dash_temp_max:"Máxima de hoje",
  dash_condition:"Tempo de hoje",
  dash_auto_all_on:"Automação tudo ligado",
  dash_auto_all_off:"Automação tudo desligado",
  dash_prot_all_on:"Sombreamento tudo ligado",
  dash_prot_all_off:"Sombreamento tudo desligado",
  f_my_position:"Posição «My» (botão ou script)",
  f_my_position_hint:"Apenas para motores que não indicam posição. Somfy RTS e semelhantes conhecem uma posição intermédia memorizada; sem ela, qualquer posição intermédia acaba num batente.",
  f_my_position_pct:"A que posição corresponde «My»",
  f_my_position_pct_hint:"Se um percurso se desviar no máximo 15 %, este botão é premido em vez de ser enviada uma posição.",
  f_guard_states_hint:"Os estados escolhidos contam como perigo – o toldo recolhe e fica recolhido.",
  f_vent_while_open:"Ir para a posição de ventilação com a janela aberta ou basculante",
  f_vent_while_open_hint:"Sem esta opção o estore fica onde está enquanto a janela estiver aberta ou basculante. Com ela vai para a posição de «aberta» ou «basculante», até onde a proteção anti-bloqueio permite; o percurso completo fica pendente.",
  f_guard_lockout:"Espera após a última ultrapassagem",
  f_guard_lockout_hint_wind:"Uma rajada passa em vinte segundos e o toldo não deve sair logo de novo. Cada nova ultrapassagem reinicia o tempo.",
  f_guard_lockout_hint_rain:"Depois da última gota o tecido ainda está molhado. Este tempo mantém o toldo recolhido até poder secar. Cada nova chuva reinicia-o.",
  f_guard_lockout_hint_ice:"A geada não vem em rajadas – normalmente basta o limiar, por isso a predefinição é 0. Defina um tempo só se o toldo dever esperar após o degelo.",
  f_shade_release_opens:"Reabrir no fim do dia de sombreamento",
  f_shade_release_opens_hint:"Quando o sol desce abaixo do intervalo definido, o estore fica de outro modo à altura de sombreamento até o plano da noite o fechar. No modo sol são minutos; nos modos luminosidade e horário podem ser horas. Assinalado, sobe de imediato.",
  f_shade_only_when_open:"Sombrear só o que já está aberto",
  f_shade_only_when_open_hint:"Sombrear e abrir é o mesmo comando com outro número: um estore ainda fechado é por isso subido até à altura de sombreamento. Assinalado, fica em baixo até abrir normalmente.",
  f_sp_alt_title:"Segunda posição de sombreamento",
  f_sp_alt_hint:"Enquanto esta condição se verificar, os estores com uma segunda posição de sombreamento vão para lá em vez da habitual. Pensado para «descer mais quando está calor» – basta um interruptor, um horário ou uma temperatura. A posição em si define-se no estore.",
  f_sp_alt_cond:"Condição (opcional)",
  f_pos_sun_alt:"Definir uma segunda posição de sombreamento",
  f_pos_sun_alt_hint:"Usada enquanto a condição «segunda posição de sombreamento» da área se verificar. Sem essa condição não tem efeito.",
  f_pos_sun_alt_val:"Posição do segundo sombreamento",
  f_pos_sun_entity:"Posição de sombreamento a partir de uma entidade (opcional)",
  f_pos_sun_entity_hint:"Um número de 0 a 100 vindo de um auxiliar ou de um template. Tem prioridade sobre ambas as posições fixas e actua de imediato, mesmo durante o sombreamento. Um valor ilegível ou fora de 0–100 mantém a posição configurada.",
  f_shading_enabled:"Participa no sombreamento",
  f_shading_enabled_hint:"Desmarcar retira apenas este estore do sombreamento – horário, ventilação e contacto de janela continuam. O interruptor de automação do estore pára tudo, incluindo a abertura de manhã.",
  sec_noup:"Impedir a abertura",
  sec_noup_sub:"fim de semana, férias, folgas",
  f_noup_intro:"Diz respeito apenas à abertura automática. O fecho e o sombreamento continuam – caso contrário a casa ficaria aberta toda a noite.",
  f_sun_by_elev:"Mover pela altura do sol em vez do desvio",f_sun_by_elev_hint:"Move quando o sol atinge a altura definida. 0° é cerca do nascer/pôr do sol, -6° o fim do crepúsculo civil. Os limites horários e o desvio aleatório continuam válidos. Se a altura nunca for atingida, usa-se nascer/pôr do sol com desvio.",f_sun_up_elev:"Abrir à altura do sol",f_sun_down_elev:"Fechar à altura do sol",f_no_up_catch_up:"Recuperar a abertura impedida",f_no_up_catch_up_hint:"Se a condição impediu a abertura e terminar ainda de dia, abre uma vez. Após reiniciar ou guardar nada é recuperado.",f_shade_needs_sensors:"Sem valor do sensor não sombrear",f_shade_needs_sensors_hint:"Se um sensor de condição não der valor, o sombreamento não começa. Um sombreamento ativo mantém-se. Sem a marca, o sensor é ignorado.",f_we_no_up:"Nunca abrir ao fim de semana",
  f_we_no_up_hint:"Dormir até tarde em vez de levantar mais tarde. Se acima estiver definido um sensor de dias especiais, é ele que decide – cobre feriados, férias escolares e turnos, e quem trabalha ao sábado pode declará-lo dia útil.",
  f_no_up_cond:"Condição «não abrir»",
  f_no_up_hint:"Enquanto se verificar, o estore fica em baixo de manhã. Serve um ajudante de férias ou folgas (ligado/desligado), um ajudante de horário ou uma lista de seleção. Não definido, ou sensor ilegível, significa: abrir.",
  f_window_sensor_2:"Segundo contacto de janela (opcional)",
  f_window_sensor_2_hint:"Para janelas de duas folhas com um contacto por folha. São lidos em conjunto: a janela está aberta assim que um deles o indicar. Aplicam-se os mesmos estados de cima.",
  sun_prot_switched_off:"Sombreamento desligado",
  f_guard_grace:"Tolerância com sensor mudo",
  f_guard_grace_hint:"Estender está bloqueado desde o primeiro segundo. Só após este tempo um toldo estendido é também recolhido – um sensor que falha no arranque não deve recolher a casa inteira.",
  f_awning_cond_hint:"As condições do toldo substituem as da zona – vazio significa que vale o valor da zona.",
  btn_extend:"Estender",
  btn_retract:"Recolher",
  btn_extend_barred:"Bloqueado – proteção de vento ou chuva ativa",
},
nb:{
  wiz_again:"Opprett område med assistenten",wiz_intro_again:"I tre trinn: område, tider, rullegardiner. Rullegardiner som allerede er satt opp, tilbys ikke.",wiz_covers_all_done:"Alle rullegardiner fra Home Assistant er allerede satt opp.",
  f_no_down_latest:"Lukk senest kl.",f_no_down_latest_hint:"Da lukker området likevel, selv om betingelsen fortsatt gjelder – i tilfelle en tilstedeværelsessensor henger eller noen sovner på sofaen. Etter midnatt er mulig (f.eks. 00:30). Tomt: ingen grense.",
  sec_nodown:"Ikke lukk ennå",sec_nodown_sub:"Tilstedeværelse, TV – kveldskjøringen venter",f_no_down_cond:"Ikke lukk så lenge",f_no_down_hint:"Så lenge dette gjelder, venter kveldskjøringen for dette området, f.eks. en tilstedeværelsessensor i stua. Etterpå kjøres den i ettertid, så lenge natten varer. Gjelder tid, sol og lysstyrke; manuelle kjøringer og tjenester er frie. Ikke angitt eller uleselig sensor betyr: lukk.",f_no_down_delay:"Etterløpstid",f_no_down_delay_hint:"Så lenge må betingelsen være over før det lukkes – f.eks. fem minutter med tomt rom. Kommer noen tilbake, starter tiden på nytt.",
  f_window_none:"Uten vinduskontakt finnes det ingen vindusinnstillinger her. Velg en kontakt over for å stille inn luftestilling, utelåsingsvern og etterkjøring.",f_privacy_tv:"En TV (media_player) fungerer også: spiller, pause og inaktiv teller som på.",f_privacy_keep_hint:"Mot blending på TV-en: uten sol blir rullegardinen stående. Først når solen står foran vinduet, kjører den til solstillingen og etterpå tilbake.",f_notify_add:"+ Legg til mottaker",f_copy_pick_area:"– velg område –",f_copy_hint_area:"Kopierer modus, tider, skjerming, betingelser og alle øvrige innstillinger. Navn, ID og følgelyset forblir uendret; hvilke rullegardiner som hører til området endres ikke.",
  f_emg_autoreset:"Kvitter automatisk",f_emg_autoreset_hint:"Så snart alle utløserne er tilbake til normal, kvitteres nødåpningen av seg selv. Gjelder bare hvis detektorer utløste den – den som utløste den via tjeneste, bryter eller panel, kvitterer også selv. En detektor som har falt ut, teller ikke som tilbakestilt.",f_emg_entities_hint:"For manuell kvittering finnes bryteren «Shutter Pilot Notfallöffnung ausgelöst» og knappen «Shutter Pilot Notfallöffnung quittieren». Begge kan legges på et dashbord.",
  sec_notify:"Varsler",sec_notify_sub:"meldinger til telefonen, f.eks. via Companion-appen",f_notify_intro:"Shutter Pilot sender en melding når noe går galt. Mottakere er varslingstjenester i Home Assistant; for Companion-appen heter de notify.mobile_app_….",f_notify_enabled:"Send varsler",f_notify_enabled_hint:"Virker straks, uten å lagre. Finnes også som bryteren switch.shutter_pilot_benachrichtigungen for dashbord og automasjoner.",f_notify_targets:"Mottakere",f_notify_none:"Ingen varslingstjeneste funnet. Installer Companion-appen på telefonen og logg den inn i Home Assistant.",f_notify_occasions:"Anledninger",f_notify_failed:"Kjøring mislyktes",f_notify_failed_hint:"Krever «Kontroller kjøringer» og en rullegardin som melder sin posisjon. En motor uten posisjonsmelding kan ikke melde en feil.",f_notify_weather:"Beskyttelseskjøring ved vind, regn eller frost",f_notify_emergency:"Nødåpning",f_notify_sensor:"Beskyttelsessensoren gir ingen verdi",f_notify_quiet_from:"Stille fra",f_notify_quiet_to:"Stille til",f_notify_quiet_hint:"I dette tidsrommet sendes ingenting, unntatt ved nødåpning. Tom = ingen stilletid.",f_notify_throttle:"Høyst én melding per rullegardin og anledning i timen.",btn_notify_test:"Send testmelding",notify_test_sent:"Sendt til {n} mottaker(e).",notify_test_none:"Ingenting sendt – velg først en mottaker.",
  sec_advent:"Adventstid",sec_advent_sub:"Om kvelden delvis, senere helt lukket – for vindusdekorasjonen",f_advent_intro:"Fra første søndag i advent til helligtrekongersdag kjører de deltakende persiennene om kvelden bare til adventsposisjonen (eller ikke i det hele tatt) og lukker helt først senere. Frostbeskyttelse går foran; en manuell kjøring om kvelden gjelder til morgenen.",f_advent_enable:"Adventstid for dette området",f_advent_from:"Start (DD.MM.)",f_advent_first:"tom = 1. søndag i advent",f_advent_to:"Slutt (DD.MM.)",f_advent_evening:"Om kvelden",f_advent_ev_pos:"kjør persiennene til adventsposisjonen",f_advent_ev_stay:"ikke kjør, la stå åpen",f_advent_time:"Lukk helt kl.",f_advent_time_we:"Lukk helt i helgen kl. (tom = som på hverdager)",f_advent_entity:"Eller lukk helt med en gang når denne entiteten er på",f_advent_invert:"Snu: lukk når den slås av (f.eks. lysslynge)",f_advent_no_trigger:"Uten klokkeslett og uten entitet blir persiennene stående i adventsposisjonen hele natten.",f_advent_shutters_hint:"Hvilke persienner som deltar og hvor langt de kjører om kvelden, stilles inn på persiennen.",f_advent_shutter:"Deltar i adventstiden",f_advent_shutter_hint:"Om kvelden bare til adventsposisjonen, helt lukket på områdets tidspunkt.",f_advent_area_off:"Adventstid er ikke slått på i lukkeområdet – da skjer ingenting.",f_advent_pos:"Adventsposisjon",f_advent_tilt:"Lameller i adventsposisjonen",f_md_invalid:"Skriv inn som DD.MM., f.eks. 06.01.",dash_advent_late:"helt lukket kl.",dash_advent_trigger:"eller via",dash_advent_done:"nå helt lukket",
  sec_emergency:"Nødåpning",sec_emergency_sub:"et alarm åpner alle rullegardiner",f_emg_intro:"Melder en av disse utløserne (f.eks. en røykvarsler) «on», åpner Shutter Pilot straks alle rullegardiner – også de som er lukket for hånd – og starter ingen automatisk kjøring for dem før du kvitterer. For hånd er alt mulig. Markiser og takvinduer deltar ikke. Dette erstatter ikke en sertifisert brannsikringsløsning.",f_emg_entity:"Utløser {n}",f_emg_resume:"Ta over automatikken igjen etter kvittering",f_emg_resume_hint:"Av: Etter kvittering tas ingenting igjen, neste planlagte kjøring gjelder. På: Rullegardinene kjører dit automatikken vil ha dem nå (som tjenesten «Ta over automatikken igjen»).",btn_emg_test:"Test nødåpning nå",f_emg_test_hint:"Utløser nødåpningen på ordentlig: alle rullegardiner kjører opp. Kvitter etterpå i toppen. Gjelder de lagrede innstillingene – lagre først.",f_emg_test_confirm:"Alle rullegardiner åpnes nå på ordentlig. Fortsette?",emg_banner_title:"Nødåpning aktiv",emg_banner_since:"siden {t} – rullegardinenes automatikk er stoppet",emg_banner_trigger:"Utløst av: {s}",emg_btn_reset:"Kvitter",emg_reset_blocked:"En utløser melder fortsatt: {s}. Kvittere likevel?",f_emg_ignore:"Ignorer nødåpning",f_emg_ignore_hint:"Av (standard): Ved nødåpning kjører denne rullegardinen opp, og automatikken hviler. På: Den følger sin automatikk som om det ikke var nødsituasjon.",
  f_copy_pick_window:"– velg takvindu –",
  f_copy_hint_window:"Kopierer posisjoner, betingelser, området og regn-, vind- og frostbeskyttelsen. Entitet og navn forblir uendret.",
  tab_windows:"Takvinduer",
  add_window:"Legg til takvindu",
  edit_window:"Rediger takvindu",
  empty_windows_list:"Ingen takvinduer er opprettet ennå.",
  f_cover_window:"Vindusentitet",
  sec_window:"Grunndata",
  sec_window_sub:"Entitet, navn, område",
  sec_window_pos:"Posisjoner",
  sec_window_pos_sub:"lukket, lufteåpning, helt åpent",
  f_pos_window_closed:"Lukket",
  f_pos_window_closed_hint:"Den trygge posisjonen. Dit kjører beskyttelsen ved regn, vind eller frost.",
  f_pos_window_vent:"Lufteåpning",
  f_pos_window_vent_hint:"Hvor langt vinduet åpner så lenge områdets betingelser gjelder.",
  f_pos_window_open:"Helt åpent",
  f_pos_window_open_hint:"Bare for den manuelle åpne-knappen. Automatikken kjører lufteåpningen.",
  f_window_auto:"Automatikk for dette takvinduet",
  f_window_auto_hint:"Av betyr kun manuelt. Beskyttelsen gjelder likevel.",
  sec_window_guard:"Regn-, vind- og frostbeskyttelse",
  sec_window_guard_sub:"lukker vinduet når det må",
  f_window_guard_intro:"Beskyttelsen lukker vinduet med en gang og holder det lukket i den innstilte sperretiden. Sensorene ligger under Innstillinger; bare vinden kan settes per vindu.",
  f_window_safety_hint:"⚠️ Ikke stol på dette alene: mellom den første dråpen og det lukkede vinduet ligger værstasjonen, Home Assistant og motorens gangtid. En regnsensor på selve vinduet lukker uten den kjeden.",
  sec_window_sun:"Når det åpnes",
  sec_window_sun_sub:"Betingelser, tidsvindu",
  f_window_cond_hint:"Uten en betingelse åpner vinduet seg aldri av seg selv. Innetemperatur er det vanlige; solens høyde og retning kan slås av.",
  f_convert_to_window:"Overta som takvindu",
  f_sun_cond_wrong_way:"De to verdiene står omvendt. Dette er et påslagspunkt med et opphevingspunkt UNDER, ikke et intervall fra–til. Slik det står nå forkastes den andre verdien, og vilkåret er oppfylt så godt som hele tiden. For et intervall av himmelretninger finnes «Bare ved passende vindusretning».",
  f_geo_override_values_hint:"Disse to verdiene gjelder nå i stedet for områdets – enten du rører dem eller ikke.",
  sec_export:"Eksporter innstillinger",
  sec_export_sub:"til feilrapporter i forumet",
  f_export_hint:"Lager en rapport med alle innstillinger, sensorenes nåværende verdier og solskjermingsavgjørelsen fra akkurat nå – per rullegardin og med begrunnelse. Lim teksten inn i forumet, så slipper alle å gjette hva som er stilt inn. Den inneholder bare Shutter Pilots egne innstillinger og navnene på entitetene du har valgt: ingen påloggingsdetaljer og ingen posisjon.",
  btn_export:"Lag rapport",
  btn_export_copy:"Kopier",
  btn_export_copied:"Kopiert ✓",
  btn_export_download:"Last ned",
  tab_settings:"Innstillinger",
  f_season_all:"hele året",
  month_1:"Januar",
  month_2:"Februar",
  month_3:"Mars",
  month_4:"April",
  month_5:"Mai",
  month_6:"Juni",
  month_7:"Juli",
  month_8:"August",
  month_9:"September",
  month_10:"Oktober",
  month_11:"November",
  month_12:"Desember",
  sec_basics:"Grunndata",sec_basics_sub:"navn, modus, intervall mellom kjøringer",sec_calendar_sub:"helligdager, tilfeldig forskyvning, manuell overstyring",sec_sunprotect_sub:"solhøyde, retning, vilkår",sec_shutter_sub:"entitet, navn, automatikk",sec_positions_sub:"åpen, lukket, solskjerming, frost",
  sec_schedule:"Tidsplan",
  sec_schedule_time:"etter tid",
  sec_schedule_brightness:"etter lysstyrke",
  sec_schedule_sun:"etter solposisjon",
  sec_calendar:"Kalender og manuell betjening",
  sec_sunprotect:"Solskjerming",
  sec_light:"Lys",
  sec_light_sub:"slå på ved lukking",
  sec_shutter:"Persienne",
  sec_areas:"Områder",
  sec_areas_sub:"hvilket område styrer opp og ned",
  sec_positions:"Posisjoner",
  sec_window:"Vindu og lufting",
  sec_window_sub:"kontakter, luftestilling, utelåsingsvern",
  sec_slats:"Lameller",
  sec_storm:"Vindvern lamellgardin",sec_storm_sub:"kjører opp ved storm og blir stående",f_storm_guard:"Vindvern for dette lamellgardinet",f_storm_guard_hint:"Av: som før. På: ved vind kjører det straks til stormposisjon og starter ingen automatisk kjøring (tid, lysstyrke, skygge) så lenge stormen varer. For hånd er alt mulig. Etter stormen oppheves bare sperren, ingenting tas igjen. Vernet gjelder også med automatikken av.",f_storm_position:"Stormposisjon",f_storm_tilt:"Lameller ved storm",f_guard_rwind:"Vindsensor for lamellgardiner",f_guard_lockout_hint_rwind:"Etter siste alarm blir gardinet sperret så lenge. Hver ny alarm starter tiden på nytt.",sec_rwind:"Vindsensor for lamellgardiner",sec_rwind_sub:"atskilt fra markisene",f_rwind_intro:"En vindhastighetssensor med egen terskel eller en binær alarmsensor (on = storm), for eksempel fra værstasjonen. Gjelder alle lamellgardiner med vindvern uten egen sensor. Markisenes innstillinger er uendret.",f_lock_entity:"Sperre-entitet",f_lock_entity_hint:"Så lenge den er on, sender Shutter Pilot ingenting automatisk til dette coveret, for eksempel ved vindalarm i aktuatoren eller under vindusvask. Manuell kjøring virker fortsatt. Ingenting tas igjen etterpå; neste planlagte kjøring gjelder.",
  f_keep_position:"La høyden være uendret",f_keep_position_on:"Høyden blir der den er – bare lamellene kjøres.",f_keep_tilt:"La lamellene være uendret",f_keep_tilt_on:"Lamellene blir som de er – bare høyden kjøres.",f_tilt_after_position:"Send lamellene først når høyden er nådd",f_tilt_after_position_hint:"Mange KNX-aktuatorer nullstiller vinkelen etter en høydekjøring. Med dette valget venter Shutter Pilot til høyden er nådd og sender så vinkelen. Senest etter tre minutter sendes den uansett.",
  btn_reorder:"Endre rekkefølge",btn_reorder_done:"Ferdig",reorder_hint:"Persiennene kjører fra topp til bunn, med områdets forsinkelse imellom. Flytt dem med pilene; rekkefølgen lagres etter noen sekunder.",btn_move_up:"Opp",btn_move_down:"Ned",f_guard_no_threshold:"Ingen terskel er oppgitt. Uten terskel teller sensoren som fare: markisen blir stående inne.",f_guard_wrong_way:"De to verdiene passer ikke sammen: den andre er frigivelsespunktet og må ligge på den sikre siden av den første. Sjekk også ruten Snu betydningen: ved for lav temperatur må den være krysset av.",
  sec_slats_sub:"kun persienner",
  ent_matching:"Treff",
  ent_others:"Alle andre",
  ent_more:"… og {n} til – avgrens søket",
  clear:"Tøm",
  menu:"Meny",
  admin_only:"Konfigurasjon er forbeholdt administratorer.",
  f_shutter_auto:"Automatikk aktiv",
  f_shutter_auto_hint:"Av: denne persiennen kjøres ikke lenger av noen automatikk – verken etter tid, lysstyrke, solposisjon eller vinduskontakt. Manuelt og via knappene på dashbordet virker den fortsatt. Ment for en defekt persienn, uten å miste innstillingene.",
  dash_shutter_auto_off:"automatikk av",
  btn_vent:"Lufte",
  f_window_tilt_sensor:"Ekstra sensor for vippet (valgfri)",
  f_window_tilt_sensor_hint:"Bare nødvendig hvis vinduet har to separate enheter.",
  f_sun_cond_title:"Flere betingelser",
  f_sun_cond_hint:"Skjermer bare når disse betingelsene er oppfylt. Tom = ingen betingelse.",
  f_sun_cond_a:"Betingelse 1 (valgfri)",
  f_sun_cond_b:"Betingelse 2 (valgfri)",
  f_sun_cond_on:"Skjerm over",
  f_sun_cond_off:"Frigi under",
  f_cond_on:"Gjelder fra",
  f_cond_off:"Opphev under",
  f_cond_num_hint:"«Opphev under» kan ligge lavere enn «Gjelder fra» – avstanden hindrer flakking rundt terskelen. Tom = samme verdi.",
  f_close_cond_both_hint:"Er begge vilkårene fylt ut, må begge også gjelde om kvelden.",
  f_sun_cond_num_hint:"Avstanden mellom tersklene hindrer pendling. Tom = samme verdi.",
  f_sun_cond_bin_hint:"Bryter eller binær sensor: oppfylt så lenge den er aktiv – ingen grenser nødvendig.",
  f_cond_invert_label:"Snu betydningen",
  f_cond_invert_hint:"Kryss av hvis denne sensoren melder det motsatte – f.eks. hvis «off» her egentlig betyr regn eller kulde.",
  filter_entity:"Søk…",no_match:"Ingen treff",
  entity_missing:"Enheten ble ikke funnet – omdøpt eller utilgjengelig.",
  own_entity_warn:"Dette er en bryter eller sensor fra Shutter Pilot selv – den viser hva automatikken nettopp bestemte. Lest som måleverdi gir det en tilbakekobling. Her hører den ekte sensoren hjemme.",
  /* v2.1 – Azimut, Workday, Zufalls-Offset, Lamellen, Override */
  f_workday_sensor:"Sensor for spesielle dager (valgfritt)",
  f_workday_hint:"En binærsensor som melder «on» på vanlige dager. «off» bruker helgeplanen – helligdager, ferie, skiftarbeid og **skoleferier**. Eksempel: feriesensor «on» når det er skole; sett «opp helg» til 09:00 og la «ned helg» stå tom, da blir rullegardinen nede til klokka ni i ferien. Uten sensor teller lørdag og søndag.",
  f_random_offset:"Tilfeldig forskyvning (tilstedeværelsessimulering)",
  f_random_offset_hint:"Forskyver tidene med ± denne verdien, valgt én gang per dag. 0 = av.",
  f_manual_override:"Manuell posisjon",
  f_manual_override_hint:"Hvor lenge en manuelt satt posisjon blokkerer automatikken.",
  f_override_never:"Til neste lukking",
  f_override_daily:"Bare samme dag",
  f_override_next_action:"Automatikken har forrang",
  f_azimuth:"Bare når sola står mot vinduene",
  f_azimuth_hint:"Skjermer bare når sola faktisk står foran vinduene.",
  f_azimuth_preset:"Himmelretning",
  f_azimuth_min:"Asimut fra",
  f_azimuth_max:"Asimut til",
  compass_north:"Nord",
  compass_east:"Øst",
  compass_south:"Sør",
  compass_west:"Vest",
  f_tilt:"Styr lameller (persienne)",
  f_tilt_hint:"Setter lamellvinkelen i tillegg til høyden.",
  f_tilt_unsupported:"Denne enheten melder ingen lamellstøtte – innstillingen ignoreres.",
  f_tilt_open:"Lameller Åpne",
  f_tilt_closed:"Lameller Lukket",
  f_tilt_sun:"Lameller solskjerming",
  sun_prot_direction:"Vindusretning",
  sun_azimuth:"Sol-asimut",
  sun_prot_wrong_dir:"sola står ikke mot vinduene",
  tab_dashboard:"Dashboard",tab_areas:"Områder",tab_shutters:"Persienner",
  subtitle:"{a} områder, {s} persienner",loading:"Laster…",
  mode_time:"Tid",mode_brightness:"Lysstyrke",mode_sun:"Solposisjon",mode_none:"Ingen tidsplan",
  mode_none_hint:"Området kjører verken etter klokke, lysstyrke eller solposisjon – bare solavskjerming og lufting gjelder. Områdets automatikk må stå på. Ved slutten av avskjermingsdagen åpnes det alltid, ellers ville ingenting flytte det igjen.",
  f_needs_schedule:"Uten styringsmodus virker dette ikke: det finnes ingen kjøring opp eller ned å henge seg på. Verdiene forblir lagret.",
  shutter_s:"persienne",no_shutters:"Ingen persienner",auto:"Automatikk",
  btn_up:"Opp",btn_stop:"Stopp",btn_down:"Ned",btn_sun:"Solbeskyttelse",
  btn_add:"Legg til",btn_save:"Lagre",btn_cancel:"Avbryt",
  empty_areas:"Ingen områder konfigurert. Bytt til fanen \"Områder\".",
  empty_areas_list:"Ingen områder opprettet ennå.",empty_shutters_list:"Ingen persienner opprettet ennå.",
  add_area:"Legg til område",edit_area:"Rediger område",add_shutter:"Legg til persienne",edit_shutter:"Rediger persienne",
  col_name:"Navn",col_id:"ID",col_mode:"Modus",col_shutters:"Persienner",
  col_cover:"Cover-entitet",col_area_up:"Område Opp",col_area_down:"Område Ned",col_window:"Vindu",
  f_name:"Navn",f_mode:"Styringsmodus",f_drive_delay:"Forsinkelse mellom persienner (sek.)",
  f_sun_protect:"Aktiver solbeskyttelse",f_elev_thresh:"Elevasjonsterskel (°)",
  f_light_entity:"Lampe/bryter ved lukking (valgfritt)",f_light_brightness:"Lampe lysstyrke (%)",
  f_time_up:"Hverdag opp",f_time_down:"Hverdag ned",
  f_time_we_up:"Helg opp",f_time_we_down:"Helg ned",
  f_sunrise_off:"Soloppgang offset (min.)",f_sunset_off:"Solnedgang offset (min.)",
  sun_next_rise:"Neste soloppgang",sun_next_set:"Neste solnedgang",
  sun_trigger_up:"Opp kl.",sun_trigger_down:"Ned kl.",
  f_sun_cond_add:"Skriv en tilstand og trykk Enter",f_sun_cond_add_hint:"En tekstsensor melder bare sin nåværende tilstand – legg til de andre for hånd her. Store og små bokstaver spiller ingen rolle.",
  f_bound_none:"ingen grense – trykk for å angi",f_bounds_title:"Tidligst / senest",f_bounds_hint:"Trekker tidspunktet som er regnet ut fra sola inn i et tidsvindu. For eksempel: kjør etter sola, men aldri før 07:30 og aldri etter 09:00. Tom = ingen grense.",f_bounds_we_hint:"Helg – tom betyr at hverdagsverdien gjelder.",f_earliest_up:"Opp tidligst",f_latest_up:"Opp senest",f_earliest_down:"Ned tidligst",f_latest_down:"Ned senest",f_we_earliest_up:"Helg opp tidligst",f_we_latest_up:"Helg opp senest",f_we_earliest_down:"Helg ned tidligst",f_we_latest_down:"Helg ned senest",f_shutter_cond_hint:"Betingelser bare for dette vinduet, f.eks. en lyssensor ved vinduet eller romtemperaturen. La stå tom for å bruke betingelsen til området.",sec_verify:"Kontroller kjøringer",sec_verify_sub:"for persienner som mister kommandoer",f_verify_hint:"Kontrollerer etter hver automatiske kjøring om posisjonen faktisk ble nådd, og gjentar ellers kommandoen. Nyttig for radiostyrte persienner som av og til mister en kommando.",f_verify_enabled:"Kontroller kjøringer",f_verify_after:"Kontroller etter",f_verify_tolerance:"Tillatt avvik",f_verify_retries:"Nye forsøk",f_verify_event_hint:"Ved endelig feil rettes den lagrede verdien, og hendelsen shutter_pilot_cover_failed sendes.",sec_weather:"Vær",sec_weather_sub:"grunnlag for solskjermingsbetingelsene",f_weather_entity:"Vær-entitet",f_weather_hint:"Valgfritt. Er den satt, henter Shutter Pilot selv dagens varsel og gir sensorer du kan velge i betingelsene nedenfor.",f_weather_sensors_hint:"Finnes som: varslet høyeste og laveste temperatur samt værtype.",w_temp_max:"Dagens høyeste",w_condition:"Dagens vær",w_updated:"Sist hentet",f_sun_cond_n:"Betingelse {n} (valgfri)",f_sun_cond_states:"Tillatte tilstander",f_sun_cond_states_hint:"Solskjermingen virker bare så lenge sensoren melder en av de valgte tilstandene.",f_season:"Solskjermingssesong",f_season_hint:"Solskjerm bare i disse månedene. Intervallet kan gå over nyttår, f.eks. oktober til mars.",sec_altclose:"Delvis lukking",sec_altclose_sub:"f.eks. bare halvveis på varme kvelder",f_close_cond:"Betingelse (valgfri)",f_close_cond_hint:"Er betingelsen oppfylt om kvelden, lukker persienner med en delvis posisjon bare så langt.",f_pos_closed_alt:"Bruk en delvis lukkeposisjon",f_pos_closed_alt_val:"Delvis lukket",f_pos_closed_alt_hint:"Gjelder bare hvis området har en lukkebetingelse og den er oppfylt.",sec_shutter_sun:"Solbeskyttelse",sec_shutter_sun_sub:"bare nødvendig ved en annen vindusretning",f_geo_override:"Egen orientering for denne persiennen",f_geo_override_hint:"Normalt gjelder verdiene til området. Slå på bare hvis dette vinduet vender en annen vei enn de andre i området.",f_elev_min:"Solbeskyttelse fra høyde (°)",
  f_elev_enabled:"Kontroller solhøyden",
  f_elev_enabled_hint:"Av: solhøyden spiller ingen rolle, vilkårene alene avgjør. Nyttig når en lyssensor sitter ved vinduet – den måler allerede solen.",
  f_temp_sensor:"Romtemperatur (kun visning, valgfritt)",
  f_temp_sensor_hint:"Vises på dashbordkortet og avgjør ingenting. Som vilkår hører en temperatursensor under «Solskjerming» eller «Delvis lukking».",
  dash_room_temp:"Romtemperatur",f_elev_max:"Solbeskyttelse til høyde (°)",master_switch:"Systemet aktivt",sun_prot_active:"Solbeskyttelse aktiv",sun_prot_inactive:"Solbeskyttelse inaktiv",sun_prot_range:"Høydeintervall",
  sun_prot_cond_pending:"Solhøyden passer – vilkårene er ikke oppfylt ennå",f_sun_off_hint:"Pluss flytter senere, minus tidligere: −15 kjører et kvarter før soloppgang eller solnedgang, +15 et kvarter etter.",btn_duplicate:"Dupliser",copy_suffix:"(kopi)",sun_prot_waiting:"Venter på passende solhøyde",
  f_blind_drive:"Motoren melder ingen posisjon (blindt)",f_blind_drive_hint:"For enveisradio som Somfy RTS. Shutter Pilot regner da med sist sendte posisjon.",
  f_copy_from:"Kopier innstillinger fra",f_copy_pick:"– velg rullegardin –",f_copy_btn:"Bruk",f_copy_hint:"Kopierer posisjoner, lameller, solskjerming, betingelser, områder og vindusinnstillinger. Entitet, navn og sensorer endres ikke.",
  f_sunbound_empty:"Tomt = ingen grense. Et 0 er en grense: kjør først fra soloppgang eller solnedgang, aldri før. En negativ verdi tillater tidligere.",f_sunbound_zero:"Et 0 blokkerer kjøring til soloppgang eller solnedgang – et tomt felt betyr «ingen grense». For å kjøre tidligere: tøm feltet eller skriv inn en negativ verdi.",
  f_sunbound_title:"Ekstra solgrenser",f_sunbound_hint:"Hindrer kjøring midt på dagen, f.eks. ved tordenvær. Tom = ingen grense.",f_b_down_sunset:"Ned tidligst X min. før solnedgang",f_b_up_sunrise:"Opp tidligst X min. før soloppgang",
  f_blatest_title:"Fast klokkeslett, uten lux",f_blatest_hint:"I den mørke årstiden nås lux-grensen noen ganger aldri – vinduene over tillater bare en kjøring, de utløser ingen. Dette klokkeslettet kjører uavhengig av lysstyrken, én gang per dag. Helg tom = verdien for ukedag.",f_blatest_up_enabled:"Senest opp kl.",f_blatest_down_enabled:"Senest ned kl.",
  f_shade_hold:"Behold solskjerming (min.)",f_shade_hold_hint:"En sky avslutter betingelsen med en gang. Solskjermingen blir likevel stående så lenge. 0 = åpne straks.",
  sec_drive:"Kjørekommandoer",sec_drive_sub:"Avstand mellom to kommandoer",f_min_gap:"Minste avstand mellom kommandoer",f_min_gap_hint:"Radiomottakere mister kommandoer som kommer samtidig. Forsinkelsen per område hjelper ikke. Her spres hver kommando. 0 = av.",f_min_gap_off:"av",
  f_frost_cond_sensor:"Tips: med en vær-entitet angitt leverer Shutter Pilot sensoren «Shutter Pilot Vorhersage Tiefsttemperatur».",
  sec_vent:"Automatisk lufting",sec_vent_sub:"Kjør til luftestilling når betingelsene er oppfylt",f_vent_enabled:"Luft automatisk",f_vent_hint:"Så lenge alle betingelser er oppfylt, kjører rullegardinene til luftestillingen og tilbake igjen. Et åpent vindu og solskjermingen går foran.",f_vent_cond:"Betingelse",
  sec_frost:"Frostbeskyttelse ved lukking",sec_frost_sub:"om kvelden bare lukke til frostbeskyttelsesposisjonen",f_frost_cond:"Betingelse (valgfri)",f_frost_cond_hint:"Når betingelsen er oppfylt, lukker rullegardiner med en frostbeskyttelsesposisjon (ved rullegardinen under «Posisjoner») om kvelden bare så langt, så lamellene ikke fryser fast i karmen. Alt annet går etter planen. Går foran delvis lukking. Skal ingenting kjøre ved frost, er det frostsperren (innstillinger og ved rullegardinen) – en egen funksjon.",f_pos_closed_frost:"Angi frostposisjon",f_pos_closed_frost_hint:"Lar det stå en glipe så rullegardinen ikke fryser fast.",f_pos_closed_frost_val:"Frostbeskyttelsesposisjon (kveld)",f_sun_cond_on_below:"Slå på under",f_sun_cond_off_above:"Slå av over",f_sun_cond_num_inv_hint:"Beskyttelsen aktiveres under den første verdien og er aktiv til den andre overskrides.",
  sun_bound_earliest:"tidligst",sun_bound_latest:"senest",sun_jitter:"Tilstedeværelse",
  sun_elevation:"Gjeldende elevasjon",sun_offset:"Offset",
  dash_shutter_role_up:"Bare opp via dette området",
  dash_shutter_role_down:"Bare ned via dette området",
  dash_shutter_role_both:"Opp og ned via dette området",
  dash_current_lux:"Nå",
  f_brightness_sensor:"Lyssensor",f_lux_up:"Lux opp-terskel",f_lux_down:"Lux ned-terskel",
  f_lux_hint:"Glidebryteren dekker finområdet; feltet ved siden av tar enhver verdi. Utendørssensorer melder titusenvis av lux om sommeren.",
  f_lux_hold:"Minste tid ved terskelen",f_lux_hold_hint:"0 = første avlesning kjører. Ellers må lux-verdien ligge under ned-terskelen (eller over opp-terskelen) så mange minutter på rad. Fanger opp en feilavlesning fra sensoren (værstasjon som starter på nytt, radiobrudd som melder 0 lx) som ellers lukker hele huset midt på lyse dagen. 2–3 minutter holder.",
  f_lux_wrong_way:"Opp-terskelen hører over ned-terskelen: opp skjer over den, ned under den. Ligger den lavere, gjelder begge reglene samtidig mellom verdiene – overlapper tidsvinduene i tillegg, pendler rullegardinen.",
  f_w_up_from:"Hverdag opp fra",f_w_up_to:"Hverdag opp til",f_w_down_from:"Hverdag ned fra",f_w_down_to:"Hverdag ned til",
  f_we_up_from:"Helg opp fra",f_we_up_to:"Helg opp til",f_we_down_from:"Helg ned fra",f_we_down_to:"Helg ned til",
  f_cover:"Persienne / Cover",f_cover_dup:"Denne cover-enheten er allerede lagt inn som «{name}». Den samme persiennen to ganger, i ulike områder, kjører opp og ned hvert minutt.",f_window_sensor:"Vindussensor (valgfritt)",
  f_win_open:"Vindustilstand 'åpent'",f_win_tilt:"Vindustilstand 'vippet'",f_win_tilt_none:"Deaktivert",
  f_win_state_now:"Kontakten melder akkurat nå:",f_win_state_mismatch:"En binary_sensor kan aldri ha denne tilstanden – kontakten regnes da alltid som lukket. Velg \"on\" eller \"off\".",
  f_pos_win_open:"Posisjon ved åpent vindu",f_pos_win_tilt:"Posisjon ved vippet vindu",f_pos_win_2state:"Posisjon når vinduet er åpent",
  f_pos_win_tilt_2state_hint:"Kontakten din melder bare åpent og lukket – den kan ikke skille ut «vippet». Derfor gjelder denne ene verdien for begge. Angi en vippet tilstand over for å få to separate posisjoner.",
  f_lock:"Utestengingsbeskyttelse",f_min_pos:"Minimumsposisjon ved åpen dør",
  f_area_up:"Område (Opp)",f_area_down:"Område (Ned)",
  f_pos_open:"Posisjon Åpen",f_pos_closed:"Posisjon Lukket",f_pos_sun:"Solbeskyttelsesposisjon",
  f_refrun:"Referansekjøring (lamellgardin)",f_refrun_hint:"Med fast intervall kjører rullegardinen én gang om natten til de innstilte åpen- og lukket-posisjonene og tilbake, slik at posisjon og lamellvinkel ikke driver over månedene. Hoppes over (og gjentas senere) ved automatikk av, sperre, storm, personvern eller åpent vindu. For en test bruk tjenesten \"Referansekjøring\".",f_refrun_days:"Intervall (dager)",f_refrun_time:"Tid",f_refrun_weekday:"Ukedag",f_refrun_any:"vilkårlig",f_refrun_monthday:"Dag i måneden (0 = av)",f_refrun_day_hint:"Med ukedag kjører den første passende dag etter at intervallet er gått. Med dag i måneden én gang i måneden den dagen (31 = månedens siste dag); intervallet gjelder da ikke.",f_refrun_full:"Kjør til de ekte endestoppene",f_refrun_full_hint:"I stedet for egne åpen- og lukket-posisjoner helt opp (100 %) og helt ned (0 %), omvendt ved omvendt skala.",f_open2:"Andre åpningstrinn (kjør helt opp senere)",f_open2_hint:"Den vanlige morgenåpningen forblir som innstilt (f.eks. bare åpne lamellene, høyde uendret). Fra tidspunktet her og når betingelsen gjelder, kjører rullegardinen én gang om dagen til andre stilling. Bare etter en faktisk utført morgenkjøring, ikke etter håndkjøring, ved åpent vindu, personvern eller skygging.",f_open2_time:"Tid",f_open2_entity:"Betingelse (tom = ingen)",f_open2_pos:"Posisjon (andre trinn)",f_open2_tilt:"Lameller (andre trinn)",f_close2:"Andre lukketrinn (senere en nattstilling)",f_close2_hint:"Den vanlige kveldskjøringen forblir som innstilt (f.eks. høyde 0, lameller 80). Når det er helt mørkt ute – eller fra tidspunktet, eller når betingelsen gjelder; alt som er innstilt må gjelde – kjører rullegardinen én gang per natt til andre stilling. Bare etter en kveldskjøring som faktisk nådde den vanlige lukkede posisjonen (ikke en mild kveld eller i frost), og ikke etter håndkjøring, ved åpent vindu, personvern eller sperre.",f_close2_lux_entity:"Lyssensor (tom = ingen)",f_close2_lux:"Mørkt ved høyst (lx)",f_close2_minutes:"Mørkt i",f_close2_time:"Tidligst fra (tom = når som helst)",f_close2_no_trigger:"Uten lyssensor, tidspunkt eller betingelse kjører andre lukketrinn aldri.",f_close2_pos:"Posisjon (andre lukketrinn)",f_close2_tilt:"Lameller (andre lukketrinn)",f_pos_open_frost:"Angi en frostsikringsposisjon ved åpning",f_pos_open_frost_hint:"Ved frost kjører rullegardinen om morgenen bare opp til denne posisjonen i stedet for helt inn i kassen, der den kan fryse fast under snø. Samme frostbetingelse som ved lukking gjelder – den fra området som kjører rullegardinen opp.",f_pos_open_frost_val:"Frostsikringsposisjon (morgen)",f_insect:"Insektbeskyttelse (én gang om dagen kort helt opp)",f_insect_hint:"Mot vepsebol i kassen: én gang om dagen innenfor tidsvinduet kjører rullegardinen til øverste endestopp og straks tilbake, lameller inkludert – også fra skygging. Hoppes over hvis den allerede var helt oppe den dagen, og venter ved åpent vindu, personvern, sperre, storm, frost eller avslått automatikk.",f_insect_from:"Tidligst fra",f_insect_to:"Senest til",f_insect_temp_entity:"Temperatursensor (tom = ingen)",f_insect_temp_min:"Først fra (°C)",f_insect_entity:"Betingelse, f.eks. ingen hjemme (tom = ingen)",f_privacy_sun:"Andre stilling når solen står foran vinduet",f_privacy_sun_hint:"Bruker solhøyde og himmelretning fra dette områdets skyggelegging. Står solen foran vinduet (blending på TV-en), bruker personvern denne andre stillingen og bytter tilbake når solen går videre.",f_privacy_sun_pos:"Posisjon med sol",f_privacy_sun_tilt:"Lameller med sol",btn_tilt_less:"Lameller −10 %",btn_tilt_more:"Lameller +10 %",
  f_insect_invert:"Snu om: kjør når betingelsen er av",
  f_privacy_entity:"Personvernentitet",f_privacy_hint:"Så lenge denne entiteten er på (bad opptatt, lys) står rullegardinen i personvernposisjonen. Har forrang over morgenåpning, skygging og lufting; kveldslukkingen fortsetter. Deretter går den tilbake eller tar igjen den holdte morgenåpningen.",f_privacy_invert:"Snu (aktiv når av)",f_privacy_pos:"Personvernposisjon",f_privacy_tilt:"Personvernlameller",
  f_privacy2_entity:"Andre personvernentitet (har forrang)",f_privacy2_hint:"Valgfritt, f.eks. bad eller dusj. Så lenge den er på, gjelder denne posisjonen i stedet for den første. Slås den av mens den første fortsatt er på, gjelder den første igjen.",f_privacy2_pos:"Posisjon for andre trinn",f_privacy2_tilt:"Lameller for andre trinn",
  f_sp_lvl_title:"Skyggenivåer",f_sp_lvl_hint:"Opptil tre nivåer over den vanlige skyggingen, hver med sin egen betingelse (f.eks. lysstyrke 2 000 / 4 000 / 6 000 lx). Det høyeste gjeldende nivået vinner, også over den andre posisjonen. Posisjon og lameller stilles inn per rullegardin; et nivå uten verdi hoppes over.",f_sp_lvl_cond:"Betingelse nivå",f_sp_lvl_hold:"Holdetid for nivåer (min.)",f_shade_pause:"Pause etter håndkjøring",f_shade_pause_hint:"Endrer du høyde eller lameller for hånd mens solen står foran vinduet, lar skyggeleggingen dette rullegardinet være til solen forlater vinduet (retning, høyde, periode, tidsvindu). En betingelse som faller bort, som en sky, avslutter ikke pausen. Kveldskjøringen kommer likevel.",f_shade_pause_max:"Lengste pause (0 = til solen er borte)",f_sp_lvl_hold_hint:"Faller betingelsen for et høyere nivå bort, blir rullegardinen stående så lenge før den går til det lavere (skyer). 0 = straks.",f_pos_lvl:"Skyggenivå",f_pos_lvl_hint:"Kjører til nivået så snart betingelsen i området gjelder. Et nivå uten verdi hoppes over for denne rullegardinen.",f_pos_lvl_val:"Posisjon for dette nivået",f_tilt_lvl:"Lameller for dette nivået",
  f_tilt_hand:"Registrer manuell justering av lamellene",f_tilt_hand_hint:"Endres bare lamellvinkelen for hånd (høyden uendret), teller det som en manuell kjøring: ventende igjentakinger og vindussyklusen forkastes, og områdets overstyring gjelder. I 15 s etter hver høydekjøring registreres ingenting, fordi noen aktuatorer kort melder feil vinkel. Av: vinkelendringer ignoreres som før.",
  f_lock_replay:"Ta igjen tilbakekjøringen etter sperren",f_lock_replay_hint:"Holder sperreentiteten tilbake tilbakekjøringen når vinduet lukkes (for eksempel en aktuator som sperrer seg selv ved åpen dør), kjører rullegardinen tilbake til den lagrede høyden så snart sperren slutter og vinduet er lukket. Av: den blir stående.",
  f_window_react:"Kjør til luftestilling når vinduet åpnes",f_window_react_hint:"På: Når vinduet åpnes eller vippes, kjører rullegardinen til stillingen over og tilbake etter lukking. Av: Kontakten flytter ingenting, den holder bare automatiske kjøringer tilbake mens vinduet er åpent (med etterkjøring). Nyttig for dører og persienner.",f_drive_after_up:"Ta igjen åpning også",f_drive_after_up_hint:"Hvis en åpnekjøring (tid eller lysstyrke) er forfalt, men vinduet er åpent eller på gløtt, utføres den etter lukking, inkludert lamellvinkel. Nyttig når åpen og lukket har samme posisjon (lamellgardin). Uavhengig av valget om igjentaking ovenfor.",
  f_drive_after:"Ta igjen hvis vindu åpent eller på gløtt",f_drive_after_hint:"Er vinduet åpent eller vippet når rullegardinen skal lukke, venter kjøringen og utføres så snart vinduet er lukket. Til da blir rullegardinen stående – med mindre neste avkrysning («kjør allerede til luftestilling») er satt.",
  f_win_debounce:"Forsinkelse ved lukking (sek.)",f_win_debounce_hint:"Hvor lenge «lukket» må holde før rullegardinen kjører tilbake. 0 = umiddelbart.",
  f_win_open_delay:"Forsinkelse ved åpning (sek.)",f_win_open_delay_hint:"Noen sensorer melder «vippet» og «åpen» etter hverandre. Hvor lenge tilstanden må holde før rullegardinen kjører; deretter leses kontakten av på nytt, og rullegardinen kjører én gang. 0 = umiddelbart.",
  f_win_keep_open:"Hold åpen før åpning (min)",f_win_keep_open_hint:"Hvis den planlagte åpningen kommer innenfor dette tidsrommet, blir rullegardinen oppe når vinduet lukkes. Gjelder ikke i lysstyrkemodus eller ved sperret åpning. 0 = av.",
  f_win_close_delay:"Forsink returen etter lukking (min)",f_win_close_delay_hint:"Hvor lenge rullegardinen venter etter at vindu eller dør er lukket før den kjører tilbake, i tillegg til forsinkelsen over. Tenkt for terrassedøren om vinteren: gå ut, lukk døren, uten å bli stengt ute. Åpnes døren igjen, starter ventetiden på nytt. 0 = av.",
  mode_label:"Visning",mode_simple:"Enkel",mode_expert:"Ekspert",mode_simple_hint:"Viser bare tidsplan, posisjoner og vinduskontakt. Det du allerede bruker, forblir synlig.",mode_expert_hint:"Viser alle funksjoner.",mode_badge:"Ekspert",mode_hidden:"Enkel visning: det finnes {n} flere innstillinger i ekspertvisningen.",mode_show_all:"Vis alle",wiz_title:"Velkommen til Shutter Pilot",wiz_intro:"Tre steg til den første automatikken. Alt kan endres senere.",wiz_area_title:"Hvilket område?",wiz_area_hint:"Et område samler rullegardiner som kjører sammen – for eksempel en etasje eller hele huset.",wiz_area_new:"Nytt område",wiz_area_default:"Oppholdsområde",wiz_mode_title:"Hva skal det styres etter?",wiz_covers_title:"Hvilke rullegardiner hører til?",wiz_covers_none:"Fant ingen rullegardin i Home Assistant.",wiz_need_name:"Skriv inn et navn.",wiz_need_cover:"Velg minst én rullegardin.",wiz_need_sensor:"Velg en lyssensor.",wiz_back:"Tilbake",wiz_next:"Neste",wiz_finish:"Sett opp",wiz_skip:"Hopp over",wiz_start:"Veiledet oppsett",wiz_done_hint:"Flere områder og rullegardiner legger du til i fanene over. Ekspertvisningen viser flere funksjoner.",
  sec_cold:"Frostsperre for rullegardiner",sec_cold_sub:"stanser automatisk kjøring mens det fryser",f_cold_intro:"Én utetemperatursensor for alle rullegardiner med frostsperre avkrysset. Under den første verdien sperrer den, over den andre slipper den. En sensor som faller ut starter ingen sperre og avslutter heller ingen pågående.",guard_reason_cold:"Frostsperre",f_guard_cold:"Utetemperatur (frostsperre)",f_guard_lockout_hint_cold:"Etter frosten blir sperren stående så lenge. 0 = slipp med en gang, grensene holder som regel.",f_cold_catch_up:"Ta igjen etter frosten",f_cold_catch_up_hint:"Når sperren opphører, kjører rullegardinen dit tidsplanen vil ha den nå (for eksempel åpen om morgenen). Ingenting tas igjen hvis du har kjørt den for hånd i mellomtiden, et vindu er åpent eller automatikken er av.",sec_frostlock:"Sperrer",sec_frostlock_sub:"stopper automatisk kjøring",f_frost_lock:"Frostsperre for denne rullegardinen",f_frost_lock_hint:"Av: som før. På: så lenge det fryser (Innstillinger → Frostsperre for rullegardiner) starter Shutter Pilot ingen kjøring av seg selv for denne rullegardinen – verken tidsplan, skyggelegging, lufting, vindukontakt, personvern, andre åpning eller referansekjøring. Eneste unntak: posisjonen ved frost, som den kjører til når frosten setter inn (bare med automatikk på og lukket vindu). For hånd og via tjenestene er alt mulig.",f_frost_lock_pos_on:"Kjør til en posisjon ved frost",f_frost_lock_position:"Posisjon ved frost",f_frost_lock_tilt_on:"Still lamellene ved frost",f_frost_lock_tilt:"Lameller ved frost",f_guard_no_threshold_cold:"Ingen terskel er satt. Uten «Sperr under» sperrer frostsperren aldri.",f_guard_wrong_way_cold:"De to verdiene passer ikke sammen: «Slipp over» må være lik eller høyere enn «Sperr under», ellers ignoreres den.",f_guard_bin_hint_cold:"«on» betyr frost – frostsperren gjelder så lenge sensoren melder «on».",f_guard_states_hint_cold:"Melder sensoren en av disse tilstandene, regnes det som frost og frostsperren er aktiv.",f_guard_lockout_cold:"Sperretid etter frostens slutt",f_cold_high_warn:"«Sperr under {x}» er uvanlig høyt – rullegardinene ville ofte stå stille.",f_frost_lock_no_sensor:"Det er ennå ikke valgt noen temperatursensor for frostsperren i innstillingene – den er uten virkning.",
  pick_entity:"Velg entitet…",confirm_del_area:"Slette område \"{id}\"?",confirm_del_shutter:"Slette persienne?",
  /* Markisen */
  tab_awnings:"Markiser",
  f_shade_from:"Skygge tidligst fra",
  f_shade_to:"Skygge bare til",
  f_shade_hours_hint:"Hver grense er valgfri for seg. Høyde, retning og betingelser beskriver sola – dette beskriver husstanden: «i ferien skal det ikke skygges før ni». Et vindu over midnatt finnes ikke.",
  f_shade_hours_shutter_hint:"Tomt betyr at områdets verdi gjelder. Ment for det ene rommet som trenger en annen regel.",
  f_guard_global_only:"Regn- og frostbeskyttelse gjelder hele huset og står under innstillinger.",
  f_copy_pick_awning:"– velg en markise –",
  f_copy_hint_awning:"Kopierer posisjoner, utkjøring, skygge, betingelser, skyggeområdet og vind- og regnbeskyttelsen. Entitet og navn forblir uendret.",
  add_awning:"Legg til markise",
  edit_awning:"Rediger markise",
  empty_awnings_list:"Ingen markise er opprettet ennå.",
  col_area_shade:"Skyggeområde",
  col_guard:"Beskyttelse",
  guard_free:"fri",
  guard_barred:"sperret",
  guard_release_in:"frigis om {min} min",
  guard_reason_wind:"Vind",
  guard_reason_rain:"Regn",
  guard_reason_ice:"Frost",
  guard_lockout_running:"sperretid går",
  guard_sensor_dead:"sensoren melder ingenting",
  sec_awning:"Markise",
  sec_awning_sub:"Entitet, navn og skyggeområde",
  sec_awning_pos:"Utkjøring",
  sec_awning_pos_sub:"Hvilestilling, skygge og solfølging",
  sec_awning_guard:"Vind- og regnbeskyttelse",
  sec_awning_guard_sub:"Egne sensorer i stedet for de globale",
  sec_awning_dusk:"Kjør inn i skumringen",
  sec_awning_dusk_sub:"Uten automatisk gjenutkjøring",
  f_awning_dusk_cond:"Skumringssensor",
  f_awning_dusk_hint:"Kjører inn én gang når betingelsen er oppfylt, og kjører aldri automatisk ut igjen – å kjøre ut er fortsatt solskjermingens jobb (hvis aktivert) eller en manuell handling. Uten sensor skjer ingenting.",
  sec_awning_sun:"Skygge",
  sec_awning_sun_sub:"Solens posisjon og betingelser",
  sec_guard:"Vind- og regnbeskyttelse for markiser",
  sec_guard_sub:"Gjelder alle markiser uten egen sensor",
  sec_guard_none:"Ingen markise eller takvindu ennå – virker først når du legger til en",
  f_cover_awning:"Markise-entitet",
  f_cover_is_shutter:"«{name}» er allerede opprettet som rullegardin. Konvertering gjør den til en markise – vindus-, lamell- og lukkeinnstillinger fjernes.",
  f_convert_to_awning:"Konverter til markise",
  f_awning_auto:"Automatikk for denne markisen",
  f_awning_auto_hint:"Av betyr ingen skygge. Vind- og regnbeskyttelsen gjelder likevel.",
  f_area_shade:"Skyggeområde",
  f_area_shade_hint:"Dette området gir solhøyde, vindusretning, betingelser og holdetid. En markise følger ingen tidsplan.",
  f_pos_retracted:"Hvilestilling (inne)",
  f_pos_retracted_hint:"Hvor markisen kjører når skygge ikke trengs – som regel 0 %.",
  f_pos_extended:"Skygge (ute)",
  f_pos_extended_hint:"Hvor langt den kjører ut for å skygge. Motorer uten posisjonsmelding kjører bare helt inn eller helt ut.",
  f_track:"Kjør lenger ut når sola synker",
  f_track_hint:"Med høy sol holder det med lite utfall; når den synker krever samme flate mer. To støttepunkter med en rett linje mellom.",
  f_track_high_elev:"Sola står høyt ved",
  f_track_high_pos:"… kjør da ut til",
  f_track_low_elev:"Sola står lavt ved",
  f_track_low_pos:"… kjør da ut til",
  f_track_step:"Minste endring",
  f_track_step_hint:"Mindre endringer kjøres ikke – ellers går motoren noen prosent hvert minutt.",
  f_guard_intro:"Over terskelen betyr: kjør inn straks og ikke ut igjen. Uten sensor er det ingen beskyttelse; med en sensor som ikke melder noe, blir markisen inne.",
  f_guard_ignores_switches:"⚠️ Beskyttelsen gjelder også med hovedbryteren og automatikken slått av. Den kan bare slås av ved å fjerne sensoren.",
  f_guard_wind:"Vindsensor",
  f_guard_rain:"Regnsensor",
  f_guard_ice:"Temperatursensor (frost)",
  f_guard_inherits:"La stå tom: da gjelder sensoren fra innstillingene.",
  f_guard_on_above:"Kjør inn over",
  f_guard_off_below:"Frigi igjen under",
  f_guard_on_below:"Sperr under",
  f_guard_off_above:"Frigi igjen over",
  f_guard_hyst_hint:"De to verdiene er et innkoblingspunkt og et frigivelsespunkt bak, ikke et intervall. Uten avstand slår vernet hele tiden av og på ved terskelen.",
  f_guard_bin_hint:"«on» teller som fare – markisen kjører inn.",
  dash_all_title:"Alle områder",
  dash_sunrise:"Soloppgang",
  dash_sunset:"Solnedgang",
  dash_temp_max:"Høyeste i dag",
  dash_condition:"Vær i dag",
  dash_auto_all_on:"Automatikk alt på",
  dash_auto_all_off:"Automatikk alt av",
  dash_prot_all_on:"Solavskjerming alt på",
  dash_prot_all_off:"Solavskjerming alt av",
  f_my_position:"„My“-posisjon (knapp eller skript)",
  f_my_position_hint:"Bare for motorer uten posisjonsmelding. Somfy RTS og slektninger kjenner én innlært mellomstilling; uten den blir enhver mellomposisjon en endestopp.",
  f_my_position_pct:"Hvilken posisjon svarer „My“ til",
  f_my_position_pct_hint:"Avviker en kjøring høyst 15 %, trykkes denne knappen i stedet for at en posisjon sendes.",
  f_guard_states_hint:"De valgte tilstandene teller som fare – markisen kjører inn og blir inne.",
  f_vent_while_open:"Kjør til luftestillingen mens vinduet står åpent eller på gløtt",
  f_vent_while_open_hint:"Uten denne haken blir rullegardinen stående så lenge vinduet er åpent eller på gløtt. Med den kjører den til stillingen for «åpent» eller «på gløtt», så langt som utelåsingsvernet tillater; hele kjøringen forblir planlagt.",
  f_guard_lockout:"Sperretid etter siste overskridelse",
  f_guard_lockout_hint_wind:"Et vindkast er over på tjue sekunder, markisen skal likevel ikke ut igjen med en gang. Hver ny overskridelse starter tiden på nytt.",
  f_guard_lockout_hint_rain:"Etter siste dråpe er duken fortsatt våt. Denne tiden holder markisen inne til den får tørket. Hvert nytt regn starter den på nytt.",
  f_guard_lockout_hint_ice:"Frost kommer ikke i kast – terskelen alene holder som regel, derfor er standarden 0. Sett en tid bare hvis markisen skal vente etter tining.",
  f_shade_release_opens:"Åpne igjen når skjermingsdagen er over",
  f_shade_release_opens_hint:"Synker sola under det innstilte området, blir rullegardinet ellers stående i skjermingshøyde til kveldsplanen lukker det. I solmodus er det minutter, i lysstyrke- og tidsmodus kan det være timer. Avkrysset kjører det opp med én gang.",
  f_shade_only_when_open:"Skjerm bare det som allerede er åpent",
  f_shade_only_when_open_hint:"Å skjerme og å åpne er samme kjørekommando med et annet tall: et ennå lukket rullegardin blir derfor kjørt opp til skjermingshøyde. Avkrysset blir det nede til det har åpnet normalt.",
  f_sp_alt_title:"Andre skjermingsposisjon",
  f_sp_alt_hint:"Så lenge dette vilkåret gjelder, kjører rullegardiner med en andre skjermingsposisjon dit i stedet for til den vanlige. Tenkt for «dypere når det er varmt» – en bryter, en tidsplan eller en temperatur holder. Selve posisjonen står ved rullegardinen.",
  f_sp_alt_cond:"Betingelse (valgfri)",
  f_pos_sun_alt:"Angi en andre skjermingsposisjon",
  f_pos_sun_alt_hint:"Kjøres så lenge områdets vilkår «andre skjermingsposisjon» gjelder. Uten det vilkåret er den uten virkning.",
  f_pos_sun_alt_val:"Posisjon ved andre skjerming",
  f_pos_sun_entity:"Skjermingsposisjon fra en entitet (valgfri)",
  f_pos_sun_entity_hint:"Et tall fra 0 til 100 fra en hjelper eller en mal. Går foran begge faste posisjoner og virker med en gang, også mens det skjermes. En uleselig verdi, eller en utenfor 0–100, lar den innstilte posisjonen gjelde.",
  f_shading_enabled:"Deltar i skjermingen",
  f_shading_enabled_hint:"Fjerner du haken, tas bare denne rullegardinen ut av skjermingen – tidsplan, lufting og vinduskontakt går videre. Automatikkbryteren ved rullegardinen stopper derimot alt, også åpningen om morgenen.",
  sec_noup:"Hindre åpning",
  sec_noup_sub:"helg, ferie, fridager",
  f_noup_intro:"Gjelder bare den automatiske åpningen. Lukking og skjerming går videre – ellers ville huset stå åpent hele kvelden.",
  f_sun_by_elev:"Kjør etter solhøyde i stedet for forskyvning",f_sun_by_elev_hint:"Det kjøres når solen når innstilt høyde. 0° er omtrent soloppgang/-nedgang, -6° slutten på borgerlig skumring. Tidsgrenser og tilfeldig forskyvning gjelder fortsatt. Nås høyden aldri, brukes soloppgang/-nedgang med forskyvning.",f_sun_up_elev:"Opp ved solhøyde",f_sun_down_elev:"Ned ved solhøyde",f_no_up_catch_up:"Ta igjen en hindret åpning",f_no_up_catch_up_hint:"Har betingelsen hindret åpningen og den opphører mens det ennå er dag, åpnes det én gang. Etter omstart eller lagring tas ingenting igjen.",f_shade_needs_sensors:"Ingen solskjerming uten sensorverdi",f_shade_needs_sensors_hint:"Gir en betingelsessensor ingenting, starter ikke skjermingen. En pågående fortsetter. Uten hake ignoreres sensoren.",f_we_no_up:"Aldri åpne i helgen",
  f_we_no_up_hint:"Sove lenge i stedet for å stå opp senere. Er det satt en sensor for spesielle dager over, er det den som bestemmer – det dekker helligdager, skoleferier og skiftarbeid, og den som jobber lørdager kan gjøre lørdag til arbeidsdag.",
  f_no_up_cond:"Betingelse \\u201eikke åpne\\u201d",
  f_no_up_hint:"Så lenge den gjelder, blir rullegardinet nede om morgenen. Passer til en ferie- eller fridagshjelper (på/av), en tidsplanhjelper eller en valgliste. Ikke satt eller uleselig sensor betyr: kjør.",
  f_window_sensor_2:"Andre vinduskontakt (valgfri)",
  f_window_sensor_2_hint:"For tofløyede vinduer med én kontakt per fløy. Begge leses sammen: vinduet er åpent så snart en av dem melder det. De samme tilstandene som over gjelder.",
  sun_prot_switched_off:"Skjerming slått av",
  f_guard_grace:"Nådetid ved død sensor",
  f_guard_grace_hint:"Utkjøring er sperret fra første sekund. Først etter denne tiden kjøres en utkjørt markise også inn – en sensor som faller ut ved omstart skal ikke trekke inn hele huset.",
  f_awning_cond_hint:"Betingelser på markisen erstatter områdets – tomt betyr at områdets verdi gjelder.",
  btn_extend:"Kjør ut",
  btn_retract:"Kjør inn",
  btn_extend_barred:"Sperret – vind- eller regnbeskyttelse aktiv",
},
};

class ShutterPilotPanel extends PanelBase {
  static get properties(){return{hass:{type:Object,hasChanged:()=>true},narrow:{type:Boolean},panel:{type:Object},_tab:{attribute:false},_data:{attribute:false},_editArea:{attribute:false},_editShutter:{attribute:false},_isMobile:{attribute:false},_export:{attribute:false},_exportCopied:{attribute:false}};}
  static get styles(){return css`
    :host{display:block;padding:16px;font-family:var(--paper-font-body1_-_font-family,Roboto,sans-serif);--sp:var(--primary-color,#03a9f4);--card-bg:var(--card-background-color,#1c1c1c);--txt:var(--primary-text-color);--txt2:var(--secondary-text-color);--divider:var(--divider-color,#333);touch-action:pan-y}
    /* overflow-x:hidden macht den Host zum Scrollport (ein Wert ungleich
       visible setzt den anderen implizit auf auto). Er hat keine Hoehe, scrollt
       also nie – und ein sticky Element darin klebt an nichts. clip schneidet
       genauso ab, ohne Scrollport. Der Rueckfall oben bleibt fuer alles, was
       clip nicht kennt: dort scrollt die Tab-Leiste wie bisher mit. */
    /* Frueher stand hier zusaetzlich overflow-x:hidden als Rueckfall. Genau
       der macht den Host zum Scrollport, und ein sticky Element darin klebt
       an nichts – auf einer WebView ohne overflow:clip (aeltere Android-
       Tablets) blieben die Tabs deshalb nicht stehen, waehrend dasselbe Panel
       auf dem Telefon funktionierte. Breites steht in .table-wrap und
       scrollt dort selbst; ein bisschen seitliches Scrollen auf einer alten
       Engine ist der guenstigere Preis. */
    @supports (overflow:clip){:host{overflow-x:clip}}
    .topbar{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:12px}
    .title-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px;row-gap:4px;width:100%}
    .menu-btn{flex-shrink:0;margin-left:-8px;color:var(--txt);--mdc-icon-button-size:40px}
    .menu-fallback{flex-shrink:0;margin-left:-4px;display:inline-flex;align-items:center;justify-content:center;
      width:40px;height:40px;padding:0;border:none;border-radius:50%;background:transparent;color:var(--txt);cursor:pointer}
    .menu-fallback:hover{background:rgba(127,127,127,.15)}
    .master-row{display:flex;align-items:center;gap:8px;margin-left:auto;font-size:14px;color:var(--txt2)}
    .master-row ha-switch{--mdc-theme-secondary:var(--primary-color,#03a9f4)}
    .sun-protect-info{margin-top:8px;padding:10px 12px;border-radius:8px;background:rgba(255,152,0,.12);border:1px solid rgba(255,152,0,.35);font-size:13px}
    .sun-protect-info.active{border-color:rgba(76,175,80,.45);background:rgba(76,175,80,.12)}
    .sun-protect-info .sun-row{margin:4px 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .topbar h1{margin:0;font-size:24px;font-weight:500;color:var(--txt)}
    .topbar .sub{font-size:14px;color:var(--txt2)}
    .sp-ver-badge{font-size:13px;font-weight:600;color:#4caf50;flex-shrink:0;padding:3px 10px;border-radius:10px;border:2px solid #4caf50;background:rgba(76,175,80,.12);line-height:1.2}
    /* Ohne Konfigurationstabs bleibt nur eine Trennlinie über dem Dashboard. */
    .tabs-spacer{border-bottom:2px solid var(--divider);margin-bottom:20px}
    /* Feststehend beim Scrollen (Wolf): sonst muss man fuer jeden Wechsel
       erst wieder ganz nach oben. Das negative Margin holt den Streifen unter
       dem Host-Padding mit, sonst blitzt der Inhalt links und rechts daneben
       durch, waehrend er darunter wegscrollt. */
    .tabs{display:flex;gap:0;border-bottom:2px solid var(--divider);margin:0 -16px 20px;padding:0 16px;max-width:none;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory;
      position:sticky;top:0;z-index:6;background:var(--primary-background-color,var(--card-background-color,#1c1c1c))}
    .tabs::-webkit-scrollbar{height:6px}
    .tab{padding:10px 20px;cursor:pointer;font-size:14px;font-weight:500;color:var(--txt2);border-bottom:3px solid transparent;transition:all .2s;flex:0 0 auto;scroll-snap-align:start}
    .tab:hover{color:var(--txt)}
    .time-row{display:flex;align-items:center;gap:8px}
    .time-row select{flex:1 1 0;min-width:0}
    .time-sep{font-weight:600;color:var(--txt2)}
    .spin{display:flex;align-items:center;gap:4px;flex:1 1 0}
    .spin-btn{flex:0 0 auto;min-width:38px;height:38px;font-size:18px;line-height:1;
      cursor:pointer;border:none;border-radius:8px;background:var(--card2, rgba(127,127,127,.18));color:var(--txt)}
    .spin-btn:hover{background:var(--sp);color:#fff}
    .spin-val{flex:1 1 0;min-width:0;text-align:center}
    .picked{padding:10px;border-radius:8px;background:var(--card2, rgba(127,127,127,.12));
      display:flex;align-items:center;gap:8px;font-size:14px;color:var(--txt2)}
    .picked.trigger{cursor:pointer;border:1px solid var(--divider)}
    .picked.trigger:hover{border-color:var(--sp)}
    .picked.has{color:var(--txt);font-weight:500}
    .picked-val{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .chev{flex:0 0 auto;color:var(--txt2);font-size:12px}
    .search-row{display:flex;align-items:center;gap:6px}
    .search-row input{flex:1;min-width:0}
    .ent-list{max-height:190px;overflow-y:auto;border-radius:8px;
      border:1px solid var(--divider);margin-top:6px}
    /* Abschnitte im Formular sichtbar trennen: vorher lief alles als eine
       lange Feldliste durch und man sah nicht, wo ein neues Thema anfängt. */
    .sec{margin:22px 0 12px;padding-top:14px;border-top:2px solid var(--divider);
      display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none}
    .sec:first-of-type{margin-top:6px;padding-top:0;border-top:none}
    .sec.dim{opacity:.55}
    /* Experten-Abschnitt, der in der einfachen Ansicht steht, weil er benutzt ist. */
    .sec .sec-xp{font-size:10px;text-transform:uppercase;letter-spacing:.05em;padding:1px 6px;
      border-radius:8px;border:1px solid var(--sp);color:var(--sp)}
    .mode-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:12px;
      padding-top:10px;border-top:1px solid var(--divider)}
    .form>.mode-row{margin:0 0 14px;padding:0 0 12px;border-top:none;border-bottom:1px solid var(--divider)}
    .mode-row .lbl{font-size:13px;color:var(--txt2)}
    .mode-row .mode-sub{font-size:12px;color:var(--txt2);flex:1 1 220px}
    .mode-hint{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:18px 0 4px;padding:10px 12px;
      border-radius:8px;background:var(--card2, rgba(127,127,127,.10));font-size:13px;color:var(--txt2)}
    .mode-hint ha-icon{--mdc-icon-size:18px;color:var(--sp)}
    .mode-hint span{flex:1 1 200px}
    .wiz h4{margin:18px 0 6px;font-size:15px;font-weight:600;color:var(--txt)}
    .wiz .wiz-pick{margin:10px 0}
    .wiz-steps{display:flex;gap:8px;margin:12px 0 4px}
    .wiz-dot{width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;
      font-size:12px;border:1px solid var(--divider);color:var(--txt2)}
    .wiz-dot.on{background:var(--sp);border-color:var(--sp);color:#fff}
    .wiz-dot.done{border-color:var(--sp);color:var(--sp)}
    .wiz-list{max-height:320px;margin-bottom:10px}
    .wiz-cover{display:flex;align-items:center;gap:8px}
    .wiz-skip{margin-left:auto}
    .sec:hover h4{color:var(--sp)}
    .sec:focus-visible{outline:2px solid var(--sp);outline-offset:3px;border-radius:6px}
    .sec ha-icon{--mdc-icon-size:19px;color:var(--sp)}
    .sec h4{margin:0;font-size:14px;font-weight:600;letter-spacing:.02em;color:var(--txt)}
    .sec .sec-sub{font-size:12px;color:var(--txt2);font-weight:400}
    /* Pfeil ganz rechts, damit die Kopfzeile als aufklappbar zu lesen ist. */
    .sec .sec-chev{margin-left:auto;color:var(--txt2);transition:transform .15s ease}
    .sec.open .sec-chev{transform:rotate(180deg)}
    .sec-body{margin-bottom:4px}
    .room-temp{margin-top:8px;font-size:13px;color:var(--txt2)}
    /* Volle Breite ueber dem Raster, aber flach: die Bereichskarten sind das,
       weswegen jemand das Dashboard oeffnet. */
    .global-card{margin-bottom:16px;padding:16px 20px}
    .global-card .card-hdr{margin-bottom:12px}
    .global-info{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
      gap:2px 16px;margin-top:12px;padding-top:10px;border-top:1px solid var(--divider)}
    .room-temp b{color:var(--txt)}
    .field.open{background:var(--card2, rgba(127,127,127,.07));padding:10px;
      border-radius:8px;border:1px solid var(--sp)}
    .ent-group{padding:6px 10px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;
      color:var(--txt2);background:var(--card2, rgba(127,127,127,.10));position:sticky;top:0}
    .ent-row{padding:8px 10px;cursor:pointer;font-size:13px;border-bottom:1px solid var(--divider)}
    .ent-row:last-child{border-bottom:none}
    .ent-row:hover{background:var(--card2, rgba(127,127,127,.15))}
    .ent-row.sel{background:var(--sp);color:#fff}
    .ent-row.empty{cursor:default;color:var(--txt2)}
    .preset-row{display:flex;flex-wrap:wrap;gap:6px}
    .btn.preset{padding:6px 12px;font-size:13px;background:var(--card2, rgba(127,127,127,.12));color:var(--txt)}
    .btn.preset.active{background:var(--sp);color:#fff}
    .tab.active{color:var(--sp);border-bottom-color:var(--sp)}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:16px}
    .card{background:var(--card-bg);border-radius:12px;padding:20px;box-shadow:var(--ha-card-box-shadow,0 2px 6px rgba(0,0,0,.15));min-width:0}
    .card-hdr{display:flex;align-items:center;gap:12px;margin-bottom:16px}
    .card-hdr .ic{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--sp);color:#fff;--mdc-icon-size:22px}
    .card-hdr .info h2{margin:0;font-size:18px;font-weight:500;color:var(--txt)}
    .card-hdr .info span{font-size:13px;color:var(--txt2)}
    .auto-row{display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--divider)}
    .auto-row .lbl{font-size:14px;color:var(--txt)}
    .srow{display:flex;flex-wrap:wrap;row-gap:6px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--divider)}
    .srow.auto-off .nm{opacity:.55}
    .srow-right{display:flex;align-items:center;gap:10px;flex-shrink:0;margin-left:auto}
    .sh-auto{--mdc-theme-secondary:var(--primary-color,#03a9f4);transform:scale(.8);transform-origin:right center}
    .auto-off-ic{--mdc-icon-size:17px;margin-left:6px;color:var(--txt2);flex-shrink:0}
    .srow:last-child{border-bottom:none}
    .srow .nm-wrap{display:flex;align-items:center;min-width:130px;flex:1 1 130px;gap:0}
    .srow .role-icons{display:inline-flex;align-items:center;justify-content:center;margin-right:6px;flex-shrink:0}
    .srow .role-icons ha-icon{--mdc-icon-size:18px;color:var(--sp)}
    .srow .nm{font-size:14px;color:var(--txt);flex:1;min-width:0}
    .srow .pos{font-size:13px;color:var(--txt2);min-width:50px;text-align:right;white-space:nowrap}
    .srow-btns{display:inline-flex;gap:4px;flex-shrink:0}
    .copy-row{display:flex;gap:8px;align-items:center}
    .zero-rng{flex:1;display:flex;position:relative;min-width:0}
    .zero-rng input[type=range]{flex:1;min-width:0}
    .zero-rng::after{content:"";position:absolute;left:calc(8px + (100% - 16px) * var(--z));top:50%;
      width:2px;height:16px;margin:-8px 0 0 -1px;background:var(--txt2);opacity:.55;pointer-events:none}
    .cond-add{width:100%;margin-top:6px;padding:7px 9px;border:1px solid var(--divider);border-radius:8px;background:var(--card2,transparent);color:var(--txt);font-size:13px}
    .copy-row select{flex:1;min-width:0}
    .guard-slot{border:1px solid var(--divider);border-radius:10px;padding:10px 12px;margin:10px 0}
    .guard-slot-title{font-weight:600;font-size:14px;color:var(--txt);margin-bottom:6px}
    .rbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:1px solid var(--divider);border-radius:8px;background:var(--card2,transparent);color:var(--txt2);cursor:pointer}
    .rbtn ha-icon{--mdc-icon-size:17px}
    .rbtn:hover{background:var(--sp);border-color:var(--sp);color:#fff}
    .rbtn.tilt{width:auto;min-width:30px;padding:0 6px;gap:1px;font-size:14px;font-weight:600;line-height:1}
    .rbtn.tilt ha-icon{--mdc-icon-size:16px}
    .rbtn.up:hover{background:var(--ok,#2e7d32);border-color:var(--ok,#2e7d32)}
    .rbtn.down:hover{background:var(--err,#c62828);border-color:var(--err,#c62828)}
    .actions{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
    .btn{border:none;border-radius:8px;padding:8px 16px;font-size:13px;cursor:pointer;font-weight:500;transition:opacity .2s;display:inline-flex;align-items:center;gap:6px}
    .btn:hover{opacity:.85}
    .btn.open{background:#4caf50;color:#fff} .btn.stop{background:#757575;color:#fff}
    .btn.close{background:#f44336;color:#fff}
    .btn.sun{background:#ff9800;color:#fff} .btn.add{background:var(--sp);color:#fff}
    .btn.edit{background:#607d8b;color:#fff} .btn.del{background:#e53935;color:#fff}
    .btn.cancel{background:var(--divider);color:var(--txt)} .btn.save{background:#4caf50;color:#fff}
    .empty{text-align:center;padding:48px 16px;color:var(--txt2)}
    .table-wrap{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
    table{width:100%;border-collapse:collapse;font-size:14px}
    th{text-align:left;padding:10px 8px;color:var(--txt2);font-weight:500;border-bottom:2px solid var(--divider)}
    td{padding:10px 8px;border-bottom:1px solid var(--divider);color:var(--txt)}
    tr:hover td{background:rgba(255,255,255,.03)}
    .kv{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:6px 10px;font-size:13px;color:var(--txt)}
    .kv .k{color:var(--txt2)}
    .kv .v{min-width:0;word-break:break-word}
    .row-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px}
    .form{background:var(--card-bg);border-radius:12px;padding:24px;margin-bottom:20px;max-width:600px}
    .form h3{margin:0 0 16px;font-size:18px;color:var(--txt)}
    .field{margin-bottom:14px}
    .field label{display:block;font-size:13px;color:var(--txt2);margin-bottom:4px}
    /* :not([type=checkbox]) ist hier kein Feinschliff, sondern die Ursache
       eines gemeldeten Fehlers (2.18.0): mit width:100% samt Rahmen und
       Polsterung wurde aus dem Haken ein formularbreiter Kasten, das Glyph
       stand mittig darin und die Beschriftung rutschte in die Zeile
       darunter. Welcher Text zu welchem Haken gehoerte, war damit nicht mehr
       zu sehen. :not([type=range]) ist dieselbe Klasse Fehler an einer
       zweiten Stelle: dieselbe Polsterung und der dunkle Hintergrund quetschten
       die native Schieberegler-Spur auf einen winzigen Streifen zusammen,
       waehrend .slider-num daneben durch width:100% (hoehere Spezifitaet als
       .slider-row .slider-num) auf volle Breite aufblies (bjoerg, Lux-Feld).
       Eine Sammelregel auf input trifft immer auch jeden Eingabetyp mit
       eigener nativer Darstellung – nicht nur die Checkbox. */
    .field input:not([type=checkbox]):not([type=range]),.field select{width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--divider);background:var(--primary-background-color,#111);color:var(--txt);font-size:14px;box-sizing:border-box}
    /* Haken und Text in einer Zeile, der Text linksbuendig unter dem Haken
       umbrechend – nicht darunter beginnend. */
    .field label:has(input[type=checkbox]){display:flex;align-items:flex-start;gap:10px;
      cursor:pointer;color:var(--txt);font-size:14px;line-height:1.35}
    .field input[type=checkbox]{width:18px;height:18px;flex:0 0 auto;margin:1px 0 0;
      accent-color:var(--sp);cursor:pointer}
    /* Jede Einstellung als eigener Block: bei einer langen Reihe von Haken war
       nicht zu erkennen, wo eine Einstellung aufhoert und die naechste anfaengt. */
    .field:has(input[type=checkbox]){border-top:1px dashed var(--divider);padding-top:12px}
    .field:has(input[type=checkbox])+.field:has(input[type=checkbox]){margin-top:-2px}
    .field:has(input[type=checkbox]) .hint{margin-left:28px}
    .field input[type=time]{cursor:pointer}
    .field select{appearance:auto}
    .field input:focus,.field select:focus{outline:none;border-color:var(--sp)}
    .field .hint{font-size:11px;color:var(--txt2);margin-top:2px}
    .hint.warn{color:var(--err,#c62828);font-weight:600}
    .export-box{width:100%;min-height:220px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
      font-size:11px;line-height:1.45;margin-top:10px;padding:8px;box-sizing:border-box;
      border:1px solid var(--bd,#3336);border-radius:8px;background:var(--card,#0000000d);
      color:var(--txt,inherit);resize:vertical;white-space:pre}
    .slider-row{display:flex;align-items:center;gap:12px}
    .slider-row input[type=range]{flex:1;accent-color:var(--sp);height:6px;cursor:pointer}
    .slider-row .slider-val{min-width:44px;text-align:center;font-size:14px;font-weight:500;color:var(--sp)}
    /* Die Spezifitaet hier ist der zweite Anlauf, und diesmal nachgemessen:
       ":not([type=…])" zaehlt wie sein Argument, also wie eine Klasse - die
       Sammelregel oben kommt damit auf (0,3,1), und ".field .slider-row
       .slider-num" mit (0,3,0) verlor weiterhin gegen deren width:100%. Die
       feste Breite stand seit 2.18.0 im CSS und wirkte nie: das Zahlenfeld
       nahm die ganze Zeile ein und schob die Einheit aus dem Rahmen, auf dem
       Telefon und dem Tablet hochkant unlesbar (Wolf, Lux-Schwellen). Mit
       Element und Attribut dazu steht die Regel bei (0,4,2) - eindeutig
       ueber der Sammelregel, ohne !important. */
    .field .slider-row input[type=number].slider-num{width:88px;flex:0 0 auto;padding:6px 8px;font-size:14px;text-align:right;
      border:1px solid var(--divider);border-radius:6px;background:var(--card-bg);color:var(--txt)}
    /* Ein Schieber hat eine native Mindestbreite (~130 px). Ohne min-width:0
       darf er als Flex-Kind nicht darunter schrumpfen, und auf einem schmalen
       Telefon neben Feld und Einheit reicht die Zeile dann knapp nicht. */
    .slider-row input[type=range]{min-width:0}
    .slider-row .slider-unit{font-size:13px;color:var(--txt2);min-width:22px}
    .form-actions{display:flex;gap:8px;margin-top:16px}
    .chip{display:inline-block;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:500}
    .chip.time{background:#1565c0;color:#fff} .chip.brightness{background:#f57f17;color:#fff} .chip.sun{background:#e65100;color:#fff}
    label.radio{display:block;font-weight:normal;margin:2px 0}
    .chip.none{background:var(--card2, rgba(127,127,127,.35));color:var(--txt)}
    .sun-info{margin:12px 0 4px;padding:10px 12px;background:rgba(255,152,0,.08);border-radius:8px;border-left:3px solid #ff9800}
    .time-info{margin:12px 0 4px;padding:10px 12px;background:rgba(33,150,243,.08);border-radius:8px;border-left:3px solid #2196f3}
    .time-info.weekend{border-left-color:#8bc34a;background:rgba(139,195,74,.08)}
    .brightness-info{margin:12px 0 4px;padding:10px 12px;background:rgba(255,193,7,.08);border-radius:8px;border-left:3px solid #ffc107}
    .sun-row{display:flex;align-items:center;gap:8px;padding:3px 0;font-size:13px;color:var(--txt);flex-wrap:wrap}
    .sun-row ha-icon{--mdc-icon-size:18px;color:#ff9800;flex-shrink:0}
    .sun-off{font-size:12px;color:var(--txt2)}
    /* Nach rechts geschoben, damit er nicht wie ein Teil des Statustexts
       aussieht – dieselbe Kante wie der Automatik-Schalter darueber. */
    .sun-prot-sw{margin-left:auto;--mdc-theme-secondary:#ff9800}

    @media (max-width:420px){
      :host{padding:12px}
      .grid{grid-template-columns:1fr}
      .card{padding:16px}
      .tab{padding:10px 14px}
    }
  `;}

  constructor(){
    super();
    this._tab="dashboard";
    this._data=null;
    this._editArea=null;
    this._editShutter=null;
    this._isMobile=false;
    this._mql=null;
    this._mqlHandler=null;
    this._refreshTimer=null;
  }
  connectedCallback(){
    super.connectedCallback?.();
    // Ohne Lit zeigt die Notfall-Basisklasse nur ihre Meldung. Alles Weitere
    // würde hier ins Leere laufen.
    if(LIT_MISSING)return;
    this._load();
    // Sonnenstand, Sonnenschutz-Status und die berechneten Fahrzeiten ändern
    // sich laufend. Ohne diesen Timer bliebe das Panel auf dem Stand vom
    // Öffnen stehen. Nicht neu laden, während ein Formular offen ist.
    this._refreshTimer=window.setInterval(()=>{
      if(!this._editArea&&!this._editShutter)this._load();
    },REFRESH_MS);
    try{
      this._mql=window.matchMedia("(max-width: 600px)");
      this._mqlHandler=()=>this._syncMobile();
      if(this._mql?.addEventListener)this._mql.addEventListener("change",this._mqlHandler);
      else if(this._mql?.addListener)this._mql.addListener(this._mqlHandler);
    }catch(_){/* ignore */}
    this._syncMobile();
  }
  disconnectedCallback(){
    if(this._refreshTimer){window.clearInterval(this._refreshTimer);this._refreshTimer=null;}
    try{
      if(this._mql&&this._mqlHandler){
        if(this._mql.removeEventListener)this._mql.removeEventListener("change",this._mqlHandler);
        else if(this._mql.removeListener)this._mql.removeListener(this._mqlHandler);
      }
    }catch(_){/* ignore */}
    this._mql=null;
    this._mqlHandler=null;
    super.disconnectedCallback?.();
  }
  shouldUpdate(changed){
    // hass wird bei JEDER Zustandsänderung in Home Assistant neu gesetzt
    // (hasChanged:()=>true), also viele Male pro Sekunde. Ein Re-Render setzt
    // dabei .value auf allen Eingabefeldern neu. Steht der Cursor gerade in
    // einem Feld – etwa im nativen Zeit-Dialog des Browsers – wird dieser
    // dadurch geschlossen. Solange ein Formular offen ist, ignorieren wir
    // deshalb reine hass-Updates; die Formulare brauchen hass nur für die
    // Entitätslisten, und die ändern sich währenddessen praktisch nie.
    if((this._editArea||this._editShutter)&&changed.size===1&&changed.has("hass"))return false;
    return true;
  }
  updated(c){
    if(c.has("hass")&&this.hass&&!this._data)this._load();
    if(c.has("narrow"))this._syncMobile();
  }

  _syncMobile(){
    const byNarrow=!!this.narrow;
    const byWidth=!!(this._mql&&this._mql.matches);
    const next=byNarrow||byWidth;
    if(next!==this._isMobile){this._isMobile=next;this.requestUpdate();}
  }

  get _lang(){const l=(this.hass?.language||"en").substring(0,2);return I18N[l]?l:"en";}
  // Fällt auf Englisch zurück, damit neue Schlüssel in noch nicht
  // übersetzten Sprachen lesbar bleiben statt als Rohschlüssel zu erscheinen.
  t(k){return (I18N[this._lang]||{})[k]||I18N.en[k]||k;}
  /* Konfigurieren darf nur, wer in Home Assistant Administrator ist – die
     schreibenden WebSocket-Befehle weisen alle anderen ohnehin ab. Das Panel
     blendet deshalb aus, was für sie nicht bedienbar wäre; die Rollladen-
     Bedienung bleibt für alle da, die läuft über die cover-Dienste. Fehlt
     hass.user (kurz nach dem Laden), gilt Administrator: Verstecken wäre für
     den Admin nur störend, und geschützt wird ohnehin auf der Serverseite. */
  _isAdmin(){return this.hass?.user?.is_admin!==false;}
  _modeName(m){return this.t("mode_"+m)||m;}

  /** Versionsnummer aus ?v= der geladenen Panel-URL (funktioniert auch wenn get_status noch keine version liefert). */
  _panelAssetVersionFromScript(){
    try{
      for(const s of document.querySelectorAll("script[src]")){
        const src=s.getAttribute("src")||"";
        if(!src.includes("shutter_pilot"))continue;
        const u=new URL(src,window.location.href);
        const v=u.searchParams.get("v");
        if(v)return String(v).trim();
      }
    }catch(e){/* ignore */}
    return "";
  }

  _integrationVersion(){
    const d=this._data;
    if(d?.version!=null&&String(d.version).trim()!=="")return String(d.version).trim();
    const pc=this.panel?.config?.shutter_pilot_version;
    if(pc!=null&&String(pc).trim()!=="")return String(pc).trim();
    return this._panelAssetVersionFromScript();
  }

  /** Sensorentität: zuerst entity_id, sonst Suche nach friendly_name (z. B. „Lichtstärke Garten“). */
  _resolveBrightnessSensorEntity(hass,ref){
    const r=String(ref||"").trim();
    if(!r||!hass?.states)return"";
    if(hass.states[r])return r;
    const norm=(s)=>{try{return String(s).toLowerCase().normalize("NFKC");}catch(_){return String(s).toLowerCase();}};
    const lower=norm(r);
    for(const eid of Object.keys(hass.states)){
      if(!eid.startsWith("sensor.")&&!eid.startsWith("number."))continue;
      const fn=norm(hass.states[eid].attributes?.friendly_name||"");
      if(fn&&fn===lower)return eid;
    }
    return r;
  }

  _numFromLuxString(s){
    const m=String(s).replace(",",".").trim().match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/i);
    if(!m)return NaN;
    return parseFloat(m[0]);
  }

  /** Lux aus State (inkl. Einheiten im String) oder typischen Attributen. */
  _readLux(hass,entityId){
    if(!entityId||!hass?.states?.[entityId])return null;
    const st=hass.states[entityId];
    const raw=String(st.state??"").trim();
    const stateUnset=raw==="unavailable"||raw==="unknown"||raw==="none";
    if(!stateUnset){
      const n=this._numFromLuxString(raw);
      if(Number.isFinite(n))return n;
    }
    const a=st.attributes||{};
    const direct=[a.illuminance,a.light_level,a.lux,a.brightness,a.value,a.current];
    for(const c of direct){
      if(c!=null&&Number.isFinite(Number(c)))return Number(c);
      if(c!=null){const x=this._numFromLuxString(String(c));if(Number.isFinite(x))return x;}
    }
    for(const k of Object.keys(a)){
      if(!/illumin|lux|light|helligkeit|brightness|lx\b/i.test(k))continue;
      if(k==="unit_of_measurement"||k==="friendly_name"||k==="device_class")continue;
      const v=a[k];
      if(v!=null&&Number.isFinite(Number(v)))return Number(v);
      if(v!=null){const x=this._numFromLuxString(String(v));if(Number.isFinite(x))return x;}
    }
    return null;
  }

  /** Pfeil(e) je nach Zuordnung Hoch/Runter für diesen Bereich. */
  /* Automatik am einzelnen Rollladen: Der Schalter ist die lebende Wahrheit,
     der gespeicherte Wert gilt, solange es ihn noch nicht gibt. Sonst sucht
     man im Dashboard vergeblich, warum ein Rollladen stehen bleibt. */
  _shutterAutoOff(s){
    const eid=(s.shutter_auto_entity_id||"").trim();
    const st=eid?this.hass?.states?.[eid]:null;
    if(st&&(st.state==="on"||st.state==="off"))return st.state==="off";
    return s.automation_enabled===false;
  }
  /* Bearbeiten startet mit dem Stand des Schalters. Dashboard und Schalter
     ändern nur den Laufzeitwert, der gespeicherte Haken bleibt alt – ohne
     diesen Abgleich zeigt das Formular „aus“, und Speichern schaltet die
     Automatik ab (eurofinder, simon42 #286). */
  _shutterForEdit(s,i){
    return {...s,automation_enabled:!this._shutterAutoOff(s),_isNew:false,_index:i};
  }
  /* Schalter für die Automatik eines einzelnen Rollladens – dasselbe Muster
     wie der Automatik-Schalter am Bereich. Ohne Administratorrechte nur
     Anzeige; der Server weist die Änderung ohnehin ab. */
  _shutterAutoSwitch(s){
    const cover=(s.cover_entity_id||"").trim();
    if(!cover)return "";
    const on=!this._shutterAutoOff(s);
    return html`<ha-switch class="sh-auto" .checked=${on} ?disabled=${!this._isAdmin()}
      title="${this.t("auto")}"
      @change=${e=>this._toggleShutterAuto(cover,e.target.checked)}></ha-switch>`;
  }
  async _toggleShutterAuto(cover,on){
    try{
      await this.hass.callWS({type:"shutter_pilot/set_shutter_automation",cover_entity_id:cover,enabled:on});
      await this._load();
    }catch(e){console.warn(e);}
  }
  _dashShutterRole(s,areaId){
    const up=(s.area_up_id||"")===areaId;
    const down=(s.area_down_id||"")===areaId;
    if(up&&down)return html`<span class="role-icons" title="${this.t("dash_shutter_role_both")}"><ha-icon icon="mdi:arrow-up-down-bold"></ha-icon></span>`;
    if(up)return html`<span class="role-icons" title="${this.t("dash_shutter_role_up")}"><ha-icon icon="mdi:arrow-up-bold"></ha-icon></span>`;
    if(down)return html`<span class="role-icons" title="${this.t("dash_shutter_role_down")}"><ha-icon icon="mdi:arrow-down-bold"></ha-icon></span>`;
    return html``;
  }

  async _load(){
    if(!this.hass)return;
    try{
      this._data=await this.hass.callWS({type:"shutter_pilot/get_status"});
      /* Eine noch nicht gespeicherte Reihenfolge darf ein Nachladen (etwa nach
         einem Schalter) nicht zurueckdrehen. */
      if(this._pendingOrder&&Array.isArray(this._data?.shutters))
        this._data.shutters=this._applyOrder(this._data.shutters,this._pendingOrder);
    }catch(e){console.warn("SP load",e);}
  }
  /* Dieselbe Regel wie im Backend (_reordered_shutters): genannte zuerst in
     dieser Reihenfolge, der Rest behaelt seinen Platz dahinter. */
  _applyOrder(list,order){
    const rest=[...list.keys()];const picked=[];
    for(const cover of order){
      const k=rest.find(i=>(list[i]?.cover_entity_id||"").trim()===String(cover||"").trim());
      if(k===undefined)continue;
      picked.push(k);rest.splice(rest.indexOf(k),1);
    }
    return [...picked,...rest].map(i=>list[i]);
  }
  /* Die Pfeile am Rollladen im Dashboard. Gespeichert wird die Reihenfolge der
     ganzen Liste, nicht die des Bereichs: ein Rollladen kann in zwei Bereichen
     stehen, und die Fahrten laufen in der Listenreihenfolge. */
  _orderButtons(areaId,s,sh){
    const pos=sh.indexOf(s);const T=k=>this.t(k);
    return html`<span class="srow-btns">
      <button class="rbtn" ?disabled=${pos<=0} title="${T("btn_move_up")}"
        @click=${()=>this._moveShutter(areaId,s.cover_entity_id,-1)}><ha-icon icon="mdi:chevron-up"></ha-icon></button>
      <button class="rbtn" ?disabled=${pos<0||pos>=sh.length-1} title="${T("btn_move_down")}"
        @click=${()=>this._moveShutter(areaId,s.cover_entity_id,1)}><ha-icon icon="mdi:chevron-down"></ha-icon></button></span>`;
  }
  _moveShutter(areaId,cover,dir){
    const list=this._data?.shutters;if(!Array.isArray(list))return;
    const view=list.map((s,i)=>[s,i]).filter(([s])=>s.area_up_id===areaId||s.area_down_id===areaId);
    const pos=view.findIndex(([s])=>s.cover_entity_id===cover);
    const to=pos+dir;
    if(pos<0||to<0||to>=view.length)return;
    const i=view[pos][1],j=view[to][1];
    [list[i],list[j]]=[list[j],list[i]];
    this._pendingOrder=list.map(s=>s.cover_entity_id);
    this.requestUpdate();
    /* Ein Speichern laedt die Integration neu - bei jedem Klick waere das ein
       Neuladen je Pfeil. Also erst, wenn eine Weile nichts mehr geschoben wird. */
    clearTimeout(this._orderTimer);
    this._orderTimer=setTimeout(()=>this._saveOrder(),2500);
  }
  async _saveOrder(){
    const order=this._pendingOrder;this._orderTimer=null;
    if(!order)return;
    try{await this.hass.callWS({type:"shutter_pilot/reorder_shutters",order});}
    catch(e){console.warn(e);}
    this._pendingOrder=null;
    await this._load();
  }
  /* Nach Anzeigename sortiert, nicht nach Entity-ID. Nutzer suchen nach
     "Küche", nicht nach "sensor.0x00158d000...". */
  _entities(domains){
    if(!this.hass?.states)return[];
    return Object.keys(this.hass.states)
      .filter(e=>domains.some(d=>e.startsWith(d+".")))
      .sort((a,b)=>this._entityLabel(a).localeCompare(this._entityLabel(b),undefined,{sensitivity:"base",numeric:true}));
  }
  /* Seit HA 2026.11 traegt der Anzeigename den Raum nicht mehr mit – aus
     "Buero Rollladen" wird "Rollladen", und zehn davon sind in der Liste nicht
     zu unterscheiden (Tristan). Der Bereich kommt aus der Entitaet, sonst aus
     ihrem Geraet; steht er schon im Namen, nicht doppelt. */
  _entityArea(eid){
    const ent=this.hass?.entities?.[eid];
    if(!ent)return "";
    const aid=ent.area_id||this.hass?.devices?.[ent.device_id]?.area_id;
    return String((aid&&this.hass?.areas?.[aid]?.name)||"");
  }
  _entityName(eid){
    const n=this.hass?.states?.[eid]?.attributes?.friendly_name;
    if(!n)return "";
    const area=this._entityArea(eid);
    return area&&!String(n).toLowerCase().includes(area.toLowerCase())?`${area} · ${n}`:String(n);
  }
  _entityLabel(eid){const n=this._entityName(eid);return n?`${n} (${eid})`:eid;}
  _deviceClass(eid){return String(this.hass?.states?.[eid]?.attributes?.device_class||"").toLowerCase();}
  /* Weiche Vorfilterung: passende Entitäten nach oben, der Rest bleibt
     erreichbar. Hart filtern wäre riskant – längst nicht jeder setzt bei
     seinen Sensoren eine device_class, und dann fände man seinen Sensor
     überhaupt nicht mehr. */
  _matchesHint(eid,hint){
    if(!hint)return false;
    const dc=this._deviceClass(eid);
    const label=this._entityLabel(eid).toLowerCase();
    if(hint.classes?.includes(dc))return true;
    if(hint.pattern&&hint.pattern.test(label))return true;
    return false;
  }
  /* Shutter Pilot legt selbst Entitäten an – Vorhersage, Schalter. Genau die
     gehören in die Bedingungsfelder, und genau die fand niemand: sie standen
     irgendwo zwischen tausend fremden. Sie kommen jetzt zuoberst, noch vor
     den Treffern des Domänen-Hinweises. */
  _isOwnEntity(id){
    if(this.hass?.entities?.[id]?.platform==="shutter_pilot")return true;
    return /^[a-z_]+\.shutter_pilot_/.test(id);
  }
  /* Die Hälfte davon ist aber das Ergebnis einer Fahrentscheidung: die
     Auto-Schalter, der Sonnenschutz-Schalter, „Sonnenschutz aktiv", die
     Markisensperre. Wer so etwas als *Messwert* einträgt, baut eine
     Rückkopplung – bjoerg hatte switch.shutter_pilot_auto_balkon als
     Windsensor (meldet dauerhaft „on", also dauerhaft Sturm, also fährt die
     Markise nie wieder aus), Wolf den eigenen Sonnenschutz-Sensor als
     Sondertage-Sensor. Beide Male stand die eigene Entität ganz oben in der
     Liste, weil das Vorziehen für *alle* Felder galt statt nur für die
     Bedingungen, für die es gebaut wurde. Die Vorhersage-Sensoren sind nicht
     gemeint: die kommen von der Wetter-Entität, nicht aus einer Entscheidung
     dieser Integration. */
  _isOwnFeedbackEntity(id){
    return this._isOwnEntity(id)&&/^(switch|binary_sensor)\./.test(id);
  }
  /* Bedingungs-Slots heissen alle sun_cond_<slot>_entity. Wind, Regen und
     Frost tragen denselben Namen, sind aber Messfelder – dort war bjoergs
     Fehler. */
  _ownFirstAllowed(key){
    if(!/^sun_cond_.+_entity$/.test(String(key||"")))return false;
    return !["sun_cond_wind_entity","sun_cond_rain_entity","sun_cond_ice_entity"].includes(key);
  }
  _rankEntities(ids,hint,ownFirst=true){
    const own=[],rest=[];
    for(const e of ids)(this._isOwnEntity(e)&&(ownFirst||!this._isOwnFeedbackEntity(e))?own:rest).push(e);
    if(!hint)return{matching:own,others:rest};
    const matching=[...own],others=[];
    for(const e of rest)(this._matchesHint(e,hint)?matching:others).push(e);
    return{matching,others};
  }
  /* Zeiteingabe bewusst als Textfeld, nicht als <input type="time">.
     Die Home-Assistant-App für macOS ist eine Mac-Catalyst-App. Dort öffnet
     WebKit für type="time" einen UIDatePicker mit UIPickerView – und
     UIPickerView ist im Mac-Idiom nicht unterstützt. UIKit wirft dann eine
     ungefangene Exception und die gesamte App stürzt ab, nicht nur das Panel.
     Ein Textfeld löst keinen nativen Picker aus und funktioniert überall
     gleich. Akzeptiert 7:00, 0700, 07.00 und 07:00. */
  _normalizeTime(raw){
    const m=String(raw??"").trim().match(/^(\d{1,2})[:.\s]?(\d{2})$/);
    if(!m)return null;
    const h=Number(m[1]),mi=Number(m[2]);
    if(!Number.isFinite(h)||!Number.isFinite(mi)||h>23||mi>59)return null;
    return String(h).padStart(2,"0")+":"+String(mi).padStart(2,"0");
  }
  _timeField(obj,key,label,fallback="07:00",allowEmpty=false){
    // Zeitklammern dürfen leer bleiben – leer heisst "keine Grenze".
    if(allowEmpty&&!this._normalizeTime(obj[key])){
      return html`<div class="field"><label>${label}</label>
        <div class="picked trigger" @click=${()=>{obj[key]=fallback;this.requestUpdate();}}>
          <span class="picked-val">${this.t("f_bound_none")}</span>
          <span class="chev">+</span></div></div>`;
    }
    const cur=this._normalizeTime(obj[key])||fallback;
    const clear=allowEmpty?html`<button class="spin-btn" title="${this.t("clear")}"
      @click=${()=>{obj[key]="";this.requestUpdate();}}>×</button>`:"";
    // Überall ausser in der macOS-App: nativer Zeit-Picker, auf dem Handy
    // also weiterhin das gewohnte Scrollrad.
    if(!NATIVE_PICKERS_BROKEN){
      return html`<div class="field"><label>${label}</label>
        <div class="time-row">
          <input type="time" .value=${cur}
            @change=${e=>{const v=this._normalizeTime(e.target.value);if(v)obj[key]=v;}}>
          ${clear}</div></div>`;
    }
    // macOS-App: eigenes Steuerelement. Nur <button> und <input type="text">,
    // beides funktioniert dort zuverlässig. Tippen bleibt möglich, ist aber
    // nicht nötig – die Werte lassen sich komplett per Klick einstellen.
    const [h,mi]=cur.split(":").map(Number);
    const two=n=>String(n).padStart(2,"0");
    const set=(hh,mm)=>{
      const H=((hh%24)+24)%24, M=((mm%60)+60)%60;
      obj[key]=`${two(H)}:${two(M)}`;
      this.requestUpdate();
    };
    const spin=(val,onMinus,onPlus,onType,max)=>html`
      <div class="spin">
        <button class="spin-btn" @click=${onMinus}>−</button>
        <input class="spin-val" type="text" inputmode="numeric" maxlength="2" .value=${two(val)}
          @change=${e=>{const n=parseInt(e.target.value,10);
            if(Number.isFinite(n)&&n>=0&&n<=max)onType(n);else this.requestUpdate();}}>
        <button class="spin-btn" @click=${onPlus}>+</button>
      </div>`;
    return html`<div class="field"><label>${label}</label>
      <div class="time-row">
        ${spin(h,()=>set(h-1,mi),()=>set(h+1,mi),n=>set(n,mi),23)}
        <span class="time-sep">:</span>
        ${spin(mi,()=>set(h,mi-1),()=>set(h,mi+1),n=>set(h,n),59)}
        ${clear}
      </div></div>`;
  }
  /* Entitätsauswahl: Suchfeld mit Trefferliste, auf allen Plattformen gleich.
     Vorher ein natives <select> mit sämtlichen Entitäten der Domain – beim
     Helligkeitssensor also die komplette sensor.-Domain, in einer normalen
     Installation mehrere hundert Einträge, sortiert nach Entity-ID und ohne
     Suche. Genau daran sind Nutzer im Forum gescheitert. Ausserdem öffnete
     sich <select> in der macOS-App gar nicht.
     Der gespeicherte Wert wird immer angeboten, auch wenn die Entität gerade
     fehlt – sonst ginge sie beim Speichern unbemerkt verloren. */
  _openEntityPicker(key){
    this._openPicker=key;
    this[`_flt_${key}`]="";
    this.requestUpdate();
    // Direkt ins Suchfeld springen, damit man nach dem Aufklappen sofort
    // lostippen kann und nicht noch einmal klicken muss.
    this.updateComplete?.then(()=>{
      const el=this.renderRoot?.querySelector(`#sp_search_${key}`);
      if(el)el.focus();
    });
  }
  _closeEntityPicker(){this._openPicker=null;this.requestUpdate();}
  /* Zustandsvergleich statt Zahlenvergleich: Wetter-Entitäten und
     Scrape-Sensoren melden Text wie "sunny". Vorbelegt wird anhand des
     aktuellen Zustands, damit man es meist gar nicht anfassen muss. */
  _isStateEntity(eid){
    if(!eid)return false;
    if(eid.startsWith("weather."))return true;
    const st=this.hass?.states?.[eid];
    if(!st)return false;
    return Number.isNaN(Number(st.state));
  }
  _condStates(obj,key){
    const raw=obj[key];
    if(Array.isArray(raw))return raw;
    if(typeof raw==="string"&&raw.trim())return raw.split(",").map(x=>x.trim());
    return [];
  }
  _renderConditionSlots(a,ep){
    const T=k=>this.t(k);
    const out=[];
    for(let i=0;i<COND_SLOTS.length;i++){
      const slot=COND_SLOTS[i];
      const ek=`sun_cond_${slot}_entity`;
      const eid=a[ek]||"";
      // Nächsten Slot erst zeigen, wenn der vorherige gefüllt ist – sonst
      // stehen vier leere Auswahlfelder im Formular herum.
      if(i>0&&!a[`sun_cond_${COND_SLOTS[i-1]}_entity`]&&!eid)break;
      out.push(html`
        ${ep(ek,T("f_sun_cond_n").replace("{n}",i+1),COND_DOMAINS,HINTS.condition)}
        ${eid?this._renderCondDetail(a,slot,eid):""}`);
      if(!eid)break;
    }
    return out;
  }
  /* Ausserhalb des Sonnenschutzes heisst "Beschatten ab" schlicht falsch –
     dieselben Felder tragen die Bedingung fuer Schliessen, Frost und Lueften.
     Nur die Beschriftung dreht sich, die Schluessel bleiben dieselben. */
  static get SUN_SLOTS(){return ["a","b","c","d"];}
  _condLabels(slot,inverted){
    const shading=this.constructor.SUN_SLOTS.includes(slot);
    if(inverted)return{on:"f_sun_cond_on_below",off:"f_sun_cond_off_above",hint:"f_sun_cond_num_inv_hint"};
    return shading
      ? {on:"f_sun_cond_on", off:"f_sun_cond_off", hint:"f_sun_cond_num_hint"}
      : {on:"f_cond_on",     off:"f_cond_off",     hint:"f_cond_num_hint"};
  }
  /* Spiegelt sun_condition_invert_key()/_slot_reading() in helpers.py: der
     Vorgabewert (Frost/Eis, nur im Zahlenzweig) gilt nur, solange niemand
     selbst etwas eingetragen hat - danach entscheidet immer der gespeicherte
     Wert. numericDefault ist false fuer den Booleschen Zweig, dort gibt es
     keinen Default-Dreh (das eigene "an" des Sensors ist schon die Zusage). */
  _condInvertKey(slot){return `sun_cond_${slot}_invert`;}
  _condInverted(obj,slot,numericDefault){
    if(numericDefault&&FORCED_BELOW_SLOTS.includes(slot))return true;
    const v=obj[this._condInvertKey(slot)];
    if(v!==undefined&&v!==null)return !!v;
    return numericDefault&&INVERTED_BY_DEFAULT_SLOTS.includes(slot);
  }
  /* Ohne diese Checkbox war die Invertierung ein Schluessel, den nichts im
     Formular je schrieb oder las (nur der pro Aufrufstelle hart verdrahtete
     Wert `true`/`undefined` fuer Frost zaehlte) - gespeichert waere er also
     wirkungslos gewesen, derselbe Vertrag wie ueberall sonst in dieser
     Datei. Ein Sensor, dessen "aus" hier eigentlich Regen oder Kaelte
     bedeutet, hatte davor keinen Weg, das zu sagen. */
  _renderInvertCheckbox(obj,slot,numericDefault){
    const T=k=>this.t(k);
    const key=this._condInvertKey(slot);
    const checked=this._condInverted(obj,slot,numericDefault);
    return html`<div class="field"><label><input type="checkbox" .checked=${checked}
      @change=${e=>{obj[key]=e.target.checked;this.requestUpdate();}}> ${T("f_cond_invert_label")}</label>
      <div class="hint">${T("f_cond_invert_hint")}</div></div>`;
  }
  /* Zahl, die auch leer bleiben darf. Der allgemeine Feld-Helfer der drei
     Formulare macht `Number("")` – und das ist 0, nicht "leer". Bei einer
     Schwelle ist der Unterschied das ganze Verhalten: "Aufheben unter" leer
     heisst laut Hinweis "gleicher Wert wie Beschatten ab", 0 dagegen heisst
     an einem Lux- oder Windsensor "nie wieder aufheben". Genau der Fall aus
     2.7.0, dort schon einmal fuer die Sonnengrenzen geloest – nur greifen die
     Bedingungsfelder weiterhin auf den allgemeinen Helfer zu.
     Neu gezeichnet wird erst beim Verlassen des Feldes: `requestUpdate()` im
     `@input` laesst Lit mitten im Tippen `.value` neu schreiben, und auf
     Android-WebViews springt dabei der Cursor (2.18.0, Lux-Feld). */
  _numOpt(obj,k,lbl){
    return html`<div class="field"><label>${lbl}</label>
      <input type="number" inputmode="numeric" .value=${obj[k]??""}
        @input=${e=>{const v=e.target.value.trim();obj[k]=v===""?"":Number(v);}}
        @change=${()=>this.requestUpdate()}></div>`;
  }
  _renderCondDetail(a,slot,eid){
    const T=k=>this.t(k);
    /* Reihenfolge wie in _condition_slot_met(): eine eingetragene Zustands-
       liste gewinnt, danach entscheidet die Domäne. Andersherum stünde hier
       „an = erfüllt“, während das Backend die Liste auswertet. */
    const sk=`sun_cond_${slot}_states`;
    const hasStates=this._condStates(a,sk).length>0;
    if(!hasStates&&isBoolEntity(eid))
      return html`<div class="hint">${T("f_sun_cond_bin_hint")}</div>
        ${this._renderInvertCheckbox(a,slot,false)}`;

    const useStates=hasStates||this._isStateEntity(eid);
    if(!useStates){
      const inverted=this._condInverted(a,slot,true);
      const L=this._condLabels(slot,inverted);
      /* Frost fragt "kälter als", alles andere "wärmer/heller als" – nur die
         Beschriftung dreht sich, die Schlüssel bleiben dieselben. */
      /* Die beiden Werte sind ein Einschaltpunkt mit einem Aufhebepunkt
         darunter, kein Bereich. Wer "40 bis 130" meint, trägt sie verkehrt
         herum ein – das Backend verwirft den zweiten Wert dann stillschweigend
         und die Bedingung ist von morgens bis abends erfüllt. */
      const on=Number(a[`sun_cond_${slot}_on_above`]);
      const off=Number(a[`sun_cond_${slot}_off_below`]);
      const wrongWay=Number.isFinite(on)&&Number.isFinite(off)&&
        a[`sun_cond_${slot}_off_below`]!==""&&a[`sun_cond_${slot}_off_below`]!=null&&
        (inverted?off<on:off>on);
      return html`
        ${this._numOpt(a,`sun_cond_${slot}_on_above`,T(L.on))}
        ${this._numOpt(a,`sun_cond_${slot}_off_below`,T(L.off))}
        ${wrongWay?html`<div class="hint warn">⚠️ ${T("f_sun_cond_wrong_way")}</div>`:""}
        <div class="hint">${T(L.hint)}</div>
        ${FORCED_BELOW_SLOTS.includes(slot)?"":this._renderInvertCheckbox(a,slot,true)}`;
    }

    return this._renderCondStates(a,slot,eid);
  }
  /* Die Zustandsliste ist an zwei Stellen dieselbe Frage: bei den Bedingungen
     eines Bereichs und beim Markisenschutz. Dort gab es sie nicht – ein
     Regensensor, der "nass" und "trocken" meldet, bekam Zahlenfelder, und
     `float("nass")` scheitert. Fuer den Schutz heisst das Ergebnis dann
     dauerhaft "Gefahr": die Markise faehrt ein und nie wieder aus. */
  _renderCondStates(a,slot,eid){
    const T=k=>this.t(k);
    const sk=`sun_cond_${slot}_states`;
    const chosen=new Set(this._condStates(a,sk));
    const toggle=v=>{
      chosen.has(v)?chosen.delete(v):chosen.add(v);
      a[sk]=[...chosen];
      this.requestUpdate();
    };
    // Bei Wetter-Entitäten die Standardlagen anbieten, sonst nur den aktuell
    // gemeldeten Zustand – abtippen ist fehleranfällig, und die übrigen kennt
    // niemand im Voraus.
    const isWeather=eid.startsWith("weather.")||eid.includes("wetterlage");
    /* Ein Auswahl-Helfer kennt seine Möglichkeiten selbst und schreibt sie als
       `options` mit. Genau der Fall, für den das Freitextfeld gebaut wurde –
       nur muss ihn hier niemand abtippen, und „Urlaub" gegen „urlaub" kann
       nicht mehr danebengehen. */
    const options=this.hass?.states?.[eid]?.attributes?.options;
    const known=isWeather
      ? WEATHER_CONDITIONS
      : [...new Set([...(Array.isArray(options)?options.map(String):[]),
          ...chosen,String(this.hass?.states?.[eid]?.state||"")].filter(Boolean))];
    /* Bei einem Textsensor sieht man immer nur den Zustand, den er gerade
       meldet – auf "rainy" müsste man bis zum nächsten Regen warten. Deshalb
       lässt sich hier zusätzlich einer von Hand eintragen. */
    const addManual=(e)=>{
      const v=String(e.target.value||"").trim().toLowerCase();
      e.target.value="";
      if(!v||chosen.has(v))return;
      chosen.add(v);
      a[sk]=[...chosen];
      this.requestUpdate();
    };
    return html`
      <div class="field"><label>${T("f_sun_cond_states")}</label>
        <div class="preset-row">${known.map(v=>html`
          <button class="btn preset ${chosen.has(v)?"active":""}"
            @click=${()=>toggle(v)}>${v}</button>`)}</div>
        ${isWeather?"":html`
          <input class="cond-add" type="text" placeholder="${T("f_sun_cond_add")}"
            @change=${addManual} @keydown=${e=>{if(e.key==="Enter"){e.preventDefault();addManual(e);}}}>
          <div class="hint">${T("f_sun_cond_add_hint")}</div>`}
        <div class="hint">${T("f_sun_cond_states_hint")}</div></div>`;
  }

  /* Aufklappbare Abschnitte. Zugeklappt bleibt die Kopfzeile mit ihrer kurzen
     Erklaerung stehen – so ist der Aufbau eines langen Formulars auf einen
     Blick zu lesen, statt ihn zu erscrollen. Der Zustand haengt am Abschnitt,
     nicht am bearbeiteten Objekt, und ueberlebt im localStorage: wer seine
     Bedingungen staendig braucht, klappt sie einmal auf und nie wieder zu.
     Ein zugeklappter Abschnitt wird nicht gerendert – gespeichert wird aber
     das ganze Objekt, es geht also nichts verloren. */
  static get SEC_DEFAULT_OPEN(){return ["sec_weather","sec_basics","sec_shutter"];}
  static get SEC_STORE(){return "shutter_pilot_sections";}
  _secState(){
    if(!this.__secs){
      let saved=null;
      try{saved=JSON.parse(localStorage.getItem(this.constructor.SEC_STORE)||"{}");}catch(e){}
      this.__secs=(saved&&typeof saved==="object")?saved:{};
    }
    return this.__secs;
  }
  _secIsOpen(key){
    const st=this._secState();
    return key in st?!!st[key]:this.constructor.SEC_DEFAULT_OPEN.includes(key);
  }
  _secToggle(key){
    const st=this._secState();
    st[key]=!this._secIsOpen(key);
    try{localStorage.setItem(this.constructor.SEC_STORE,JSON.stringify(st));}catch(e){}
    this.requestUpdate();
  }
  /* ─── Einfache Ansicht / Experten-Ansicht ───
     Reine Anzeige: der Modus blendet aus, er aendert kein Verhalten und
     loescht keinen Wert. Zwei Regeln halten das ehrlich:
     1. Was vom Standard abweicht, bleibt sichtbar (`used`). Eine Einstellung,
        die wirkt, aber nicht zu sehen ist, findet im Forum niemand mehr.
     2. Jeder Abschnitt steht in genau einer der drei Listen – der Test
        tests/panel/ui_mode.mjs faellt, wenn ein neuer keine Einstufung hat.
     Markisen- und Dachfensterformulare werden nicht gefiltert: ihre Reiter
     gibt es in der einfachen Ansicht nur, wenn schon etwas angelegt ist. */
  static get BASIC_SECS(){return ["sec_emergency","sec_basics","sec_schedule","sec_shutter","sec_areas","sec_positions","sec_window","sec_export"];}
  static get EXPERT_SECS(){return ["sec_weather","sec_guard","sec_rwind","sec_cold","sec_drive","sec_verify",
    "sec_calendar","sec_sunprotect","sec_altclose","sec_frost","sec_vent","sec_noup","sec_nodown","sec_light",
    "sec_shutter_sun","sec_slats","sec_storm","sec_frostlock","sec_notify","sec_advent"];}
  static get UNFILTERED_SECS(){return ["sec_awning","sec_awning_pos","sec_window_pos","sec_awning_dusk",
    "sec_awning_guard","sec_window_guard","sec_awning_sun","sec_window_sun"];}
  _expert(){return (this._data?.settings?.ui_mode||"expert")!=="simple";}
  /* Ein Feld oder Block, der nur in der Experten-Ansicht steht – ausser er
     ist benutzt. Gezaehlt wird, was wegfaellt, fuer den Hinweis am Formularende. */
  _adv(used,tpl){
    if(this._expert()||used)return tpl;
    this.__hidden=(this.__hidden||0)+1;
    return "";
  }
  _xsec(used,icon,titleKey,subKey,body,dim=false){
    if(this._expert())return this._sec(icon,titleKey,subKey,body,dim);
    if(!used){this.__hidden=(this.__hidden||0)+1;return "";}
    return this._sec(icon,titleKey,subKey,body,dim,true);
  }
  _modeHint(){
    if(this._expert()||!this.__hidden)return "";
    return html`<div class="mode-hint"><ha-icon icon="mdi:tune-variant"></ha-icon>
      <span>${this.t("mode_hidden").replace("{n}",this.__hidden)}</span>
      <button class="btn preset" @click=${()=>this._setUiMode("expert")}>${this.t("mode_show_all")}</button></div>`;
  }
  _renderModeSwitch(){
    if(!this._isAdmin()||!this._data)return "";
    const xp=this._expert();const T=k=>this.t(k);
    return html`<div class="mode-row"><span class="lbl">${T("mode_label")}</span>
      <div class="preset-row">
        <button class="btn preset ${xp?"":"active"}" @click=${()=>this._setUiMode("simple")}><ha-icon icon="mdi:format-list-bulleted"></ha-icon>${T("mode_simple")}</button>
        <button class="btn preset ${xp?"active":""}" @click=${()=>this._setUiMode("expert")}><ha-icon icon="mdi:tune-variant"></ha-icon>${T("mode_expert")}</button></div>
      <span class="mode-sub">${T(xp?"mode_expert_hint":"mode_simple_hint")}</span></div>`;
  }
  /* Eigener Befehl statt save_settings: der laedt die Integration neu, und ein
     Neuladen bricht laufende Wartezeiten ab – fuer eine Anzeigeoption zu teuer. */
  async _setUiMode(mode){
    if(!this._data||this._expert()===(mode==="expert"))return;
    const prev=this._data.settings?.ui_mode;
    const put=m=>{this._data={...this._data,settings:{...(this._data.settings||{}),ui_mode:m}};this.requestUpdate();};
    put(mode);
    try{await this.hass.callWS({type:"shutter_pilot/set_ui_mode",mode});}
    catch(e){console.warn(e);put(prev);alert("Error: "+e.message);}
  }

  _sec(icon,titleKey,subKey,body,dim=false,xp=false){
    const open=this._secIsOpen(titleKey);
    return html`<div class="sec ${open?"open":""} ${dim?"dim":""}" role="button" tabindex="0"
        aria-expanded=${open?"true":"false"}
        @click=${()=>this._secToggle(titleKey)}
        @keydown=${e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();this._secToggle(titleKey);}}}>
        <ha-icon icon="${icon}"></ha-icon>
        <h4>${this.t(titleKey)}</h4>
        ${xp?html`<span class="sec-xp">${this.t("mode_badge")}</span>`:""}
        ${subKey?html`<span class="sec-sub">${this.t(subKey)}</span>`:""}
        <ha-icon class="sec-chev" icon="mdi:chevron-down"></ha-icon></div>
      ${open?html`<div class="sec-body">${body}</div>`:""}`;
  }

  /* opts.exclude: schon anderswo vergebene Entitaeten (die aktuelle bleibt
     sichtbar). opts.onPick: nach der Auswahl, etwa um einen Namen vorzuschlagen. */
  _entityField(obj,key,label,domains,hint=null,opts={}){
    const cur=obj[key]||"";
    const open=this._openPicker===key;

    // Zugeklappt nur eine Zeile. Vorher stand die Liste dauerhaft offen und
    // hat sieben Zeilen belegt – bei mehreren Feldern im Formular wurde das
    // unübersichtlich.
    if(!open){
      return html`<div class="field"><label>${label}</label>
        <div class="picked trigger ${cur?"has":""}" @click=${()=>this._openEntityPicker(key)}>
          <span class="picked-val">${cur?this._entityLabel(cur):this.t("pick_entity")}</span>
          ${cur?html`<button class="spin-btn" title="${this.t("clear")}"
            @click=${e=>{e.stopPropagation();obj[key]="";this.requestUpdate();}}>×</button>`:""}
          <span class="chev">▾</span></div>
        ${cur&&!this.hass?.states?.[cur]?html`<div class="hint">${this.t("entity_missing")}</div>`:""}
        ${cur&&this._isOwnFeedbackEntity(cur)&&!this._ownFirstAllowed(key)
          ?html`<div class="hint warn">⚠️ ${this.t("own_entity_warn")}</div>`:""}</div>`;
    }

    let all=this._entities(domains);
    if(opts.exclude)all=all.filter(e=>e===cur||!opts.exclude.has(e));
    if(cur&&!all.includes(cur))all.unshift(cur);

    const fk=`_flt_${key}`;
    const flt=(this[fk]||"").trim().toLowerCase();
    const filtered=flt
      ? all.filter(e=>this._entityLabel(e).toLowerCase().includes(flt))
      : all;
    const {matching,others}=this._rankEntities(filtered,hint,this._ownFirstAllowed(key));

    const LIMIT=40;
    let budget=LIMIT;
    const take=list=>{const part=list.slice(0,Math.max(0,budget));budget-=part.length;return part;};
    const shownMatching=take(matching);
    const shownOthers=take(others);
    const hidden=(matching.length+others.length)-(shownMatching.length+shownOthers.length);

    const row=e=>html`<div class="ent-row ${cur===e?"sel":""}"
      @click=${()=>{obj[key]=e;this[fk]="";opts.onPick?.(e);this._closeEntityPicker();}}>
      ${this._entityLabel(e)}</div>`;

    return html`<div class="field open"><label>${label}</label>
      <div class="search-row">
        <input id="sp_search_${key}" type="text" placeholder="${this.t("filter_entity")}"
          .value=${this[fk]||""}
          @input=${e=>{this[fk]=e.target.value;this.requestUpdate();}}
          @keydown=${e=>{if(e.key==="Escape")this._closeEntityPicker();}}>
        <button class="spin-btn" title="${this.t("btn_cancel")}"
          @click=${()=>this._closeEntityPicker()}>▴</button>
      </div>
      <div class="ent-list">
        ${shownMatching.length?html`<div class="ent-group">${this.t("ent_matching")}</div>`:""}
        ${shownMatching.map(row)}
        ${shownOthers.length&&shownMatching.length?html`<div class="ent-group">${this.t("ent_others")}</div>`:""}
        ${shownOthers.map(row)}
        ${!filtered.length?html`<div class="ent-row empty">${this.t("no_match")}</div>`:""}
        ${hidden>0?html`<div class="ent-row empty">${this.t("ent_more").replace("{n}",hidden)}</div>`:""}
      </div></div>`;
  }

  render(){
    // Wirft das Rendern, hängt Lit sich auf und der Nutzer sieht eine leere,
    // weisse Seite ohne jeden Hinweis. Lieber die Meldung anzeigen – damit
    // ist im Forum sofort klar, woran es liegt.
    try{
      return this._renderPanel();
    }catch(err){
      console.error("[shutter_pilot] Fehler beim Rendern des Panels:",err);
      return html`<div class="form">
        <h3>Shutter Pilot</h3>
        <div class="hint">Beim Aufbau der Ansicht ist ein Fehler aufgetreten:
          <code>${String(err?.message||err)}</code></div>
        <div class="hint">Bitte die Seite neu laden (Strg+F5). Bleibt es dabei,
          hilft diese Meldung samt Browser-Konsole (F12) im Issue weiter.</div>
        <div class="form-actions">
          <button class="btn save" @click=${()=>{this._editArea=null;this._editShutter=null;this._settings=null;this._tab="dashboard";this.requestUpdate();}}>Zurück zum Dashboard</button>
        </div></div>`;
    }
  }
  /* Auf schmalen Bildschirmen blendet Home Assistant die Seitenleiste aus.
     Ohne diesen Knopf kommt man aus dem Panel nur noch über den Zurück-Knopf
     des Browsers heraus – in der App gibt es den nicht immer. ha-menu-button
     ist das Original aus dem Frontend (klappt die Seitenleiste auf und zeigt
     auch den Benachrichtigungspunkt). Ist es nicht geladen, tut es ein
     eigener Knopf, der dasselbe Ereignis feuert. */
  _renderMenuButton(){
    if(!(this.narrow||this._isMobile))return "";
    if(customElements.get("ha-menu-button"))
      return html`<ha-menu-button class="menu-btn" .hass=${this.hass} .narrow=${true}></ha-menu-button>`;
    return html`<button class="menu-fallback" title="${this.t("menu")}" aria-label="${this.t("menu")}"
      @click=${()=>this.dispatchEvent(new CustomEvent("hass-toggle-menu",{bubbles:true,composed:true}))}>
      <ha-icon icon="mdi:menu"></ha-icon></button>`;
  }
  _renderPanel(){
    const d=this._data;const T=k=>this.t(k);
    const verRaw=this._integrationVersion();
    const ver=verRaw?verRaw:"";
    const admin=this._isAdmin();
    // Ohne Administratorrechte bleibt nur das Dashboard. Der Tab-Zustand wird
    // hier abgefangen, damit auch ein alter Wert aus der Sitzung nicht in ein
    // Formular führt, das sich gar nicht speichern liesse.
    /* Einfache Ansicht: Markisen und Dachfenster nur, wenn es welche gibt. */
    const xp=this._expert();
    const hasKind=k=>(d?.shutters||[]).some(x=>kindOf(x)===k);
    const tabs=admin?["dashboard","areas","shutters",
      ...(xp||hasKind(KIND_AWNING)?["awnings"]:[]),
      ...(xp||hasKind(KIND_WINDOW)?["windows"]:[]),"settings"]:["dashboard"];
    const tab=tabs.includes(this._tab)?this._tab:"dashboard";
    return html`
      <div class="topbar"><div style="flex:1">
        <div class="title-row">
          ${this._renderMenuButton()}
          <h1>Shutter Pilot</h1>
          ${ver?html`<span class="sp-ver-badge" title="Shutter Pilot v${ver}" aria-label="Shutter Pilot Version ${ver}">v${ver}</span>`:""}
          ${d&&admin?html`<div class="master-row"><span>${T("master_switch")}</span>
            <ha-switch .checked=${d.master_enabled!==false} @change=${e=>this._toggleMaster(e.target.checked)}></ha-switch></div>`:""}
        </div>
        ${d?html`<div class="sub">${T("subtitle").replace("{a}",d.areas?.length||0).replace("{s}",d.shutters?.length||0)}</div>`:""}
        ${admin?"":html`<div class="sub">${T("admin_only")}</div>`}
      </div></div>
      ${tabs.length>1?html`<div class="tabs">
        ${tabs.map(t=>html`
          <div class="tab ${tab===t?"active":""}" @click=${()=>{this._tab=t;this._editArea=null;this._editShutter=null;this.requestUpdate();}}>
            ${T("tab_"+t)}</div>`)}
      </div>`:html`<div class="tabs-spacer"></div>`}
      ${!d?html`<div class="empty">${T("loading")}</div>`:
        tab==="dashboard"?this._renderDashboard(d):
        tab==="areas"?this._renderAreas(d):
        tab==="settings"?this._renderSettings(d):
        tab==="awnings"?this._renderAwnings(d):
        tab==="windows"?this._renderWindows(d):
        this._renderShutters(d)}`;
  }

  /* ─── Einstellungen ─── */
  _renderSettings(d){
    const T=k=>this.t(k);
    const s=this._settings??(this._settings={...(d.settings||{})});
    const w=d.weather||{};
    const fmt=v=>v==null?"–":v;
    /* Ohne Markise und Dachfenster hat der Schutz nichts zu tun – ausgegraut,
       aber aufklappbar, damit man ihn vor dem Anlegen einstellen kann. */
    const noGuarded=!(d.shutters||[]).some(hasGuard);
    this.__hidden=0;
    return html`<div class="form">
      ${this._renderModeSwitch()}
      ${this._xsec(!!s.weather_entity,"mdi:weather-partly-cloudy","sec_weather","sec_weather_sub",html`
      <div class="hint">${T("f_weather_hint")}</div>
      ${this._entityField(s,"weather_entity",T("f_weather_entity"),["weather"],null)}
      ${s.weather_entity?html`
        <div class="kv" style="margin-top:10px">
          <div class="k">${T("w_temp_max")}</div><div class="v">${fmt(w.temp_max)}</div>
          <div class="k">${T("w_condition")}</div><div class="v">${fmt(w.condition)}</div>
          <div class="k">${T("w_updated")}</div>
          <div class="v">${w.updated?new Date(w.updated).toLocaleString():"–"}</div>
        </div>
        <div class="hint">${T("f_weather_sensors_hint")}</div>`:""}

      `)}${this._xsec(!noGuarded||AWNING_GUARD_SLOTS.some(x=>!!s["sun_cond_"+x+"_entity"]),"mdi:weather-windy","sec_guard",noGuarded?"sec_guard_none":"sec_guard_sub",html`
      <div class="hint">${T("f_guard_intro")}</div>
      <div class="hint warn">${T("f_guard_ignores_switches")}</div>
      ${AWNING_GUARD_SLOTS.map(slot=>this._renderGuardSlot(
        s,slot,
        (k,lbl,domains,hint=null)=>this._entityField(s,k,lbl,domains,hint),
        (k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
          <input type="range" min="${min}" max="${max}" step="${step}" .value=${s[k]??min} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s[k]??min}${suffix}</span></div></div>`,
        false))}
      <div class="field"><label>${T("f_guard_grace")}</label><div class="slider-row">
        <input type="range" min="0" max="60" step="1" .value=${s.awning_sensor_grace??10}
          @input=${e=>{s.awning_sensor_grace=Number(e.target.value);this.requestUpdate();}}>
        <span class="slider-val">${s.awning_sensor_grace??10} min</span></div>
        <div class="hint">${T("f_guard_grace_hint")}</div></div>

      `,noGuarded)}${this._xsec(!!s.sun_cond_rwind_entity,"mdi:weather-windy","sec_rwind","sec_rwind_sub",html`
      <div class="hint">${T("f_rwind_intro")}</div>
      ${this._renderGuardSlot(
        s,"rwind",
        (k,lbl,domains,hint=null)=>this._entityField(s,k,lbl,domains,hint),
        (k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
          <input type="range" min="${min}" max="${max}" step="${step}" .value=${s[k]??min} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s[k]??min}${suffix}</span></div></div>`,
        false)}
      `)}${this._xsec(!!s.sun_cond_cold_entity,"mdi:snowflake-alert","sec_cold","sec_cold_sub",html`
      <div class="hint">${T("f_cold_intro")}</div>
      ${this._renderGuardSlot(
        s,"cold",
        (k,lbl,domains,hint=null)=>this._entityField(s,k,lbl,domains,hint),
        (k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
          <input type="range" min="${min}" max="${max}" step="${step}" .value=${s[k]??min} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s[k]??min}${suffix}</span></div></div>`,
        false)}
      <div class="field"><label><input type="checkbox" .checked=${s.frost_lock_catch_up!==false} @change=${e=>{s.frost_lock_catch_up=e.target.checked;this.requestUpdate();}}> ${T("f_cold_catch_up")}</label>
        <div class="hint">${T("f_cold_catch_up_hint")}</div></div>
      `)}${this._renderEmergencySettings(s,d)}${this._xsec(Number(s.min_drive_gap)>0,"mdi:transit-connection-horizontal","sec_drive","sec_drive_sub",html`
      <div class="hint">${T("f_min_gap_hint")}</div>
      <div class="field"><label>${T("f_min_gap")}</label><div class="slider-row">
        <input type="range" min="0" max="10" step="0.5" .value=${s.min_drive_gap??0}
          @input=${e=>{s.min_drive_gap=Number(e.target.value);this.requestUpdate();}}>
        <span class="slider-val">${(s.min_drive_gap??0)==0?T("f_min_gap_off"):(s.min_drive_gap+" s")}</span></div></div>

      `)}${this._xsec(!!s.verify_enabled,"mdi:check-circle-outline","sec_verify","sec_verify_sub",html`
      <div class="hint">${T("f_verify_hint")}</div>
      <div class="field"><label><input type="checkbox" .checked=${!!s.verify_enabled}
        @change=${e=>{s.verify_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_verify_enabled")}</label></div>
      ${s.verify_enabled?html`
        <div class="field"><label>${T("f_verify_after")}</label><div class="slider-row">
          <input type="range" min="5" max="180" step="5" .value=${s.verify_after??45}
            @input=${e=>{s.verify_after=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s.verify_after??45}s</span></div></div>
        <div class="field"><label>${T("f_verify_tolerance")}</label><div class="slider-row">
          <input type="range" min="1" max="30" .value=${s.verify_tolerance??8}
            @input=${e=>{s.verify_tolerance=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s.verify_tolerance??8}%</span></div></div>
        <div class="field"><label>${T("f_verify_retries")}</label><div class="slider-row">
          <input type="range" min="0" max="5" .value=${s.verify_retries??1}
            @input=${e=>{s.verify_retries=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${s.verify_retries??1}</span></div></div>
        <div class="hint">${T("f_verify_event_hint")}</div>`:""}`)}
      ${this._renderNotifySettings(s,d)}

      ${/* Der WS-Befehl ist admin-pflichtig wie jeder andere hier – ein Knopf,
           der nur eine Fehlermeldung liefern kann, gehört nicht ins Formular. */""}
      ${this._isAdmin()?html`
      ${this._sec("mdi:clipboard-text-outline","sec_export","sec_export_sub",html`
      <div class="hint">${T("f_export_hint")}</div>
      <div class="form-actions" style="justify-content:flex-start">
        <button class="btn" @click=${()=>this._buildExport()}>
          <ha-icon icon="mdi:file-document-outline"></ha-icon>${T("btn_export")}</button>
        ${this._export?html`
          <button class="btn" @click=${()=>this._copyExport()}>
            <ha-icon icon="mdi:content-copy"></ha-icon>${this._exportCopied?T("btn_export_copied"):T("btn_export_copy")}</button>
          <button class="btn" @click=${()=>this._downloadExport()}>
            <ha-icon icon="mdi:download"></ha-icon>${T("btn_export_download")}</button>`:""}
      </div>
      ${this._export?html`
        <textarea class="export-box" readonly .value=${this._export}
          @focus=${e=>e.target.select()}></textarea>`:""}`)}`:""}

      ${this._modeHint()}
      <div class="form-actions">
        <button class="btn save" @click=${()=>this._saveSettings()}><ha-icon icon="mdi:content-save"></ha-icon>${T("btn_save")}</button>
      </div></div>`;
  }

  /* ─── Einstellungs-Export ─── */
  async _buildExport(){
    try{
      const res=await this.hass.callWS({type:"shutter_pilot/export_config"});
      this._export=res.markdown;
      this._exportCopied=false;
      this.requestUpdate();
    }catch(e){console.warn(e);alert("Error: "+e.message);}
  }
  async _copyExport(){
    if(!this._export)return;
    /* navigator.clipboard gibt es nur unter https bzw. auf localhost – im
       Heimnetz läuft Home Assistant oft schlicht auf http. Ohne den Rückfall
       auf ein Hilfs-Textfeld hätte der Knopf ausgerechnet dort nichts getan,
       wo die meisten ihn drücken. */
    try{
      await navigator.clipboard.writeText(this._export);
    }catch(e){
      const ta=document.createElement("textarea");
      ta.value=this._export;
      ta.style.position="fixed";ta.style.opacity="0";
      this.renderRoot.appendChild(ta);ta.select();
      try{document.execCommand("copy");}catch(err){console.warn(err);}
      ta.remove();
    }
    this._exportCopied=true;
    this.requestUpdate();
    setTimeout(()=>{this._exportCopied=false;this.requestUpdate();},2500);
  }
  _downloadExport(){
    if(!this._export)return;
    /* Auf einem Android-Tablet reagierte der Knopf, lud aber nichts. Zwei
       Gruende, beide auf dem Desktop unsichtbar: der WebView der
       Companion-App verwirft den Klick auf ein <a>, das nicht im Dokument
       haengt, und das sofortige revokeObjectURL() zieht die Blob-URL wieder
       weg, bevor der Download anlaeuft. Chrome am Rechner verzeiht beides. */
    /* Endung .txt, nicht .md: der Bericht wird ins Forum hochgeladen, und
       Discourse laesst dort nur eine feste Liste zu (txt ja, md nein). Der
       Inhalt bleibt Markdown – wer ihn einfuegt, bekommt weiter die Tabellen. */
    /* Ortszeit, nicht UTC: der Bericht traegt im Kopf die lokale Uhrzeit, und
       ein Dateiname zwei Stunden daneben laesst beim Vergleich zweier Exporte
       den falschen als den aelteren erscheinen. */
    const n=new Date(), p2=v=>String(v).padStart(2,"0");
    const stamp=`${n.getFullYear()}-${p2(n.getMonth()+1)}-${p2(n.getDate())}-`
      +`${p2(n.getHours())}-${p2(n.getMinutes())}`;
    const url=URL.createObjectURL(new Blob([this._export],{type:"text/plain;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=url;a.download=`shutter-pilot-${stamp}.txt`;
    a.rel="noopener";a.style.display="none";
    document.body.appendChild(a);
    a.click();
    setTimeout(()=>{a.remove();URL.revokeObjectURL(url);},4000);
  }
  /* ─── Notfallöffnung ─── */
  _renderEmergencyBanner(d){
    const e=d.emergency;
    if(!e||!e.active)return "";
    const T=k=>this.t(k);
    let since="–";
    try{since=new Date(e.since).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});}catch(x){}
    const src=(e.sources||[]).map(x=>String(x).includes(".")?this._entityLabel(x):x).join(", ");
    return html`<div class="card" style="border:2px solid var(--error-color,#db4437);background:color-mix(in srgb,var(--error-color,#db4437) 12%,transparent);margin-bottom:12px">
      <div class="card-hdr"><div class="ic" style="color:var(--error-color,#db4437)"><ha-icon icon="mdi:alarm-light"></ha-icon></div>
        <div class="info"><h2>${T("emg_banner_title")}</h2>
          <span>${T("emg_banner_since").replace("{t}",since)}${src?" · "+T("emg_banner_trigger").replace("{s}",src):""}</span></div></div>
      ${this._isAdmin()?html`<div class="actions">
        <button class="btn save" @click=${()=>this._emergencyReset(false)}><ha-icon icon="mdi:check-bold"></ha-icon>${T("emg_btn_reset")}</button></div>`:""}
    </div>`;
  }
  async _emergencyReset(force){
    try{
      await this.hass.callWS({type:"shutter_pilot/emergency_reset",force:!!force});
      await this._load();
    }catch(e){
      /* Der Melder schweigt noch nicht: erst fragen, nicht stillschweigend
         quittieren – sonst fährt die Automatik in einen laufenden Alarm. */
      const still=(this._data?.emergency?.triggers_active)||[];
      if(!force&&still.length){
        if(confirm(this.t("emg_reset_blocked").replace("{s}",still.map(x=>this._entityLabel(x)).join(", "))))return this._emergencyReset(true);
        return;
      }
      console.warn(e);alert("Error: "+e.message);
    }
  }
  async _emergencyTest(){
    if(!confirm(this.t("f_emg_test_confirm")))return;
    try{
      await this.hass.callWS({type:"shutter_pilot/emergency_open"});
      await this._load();
    }catch(e){console.warn(e);alert("Error: "+e.message);}
  }
  _renderEmergencySettings(s,d){
    const T=k=>this.t(k);
    const list=Array.isArray(s.emergency_entities)?[...s.emergency_entities]:(s.emergency_entities?[s.emergency_entities]:[]);
    s.emergency_entities=list;
    /* Ein leerer Platz fuer den naechsten Ausloeser, hoechstens acht. Jeder
       Platz ist ein eigenes Feld mit eigenem Schluessel, damit sich die
       Entitaetsauswahlen nicht gegenseitig zuklappen. */
    const slots=Math.min(8,list.filter(Boolean).length+1);
    const rows=[];
    for(let i=0;i<slots;i++){
      const key="emergency_entity_"+i;
      const slot={};
      Object.defineProperty(slot,key,{get:()=>list[i]||"",set:v=>{list[i]=v;},enumerable:true});
      const taken=new Set(list.filter((x,j)=>x&&j!==i));
      rows.push(this._entityField(slot,key,T("f_emg_entity").replace("{n}",i+1),["binary_sensor","input_boolean","switch"],HINTS.smoke,{exclude:taken}));
    }
    return this._sec("mdi:alarm-light-outline","sec_emergency","sec_emergency_sub",html`
      <div class="hint">${T("f_emg_intro")}</div>
      ${rows}
      <div class="field"><label><input type="checkbox" .checked=${!!s.emergency_auto_reset}
        @change=${e=>{s.emergency_auto_reset=e.target.checked;this.requestUpdate();}}> ${T("f_emg_autoreset")}</label>
        <div class="hint">${T("f_emg_autoreset_hint")}</div></div>
      <div class="field"><label><input type="checkbox" .checked=${!!s.emergency_resume_after_reset}
        @change=${e=>{s.emergency_resume_after_reset=e.target.checked;this.requestUpdate();}}> ${T("f_emg_resume")}</label>
        <div class="hint">${T("f_emg_resume_hint")}</div></div>
      <div class="hint">${T("f_emg_entities_hint")}</div>
      ${this._isAdmin()?html`<div class="form-actions" style="justify-content:flex-start">
        <button class="btn" @click=${()=>this._emergencyTest()}><ha-icon icon="mdi:alarm-light-outline"></ha-icon>${T("btn_emg_test")}</button></div>
        <div class="hint">${T("f_emg_test_hint")}</div>`:""}`);
  }

  /* Benachrichtigungen (2.47.0). Der Ein/Aus-Haken hat einen eigenen Befehl und
     wirkt sofort: im Formular stuende sonst eine Kopie, die aelter sein kann
     als der Schalter switch.shutter_pilot_benachrichtigungen – genau der
     Fehler aus 2.46.2. Empfaenger sind die notify-Dienste, die HA kennt. */
  _notifyServices(){
    const all=Object.keys(this.hass?.services?.notify||{});
    const skip=new Set(["notify","persistent_notification","send_message"]);
    return all.filter(n=>!skip.has(n)).sort((a,b)=>(b.startsWith("mobile_app_")-a.startsWith("mobile_app_"))||a.localeCompare(b));
  }
  async _setNotifyEnabled(on){
    const put=v=>{this._data={...this._data,settings:{...(this._data.settings||{}),notify_enabled:v}};this.requestUpdate();};
    const prev=!!this._data?.settings?.notify_enabled;
    put(on);
    try{await this.hass.callWS({type:"shutter_pilot/set_notify_enabled",enabled:on});}
    catch(e){console.warn(e);put(prev);alert("Error: "+e.message);}
  }
  async _notifyTest(targets){
    try{
      const r=await this.hass.callWS({type:"shutter_pilot/notify_test",targets});
      this._notifyTestResult=r?.sent?this.t("notify_test_sent").replace("{n}",r.sent):this.t("notify_test_none");
    }catch(e){console.warn(e);this._notifyTestResult="Error: "+e.message;}
    this.requestUpdate();
  }
  /* Wie die Entitaetsauswahl: gewaehlte Empfaenger als Zeilen mit ×, darunter
     eine aufklappbare, filterbare Liste der uebrigen. Vorher stand jeder
     notify-Dienst als Haken da – bei zwanzig Diensten eine lange Liste, in der
     die zwei gewaehlten untergingen (Tristan). */
  _notifyPicker(list,chosen,toggle){
    const T=k=>this.t(k);
    const open=this._openPicker==="notify_targets";
    const flt=(this._flt_notify_targets||"").trim().toLowerCase();
    const rest=list.filter(n=>!chosen.includes(n)&&(!flt||n.toLowerCase().includes(flt)));
    const rows=chosen.map(n=>html`<div class="picked has"><span class="picked-val">notify.${n}</span>
      <button class="spin-btn" title="${T("clear")}" @click=${()=>toggle(n)}>×</button></div>`);
    const picker=open?html`<div class="search-row">
        <input id="sp_search_notify_targets" type="text" placeholder="${T("filter_entity")}"
          .value=${this._flt_notify_targets||""}
          @input=${e=>{this._flt_notify_targets=e.target.value;this.requestUpdate();}}
          @keydown=${e=>{if(e.key==="Escape")this._closeEntityPicker();}}>
        <button class="spin-btn" title="${T("btn_cancel")}" @click=${()=>this._closeEntityPicker()}>▴</button></div>
      <div class="ent-list">${rest.map(n=>html`<div class="ent-row"
        @click=${()=>{this._flt_notify_targets="";toggle(n);this._closeEntityPicker();}}>notify.${n}</div>`)}
        ${!rest.length?html`<div class="ent-row empty">${T("no_match")}</div>`:""}</div>`
      :(chosen.length<list.length?html`<div class="picked trigger" @click=${()=>this._openEntityPicker("notify_targets")}>
        <span class="picked-val">${T("f_notify_add")}</span><span class="chev">▾</span></div>`:"");
    return html`<div class="field ${open?"open":""}"><label>${T("f_notify_targets")}</label>${rows}${picker}</div>`;
  }
  _renderNotifySettings(s,d){
    const T=k=>this.t(k);
    const on=!!d.settings?.notify_enabled;
    const raw=Array.isArray(s.notify_targets)?s.notify_targets:(s.notify_targets?[s.notify_targets]:[]);
    const chosen=raw.map(x=>String(x).replace(/^notify\./,""));
    const services=this._notifyServices();
    /* Gewaehlt, aber in HA (noch) nicht vorhanden: trotzdem zeigen, damit man
       einen alten Eintrag abwaehlen kann. */
    const list=[...services,...chosen.filter(c=>!services.includes(c))];
    const toggle=name=>{
      const next=chosen.includes(name)?chosen.filter(c=>c!==name):[...chosen,name];
      s.notify_targets=next;this.requestUpdate();
    };
    const tick=(key,label,hint="")=>html`<div class="field"><label><input type="checkbox" .checked=${s[key]!==false}
      @change=${e=>{s[key]=e.target.checked;this.requestUpdate();}}> ${label}</label>
      ${hint?html`<div class="hint">${hint}</div>`:""}</div>`;
    return this._xsec(on||chosen.length>0,"mdi:bell-ring-outline","sec_notify","sec_notify_sub",html`
      <div class="hint">${T("f_notify_intro")}</div>
      <div class="field"><label><input type="checkbox" .checked=${on} ?disabled=${!this._isAdmin()}
        @change=${e=>this._setNotifyEnabled(e.target.checked)}> ${T("f_notify_enabled")}</label>
        <div class="hint">${T("f_notify_enabled_hint")}</div></div>
      ${list.length?this._notifyPicker(list,chosen,toggle):html`<div class="field"><label>${T("f_notify_targets")}</label><div class="hint warn">${T("f_notify_none")}</div></div>`}
      <div class="field"><label>${T("f_notify_occasions")}</label></div>
      ${tick("notify_failed",T("f_notify_failed"),T("f_notify_failed_hint"))}
      ${tick("notify_weather",T("f_notify_weather"))}
      ${tick("notify_emergency",T("f_notify_emergency"))}
      ${tick("notify_sensor",T("f_notify_sensor"))}
      ${this._timeField(s,"notify_quiet_from",T("f_notify_quiet_from"),"22:00",true)}
      ${this._timeField(s,"notify_quiet_to",T("f_notify_quiet_to"),"07:00",true)}
      <div class="hint">${T("f_notify_quiet_hint")}</div>
      <div class="hint">${T("f_notify_throttle")}</div>
      ${this._isAdmin()?html`<div class="form-actions" style="justify-content:flex-start">
        <button class="btn" @click=${()=>this._notifyTest(chosen)}><ha-icon icon="mdi:bell-check-outline"></ha-icon>${T("btn_notify_test")}</button></div>
        ${this._notifyTestResult?html`<div class="hint">${this._notifyTestResult}</div>`:""}`:""}`);
  }

  async _saveSettings(){
    try{
      /* Die Ansicht hat ihren eigenen Befehl; die Kopie hier kann aelter sein
         als der Schalter und wuerde ihn zurueckdrehen. */
      const settings={...this._settings};delete settings.ui_mode;delete settings.notify_enabled;
      await this.hass.callWS({type:"shutter_pilot/save_settings",settings});
      this._settings=null;
      await this._load();
    }catch(e){console.warn(e);alert("Error: "+e.message);}
  }

  /* ─── Dashboard ─── */
  _renderDashboard(d){
    if(this._wizardActive(d))return this._renderWizard(d);
    if(!d.areas?.length)return html`<div class="empty"><ha-icon icon="mdi:window-shutter-settings"></ha-icon><p>${this.t("empty_areas")}</p></div>`;
    return html`${this._renderEmergencyBanner(d)}${this._renderGlobalCard(d)}
      <div class="grid">${this._sortedAreas(d).map(a=>this._dashCard(a,d))}</div>`;
  }
  /* Der Kopfblock: was fuer alle Bereiche zugleich gilt. Vorher musste man
     dafuer jede Karte einzeln anfassen, und bei acht Bereichen ist "alle
     runter" acht Klicks. Bewusst *ueber* den Bereichen und bewusst schmal –
     er soll die Karten nicht vom Bildschirm schieben.

     Die Fahrknoepfe rufen wie ueberall die cover-Dienste direkt auf (Rechte
     je Entitaet, siehe 2.7.1); die Schalter laufen ueber die WebSocket-
     Befehle und stehen deshalb nur Administratoren offen – genau wie die
     Schalter auf den Karten darunter. */
  _renderGlobalCard(d){
    const T=k=>this.t(k);
    const all=d.shutters||[];
    const areas=d.areas||[];
    const admin=this._isAdmin();
    const withProt=areas.filter(a=>a.sun_protect_enabled);
    const fmt=(iso)=>{
      if(!iso)return "–";
      try{return new Date(iso).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});}catch(e){return "–";}
    };
    const num=(v,unit,digits=1)=>v==null||v===""?"–":Number(v).toFixed(digits)+unit;
    const w=d.weather||{};
    const sun=d.sun||{};
    const info=[
      ["mdi:weather-sunset-up",T("dash_sunrise"),fmt(sun.next_rising)],
      ["mdi:weather-sunset-down",T("dash_sunset"),fmt(sun.next_setting)],
      ["mdi:angle-acute",T("sun_elevation"),num(sun.elevation,"°")],
      ["mdi:compass-outline",T("sun_azimuth"),num(sun.azimuth,"°",0)],
      ["mdi:thermometer-high",T("dash_temp_max"),num(w.temp_max_peak??w.temp_max," °C")],
      ["mdi:weather-partly-cloudy",T("dash_condition"),w.condition||"–"],
    ].filter(([,,v])=>v!=="–");
    return html`<div class="card global-card">
      <div class="card-hdr"><div class="ic"><ha-icon icon="mdi:home-outline"></ha-icon></div>
        <div class="info"><h2>${T("dash_all_title")}</h2>
          <span>${T("subtitle").replace("{a}",areas.length).replace("{s}",all.length)}</span></div></div>
      <div class="actions">
        <button class="btn open" @click=${()=>this._coverAction(all,"open",true)}><ha-icon icon="mdi:arrow-up-bold"></ha-icon>${T("btn_up")}</button>
        <button class="btn stop" @click=${()=>this._coverAction(all,"stop",true)}><ha-icon icon="mdi:stop"></ha-icon>${T("btn_stop")}</button>
        <button class="btn close" @click=${()=>this._coverAction(all,"close",true)}><ha-icon icon="mdi:arrow-down-bold"></ha-icon>${T("btn_down")}</button>
        <button class="btn sun" @click=${()=>this._coverAction(all,"sun",true)}><ha-icon icon="mdi:sun-wireless-outline"></ha-icon>${T("btn_sun")}</button>
        <button class="btn vent" @click=${()=>this._coverAction(all,"vent",true)}><ha-icon icon="mdi:air-filter"></ha-icon>${T("btn_vent")}</button>
      </div>
      ${admin?html`<div class="actions">
        <button class="btn preset" @click=${()=>this._setAllAuto(true)}><ha-icon icon="mdi:robot"></ha-icon>${T("dash_auto_all_on")}</button>
        <button class="btn preset" @click=${()=>this._setAllAuto(false)}><ha-icon icon="mdi:robot-off-outline"></ha-icon>${T("dash_auto_all_off")}</button>
        ${withProt.length?html`
          <button class="btn preset" @click=${()=>this._setAllSunProtect(true)}><ha-icon icon="mdi:sun-wireless-outline"></ha-icon>${T("dash_prot_all_on")}</button>
          <button class="btn preset" @click=${()=>this._setAllSunProtect(false)}><ha-icon icon="mdi:weather-night"></ha-icon>${T("dash_prot_all_off")}</button>`:""}
      </div>`:""}
      ${info.length?html`<div class="global-info">
        ${info.map(([icon,label,value])=>html`<div class="sun-row">
          <ha-icon icon="${icon}"></ha-icon><span>${label}: <b>${value}</b></span></div>`)}
      </div>`:""}
      ${this._renderModeSwitch()}
      ${admin&&!all.length?html`<div class="actions">
        <button class="btn preset" @click=${()=>this._wizSetSkipped(false)}><ha-icon icon="mdi:auto-fix"></ha-icon>${T("wiz_start")}</button></div>`:""}
    </div>`;
  }

  /* ─── Geführter Einstieg ───
     Solange kein einziger Rollladen angelegt ist, steht hier statt des leeren
     Dashboards ein Ablauf in drei Schritten: Bereich, Zeiten, Rollläden.
     Gespeichert wird am Ende in einem Zug (quick_setup) – mit save_area und
     save_shutter nacheinander laedt die Integration zwischen den Aufrufen neu,
     und der naechste landet im Leeren. */
  static get WIZ_STORE(){return "shutter_pilot_wizard_skipped";}
  _wizSkipped(){
    if(this.__wizSkip==null){
      let v=false;
      try{v=localStorage.getItem(this.constructor.WIZ_STORE)==="1";}catch(e){}
      this.__wizSkip=v;
    }
    return this.__wizSkip;
  }
  /* Der Einstieg noch einmal, fuer einen weiteren Raum (Tristan, Forum #197).
     Vorher gab es ihn nur, solange kein Rollladen angelegt war. Er laeuft im
     Reiter Bereiche, beginnt mit einem neuen Bereich und bietet nur Rollladen
     an, die noch nicht eingerichtet sind. Abbrechen merkt sich nichts – der
     Ueberspringen-Merker gehoert zum ersten Start. */
  _wizStart(){this._wizOpen=true;this._wiz=null;this.requestUpdate();}
  _wizClose(){this._wizOpen=false;this._wiz=null;this.requestUpdate();}
  _wizCovers(d){
    const used=new Set((d.shutters||[]).map(o=>String(o.cover_entity_id||"").trim()).filter(Boolean));
    return this._entities(["cover"]).filter(c=>!used.has(c));
  }
  _wizSetSkipped(v){
    this.__wizSkip=!!v;this._wiz=null;
    try{if(v)localStorage.setItem(this.constructor.WIZ_STORE,"1");else localStorage.removeItem(this.constructor.WIZ_STORE);}catch(e){}
    this.requestUpdate();
  }
  /* `loading` kommt vom Server, solange die Integration neu laedt: dann ist
     die Liste leer, ohne dass sie es ist. */
  _wizardActive(d){
    return this._isAdmin()&&!!d&&!d.loading&&!(d.shutters||[]).length&&!this._wizSkipped();
  }
  _wizArea(existing){
    const a=existing?{...this._newArea(),...existing,_isNew:false}:{...this._newArea(),name:""};
    if(!["time","brightness","sun"].includes(a.mode))a.mode="time";
    return a;
  }
  _wizState(d){
    if(!this._wiz){
      const first=this._wizOpen?null:this._sortedAreas(d)[0];
      const area=this._wizArea(first);
      if(!first&&!this._wizOpen)area.name=this.t("wiz_area_default");
      this._wiz={step:1,area,covers:[],err:"",busy:false};
    }
    return this._wiz;
  }
  /* Ein bestehender Bereich bekommt nur, was der Einstieg gezeigt hat – der
     Rest seiner Einstellungen bleibt, wie er war. */
  _wizAreaPayload(d){
    const a={...this._wiz.area};const isNew=a._isNew;delete a._isNew;delete a._index;
    if(isNew){
      const ids=new Set((d.areas||[]).map(x=>x.id));
      const stem=this._areaIdFromName(a.name);let id=stem;let n=2;
      while(ids.has(id))id=stem+"_"+(n++);
      a.id=id;
      return a;
    }
    const keys={time:["time_up","time_down","time_we_up","time_we_down"],
      sun:["sunrise_offset","sunset_offset"],
      brightness:["brightness_sensor","lux_up","lux_down","w_up_from","w_up_to","w_down_from","w_down_to",
        "we_up_from","we_up_to","we_down_from","we_down_to"]}[a.mode]||[];
    const out={id:a.id,name:a.name,mode:a.mode};
    for(const k of keys)if(a[k]!==undefined)out[k]=a[k];
    return out;
  }
  _wizNext(d){
    const w=this._wiz;if(!w||w.busy)return;
    const a=w.area;
    w.err="";
    if(w.step===1&&!String(a.name||"").trim())w.err="wiz_need_name";
    else if(w.step===2&&a.mode==="brightness"&&!a.brightness_sensor)w.err="wiz_need_sensor";
    else if(w.step===3&&!w.covers.length)w.err="wiz_need_cover";
    if(w.err){this.requestUpdate();return;}
    if(w.step<3){w.step++;this.requestUpdate();return;}
    this._wizFinish(d);
  }
  async _wizFinish(d){
    const w=this._wiz;
    const area=this._wizAreaPayload(d);
    const shutters=w.covers.map(c=>{
      const s={...this._newShutter(d),cover_entity_id:c,
        name:this._entityName(c),
        area_up_id:area.id,area_down_id:area.id};
      delete s._isNew;delete s._index;
      return s;
    });
    w.busy=true;this.requestUpdate();
    try{
      await this.hass.callWS({type:"shutter_pilot/quick_setup",area,shutters});
      this._wiz=null;this._wizOpen=false;
      await this._load();
    }catch(e){console.warn(e);w.busy=false;alert("Error: "+e.message);}
    this.requestUpdate();
  }
  _renderWizard(d){
    const T=k=>this.t(k);const w=this._wizState(d);const a=w.area;const m=a.mode;
    const pick=x=>{w.area=this._wizArea(x);w.err="";this.requestUpdate();};
    const tm=(k,lbl)=>this._timeField(a,k,lbl);
    const rng=(k,lbl,min,max,step,suffix)=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      ${zeroMarked(min,max,html`<input type="range" min="${min}" max="${max}" step="${step}" .value=${a[k]??0} @input=${e=>{a[k]=Number(e.target.value);this.requestUpdate();}}>`)}
      <span class="slider-val">${a[k]??0}${suffix}</span></div></div>`;
    const num=(k,lbl)=>html`<div class="field"><label>${lbl}</label>
      <input type="number" inputmode="numeric" min="0" .value=${a[k]??""}
        @input=${e=>{const v=e.target.value.trim();a[k]=v===""?"":Number(v);}}></div>`;
    const covers=this._wizCovers(d);
    const again=!!this._wizOpen;
    const body=w.step===1?html`
        <h4>${T("wiz_area_title")}</h4>
        <div class="hint">${T("wiz_area_hint")}</div>
        <div class="preset-row wiz-pick">
          ${this._sortedAreas(d).map(x=>html`<button class="btn preset ${!a._isNew&&a.id===x.id?"active":""}"
            @click=${()=>pick(x)}>${x.name||x.id}</button>`)}
          <button class="btn preset ${a._isNew?"active":""}" @click=${()=>pick(null)}><ha-icon icon="mdi:plus"></ha-icon>${T("wiz_area_new")}</button></div>
        <div class="field"><label>${T("f_name")}</label>
          <input type="text" .value=${a.name??""} @input=${e=>{a.name=e.target.value;}}></div>
        <h4>${T("wiz_mode_title")}</h4>
        <div class="preset-row wiz-pick">${["time","brightness","sun"].map(x=>html`
          <button class="btn preset ${m===x?"active":""}" @click=${()=>{a.mode=x;this.requestUpdate();}}><ha-icon icon="${MODE_ICONS[x]||"mdi:clock-outline"}"></ha-icon>${T("mode_"+x)}</button>`)}</div>`
      :w.step===2?html`
        <h4>${a.name} · ${T("mode_"+m)}</h4>
        ${m==="time"?html`${tm("time_up",T("f_time_up"))}${tm("time_down",T("f_time_down"))}
            ${tm("time_we_up",T("f_time_we_up"))}${tm("time_we_down",T("f_time_we_down"))}`
          :m==="sun"?html`${rng("sunrise_offset",T("f_sunrise_off"),-60,60,1," min")}
            ${rng("sunset_offset",T("f_sunset_off"),-60,60,1," min")}
            <div class="hint">${T("f_sun_off_hint")}</div>`
          :html`${this._entityField(a,"brightness_sensor",T("f_brightness_sensor"),["sensor"],HINTS.illuminance)}
            ${num("lux_up",T("f_lux_up"))}${num("lux_down",T("f_lux_down"))}
            <div class="hint">${T("f_lux_hint")}</div>
            ${Number(a.lux_up??500)<=Number(a.lux_down??400)?html`<div class="hint warn">⚠️ ${T("f_lux_wrong_way")}</div>`:""}
            ${tm("w_up_from",T("f_w_up_from"))}${tm("w_up_to",T("f_w_up_to"))}
            ${tm("w_down_from",T("f_w_down_from"))}${tm("w_down_to",T("f_w_down_to"))}`}`
      :html`
        <h4>${T("wiz_covers_title")}</h4>
        ${covers.length?html`<div class="ent-list wiz-list">${covers.map(c=>html`
            <label class="ent-row wiz-cover"><input type="checkbox" .checked=${w.covers.includes(c)}
              @change=${e=>{w.covers=e.target.checked?[...w.covers.filter(x=>x!==c),c]:w.covers.filter(x=>x!==c);w.err="";this.requestUpdate();}}>
              ${this._entityLabel(c)}</label>`)}</div>`
          :html`<div class="hint warn">⚠️ ${T(again&&this._entities(["cover"]).length?"wiz_covers_all_done":"wiz_covers_none")}</div>`}
        <div class="hint">${T("wiz_done_hint")}</div>`;
    return html`<div class="form wiz">
      <h3>${T(again?"wiz_again":"wiz_title")}</h3>
      <div class="hint">${T(again?"wiz_intro_again":"wiz_intro")}</div>
      <div class="wiz-steps">${[1,2,3].map(n=>html`<span class="wiz-dot ${w.step===n?"on":w.step>n?"done":""}">${n}</span>`)}</div>
      ${body}
      ${w.err?html`<div class="hint warn">⚠️ ${T(w.err)}</div>`:""}
      <div class="form-actions">
        ${w.step>1?html`<button class="btn cancel" ?disabled=${w.busy} @click=${()=>{w.step--;w.err="";this.requestUpdate();}}>${T("wiz_back")}</button>`:""}
        <button class="btn save" ?disabled=${w.busy} @click=${()=>this._wizNext(d)}>
          <ha-icon icon="${w.step<3?"mdi:arrow-right":"mdi:check"}"></ha-icon>${w.step<3?T("wiz_next"):T("wiz_finish")}</button>
        ${again
          ?html`<button class="btn cancel wiz-skip" ?disabled=${w.busy} @click=${()=>this._wizClose()}>${T("btn_cancel")}</button>`
          :html`<button class="btn cancel wiz-skip" ?disabled=${w.busy} @click=${()=>this._wizSetSkipped(true)}>${T("wiz_skip")}</button>`}
      </div></div>`;
  }
  /* Nacheinander, nicht parallel: jedes Kommando schreibt in die Optionen und
     loest damit ein async_reload aus. Ein Schwung gleichzeitiger Aufrufe
     laedt den Entry mitten in den naechsten hinein. */
  async _setAllAuto(on){
    for(const a of (this._data?.areas||[])){
      if(!a?.id)continue;
      try{await this.hass.callWS({type:"shutter_pilot/set_auto_mode",area_id:a.id,enabled:on});}
      catch(e){console.warn(e);}
    }
    await this._load();
  }
  async _setAllSunProtect(on){
    for(const a of (this._data?.areas||[])){
      if(!a?.id||!a.sun_protect_enabled)continue;
      try{await this.hass.callWS({type:"shutter_pilot/set_sun_protect",area_id:a.id,enabled:on});}
      catch(e){console.warn(e);}
    }
    await this._load();
  }
  _dashCard(area,d){
    const id=area.id||"",name=area.name||id,mode=area.mode||"time";
    const sh=d.shutters.filter(s=>s.area_up_id===id||s.area_down_id===id);
    const autoOn=d.auto_modes?.[id]!==false;
    return html`<div class="card">
      <div class="card-hdr"><div class="ic"><ha-icon icon="${MODE_ICONS[mode]||"mdi:blinds"}"></ha-icon></div>
        <div class="info"><h2>${name}</h2><span>${this._modeName(mode)} · ${sh.length} ${this.t("shutter_s")}</span></div>
        ${this._isAdmin()&&sh.length>1?html`<button class="rbtn" style="margin-left:auto"
          title="${this._orderArea===id?this.t("btn_reorder_done"):this.t("btn_reorder")}"
          @click=${()=>{this._orderArea=this._orderArea===id?"":id;this.requestUpdate();}}><ha-icon icon="${this._orderArea===id?"mdi:check":"mdi:sort"}"></ha-icon></button>`:""}</div>
      ${this._orderArea===id?html`<div class="hint">${this.t("reorder_hint")}</div>`:""}
      <div class="auto-row"><span class="lbl">${this.t("auto")}</span>
        <ha-switch .checked=${autoOn} ?disabled=${!this._isAdmin()}
          @change=${e=>this._toggleAuto(id,e.target.checked)}></ha-switch></div>
      ${this._renderRoomTemp(area)}
      ${mode==="sun"?this._renderSunInfo(area,d):""}
      ${mode==="time"?this._renderTimeInfo(area):""}
      ${mode==="brightness"?this._renderBrightnessInfo(area):""}
      ${area.sun_protect_enabled?this._renderSunProtectInfo(area,d):""}
      ${this._renderAdventInfo(area,d)}
      <div style="margin-top:8px">${sh.length===0?html`<div style="padding:8px 0;color:var(--txt2);font-size:13px">${this.t("no_shutters")}</div>`:
        sh.map(s=>{const st=this.hass?.states?.[s.cover_entity_id];const p=st?.attributes?.current_position;
          const autoOff=this._shutterAutoOff(s);
          return html`<div class="srow ${autoOff?"auto-off":""}"><span class="nm-wrap">${this._dashShutterRole(s,id)}<span class="nm">${s.name||st?.attributes?.friendly_name||s.cover_entity_id}</span>${autoOff?html`<ha-icon class="auto-off-ic" icon="mdi:robot-off-outline" title="${this.t("dash_shutter_auto_off")}"></ha-icon>`:""}</span><span class="srow-right">${this._orderArea===id?this._orderButtons(id,s,sh):""}${this._shutterAutoSwitch(s)}<span class="pos">${p!=null?Math.round(p)+"%":"–"}${this._tiltReading(s,st)}</span>${this._rowButtons(s)}</span></div>`;})}</div>
      <div class="actions">
        <button class="btn open" @click=${()=>this._coverAction(sh,"open",true)}><ha-icon icon="mdi:arrow-up-bold"></ha-icon>${this.t("btn_up")}</button>
        <button class="btn stop" @click=${()=>this._coverAction(sh,"stop",true)}><ha-icon icon="mdi:stop"></ha-icon>${this.t("btn_stop")}</button>
        <button class="btn close" @click=${()=>this._coverAction(sh,"close",true)}><ha-icon icon="mdi:arrow-down-bold"></ha-icon>${this.t("btn_down")}</button>
        <button class="btn sun" @click=${()=>this._coverAction(sh,"sun",true)}><ha-icon icon="mdi:sun-wireless-outline"></ha-icon>${this.t("btn_sun")}</button>
        <button class="btn vent" @click=${()=>this._coverAction(sh,"vent",true)}><ha-icon icon="mdi:air-filter"></ha-icon>${this.t("btn_vent")}</button>
      </div></div>`;
  }
  /* Reine Anzeige. Der Wert kommt direkt aus Home Assistant und entscheidet
     nichts – wer ihn als Bedingung will, traegt ihn beim Sonnenschutz ein. */
  _renderRoomTemp(area){
    const id=String(area.temp_sensor||"").trim();
    if(!id)return "";
    const st=this.hass?.states?.[id];
    if(!st)return "";
    const raw=st.state;
    if(raw==null||["unknown","unavailable",""].includes(String(raw)))return "";
    const unit=st.attributes?.unit_of_measurement||"";
    const num=Number(raw);
    const val=Number.isFinite(num)?num.toFixed(1):String(raw);
    return html`<div class="sun-row room-temp">
      <ha-icon icon="mdi:thermometer"></ha-icon>
      <span>${this.t("dash_room_temp")}: <b>${val}${unit?" "+unit:""}</b></span></div>`;
  }
  _renderSunProtectInfo(area,d){
    const id=area.id||"";
    const st=d.sun_protect_status?.[id]||{};
    const elev=d.sun?.elevation;
    const eMin=st.elevation_min??area.elevation_min??0;
    const eMax=st.elevation_max??area.elevation_max??area.elevation_threshold??15;
    const cur=elev!=null?Number(elev).toFixed(1)+"°":"–";
    const active=!!st.active;
    const inRange=!!st.in_range;
    const azEnabled=st.azimuth_enabled??!!area.azimuth_enabled;
    /* "Warte auf passende Sonnenhöhe" stand vorher genau dann da, wenn die
       Höhe bereits passte – wer 0°–90° einstellte, bekam die Meldung den
       ganzen Tag und suchte den Fehler bei der Elevation. Gesagt wird jetzt,
       woran es wirklich hängt. */
    let statusText=this.t("sun_prot_inactive");
    if(active)statusText=this.t("sun_prot_active");
    else if(st.elevation_in_range===false)statusText=this.t("sun_prot_waiting");
    else if(azEnabled&&st.azimuth_in_range===false)statusText=this.t("sun_prot_wrong_dir");
    else if(inRange)statusText=this.t("sun_prot_cond_pending");
    const azMin=st.azimuth_min??area.azimuth_min??90;
    const azMax=st.azimuth_max??area.azimuth_max??270;
    const azCur=st.current_azimuth!=null?Number(st.current_azimuth).toFixed(0)+"°":"–";
    /* Eigener Schalter, nicht der Automatik-Schalter darueber: 35 Grad heute
       und 20 morgen ist ein Grund, die Beschattung zu lassen – kein Grund,
       die Rollladen morgens unten zu lassen. Aus schaltet frei, was gerade
       beschattet ist, statt es stehenzulassen. */
    const protOn=d.sun_protect_modes?.[id]!==false;
    return html`<div class="sun-protect-info ${active?"active":""}">
      <div class="sun-row"><ha-icon icon="mdi:sun-wireless-outline"></ha-icon>
        <span><b>${protOn?statusText:this.t("sun_prot_switched_off")}</b></span>
        <ha-switch class="sun-prot-sw" .checked=${protOn} ?disabled=${!this._isAdmin()}
          @change=${e=>this._toggleSunProtect(id,e.target.checked)}></ha-switch></div>
      <div class="sun-row"><ha-icon icon="mdi:angle-acute"></ha-icon>
        <span>${this.t("sun_prot_range")}: <b>${eMin}° – ${eMax}°</b> · ${this.t("sun_elevation")}: <b>${cur}</b></span></div>
      ${azEnabled?html`<div class="sun-row"><ha-icon icon="mdi:compass-outline"></ha-icon>
        <span>${this.t("sun_prot_direction")}: <b>${Math.round(azMin)}° – ${Math.round(azMax)}°</b> · ${this.t("sun_azimuth")}: <b>${azCur}</b>
        ${st.azimuth_in_range===false?html`<span class="sun-off"> · ${this.t("sun_prot_wrong_dir")}</span>`:""}</span></div>`:""}
    </div>`;
  }
  _renderSunInfo(area,d){
    const sun=d.sun||{};
    /* Nach Sonnenhoehe ruhen die Versaetze; die Zeit kommt vom Backend. */
    const byElev=!!area.sun_by_elevation;
    const offUp=byElev?0:parseInt(area.sunrise_offset)||0;
    const offDown=byElev?0:parseInt(area.sunset_offset)||0;
    const atElev=(v,dflt)=>byElev?html`<span class="sun-off">(${this.t("sun_elevation")} ${Number(v??dflt)}°)</span>`:"";
    const fmtTime=(iso,offsetMin)=>{
      if(!iso)return "–";
      try{const dt=new Date(iso);dt.setMinutes(dt.getMinutes()+offsetMin);return dt.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});}catch(e){return "–";}
    };
    const fmtRaw=(iso)=>{
      if(!iso)return "–";
      try{return new Date(iso).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});}catch(e){return "–";}
    };
    const elev=sun.elevation!=null?sun.elevation.toFixed(1)+"°":"–";
    /* Die tatsächliche Fahrzeit rechnet das Backend: Zeitklammern und der
       Präsenz-Jitter sind hier nicht nachbaubar. Fehlt sie (altes Backend,
       keine sun.sun), bleibt es beim bisherigen Verhalten. */
    const tr=(d.area_triggers||{})[area.id||""]||null;
    const bound=(kind,at)=>{
      if(!kind)return "";
      const lbl=kind==="earliest"?this.t("sun_bound_earliest"):this.t("sun_bound_latest");
      return html`<span class="sun-off">· ${lbl} ${at}</span>`;
    };
    const jitter=(min)=>min?html`<span class="sun-off">· ${this.t("sun_jitter")}: ${min>0?"+":""}${min} min</span>`:"";
    const triggerUp=tr&&tr.up?fmtRaw(tr.up):(offUp?fmtTime(sun.next_rising,offUp):fmtRaw(sun.next_rising));
    const triggerDown=tr&&tr.down?fmtRaw(tr.down):(offDown?fmtTime(sun.next_setting,offDown):fmtRaw(sun.next_setting));
    return html`<div class="sun-info">
      <div class="sun-row"><ha-icon icon="mdi:weather-sunset-up"></ha-icon>
        <span>${this.t("sun_next_rise")}: <b>${fmtRaw(sun.next_rising)}</b></span>
        ${offUp?html`<span class="sun-off">(${this.t("sun_offset")}: ${offUp>0?"+":""}${offUp} min → ${this.t("sun_trigger_up")} <b>${triggerUp}</b>)</span>`:
          html`<span class="sun-off">(${this.t("sun_trigger_up")} <b>${triggerUp}</b>)</span>`}
        ${atElev(area.sun_up_elevation,0)} ${tr?bound(tr.up_bound,tr.up_bound_time):""} ${tr?jitter(tr.up_jitter):""}</div>
      <div class="sun-row"><ha-icon icon="mdi:weather-sunset-down"></ha-icon>
        <span>${this.t("sun_next_set")}: <b>${fmtRaw(sun.next_setting)}</b></span>
        ${offDown?html`<span class="sun-off">(${this.t("sun_offset")}: ${offDown>0?"+":""}${offDown} min → ${this.t("sun_trigger_down")} <b>${triggerDown}</b>)</span>`:
          html`<span class="sun-off">(${this.t("sun_trigger_down")} <b>${triggerDown}</b>)</span>`}
        ${atElev(area.sun_down_elevation,-6)} ${tr?bound(tr.down_bound,tr.down_bound_time):""} ${tr?jitter(tr.down_jitter):""}</div>
      <div class="sun-row"><ha-icon icon="mdi:angle-acute"></ha-icon>
        <span>${this.t("sun_elevation")}: <b>${elev}</b></span></div>
    </div>`;
  }
  _renderTimeInfo(area){
    const isWeekend=(()=>{const day=(new Date()).getDay();return day===0||day===6;})();
    const wUp=area.time_up||"07:00";
    const wDown=area.time_down||"19:00";
    const weUp=area.time_we_up||wUp;
    const weDown=area.time_we_down||wDown;
    const isGerman=this._lang==="de";
    const activePrefix=isGerman?"Heute aktiv":"Active today";
    const activeProfile=isWeekend
      ? (isGerman?"Wochenendprofil":"Weekend profile")
      : (isGerman?"Wochenprofil":"Weekday profile");
    return html`<div class="time-info ${isWeekend?"weekend":""}">
      <div class="sun-row"><ha-icon icon="mdi:calendar-today"></ha-icon>
        <span>${activePrefix}: <b>${activeProfile}</b></span></div>
      <div class="sun-row"><ha-icon icon="mdi:calendar-week"></ha-icon>
        <span>${this.t("f_time_up")}: <b>${wUp}</b> · ${this.t("f_time_down")}: <b>${wDown}</b></span></div>
      <div class="sun-row"><ha-icon icon="mdi:calendar-weekend"></ha-icon>
        <span>${this.t("f_time_we_up")}: <b>${weUp}</b> · ${this.t("f_time_we_down")}: <b>${weDown}</b></span></div>
    </div>`;
  }
  /* Adventszeit: nur in der Saison (das Backend liefert dann einen Eintrag). */
  _renderAdventInfo(area,d){
    const adv=d?.advent?.[area.id];
    if(!adv)return "";
    const trig=adv.trigger?(this.hass?.states?.[adv.trigger]?.attributes?.friendly_name||adv.trigger):"";
    const parts=adv.closed_fully?[html`${this.t("dash_advent_done")}`]:[
      adv.late?html`${this.t("dash_advent_late")} <b>${adv.late}</b>`:"",
      trig?html`${this.t("dash_advent_trigger")} ${trig}`:""].filter(Boolean);
    return html`<div class="sun-row advent-row"><span>🎄</span>
      <span>${this.t("sec_advent")}${parts.length?html`: ${parts.map((x,i)=>html`${i?" · ":""}${x}`)}`:""}</span></div>`;
  }
  /* Tag und Monat als TT.MM.; gespeichert als MM-DD wie im Backend. Leer
     bedeutet den Rueckfall, den der Platzhalter nennt. */
  _mdField(obj,key,label,placeholder){
    const raw=String(obj[key]||"");
    const m=raw.match(/(\d{1,2})-(\d{1,2})$/);
    const shown=m?`${m[2].padStart(2,"0")}.${m[1].padStart(2,"0")}.`:"";
    const bad=this.__mdBad?.[key];
    return html`<div class="field"><label>${label}</label>
      <input type="text" inputmode="numeric" placeholder="${placeholder}" .value=${bad??shown}
        @change=${e=>{const v=e.target.value.trim();this.__mdBad=this.__mdBad||{};
          if(!v){obj[key]="";delete this.__mdBad[key];this.requestUpdate();return;}
          const p=v.match(/^(\d{1,2})\.(\d{1,2})\.?$/);
          const day=p&&Number(p[1]),mon=p&&Number(p[2]);
          if(p&&mon>=1&&mon<=12&&day>=1&&day<=new Date(2024,mon,0).getDate()){
            obj[key]=`${String(mon).padStart(2,"0")}-${String(day).padStart(2,"0")}`;delete this.__mdBad[key];}
          else this.__mdBad[key]=v;
          this.requestUpdate();}}>
      ${bad!=null?html`<div class="hint warn">⚠️ ${this.t("f_md_invalid")}</div>`:""}</div>`;
  }
  _renderBrightnessInfo(area){
    const luxDown=Number.isFinite(Number(area.lux_down))?Number(area.lux_down):400;
    const luxUp=Number.isFinite(Number(area.lux_up))?Number(area.lux_up):500;
    const rawRef=(area.brightness_sensor||"").trim();
    const sensorId=this._resolveBrightnessSensorEntity(this.hass,rawRef);
    const luxNow=this._readLux(this.hass,sensorId);
    const st=sensorId&&this.hass?.states?.[sensorId];
    const sensorLabel=rawRef?(st?.attributes?.friendly_name||sensorId||rawRef):"";
    const wUpFrom=area.w_up_from||"05:00";
    const wUpTo=area.w_up_to||"09:00";
    const wDownFrom=area.w_down_from||"16:00";
    const wDownTo=area.w_down_to||"23:59";
    const weUpFrom=area.we_up_from||"07:00";
    const weUpTo=area.we_up_to||"10:00";
    const weDownFrom=area.we_down_from||"16:00";
    const weDownTo=area.we_down_to||"23:59";
    const luxDisp=luxNow!=null&&!Number.isNaN(luxNow)?`${Number(luxNow).toFixed(1)} lx`:"–";
    return html`<div class="brightness-info">
      <div class="sun-row"><ha-icon icon="mdi:brightness-6"></ha-icon>
        <span>${this.t("dash_current_lux")}: <b>${luxDisp}</b>${rawRef?html`<span class="sun-off"> · ${sensorLabel}</span>`:""}</span></div>
      <div class="sun-row"><ha-icon icon="mdi:weather-sunny-alert"></ha-icon>
        <span>${this.t("f_lux_down")}: <b>${luxDown} lx</b> · ${this.t("f_lux_up")}: <b>${luxUp} lx</b></span></div>
      <div class="sun-row"><ha-icon icon="mdi:calendar-week"></ha-icon>
        <span>${this.t("f_w_up_from")}: <b>${wUpFrom}</b> – <b>${wUpTo}</b> · ${this.t("f_w_down_from")}: <b>${wDownFrom}</b> – <b>${wDownTo}</b></span></div>
      <div class="sun-row"><ha-icon icon="mdi:calendar-weekend"></ha-icon>
        <span>${this.t("f_we_up_from")}: <b>${weUpFrom}</b> – <b>${weUpTo}</b> · ${this.t("f_we_down_from")}: <b>${weDownFrom}</b> – <b>${weDownTo}</b></span></div>
    </div>`;
  }

  _newArea(){
    return {id:"",name:"",mode:"time",drive_delay:10,workday_sensor:"",random_offset:0,manual_override:"never",sun_protect_enabled:false,elevation_min:0,elevation_max:90,shade_hold:0,azimuth_enabled:false,azimuth_min:90,azimuth_max:270,season_from:"",season_to:"",shade_from:"",shade_to:"",sun_cond_close_entity:"",sun_cond_frost_entity:"",vent_enabled:false,sun_cond_vent_a_entity:"",sun_cond_vent_b_entity:"",sun_cond_a_entity:"",sun_cond_a_on_above:"",sun_cond_a_off_below:"",sun_cond_b_entity:"",sun_cond_b_on_above:"",sun_cond_b_off_below:"",sun_cond_c_entity:"",sun_cond_d_entity:"",down_light_entity:"",down_light_brightness:40,time_up:"07:00",time_down:"19:00",time_we_up:"08:00",time_we_down:"20:00",sunrise_offset:0,sunset_offset:0,brightness_sensor:"",lux_down:400,lux_up:500,lux_hold:0,b_latest_up_enabled:false,b_latest_up:"09:00",b_we_latest_up:"",b_latest_down_enabled:false,b_latest_down:"18:00",b_we_latest_down:"",w_up_from:"05:00",w_up_to:"09:00",w_down_from:"16:00",w_down_to:"23:59",we_up_from:"07:00",we_up_to:"10:00",we_down_from:"16:00",we_down_to:"23:59",_isNew:true};
  }
  _newShutter(d){
    return {cover_entity_id:"",name:"",window_entity_id:"",window_open_state:"on",window_tilted_state:"none",position_when_window_open:100,position_when_window_tilted:50,lock_protection:false,window_tilted_entity_id:"",min_position_when_open:20,area_up_id:d.areas[0]?.id||"",area_down_id:d.areas[0]?.id||"",position_open:100,position_closed:0,position_sun_protect:50,position_closed_alt:"",position_closed_frost:"",sun_geometry_override:false,tilt_enabled:false,tilt_open:100,tilt_closed:0,tilt_sun_protect:30,drive_after_close:false,window_close_debounce:5,blind_drive:false,_isNew:true,_index:null};
  }
  _areaIdFromName(name){
    return String(name||"").toLowerCase().replace(/[äÄ]/g,"ae").replace(/[öÖ]/g,"oe").replace(/[üÜ]/g,"ue").replace(/[ß]/g,"ss").replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"")||"area";
  }

  /* ─── Areas Tab ─── */
  /* Wie bei den Rollladen: ein zweiter Bereich wie der erste, ohne alles neu
     einzustellen. Bleiben: ID und Name, und das Licht der Folgeaktion – das
     haengt am Raum, ein kopiertes wuerde das Licht im anderen Zimmer schalten. */
  static get AREA_COPY_KEEP(){return ["id","name","down_light_entity","_isNew","_index"];}
  _renderAreaCopyFrom(d,a){
    const T=k=>this.t(k);
    const others=this._sortedAreas(d).filter(o=>o.id&&o.id!==a.id);
    if(!others.length)return "";
    const pick=this._copyAreaFrom||"";
    return html`<div class="field"><label>${T("f_copy_from")}</label>
      <div class="copy-row">
        <select .value=${pick} @change=${e=>{this._copyAreaFrom=e.target.value;this.requestUpdate();}}>
          <option value="">${T("f_copy_pick_area")}</option>
          ${others.map(o=>html`<option value="${o.id}" ?selected=${pick===o.id}>${o.name||o.id}</option>`)}
        </select>
        <button class="btn" ?disabled=${!pick} @click=${()=>this._applyAreaCopyFrom(others)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>${T("f_copy_btn")}</button>
      </div>
      <div class="hint">${T("f_copy_hint_area")}</div></div>`;
  }
  _applyAreaCopyFrom(others){
    const src=others.find(o=>o.id===this._copyAreaFrom);
    const target=this._editArea;
    if(!src||!target)return;
    const keep=this.constructor.AREA_COPY_KEEP;
    for(const [k,v] of Object.entries(src)){
      if(keep.includes(k))continue;
      target[k]=Array.isArray(v)?[...v]:(v&&typeof v==="object"?JSON.parse(JSON.stringify(v)):v);
    }
    this._copyAreaFrom="";
    this.requestUpdate();
  }
  _renderAreas(d){
    if(!this._editArea)this._copyAreaFrom="";
    if(this._editArea)return this._renderAreaForm(d);
    if(this._wizOpen&&this._isAdmin())return this._renderWizard(d);
    return html`
      <div style="margin-bottom:16px"><button class="btn add" @click=${()=>{this._editArea=this._newArea();this.requestUpdate();}}><ha-icon icon="mdi:plus"></ha-icon>${this.t("add_area")}</button>
        ${this._isAdmin()?html`<button class="btn preset" @click=${()=>this._wizStart()}><ha-icon icon="mdi:auto-fix"></ha-icon>${this.t("wiz_again")}</button>`:""}</div>
      ${!d.areas?.length?html`<div class="empty">${this.t("empty_areas_list")}</div>`:
        this._isMobile?html`
          <div class="grid">
            ${this._sortedAreas(d).map(a=>{const id=a.id||"";const cnt=d.shutters.filter(s=>s.area_up_id===id||s.area_down_id===id).length;
              const name=a.name||id||"–";
              const mode=a.mode||"time";
              return html`<div class="card">
                <div class="card-hdr">
                  <div class="ic"><ha-icon icon="mdi:map-marker"></ha-icon></div>
                  <div class="info">
                    <h2 style="margin:0;font-size:16px">${name}</h2>
                    <span style="font-size:12px">${this._modeName(mode)} · ${cnt} ${this.t("shutter_s")}${cnt===1?"":"n"}</span>
                  </div>
                </div>
                <div class="row-actions">
                  <button class="btn edit" @click=${()=>{this._editArea={...a,_isNew:false};this.requestUpdate();}}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn" title="${this.t("btn_duplicate")}" @click=${()=>this._duplicateArea(a)}><ha-icon icon="mdi:content-duplicate"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteArea(id)}><ha-icon icon="mdi:delete"></ha-icon></button>
                </div>
              </div>`;})}
          </div>
        `:html`
          <div class="card"><div class="table-wrap"><table>
            <tr><th>${this.t("col_name")}</th><th>${this.t("col_id")}</th><th>${this.t("col_mode")}</th><th>${this.t("col_shutters")}</th><th></th></tr>
            ${this._sortedAreas(d).map(a=>{const id=a.id||"";const cnt=d.shutters.filter(s=>s.area_up_id===id||s.area_down_id===id).length;
              return html`<tr>
                <td><strong>${a.name||id}</strong></td><td style="color:var(--txt2)">${id}</td>
                <td><span class="chip ${a.mode||"time"}">${this._modeName(a.mode)}</span></td>
                <td>${cnt}</td>
                <td style="text-align:right">
                  <button class="btn edit" @click=${()=>{this._editArea={...a,_isNew:false};this.requestUpdate();}}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn" title="${this.t("btn_duplicate")}" @click=${()=>this._duplicateArea(a)}><ha-icon icon="mdi:content-duplicate"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteArea(id)}><ha-icon icon="mdi:delete"></ha-icon></button></td></tr>`;})}
          </table></div></div>
        `}`;
  }
  _renderAreaForm(){
    const a=this._editArea;const m=a.mode||"time";const T=k=>this.t(k);
    this.__hidden=0;
    /* Kein requestUpdate() beim Tippen: Jedes Re-Render setzt .value neu und
       reißt damit die Cursorposition bzw. den nativen Zeit-Dialog weg. Der
       Wert steht im Objekt, gerendert werden muss dafür nichts. */
    const f=(k,lbl,type="text")=>html`<div class="field"><label>${lbl}</label><input type="${type}" .value=${a[k]??""} @input=${e=>{a[k]=type==="number"?Number(e.target.value):e.target.value;}}></div>`;
    /* Zahl, die auch leer bleiben darf: Number("") wäre 0 – und 0 ist hier
       eine gültige Schranke ("ab Sonnenuntergang"), nicht "aus". */
    const numOpt=(k,lbl)=>html`<div class="field"><label>${lbl}</label><input type="number" .value=${a[k]??""}
      @input=${e=>{const v=e.target.value.trim();a[k]=v===""?"":Number(v);}}
      @change=${()=>this.requestUpdate()}></div>`;
    const tm=(k,lbl)=>this._timeField(a,k,lbl);
    // Klammern dürfen leer bleiben, deshalb allowEmpty.
    const bd=(k,lbl,dflt)=>this._timeField(a,k,lbl,dflt,true);
    const rng=(k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      ${zeroMarked(min,max,html`<input type="range" min="${min}" max="${max}" step="${step}" .value=${a[k]??min} @input=${e=>{a[k]=Number(e.target.value);this.requestUpdate();}}>`)}
      <span class="slider-val">${a[k]??min}${suffix}</span></div></div>`;
    /* Schieber mit offenem Ende. Lux ist die einzige Zahl in diesem Formular,
       deren sinnvoller Bereich um Zehnerpotenzen auseinanderliegt: ein paar
       hundert an einem Innensensor, Zehntausende an der Aussenwand. Der
       Schieber deckt den Feinbereich ab, das Feld daneben nimmt jeden Wert.
       Vorher war bei 1000 Schluss – Wolf stand mit 1000/981 am Anschlag und
       hat genau das gemeldet. Der Schieber selbst wird geklemmt dargestellt,
       ohne den Wert anzufassen: 30000 bleibt 30000, auch wenn er ganz rechts
       steht. */
    const rngOpen=(k,lbl,min,max,step=1,suffix="")=>{
      const raw=Number(a[k]);
      const v=Number.isFinite(raw)?raw:min;
      return html`<div class="field"><label>${lbl}</label><div class="slider-row">
        <input type="range" min="${min}" max="${max}" step="${step}" .value=${Math.min(Math.max(v,min),max)}
          @input=${e=>{a[k]=Number(e.target.value);this.requestUpdate();}}>
        ${/* Kein requestUpdate() bei jedem Tastendruck: Lit schreibt sonst
             mitten im Tippen .value neu, und auf manchen Android-WebViews
             springt der Cursor oder das Zeichen geht verloren – gemeldet als
             "der Lux-Wert laesst sich auf dem Tablet nicht aendern", waehrend
             es auf dem Telefon ging. Der Wert wird trotzdem bei jedem
             Tastendruck uebernommen, gespeichert werden kann also auch ohne
             Verlassen des Feldes; neu gezeichnet (und der Schieber
             nachgezogen) wird erst beim Verlassen. */""}
        <input class="slider-num" type="number" inputmode="numeric" min="${min}" step="${step}" .value=${a[k]??""}
          @input=${e=>{const t=e.target.value.trim();a[k]=t===""?"":Number(t);}}
          @change=${()=>this.requestUpdate()}>
        <span class="slider-unit">${suffix}</span></div></div>`;
    };
    const ep=(k,lbl,domains,hint=null)=>this._entityField(a,k,lbl,domains,hint);
    return html`<div class="form"><h3>${a._isNew?T("add_area"):T("edit_area")}</h3>

      ${this._sec("mdi:tag-outline","sec_basics","sec_basics_sub",html`
      ${f("name",T("f_name"))}
      ${a._isNew?"":html`<div class="field"><label>${T("col_id")}</label><input disabled .value=${a.id}></div>`}
      ${this._renderAreaCopyFrom(this._data,a)}
      <div class="field"><label>${T("f_mode")}</label>
        <select .value=${m} @change=${e=>{a.mode=e.target.value;this.requestUpdate();}}>
          <option value="time" ?selected=${m==="time"}>${T("mode_time")}</option>
          <option value="brightness" ?selected=${m==="brightness"}>${T("mode_brightness")}</option>
          <option value="sun" ?selected=${m==="sun"}>${T("mode_sun")}</option>
          ${this._expert()||m==="none"?html`<option value="none" ?selected=${m==="none"}>${T("mode_none")}</option>`:""}</select></div>
      ${m==="none"?html`<div class="hint">${T("mode_none_hint")}</div>`:""}
      ${this._adv(a.drive_delay!=null&&Number(a.drive_delay)!==10,html`${rng("drive_delay",T("f_drive_delay"),0,120,1,"s")}`)}
      ${this._adv(!!a.temp_sensor,html`${ep("temp_sensor",T("f_temp_sensor"),["sensor"],HINTS.temperature)}
      <div class="hint">${T("f_temp_sensor_hint")}</div>`)}

      ${/* Ohne Zeitplan bleiben Zeitplan- und Kalenderabschnitt weg: beide
           beschreiben ausschliesslich Fahrten nach Uhr, Lux oder Sonnenstand,
           und ein Feld, das gespeichert wird und nichts tut, ist hier schon
           mehrfach als Fehler zurückgekommen. Die Werte selbst bleiben in den
           Optionen stehen und gelten wieder, sobald ein Modus gewählt wird. */""}
      `)}${m==="none"?"":this._sec(MODE_ICONS[m]||"mdi:clock-outline","sec_schedule","sec_schedule_"+m,html`
      ${m==="time"?html`${tm("time_up",T("f_time_up"))}${tm("time_down",T("f_time_down"))}${tm("time_we_up",T("f_time_we_up"))}${tm("time_we_down",T("f_time_we_down"))}`:
        m==="sun"?html`${a.sun_by_elevation
          ?html`${rng("sun_up_elevation",T("f_sun_up_elev"),-18,30,0.5,"°")}${rng("sun_down_elevation",T("f_sun_down_elev"),-18,30,0.5,"°")}`
          :html`${rng("sunrise_offset",T("f_sunrise_off"),-60,60,1," min")}${rng("sunset_offset",T("f_sunset_off"),-60,60,1," min")}
          <div class="hint">${T("f_sun_off_hint")}</div>`}
          ${this._adv(!!a.sun_by_elevation,html`<div class="field"><label><input type="checkbox" .checked=${!!a.sun_by_elevation}
            @change=${e=>{a.sun_by_elevation=e.target.checked;
              /* Sonst zeigt der Schieber sein Minimum, gefahren wird die Vorgabe. */
              if(a.sun_by_elevation){if(a.sun_up_elevation==null)a.sun_up_elevation=0;if(a.sun_down_elevation==null)a.sun_down_elevation=-6;}
              this.requestUpdate();}}> ${T("f_sun_by_elev")}</label>
            <div class="hint">${T("f_sun_by_elev_hint")}</div></div>`)}
          ${this._adv(["sun_earliest_up","sun_latest_up","sun_earliest_down","sun_latest_down","sun_we_earliest_up","sun_we_latest_up","sun_we_earliest_down","sun_we_latest_down"].some(k=>!!a[k]),html`<div class="hint" style="margin-top:10px"><b>${T("f_bounds_title")}</b><br>${T("f_bounds_hint")}</div>
          ${bd("sun_earliest_up",T("f_earliest_up"),"07:30")}${bd("sun_latest_up",T("f_latest_up"),"09:00")}
          ${bd("sun_earliest_down",T("f_earliest_down"),"17:00")}${bd("sun_latest_down",T("f_latest_down"),"22:30")}
          <div class="hint">${T("f_bounds_we_hint")}</div>
          ${bd("sun_we_earliest_up",T("f_we_earliest_up"),"08:00")}${bd("sun_we_latest_up",T("f_we_latest_up"),"09:00")}
          ${bd("sun_we_earliest_down",T("f_we_earliest_down"),"17:00")}${bd("sun_we_latest_down",T("f_we_latest_down"),"22:30")}`)}`:
        html`${ep("brightness_sensor",T("f_brightness_sensor"),["sensor"],HINTS.illuminance)}${rngOpen("lux_up",T("f_lux_up"),0,2000,10,"lx")}${rngOpen("lux_down",T("f_lux_down"),0,2000,10,"lx")}
          <div class="hint">${T("f_lux_hint")}</div>
          ${this._adv(Number(a.lux_hold)>0,html`${rng("lux_hold",T("f_lux_hold"),0,60,1," min")}
          <div class="hint">${T("f_lux_hold_hint")}</div>`)}
          ${/* Hoch gilt oberhalb, Runter unterhalb. Liegt die Hoch-Schwelle
               darunter, ist dazwischen beides zugleich wahr – solange sich die
               Zeitfenster nicht überschneiden fällt das niemandem auf, danach
               pendelt der Rollladen. */""}
          ${Number(a.lux_up??500)<=Number(a.lux_down??400)&&luxWindowsOverlap(a)?html`<div class="hint warn">⚠️ ${T("f_lux_wrong_way")}</div>`:""}
          ${tm("w_up_from",T("f_w_up_from"))}${tm("w_up_to",T("f_w_up_to"))}${tm("w_down_from",T("f_w_down_from"))}${tm("w_down_to",T("f_w_down_to"))}
          ${tm("we_up_from",T("f_we_up_from"))}${tm("we_up_to",T("f_we_up_to"))}${tm("we_down_from",T("f_we_down_from"))}${tm("we_down_to",T("f_we_down_to"))}
          ${this._adv([a.b_down_after_sunset,a.b_up_before_sunrise].some(v=>v!==""&&v!=null),html`<div class="hint" style="margin-top:10px"><b>${T("f_sunbound_title")}</b><br>${T("f_sunbound_hint")}</div>
          ${numOpt("b_down_after_sunset",T("f_b_down_sunset"))}
          ${numOpt("b_up_before_sunrise",T("f_b_up_sunrise"))}
          ${/* Eine 0 ist eine Grenze (erst ab Sonnenaufgang), nur das leere
               Feld ist keine – Linos öffnete deshalb heute erst um 07:30. */""}
          <div class="hint">${T("f_sunbound_empty")}</div>
          ${[a.b_down_after_sunset,a.b_up_before_sunrise].some(v=>v!==""&&v!=null&&Number(v)===0)?html`<div class="hint warn">⚠️ ${T("f_sunbound_zero")}</div>`:""}`)}
          ${/* Die Zeitfenster oben erlauben nur, sie lösen nie aus. In der
               dunklen Jahreszeit wird die Hoch-Schwelle nie erreicht – dafür
               diese Frist. Abschaltbar, weil sie sonst in jeder zufriedenen
               Anlage anfinge, Rollläden zu bewegen. */""}
          ${this._adv(!!a.b_latest_up_enabled||!!a.b_latest_down_enabled,html`<div class="hint" style="margin-top:10px"><b>${T("f_blatest_title")}</b><br>${T("f_blatest_hint")}</div>
          <div class="field"><label><input type="checkbox" .checked=${!!a.b_latest_up_enabled}
            @change=${e=>{a.b_latest_up_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_blatest_up_enabled")}</label></div>
          ${a.b_latest_up_enabled?html`${tm("b_latest_up",T("f_latest_up"))}
            ${bd("b_we_latest_up",T("f_we_latest_up"),"09:00")}`:""}
          <div class="field"><label><input type="checkbox" .checked=${!!a.b_latest_down_enabled}
            @change=${e=>{a.b_latest_down_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_blatest_down_enabled")}</label></div>
          ${a.b_latest_down_enabled?html`${tm("b_latest_down",T("f_latest_down"))}
            ${bd("b_we_latest_down",T("f_we_latest_down"),"18:00")}`:""}`)}`}

      `)}${m==="none"?"":this._xsec(!!a.workday_sensor||Number(a.random_offset)>0||(a.manual_override||"never")!=="never","mdi:calendar-check","sec_calendar","sec_calendar_sub",html`
      ${ep("workday_sensor",T("f_workday_sensor"),["binary_sensor"],HINTS.workday)}
      <div class="hint">${T("f_workday_hint")}</div>
      ${rng("random_offset",T("f_random_offset"),0,60,1," min")}
      <div class="hint">${T("f_random_offset_hint")}</div>
      <div class="field"><label>${T("f_manual_override")}</label>
        <select .value=${a.manual_override||"never"} @change=${e=>{a.manual_override=e.target.value;this.requestUpdate();}}>
          ${OVERRIDE_OPTS.map(o=>html`<option value="${o}" ?selected=${(a.manual_override||"never")===o}>${T("f_override_"+o)}</option>`)}
        </select><div class="hint">${T("f_manual_override_hint")}</div></div>

      `)}${this._xsec(!!a.sun_protect_enabled,"mdi:sun-wireless-outline","sec_sunprotect","sec_sunprotect_sub",html`
      <div class="field"><label><input type="checkbox" .checked=${!!a.sun_protect_enabled} @change=${e=>{a.sun_protect_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_sun_protect")}</label></div>
      ${a.sun_protect_enabled?html`
        <div class="field"><label><input type="checkbox" .checked=${a.elevation_enabled!==false}
          @change=${e=>{a.elevation_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_elev_enabled")}</label>
          <div class="hint">${T("f_elev_enabled_hint")}</div></div>
        ${a.elevation_enabled!==false?html`
          ${rng("elevation_min",T("f_elev_min"),-5,45,0.5,"°")}${rng("elevation_max",T("f_elev_max"),-5,90,0.5,"°")}`:""}
        ${rng("shade_hold",T("f_shade_hold"),0,120,5," min")}
        <div class="hint">${T("f_shade_hold_hint")}</div>
        <div class="field"><label><input type="checkbox" .checked=${!!a.azimuth_enabled} @change=${e=>{a.azimuth_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_azimuth")}</label>
          <div class="hint">${T("f_azimuth_hint")}</div></div>
        ${a.azimuth_enabled?html`
          <div class="field"><label>${T("f_azimuth_preset")}</label>
            <div class="preset-row">${COMPASS_PRESETS.map(p=>html`
              <button class="btn preset ${(Number(a.azimuth_min)===p.min&&Number(a.azimuth_max)===p.max)?"active":""}"
                @click=${()=>{a.azimuth_min=p.min;a.azimuth_max=p.max;this.requestUpdate();}}>${T("compass_"+p.key)}</button>`)}
            </div></div>
          ${rng("azimuth_min",T("f_azimuth_min"),0,360,5,"°")}${rng("azimuth_max",T("f_azimuth_max"),0,360,5,"°")}`:""}
        <div class="field"><label>${T("f_season")}</label>
          <div class="time-row">
            <select .value=${String(a.season_from||"")} @change=${e=>{a.season_from=e.target.value;this.requestUpdate();}}>
              <option value="">${T("f_season_all")}</option>
              ${MONTHS.map(m=>html`<option value="${m}" ?selected=${String(a.season_from)===String(m)}>${T("month_"+m)}</option>`)}
            </select><span class="time-sep">–</span>
            <select .value=${String(a.season_to||"")} @change=${e=>{a.season_to=e.target.value;this.requestUpdate();}}>
              <option value="">${T("f_season_all")}</option>
              ${MONTHS.map(m=>html`<option value="${m}" ?selected=${String(a.season_to)===String(m)}>${T("month_"+m)}</option>`)}
            </select></div>
          <div class="hint">${T("f_season_hint")}</div></div>
        ${/* Elevation, Azimut, Bedingungen und Saison beschreiben die Sonne –
             diese beiden den Haushalt. Sie stehen deshalb ans Ende des Blocks,
             nach allem, was mit dem Sonnenstand zu tun hat. Beide einzeln
             optional: "erst ab 09:00" ist fuer sich eine gueltige Einstellung
             und war genau das Gefragte. */""}
        ${bd("shade_from",T("f_shade_from"),"09:00")}
        ${bd("shade_to",T("f_shade_to"),"20:00")}
        <div class="hint">${T("f_shade_hours_hint")}</div>
        ${/* Zwei Haken zum Verhalten, nicht zur Bedingung: der eine sagt, was
             am Ende des Beschattungstags passiert, der andere, ob die
             Beschattung einen noch geschlossenen Rollladen anfassen darf. */""}
        <div class="field"><label><input type="checkbox" .checked=${!!a.shade_release_opens}
          @change=${e=>{a.shade_release_opens=e.target.checked;this.requestUpdate();}}> ${T("f_shade_release_opens")}</label>
          <div class="hint">${T("f_shade_release_opens_hint")}</div></div>
        <div class="field"><label><input type="checkbox" .checked=${!!a.shade_only_when_open}
          @change=${e=>{a.shade_only_when_open=e.target.checked;this.requestUpdate();}}> ${T("f_shade_only_when_open")}</label>
          <div class="hint">${T("f_shade_only_when_open_hint")}</div></div>
        <div class="hint" style="margin-top:10px"><b>${T("f_sun_cond_title")}</b><br>${T("f_sun_cond_hint")}</div>
        ${this._renderConditionSlots(a,ep)}
        ${["a","b","c","d"].some(x=>a[`sun_cond_${x}_entity`])?html`<div class="field"><label><input type="checkbox" .checked=${!!a.shade_needs_sensors}
          @change=${e=>{a.shade_needs_sensors=e.target.checked;this.requestUpdate();}}> ${T("f_shade_needs_sensors")}</label>
          <div class="hint">${T("f_shade_needs_sensors_hint")}</div></div>`:""}
        ${/* Zweite Beschattungsposition: die Bedingung steht am Bereich, die
             Position am Rollladen – dasselbe Paar wie beim abweichenden
             Schliessen. Ohne hinterlegte Position an einem Rollladen bleibt
             der Slot fuer ihn wirkungslos, deshalb der Verweis darunter. */""}
        <div class="hint" style="margin-top:10px"><b>${T("f_sp_alt_title")}</b><br>${T("f_sp_alt_hint")}</div>
        ${ep("sun_cond_sp_alt_entity",T("f_sp_alt_cond"),COND_DOMAINS,HINTS.condition)}
        ${a.sun_cond_sp_alt_entity?this._renderCondDetail(a,"sp_alt",a.sun_cond_sp_alt_entity):""}
        ${/* Beschattungsstufen: bis zu drei Bedingungen am Bereich, Position und
             Lamellen je Stufe am Rollladen. Hoehere Stufe gewinnt. */""}
        <div class="hint" style="margin-top:10px"><b>${T("f_sp_lvl_title")}</b><br>${T("f_sp_lvl_hint")}</div>
        ${[1,2,3].map(n=>html`${ep(`sun_cond_sp_l${n}_entity`,`${T("f_sp_lvl_cond")} ${n}`,COND_DOMAINS,HINTS.condition)}
          ${a[`sun_cond_sp_l${n}_entity`]?this._renderCondDetail(a,`sp_l${n}`,a[`sun_cond_sp_l${n}_entity`]):""}`)}
        ${rng("shade_level_hold",T("f_sp_lvl_hold"),0,120,5," min")}
        <div class="hint">${T("f_sp_lvl_hold_hint")}</div>
        <div class="field"><label><input type="checkbox" .checked=${!!a.shade_pause_on_hand}
          @change=${e=>{a.shade_pause_on_hand=e.target.checked;this.requestUpdate();}}> ${T("f_shade_pause")}</label>
          <div class="hint">${T("f_shade_pause_hint")}</div></div>
        ${a.shade_pause_on_hand?rng("shade_pause_max",T("f_shade_pause_max"),0,480,15," min"):""}`:""}

      `)}${this._xsec(!!a.sun_cond_close_entity,"mdi:arrow-collapse-down","sec_altclose","sec_altclose_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      <div class="hint">${T("f_close_cond_hint")}</div>
      ${ep("sun_cond_close_entity",T("f_close_cond")+" 1",COND_DOMAINS,HINTS.condition)}
      ${a.sun_cond_close_entity?this._renderCondDetail(a,"close",a.sun_cond_close_entity):""}
      ${/* Die zweite erst anbieten, wenn die erste steht – zwei leere Felder
           uebereinander sehen nach Pflicht aus. Beide muessen zutreffen. */""}
      ${a.sun_cond_close_entity?html`
        ${ep("sun_cond_close_b_entity",T("f_close_cond")+" 2",COND_DOMAINS,HINTS.condition)}
        ${a.sun_cond_close_b_entity?this._renderCondDetail(a,"close_b",a.sun_cond_close_b_entity):""}
        <div class="hint">${T("f_close_cond_both_hint")}</div>`:""}

      `)}${this._xsec(!!a.sun_cond_frost_entity,"mdi:snowflake-alert","sec_frost","sec_frost_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      <div class="hint">${T("f_frost_cond_hint")}</div>
      <div class="hint">${T("f_frost_cond_sensor")}</div>
      ${ep("sun_cond_frost_entity",T("f_frost_cond"),COND_DOMAINS,HINTS.condition)}
      ${a.sun_cond_frost_entity?this._renderCondDetail(a,"frost",a.sun_cond_frost_entity):""}

      `)}${this._xsec(!!a.vent_enabled,"mdi:air-filter","sec_vent","sec_vent_sub",html`
      <div class="field"><label><input type="checkbox" .checked=${!!a.vent_enabled}
        @change=${e=>{a.vent_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_vent_enabled")}</label>
        <div class="hint">${T("f_vent_hint")}</div></div>
      ${a.vent_enabled?html`
        ${ep("sun_cond_vent_a_entity",T("f_vent_cond")+" 1",COND_DOMAINS,HINTS.condition)}
        ${a.sun_cond_vent_a_entity?this._renderCondDetail(a,"vent_a",a.sun_cond_vent_a_entity):""}
        ${a.sun_cond_vent_a_entity?html`
          ${ep("sun_cond_vent_b_entity",T("f_vent_cond")+" 2",COND_DOMAINS,HINTS.condition)}
          ${a.sun_cond_vent_b_entity?this._renderCondDetail(a,"vent_b",a.sun_cond_vent_b_entity):""}`:""}`:""}

      `)}${this._xsec(!!a.we_no_up||!!a.sun_cond_no_up_entity,"mdi:calendar-weekend","sec_noup","sec_noup_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      <div class="hint">${T("f_noup_intro")}</div>
      <div class="field"><label><input type="checkbox" .checked=${!!a.we_no_up}
        @change=${e=>{a.we_no_up=e.target.checked;this.requestUpdate();}}> ${T("f_we_no_up")}</label>
        <div class="hint">${T("f_we_no_up_hint")}</div></div>
      ${ep("sun_cond_no_up_entity",T("f_no_up_cond"),COND_DOMAINS,HINTS.condition)}
      ${a.sun_cond_no_up_entity?this._renderCondDetail(a,"no_up",a.sun_cond_no_up_entity):""}
      <div class="hint">${T("f_no_up_hint")}</div>
      ${a.sun_cond_no_up_entity&&(m==="time"||m==="sun")?html`<div class="field"><label><input type="checkbox" .checked=${!!a.no_up_catch_up}
        @change=${e=>{a.no_up_catch_up=e.target.checked;this.requestUpdate();}}> ${T("f_no_up_catch_up")}</label>
        <div class="hint">${T("f_no_up_catch_up_hint")}</div></div>`:""}

      `)}${/* Das Gegenstueck fuer den Abend (Tristan, Forum #197): solange jemand
           im Raum ist, wartet die Abendfahrt und kommt nach der Nachlaufzeit.
           Kein Haken fuers Nachholen wie bei no_up: eine Abendfahrt, die nie
           kommt, laesst das Haus die ganze Nacht offen. */""}${this._xsec(!!a.sun_cond_no_down_entity,"mdi:account-clock-outline","sec_nodown","sec_nodown_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      ${ep("sun_cond_no_down_entity",T("f_no_down_cond"),COND_DOMAINS,HINTS.condition)}
      ${a.sun_cond_no_down_entity?this._renderCondDetail(a,"no_down",a.sun_cond_no_down_entity):""}
      <div class="hint">${T("f_no_down_hint")}</div>
      ${a.sun_cond_no_down_entity?html`${/* Ohne gespeicherten Wert gilt im Backend 5 – der Schieber zeigt das
             auch, statt bei 0 zu stehen und "sofort" vorzutaeuschen. */""}
        <div class="field"><label>${T("f_no_down_delay")}</label><div class="slider-row">
          <input type="range" min="0" max="60" step="1" .value=${a.no_down_delay??5} @input=${e=>{a.no_down_delay=Number(e.target.value);this.requestUpdate();}}>
          <span class="slider-val">${a.no_down_delay??5} min</span></div></div>
        <div class="hint">${T("f_no_down_delay_hint")}</div>
        ${bd("no_down_latest",T("f_no_down_latest"),"23:00")}
        <div class="hint">${T("f_no_down_latest_hint")}</div>`:""}
      `)}${/* Adventszeit (eurofinder #286): der Bereich sagt wann, der Rollladen
           ob und wie weit. Datumsfelder als Text TT.MM., weil die nativen
           Picker in der Mac-App nicht gehen; gespeichert wird MM-DD. */""}${this._xsec(!!a.advent,"mdi:pine-tree","sec_advent","sec_advent_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      <div class="hint">${T("f_advent_intro")}</div>
      <div class="field"><label><input type="checkbox" .checked=${!!a.advent}
        @change=${e=>{a.advent=e.target.checked;if(e.target.checked&&a.advent_close_time==null)a.advent_close_time="22:00";this.requestUpdate();}}> ${T("f_advent_enable")}</label></div>
      ${a.advent?html`
        ${this._mdField(a,"advent_from",T("f_advent_from"),T("f_advent_first"))}
        ${this._mdField(a,"advent_to",T("f_advent_to"),"06.01.")}
        <div class="field"><label>${T("f_advent_evening")}</label>
          ${[["position","f_advent_ev_pos"],["stay","f_advent_ev_stay"]].map(([v,k])=>html`<label class="radio"><input type="radio" name="advent_evening_${a.id||"neu"}"
            .checked=${(a.advent_evening||"position")===v} @change=${()=>{a.advent_evening=v;this.requestUpdate();}}> ${T(k)}</label>`)}</div>
        ${this._timeField(a,"advent_close_time",T("f_advent_time"),"22:00",true)}
        ${this._timeField(a,"advent_close_time_we",T("f_advent_time_we"),"",true)}
        ${ep("advent_close_entity",T("f_advent_entity"),["binary_sensor","input_boolean","switch","light","media_player","person"])}
        ${a.advent_close_entity?html`<div class="field"><label><input type="checkbox" .checked=${!!a.advent_close_invert}
          @change=${e=>{a.advent_close_invert=e.target.checked;this.requestUpdate();}}> ${T("f_advent_invert")}</label></div>`:""}
        ${!a.advent_close_time&&!a.advent_close_entity?html`<div class="hint warn">⚠️ ${T("f_advent_no_trigger")}</div>`:""}
        <div class="hint">${T("f_advent_shutters_hint")}</div>`:""}

      `)}${this._xsec(!!a.down_light_entity,"mdi:lightbulb-outline","sec_light","sec_light_sub",html`
      ${m==="none"?html`<div class="hint warn">⚠️ ${T("f_needs_schedule")}</div>`:""}
      ${ep("down_light_entity",T("f_light_entity"),["light","switch"])}
      ${rng("down_light_brightness",T("f_light_brightness"),0,100,1,"%")}`)}

      ${this._modeHint()}
      <div class="form-actions">
        <button class="btn save" @click=${()=>this._saveArea()}><ha-icon icon="mdi:content-save"></ha-icon>${T("btn_save")}</button>
        <button class="btn cancel" @click=${()=>{this._editArea=null;this.requestUpdate();}}>${T("btn_cancel")}</button></div></div>`;
  }

  /* ─── Shutters Tab ─── */
  /* Beide Listen tragen den Index der *vollen* Liste mit: `save_shutter` und
     `delete_shutter` arbeiten darüber, und ein Index aus einer gefilterten
     Liste zeigte auf den falschen Eintrag. */
  /* Nach Namen sortiert angezeigt (charly166), aber der Index der *vollen*
     Liste faehrt mit: `save_shutter` und `delete_shutter` arbeiten darueber,
     und ein Index aus einer sortierten Liste zeigte auf den falschen Eintrag.
     Deshalb wird erst indiziert und dann sortiert, nie umgekehrt. */
  _byKind(d,kind){
    return (d.shutters||[]).map((s,i)=>({s,i})).filter(x=>kindOf(x.s)===kind)
      .sort((x,y)=>String(x.s.name||x.s.cover_entity_id||"").localeCompare(
        String(y.s.name||y.s.cover_entity_id||""),undefined,
        {sensitivity:"base",numeric:true}));
  }
  _renderShutters(d){
    if(this._editShutter)return this._renderShutterForm(d);
    const areaName=id=>{const a=d.areas.find(x=>x.id===id);return a?a.name:id;};const T=k=>this.t(k);
    const rows=this._byKind(d,KIND_SHUTTER);
    return html`
      <div style="margin-bottom:16px"><button class="btn add" @click=${()=>{this._editShutter=this._newShutter(d);this.requestUpdate();}}><ha-icon icon="mdi:plus"></ha-icon>${T("add_shutter")}</button></div>
      ${!rows.length?html`<div class="empty">${T("empty_shutters_list")}</div>`:
        this._isMobile?html`
          <div class="grid">
            ${rows.map(({s,i})=>{const st=this.hass?.states?.[s.cover_entity_id];
              const friendly=st?.attributes?.friendly_name||"";
              const entityId=s.cover_entity_id||"";
              const title=s.name||friendly||entityId||"–";
              const coverLine=friendly||entityId||"–";
              return html`<div class="card">
                <div class="card-hdr">
                  <div class="ic"><ha-icon icon="mdi:window-shutter"></ha-icon></div>
                  <div class="info">
                    <h2 style="margin:0;font-size:16px">${title}</h2>
                    <span style="font-size:12px">${coverLine}${entityId&&friendly?html`<span class="sun-off"> · ${entityId}</span>`:""}</span>
                  </div>
                </div>
                <div class="auto-row"><span class="lbl">${T("auto")}</span>${this._shutterAutoSwitch(s)}</div>
                <div class="kv">
                  <div class="k">${T("col_area_up")}</div><div class="v">${areaName(s.area_up_id)||"–"}</div>
                  <div class="k">${T("col_area_down")}</div><div class="v">${areaName(s.area_down_id)||"–"}</div>
                  <div class="k">${T("col_window")}</div><div class="v">${s.window_entity_id||"–"}</div>
                </div>
                <div class="row-actions">
                  <button class="btn edit" @click=${()=>{this._copyFrom="";this._editShutter={window_close_debounce:5,...this._shutterForEdit(s,i)};this.requestUpdate();}}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteShutter(i)}><ha-icon icon="mdi:delete"></ha-icon></button>
                </div>
              </div>`;})}
          </div>
        `:html`
          <div class="card"><div class="table-wrap"><table>
            <tr><th>${T("col_name")}</th><th>${T("col_cover")}</th><th>${T("col_area_up")}</th><th>${T("col_area_down")}</th><th>${T("col_window")}</th><th>${T("auto")}</th><th></th></tr>
            ${rows.map(({s,i})=>{const st=this.hass?.states?.[s.cover_entity_id];
              return html`<tr>
                <td><strong>${s.name||"–"}</strong></td>
                <td style="color:var(--txt2)">${st?.attributes?.friendly_name||s.cover_entity_id}</td>
                <td>${areaName(s.area_up_id)}</td><td>${areaName(s.area_down_id)}</td>
                <td>${s.window_entity_id||"–"}</td>
                <td>${this._shutterAutoSwitch(s)}</td>
                <td style="text-align:right">
                  <button class="btn edit" @click=${()=>{this._copyFrom="";this._editShutter={window_close_debounce:5,...this._shutterForEdit(s,i)};this.requestUpdate();}}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteShutter(i)}><ha-icon icon="mdi:delete"></ha-icon></button></td></tr>`;})}
          </table></div></div>
        `}`;
  }

  /* ─── Markisen und Dachfenster ─── */
  /* Ein Dachfenster zaehlt wie ein Rollladen – 0 ist zu –, aber die Stellung,
     auf die die Bedingungen fahren, ist eine Lueftungsweite, keine
     Beschattungshoehe. 30 statt 100: ein weit offenes Dachfenster ist Zug,
     keine Lueftung. */
  _newWindow(d){
    return {cover_entity_id:"",name:"",device_kind:KIND_WINDOW,
      area_down_id:d.areas[0]?.id||"",
      position_closed:0,position_open:100,position_sun_protect:30,
      sun_geometry_override:false,blind_drive:false,
      _isNew:true,_index:null};
  }
  _newAwning(d){
    return {cover_entity_id:"",name:"",device_kind:KIND_AWNING,
      area_down_id:d.areas[0]?.id||"",
      /* Umgekehrt zum Rollladen: in Ruhe eingefahren, beschattet ausgefahren. */
      position_open:0,position_sun_protect:100,
      sun_geometry_override:false,blind_drive:false,
      awning_track_enabled:false,awning_track_high_elev:60,awning_track_high_pos:60,
      awning_track_low_elev:20,awning_track_low_pos:100,awning_track_step:10,
      _isNew:true,_index:null};
  }
  /* Markisen und Dachfenster teilen sich diese Liste. Die Spalten sind
     dieselben – Bereich, Sperre, Automatik –, weil beide dieselbe Maschine
     benutzen; verschieden sind nur Symbol und Beschriftung. */
  _renderAwnings(d){return this._renderGuardedList(d,KIND_AWNING);}
  _renderWindows(d){return this._renderGuardedList(d,KIND_WINDOW);}
  _renderGuardedList(d,kind){
    if(this._editShutter)return this._renderShutterForm(d);
    const win=kind===KIND_WINDOW;
    const icon=win?"mdi:window-open-variant":"mdi:awning-outline";
    const addKey=win?"add_window":"add_awning";
    const emptyKey=win?"empty_windows_list":"empty_awnings_list";
    const areaName=id=>{const a=d.areas.find(x=>x.id===id);return a?a.name:id;};const T=k=>this.t(k);
    const rows=this._byKind(d,kind);
    const edit=(s,i)=>{this._copyFrom="";this._editShutter=this._shutterForEdit(s,i);this.requestUpdate();};
    return html`
      <div style="margin-bottom:16px"><button class="btn add" @click=${()=>{this._editShutter=win?this._newWindow(d):this._newAwning(d);this.requestUpdate();}}><ha-icon icon="mdi:plus"></ha-icon>${T(addKey)}</button></div>
      ${!rows.length?html`<div class="empty">${T(emptyKey)}</div>`:
        this._isMobile?html`
          <div class="grid">
            ${rows.map(({s,i})=>{const st=this.hass?.states?.[s.cover_entity_id];
              const friendly=st?.attributes?.friendly_name||"";
              const entityId=s.cover_entity_id||"";
              return html`<div class="card">
                <div class="card-hdr">
                  <div class="ic"><ha-icon icon="${icon}"></ha-icon></div>
                  <div class="info">
                    <h2 style="margin:0;font-size:16px">${s.name||friendly||entityId||"–"}</h2>
                    <span style="font-size:12px">${friendly||entityId||"–"}</span>
                  </div>
                </div>
                <div class="auto-row"><span class="lbl">${T("auto")}</span>${this._shutterAutoSwitch(s)}</div>
                <div class="kv">
                  <div class="k">${T("col_area_shade")}</div><div class="v">${areaName(s.area_down_id)||"–"}</div>
                  <div class="k">${T("col_guard")}</div><div class="v">${this._guardText(s)}</div>
                </div>
                <div class="row-actions">
                  <button class="btn edit" @click=${()=>edit(s,i)}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteShutter(i)}><ha-icon icon="mdi:delete"></ha-icon></button>
                </div>
              </div>`;})}
          </div>
        `:html`
          <div class="card"><div class="table-wrap"><table>
            <tr><th>${T("col_name")}</th><th>${T("col_cover")}</th><th>${T("col_area_shade")}</th><th>${T("col_guard")}</th><th>${T("auto")}</th><th></th></tr>
            ${rows.map(({s,i})=>{const st=this.hass?.states?.[s.cover_entity_id];
              return html`<tr>
                <td><strong>${s.name||"–"}</strong></td>
                <td style="color:var(--txt2)">${st?.attributes?.friendly_name||s.cover_entity_id}</td>
                <td>${areaName(s.area_down_id)}</td>
                <td>${this._guardText(s)}</td>
                <td>${this._shutterAutoSwitch(s)}</td>
                <td style="text-align:right">
                  <button class="btn edit" @click=${()=>edit(s,i)}><ha-icon icon="mdi:pencil"></ha-icon></button>
                  <button class="btn del" @click=${()=>this._deleteShutter(i)}><ha-icon icon="mdi:delete"></ha-icon></button></td></tr>`;})}
          </table></div></div>
        `}`;
  }
  /* Der Sperr-Binärsensor je Markise ist die Anzeige des Schutzes. Gefunden
     wird er über die Entity-ID der Markise in seinen Attributen – der Name
     kann umbenannt worden sein, die Zuordnung nicht. */
  _guardEntity(s){
    const cover=(s?.cover_entity_id||"").trim();
    if(!cover||!this.hass?.states)return null;
    for(const st of Object.values(this.hass.states)){
      if(!String(st.entity_id||"").startsWith("binary_sensor."))continue;
      if(st.attributes?.cover_entity_id===cover&&"release_in_seconds" in (st.attributes||{}))return st;
    }
    return null;
  }
  _isAwningBarred(s){return this._guardEntity(s)?.state==="on";}
  _guardText(s){
    const T=k=>this.t(k);
    const st=this._guardEntity(s);
    if(!st)return html`<span class="sun-off">–</span>`;
    if(st.state!=="on")return html`<span>${T("guard_free")}</span>`;
    /* Ein Grund sieht aus wie "wind", "wind:lockout" oder
       "wind:sensor_unavailable". Der Slot allein reicht nicht: „Wind" heisst
       je nach Zusatz „es weht", „es hat eben geweht" oder „niemand weiss es". */
    const reasons=(st.attributes?.reasons||[]).map(r=>{
      const [slot,why]=String(r).split(":");
      const base=T("guard_reason_"+slot);
      if(why==="lockout")return `${base} (${T("guard_lockout_running")})`;
      if(why)return `${base} (${T("guard_sensor_dead")})`;
      return base;
    });
    const secs=st.attributes?.release_in_seconds;
    const until=secs?` · ${T("guard_release_in").replace("{min}",Math.ceil(secs/60))}`:"";
    return html`<span class="hint warn">⛔ ${reasons.join(", ")||T("guard_barred")}${until}</span>`;
  }
  /* „Einstellungen übernehmen von …" – der kleine Bruder von Profilen.
     Nimmt die Tipparbeit ab, ohne das Datenmodell umzubauen: kopiert wird
     alles ausser Identität und Bereichszuordnung, denn genau die unterscheidet
     zwei sonst gleiche Rollläden. */
  /* Schon eingerichtete Rollladen stehen nicht mehr zur Wahl – man sucht,
     was noch fehlt. Der Name kommt aus der Entitaet, solange niemand einen
     eigenen getippt hat. */
  _coverField(d,s,label){
    const used=new Set((d.shutters||[]).map(o=>String(o.cover_entity_id||"").trim()).filter(Boolean));
    const before=s.cover_entity_id;
    return this._entityField(s,"cover_entity_id",label,["cover"],null,{exclude:used,onPick:e=>this._coverPicked(s,before,e)});
  }
  _coverPicked(s,before,e){
    const auto=before?this._entityName(before):"";
    if(!String(s.name||"").trim()||s.name===auto)s.name=this._entityName(e);
  }
  _renderCopyFrom(d,s){
    const T=k=>this.t(k);
    /* Nur Vorlagen derselben Art. Ein Rollladen als Vorlage einer Markise
       brächte `position_open: 100`, Fenster- und Lamellenschlüssel mit – also
       genau die Werte, die an einer Markise nichts bedeuten und die der Export
       hinterher als Karteileichen meldet. */
    const kind=kindOf(s);
    const others=(d.shutters||[]).filter(o=>o.cover_entity_id
      &&o.cover_entity_id!==s.cover_entity_id&&kindOf(o)===kind);
    if(!others.length)return "";
    /* Je Geraeteart eigene Beschriftung. Frueher stand hier ein `awning`, das
       beim Umbenennen auf drei Arten stehenblieb – und weil dieser Block erst
       *ab dem zweiten* Eintrag derselben Art gerendert wird, faellt so etwas
       in einem Test mit je einem Eintrag nicht auf. */
    const suffix=kind===KIND_AWNING?"_awning":kind===KIND_WINDOW?"_window":"";
    const pick=this._copyFrom||"";
    return html`<div class="field"><label>${T("f_copy_from")}</label>
      <div class="copy-row">
        <select .value=${pick} @change=${e=>{this._copyFrom=e.target.value;this.requestUpdate();}}>
          <option value="">${T("f_copy_pick"+suffix)}</option>
          ${others.map(o=>html`<option value="${o.cover_entity_id}" ?selected=${pick===o.cover_entity_id}>${o.name||o.cover_entity_id}</option>`)}
        </select>
        <button class="btn" ?disabled=${!pick} @click=${()=>this._applyCopyFrom(others)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>${T("f_copy_btn")}</button>
      </div>
      <div class="hint">${T("f_copy_hint"+suffix)}</div></div>`;
  }
  _winEntityId(s){
    const v=s.window_entity_id;
    return String((Array.isArray(v)?v[0]:v)||"").trim();
  }
  /* Der gemeldete Zustand gehoert immer in die Liste. Ein binary_sensor kennt
     nur on und off; wer daneben "open" waehlt, hat einen Kontakt konfiguriert,
     der nie als offen gilt - und genau das war nirgends zu sehen. */
  _winOpenOpts(s){
    const cur=String(this.hass?.states?.[this._winEntityId(s)]?.state||"").toLowerCase().trim();
    const opts=[...WIN_OPEN_OPTS];
    if(cur&&!["unknown","unavailable"].includes(cur)&&!opts.includes(cur))opts.push(cur);
    return opts;
  }
  _renderWinStateHint(s){
    const T=k=>this.t(k);
    const id=this._winEntityId(s);
    if(!id)return "";
    const st=this.hass?.states?.[id];
    if(!st)return "";
    const cur=String(st.state||"");
    const line=html`<div class="hint">${T("f_win_state_now")} <code>${cur}</code></div>`;
    // Ein binary_sensor kann nur on oder off melden. Alles andere trifft nie
    // zu, der Kontakt gilt dauerhaft als geschlossen und keine einzige
    // Reaktion laeuft - ohne dass irgendwo etwas davon steht.
    if(!id.startsWith("binary_sensor."))return line;
    if(["on","off"].includes(winCanon(s.window_open_state||"on")))return line;
    return html`${line}<div class="hint warn">⚠️ ${T("f_win_state_mismatch")}</div>`;
  }
  /* Identität und Zuordnung bleiben stehen; alles andere kommt von der Vorlage.
     Eine Ausschlussliste statt einer Erlaubnisliste, damit ein künftiges Feld
     nicht stillschweigend vom Kopieren ausgenommen bleibt. */
  /* Die Bereiche werden seit 2.21.2 *mit* kopiert. Frueher blieben sie aussen
     vor, mit der Begruendung, genau sie unterschieden zwei sonst gleiche
     Rollladen. In der Praxis ist es umgekehrt: wer "Einstellungen uebernehmen
     von X" drueckt, will einen zweiten Rollladen wie X – und der haengt fast
     immer an denselben Bereichen (TanjaHH). Entitaet und Name bleiben ohnehin
     verschieden, das genuegt zur Unterscheidung. */
  static get COPY_KEEP(){return ["cover_entity_id","name",
    "window_entity_id","window_tilted_entity_id","shutter_auto_entity_id",
    /* Die Geraeteart darf eine Vorlage nie mitbringen – aus dem Kopierknopf
       wuerde sonst ein Umschalter, der die halbe Konfiguration wegwirft. */
    "device_kind",
    "_isNew","_index"];}
  _applyCopyFrom(others){
    const src=others.find(o=>o.cover_entity_id===this._copyFrom);
    if(!src||!this._editShutter)return;
    const keep=this.constructor.COPY_KEEP;
    const target=this._editShutter;
    for(const [k,v] of Object.entries(src)){
      if(keep.includes(k))continue;
      target[k]=Array.isArray(v)?[...v]:v;
    }
    this._copyFrom="";
    this.requestUpdate();
  }
  /* Das Markisenformular ist ein eigenes, kein umgeschaltetes: an einer
     Markise fällt mehr als die Hälfte der Abschnitte weg (Fenster, Lamellen,
     abweichendes Schliessen, Frostposition), und sechs geschachtelte
     Bedingungen im grossen Formular wären schwerer zu lesen als zwei Methoden.
     Geteilt wird, was wirklich dasselbe ist: Bedingungen, Entitätsauswahl,
     Doppel-Riegel, Speichern. */
  _renderAwningForm(d){
    const s=this._editShutter;const areas=this._sortedAreas(d);const T=k=>this.t(k);
    const pct=(k,lbl,hint=null)=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      <input type="range" min="0" max="100" .value=${pctValue(s,k)} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
      <span class="slider-val">${pctValue(s,k)}%</span></div>${hint?html`<div class="hint">${hint}</div>`:""}</div>`;
    const rng=(k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      <input type="range" min="${min}" max="${max}" step="${step}" .value=${s[k]??min} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
      <span class="slider-val">${s[k]??min}${suffix}</span></div></div>`;
    const f=(k,lbl,type="text")=>html`<div class="field"><label>${lbl}</label><input type="${type}" .value=${s[k]??""} @input=${e=>{s[k]=type==="number"?Number(e.target.value):e.target.value;}}></div>`;
    const ep=(k,lbl,domains,hint=null)=>this._entityField(s,k,lbl,domains,hint);
    const sel=(k,lbl,opts)=>html`<div class="field"><label>${lbl}</label><select .value=${s[k]||""} @change=${e=>{s[k]=e.target.value;this.requestUpdate();}}>
      ${opts.map(o=>html`<option value="${o.v}" ?selected=${s[k]===o.v}>${o.l}</option>`)}</select></div>`;
    const dup=this._duplicateCover(s);
    /* Ein Formular fuer beide bewachten Arten. Verschieden sind die Woerter,
       die Positionsrollen und zwei Bloecke, die es nur an einer Markise gibt
       (Sonnennachfuehrung und die angelernte "My"-Stellung). Zwei Formulare
       waeren zwei Stellen, an denen der naechste Schutz-Schalter fehlt. */
    const win=isWindow(s);
    const K=(a,w)=>win?w:a;
    return html`<div class="form"><h3>${s._isNew?T(K("add_awning","add_window")):T(K("edit_awning","edit_window"))}</h3>

      ${this._sec(K("mdi:awning-outline","mdi:window-open-variant"),K("sec_awning","sec_window"),K("sec_awning_sub","sec_window_sub"),html`
      ${this._coverField(d,s,T(K("f_cover_awning","f_cover_window")))}
      ${dup?(kindOf(dup)===kindOf(s)
        ? html`<div class="hint warn">⚠️ ${T("f_cover_dup").replace("{name}",dup.name||dup.cover_entity_id)}</div>`
        /* Ein vorhandener Rollladen mit derselben Entität ist kein Fehlklick,
           sondern der übliche Weg: erst als Rollladen angelegt, dann gemerkt,
           dass es eine Markise ist. Übernehmen statt ablehnen – und dabei die
           Rollladen-Schlüssel wegräumen, nicht stehenlassen. */
        : html`<div class="hint warn">⚠️ ${T("f_cover_is_shutter").replace("{name}",dup.name||dup.cover_entity_id)}</div>
            <button class="btn" @click=${()=>this._convertToAwning(d,dup,kindOf(s))}>
              <ha-icon icon="mdi:swap-horizontal"></ha-icon>${T(K("f_convert_to_awning","f_convert_to_window"))}</button>`):""}
      ${f("name",T("f_name"))}
      <div class="field"><label><input type="checkbox" .checked=${s.automation_enabled!==false}
        @change=${e=>{s.automation_enabled=e.target.checked;this.requestUpdate();}}> ${T(K("f_awning_auto","f_window_auto"))}</label>
        <div class="hint">${T(K("f_awning_auto_hint","f_window_auto_hint"))}</div></div>
      <div class="field"><label>${T("f_area_shade")}</label>
        <select .value=${s.area_down_id||""} @change=${e=>{s.area_down_id=e.target.value;this.requestUpdate();}}>
          ${areas.map(a=>html`<option value="${a.id}" ?selected=${s.area_down_id===a.id}>${a.name||a.id}</option>`)}
        </select><div class="hint">${T("f_area_shade_hint")}</div></div>
      ${this._renderCopyFrom(d,s)}

      `)}${this._sec("mdi:arrow-expand-horizontal",K("sec_awning_pos","sec_window_pos"),K("sec_awning_pos_sub","sec_window_pos_sub"),html`
      ${win?html`
        ${/* Die Ruhestellung ist beim Fenster die geschlossene – dorthin faehrt
             der Schutz. position_open ist, was der Hand-Knopf "Auf" fuehrt. */""}
        ${pct("position_closed",T("f_pos_window_closed"),T("f_pos_window_closed_hint"))}
        ${pct("position_sun_protect",T("f_pos_window_vent"),T("f_pos_window_vent_hint"))}
        ${pct("position_open",T("f_pos_window_open"),T("f_pos_window_open_hint"))}`:html`
        ${pct("position_open",T("f_pos_retracted"),T("f_pos_retracted_hint"))}
        ${pct("position_sun_protect",T("f_pos_extended"),T("f_pos_extended_hint"))}`}
      ${win?"":html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.awning_track_enabled}
        @change=${e=>{s.awning_track_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_track")}</label>
        <div class="hint">${T("f_track_hint")}</div></div>
      ${s.awning_track_enabled?html`
        ${rng("awning_track_high_elev",T("f_track_high_elev"),5,90,1,"°")}
        ${pct("awning_track_high_pos",T("f_track_high_pos"))}
        ${rng("awning_track_low_elev",T("f_track_low_elev"),0,60,1,"°")}
        ${pct("awning_track_low_pos",T("f_track_low_pos"))}
        ${rng("awning_track_step",T("f_track_step"),1,50,1," %")}
        <div class="hint">${T("f_track_step_hint")}</div>`:""}`}
      <div class="field"><label><input type="checkbox" .checked=${!!s.blind_drive}
        @change=${e=>{s.blind_drive=e.target.checked;this.requestUpdate();}}> ${T("f_blind_drive")}</label>
        <div class="hint">${T("f_blind_drive_hint")}</div></div>
      ${win?"":this._renderMyPosition(s,ep,pct)}

      `)}${win?"":this._sec("mdi:weather-night","sec_awning_dusk","sec_awning_dusk_sub",html`
      ${/* Eigener Abschnitt statt eines vierten Guard-Slots neben Wind/Regen/
           Eis: der Schutz ignoriert alle Automatik-Schalter mit Absicht (eine
           Boe darf nicht davon abhaengen, ob jemand die Markise ausgeschaltet
           hat) - dieser Komfort-Wunsch soll das nicht. Deshalb der normale
           Bedingungs-Baustein (_renderCondDetail), nicht _renderGuardSlot mit
           seiner Sperrzeit, die es hier gar nicht gibt. */""}
      <div class="hint">${T("f_awning_dusk_hint")}</div>
      ${ep("sun_cond_dusk_entity",T("f_awning_dusk_cond"),COND_DOMAINS,HINTS.illuminance)}
      ${s.sun_cond_dusk_entity?this._renderCondDetail(s,"dusk",s.sun_cond_dusk_entity):""}

      `)}${this._sec("mdi:weather-windy",K("sec_awning_guard","sec_window_guard"),K("sec_awning_guard_sub","sec_window_guard_sub"),html`
      <div class="hint">${T(K("f_guard_intro","f_window_guard_intro"))}</div>
      <div class="hint warn">${T("f_guard_ignores_switches")}</div>
      ${win?html`<div class="hint warn">${T("f_window_safety_hint")}</div>`:""}
      ${/* Nur der Wind steht je Markise zur Wahl. Regen und Frost fallen ueber
           dem ganzen Haus gleich – zwei Markisen mit verschiedenen Regensensoren
           gaebe es nicht, das Feld waere nur eine weitere Zeile zum Uebersehen.
           Der Wind dagegen ist oertlich: ein Balkon hinterm Haus sieht anderen
           als die Terrasse, und eine kleine Markise muss frueher rein als eine
           grosse am selben Sensor. */""}
      ${AWNING_GUARD_SLOTS.filter(slot=>slot==="wind")
        .map(slot=>this._renderGuardSlot(s,slot,ep,rng,true))}
      <div class="hint">${T("f_guard_global_only")}</div>

      `)}${this._sec("mdi:sun-compass",K("sec_awning_sun","sec_window_sun"),K("sec_awning_sun_sub","sec_window_sun_sub"),html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.sun_geometry_override}
        @change=${e=>{s.sun_geometry_override=e.target.checked;this.requestUpdate();}}> ${T("f_geo_override")}</label>
        <div class="hint">${T("f_geo_override_hint")}</div></div>
      ${s.sun_geometry_override?html`
        <div class="field"><label><input type="checkbox" .checked=${s.elevation_enabled!==false}
          @change=${e=>{s.elevation_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_elev_enabled")}</label>
          <div class="hint">${T("f_elev_enabled_hint")}</div></div>
        ${s.elevation_enabled!==false?html`
          ${rng("elevation_min",T("f_elev_min"),-5,45,0.5,"°")}
          ${rng("elevation_max",T("f_elev_max"),-5,90,0.5,"°")}`:""}
        <div class="hint">${T("f_geo_override_values_hint")}</div>
        <div class="field"><label><input type="checkbox" .checked=${!!s.azimuth_enabled}
          @change=${e=>{s.azimuth_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_azimuth")}</label></div>
        ${s.azimuth_enabled?html`
          <div class="field"><label>${T("f_azimuth_preset")}</label>
            <div class="preset-row">${COMPASS_PRESETS.map(p=>html`
              <button class="btn preset ${(Number(s.azimuth_min)===p.min&&Number(s.azimuth_max)===p.max)?"active":""}"
                @click=${()=>{s.azimuth_min=p.min;s.azimuth_max=p.max;this.requestUpdate();}}>${T("compass_"+p.key)}</button>`)}
            </div></div>
          ${rng("azimuth_min",T("f_azimuth_min"),0,360,5,"°")}
          ${rng("azimuth_max",T("f_azimuth_max"),0,360,5,"°")}`:""}`:""}
      ${this._timeField(s,"shade_from",T("f_shade_from"),"09:00",true)}
      ${this._timeField(s,"shade_to",T("f_shade_to"),"20:00",true)}
      <div class="hint">${T("f_shade_hours_shutter_hint")}</div>
      <div class="hint">${T(K("f_awning_cond_hint","f_window_cond_hint"))}</div>
      ${this._renderConditionSlots(s,ep)}`)}

      <div class="form-actions">
        <button class="btn save" @click=${()=>this._saveShutter()}><ha-icon icon="mdi:content-save"></ha-icon>${T("btn_save")}</button>
        <button class="btn cancel" @click=${()=>{this._editShutter=null;this.requestUpdate();}}>${T("btn_cancel")}</button></div></div>`;
  }
  /* Ein Schutz-Slot, entweder global in den Einstellungen oder je Markise.
     Am Formular unterscheidet sich nur, dass die Markise leer lassen darf –
     dann gilt der globale Wert. */
  /* Die dritte Stellung eines Einweg-Funkantriebs. Somfy RTS und Verwandte
     kennen hoch, runter und "My" – eine einmal angelernte Position. Home
     Assistant bietet sie als Knopf an (Overkiz) oder man legt ein Skript
     dafuer an. Ohne sie faellt an so einem Antrieb *jede* Zwischenstellung auf
     einen Endanschlag zurueck, womit "weiter ausfahren bei tiefer Sonne" dort
     nichts bedeutet. Nur sichtbar, wenn "meldet keine Position" gesetzt ist:
     ein Antrieb, der positionieren kann, wird durch My nur ungenauer. */
  _renderMyPosition(s,ep,pct){
    const T=k=>this.t(k);
    if(!s.blind_drive)return "";
    return html`
      ${ep("my_position_entity",T("f_my_position"),["button","input_button","scene","script"])}
      <div class="hint">${T("f_my_position_hint")}</div>
      ${s.my_position_entity?html`
        ${pct("my_position_pct",T("f_my_position_pct"))}
        <div class="hint">${T("f_my_position_pct_hint")}</div>`:""}`;
  }
  _renderGuardSlot(obj,slot,ep,rng,perAwning){
    const T=k=>this.t(k);
    const ek=`sun_cond_${slot}_entity`;
    const eid=obj[ek]||"";
    const isBool=isBoolEntity(eid);
    /* Reihenfolge wie im Backend: eine eingetragene Zustandsliste gewinnt vor
       der Domaenenpruefung. Ohne diesen Zweig bekam ein Regensensor, der
       "nass"/"trocken" meldet, Zahlenfelder – und ein Wort, das sich nicht in
       eine Zahl verwandeln laesst, gilt in dieser Funktion als Gefahr. Die
       Markise faehrt dann ein und nie wieder aus. */
    const hasStates=this._condStates(obj,`sun_cond_${slot}_states`).length>0;
    const useStates=hasStates||(!isBool&&this._isStateEntity(eid));
    /* Vorher stand hier `slot==="ice"` fest verdrahtet - das war richtig,
       solange niemand die Invertierung selbst setzen konnte. Jetzt liest die
       Beschriftung den tatsaechlichen Wert, sonst zeigt das Formular nach
       einem Klick auf die Checkbox weiter "kaelter als" oder "waermer als"
       fuer das, was gerade nicht mehr gilt. */
    /* Die Frostsperre fragt immer "kälter als": das Backend liest den Haken bei
       Zahlen gar nicht mehr, also zeigt das Formular ihn auch nicht (eurofinder,
       simon42 #244). Bei Binärsensor und Zustandsliste bleibt er. */
    const cold=slot==="cold";
    const sfx=cold?"_cold":"";
    const inverted=this._condInverted(obj,slot,true);
    /* Welche Zeile zu welchem Sensor gehoert, war nicht zu erkennen: drei
       gleiche Kaesten mit je einer "Bedeutung umkehren"-Checkbox untereinander
       (Frankchief, #212). Jetzt ein Rahmen mit Titel je Schutz. */
    const titleKey=slot==="rwind"?"f_guard_rwind":"guard_reason_"+slot;
    const onRaw=obj[`sun_cond_${slot}_on_above`],offRaw=obj[`sun_cond_${slot}_off_below`];
    const blank=v=>v===undefined||v===null||v==="";
    const on=Number(onRaw),off=Number(offRaw);
    const wrongWay=!blank(onRaw)&&!blank(offRaw)&&Number.isFinite(on)&&Number.isFinite(off)&&
      (inverted?off<on:off>on);
    return html`
      <div class="guard-slot">
        <div class="guard-slot-title">${T(titleKey)}</div>
        ${ep(ek,T("f_guard_"+slot),COND_DOMAINS,(slot==="ice"||slot==="cold")?HINTS.temperature:null)}
        ${perAwning&&!eid?html`<div class="hint">${T("f_guard_inherits")}</div>`:""}
        ${eid&&useStates?html`
          ${this._renderCondStates(obj,slot,eid)}
          <div class="hint">${T("f_guard_states_hint"+sfx)}</div>`:""}
        ${/* Je Markise erbt ein leeres Feld den globalen Wert (resolve_guard_config
             mischt je Schluessel) - dort ist "leer" also kein Fehler. */""}
        ${eid&&!perAwning&&!isBool&&!useStates&&blank(onRaw)?html`<div class="hint warn">⚠️ ${T("f_guard_no_threshold"+sfx)}</div>`:""}
        ${eid&&!isBool&&!useStates&&wrongWay?html`<div class="hint warn">⚠️ ${T("f_guard_wrong_way"+sfx)}</div>`:""}
        ${cold&&eid&&!isBool&&!useStates&&Number.isFinite(on)&&!blank(onRaw)&&on>10?html`<div class="hint warn">⚠️ ${T("f_cold_high_warn").replace("{x}",String(on))}</div>`:""}
        ${eid&&!isBool&&!useStates?html`
          ${this._numOpt(obj,`sun_cond_${slot}_on_above`,T("f_guard_on_"+(inverted?"below":"above")))}
          ${this._numOpt(obj,`sun_cond_${slot}_off_below`,T("f_guard_off_"+(inverted?"above":"below")))}
          <div class="hint">${T("f_guard_hyst_hint")}</div>
          ${FORCED_BELOW_SLOTS.includes(slot)?"":this._renderInvertCheckbox(obj,slot,true)}`:""}
        ${eid&&isBool&&!useStates?html`<div class="hint">${T("f_guard_bin_hint"+sfx)}</div>
          ${this._renderInvertCheckbox(obj,slot,false)}`:""}
        ${eid?rng(`guard_${slot}_lockout`,T("f_guard_lockout"+sfx),0,120,5," min"):""}
        ${/* Je Slot ein eigener Text. Der eine Satz ueber die Boe stand vorher
             auch unter Regen und Frost – bei Frost beschreibt er das Gegenteil
             dessen, was die Sperrzeit dort tut (Vorgabe 0, weil Frost nicht
             boeig kommt). Gemeldet als Textfehler, war aber einer. */""}
        ${eid?html`<div class="hint">${T("f_guard_lockout_hint_"+slot)}</div>`:""}
      </div>`;
  }
  /* Aus einem bestehenden Rollladen eine Markise machen. Die Schlüssel, die
     hier nichts mehr bedeuten, werden gelöscht statt stehengelassen, und die
     beiden Positionen auf die Markisen-Vorgabe gesetzt – ein übernommener
     Rollladen brächte sonst `position_open: 100` mit und stünde in Ruhe
     ausgefahren da. */
  /* Erst als Rollladen angelegt, dann gemerkt, dass es eine Markise oder ein
     Dachfenster ist. Uebernehmen statt ablehnen – und dabei die Schluessel
     wegraeumen, die an der neuen Art nichts bedeuten: gespeichert, sichtbar
     und wirkungslos ist genau die Sorte, die der Export seit 2.10.2 meldet. */
  _convertToAwning(d,existing,kind=KIND_AWNING){
    const idx=(d.shutters||[]).indexOf(existing);
    if(idx<0)return;
    const win=kind===KIND_WINDOW;
    const target={...existing,...this._editShutter};
    for(const k of (win?WINDOW_UNUSED_KEYS:AWNING_UNUSED_KEYS))delete target[k];
    target.device_kind=kind;
    if(win){
      target.position_closed=0;
      target.position_open=100;
      target.position_sun_protect=30;
    }else{
      target.position_open=0;
      target.position_sun_protect=100;
    }
    target.area_down_id=this._editShutter.area_down_id||existing.area_down_id||"";
    target._isNew=false;
    target._index=idx;
    this._editShutter=target;
    this.requestUpdate();
  }
  _renderShutterForm(d){
    const s=this._editShutter;
    if(hasGuard(s))return this._renderAwningForm(d);
    this.__hidden=0;
    const areas=this._sortedAreas(d);const T=k=>this.t(k);
    const f=(k,lbl,type="text")=>html`<div class="field"><label>${lbl}</label><input type="${type}" .value=${s[k]??""} @input=${e=>{s[k]=type==="number"?Number(e.target.value):e.target.value;}}></div>`;
    const pct=(k,lbl)=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      <input type="range" min="0" max="100" .value=${pctValue(s,k)} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
      <span class="slider-val">${pctValue(s,k)}%</span></div></div>`;
    const ep=(k,lbl,domains,hint=null)=>this._entityField(s,k,lbl,domains,hint);
    const pctRange=(k,lbl,min,max,step=1,suffix="")=>html`<div class="field"><label>${lbl}</label><div class="slider-row">
      <input type="range" min="${min}" max="${max}" step="${step}" .value=${s[k]??min} @input=${e=>{s[k]=Number(e.target.value);this.requestUpdate();}}>
      <span class="slider-val">${s[k]??min}${suffix}</span></div></div>`;
    /* "Unveraendert" je Zustand: nur mit Lamellen, sonst bliebe nichts zu
       fahren. Ist der Haken gesetzt, entfaellt der Schieber - eine Zahl, die
       nicht gilt, waere genau die Sorte Einstellung, die gespeichert,
       sichtbar und wirkungslos ist. */
    const keepRow=(k,fk,lbl,keepKey,onKey,pctFn)=>html`${s.tilt_enabled&&s[fk]
      ?html`<div class="field"><label>${lbl}</label><div class="hint">${T(onKey)}</div></div>`
      :pctFn(k,lbl)}
      ${s.tilt_enabled?html`<div class="field"><label><input type="checkbox" .checked=${!!s[fk]}
        @change=${e=>{s[fk]=e.target.checked;this.requestUpdate();}}> ${T(keepKey)}</label></div>`:""}`;
    const sel=(k,lbl,opts)=>html`<div class="field"><label>${lbl}</label><select .value=${s[k]||""} @change=${e=>{s[k]=e.target.value;this.requestUpdate();}}>
      ${opts.map(o=>typeof o==="string"?html`<option value="${o}" ?selected=${s[k]===o}>${o}</option>`:html`<option value="${o.v}" ?selected=${s[k]===o.v}>${o.l}</option>`)}</select></div>`;
    const areaSel=(k,lbl)=>sel(k,lbl,areas.map(a=>({v:a.id,l:a.name||a.id})));
    return html`<div class="form"><h3>${s._isNew?T("add_shutter"):T("edit_shutter")}</h3>

      ${this._sec("mdi:window-shutter","sec_shutter","sec_shutter_sub",html`
      ${this._coverField(d,s,T("f_cover"))}
      ${/* Zweimal derselbe Rollladen mit verschiedenen Bereichen faehrt im
           Minutentakt hin und her – jeder Eintrag entscheidet fuer sich. Der
           Riegel liegt auf dem Server; hier steht er, damit man es sieht,
           bevor man auf Speichern drueckt. */""}
      ${this._duplicateCover(s)?html`<div class="hint warn">⚠️ ${T("f_cover_dup")
        .replace("{name}",this._duplicateCover(s).name||this._duplicateCover(s).cover_entity_id)}</div>`:""}
      ${f("name",T("f_name"))}
      <div class="field"><label><input type="checkbox" .checked=${s.automation_enabled!==false}
        @change=${e=>{s.automation_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_shutter_auto")}</label>
        <div class="hint">${T("f_shutter_auto_hint")}</div></div>
      ${this._renderCopyFrom(d,s)}

      `)}${this._sec("mdi:map-marker","sec_areas","sec_areas_sub",html`
      ${areaSel("area_up_id",T("f_area_up"))}
      ${areaSel("area_down_id",T("f_area_down"))}

      `)}${this._sec("mdi:arrow-up-down","sec_positions","sec_positions_sub",html`
      ${keepRow("position_open","keep_position_open",T("f_pos_open"),"f_keep_position","f_keep_position_on",pct)}
      ${keepRow("position_closed","keep_position_closed",T("f_pos_closed"),"f_keep_position","f_keep_position_on",pct)}
      ${keepRow("position_sun_protect","keep_position_sun_protect",T("f_pos_sun"),"f_keep_position","f_keep_position_on",pct)}
      ${/* Zweite Beschattungsposition, geschaltet ueber den Bedingungs-Slot
           des Bereichs – dasselbe Paar wie abweichendes Schliessen: Bedingung
           am Bereich, Position am Rollladen. Ohne Bedingung im Bereich bleibt
           sie wirkungslos, deshalb der Hinweis. */""}
      ${this._adv(s.position_sun_protect_alt!==""&&s.position_sun_protect_alt!=null,html`<div class="field"><label><input type="checkbox" .checked=${s.position_sun_protect_alt!==""&&s.position_sun_protect_alt!=null}
        @change=${e=>{s.position_sun_protect_alt=e.target.checked?30:"";this.requestUpdate();}}> ${T("f_pos_sun_alt")}</label>
        <div class="hint">${T("f_pos_sun_alt_hint")}</div></div>
      ${s.position_sun_protect_alt!==""&&s.position_sun_protect_alt!=null?pct("position_sun_protect_alt",T("f_pos_sun_alt_val")):""}`)}
      ${this._adv([1,2,3].some(n=>(s["position_sun_protect_l"+n]!==""&&s["position_sun_protect_l"+n]!=null)||!!s["keep_position_sun_protect_l"+n]),html`${[1,2,3].map(n=>{const pk=`position_sun_protect_l${n}`,fk=`keep_position_sun_protect_l${n}`,tk=`tilt_sun_protect_l${n}`;
        const on=(s[pk]!==""&&s[pk]!=null)||(s.tilt_enabled&&!!s[fk]);
        return html`<div class="field"><label><input type="checkbox" .checked=${on}
          @change=${e=>{if(e.target.checked){s[pk]=50;if(s.tilt_enabled&&s[tk]==null)s[tk]=s.tilt_sun_protect!=null?s.tilt_sun_protect:50;}else{s[pk]="";s[fk]=false;s[tk]="";}this.requestUpdate();}}> ${T("f_pos_lvl")} ${n}</label>
          ${n===1?html`<div class="hint">${T("f_pos_lvl_hint")}</div>`:""}</div>
          ${on?html`${keepRow(pk,fk,T("f_pos_lvl_val"),"f_keep_position","f_keep_position_on",pct)}${s.tilt_enabled?pct(tk,T("f_tilt_lvl")):""}`:""}`;})}`)}
      ${/* Sichtschutz: eine Entitaet stellt den Rollladen auf eigene Position und
           Lamellen, solange sie an ist. Opt-in; ohne Entitaet keine Wirkung. */""}
      ${this._adv(!!(s.privacy_entity||s.privacy2_entity),html`${ep("privacy_entity",T("f_privacy_entity"),["binary_sensor","light","switch","input_boolean","media_player"])}
      <div class="hint">${T("f_privacy_hint")}</div>
      <div class="hint">${T("f_privacy_tv")}</div>
      ${s.privacy_entity?html`
        <div class="field"><label><input type="checkbox" .checked=${!!s.privacy_invert}
          @change=${e=>{s.privacy_invert=e.target.checked;this.requestUpdate();}}> ${T("f_privacy_invert")}</label></div>
        ${/* Ohne Lamellen gibt es "unveraendert" nur hier, und nur zusammen mit der
             zweiten Stellung bei Sonne: Blendschutz am Fernseher, der ohne Sonne
             gar nichts fahren soll. Sonst bliebe nichts zu senden. */""}
        ${!s.tilt_enabled&&s.privacy_sun&&!s.keep_position_privacy_sun
          ?html`${s.keep_position_privacy?html`<div class="field"><label>${T("f_privacy_pos")}</label><div class="hint">${T("f_keep_position_on")}</div></div>`:pct("position_privacy",T("f_privacy_pos"))}
            <div class="field"><label><input type="checkbox" .checked=${!!s.keep_position_privacy}
              @change=${e=>{s.keep_position_privacy=e.target.checked;this.requestUpdate();}}> ${T("f_keep_position")}</label>
              <div class="hint">${T("f_privacy_keep_hint")}</div></div>`
          :keepRow("position_privacy","keep_position_privacy",T("f_privacy_pos"),"f_keep_position","f_keep_position_on",pct)}
        ${s.tilt_enabled?pct("tilt_privacy",T("f_privacy_tilt")):""}
        <div class="field"><label><input type="checkbox" .checked=${!!s.privacy_sun}
          @change=${e=>{s.privacy_sun=e.target.checked;this.requestUpdate();}}> ${T("f_privacy_sun")}</label>
          <div class="hint">${T("f_privacy_sun_hint")}</div></div>
        ${s.privacy_sun?html`
          ${keepRow("position_privacy_sun","keep_position_privacy_sun",T("f_privacy_sun_pos"),"f_keep_position","f_keep_position_on",pct)}
          ${s.tilt_enabled?pct("tilt_privacy_sun",T("f_privacy_sun_tilt")):""}`:""}`:""}
      ${/* Zweite Stufe mit eigener Entitaet; sie hat Vorrang. */""}
      ${s.privacy_entity||s.privacy2_entity?html`
        ${ep("privacy2_entity",T("f_privacy2_entity"),["binary_sensor","light","switch","input_boolean","media_player"])}
        <div class="hint">${T("f_privacy2_hint")}</div>
        ${s.privacy2_entity?html`
          <div class="field"><label><input type="checkbox" .checked=${!!s.privacy2_invert}
            @change=${e=>{s.privacy2_invert=e.target.checked;this.requestUpdate();}}> ${T("f_privacy_invert")}</label></div>
          ${keepRow("position_privacy2","keep_position_privacy2",T("f_privacy2_pos"),"f_keep_position","f_keep_position_on",pct)}
          ${s.tilt_enabled?pct("tilt_privacy2",T("f_privacy2_tilt")):""}`:""}`:""}`)}
      ${/* Zweite Oeffnungsstufe: morgens nur die Lamellen, spaeter ganz hoch. */""}
      ${this._adv(!!s.open_stage2,html`<div class="field"><label><input type="checkbox" .checked=${!!s.open_stage2}
        @change=${e=>{s.open_stage2=e.target.checked;if(e.target.checked&&!s.open_stage2_time)s.open_stage2_time="10:00";this.requestUpdate();}}> ${T("f_open2")}</label>
        <div class="hint">${T("f_open2_hint")}</div></div>
      ${s.open_stage2?html`${this._timeField(s,"open_stage2_time",T("f_open2_time"),"10:00")}
        ${ep("open_stage2_entity",T("f_open2_entity"),["binary_sensor","input_boolean","switch","light","person"])}
        ${keepRow("position_open_stage2","keep_position_open_stage2",T("f_open2_pos"),"f_keep_position","f_keep_position_on",pct)}
        ${s.tilt_enabled?pct("tilt_open_stage2",T("f_open2_tilt")):""}`:""}`)}
      ${/* Zweite Schliessstufe: abends die normale Fahrt, wenn es ganz dunkel
           ist (oder ab einer Uhrzeit / unter einer Bedingung) eine Nachtstellung.
           Ohne einen der drei Ausloeser faehrt sie nie - deshalb die Warnung. */""}
      ${this._adv(!!s.close_stage2,html`<div class="field"><label><input type="checkbox" .checked=${!!s.close_stage2}
        @change=${e=>{s.close_stage2=e.target.checked;if(e.target.checked){if(s.close_stage2_lux==null||s.close_stage2_lux==="")s.close_stage2_lux=2;if(s.close_stage2_minutes==null||s.close_stage2_minutes==="")s.close_stage2_minutes=5;}this.requestUpdate();}}> ${T("f_close2")}</label>
        <div class="hint">${T("f_close2_hint")}</div></div>
      ${s.close_stage2?html`${ep("close_stage2_lux_entity",T("f_close2_lux_entity"),["sensor"])}
        ${s.close_stage2_lux_entity?html`<div class="field"><label>${T("f_close2_lux")}</label><input type="number" min="0" step="1" .value=${s.close_stage2_lux??2}
          @input=${e=>{const v=e.target.value.trim();s.close_stage2_lux=v===""?"":Number(v);}}></div>
          <div class="field"><label>${T("f_close2_minutes")}</label><div class="slider-row">
            <input type="range" min="0" max="60" step="1" .value=${s.close_stage2_minutes??5} @input=${e=>{s.close_stage2_minutes=Number(e.target.value);this.requestUpdate();}}>
            <span class="slider-val">${s.close_stage2_minutes??5} min</span></div></div>`:""}
        ${this._timeField(s,"close_stage2_time",T("f_close2_time"),"23:00",true)}
        ${ep("close_stage2_entity",T("f_open2_entity"),["binary_sensor","input_boolean","switch","light","person"])}
        ${!s.close_stage2_lux_entity&&!s.close_stage2_time&&!s.close_stage2_entity?html`<div class="hint warn">⚠️ ${T("f_close2_no_trigger")}</div>`:""}
        ${keepRow("position_closed_stage2","keep_position_closed_stage2",T("f_close2_pos"),"f_keep_position","f_keep_position_on",pct)}
        ${s.tilt_enabled?pct("tilt_closed_stage2",T("f_close2_tilt")):""}`:""}`)}
      ${/* Adventszeit: abends nur bis hierher, spaeter ganz zu (Zeit am Bereich). */""}
      ${this._adv(!!s.advent,html`<div class="field"><label><input type="checkbox" .checked=${!!s.advent}
        @change=${e=>{s.advent=e.target.checked;if(e.target.checked&&(s.position_advent==null||s.position_advent===""))s.position_advent=50;this.requestUpdate();}}> ${T("f_advent_shutter")}</label>
        <div class="hint">${T("f_advent_shutter_hint")}</div></div>
      ${s.advent?html`${!(d.areas||[]).some(x=>x.id===s.area_down_id&&x.advent)?html`<div class="hint warn">⚠️ ${T("f_advent_area_off")}</div>`:""}
        ${keepRow("position_advent","keep_position_advent",T("f_advent_pos"),"f_keep_position","f_keep_position_on",pct)}
        ${s.tilt_enabled?keepRow("tilt_advent","keep_tilt_advent",T("f_advent_tilt"),"f_keep_tilt","f_keep_tilt_on",pct):""}`:""}`)}
      ${/* Insektenschutz (Claus #267): einmal am Tag kurz ganz hoch und zurueck. */""}
      ${this._adv(!!s.insect_guard,html`<div class="field"><label><input type="checkbox" .checked=${!!s.insect_guard}
        @change=${e=>{s.insect_guard=e.target.checked;if(e.target.checked){if(!s.insect_guard_from)s.insect_guard_from="11:00";if(!s.insect_guard_to)s.insect_guard_to="16:00";}this.requestUpdate();}}> ${T("f_insect")}</label>
        <div class="hint">${T("f_insect_hint")}</div></div>
      ${s.insect_guard?html`${this._timeField(s,"insect_guard_from",T("f_insect_from"),"11:00")}
        ${this._timeField(s,"insect_guard_to",T("f_insect_to"),"16:00")}
        ${ep("insect_guard_temp_entity",T("f_insect_temp_entity"),["sensor"])}
        ${s.insect_guard_temp_entity?html`<div class="field"><label>${T("f_insect_temp_min")}</label><input type="number" step="0.5" .value=${s.insect_guard_temp_min??15}
          @input=${e=>{const v=e.target.value.trim();s.insect_guard_temp_min=v===""?"":Number(v);}}></div>`:""}
        ${ep("insect_guard_entity",T("f_insect_entity"),["binary_sensor","input_boolean","switch","person","group"])}
        ${s.insect_guard_entity?html`<div class="field"><label><input type="checkbox" .checked=${!!s.insect_guard_invert}
          @change=${e=>{s.insect_guard_invert=e.target.checked;this.requestUpdate();}}> ${T("f_insect_invert")}</label></div>`:""}`:""}`)}
      ${/* Referenzfahrt: in festem Abstand nachts auf "auf" und "zu" und zurueck. */""}
      ${this._adv(!!s.reference_run,html`<div class="field"><label><input type="checkbox" .checked=${!!s.reference_run}
        @change=${e=>{s.reference_run=e.target.checked;if(e.target.checked){if(s.reference_run_days==null)s.reference_run_days=30;if(!s.reference_run_time)s.reference_run_time="03:00";}this.requestUpdate();}}> ${T("f_refrun")}</label>
        <div class="hint">${T("f_refrun_hint")}</div></div>
      ${s.reference_run?html`${pctRange("reference_run_days",T("f_refrun_days"),1,365,1," d")}
        ${this._timeField(s,"reference_run_time",T("f_refrun_time"),"03:00")}
        <div class="field"><label>${T("f_refrun_weekday")}</label>
          <select .value=${s.reference_run_weekday==null||s.reference_run_weekday===""?"":String(s.reference_run_weekday)}
            @change=${e=>{s.reference_run_weekday=e.target.value===""?null:Number(e.target.value);this.requestUpdate();}}>
            <option value="" ?selected=${s.reference_run_weekday==null||s.reference_run_weekday===""}>${T("f_refrun_any")}</option>
            ${[0,1,2,3,4,5,6].map(d=>html`<option value="${d}" ?selected=${String(s.reference_run_weekday)===String(d)}>${new Date(2024,0,1+d).toLocaleDateString(this._lang,{weekday:"long"})}</option>`)}
          </select></div>
        ${pctRange("reference_run_monthday",T("f_refrun_monthday"),0,31,1)}
        <div class="hint">${T("f_refrun_day_hint")}</div>
        <div class="field"><label><input type="checkbox" .checked=${!!s.reference_run_full}
          @change=${e=>{s.reference_run_full=e.target.checked;this.requestUpdate();}}> ${T("f_refrun_full")}</label>
          <div class="hint">${T("f_refrun_full_hint")}</div></div>`:""}`)}
      ${this._adv(!!s.position_sun_protect_entity,html`${ep("position_sun_protect_entity",T("f_pos_sun_entity"),["input_number","number","sensor"])}
      <div class="hint">${T("f_pos_sun_entity_hint")}</div>`)}
      ${this._adv(s.position_closed_alt!==""&&s.position_closed_alt!=null,html`<div class="field"><label><input type="checkbox" .checked=${s.position_closed_alt!==""&&s.position_closed_alt!=null}
        @change=${e=>{s.position_closed_alt=e.target.checked?50:"";this.requestUpdate();}}> ${T("f_pos_closed_alt")}</label>
        <div class="hint">${T("f_pos_closed_alt_hint")}</div></div>
      ${s.position_closed_alt!==""&&s.position_closed_alt!=null?pct("position_closed_alt",T("f_pos_closed_alt_val")):""}`)}
      ${this._adv(s.position_closed_frost!==""&&s.position_closed_frost!=null,html`<div class="field"><label><input type="checkbox" .checked=${s.position_closed_frost!==""&&s.position_closed_frost!=null}
        @change=${e=>{s.position_closed_frost=e.target.checked?10:"";this.requestUpdate();}}> ${T("f_pos_closed_frost")}</label>
        <div class="hint">${T("f_pos_closed_frost_hint")}</div></div>
      ${s.position_closed_frost!==""&&s.position_closed_frost!=null?pct("position_closed_frost",T("f_pos_closed_frost_val")):""}`)}
      ${/* Gegenstueck fuer die Hochfahrt (MartyBr #268): dieselbe Frost-Bedingung
           des Bereichs, der hochfaehrt; bei Frost nicht bis in den Kasten. */""}
      ${this._adv(s.position_open_frost!==""&&s.position_open_frost!=null,html`<div class="field"><label><input type="checkbox" .checked=${s.position_open_frost!==""&&s.position_open_frost!=null}
        @change=${e=>{s.position_open_frost=e.target.checked?80:"";this.requestUpdate();}}> ${T("f_pos_open_frost")}</label>
        <div class="hint">${T("f_pos_open_frost_hint")}</div></div>
      ${s.position_open_frost!==""&&s.position_open_frost!=null?pct("position_open_frost",T("f_pos_open_frost_val")):""}`)}

      `)}${this._xsec(s.shading_enabled===false||!!s.sun_geometry_override||!!s.shade_from||!!s.shade_to||Object.keys(s).some(k=>/^sun_cond_[a-d]_entity$/.test(k)&&!!s[k]),"mdi:sun-compass","sec_shutter_sun","sec_shutter_sun_sub",html`
      ${/* Ganz oben, vor allem anderen in diesem Block: steht der Haken aus,
           beschreiben die Felder darunter nichts mehr. Bewusst getrennt vom
           Automatik-Schalter am Rollladen – der haelt auch das morgendliche
           Hochfahren an, und gefragt war „dieses Fenster nie beschatten". */""}
      <div class="field"><label><input type="checkbox" .checked=${s.shading_enabled!==false}
        @change=${e=>{s.shading_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_shading_enabled")}</label>
        <div class="hint">${T("f_shading_enabled_hint")}</div></div>
      ${s.shading_enabled===false?"":html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.sun_geometry_override}
        @change=${e=>{s.sun_geometry_override=e.target.checked;this.requestUpdate();}}> ${T("f_geo_override")}</label>
        <div class="hint">${T("f_geo_override_hint")}</div></div>
      ${/* Direkt unter den Haken, nicht hinter den Bedingungsblock: sonst hakt
           man an, sieht darunter die Bedingungen erscheinen – und findet die
           Felder nie, die der Haken tatsächlich freischaltet. Genau so ist im
           Forum eine Beschattung eingerichtet worden, die nie lief. */""}
      ${s.sun_geometry_override?html`
        <div class="field"><label><input type="checkbox" .checked=${s.elevation_enabled!==false}
          @change=${e=>{s.elevation_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_elev_enabled")}</label>
          <div class="hint">${T("f_elev_enabled_hint")}</div></div>
        ${s.elevation_enabled!==false?html`
          ${pctRange("elevation_min",T("f_elev_min"),-5,45,0.5,"°")}
          ${pctRange("elevation_max",T("f_elev_max"),-5,90,0.5,"°")}`:""}
        <div class="hint">${T("f_geo_override_values_hint")}</div>
        <div class="field"><label><input type="checkbox" .checked=${!!s.azimuth_enabled}
          @change=${e=>{s.azimuth_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_azimuth")}</label></div>
        ${s.azimuth_enabled?html`
          <div class="field"><label>${T("f_azimuth_preset")}</label>
            <div class="preset-row">${COMPASS_PRESETS.map(p=>html`
              <button class="btn preset ${(Number(s.azimuth_min)===p.min&&Number(s.azimuth_max)===p.max)?"active":""}"
                @click=${()=>{s.azimuth_min=p.min;s.azimuth_max=p.max;this.requestUpdate();}}>${T("compass_"+p.key)}</button>`)}
            </div></div>
          ${pctRange("azimuth_min",T("f_azimuth_min"),0,360,5,"°")}
          ${pctRange("azimuth_max",T("f_azimuth_max"),0,360,5,"°")}`:""}`:""}
      ${/* Der gefragte Fall ist immer ein einzelnes Fenster ("das Kinderzimmer
           bleibt in den Ferien bis neun dunkel"), nicht der ganze Bereich.
           Leer heisst: der Bereichswert gilt – wie bei den Bedingungen und
           anders als bei der Geometrie, die am Haken haengt. */""}
      ${this._timeField(s,"shade_from",T("f_shade_from"),"09:00",true)}
      ${this._timeField(s,"shade_to",T("f_shade_to"),"20:00",true)}
      <div class="hint">${T("f_shade_hours_shutter_hint")}</div>
      <div class="hint">${T("f_shutter_cond_hint")}</div>
      ${this._renderConditionSlots(s,ep)}`}

      `)}${this._sec("mdi:window-open-variant","sec_window","sec_window_sub",html`
      ${ep("window_entity_id",T("f_window_sensor"),["binary_sensor","sensor"],HINTS.window)}
      ${/* Doppelfluegelfenster: ein Kontakt je Fluegel, und keiner der beiden
           beantwortet allein die Frage. Der zweite wird ODER-verknuepft, der
           offenere gewinnt. Erst anbieten, wenn der erste steht – sonst
           stehen zwei leere Auswahlfelder uebereinander. Kein eigenes Paar
           Zustandsfelder: zwei Fluegel eines Fensters sind dieselbe Hardware
           zweimal, und ein zweiter Satz Woerter waere nur eine weitere Zeile
           zum Uebersehen. */""}
      ${s.window_entity_id?html`
        ${ep("window_entity_id_2",T("f_window_sensor_2"),["binary_sensor","sensor"],HINTS.window)}
        <div class="hint">${T("f_window_sensor_2_hint")}</div>`:""}
      ${s.window_entity_id||s.window_tilted_entity_id?html`
        ${ep("window_tilted_entity_id",T("f_window_tilt_sensor"),["binary_sensor","sensor"],HINTS.window)}
        <div class="hint">${T("f_window_tilt_sensor_hint")}</div>`:""}
      ${/* Ohne Kontakt gibt es keinen Fensterzustand – Zustaende, Positionen und
           Haken dazu waeren nur Zeilen zum Ueberlesen (Tristan). Gespeicherte
           Werte bleiben, sie wirken ohne Kontakt ohnehin nicht. */""}
      ${s.window_entity_id||s.window_tilted_entity_id?html`
      ${sel("window_open_state",T("f_win_open"),this._winOpenOpts(s))}
      ${this._renderWinStateHint(s)}
      ${sel("window_tilted_state",T("f_win_tilt"),
        [{v:"none",l:T("f_win_tilt_none")},...WIN_TILT_OPTS.filter(x=>x!=="none").map(x=>({v:x,l:x}))])}
      ${(s.window_tilted_state&&s.window_tilted_state!=="none")||s.window_tilted_entity_id
        ? html`${pct("position_when_window_open",T("f_pos_win_open"))}
               ${pct("position_when_window_tilted",T("f_pos_win_tilt"))}`
        /* Zweiwertiger Kontakt: gefahren wird die Kipp-Position, auch bei
           "offen" - offen und gekippt sind nicht zu unterscheiden. Zwei
           Schieber nebeneinander liessen den oberen wie den wirksamen
           aussehen, und der eingestellte Wert kam nie zum Zug. */
        : html`${pct("position_when_window_tilted",T("f_pos_win_2state"))}
               <div class="hint">${T("f_pos_win_tilt_2state_hint")}</div>`}
      ${this._adv(s.window_react===false,html`<div class="field"><label><input type="checkbox" .checked=${s.window_react!==false} @change=${e=>{s.window_react=e.target.checked;this.requestUpdate();}}> ${T("f_window_react")}</label>
        <div class="hint">${T("f_window_react_hint")}</div></div>`)}
      <div class="field"><label><input type="checkbox" .checked=${!!s.lock_protection} @change=${e=>{s.lock_protection=e.target.checked;this.requestUpdate();}}> ${T("f_lock")}</label></div>
      ${s.lock_protection?pct("min_position_when_open",T("f_min_pos")):""}
      <div class="field"><label><input type="checkbox" .checked=${!!s.drive_after_close} @change=${e=>{s.drive_after_close=e.target.checked;this.requestUpdate();}}> ${T("f_drive_after")}</label>
        <div class="hint">${T("f_drive_after_hint")}</div></div>
      ${this._adv(!!s.drive_after_close_up,html`<div class="field"><label><input type="checkbox" .checked=${!!s.drive_after_close_up} @change=${e=>{s.drive_after_close_up=e.target.checked;this.requestUpdate();}}> ${T("f_drive_after_up")}</label>
        <div class="hint">${T("f_drive_after_up_hint")}</div></div>`)}
      ${/* Ohne diesen Haken passiert bei offenem Fenster gar nichts – auch
           nicht die Teilfahrt, die der Fensterkontakt gefahren haette. Genau
           so gemeldet: "im Schlafzimmer hat sich gar nichts bewegt". Er steht
           unter dem Nachholen, weil er nur mit ihm zusammen etwas tut. */""}
      ${s.drive_after_close?html`
        <div class="field"><label><input type="checkbox" .checked=${!!s.window_vent_while_open}
          @change=${e=>{s.window_vent_while_open=e.target.checked;this.requestUpdate();}}> ${T("f_vent_while_open")}</label>
          <div class="hint">${T("f_vent_while_open_hint")}</div></div>`:""}
      ${this._adv(s.window_close_debounce!=null&&Number(s.window_close_debounce)!==5,html`${pctRange("window_close_debounce",T("f_win_debounce"),0,30,1," s")}
      <div class="hint">${T("f_win_debounce_hint")}</div>`)}
      ${this._adv(Number(s.window_open_delay)>0,html`${pctRange("window_open_delay",T("f_win_open_delay"),0,60,1," s")}
      <div class="hint">${T("f_win_open_delay_hint")}</div>`)}
      ${this._adv(Number(s.window_close_delay_minutes)>0,html`${pctRange("window_close_delay_minutes",T("f_win_close_delay"),0,120,1," min")}
      <div class="hint">${T("f_win_close_delay_hint")}</div>`)}
      ${this._adv(Number(s.window_keep_open_minutes)>0,html`${pctRange("window_keep_open_minutes",T("f_win_keep_open"),0,240,5," min")}
      <div class="hint">${T("f_win_keep_open_hint")}</div>`)}
      `:html`<div class="hint">${T("f_window_none")}</div>`}
      ${this._adv(!!s.blind_drive,html`<div class="field"><label><input type="checkbox" .checked=${!!s.blind_drive}
        @change=${e=>{s.blind_drive=e.target.checked;this.requestUpdate();}}> ${T("f_blind_drive")}</label>
        <div class="hint">${T("f_blind_drive_hint")}</div></div>`)}
      ${this._adv(!!s.automation_lock_entity,html`${ep("automation_lock_entity",T("f_lock_entity"),["binary_sensor","switch","input_boolean"])}
      <div class="hint">${T("f_lock_entity_hint")}</div>
      ${s.automation_lock_entity?html`<div class="field"><label><input type="checkbox" .checked=${s.lock_replay_restore!==false} @change=${e=>{s.lock_replay_restore=e.target.checked;this.requestUpdate();}}> ${T("f_lock_replay")}</label>
        <div class="hint">${T("f_lock_replay_hint")}</div></div>`:""}`)}
      ${this._renderMyPosition(s,ep,pct)}

      `)}${this._xsec(!!s.tilt_enabled||this._hasTilt(s.cover_entity_id),"mdi:blinds-horizontal","sec_slats","sec_slats_sub",html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.tilt_enabled} @change=${e=>{s.tilt_enabled=e.target.checked;this.requestUpdate();}}> ${T("f_tilt")}</label>
        <div class="hint">${this._supportsTilt(s.cover_entity_id)?T("f_tilt_hint"):T("f_tilt_unsupported")}</div></div>
      ${s.tilt_enabled?html`
        ${keepRow("tilt_open","keep_tilt_open",T("f_tilt_open"),"f_keep_tilt","f_keep_tilt_on",pct)}
        ${keepRow("tilt_closed","keep_tilt_closed",T("f_tilt_closed"),"f_keep_tilt","f_keep_tilt_on",pct)}
        ${keepRow("tilt_sun_protect","keep_tilt_sun_protect",T("f_tilt_sun"),"f_keep_tilt","f_keep_tilt_on",pct)}
        <div class="field"><label><input type="checkbox" .checked=${!!s.tilt_after_position}
          @change=${e=>{s.tilt_after_position=e.target.checked;this.requestUpdate();}}> ${T("f_tilt_after_position")}</label>
          <div class="hint">${T("f_tilt_after_position_hint")}</div></div>
        <div class="field"><label><input type="checkbox" .checked=${!!s.tilt_hand_detect}
          @change=${e=>{s.tilt_hand_detect=e.target.checked;this.requestUpdate();}}> ${T("f_tilt_hand")}</label>
          <div class="hint">${T("f_tilt_hand_hint")}</div></div>`:""}`)}${(s.tilt_enabled||s.storm_guard)?this._xsec(!!s.storm_guard,"mdi:weather-windy","sec_storm","sec_storm_sub",html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.storm_guard}
        @change=${e=>{s.storm_guard=e.target.checked;if(e.target.checked){if(s.storm_position==null)s.storm_position=100;if(s.storm_tilt==null)s.storm_tilt=100;}this.requestUpdate();}}> ${T("f_storm_guard")}</label>
        <div class="hint">${T("f_storm_guard_hint")}</div></div>
      ${s.storm_guard?html`${pct("storm_position",T("f_storm_position"))}${pct("storm_tilt",T("f_storm_tilt"))}
        ${this._renderGuardSlot(s,"rwind",ep,pctRange,true)}`:""}`):""}
      ${this._xsec(!!s.frost_lock||!!s.emergency_ignore,"mdi:lock-outline","sec_frostlock","sec_frostlock_sub",html`
      <div class="field"><label><input type="checkbox" .checked=${!!s.frost_lock} @change=${e=>{s.frost_lock=e.target.checked;if(!e.target.checked){s.frost_lock_position="";s.frost_lock_tilt="";}this.requestUpdate();}}> ${T("f_frost_lock")}</label>
        <div class="hint">${T("f_frost_lock_hint")}</div>
        ${s.frost_lock&&!(d.settings||{}).sun_cond_cold_entity?html`<div class="hint warn">⚠️ ${T("f_frost_lock_no_sensor")}</div>`:""}</div>
      ${s.frost_lock?html`
        <div class="field"><label><input type="checkbox" .checked=${s.frost_lock_position!==""&&s.frost_lock_position!=null}
          @change=${e=>{s.frost_lock_position=e.target.checked?100:"";this.requestUpdate();}}> ${T("f_frost_lock_pos_on")}</label></div>
        ${s.frost_lock_position!==""&&s.frost_lock_position!=null?pct("frost_lock_position",T("f_frost_lock_position")):""}
        ${s.tilt_enabled?html`
          <div class="field"><label><input type="checkbox" .checked=${s.frost_lock_tilt!==""&&s.frost_lock_tilt!=null}
            @change=${e=>{s.frost_lock_tilt=e.target.checked?100:"";this.requestUpdate();}}> ${T("f_frost_lock_tilt_on")}</label></div>
          ${s.frost_lock_tilt!==""&&s.frost_lock_tilt!=null?pct("frost_lock_tilt",T("f_frost_lock_tilt")):""}`:""}`:""}
      <div class="field"><label><input type="checkbox" .checked=${!!s.emergency_ignore}
        @change=${e=>{if(e.target.checked)s.emergency_ignore=true;else delete s.emergency_ignore;this.requestUpdate();}}> ${T("f_emg_ignore")}</label>
        <div class="hint">${T("f_emg_ignore_hint")}</div></div>`)}

      ${this._modeHint()}
      <div class="form-actions">
        <button class="btn save" @click=${()=>this._saveShutter()}><ha-icon icon="mdi:content-save"></ha-icon>${T("btn_save")}</button>
        <button class="btn cancel" @click=${()=>{this._editShutter=null;this.requestUpdate();}}>${T("btn_cancel")}</button></div></div>`;
  }

  /* ─── Actions ─── */
  /* Streng, anders als _supportsTilt(): nur wenn der Antrieb Lamellen wirklich
     meldet. Daran haengt, ob die einfache Ansicht den Abschnitt zeigt. */
  _hasTilt(entityId){
    const st=entityId&&this.hass?.states?.[entityId];
    return !!st&&!!(Number(st.attributes?.supported_features||0)&128);
  }
  _supportsTilt(entityId){
    // CoverEntityFeature.SET_TILT_POSITION === 128
    const st=entityId&&this.hass?.states?.[entityId];
    if(!st)return true;
    const f=Number(st.attributes?.supported_features||0);
    return !f||!!(f&128);
  }
  async _toggleAuto(id,on){try{await this.hass.callWS({type:"shutter_pilot/set_auto_mode",area_id:id,enabled:on});await this._load();}catch(e){console.warn(e);}}
  async _toggleSunProtect(id,on){try{await this.hass.callWS({type:"shutter_pilot/set_sun_protect",area_id:id,enabled:on});await this._load();}catch(e){console.warn(e);}}
  async _toggleMaster(on){try{await this.hass.callWS({type:"shutter_pilot/set_master_enabled",enabled:on});await this._load();}catch(e){console.warn(e);}}
  /* Einzelbedienung je Rollladen. Bewusst dieselben Dienste wie die
     Bereichsknöpfe – nur die Auswahl ist eine andere. */
  /* Aktueller Lamellenwinkel neben der Hoehe (Claus #229): "14 % · L 60 %". */
  _tiltReading(shutter,st){
    if(!shutter?.tilt_enabled)return "";
    const v=Number(st?.attributes?.current_tilt_position);
    return Number.isFinite(v)?" · L "+Math.round(v)+"%":"";
  }
  _rowButtons(shutter){
    if(!shutter?.cover_entity_id)return "";
    const act=a=>this._coverAction([shutter],a);
    const T=k=>this.t(k);
    if(hasGuard(shutter)){
      /* Bei einer Markise heisst "auf" ausfahren, an einem Dachfenster
         "oeffnen" – in beiden Faellen die Richtung, die der Schutz verbietet. Der Knopf wird gesperrt,
         solange der Schutz gilt: Das Backend faengt ihn nicht ab – die Knoepfe
         rufen die cover-Dienste direkt auf, damit Home Assistant die Rechte je
         Entitaet prueft (siehe 2.7.1). Der Guard holt die Markise zwar binnen
         Sekunden wieder herein, aber eine Fahrt in die Boe und zurueck will
         niemand sehen. Zweite Stelle fuer dieselbe Regel, aus demselben Grund
         wie damals: die Alternative waere ein Loch in der Rechtepruefung. */
      const barred=this._isAwningBarred(shutter);
      return html`<span class="srow-btns">
        <button class="rbtn up" ?disabled=${barred}
          title="${barred?T("btn_extend_barred"):T("btn_extend")}"
          @click=${()=>{if(!barred)act("open");}}><ha-icon icon="mdi:arrow-expand-right"></ha-icon></button>
        <button class="rbtn stop" title="${T("btn_stop")}" @click=${()=>act("stop")}><ha-icon icon="mdi:stop"></ha-icon></button>
        <button class="rbtn down" title="${T("btn_retract")}" @click=${()=>act("close")}><ha-icon icon="mdi:arrow-collapse-left"></ha-icon></button>
      </span>`;
    }
    /* Lamellen von Hand (Claus #225): bei einem Raffstore die haeufigste
       Bedienung. Zeilenknopf wie die anderen – ruft den cover-Dienst direkt
       auf und gilt damit als Handfahrt, ohne an einem Riegel vorbeizukommen. */
    const tilt=shutter.tilt_enabled?html`
      <button class="rbtn tilt" title="${T("btn_tilt_less")}" @click=${()=>this._tiltStep(shutter,-TILT_STEP)}><ha-icon icon="mdi:blinds-horizontal-closed"></ha-icon>−</button>
      <button class="rbtn tilt" title="${T("btn_tilt_more")}" @click=${()=>this._tiltStep(shutter,TILT_STEP)}><ha-icon icon="mdi:blinds-horizontal"></ha-icon>+</button>`:"";
    return html`<span class="srow-btns">
      <button class="rbtn up" title="${T("btn_up")}" @click=${()=>act("open")}><ha-icon icon="mdi:arrow-up-bold"></ha-icon></button>
      <button class="rbtn stop" title="${T("btn_stop")}" @click=${()=>act("stop")}><ha-icon icon="mdi:stop"></ha-icon></button>
      <button class="rbtn down" title="${T("btn_down")}" @click=${()=>act("close")}><ha-icon icon="mdi:arrow-down-bold"></ha-icon></button>${tilt}
    </span>`;
  }
  _tiltStep(shutter,delta){
    const eid=shutter?.cover_entity_id;
    if(!eid)return Promise.resolve();
    const cur=Number(this.hass?.states?.[eid]?.attributes?.current_tilt_position);
    const base=Number.isFinite(cur)?cur:50;
    const target=Math.max(0,Math.min(100,Math.round(base+delta)));
    return this.hass.callService("cover","set_cover_tilt_position",{entity_id:eid,tilt_position:target});
  }
  /* Der Mindestabstand aus den Einstellungen sitzt im Backend, in
     set_cover_position(). Diese Knöpfe rufen die cover-Dienste aber direkt
     auf – damit Home Assistant die Rechte je Entität selbst prüft, so wie es
     das für Dienstaufrufe aus dem Frontend tut. Deshalb wird hier ein zweites
     Mal gestaffelt, statt den Weg übers Backend zu nehmen und diese Prüfung
     zu verlieren.

     Gestaffelt wird auch "Stop": ein verschluckter Stopp-Befehl lässt den
     Rollladen bis zum Anschlag weiterfahren, ein um Sekunden späterer nicht. */
  /* Der Aussperrschutz sitzt im Backend, in get_effective_close_position() –
     und die Dashboard-Knoepfe kommen dort nicht vorbei: sie rufen die
     cover-Dienste direkt auf, damit Home Assistant die Rechte je Entitaet
     prueft (2.7.1). Bei aktiver Sperre fuhr der Knopf „Sonnenschutz" den
     Rollladen also vor die offene Terrassentuer. Zweite Stelle fuer dieselbe
     Regel, aus demselben Grund wie beim Markisenschutz.

     Bewusst dieselbe Wortliste wie window_helper._STATE_SYNONYMS: ein
     binary_sensor kennt nur on/off, im Formular steht aber „open" zur Wahl. */
  _winCanon(v){
    const t=String(v==null?"":v).toLowerCase().trim();
    return ({on:"on",true:"on","1":"on",open:"on",offen:"on","geöffnet":"on",
      geoeffnet:"on",auf:"on",off:"off",false:"off","0":"off",closed:"off",
      geschlossen:"off",zu:"off"})[t]||t;
  }
  _stateOf(id){
    const eid=String((Array.isArray(id)?id[0]:id)||"").trim();
    return eid?this.hass?.states?.[eid]?.state:undefined;
  }
  _windowOpen(s){
    const tiltId=s.window_tilted_entity_id;
    if(String((Array.isArray(tiltId)?tiltId[0]:tiltId)||"").trim()){
      const st=this._stateOf(tiltId);
      if(st!=null&&this._winCanon(st)===this._winCanon(s.window_tilted_entity_state??"on"))return true;
    }
    const openVal=this._winCanon(s.window_open_state??"on");
    const tiltVal=String(s.window_tilted_state??"none").toLowerCase().trim();
    for(const id of [s.window_entity_id,s.window_entity_id_2]){
      const eid=String((Array.isArray(id)?id[0]:id)||"").trim();
      if(!eid)continue;
      const raw=this.hass?.states?.[eid]?.state;
      if(raw==null||["unknown","unavailable"].includes(String(raw)))continue;
      const cur=String(raw).toLowerCase().trim();
      if(eid.startsWith("sensor.")){
        if(["open","offen","geöffnet","tilted","gekippt","kipp"].includes(cur))return true;
        continue;
      }
      if(tiltVal&&tiltVal!=="none"&&this._winCanon(cur)===this._winCanon(tiltVal))return true;
      if(this._winCanon(cur)===openVal)return true;
    }
    return false;
  }
  /* Nach unten klemmen, nie nach oben – und an einer Markise oder einem
     Dachfenster gar nicht: dort ist „weniger" die eingefahrene bzw. die
     geschlossene, also die sichere Seite. */
  _lockClamp(s,pos){
    if(hasGuard(s)||!s.lock_protection||!this._windowOpen(s))return pos;
    const min=Number(s.min_position_when_open??20);
    return Number.isFinite(min)&&pos<min?min:pos;
  }
  async _coverAction(shutters,action,group=false){
    let list=(shutters||[]).filter(s=>s?.cover_entity_id);
    /* Bei den Gruppenknoepfen eines Bereichs haengen Rollläden und Markisen
       zusammen. Zwei Aktionen bedeuten fuer eine Markise etwas anderes oder
       nichts: "Lueften" hat sie nicht, und "auf"/"Sonnenschutz" faehrt sie
       aus – das darf bei aktiver Sperre nicht passieren. "zu" und "Stop"
       bleiben immer erlaubt, das sind die sicheren Richtungen. */
    if(action==="vent")list=list.filter(s=>!hasGuard(s));
    if(action==="open"||action==="sun")
      list=list.filter(s=>!hasGuard(s)||!this._isAwningBarred(s));
    /* Ein Gruppenknopf ist der Bereich, der handelt – der Rollladenschalter
       gilt also. Ein defekter Rollladen, den jemand bewusst herausgenommen
       hat, fuhr trotzdem mit; zweimal als Fehler gemeldet. Die Knoepfe in der
       Zeile fahren ihn weiterhin: genau damit prueft man ihn nach der
       Reparatur, und deshalb steht die Pruefung nicht in set_cover_position(). */
    if(group){
      list=list.filter(s=>!this._shutterAutoOff(s));
      if(action==="sun")list=list.filter(s=>s.shading_enabled!==false);
    }
    if(!list.length)return;
    const gap=Math.max(0,Number(this._data?.settings?.min_drive_gap)||0);
    /* Die Verzoegerung des Bereichs gilt auch fuer die Knoepfe, nicht nur fuer
       die Automatik (DerTomm, GitHub #18): sie sollte gerade den Stromkreis
       schonen, wenn alle Rollllaeden eines Bereichs zusammen fahren – und ein
       Klick auf "Runter" ist genau dieser Fall. Gerechnet wird je Rollladen mit
       dem Bereich, der fuer diese Aktion zustaendig ist, wie im Backend. */
    const delays=list.map((s,i)=>i?this._driveDelaySec(s,action,gap):0);
    /* Beim Klick gefragt: zweite Position, Stufen und Positions-Entitaet
       haengen an Sensoren. Ohne Antwort gilt die eingetragene Position. */
    let targets={};
    if(action==="sun"){
      try{targets=(await this.hass.callWS({type:"shutter_pilot/shade_targets"}))?.targets||{};}
      catch(e){targets={};}
    }
    const call=(s)=>{
      const eid=s.cover_entity_id;
      if(action==="stop")return this.hass.callService("cover","stop_cover",{entity_id:eid});
      if(action==="open")return this.hass.callService("cover","open_cover",{entity_id:eid});
      if(action==="close"){
        /* Bei aktiver Sperre wird aus „ganz zu" eine Teilfahrt – close_cover
           kennt keine Grenze, also muss hier eine Position gefahren werden. */
        const closed=Number(s.position_closed??0);
        const capped=this._lockClamp(s,closed);
        if(capped===closed)return this.hass.callService("cover","close_cover",{entity_id:eid});
        return this.hass.callService("cover","set_cover_position",{entity_id:eid,position:capped});
      }
      // Lüften nutzt dieselbe Position wie ein gekipptes Fenster.
      const target=action==="sun"?targets[eid]:null;
      const raw=action==="sun"
        ?(target?target.position:(s.position_sun_protect??50))
        :(s.position_when_window_tilted??50);
      const calls=[];
      // null = "Höhe unverändert": dann faehrt nur der Winkel.
      if(raw!==null){
        const pos=this._lockClamp(s,Number(raw));
        calls.push(this.hass.callService("cover","set_cover_position",{entity_id:eid,position:pos}));
      }
      /* Wer die Lamellen erst nach erreichter Hoehe will, bekommt sie hier
         nicht gleichzeitig mit der Fahrt – das Warten kann nur der Dienst. */
      const tilt=target?.tilt;
      if(tilt!=null&&(raw===null||!s.tilt_after_position))
        calls.push(this.hass.callService("cover","set_cover_tilt_position",{entity_id:eid,tilt_position:tilt}));
      return Promise.all(calls);
    };
    if(!delays.some(d=>d>0)){await Promise.all(list.map(call));return;}
    for(let i=0;i<list.length;i++){
      if(delays[i]>0)await new Promise(r=>setTimeout(r,delays[i]*1000));
      await call(list[i]);
    }
  }
  /* Wartezeit vor diesem Rollladen in Sekunden: das Groessere aus dem
     Mindestabstand (Einstellungen) und der Verzoegerung seines Bereichs. Bei
     "Stop" nur der Mindestabstand wie bisher – ein Stopp, der zehn Sekunden pro
     Rollladen wartet, waere keiner. */
  _driveDelaySec(s,action,gap){
    if(action==="stop")return gap;
    const id=(action==="open"&&s.area_up_id)?s.area_up_id:s.area_down_id;
    const a=(this._data?.areas||[]).find(x=>x&&x.id===id);
    const raw=Number(a?.drive_delay);
    const area=Number.isFinite(raw)?Math.max(0,raw):DEFAULT_AREA_DRIVE_DELAY;
    return Math.max(gap,area);
  }
  /* Gespeichert wird in Anlagereihenfolge; angezeigt alphabetisch. Sonst
     steht derselbe Bereich im Dashboard woanders als im Bereiche-Tab, je
     nachdem wann er angelegt wurde. Sortiert wird auf einer Kopie – die
     Reihenfolge in den Optionen bleibt unangetastet. */
  _sortedAreas(d){
    const areas=(d&&d.areas)||[];
    return [...areas].sort((x,y)=>String(x.name||x.id||"").localeCompare(
      String(y.name||y.id||""),undefined,{sensitivity:"base",numeric:true}));
  }
  /* Kopie zum Bearbeiten, nicht zum Speichern: id und Schalter-Entität fallen
     weg, damit _saveArea() eine neue id aus dem Namen baut und die Kopie nicht
     den Automatik-Schalter des Originals mitbenutzt. */
  _duplicateArea(a){
    const copy={...a};
    delete copy.id;delete copy.auto_entity_id;
    copy.name=`${a.name||a.id||""} ${this.t("copy_suffix")}`.trim();
    copy._isNew=true;
    this._editArea=copy;this.requestUpdate();
  }
  async _saveArea(){
    const a={...this._editArea};delete a._isNew;delete a._index;
    if(!a.id){a.id=this._areaIdFromName(a.name);}
    try{await this.hass.callWS({type:"shutter_pilot/save_area",area:a});this._editArea=null;await this._load();}catch(e){console.warn(e);alert("Error: "+e.message);}
  }
  async _deleteArea(id){
    if(!confirm(this.t("confirm_del_area").replace("{id}",id)))return;
    try{await this.hass.callWS({type:"shutter_pilot/delete_area",area_id:id});await this._load();}catch(e){console.warn(e);}
  }
  /* Der Eintrag, der dieselbe Cover-Entität schon belegt – oder null.
     Verglichen wird gegen den Index, nicht gegen die Entität: beim Bearbeiten
     ist der eigene Eintrag natürlich derselbe Rollladen. */
  _duplicateCover(s){
    const cover=(s?.cover_entity_id||"").trim();
    if(!cover)return null;
    const list=this._data?.shutters||[];
    const idx=s._index;
    return list.find((o,i)=>i!==idx&&(o?.cover_entity_id||"").trim()===cover)||null;
  }
  async _saveShutter(){
    const s={...this._editShutter};const idx=s._index;delete s._isNew;delete s._index;
    const dup=this._duplicateCover(this._editShutter);
    if(dup){alert(this.t("f_cover_dup").replace("{name}",dup.name||dup.cover_entity_id));return;}
    try{await this.hass.callWS({type:"shutter_pilot/save_shutter",shutter:s,index:idx});this._editShutter=null;await this._load();}catch(e){console.warn(e);alert("Error: "+e.message);}
  }
  async _deleteShutter(idx){
    if(!confirm(this.t("confirm_del_shutter")))return;
    try{await this.hass.callWS({type:"shutter_pilot/delete_shutter",index:idx});await this._load();}catch(e){console.warn(e);}
  }
}
if(!customElements.get("shutter-pilot-panel")){
  customElements.define("shutter-pilot-panel",ShutterPilotPanel);
}
