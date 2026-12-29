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

/* Frist aus dem Zeitplan (CDSystem1283, simon42 #319) */
{
  const form = extra => { p._editArea = { id:"x", name:"X", sun_cond_no_down_entity:"binary_sensor.praesenz", ...extra };
    const o = render(p._renderAreaForm()); return o.slice(o.indexOf("sec_nodown"), o.indexOf("sec_advent")); };
  const sun = { mode:"sun", sun_latest_down:"21:10" };
  ok("Haken im Sonnenmodus, noch ohne Wirkung", (o => o.includes("f_no_down_plan_hint") && o.includes("f_no_down_latest") && !o.includes("21:10"))(form(sun)));
  ok("kein Haken im Zeitmodus", !form({ mode:"time", no_down_latest_plan:true }).includes("f_no_down_plan"));
  let o = form({ ...sun, no_down_latest_plan:true });
  ok("gesetzt: Zeit aus dem Zeitplan, eigenes Feld weg", o.includes("21:10") && !o.includes("f_no_down_latest") && !o.includes("f_no_down_plan_none"));
  ok("Wochenende erbt", o.split("21:10").length === 3);
  ok("eigene Wochenendzeit", form({ ...sun, sun_we_latest_down:"22:40", no_down_latest_plan:true }).includes("22:40"));
  o = form({ mode:"sun", no_down_latest_plan:true });
  ok("ohne Zeit im Zeitplan: Warnung, eigenes Feld bleibt", o.includes("f_no_down_plan_none") && o.includes("f_no_down_latest"));
  o = form({ mode:"brightness", no_down_latest_plan:true, b_latest_down:"20:20" });
  ok("Helligkeit: Grenze nicht eingeschaltet = keine", o.includes("f_no_down_plan_none") && !o.includes("20:20"));
  ok("Helligkeit: eingeschaltet, nie gespeichert = 18:00 wie im Backend",
    form({ mode:"brightness", no_down_latest_plan:true, b_latest_down_enabled:true }).includes("18:00"));
  const ch = (o2, id) => p._gChapters({ kind:"area", o:o2, orig:o2, ans:{}, covers:{}, isNew:false }).find(c => c.id === id);
  const both = { mode:"time", workday_sensor_down:"binary_sensor.praesenz" };
  const c = ch(both, "a_workday");
  ok("Assistent: nur der Abendsensor zaehlt als Ja, Nein leert ihn", c.get(both) === true && (c.set(both, false), !both.workday_sensor_down));
  const full = render(p._renderAreaForm());
  ok("Abendsensor im Formular", full.includes("f_workday_down"));
}

p._data.settings.ui_mode = "simple";
p._editArea = { ...p._data.areas[3] };
ok("einfache Ansicht: unbenutzt ausgeblendet", !render(p._renderAreaForm()).includes("sec_nodown"));
p._editArea = { ...p._data.areas[3], sun_cond_no_down_entity: "binary_sensor.praesenz" };
ok("einfache Ansicht: benutzt bleibt sichtbar", render(p._renderAreaForm()).includes("sec_nodown"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
