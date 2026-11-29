/* Zweite Sichtschutz-Stufe (Claus #276) im Rollladenformular. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const val = (out, label) => {
  const i = out.indexOf(label);
  if (i < 0) return null;
  const m = /slider-val">(-?\d+(?:\.\d+)?)%/.exec(out.slice(i));
  return m ? Number(m[1]) : null;
};

const { p } = makePanel();
p.hass.states["cover.bad"] = { state: "open", attributes: { current_position: 50, supported_features: 255 } };
const base = { cover_entity_id: "cover.bad", name: "Bad", area_up_id: "living", area_down_id: "living",
  tilt_enabled: true, _index: null };
const form = (s, mode = "expert") => {
  p._data = { ...p._data, settings: { ...p._data.settings, ui_mode: mode } };
  p._editShutter = s;
  return render(p._renderShutterForm(p._data));
};

let out = form({ ...base });
ok("ohne Sichtschutz: keine zweite Entitaet", !out.includes("f_privacy2_entity"));
out = form({ ...base, privacy_entity: "binary_sensor.licht" });
ok("mit Sichtschutz: zweite Entitaet", out.includes("f_privacy2_entity"));
ok("ohne zweite Entitaet: keine Position", !out.includes("f_privacy2_pos"));
out = form({ ...base, privacy_entity: "binary_sensor.licht", privacy2_entity: "binary_sensor.baden" });
ok("Position leer: zeigt 0 wie das Backend", val(out, "f_privacy2_pos") === 0, String(val(out, "f_privacy2_pos")));
ok("Lamellen leer: zeigt 0 wie das Backend", val(out, "f_privacy2_tilt") === 0, String(val(out, "f_privacy2_tilt")));
out = form({ ...base, privacy2_entity: "binary_sensor.baden", position_privacy2: 15 });
ok("nur zweite Stufe gesetzt: bleibt bedienbar", val(out, "f_privacy2_pos") === 15, String(val(out, "f_privacy2_pos")));
out = form({ ...base, privacy2_entity: "binary_sensor.baden" }, "simple");
ok("einfach, gesetzt: bleibt sichtbar", out.includes("f_privacy2_hint"));
out = form({ ...base }, "simple");
ok("einfach, nicht gesetzt: ausgeblendet", !out.includes("f_privacy2_hint"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
