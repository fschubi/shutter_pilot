/* Hilfe hinter dem Fragezeichen, Versatz-Hinweis bei greifender Zeitklammer,
   Fenstertexte passend zum Kontakt (Tristan, Forum #206). */
import { Panel, makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const fresh = () => { const m = makePanel(); delete m.p._helpIsOpen; return m; };
const count = (s, x) => s.split(x).length - 1;

console.log("— Klappen —");
{
  const { p, shutters } = fresh();
  p._editShutter = { ...shutters[0], _isNew: false, _index: 0 };
  const form = () => render(p._renderShutterForm(p._data));
  let out = form();
  ok("zu: Text weg, Fragezeichen da", !out.includes("f_drive_after_hint") && out.includes("help-btn"));
  ok("zu: kein Hilfekasten", !out.includes("help-txt"));
  const ev = { d: 0, s: 0, preventDefault(){ this.d++; }, stopPropagation(){ this.s++; } };
  p._helpToggle(ev, "f_drive_after_hint");
  ok("Klick schaltet weder Haken noch Abschnitt", ev.d === 1 && ev.s === 1);
  out = form();
  ok("auf: genau dieser Text", out.includes("f_drive_after_hint") && count(out, "help-txt") === 1);
  ok("auf: aria-expanded", count(out, 'aria-expanded=true\n      @click=') === 1);
  p._helpToggle(ev, "f_drive_after_hint");
  ok("zweiter Klick: wieder zu", !form().includes("help-txt"));
  p._helpToggle(ev, "f_privacy_hint+f_privacy_tv");
  out = form();
  ok("zwei Absaetze, ein Kasten", out.includes("f_privacy_hint") && out.includes("f_privacy_tv") && count(out, "help-txt") === 1);
}
{
  const { p, settings } = fresh();
  p._data.settings = p._settings = settings;
  const ev = { preventDefault(){}, stopPropagation(){} };
  p._helpToggle(ev, "f_guard_hyst_hint#wind");
  ok("Wind klappt Regen und Frost nicht mit auf", count(render(p._renderSettings(p._data)), "f_guard_hyst_hint") === 1);
}

console.log("— Jedes Fragezeichen hat seinen Text und umgekehrt —");
{
  const { p, areas, shutters } = fresh();
  let q, t;
  p._hl = function(l, id){ q.add(id); return Panel.prototype._hl.call(this, l, id); };
  p._ht = function(id){ t.add(id); return Panel.prototype._ht.call(this, id); };
  const pair = (n, fn) => { q = new Set(); t = new Set(); render(fn());
    const a = [...q].filter(x => !t.has(x)), b = [...t].filter(x => !q.has(x));
    ok(n + " (" + q.size + ")", q.size > 0 && !a.length && !b.length, "ohne Text: " + a + " / ohne Knopf: " + b); };
  pair("Einstellungen", () => p._renderSettings(p._data));
  p._data.settings = { ...p._data.settings, burglar_lock_entity: "lock.haustuer", sun_cond_burglar_a_entity: "sensor.lux", sun_cond_burglar_b_entity: "sensor.lux" };
  pair("Einstellungen mit Einbruchschutz", () => p._renderSettings(p._data));
  for (const s of shutters) { p._editShutter = { ...s, _isNew: false };
    pair(s.name, () => p._renderShutterForm(p._data)); }
  p._editShutter = { ...shutters[0], window_tilted_state: "tilted", privacy_entity: "binary_sensor.rain", reference_run: true, burglar_guard: true };
  pair("Rollladen mit allem", () => p._renderShutterForm(p._data));
  for (const a of areas) { p._editArea = { ...a, advent: true }; pair("Bereich " + a.name, () => p._renderAreaForm(a)); }
}

console.log("— Sichtbar bleibt, was keine Erklaerung ist —");
{
  const { p, shutters } = fresh();
  p._editShutter = { ...shutters[2], _isNew: false };
  const out = render(p._renderShutterForm(p._data));
  ok("Warnung am Wetterschutz", out.includes("f_guard_ignores_switches"));
  ok("Einleitung des Abschnitts", out.includes("f_guard_intro"));
  p.__gInline = true;
  ok("im Assistenten offen, ohne Knopf", render(p._ht("f_x_hint")).includes("f_x_hint") && render(p._hl("L", "f_x_hint")) === "L");
}

console.log("— Fenstertexte —");
{
  const { p, shutters } = makePanel();
  const form = x => { p._editShutter = { ...shutters[0], _isNew: false, ...x }; return render(p._renderShutterForm(p._data)); };
  let out = form({});
  ok("ohne Kippzustand: eigener Text", out.includes(">f_win_debounce_hint_2state<") && out.includes(">f_win_open_delay_hint_2state<"));
  ok("… und nicht der vom Griff", !out.includes(">f_win_debounce_hint<") && !out.includes(">f_win_open_delay_hint<"));
  ok("die Felder selbst bleiben", out.includes("f_win_debounce") && out.includes("f_win_open_delay"));
  ok("ohne gespeicherten Wert: 5 s wie im Backend", out.includes(">5 s<"));
  for (const x of [{ window_tilted_state: "tilted" }, { window_tilted_entity_id: "binary_sensor.rain" }]) {
    out = form(x);
    ok("mit " + Object.keys(x)[0] + ": Text vom Griff", out.includes(">f_win_debounce_hint<") && !out.includes("_2state<"));
  }
}

console.log("— Versatz im Dashboard —");
{
  const { p } = makePanel();
  const sun = { next_rising: "2026-12-28T08:23:00", next_setting: "2026-12-28T16:23:00", elevation: -12.3 };
  const area = { id: "k", mode: "sun", sunrise_offset: 15, sunset_offset: 15 };
  const info = tr => render(p._renderSunInfo(area, { sun, area_triggers: { k: tr } }));
  const up = "2026-12-28T08:00:00", down = "2026-12-28T16:38:00";
  let out = info({ up, down, up_bound: "latest", up_bound_time: "08:00" });
  ok("Klammer morgens: nur abends ein Versatz", count(out, "sun_offset") === 1, count(out, "sun_offset"));
  ok("Klammer und Fahrzeit bleiben", out.includes("sun_bound_latest 08:00") && out.includes("sun_trigger_up"));
  out = info({ up, down, down_bound: "earliest", down_bound_time: "16:38" });
  ok("Klammer abends: nur morgens ein Versatz", count(out, "sun_offset") === 1 && out.indexOf("sun_offset") < out.indexOf("sun_next_set"));
  ok("ohne Klammer: beide", count(info({ up, down }), "sun_offset") === 2);
  ok("altes Backend: beide", count(info(undefined), "sun_offset") === 2);
}

console.log(fails ? `${fails} FAIL` : "alles ok");
process.exit(fails ? 1 : 0);
