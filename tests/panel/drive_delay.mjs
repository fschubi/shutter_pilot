// Gruppenknoepfe geben die Liste ans Backend (mameier1234, GitHub #38). Frueher
// zaehlte der Browser die Verzoegerung selbst (DerTomm, #18); die Staffelung
// prueft jetzt tests/test_group_drive.py.
import { Panel, flat } from "./harness.mjs";

const timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); return timers.length; };
globalThis.clearTimeout = id => { if (id) timers[id - 1] = null; };

const ws = [], services = [];
let runs = [], broken = false, loads = 0;
const p = Object.create(Panel.prototype);
p.hass = { states:{}, user:{is_admin:false}, language:"de",
  callService:(d, s, data) => { services.push([s, data.entity_id, data.position]); return Promise.resolve(); },
  callWS:m => { ws.push(m); return broken ? Promise.reject(new Error("alt")) : Promise.resolve({ covers:1 }); } };
p.requestUpdate = () => {};
p._load = async () => { loads++; p._data = { ...p._data, group_runs:runs }; };

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const str = t => t && t._s ? flat(t._s, t._v) : String(t ?? "");
const A = { cover_entity_id:"cover.a", name:"A", position_closed:0 };
const B = { cover_entity_id:"cover.b", name:"B", position_closed:0 };
p._data = { settings:{}, shutters:[A,B], areas:[], group_runs:[] };

runs = [{ action:"open", total:2, waiting:["cover.b"] }];
await p._groupAction([A, B], "open");
ok("ein Befehl mit der ganzen Liste", ws.length === 1 && ws[0].type === "shutter_pilot/group_drive"
   && ws[0].action === "open" && ws[0].covers.join() === "cover.a,cover.b", JSON.stringify(ws));
ok("der Browser faehrt nicht selbst", services.length === 0, JSON.stringify(services));
ok("Wartende werden gezaehlt", str(p._renderWaiting([A, B])).includes("1 "), str(p._renderWaiting([A, B])));
ok("nur im Bereich, der wartet", p._renderWaiting([A]) === "");
ok("es wird nachgesehen, solange jemand wartet", timers.filter(Boolean).length === 1);
runs = [];
const [fn] = timers.filter(Boolean)[0];
timers.length = 0;
const before = loads;
await fn(); await null; await null;
ok("danach ist Schluss", loads === before + 1 && timers.filter(Boolean).length === 0, JSON.stringify(timers));
ok("und der Hinweis weg", p._renderWaiting([A, B]) === "");

ws.length = 0;
await p._groupAction([], "open");
ok("leerer Bereich: nichts", ws.length === 0);

// Zeilenknopf: direkt, nimmt den Rollladen aber aus der Gruppenfahrt.
await p._coverAction(A, "open");
ok("Zeile faehrt direkt", JSON.stringify(services) === '[["open_cover","cover.a",null]]', JSON.stringify(services));
ok("Zeile meldet sich ab", ws.length === 1 && ws[0].action === "drop" && ws[0].covers[0] === "cover.a", JSON.stringify(ws));
broken = true; services.length = 0;
await p._coverAction(A, "stop");
ok("auch ohne Antwort wird gefahren", services[0]?.[0] === "stop_cover");
const w = console.warn; console.warn = () => {};
await p._groupAction([A], "open");
console.warn = w;
ok("eine Absage wirft nicht", true);
broken = false; services.length = 0;

// Aussperrschutz in der Zeile bleibt im Panel.
p.hass.states["binary_sensor.tuer"] = { state:"on" };
const D = { cover_entity_id:"cover.d", position_closed:0, lock_protection:true, min_position_when_open:40, window_entity_id:"binary_sensor.tuer" };
await p._coverAction(D, "close");
ok("offene Tuer: nur bis zur Mindesthoehe", JSON.stringify(services) === '[["set_cover_position","cover.d",40]]', JSON.stringify(services));
await p._coverAction(A, "close");
ok("sonst ganz zu", services.at(-1)[0] === "close_cover");

// Pause nach Handfahrt.
p._data.hand_pause = { "cover.a": new Date(Date.now() + 3600e3).toISOString(), "cover.b": new Date(Date.now() - 1000).toISOString() };
const t = new Date(p._data.hand_pause["cover.a"]).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
ok("Pause: Zeichen mit Uhrzeit", str(p._pauseIcon(A)).includes(t), str(p._pauseIcon(A)));
ok("abgelaufene Pause: kein Zeichen", p._pauseIcon(B) === "");
ok("ohne Pause: kein Zeichen", p._pauseIcon(D) === "");

process.exit(fails ? 1 : 0);
