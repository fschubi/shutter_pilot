/* Assistenten fuer Bereich, Rollladen/Markise/Dachfenster und Einstellungen
   (2.51.0, Tristan #197, manatarms simon42 #295, bjoerg #122/#144).

   Was hier festgenagelt wird:
   - jedes Kapitel jeder Art rendert, in jeder Antwort, ohne ReferenceError
     und ohne rohen Schluessel in der echten Sprache;
   - Antworten schreiben genau die Schluessel, die das Formular auch schreibt;
   - Bearbeiten speichert die ganze Kopie, aber nur das Angefasste weicht ab;
   - "eigene Einstellung" bleibt, bis jemand etwas anderes waehlt;
   - gespeichert wird ueber die vorhandenen Befehle, Einstellungen ohne
     unnoetiges Neuladen. */
import fs from "node:fs";
import { makePanel, render, Panel } from "./fixture.mjs";

const SUN_KEYS = ["sun_by_elevation","sun_up_elevation","sun_down_elevation","sun_earliest_up","sun_latest_up",
  "sun_earliest_down","sun_latest_down","sun_we_earliest_up","sun_we_latest_up","sun_we_earliest_down","sun_we_latest_down"];

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);

/* ─── 1. Alles rendert, in echter Sprache ohne rohe Schluessel ─── */
console.log("— Rendern aller Kapitel —");
{
  const { p } = makePanel();
  p.t = Panel.prototype.t.bind(p);
  Object.defineProperty(p, "_lang", { get: () => "de", configurable: true });
  const d = p._data;
  const raw = out => [...new Set((out.match(/\b(?:g|f|wiz|sec|mode)_[a-z0-9_]+\b/g) || [])
    .filter(k => !/^(?:sec_|g_tpl)/.test(k) || k.startsWith("g_tpl_all")))];
  /* Die Art nicht durchprobieren: danach waere jeder neue Eintrag ein
     Dachfenster, und die Rollladen-Kapitel liefen gegen das falsche Objekt. */
  const answers = c => c.id === "r_kind" ? [null]
    : c.ty === "yn" ? [false, true] : c.ty === "ch" ? [...c.opts, "__custom"] : [null];
  const walk = (label, g) => {
    let n = 0, bad = [];
    for (const c of p._gChapters(g)) {
      if (c.show && !c.show(g.o)) continue;
      for (const a of answers(c)) {
        if (a !== null) p._gAnswer(g, c, a);
        g.pos = c.id;
        let out;
        try { out = render(p._renderGuide(d)); }
        catch (e) { bad.push(`${c.id}=${a}: ${e.message}`); continue; }
        const r = raw(out);
        if (r.length) bad.push(`${c.id}=${a}: ${r.join(",")}`);
        n++;
      }
    }
    for (const pos of ["overview", "summary"]) {
      g.pos = pos;
      try { const r = raw(render(p._renderGuide(d))); if (r.length) bad.push(`${pos}: ${r.join(",")}`); }
      catch (e) { bad.push(`${pos}: ${e.message}`); }
    }
    ok(`${label}: ${n} Antworten gerendert`, !bad.length && n > 0, bad.slice(0, 4).join(" | "));
  };
  for (const mode of ["time", "sun", "brightness", "none"]) {
    const a = { ...d.areas[0], mode };
    walk(`Bereich ${mode}, bearbeiten`, p._guideArea(a));
  }
  walk("Bereich neu", p._guideArea(null));
  walk("Bereich, erster Start", (p._data = { ...d, shutters: [] }, p._guideArea(null, { first: true })));
  p._data = d;
  d.shutters.forEach((s, i) => walk(`${s.name}, bearbeiten`, p._guideShutter(s, i)));
  for (const tpl of Panel.GUIDE_TPL_ORDER) {
    const g = p._guideShutter();
    p._gAnswer(g, p._gChapters(g)[0], tpl);
    g.o.cover_entity_id = "cover.rollladen_b";
    walk(`neu als ${tpl}`, g);
  }
  walk("Einstellungen", p._guideSettings());
}

