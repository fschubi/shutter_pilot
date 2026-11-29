/* Notfallöffnung (GitHub #37) im Panel: Banner, Einstellungen, Haken am Rollladen. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };

const { p } = makePanel();
const settings = () => render(p._renderEmergencySettings({ ...p._data.settings }, p._data));

ok("ohne Alarm: kein Banner", !render(p._renderEmergencyBanner(p._data)).includes("emg_banner_title"));
const live = { ...p._data, emergency: { active: true, since: new Date().toISOString(), sources: ["service"] } };
let out = render(p._renderEmergencyBanner(live));
ok("mit Alarm: Banner", out.includes("emg_banner_title"));
ok("mit Alarm: Quittieren-Knopf", out.includes("emg_btn_reset"));
p._isAdmin = () => false;
ok("ohne Rechte: kein Quittieren-Knopf", !render(p._renderEmergencyBanner(live)).includes("emg_btn_reset"));
p._isAdmin = () => true;

out = settings();
ok("Einstellungen: Ausloeser-Feld", out.includes("f_emg_entity"), out.slice(0, 200));
ok("Einstellungen: automatisch quittieren", out.includes("f_emg_autoreset"));
ok("Einstellungen: Testknopf", out.includes("btn_emg_test"));

p._editShutter = { cover_entity_id: "cover.rollladen_a", name: "A", area_up_id: "living",
  area_down_id: "living", _index: 0 };
ok("Rollladen: Haken zum Ausnehmen", render(p._renderShutterForm(p._data)).includes("f_emg_ignore"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
