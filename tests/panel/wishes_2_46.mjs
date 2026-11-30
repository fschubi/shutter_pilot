/* Die drei neuen Bereichsfelder (#27, #14, #22). */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c) => { console.log((c?"  ok   ":"  FAIL ")+n); if(!c) fails++; };
const { p } = makePanel();
p._data = { ...p._data, settings: { ...p._data.settings, ui_mode: "expert" } };
const form = a => { p._editArea = { id:"x", name:"X", mode:"sun", sun_protect_enabled:true, _index:0, ...a };
  return render(p._renderAreaForm(p._data)); };

let out = form({});
ok("Sonnenmodus: Versatz, Haken angeboten", out.includes("f_sunrise_off") && out.includes("f_sun_by_elev"));
ok("ohne Haken keine Hoehen-Schieber", !out.includes("f_sun_up_elev"));
ok("ohne Bedingung keine neuen Haken", !out.includes("f_no_up_catch_up") && !out.includes("f_shade_needs_sensors"));
out = form({ sun_by_elevation:true, sun_up_elevation:0, sun_down_elevation:-6 });
ok("mit Haken Hoehen statt Versatz", out.includes("f_sun_down_elev") && !out.includes("f_sunrise_off"));
out = form({ sun_cond_no_up_entity:"input_boolean.x", sun_cond_a_entity:"sensor.lux" });
ok("mit Bedingungen beide Haken", out.includes("f_no_up_catch_up") && out.includes("f_shade_needs_sensors"));
out = form({ mode:"brightness", sun_cond_no_up_entity:"input_boolean.x" });
ok("Helligkeitsmodus holt selbst nach: kein Haken", !out.includes("f_no_up_catch_up"));

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
