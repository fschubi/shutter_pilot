// Beim Bearbeiten zeigt das Haekchen "Automatik aktiv" den Schalter, nicht den
// gespeicherten Wert (eurofinder, simon42 #286): sonst schaltet Speichern aus.
import { Panel } from "./harness.mjs";

const p = Object.create(Panel.prototype);
p.hass = { states: { "switch.an": { state: "on" }, "switch.aus": { state: "off" } } };

let fails = 0;
const ok = (n, c, x = "") => { console.log((c ? "  ok   " : "  FAIL ") + n + (c ? "" : "  -> " + x)); if (!c) fails++; };

ok("Schalter an, gespeichert aus -> Formular an",
  p._shutterForEdit({ shutter_auto_entity_id: "switch.an", automation_enabled: false }, 3).automation_enabled === true);
ok("Schalter aus, gespeichert an -> Formular aus",
  p._shutterForEdit({ shutter_auto_entity_id: "switch.aus", automation_enabled: true }, 3).automation_enabled === false);
ok("Schalter unbekannt -> gespeicherter Wert",
  p._shutterForEdit({ shutter_auto_entity_id: "switch.fehlt", automation_enabled: false }, 3).automation_enabled === false);
ok("ohne Schalter-Entitaet -> unveraendert, Standard an",
  p._shutterForEdit({}, 3).automation_enabled === true);
const e = p._shutterForEdit({ name: "x", shutter_auto_entity_id: "switch.an" }, 7);
ok("Rest bleibt, Marker gesetzt", e.name === "x" && e._isNew === false && e._index === 7);

process.exit(fails ? 1 : 0);
