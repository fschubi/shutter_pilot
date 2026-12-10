// Jeder Gruppenknopf auf dem Dashboard sendet seine eigene Aktion (Alfe-66, #10:
// der Sonnenschutz-Knopf muss das aktuelle Ziel fahren – das weiss nur das Backend).
import { Panel, flat } from "./harness.mjs";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const src = fs.readFileSync(process.env.PANEL || path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  "../../custom_components/shutter_pilot/frontend/shutter-pilot-panel.js"), "utf8");

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
for (const list of ["all", "sh"])
  for (const a of ["open","stop","close","sun","vent"])
    ok(`${list}: ${a}`, src.split(`this._groupAction(${list},"${a}")`).length === 2);
ok("kein Gruppenknopf mehr ueber den Browser", !src.includes(",true)}><ha-icon icon=\"mdi:arrow"));

// Modus "Pause": Minutenfeld nur dort, im Formular und im Assistenten.
const p = Object.create(Panel.prototype);
p.hass = { states:{}, user:{is_admin:true}, language:"de", services:{} };
p.requestUpdate = () => {};
const o = { manual_override:"pause" };
p._data = { settings:{}, shutters:[], areas:[] };
const g = { kind:"area", o, orig:{} };
const c = p._gChapters(g).find(x => x.id === "a_hand");
ok("Assistent bietet die Pause an", c.opts.includes("pause"));
const body = c.body(o, p._gF(o));
const txt = flat(body._s, body._v);
ok("Assistent fragt die Minuten", txt.includes('max="720"') && txt.includes("120 min"), txt.slice(0, 200));
ok("in anderen Modi nicht", c.body({ manual_override:"daily" }, {}) === "");
process.exit(fails ? 1 : 0);
