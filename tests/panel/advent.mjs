/* Adventszeit (eurofinder, simon42 #286) im Panel: Abschnitt am Bereich,
   Haken und Stellung am Rollladen, Zeile auf dem Dashboard. Die Datumsfelder
   sind Text (TT.MM.), gespeichert wird MM-DD wie im Backend. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const fns = t => (t && t._v) ? t._v.flatMap(v => typeof v === "function" ? [v] : fns(v)) : [];

const { p } = makePanel();
p.requestUpdate = () => {};
ok("Abschnitt eingestuft (Experte)", p.constructor.EXPERT_SECS.includes("sec_advent"));

const areaForm = (a, mode = "expert") => {
  p._data = { ...p._data, settings: { ...p._data.settings, ui_mode: mode } };
  p._editArea = a;
  return render(p._renderAreaForm());
};
let out = areaForm({ ...p._newArea(), mode: "time" });
ok("Bereich: Haken da, Felder erst mit Haken", out.includes("f_advent_enable") && !out.includes("f_advent_time"));
out = areaForm({ ...p._newArea(), mode: "time" }, "simple");
ok("einfach, nicht gesetzt: ausgeblendet", !out.includes("f_advent_enable"));
out = areaForm({ ...p._newArea(), mode: "time", advent: true, advent_close_time: "22:00", advent_to: "01-06" }, "simple");
ok("einfach, gesetzt: sichtbar", out.includes("f_advent_enable") && out.includes("f_advent_time"));
ok("Ende als TT.MM.", out.includes("06.01."));
ok("Abendverhalten: beide Wahlen", out.includes("f_advent_ev_pos") && out.includes("f_advent_ev_stay"));
ok("mit Uhrzeit: keine Warnung", !out.includes("f_advent_no_trigger"));
out = areaForm({ ...p._newArea(), mode: "time", advent: true, advent_close_time: "" });
ok("ohne Uhrzeit und Entitaet: Warnung", out.includes("f_advent_no_trigger"));
out = areaForm({ ...p._newArea(), mode: "time", advent: true, advent_close_entity: "light.lichterkette" });
ok("mit Entitaet: Umkehren angeboten, keine Warnung", out.includes("f_advent_invert") && !out.includes("f_advent_no_trigger"));

/* Entitaet statt Datum (elektrikpe2, simon42 #323); Woerter wie season_entity_on() */
{
  const form = (state, extra = {}, id = "sensor.saison") => {
    p.hass.states[id] = state == null ? undefined : { state, attributes: {} };
    return areaForm({ ...p._newArea(), mode: "time", advent: true, advent_close_time: "22:00", advent_season_entity: id, ...extra });
  };
  const verdict = o => ["adv_now_yes", "adv_now_no", "adv_now_dead"].filter(k => o.includes(k)).join();
  for (const [raw, want] of [["2. Advent","yes"],["Weihnachten","yes"],["on","yes"],["Sommer","no"],["","no"],["kein Advent","no"],["unavailable","dead"],[null,"dead"]])
    ok(`Saison "${raw}" -> ${want}`, verdict(form(raw)) === "adv_now_" + want, verdict(form(raw)));
  ok("eigene Zustaende", verdict(form("Kerzen", { advent_season_states: "deko, kerzen" })) === "adv_now_yes"
    && verdict(form("Advent", { advent_season_states: "deko" })) === "adv_now_no");
  ok("Textsensor: Feld fuer Zustaende", form("x").includes("f_advent_season_states"));
  ok("Schalter: kein Feld fuer Zustaende", !form("on", {}, "input_boolean.advent").includes("f_advent_season_states"));
  ok("ohne Entitaet kein Urteil", verdict(areaForm({ ...p._newArea(), mode: "time", advent: true })) === "");
}

