/* Noch nicht schliessen (Tristan, Forum #197): Abschnitt im Bereich. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };

const { p, states } = makePanel();
p._data.settings.ui_mode = "expert";
states["binary_sensor.praesenz"] = { state: "on", attributes: { device_class: "occupancy" } };

ok("Abschnitt eingestuft (Experte)", p.constructor.EXPERT_SECS.includes("sec_nodown"));

p._editArea = { ...p._data.areas[3] };
let out = render(p._renderAreaForm());
ok("Abschnitt da", out.includes("sec_nodown") && out.includes("f_no_down_cond"));
ok("ohne Entitaet keine Nachlaufzeit und keine Frist", !out.includes("f_no_down_delay") && !out.includes("f_no_down_latest"));

p._editArea = { ...p._data.areas[3], sun_cond_no_down_entity: "binary_sensor.praesenz" };
out = render(p._renderAreaForm());
ok("mit Entitaet: Nachlaufzeit", out.includes("f_no_down_delay") && out.includes("f_no_down_delay_hint"));
ok("mit Entitaet: spaetestens um, leer = keine Grenze", out.includes("f_no_down_latest") && out.includes("f_bound_none"));
p._editArea.no_down_latest = "00:30";
ok("gespeicherte Frist wird gezeigt", render(p._renderAreaForm()).includes("00:30"));
delete p._editArea.no_down_latest;
ok("ohne gespeicherten Wert zeigt der Schieber 5", out.includes("5 min"));
p._editArea.no_down_delay = 12;
ok("gespeicherter Wert", render(p._renderAreaForm()).includes("12 min"));

p._editArea = { ...p._data.areas[2], sun_cond_no_down_entity: "binary_sensor.praesenz" };
{ const o = render(p._renderAreaForm()); const sec = o.slice(o.indexOf("sec_nodown"), o.indexOf("f_no_down_cond"));
  ok("ohne Zeitplan: Warnung im Abschnitt", sec.includes("f_needs_schedule")); }

p._data.settings.ui_mode = "simple";
p._editArea = { ...p._data.areas[3] };
ok("einfache Ansicht: unbenutzt ausgeblendet", !render(p._renderAreaForm()).includes("sec_nodown"));
p._editArea = { ...p._data.areas[3], sun_cond_no_down_entity: "binary_sensor.praesenz" };
ok("einfache Ansicht: benutzt bleibt sichtbar", render(p._renderAreaForm()).includes("sec_nodown"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
