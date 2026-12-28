/* Das Formular zeigt die Uhrzeit, die wirklich gilt, auch wenn das Feld nie
   gespeichert wurde (Christian, simon42 #312: angezeigt 07:00, Backend 09:00).
   Die erwarteten Werte liefert test_panel.py aus dem Backend. */
import { makePanel, render } from "./fixture.mjs";

const want = JSON.parse(process.argv[2]);
let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const KEYS = { time: ["time_up","time_down","time_we_up","time_we_down"],
  brightness: ["w_up_from","w_up_to","w_down_from","w_down_to","we_up_from","we_up_to","we_down_from","we_down_to","b_latest_up","b_latest_down"] };
const bare = mode => ({ id: "a", name: "A", mode, b_latest_up_enabled: true, b_latest_down_enabled: true });
/* Schreibt mit, welchen Wert _timeField je Schluessel zeigt. */
const shown = (p, fn) => { const got = {}; const orig = p._timeField;
  p._timeField = function(o,k,l,fb,e){ if(!e) got[k] = o[k] || (fb ?? "07:00"); return orig.call(this,o,k,l,fb,e); };
  render(fn()); delete p._timeField; return got; };

for (const mode of ["time","brightness"]) {
  const { p } = makePanel();
  const a = bare(mode);
  p._editArea = a;
  const form = shown(p, () => p._renderAreaForm(a));
  for (const k of KEYS[mode]) ok(`Formular ${k} = ${want[k]}`, form[k] === want[k], form[k]);
  const guide = shown(p, () => p._gAreaTimes(a, p._gF(a)));
  for (const k of KEYS[mode].filter(k => !k.startsWith("b_"))) ok(`Assistent ${k}`, guide[k] === want[k], guide[k]);
}
{
  const { p } = makePanel();
  const a = { ...bare("time"), time_up: "06:15" };
  p._editArea = a;
  ok("Wochenende erbt die Wochenzeit", shown(p, () => p._renderAreaForm(a)).time_we_up === "06:15");
  const card = render(p._renderBrightnessInfo(bare("brightness")));
  ok("Karte zeigt dasselbe Fenster", card.includes("00:00") && !card.includes("05:00") && !card.includes("10:00"), card);
}
{
  const { p } = makePanel();
  const a = { id: "a", name: "A", mode: "brightness" };
  p._blatestToggle(a, "b_latest_up", true);
  ok("Einschalten speichert die gezeigte Zeit", a.b_latest_up_enabled === true && a.b_latest_up === want.b_latest_up, a.b_latest_up);
  a.b_latest_up = "07:00";
  p._blatestToggle(a, "b_latest_up", false); p._blatestToggle(a, "b_latest_up", true);
  ok("eigene Zeit bleibt beim Aus- und Einschalten", a.b_latest_up === "07:00");
  /* Der Haken im Formular haengt wirklich an _blatestToggle. */

  const src = p._renderAreaForm.toString();
  ok("beide Haken angeschlossen", src.includes('_blatestToggle(a,"b_latest_up"') && src.includes('_blatestToggle(a,"b_latest_down"'));
}
console.log(fails ? `${fails} FAIL` : "alles ok");
process.exit(fails ? 1 : 0);