/* Daemmerungs-Auswahl: setzt die Hoehe, markiert die geltende */
{
  const a = { ...p._newArea(), mode: "sun", sun_by_elevation: true, sun_up_elevation: 0, sun_down_elevation: -6 };
  out = areaForm(a);
  ok("Auswahl fuer hoch und runter", out.split("tw_nautical").length === 3);
  const deep = t => Array.isArray(t) ? t.flatMap(deep) : typeof t === "function" ? [t] : t && t._v ? deep(t._v) : [];
  const btn = deep(p._twilight(a, "sun_down_elevation", -6)); btn[3]();
  ok("Nautisch setzt -12", a.sun_down_elevation === -12 && a.sun_up_elevation === 0, a.sun_down_elevation);
  const act = o => render(p._twilight(o, "sun_down_elevation", -6)).split("preset active").length - 1;
  ok("geltende markiert, eigener Wert keine, leer = Vorgabe", act(a) === 1 && act({ sun_down_elevation: -4 }) === 0 && act({}) === 1);
  ok("mit Versatz: keine Auswahl", !areaForm({ ...a, sun_by_elevation: false }).includes("tw_nautical"));
}
/* Sonnenhoehe -90 bis 90 mit Zahlenfeld (CDSystem1283, simon42 #326) */
{
  const deep = t => Array.isArray(t) ? t.flatMap(deep) : typeof t === "function" ? [t] : t && t._v ? deep(t._v) : [];
  p.hass.config = { latitude: 51 };
  const a = { mode: "sun", sun_by_elevation: true };
  const show = o => render(p._sunElev(o, "up"));
  ok("Bereich -90 bis 90", show(a).split('min="-90" max="90"').length === 3);
  const [slide, num] = deep(p._sunElev(a, "up"));
  slide({ target: { value: "4.5" } }); ok("Schieber", a.sun_up_elevation === 4.5);
  const el = { value: "120" }; num({ target: el }); ok("Zahlenfeld begrenzt auf 90", a.sun_up_elevation === 90 && el.value === 90, el.value);
  const leer = { value: "" }; num({ target: leer }); ok("leer aendert nichts", a.sun_up_elevation === 90 && leer.value === 90);
  ok("90 ohne Uhrzeit: Warnung", show(a).includes("f_elev_never"));
  ok("90 mit Uhrzeit: keine", !show({ ...a, sun_latest_up: "08:00" }).includes("f_elev_never"));
  ok("62 ist bei 51 Grad Nord erreichbar, 63 nicht", !show({ sun_up_elevation: 62 }).includes("f_elev_never") && show({ sun_up_elevation: 63 }).includes("f_elev_never"));
  ok("abends andersherum", render(p._sunElev({ sun_down_elevation: -90 }, "down")).includes("f_elev_never") && !render(p._sunElev({ sun_down_elevation: 90 }, "down")).includes("f_elev_never"));
}
{
  p.hass.states["sensor.griff"] = { state: "tilt", attributes: {} };
  ok("EnOcean tilt = Fenster offen", p._windowOpen({ window_entity_id: "sensor.griff" }) === true);
}

/* Datumsfeld: Eingabe TT.MM. -> MM-DD, Unsinn bleibt stehen und warnt. */
const obj = {};
const change = v => fns(p._mdField(obj, "advent_from", "x", "y")).forEach(f => f({ target: { value: v } }));
change("24.12."); ok("24.12. -> 12-24", obj.advent_from === "12-24", obj.advent_from);
change("1.12");   ok("1.12 -> 12-01", obj.advent_from === "12-01", obj.advent_from);
change("31.11."); ok("31.11. abgelehnt, alter Wert bleibt", obj.advent_from === "12-01", obj.advent_from);
ok("Warnung bei Unsinn", render(p._mdField(obj, "advent_from", "x", "y")).includes("f_md_invalid"));
change("29.02."); ok("29.02. erlaubt", obj.advent_from === "02-29", obj.advent_from);
change("");       ok("leer = Rueckfall", obj.advent_from === "", obj.advent_from);

/* Rollladen */
p.hass.states["cover.wohnen"] = { state: "open", attributes: { current_position: 100, supported_features: 255 } };
const base = { cover_entity_id: "cover.wohnen", name: "Wohnen", area_up_id: "living", area_down_id: "living", _index: null };
const form = s => { p._data = { ...p._data, settings: { ...p._data.settings, ui_mode: "expert" } }; p._editShutter = s; return render(p._renderShutterForm(p._data)); };
out = form({ ...base });
ok("Rollladen: Haken da, Stellung erst mit Haken", out.includes("f_advent_shutter") && !out.includes("f_advent_pos"));
p._data.areas = p._data.areas.map(a => a.id === "living" ? { ...a, advent: false } : a);
out = form({ ...base, advent: true, position_advent: 40 });
ok("Bereich ohne Advent: Warnung", out.includes("f_advent_area_off"));
ok("Stellung da, Lamellen nur mit Lamellen", out.includes("f_advent_pos") && !out.includes("f_advent_tilt"));
p._data.areas = p._data.areas.map(a => a.id === "living" ? { ...a, advent: true } : a);
out = form({ ...base, advent: true, position_advent: 40, tilt_enabled: true });
ok("Bereich mit Advent: keine Warnung", !out.includes("f_advent_area_off"));
ok("mit Lamellen: Lamellenfeld", out.includes("f_advent_tilt"));

/* Dashboard */
const area = p._data.areas.find(a => a.id === "living");
ok("ausserhalb der Saison: nichts", render(p._renderAdventInfo(area, { advent: {} })) === "");
p.hass.states["light.kette"] = { state: "on", attributes: { friendly_name: "Lichterkette <b>" } };
out = render(p._renderAdventInfo(area, { advent: { living: { late: "22:00", trigger: "light.kette", closed_fully: false } } }));
ok("Saison: Baum, Uhrzeit, Ausloeser", out.includes("🎄") && out.includes("22:00") && out.includes("Lichterkette"));
out = render(p._renderAdventInfo(area, { advent: { living: { late: "22:00", trigger: "", closed_fully: true } } }));
ok("spaet: ganz zu", out.includes("dash_advent_done") && !out.includes("22:00"));
ok("Dashboardkarte zeigt die Zeile", render(p._dashCard(area, { ...p._data, advent: { living: { late: "22:00", trigger: "", closed_fully: false } } })).includes("🎄"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
