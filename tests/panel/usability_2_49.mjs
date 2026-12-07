/* Usability-Paket 2.49.0 (Tristan, Forum #197): Bereich im Entitaetsnamen,
   vergebene Entitaeten ausgeblendet, Name aus der Entitaet, Fernseher als
   Sichtschutz, Null auf dem Offset-Schieber, Bereich kopieren. */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };

const { p, states } = makePanel();

// --- Bereich im Namen (HA 2026.11) -------------------------------------------
states["cover.buero"] = { state: "open", attributes: { current_position: 100, supported_features: 15, friendly_name: "Rollladen" } };
states["cover.kueche"] = { state: "open", attributes: { current_position: 100, supported_features: 15, friendly_name: "Küche Rollladen" } };
states["cover.ohne"] = { state: "open", attributes: { current_position: 100, supported_features: 15, friendly_name: "Rollladen" } };
p.hass.entities = { "cover.buero": { device_id: "dev1" }, "cover.kueche": { area_id: "kueche" }, "cover.ohne": {} };
p.hass.devices = { dev1: { area_id: "buero" } };
p.hass.areas = { buero: { name: "Büro" }, kueche: { name: "Küche" } };
ok("Bereich ueber das Geraet", p._entityLabel("cover.buero") === "Büro · Rollladen (cover.buero)", p._entityLabel("cover.buero"));
ok("Bereich schon im Namen: nicht doppelt", p._entityLabel("cover.kueche") === "Küche Rollladen (cover.kueche)", p._entityLabel("cover.kueche"));
ok("ohne Bereich wie bisher", p._entityLabel("cover.ohne") === "Rollladen (cover.ohne)");
ok("ohne Registry wie bisher", (() => { const h = p.hass.entities; delete p.hass.entities; const r = p._entityLabel("cover.buero"); p.hass.entities = h; return r === "Rollladen (cover.buero)"; })());

// --- Vergebene Rollladen nicht mehr zur Wahl ---------------------------------
const s = { ...p._newShutter(p._data), _isNew: true };
p._editShutter = s;
p._openPicker = "cover_entity_id";
let out = render(p._coverField(p._data, s, "f_cover"));
ok("neue Rollladen zur Wahl", out.includes("cover.buero") && out.includes("cover.ohne"));
ok("eingerichtete Rollladen weg", !out.includes("cover.rollladen_a") && !out.includes("cover.markise_b") && !out.includes("cover.fenster_a"));
const own = { ...p._data.shutters[0] };
out = render(p._coverField(p._data, own, "f_cover"));
ok("beim Bearbeiten bleibt der eigene", out.includes("cover.rollladen_a") && !out.includes("cover.rollladen_b"));
p._openPicker = null;

// --- Name aus der Entitaet ----------------------------------------------------
const n = { name: "" };
p._coverPicked(n, "", "cover.buero");
ok("leerer Name: aus der Entitaet", n.name === "Büro · Rollladen", n.name);
n.cover_entity_id = "cover.buero";
p._coverPicked(n, "cover.buero", "cover.kueche");
ok("Vorschlag folgt der neuen Wahl", n.name === "Küche Rollladen", n.name);
n.name = "Mein Fenster";
p._coverPicked(n, "cover.kueche", "cover.ohne");
ok("eigener Name bleibt", n.name === "Mein Fenster");

// --- Notfall: gewaehlte Ausloeser nicht doppelt -------------------------------
states["binary_sensor.rauch_flur"] = { state: "off", attributes: { device_class: "smoke" } };
states["binary_sensor.rauch_keller"] = { state: "off", attributes: { device_class: "smoke" } };
const set = { emergency_entities: ["binary_sensor.rauch_flur"] };
p._openPicker = "emergency_entity_1";
out = render(p._renderEmergencySettings(set, p._data));
const list = out.slice(out.indexOf("sp_search_emergency_entity_1"));
ok("zweiter Platz: der erste Melder fehlt", !list.includes("binary_sensor.rauch_flur") && list.includes("binary_sensor.rauch_keller"));
p._openPicker = "emergency_entity_0";
out = render(p._renderEmergencySettings(set, p._data));
ok("erster Platz: sein eigener bleibt", out.slice(out.indexOf("sp_search_emergency_entity_0")).includes("binary_sensor.rauch_flur"));
p._openPicker = null;

// --- Sichtschutz: Fernseher, Hoehe ohne Lamellen unveraendert ------------------
states["media_player.tv"] = { state: "playing", attributes: { friendly_name: "Fernseher" } };
const tv = { ...p._data.shutters[1], privacy_entity: "media_player.tv" };
p._data.settings.ui_mode = "expert";
p._editShutter = tv;
p._openPicker = "privacy_entity";
out = render(p._renderShutterForm(p._data));
ok("Fernseher waehlbar", out.includes("media_player.tv"));
ok("Fernseher-Hinweis", out.includes("f_privacy_tv"));
p._openPicker = null;
out = render(p._renderShutterForm(p._data));
ok("ohne Sonne-Haken: kein unveraendert ohne Lamellen", !out.includes("f_privacy_keep_hint"));
tv.privacy_sun = true;
out = render(p._renderShutterForm(p._data));
ok("mit Sonne-Haken: unveraendert angeboten", out.includes("f_privacy_keep_hint"));
tv.keep_position_privacy = true;
out = render(p._renderShutterForm(p._data));
ok("angehakt: statt Schieber der Hinweis", out.includes("f_keep_position_on"));

// --- Null auf dem Offset-Schieber ------------------------------------------------
p._editArea = { ...p._data.areas[1] };
out = render(p._renderAreaForm());
ok("Sonnenoffset: Nullstrich in der Mitte", out.includes('class="zero-rng" style="--z:0.5"'), out.match(/zero-rng[^>]*/)?.[0] || "fehlt");
p._editArea = { ...p._data.areas[3] };
ok("Schieber ohne Null: kein Strich", !render(p._renderAreaForm()).includes("zero-rng"));

// --- Bereich kopieren ------------------------------------------------------------
p._editArea = { ...p._newArea(), name: "Neu", down_light_entity: "light.neu" };
out = render(p._renderAreaForm());
ok("Kopierfeld im Bereichsformular", out.includes("f_copy_pick_area") && out.includes("Wohnbereich"));
p._data.areas[0].down_light_entity = "light.wohnen";
p._copyAreaFrom = "living";
p._applyAreaCopyFrom(p._data.areas);
const a = p._editArea;
ok("Modus und Werte kommen mit", a.mode === "brightness" && a.lux_up === 500 && a.sun_cond_a_on_above === 30000);
ok("Name, ID, Neu bleiben", a.name === "Neu" && a.id === "" && a._isNew === true);
ok("Licht bleibt das eigene", a.down_light_entity === "light.neu");
ok("Auswahl zurueckgesetzt", p._copyAreaFrom === "");
p._editArea = { ...p._data.areas[3] };
out = render(p._renderAreaForm());
const copyBox = out.slice(out.indexOf("f_copy_pick_area"), out.indexOf("f_copy_hint_area"));
ok("eigener Bereich nicht als Vorlage", copyBox.includes("Wohnbereich") && !copyBox.includes("Nach Uhr"), copyBox);

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
