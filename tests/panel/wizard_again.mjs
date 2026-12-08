/* Assistent erneut starten (Tristan, Forum #197): fuer einen weiteren Raum,
   im Reiter Bereiche, nur mit noch nicht eingerichteten Rollladen. Seit 2.51.0
   ist das der Bereich-Assistent mit Fragen; gespeichert wird weiter in einem
   Zug ueber quick_setup. */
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
const g = p._guide;
out = render(p._renderGuide(d));
ok("gestartet: Bereich-Assistent, ohne Ueberspringen", g.kind === "area" && g.isNew && out.includes("g_a_name") && !out.includes("wiz_skip"));
ok("beginnt mit neuem Bereich, Name leer", g.o.name === "" && !g.o.id, JSON.stringify(g.o.name));
ok("kein Auswahlband fuer bestehende Bereiche", !out.includes("wiz_area_new"));

g.pos = "a_covers";
out = render(p._renderGuide(d));
ok("nur neue Rollladen zur Wahl", out.includes("cover.buero") && !out.includes("cover.rollladen_a") && !out.includes("cover.markise_a"));

const sent = [];
p.hass.callWS = async m => { sent.push(m); return {}; };
p._load = async () => { p._data = { ...d, shutters: [...d.shutters, { cover_entity_id: "cover.buero", name: "Büro · Rollladen" }] }; };
g.o.name = "Büro";
g.covers = { "cover.buero": "window" };
await p._gSave(g, d);
const qs = sent.find(m => m.type === "shutter_pilot/quick_setup");
ok("speichert in einem Zug", !!qs && qs.area.id === "buero" && qs.shutters.length === 1, JSON.stringify(qs?.area?.id));
ok("Name mit Raum", qs?.shutters[0].name === "Büro · Rollladen", qs?.shutters[0].name);
ok("danach: Fertig-Seite mit dem neuen Rollladen", p._guide === g && g.pos === "done" && !p._wizOpen);
out = render(p._renderGuide(p._data));
ok("… bietet den Rollladen-Assistenten an", out.includes("g_done") && out.includes("Büro · Rollladen") && out.includes("g_btn_edit"));
p._guideClose();
ok("Fertig schliesst", p._guide === null);

p._wizStart(); p._wizClose();
ok("Abbrechen merkt sich kein Ueberspringen", !p._wizSkipped() && !p._wizOpen && p._guide === null);

delete states["cover.buero"];
p._data = d;
p._wizStart(); p._guide.pos = "a_covers";
out = render(p._renderGuide(d));
ok("alles eingerichtet: eigener Hinweis", out.includes("wiz_covers_all_done"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
