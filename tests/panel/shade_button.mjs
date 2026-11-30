// Der Sonnenschutz-Knopf fragt die aktuelle Zielstellung ab (Alfe-66, #10).
import { Panel } from "./harness.mjs";

globalThis.setTimeout = (fn) => { fn(); return 0; };
const calls = [];
let targets = {}, broken = false;
const p = Object.create(Panel.prototype);
p.hass = { states:{}, user:{is_admin:true}, language:"de",
  callService:(d, s, data) => { calls.push([s, data.entity_id, data.position ?? data.tilt_position]); return Promise.resolve(); },
  callWS:(msg) => broken ? Promise.reject(new Error("alt")) : Promise.resolve({ targets }) };
p.t = k => k; p.requestUpdate = () => {};
p._data = { settings:{}, shutters:[], areas:[{ id:"a", drive_delay:0 }] };

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const run = async (sh, t) => {
  calls.length = 0; targets = t ? { "cover.1": t } : {};
  await p._coverAction([{ cover_entity_id:"cover.1", area_down_id:"a", position_sun_protect:50, ...sh }], "sun");
  return JSON.stringify(calls);
};

let c = await run({}, { position:20, tilt:null });
ok("zweite Position statt der eingetragenen", c === '[["set_cover_position","cover.1",20]]', c);
c = await run({}, { position:null, tilt:35 });
ok("Hoehe unveraendert: nur der Winkel", c === '[["set_cover_tilt_position","cover.1",35]]', c);
c = await run({}, { position:40, tilt:35 });
ok("Hoehe und Winkel", c === '[["set_cover_position","cover.1",40],["set_cover_tilt_position","cover.1",35]]', c);
c = await run({ tilt_after_position:true }, { position:40, tilt:35 });
ok("Lamellen erst nach der Hoehe: nicht gleichzeitig", c === '[["set_cover_position","cover.1",40]]', c);
broken = true;
c = await run({}, null);
ok("ohne Antwort die eingetragene Position", c === '[["set_cover_position","cover.1",50]]', c);

process.exit(fails ? 1 : 0);