/* ─── 2. Bereich: Antworten schreiben die Formular-Schluessel ─── */
console.log("— Bereich —");
{
  const { p, areas } = makePanel();
  const d = p._data;
  const g = p._guideArea(areas[0]);
  const ch = id => p._gChapters(g).find(c => c.id === id);
  ok("bearbeiten beginnt mit der Uebersicht", g.pos === "overview" && !g.isNew);
  ok("Antwort aus der Konfiguration gelesen", p._gAns(g, ch("a_sun")) === true && p._gAns(g, ch("a_vent")) === true);

  p._gAnswer(g, ch("a_sun_end"), "open");
  ok("Sonne weg: oeffnen", g.o.shade_release_opens === true);
  ok("… nur dieser Schluessel weicht ab", same(p._gDiff(g.orig, g.o), ["shade_release_opens"]), JSON.stringify(p._gDiff(g.orig, g.o)));
  p._gAnswer(g, ch("a_sun_end"), "stay");
  ok("zurueck auf bleiben: kein Unterschied mehr, wo vorher nichts stand", p._gDiff(g.orig, g.o).length === 0, JSON.stringify(p._gDiff(g.orig, g.o)));

  p._gAnswer(g, ch("a_workday"), false);
  ok("Nein leert den Sensor", g.o.workday_sensor === "");
  p._gAnswer(g, ch("a_workday"), true);
  g.pos = "a_workday"; p._gGo(g, 1);
  ok("Ja ohne Entitaet: geht nicht weiter", g.pos === "a_workday" && g.err === "g_need_entity");
  g.o.workday_sensor = "binary_sensor.fenster"; p._gGo(g, 1);
  ok("mit Entitaet weiter", g.pos !== "a_workday" && !g.err);

  p._gAnswer(g, ch("a_noup"), false);
  ok("Morgens unten: Nein raeumt beide Wege ab", g.o.we_no_up === false && g.o.sun_cond_no_up_entity === "");
  p._gAnswer(g, ch("a_random"), true);
  ok("Zufall: Ja setzt eine Vorgabe", g.o.random_offset === 15);
  p._gAnswer(g, ch("a_hand"), "daily");
  ok("Hand: Auswahl", g.o.manual_override === "daily");
  p._gAnswer(g, ch("a_advent"), true);
  ok("Advent: Ja setzt die spaete Uhrzeit", g.o.advent === true && g.o.advent_close_time === "22:00");

  const calls = [];
  p.hass.callWS = async m => { calls.push(m); return {}; };
  p._load = async () => {};
  await p._gSave(g, d);
  const sa = calls.find(c => c.type === "shutter_pilot/save_area");
  ok("bearbeiten speichert ueber save_area", calls.length === 1 && !!sa);
  const changed = Object.keys(sa.area).filter(k => !same(sa.area[k], areas[0][k]));
  ok("… die ganze Kopie, abweichend nur das Angefasste",
     sa.area.id === "living" && Object.keys(areas[0]).every(k => k in sa.area)
     && changed.every(k => ["workday_sensor","we_no_up","sun_cond_no_up_entity","no_up_catch_up","random_offset","manual_override","advent","advent_close_time"].includes(k)),
     JSON.stringify(changed));
  ok("… Workday-Sensor unveraendert, weil wieder derselbe", sa.area.workday_sensor === "binary_sensor.fenster");
  ok("danach geschlossen", p._guide === null);

  /* Neuer Bereich, nicht der erste: ohne Rollladen erlaubt. */
  const g2 = p._guideArea(null);
  ok("neu: erste Frage, keine Uebersicht", g2.pos === "a_name" && g2.isNew && !g2.first);
  g2.o.name = "Bad";
  calls.length = 0;
  await p._gSave(g2, d);
  const q = calls.find(c => c.type === "shutter_pilot/quick_setup");
  ok("neu ohne Rollladen: quick_setup mit leerer Liste", q && q.area.id === "bad" && q.shutters.length === 0);
  ok("… ohne Rollladen keine Fertig-Seite", p._guide === null);

  /* Nicht gezeigte Kapitel fuer "nichts fahren". */
  const g3 = p._guideArea({ ...areas[2] });
  const ids = p._gVisible(g3).map(c => c.id);
  ok("Modus none: keine Zeit-Kapitel", !ids.includes("a_times") && !ids.includes("a_workday") && !ids.includes("a_hand") && ids.includes("a_sun"));
}

