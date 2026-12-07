/* Assistent erneut starten (Tristan, Forum #197): fuer einen weiteren Raum,
   im Reiter Bereiche, nur mit noch nicht eingerichteten Rollladen. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };

const { p, states } = makePanel();
states["cover.buero"] = { state: "open", attributes: { current_position: 100, supported_features: 15, friendly_name: "Rollladen" } };
p.hass.entities = { "cover.buero": { area_id: "buero" } };
p.hass.areas = { buero: { name: "Büro" } };
const d = p._data;

let out = render(p._renderAreas(d));
ok("Knopf im Reiter Bereiche", out.includes("wiz_again"));
ok("mit Rollladen kein Assistent auf dem Dashboard", !p._wizardActive(d));

p._wizStart();
out = render(p._renderAreas(d));
ok("gestartet: Assistent statt Liste", out.includes("wiz_intro_again") && !out.includes("wiz_skip"));
ok("beginnt mit neuem Bereich, Name leer", p._wiz.area._isNew === true && p._wiz.area.name === "", JSON.stringify(p._wiz.area.name));

p._wiz.step = 3;
out = render(p._renderAreas(d));
ok("nur neue Rollladen zur Wahl", out.includes("cover.buero") && !out.includes("cover.rollladen_a") && !out.includes("cover.markise_a"));

const sent = [];
p.hass.callWS = async m => { sent.push(m); return {}; };
p._load = async () => {};
p._wiz.area.name = "Büro";
p._wiz.covers = ["cover.buero"];
await p._wizFinish(d);
const qs = sent.find(m => m.type === "shutter_pilot/quick_setup");
ok("speichert in einem Zug", !!qs && qs.area.id === "buero" && qs.shutters.length === 1, JSON.stringify(qs?.area));
ok("Name mit Raum", qs?.shutters[0].name === "Büro · Rollladen", qs?.shutters[0].name);
ok("danach geschlossen", !p._wizOpen && p._wiz === null);

p._wizStart(); p._wizClose();
ok("Abbrechen merkt sich kein Ueberspringen", !p._wizSkipped() && !p._wizOpen);

delete states["cover.buero"];
p._wizStart(); render(p._renderAreas(d)); p._wiz.step = 3;
out = render(p._renderAreas(d));
ok("alles eingerichtet: eigener Hinweis", out.includes("wiz_covers_all_done"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
