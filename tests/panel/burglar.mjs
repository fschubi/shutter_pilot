/* Einbruchschutz (Olli, simon42 #313): Abschnitt in den Einstellungen, Haken
   am Rollladen, ein Kapitel in beiden Assistenten. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const LOCK = "lock.haustuer";

const house = (extra, status, saved = true) => {
  const { p, settings, shutters, states } = makePanel();
  Object.assign(states, { [LOCK]: { state:"locked", attributes:{} }, "binary_sensor.riegel": { state:"off", attributes:{ device_class:"lock" } },
    "binary_sensor.kontakt": { state:"on", attributes:{} } });
  if (p.hass) p.hass.states = { ...p.hass.states, ...states };
  const form = { ...settings, ...extra };
  p._data.settings = saved ? form : settings;
  p._data.burglar = status;
  return { p, shutters, form, out: () => render(p._renderBurglarSettings(form, p._data)) };
};

console.log("— Einstellungen —");
{
  let h = house({});
  ok("ohne Schloss: nur Einleitung und Auswahl", h.out().includes("f_burg_intro") && !h.out().includes("f_burg_delay"));
  h = house({ burglar_lock_entity: LOCK }, { active:false, locked:true, dark:null });
  let o = h.out();
  ok("mit Schloss: Hoehe, Wartezeit, Bedingung", ["f_burg_elev","f_burg_delay","f_burg_up_end","f_burg_cond"].every(k => o.includes(k)));
  ok("Vorgaben wie im Backend", o.includes(">0°<") && o.includes(">2 min<"), o.slice(0, 400));
  ok("eine 0 bleibt eine 0", house({ burglar_lock_entity: LOCK, burglar_delay: 0 }).out().includes(">0 min<"));
  ok("Warnung: kein Rollladen macht mit", o.includes("f_burg_none"));
  h.shutters[0].burglar_guard = true;
  ok("… weg, sobald einer mitmacht", !h.out().includes("f_burg_none"));
  ok("Stand wird gezeigt", o.includes("f_burg_now"));
  ok("… nicht fuer ein ungespeichertes Schloss", !house({ burglar_lock_entity: LOCK }, { active:false }, false).out().includes("f_burg_now"));
  ok("… nicht bei altem Backend", !house({ burglar_lock_entity: LOCK }).out().includes("f_burg_now"));
  ok("Schloss: kein Umkehren", !o.includes("f_burg_invert"));
  ok("Sensor der Klasse lock: kein Umkehren", !house({ burglar_lock_entity: "binary_sensor.riegel" }).out().includes("f_burg_invert"));
  ok("anderer Sensor: Umkehren", house({ burglar_lock_entity: "binary_sensor.kontakt" }).out().includes("f_burg_invert"));
  ok("gesetztes Umkehren bleibt erreichbar", house({ burglar_lock_entity: LOCK, burglar_lock_invert: true }).out().includes("f_burg_invert"));
  o = house({ burglar_lock_entity: LOCK, sun_cond_burglar_a_entity: "binary_sensor.kontakt" }).out();
  ok("zweite Bedingung erst nach der ersten", o.includes("f_burg_cond 2") && !h.out().includes("f_burg_cond 2"));
  ok("steht im Einstellungsformular", render(h.p._renderSettings(h.p._data)).includes("sec_burglar"));
}

console.log("— Rollladen —");
{
  const form = (extra, lock) => { const { p, shutters } = makePanel(); delete p._data.settings.burglar_lock_entity;
    if (lock) p._data.settings.burglar_lock_entity = LOCK;
    p._editShutter = { ...shutters[0], window_entity_id: "", window_tilted_entity_id: "", tilt_enabled: false, ...extra, _isNew: false };
    return render(p._renderShutterForm(p._data)); };
  let o = form({}, true);
  ok("Haken da, sonst nichts", o.includes("f_burg_guard") && !o.includes("f_burg_pos"));
  o = form({ burglar_guard: true }, true);
  ok("Position ohne Lamellen", o.includes("f_burg_pos") && !o.includes("f_burg_tilt"));
  ok("Warnung ohne Fensterkontakt", o.includes("f_burg_no_contact") && !o.includes("f_burg_no_lock"));
  o = form({ burglar_guard: true, window_entity_id: "binary_sensor.kontakt", tilt_enabled: true }, false);
  ok("Warnung ohne Schloss, Lamellen dabei", o.includes("f_burg_no_lock") && !o.includes("f_burg_no_contact") && o.includes("f_burg_tilt"));
}

console.log("— Assistenten —");
{
  const { p, shutters } = makePanel();
  const ch = (kind, o, id) => p._gChapters({ kind, o, orig: o, ans: {}, covers: {}, isNew: false }).find(c => c.id === id);
  const e = ch("settings", {}, "e_burglar");
  const o = { burglar_lock_entity: LOCK };
  ok("Haus: Ja mit Schloss, Nein leert es", e.get(o) === true && (e.set(o, false), o.burglar_lock_entity === "" && e.get(o) === false));
  delete p._data.settings.burglar_lock_entity;
  ok("Rollladen: ohne Schloss nicht gefragt", !ch("shutter", shutters[0], "r_burglar").show({}));
  ok("… aber wer den Haken hat, sieht ihn", ch("shutter", shutters[0], "r_burglar").show({ burglar_guard: true }));
  p._data.settings.burglar_lock_entity = LOCK;
  ok("… mit Schloss gefragt", ch("shutter", shutters[0], "r_burglar").show({}));
}
console.log(fails ? `${fails} FAIL` : "alles ok");
process.exit(fails ? 1 : 0);