/* ─── 3. Rollladen: Vorlagen, Fenster, eigene Einstellung ─── */
console.log("— Rollladen —");
{
  const { p, shutters } = makePanel();
  const d = p._data;

  const g = p._guideShutter();
  const kind = () => p._gChapters(g).find(c => c.id === "r_kind");
  ok("neu: zuerst die Art", g.pos === "r_kind" && g.isNew);
  p._gGo(g, 1);
  ok("ohne Art nicht weiter", g.pos === "r_kind" && g.err === "g_need_kind");
  p._gAnswer(g, kind(), "door");
  p._gGo(g, 1);
  ok("ohne Geraet nicht weiter", g.pos === "r_kind" && g.err === "g_need_cover");
  g.o.cover_entity_id = "cover.rollladen_b"; g.o.name = "Terrasse";
  ok("Tuer: Aussperrschutz und warten", g.o.lock_protection === true && g.o.min_position_when_open === 100 && g.o.drive_after_close === true);
  p._gAnswer(g, kind(), "raffstore");
  ok("Art wechseln: Geraet und Name bleiben", g.o.cover_entity_id === "cover.rollladen_b" && g.o.name === "Terrasse");
  ok("… Tuer-Vorgaben weg, Raffstore-Vorgaben da", !g.o.lock_protection && g.o.tilt_enabled === true && g.o.window_react === false && g.o.position_sun_protect === 0);
  ok("Raffstore: Wind und Referenzfahrt werden gefragt", ["r_tilt","r_storm","r_refrun"].every(id => p._gVisible(g).some(c => c.id === id)));
  p._gAnswer(g, kind(), "awning");
  ok("Markise: Art gesetzt, kein Hochfahr-Bereich", g.o.device_kind === "awning" && !("area_up_id" in g.o));
  const ids = p._gVisible(g).map(c => c.id);
  ok("… Markisen-Kapitel statt Fenster", ids.includes("r_track") && ids.includes("r_dusk") && !ids.includes("r_window") && !ids.includes("r_areas"));
  p._gAnswer(g, kind(), "roofwin");
  ok("Dachfenster: keine Positionsmeldungs-Frage, keine Markisenlaenge",
     g.o.device_kind === "window" && !p._gVisible(g).some(c => c.id === "r_feedback" || c.id === "r_track"));

  /* Fensterkontakt: drei Antworten fuer den Abend, eine pro Kombination. */
  const s0 = { ...shutters[1], window_entity_id: "binary_sensor.fenster" };
  const g2 = p._guideShutter(s0, 1);
  const ev = () => p._gChapters(g2).find(c => c.id === "r_win_evening");
  ok("Abend: ohne Haken = trotzdem schliessen", p._gAns(g2, ev()) === "close");
  p._gAnswer(g2, ev(), "wait");
  ok("warten", g2.o.drive_after_close === true && g2.o.window_vent_while_open === false);
  p._gAnswer(g2, ev(), "vent");
  ok("Lueftung jetzt", g2.o.drive_after_close === true && g2.o.window_vent_while_open === true);
  const op = p._gChapters(g2).find(c => c.id === "r_win_open");
  p._gAnswer(g2, op, "stay");
  ok("offen: stehen bleiben schaltet window_react ab", g2.o.window_react === false);
  const wn = p._gChapters(g2).find(c => c.id === "r_window");
  p._gAnswer(g2, wn, false);
  ok("kein Kontakt: alle drei Felder leer", g2.o.window_entity_id === "" && g2.o.window_entity_id_2 === "" && g2.o.window_tilted_entity_id === "");
  ok("… die Fensterfragen verschwinden", !p._gVisible(g2).some(c => c.id === "r_win_open" || c.id === "r_door"));

  /* Eigene Einstellung: Sichtschutz ohne Sonne, aber "unveraendert". */
  const s1 = { ...shutters[1], privacy_entity: "binary_sensor.fenster", privacy_sun: false, keep_position_privacy: true };
  const g3 = p._guideShutter(s1, 1);
  const pr = () => p._gChapters(g3).find(c => c.id === "r_privacy");
  ok("passt keine Antwort: eigene Einstellung", p._gAns(g3, pr()) === null);
  g3.pos = "r_privacy";
  let out = render(p._renderGuide(d));
  ok("… wird angezeigt und erklaert", out.includes("g_custom") && out.includes("g_custom_hint"));
  p._gAnswer(g3, pr(), "none");
  ok("Nein raeumt ab", g3.o.privacy_entity === "" && g3.o.keep_position_privacy === false);
  p._gAnswer(g3, pr(), "__custom");
  ok("zurueck zur eigenen Einstellung: alles wie vorher", p._gDiff(g3.orig, g3.o).length === 0 && p._gAns(g3, pr()) === null,
     JSON.stringify(p._gDiff(g3.orig, g3.o)));
  g3.pos = "summary";
  out = render(p._renderGuide(d));
  ok("… Zusammenfassung: nichts geaendert, Uebernehmen gesperrt", out.includes("g_no_changes") && /disabled/.test(out.split("wiz_finish")[0] + out.split("g_apply")[0]));
  p._gAnswer(g3, pr(), "tv");
  ok("Fernseher: Sonne und unveraendert", g3.o.privacy_sun === true && g3.o.keep_position_privacy === true);
  g3.o.privacy_entity = "";
  g3.pos = "r_privacy"; p._gGo(g3, 1);
  ok("Fernseher ohne Entitaet: nicht weiter", g3.pos === "r_privacy" && g3.err === "g_need_entity", g3.pos + " " + g3.err);
  g3.pos = "r_device";
  ok("… Pruefung vor dem Speichern findet es auch von woanders", p._gCheckAll(g3)?.err === "g_need_entity");

  /* Optional-Position: Ja setzt eine Vorgabe, Nein leert. */
  const s2 = { ...shutters[1] };
  const g4 = p._guideShutter(s2, 1);
  const alt = p._gChapters(g4).find(c => c.id === "r_alt");
  p._gAnswer(g4, alt, true);
  ok("warme Abende: Ja = Vorgabe 50", g4.o.position_closed_alt === 50);
  p._gAnswer(g4, alt, false);
  ok("… Nein = wieder wie vorher (nicht gesetzt)", p._gEmpty(g4.o.position_closed_alt) && p._gDiff(g4.orig, g4.o).length === 0);
  const s3 = { ...shutters[1], position_closed_alt: 40 };
  const g4b = p._guideShutter(s3, 1);
  p._gAnswer(g4b, p._gChapters(g4b).find(c => c.id === "r_alt"), false);
  ok("… war sie gesetzt, leert Nein sie", g4b.o.position_closed_alt === "");

  /* Speichern: save_shutter mit Index, Duplikat abgelehnt. */
  const calls = [];
  p.hass.callWS = async m => { calls.push(m); return {}; };
  p._load = async () => {};
  const g5 = p._guideShutter(shutters[1], 1);
  p._gAnswer(g5, p._gChapters(g5).find(c => c.id === "r_close2"), true);
  g5.o._shadeTmp = 1;  /* Formulare legen solche Merker an; die gehen nicht mit */
  await p._gSave(g5, d);
  const ss = calls.find(c => c.type === "shutter_pilot/save_shutter");
  ok("bearbeiten: save_shutter mit Index", ss && ss.index === 1 && ss.shutter.cover_entity_id === "cover.rollladen_b");
  ok("… Stufe zwei mit Vorgaben", ss.shutter.close_stage2 === true && ss.shutter.close_stage2_lux === 2 && ss.shutter.close_stage2_minutes === 5);
  ok("… keine Hilfsfelder", !Object.keys(ss.shutter).some(k => k.startsWith("_")));

  globalThis.alert = () => {};
  calls.length = 0;
  const g6 = p._guideShutter();
  p._gAnswer(g6, p._gChapters(g6)[0], "window");
  g6.o.cover_entity_id = "cover.rollladen_a";
  await p._gSave(g6, d);
  ok("neu mit vergebenem Geraet: nichts gespeichert", calls.length === 0 && p._guide === g6);

  /* Hinweise: was gewinnt, und Luecken. */
  const g7 = p._guideShutter({ ...shutters[0] }, 0);
  const notes = p._gNotes(g7).map(x => x[1]);
  ok("Tuer mit Kontakt: Hinweis Aussperrschutz und warten", notes.includes("g_note_lock") && notes.includes("g_note_wait"));
  g7.o.window_entity_id = "";
  ok("Aussperrschutz ohne Kontakt: Luecke", p._gNotes(g7).some(([k, x]) => k === "gap" && x === "g_door_no_contact"));
}

