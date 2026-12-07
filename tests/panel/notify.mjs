/* Benachrichtigungen (hamanni, simon42 #285) im Panel. Der Ein/Aus-Haken
   laeuft ueber einen eigenen Befehl, nie ueber save_settings: sonst dreht die
   alte Kopie im Formular den Schalter zurueck (der Fehler aus 2.46.2). */
import { makePanel, render } from "./fixture.mjs";

let fails = 0;
const ok = (n,c,x="") => { console.log((c?"  ok   ":"  FAIL ")+n+(c?"":"  -> "+x)); if(!c) fails++; };

const { p } = makePanel();
const ws = [];
p.hass.callWS = async (m) => { ws.push(m); return m.type === "shutter_pilot/notify_test" ? { sent: 1 } : {}; };
p.hass.services = { notify: { notify:{}, persistent_notification:{}, mobile_app_tablet:{}, mobile_app_handy:{}, telegram:{} } };

ok("Abschnitt eingestuft (Experte)", p.constructor.EXPERT_SECS.includes("sec_notify"));
ok("Dienste: Companion zuerst, Sammeldienste weg",
  JSON.stringify(p._notifyServices()) === '["mobile_app_handy","mobile_app_tablet","telegram"]', JSON.stringify(p._notifyServices()));

const s = { notify_targets: ["notify.mobile_app_handy", "mobile_app_alt"] };
let out = render(p._renderNotifySettings(s, p._data));
ok("Haken, Empfaenger, Anlaesse, Ruhezeit, Test", ["f_notify_enabled","notify.mobile_app_handy","f_notify_add","f_notify_failed","f_notify_sensor","f_notify_quiet_from","btn_notify_test"].every(k => out.includes(k)));
/* Auswahlliste statt Haken je Dienst (Tristan, 2.49.0): zugeklappt nur die
   gewaehlten, aufgeklappt nur die uebrigen. */
ok("zugeklappt: nicht gewaehlte Dienste nicht gelistet", !out.includes("notify.mobile_app_tablet") && !out.includes("notify.telegram"));
p._openPicker = "notify_targets";
const opened = render(p._renderNotifySettings(s, p._data));
ok("aufgeklappt: die uebrigen zur Wahl", opened.includes("notify.mobile_app_tablet") && opened.includes("notify.telegram"));
ok("aufgeklappt: gewaehlter Dienst nur einmal", opened.split("notify.mobile_app_handy").length === 2);
p._flt_notify_targets = "tele";
const filtered = render(p._renderNotifySettings(s, p._data));
ok("Filter greift", filtered.includes("notify.telegram") && !filtered.includes("notify.mobile_app_tablet"));
p._openPicker = null; p._flt_notify_targets = "";
const all = { notify_targets: ["mobile_app_handy", "mobile_app_tablet", "telegram"] };
ok("alle gewaehlt: kein Hinzufuegen mehr", !render(p._renderNotifySettings(all, p._data)).includes("f_notify_add"));
ok("alter, nicht mehr vorhandener Empfaenger bleibt abwaehlbar", out.includes("notify.mobile_app_alt"));

p.hass.services = { notify: {} };
out = render(p._renderNotifySettings({}, p._data));
ok("ohne Dienst: Hinweis auf die Companion App", out.includes("f_notify_none"));

p._data = { ...p._data, settings: { ...(p._data.settings||{}), notify_enabled: false } };
await p._setNotifyEnabled(true);
ok("Haken: eigener Befehl", JSON.stringify(ws.at(-1)) === '{"type":"shutter_pilot/set_notify_enabled","enabled":true}', JSON.stringify(ws.at(-1)));
ok("Haken: Anzeige sofort an", p._data.settings.notify_enabled === true);

p._settings = { notify_enabled: false, notify_targets: ["mobile_app_handy"], ui_mode: "simple" };
p._load = async () => {};
await p._saveSettings();
const saved = ws.at(-1);
ok("Speichern schickt den Haken nicht mit", saved.type === "shutter_pilot/save_settings" && !("notify_enabled" in saved.settings) && saved.settings.notify_targets[0] === "mobile_app_handy", JSON.stringify(saved));

await p._notifyTest(["mobile_app_handy"]);
ok("Testknopf: Empfaenger aus dem Formular", JSON.stringify(ws.at(-1)) === '{"type":"shutter_pilot/notify_test","targets":["mobile_app_handy"]}');
ok("Testknopf: Ergebnis sichtbar", p._notifyTestResult === "notify_test_sent");

if (fails) { console.log(fails + " FAIL"); process.exit(1); }
console.log("alle ok");