/* ─── 4. Einstellungen: eigene Befehle, kein unnoetiges Neuladen ─── */
console.log("— Einstellungen —");
{
  const { p } = makePanel();
  const d = p._data;
  const calls = [];
  p.hass.callWS = async m => { calls.push(m); return {}; };
  p._load = async () => {};
  const ch = (g, id) => p._gChapters(g).find(c => c.id === id);

  let g = p._guideSettings();
  p._gAnswer(g, ch(g, "e_view"), "simple");
  await p._gSave(g, d);
  ok("nur die Ansicht: nur set_ui_mode", calls.length === 1 && calls[0].type === "shutter_pilot/set_ui_mode" && calls[0].mode === "simple");

  calls.length = 0;
  g = p._guideSettings();
  p._gAnswer(g, ch(g, "e_notify"), true);
  await p._gSave(g, d);
  ok("nur Benachrichtigungen: nur set_notify_enabled", calls.length === 1 && calls[0].type === "shutter_pilot/set_notify_enabled" && calls[0].enabled === true);

  calls.length = 0;
  g = p._guideSettings();
  p._gAnswer(g, ch(g, "e_verify"), false);
  p._gAnswer(g, ch(g, "e_view"), "simple");
  await p._gSave(g, d);
  const sv = calls.find(c => c.type === "shutter_pilot/save_settings");
  ok("Fahrtkontrolle aus: save_settings ...", !!sv && sv.settings.verify_enabled === false);
  ok("… ohne Ansicht und Benachrichtigung im Paket", !("ui_mode" in sv.settings) && !("notify_enabled" in sv.settings));
  ok("… die Ansicht getrennt", calls.some(c => c.type === "shutter_pilot/set_ui_mode"));

  calls.length = 0;
  g = p._guideSettings();
  p._gAnswer(g, ch(g, "e_weather"), true);
  ok("Wetter Ja behaelt die Entitaet", g.o.weather_entity === "weather.home");
  p._gAnswer(g, ch(g, "e_gap"), false);
  ok("Abstand Nein = 0", g.o.min_drive_gap === 0);
  ok("Kaeltesperre, ein Rollladen hat den Haken: keine Luecke",
     !p._gNotes(g).some(x => x[1] === "g_gap_cold_unused"));
  g.o.verify_enabled = false; g.o.notify_enabled = true;
  ok("Meldung ohne Fahrtkontrolle: Luecke", p._gNotes(g).some(x => x[1] === "g_gap_notify_verify"));

  const ids = p._gVisible(p._guideSettings()).map(c => c.id);
  ok("Markisen vorhanden: Wetterschutz wird gefragt", ids.includes("e_guard") && ids.includes("e_rwind"));
  const { p: p2 } = makePanel();
  p2._data = { ...p2._data, shutters: p2._data.shutters.filter(s => !s.device_kind && !s.storm_guard), settings: { weather_entity: "" } };
  const ids2 = p2._gVisible(p2._guideSettings()).map(c => c.id);
  ok("ohne Markise und Windschutz: keine Wetterschutz-Fragen", !ids2.includes("e_guard") && !ids2.includes("e_rwind"));
}

/* ─── 5. Probefahrt, Abschnittsknopf, Rueckweg ins Formular ─── */
console.log("— Knoepfe —");
{
  const { p, shutters, areas } = makePanel();
  const svc = [];
  p.hass.callService = async (dom, s, data) => { svc.push([dom, s, data]); };
  const o = { ...shutters[0], position_sun_protect: 35, tilt_sun_protect: 60 };
  await p._gDrive(o, "position_sun_protect", false);
  await p._gDrive(o, "tilt_sun_protect", true);
  ok("Probefahrt Hoehe", same(svc[0], ["cover", "set_cover_position", { entity_id: "cover.rollladen_a", position: 35 }]), JSON.stringify(svc[0]));
  ok("Probefahrt Lamellen", same(svc[1], ["cover", "set_cover_tilt_position", { entity_id: "cover.rollladen_a", tilt_position: 60 }]), JSON.stringify(svc[1]));
  ok("ohne Geraet in HA: kein Probefahrt-Knopf", render(p._gDriveBtn({ cover_entity_id: "cover.gibtsnicht" }, "position_open")) === "");

  p.__gForm = "area";
  ok("Abschnittsknopf im Bereichsformular", render(p._gSecBtn("sec_sunprotect")).includes("g-sec-btn"));
  ok("… nicht fuer Abschnitte ohne Kapitel", render(p._gSecBtn("sec_drive")) === "");
  p._isAdmin = () => false;
  ok("… nicht ohne Adminrechte", render(p._gSecBtn("sec_sunprotect")) === "");
  p._isAdmin = () => true;
  p.__gForm = null;
  ok("… nicht ausserhalb eines Formulars", render(p._gSecBtn("sec_sunprotect")) === "");

  /* In den echten Formularen: an jedem zugeordneten Abschnitt ein Knopf. */
  {
    const { p: q, areas: A, shutters: S } = makePanel();
    const cnt = out => (out.match(/g-sec-btn/g) || []).length;
    q._editArea = { ...A[0], _index: 0 };
    const na = cnt(render(q._renderAreaForm(A[0])));
    q._editShutter = { ...S[0], _index: 0 };
    const ns = cnt(render(q._renderShutterForm(q._data)));
    q._editShutter = { ...S[2], _index: 2 };
    const nw = cnt(render(q._renderShutterForm(q._data)));
    const nst = cnt(render(q._renderSettings(q._data)));
    ok(`Formulare tragen die Knoepfe (Bereich ${na}, Rollladen ${ns}, Markise ${nw}, Einstellungen ${nst})`,
       na >= 8 && ns >= 6 && nw >= 4 && nst >= 6);
    q._isAdmin = () => false;
    q._editArea = { ...A[0], _index: 0 };
    ok("… ohne Adminrechte keiner", cnt(render(q._renderAreaForm(A[0]))) === 0);
  }

  /* Aus dem Formular: ungespeicherte Aenderungen gehen mit, Abbrechen kehrt zurueck. */
  p._editArea = { ...areas[0], name: "Geaendert" };
  const g = p._guideFromForm("area", "a_sun");
  ok("springt ins Kapitel", g.pos === "a_sun" && g.ret && g.o.name === "Geaendert");
  p._guideClose();
  ok("Abbrechen: Formular bleibt offen", p._editArea && p._editArea.name === "Geaendert" && p._guide === null);
  p._editArea = { ...p._newArea(), name: "Neu" };
  const g2 = p._guideFromForm("area", "a_sun");
  ok("neuer Bereich aus dem Formular: speichert als neuer Bereich", g2.newArea && !g2.isNew);
  const calls = [];
  p.hass.callWS = async m => { calls.push(m); return {}; };
  p._load = async () => {};
  await p._gSave(g2, p._data);
  ok("… ueber save_area mit eigener ID, Formular zu", calls[0]?.type === "shutter_pilot/save_area" && calls[0].area.id === "neu" && p._editArea === null,
     JSON.stringify(calls[0]?.area?.id));

  p._editShutter = { ...shutters[1], _index: 1, position_sun_protect: 33 };
  const g3 = p._guideFromForm("shutter", "r_window");
  ok("Rollladen aus dem Formular: mit Index und Aenderung", g3.index === 1 && g3.o.position_sun_protect === 33 && g3.pos === "r_window");

  /* Tab-Wechsel raeumt auf. */
  p._guideSettings();
  ok("Assistent offen", !!p._guide);
}

/* ─── 7. Jeder Schluessel, den ein Kapitel anfasst, gibt es im Backend ───
   Ein Tippfehler im Schluessel speichert sauber und wirkt nie – genau der
   Fehler, den kein Rendertest sieht. Massstab ist const.py. */
console.log("— Schluessel gegen const.py —");
{
  const src = fs.readFileSync(new URL("../../custom_components/shutter_pilot/const.py", import.meta.url), "utf8");
  const lit = new Set([...src.matchAll(/^[A-Z][A-Z0-9_]*\s*(?::[^=]+)?=\s*"([a-z][a-z0-9_{}]*)"/gm)].map(m => m[1]));
  for (const m of src.matchAll(/^[A-Z][A-Z0-9_]*SLOTS?\s*=\s*\(([^)]*)\)/gm))
    for (const x of m[1].matchAll(/"([a-z0-9_]+)"/g)) lit.add(x[1]);
  for (const m of src.matchAll(/f"([a-z_]+)\{n\}([a-z_]*)"\s+for n in SHADE_LEVELS/g))
    for (const n of [1, 2, 3]) lit.add(m[1] + n + m[2]);
  const tpls = [...lit].filter(x => x.includes("{slot}")).map(t => t.split("{slot}"));
  const known = k => lit.has(k) || tpls.some(([a, b]) => k.startsWith(a) && k.endsWith(b) && lit.has(k.slice(a.length, k.length - b.length)));
  const { p } = makePanel();
  const d = p._data;
  const gs = [p._guideArea(d.areas[0]), p._guideArea(null), p._guideSettings(), ...d.shutters.map((s, i) => p._guideShutter(s, i))];
  const keys = new Set();
  for (const g of gs) for (const c of p._gChapters(g)) for (const k of c.keys || []) keys.add(k);
  /* Auch, was set() und die Vorlagen schreiben, ohne in keys zu stehen. */
  for (const g of gs) for (const c of p._gChapters(g)) {
    if (c.ty === "info" || c.id === "r_kind") continue;
    for (const v of c.ty === "yn" ? [false, true] : c.opts) {
      const o = JSON.parse(JSON.stringify(g.o)); c.set(o, v);
      for (const k of p._gDiff(g.o, o)) keys.add(k);
    }
  }
  for (const tpl of Panel.GUIDE_TPL_ORDER) for (const k of Object.keys(p._gTplBase(d, tpl))) if (!k.startsWith("_")) keys.add(k);
  const unknown = [...keys].filter(k => !known(k));
  ok(`${keys.size} Schluessel, alle in const.py`, keys.size > 200 && !unknown.length, unknown.join(","));
  ok("… die Pruefung selbst faengt einen Tippfehler", !known("sun_cond_sp_alt_entitiy") && !known("position_sun_protect_l4"));
}

/* ─── 8. Rundprobe: Antwort schreiben, wieder lesen, gleiche Antwort ───
   Ein Ja, das erst mit einer Entitaet etwas bewirkt, bekommt sie hier –
   ohne bleibt es ein Nein, und das ist richtig so. */
console.log("— Rundprobe je Frage —");
{
  const { p } = makePanel();
  const d = p._data;
  const fill = { a_noup: o => { o.we_no_up = true; }, a_sun_lvl: o => { o.sun_cond_sp_l2_entity = "x.y"; },
    e_emergency: o => { o.emergency_entities = ["x.y"]; }, r_privacy: o => { o.privacy_entity = "x.y"; } };
  const gs = [p._guideArea(d.areas[0]), p._guideArea(null), p._guideSettings(), ...d.shutters.map((s, i) => p._guideShutter(s, i))];
  let n = 0; const bad = [];
  for (const g of gs) for (const c of p._gChapters(g)) {
    if (c.ty === "info" || c.id === "r_kind") continue;
    for (const v of c.ty === "yn" ? [false, true] : c.opts) {
      const o = JSON.parse(JSON.stringify(g.o));
      c.set(o, v);
      if (v && v !== "none") { { const r = c.req && [].concat(c.req); if (r && !r.some(k => o[k])) o[r[0]] = "x.y"; } if (fill[c.id] && c.get(o) !== v) fill[c.id](o); }
      const back = c.get(o);
      if (back !== v) bad.push(`${g.kind}/${c.id}=${v} -> ${back}`);
      /* Und noch einmal geschrieben: nichts aendert sich mehr. */
      const o2 = JSON.parse(JSON.stringify(o)); c.set(o2, back);
      if (p._gDiff(o, o2).length) bad.push(`${g.kind}/${c.id}=${v} nicht stabil: ${p._gDiff(o, o2)}`);
      n++;
    }
  }
  ok(`${n} Antworten: lesen = schreiben`, n > 100 && !bad.length, bad.slice(0, 5).join(" | "));
}

/* ─── 9. Nachgezogene Felder (Sonnenhoehe, Klammern, Stufen, Sichtschutz 2) ─── */
console.log("— Nachgezogene Felder —");
{
  const { p, areas, shutters } = makePanel();
  const d = p._data;
  const html = g => { p._guide = g; return render(p._renderGuide(d)); };
  const empty = v => v == null || v === "";
  const ch = (g, id) => p._gChapters(g).find(c => c.id === id);

  const gs = p._guideArea({ ...areas[1] });
  gs.pos = "a_times";
  let out = html(gs);
  ok("Sonnenmodus: Haken nach Sonnenhoehe und Zeitklammern", /f_sun_by_elev\s*<\/label>/.test(out) && out.includes("f_earliest_up") && out.includes("f_we_latest_down") && !out.includes("f_sun_up_elev"));
  gs.o.sun_by_elevation = true; out = html(gs);
  ok("… mit Haken: Hoehen statt Offset", out.includes("f_sun_up_elev") && !out.includes("f_sunrise_off"));
  ok("… alle Klammern in keys", SUN_KEYS.every(k => ch(gs, "a_times").keys.includes(k)));

  const gb = p._guideArea(areas[0]); gb.pos = "a_times";
  ok("Helligkeit: Wochenendfenster", html(gb).includes("f_we_up_from") && html(gb).includes("f_we_down_to"));
  gb.pos = "a_sun";
  ok("Sonnenschutz: Zeitraum", html(gb).includes("f_season") && ch(gb, "a_sun").keys.includes("season_to"));

  /* Bereich: Stufen */
  const c = ch(gb, "a_sun_lvl");
  ok("Stufen: Ja aus der vorhandenen Bedingung", p._gAns(gb, c) === true);
  gb.pos = "a_sun_lvl"; out = html(gb);
  ok("… rendert zweite Position, drei Stufen und Haltezeit", out.includes("f_sp_alt_cond") && (out.match(/f_sp_lvl_cond/g) || []).length >= 3 && out.includes("f_sp_lvl_hold"));
  p._gAnswer(gb, c, false);
  ok("… Nein leert alle vier Bedingungen", ["sp_alt", "sp_l1", "sp_l2", "sp_l3"].every(x => !gb.o[`sun_cond_${x}_entity`]));
  const gn = p._guideArea(null); const cn = ch(gn, "a_sun_lvl");
  gn.o.sun_protect_enabled = true; p._gAnswer(gn, cn, true); gn.pos = "a_sun_lvl"; p._gGo(gn, 1);
  ok("… Ja ohne Bedingung: geht nicht weiter", gn.pos === "a_sun_lvl" && gn.err === "g_need_entity", gn.err);
  gn.o.sun_cond_sp_l1_entity = "sensor.temp"; p._gGo(gn, 1);
  ok("… mit einer Bedingung weiter", gn.pos !== "a_sun_lvl");

  /* Bereich: zugeordnete Rolllaeden */
  const gm = p._guideArea(areas[0]);
  ok("Bereich bearbeiten: Liste der Rolllaeden", p._gVisible(gm).some(x => x.id === "a_members"));
  ok("… nicht beim neuen Bereich", !p._gVisible(p._guideArea(null)).some(x => x.id === "a_members"));
  ok("… nicht ohne Rolllaeden", !p._gVisible(p._guideArea(areas[3])).some(x => x.id === "a_members"));
  gm.pos = "a_members"; out = html(gm);
  ok("… mit Namen und Richtung", out.includes("Rollladen A") && out.includes("↑") && out.includes("↓"));
  const gm2 = p._guideArea(areas[0]);
  gm2.o.name = "geaendert";
  globalThis.confirm = () => false;
  const ms = p._gMembers(d, "living");
  const click = g => p._gToMember(g, ms[0].s, ms[0].i);
  ok("… der Knopf ruft genau das", /@click=\$\{\(\)=>this\._gToMember\(g,s,i\)\}/.test(fs.readFileSync(process.env.PANEL || new URL("../../custom_components/shutter_pilot/frontend/shutter-pilot-panel.js", import.meta.url), "utf8")));
  const unchanged = p._guideArea(areas[0]); globalThis.confirm = () => { throw new Error("gefragt"); };
  click(unchanged);
  ok("… ohne Aenderung: ohne Rueckfrage", p._guide?.kind === "shutter");
  globalThis.confirm = () => false;
  p._guide = gm2; click(gm2);
  ok("… ungespeichert + Abbrechen: bleibt im Bereich", p._guide === gm2);
  globalThis.confirm = () => true;
  click(gm2);
  ok("… bestaetigt: Rollladen-Assistent", p._guide?.kind === "shutter" && p._guide.index === ms[0].i);
  delete globalThis.confirm;

  /* Rollladen: Stufen am Rollladen */
  const gr = p._guideShutter(shutters[1], 1);
  const cr = ch(gr, "r_sun_lvl");
  ok("Rollladen: Stufen-Kapitel, weil der Bereich sp_alt hat", p._gVisible(gr).some(x => x.id === "r_sun_lvl") && p._gAns(gr, cr) === false);
  p._gAnswer(gr, cr, true);
  ok("… Ja: zweite Position 30", gr.o.position_sun_protect_alt === 30);
  gr.pos = "r_sun_lvl"; out = html(gr);
  ok("… rendert nur, was der Bereich kennt", out.includes("f_pos_sun_alt") && !out.includes("f_pos_lvl 1") && !/f_pos_lvl\s*1/.test(out));
  p._gAnswer(gr, cr, false);
  ok("… Nein leert Position und Stufen", empty(gr.o.position_sun_protect_alt) && [1, 2, 3].every(n => empty(gr.o[`position_sun_protect_l${n}`])));
  const noCond = { ...d, areas: d.areas.map(a => ({ ...a, sun_cond_sp_alt_entity: "" })) };
  p._data = noCond;
  ok("… unsichtbar ohne Bedingung im Bereich", !p._gVisible(p._guideShutter(shutters[1], 1)).some(x => x.id === "r_sun_lvl"));
  p._data = d;
  gr.pos = "r_sun"; out = html(gr);
  ok("Rollladen: Beschattungshoehe aus Entitaet", out.includes("f_pos_sun_entity") && ch(gr, "r_sun").keys.includes("position_sun_protect_entity"));

  /* Rollladen: zweite Sichtschutz-Entitaet */
  const gp = p._guideShutter(shutters[1], 1);
  const cp = ch(gp, "r_privacy");
  p._gAnswer(gp, cp, "always"); gp.o.privacy_entity = "binary_sensor.fenster"; gp.pos = "r_privacy";
  ok("Sichtschutz: zweite Entitaet angeboten", html(gp).includes("f_privacy2_entity") && !html(gp).includes("f_privacy2_pos"));
  gp.o.privacy2_entity = "light.bad";
  ok("… mit Entitaet: eigene Position", html(gp).includes("f_privacy2_pos"));
  p._gAnswer(gp, cp, "none");
  ok("… Kein Sichtschutz leert beide", empty(gp.o.privacy_entity) && empty(gp.o.privacy2_entity));
  ok("… nur die zweite gesetzt: eigene Einstellung", cp.get({ privacy2_entity: "light.bad" }) === null);
}

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
