# Shutter Pilot

> **Automatische Rollladen-/Jalousiensteuerung für Home Assistant**

[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/fschubi/shutter_pilot)](https://github.com/fschubi/shutter_pilot/releases)
[![Lizenz](https://img.shields.io/github/license/fschubi/shutter_pilot)](LICENSE)
[![PayPal](https://img.shields.io/badge/Spenden-PayPal-00457C?logo=paypal&logoColor=white)](https://paypal.me/fschubi)

[English version](README.md)

---

Shutter Pilot ist eine Home Assistant Custom Integration, die Rollläden, Jalousien und Markisen automatisch steuert – basierend auf **Zeitplänen**, **Helligkeitssensoren** oder **Sonnenstand**. Die Integration bietet ein eigenes **Sidebar-Panel** für die komfortable Verwaltung direkt in Home Assistant.

## Funktionen

- **Vier Steuerungsmodi** pro Bereich: zeitbasiert, helligkeitsbasiert (Lux-Sensor), Sonnenstand (Sonnenauf-/-untergang) – oder ganz ohne Zeitplan, nur zum Beschatten
- **Sidebar-Panel** mit Dashboard, Bereiche, Rollläden, Markisen und Dachfenster-Tabs zur vollständigen Verwaltung
- **Fenster-/Türsensoren** – öffnet Rollläden automatisch bei geöffnetem Fenster
- **Aussperrschutz** – verhindert vollständiges Schließen bei offener Tür
- **Sonnenschutz mit Himmelsrichtung** – beschattet nur, wenn die Sonne im eingestellten Höhenwinkel **und** vor den Fenstern steht
- **Nachholfunktion** – holt geplante Fahrten nach, wenn das Fenster bei der Schließzeit noch offen war
- **Pro-Rollladen-Positionen** – konfigurierbare Offen-, Geschlossen- und Sonnenschutz-Positionen
- **Lamellen-Steuerung** – optionaler Lamellenwinkel für Jalousien und Raffstores
- **Workday-Sensor** – Feiertage, Urlaub und Schichtarbeit statt starrer Samstag/Sonntag-Logik
- **Anwesenheitssimulation** – zufälliger Zeit-Offset von ±X Minuten
- **Licht-Aktionen** – schaltet ein Licht/Schalter ein wenn Rollläden schließen
- **Auto-Modus-Schalter** – Automatik pro Bereich ein-/ausschalten über HA-Switches
- **Eigene Entitäten** – nächste Fahrt und Sonnenschutz-Status als Sensoren für Dashboard und Automationen
- **Mehrsprachiges Panel** – passt sich automatisch an die HA-Sprache an (11 Sprachen)
- **Wochentag-/Wochenend-Zeitpläne** – separate Zeitfenster für Wochentage und Wochenenden (Zeitmodus und Helligkeitsmodus)
- **Sonnenstand-Info im Dashboard** – zeigt nächsten Sonnenaufgang/-untergang, Offset und berechnete Trigger-Zeit für Sonnenstand-Bereiche
- **Markisen** – eigener Tab, Beschattung ohne Zeitplan, mit **Wind-, Regen- und Frostschutz** (gilt auch bei ausgeschalteter Automatik) und optionaler Ausfahrlänge nach Sonnenhöhe
- **Dachfenster** – eigener Tab, Öffnen nach Bedingungen (z. B. Innentemperatur), **Regen-, Wind- und Frostschutz** schließt sie wieder
- **Bis zu vier Beschattungsbedingungen** – Binärsensor, Zahlenwert mit Hysterese oder Textzustand (Wetterlage), je Bereich und je Rollladen überschreibbar
- **Wettervorhersage** – eigene Sensoren für Tageshöchst-, Tiefsttemperatur und Wetterlage aus deiner `weather.*`-Entität, direkt als Bedingung nutzbar
- **Teilweise schließen, Frostschutz und automatisches Lüften** – jeweils mit eigener Bedingung je Bereich
- **Adventszeit** – abends nur auf eine Adventsstellung (oder gar nicht), ganz zu erst später, damit die Fensterdeko zu sehen ist
- **Frostsperre** – bei Frost keine automatische Fahrt, optional Frostposition und Nachholen danach, mit einem zentralen Temperatursensor
- **Notfallöffnung** – ein Rauchmelder (oder ein anderer Auslöser) öffnet alle Rollläden und hält die Automatik an, bis von Hand oder automatisch quittiert wird
- **Handfahrten werden respektiert** – drei Modi, wie lange eine von Hand gesetzte Position die Automatik fernhält
- **Fahrtkontrolle** – prüft nach jeder automatischen Fahrt, ob die Position erreicht wurde, und wiederholt sonst den Befehl
- **Positionen überstehen den Neustart** – beim Start korrigiert, wenn die Cover-Integration falsch wiederhergestellt hat
- **Export der Einstellungen** – ein Bericht mit allen Einstellungen und der aktuellen Entscheidung je Rollladen, für Fehlerberichte

## Screenshots

Klicke auf ein Bild, um es auf GitHub in **voller Auflösung** zu öffnen (hier werden nur verkleinerte Vorschaubilder angezeigt).

<p align="center">
  <a href="docs/screenshots/dashboard.png" title="Dashboard – Vollbild">
    <img src="docs/screenshots/dashboard.png" alt="Shutter Pilot – Dashboard" width="280" />
  </a>
  &nbsp;&nbsp;
  <a href="docs/screenshots/areas.png" title="Bereiche – Vollbild">
    <img src="docs/screenshots/areas.png" alt="Shutter Pilot – Bereiche" width="280" />
  </a>
  &nbsp;&nbsp;
  <a href="docs/screenshots/shutters.png" title="Rollläden – Vollbild">
    <img src="docs/screenshots/shutters.png" alt="Shutter Pilot – Rollläden" width="280" />
  </a>
</p>

<p align="center">
  <b>Dashboard</b> · <b>Bereiche</b> · <b>Rollläden</b>
</p>

## Installation

### HACS (Empfohlen)

Seit dem 18. Oktober 2026 ist Shutter Pilot im **offiziellen HACS-Store**
aufgenommen – ein benutzerdefiniertes Repository muss nicht mehr eingetragen
werden.

1. Öffne HACS in Home Assistant
2. Suche nach **Shutter Pilot**
3. Öffnen und auf **Herunterladen** klicken
4. Starte Home Assistant neu

[![In HACS öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=fschubi&repository=shutter_pilot&category=integration)

> **Schon über ein benutzerdefiniertes Repository installiert?** Dann ist
> nichts zu tun – Updates kommen wie bisher.

### Manuell

1. Lade das neueste Release von [GitHub Releases](https://github.com/fschubi/shutter_pilot/releases) herunter
2. Kopiere den Ordner `custom_components/shutter_pilot` in dein HA `config/custom_components/` Verzeichnis
3. Starte Home Assistant neu

## Einrichtung

1. Gehe zu **Einstellungen → Geräte & Dienste → Integration hinzufügen**
2. Suche nach **Shutter Pilot** und klicke zum Hinzufügen
3. Nach der Einrichtung erscheint "Shutter Pilot" in der Seitenleiste

> **Hinweis:** Das Panel steht allen Benutzern in der Seitenleiste zur Verfügung, **konfigurieren kann es aber nur ein Administrator**. Ohne Administratorrechte zeigt das Panel das Dashboard mit den Bedienknöpfen (hoch, runter, stopp, Sonnenschutz, lüften); die Tabs für Bereiche, Rollläden und Einstellungen sowie der Hauptschalter und die Automatik-Schalter sind ausgeblendet. Alle ändernden Befehle werden zusätzlich serverseitig geprüft.

### Assistenten

Drei Assistenten führen Frage für Frage durch die Einrichtung – für einen **Bereich**, für einen **Rollladen, eine Markise oder ein Dachfenster** und für die **Einstellungen**. Jede Frage hat eine kurze Erklärung, was sie bewirkt, und wo nötig, *was du dafür brauchst* (einen Sensor, einen Helfer). Entitäten zeigen, was sie gerade melden, Positionen haben einen Knopf **Probefahrt**, und beim Sonnenschutz steht, wo die Sonne gerade steht.

- **Erster Start:** Solange kein Rollladen angelegt ist, öffnet das Dashboard den Bereich-Assistenten. Am Ende hakst du die Rollläden aus Home Assistant an und wählst je eine Art (Fenster, Terrassentür, Raffstore, Rollladen am Dachfenster, Markise, Dachfenster mit Motor) – die Art setzt passende Startwerte, eine Terrassentür etwa bleibt ganz offen, solange sie offen ist. Gespeichert wird alles in einem Zug. „Überspringen" führt zum normalen Dashboard; dort steht dann der Knopf **Geführte Einrichtung**.
- **Weitere Räume:** der Knopf **Bereich mit Assistent anlegen** im Reiter *Bereiche*, **Mit Assistent anlegen** in den Reitern *Rollläden*, *Markisen* und *Dachfenster*.
- **Später ändern:** Der ✨-Knopf in jeder Listenzeile öffnet den Assistenten für diesen Eintrag, mit einer Übersicht aller Fragen und ihrer aktuellen Antwort. Geändert wird nur, was du änderst; eine Einstellung, die keine Antwort genau beschreibt, bleibt als „Eigene Einstellung" stehen, bis du etwas anderes wählst. Vor dem Speichern siehst du, was sich ändert, alt und neu, dazu Hinweise, was Vorrang hat (etwa Aussperrschutz vor der Abendfahrt), und Lücken (etwa eine Frostsperre ohne Sensor).
- **In den Formularen:** Der ✨-Knopf im Kopf eines Abschnitts geht genau diesen Abschnitt mit dem Assistenten durch. Die Formulare bleiben, wie sie sind.
- **Bereich bearbeiten:** Die Rollläden des Bereichs stehen in einer eigenen Liste (↑ fährt mit ihm hoch, ↓ runter); ein Klick öffnet den Assistenten des Rollladens. Ungespeicherte Änderungen am Bereich gehen dabei verloren, deshalb fragt der Assistent vorher.

### Einfache Ansicht und Experten-Ansicht### Einfache Ansicht und Experten-Ansicht

Im Dashboard (Block „Ganzes Haus") und oben in den Einstellungen steht der Schalter **Ansicht: Einfach / Experte**.

| | Einfach | Experte |
| --- | --- | --- |
| Bereich | Name, Modus, Zeitplan (Zeit / Helligkeit / Sonnenstand, Woche und Wochenende) | alles |
| Rollladen | Entität, Bereiche, Positionen offen / zu / Sonnenschutz, Fensterkontakt mit Aussperrschutz und Nachholen | alles |
| Einstellungen | Export | alles |
| Reiter Markisen, Dachfenster | nur, wenn dort schon etwas angelegt ist | immer |

- Der Schalter ändert **nur die Anzeige**. Kein Wert wird gelöscht, keine Automatik verhält sich anders, und die Integration lädt beim Umschalten nicht neu.
- **Was du schon benutzt, bleibt sichtbar** – ein Abschnitt oder Feld, das vom Standard abweicht, steht auch in der einfachen Ansicht (Abschnitte mit der Markierung „Experte"). Lamellen erscheinen automatisch, wenn der Antrieb sie meldet.
- Am Ende jedes Formulars steht, wie viele Einstellungen ausgeblendet sind, mit einem Knopf „Alle anzeigen".
- Neue Installationen starten in der einfachen Ansicht. Wer beim Update schon Rollläden eingerichtet hat, bleibt in der Experten-Ansicht.
- Die Ansicht gilt für die ganze Installation (Handy und PC zeigen dasselbe) und steht im Export.

Die übrigen Kapitel dieser Anleitung beschreiben die Experten-Ansicht.

**Hilfe zu einer Einstellung:** Das Fragezeichen neben der Beschriftung klappt die Erklärung direkt darunter auf, ein zweiter Klick schließt sie. Warnungen stehen immer offen da.

## Konfiguration

Die gesamte Konfiguration erfolgt über das **Shutter Pilot Sidebar-Panel**:

### Bereiche (Tab "Bereiche")

Klicke auf **"Bereich hinzufügen"** um einen neuen Bereich zu erstellen. Wähle einen Steuerungsmodus:

| Modus | Beschreibung |
|-------|-------------|
| **Zeit** | Rollläden fahren zu festen Zeiten hoch/runter mit separaten Wochentag-/Wochenend-Zeiten |
| **Helligkeit** | Gesteuert durch einen Lux-Sensor mit **getrennten Schwellen für Hoch und Runter** und erlaubten Zeitfenstern. Die Hoch-Schwelle darf unter der Runter-Schwelle liegen (morgens hoch ab 50 lx, abends runter schon bei 100 lx), solange sich die Zeitfenster nicht überschneiden |
| **Sonnenstand** | Nutzt Home Assistants Sonnenauf-/untergang-Tracking mit konfigurierbarem Offset |
| **Kein Zeitplan** | Der Bereich fährt weder nach Uhr noch nach Lux oder Sonnenstand – es gelten nur Sonnenschutz und Lüften. Für alle, die Shutter Pilot ausschließlich zum Beschatten einsetzen, und für Markisen-Bereiche |

Jeder Bereich kann zusätzlich haben:
- **Sonnenschutz** – fährt Rollläden auf eine Mittelposition, wenn die Sonne im eingestellten Höhenwinkel-Bereich **und** vor den Fenstern steht
- **Zusatzbedingungen für den Sonnenschutz** – bis zu vier Sensoren, die zusätzlich erfüllt sein müssen (siehe unten)
- **Manuelle Position** – wie lange eine von Hand gesetzte Position das automatische Hochfahren verhindert (siehe unten)
- **Licht-Aktion** – schaltet ein Licht/Schalter ein wenn Rollläden schließen
- **Fahrverzögerung** – Sekunden zwischen einzelnen Rollläden (verhindert Sicherungsüberlastung)

### Rollläden (Tab "Rollläden")

Klicke auf **"Rollladen hinzufügen"** um eine Cover-Entity einem Bereich zuzuweisen:

- **Cover-Entity** – deine `cover.*` Entity
- **Fenstersensor** – optionaler `binary_sensor.*` für Fenster-Offen/Kipp-Erkennung
- **Zweiter Fensterkontakt** – für Doppelflügelfenster mit einem Kontakt pro Flügel. Beide werden zusammen gelesen: das Fenster gilt als offen, sobald einer der beiden es meldet. Damit greifen Aussperrschutz, Lüftungsposition und die Nachholfunktion auch dann, wenn nur der zweite Flügel offen steht. Es gelten dieselben Zustände wie beim ersten Kontakt – zwei Flügel eines Fensters sind dieselbe Hardware zweimal
- **Zusätzlicher Sensor für „gekippt"** – nur nötig, wenn dein Fenster zwei getrennte Entitäten meldet, eine für offen und eine für gekippt. Bei einem Kontakt mit drei Zuständen bleibt das Feld leer
- **Fenster-Status „offen"** – welcher Zustand der Entität „Fenster ist offen" bedeutet. Ein `binary_sensor` kennt nur `on` und `off`; welcher davon offen heißt, hängt vom Kontakt ab, deshalb steht der gerade gemeldete Zustand unter dem Feld. Die gängigen Schreibweisen (`on`/`open`/`offen`/`true`) gelten als gleichbedeutend, ebenso `off`/`closed`/`geschlossen`. Ein `sensor` mit drei Zuständen wird direkt gelesen; als gekippt zählen `tilted`, `tilt` (EnOcean-Fenstergriff), `gekippt` und `kipp`
- **Bereich Hoch / Bereich Runter** – welcher Bereich diesen Rollladen für Hoch-/Runter-Fahrten steuert
- **Positions-Slider** – Offen-, Geschlossen- und Sonnenschutz-Positionen (0-100%)
- **Aussperrschutz** – Mindest-Position bei offener Tür (verhindert Aussperren)
- **Nachholfunktion** – holt einen verpassten Schließbefehl nach, wenn das Fenster noch offen **oder gekippt** war. Bis dahin fährt der Rollladen ohne den Haken darunter **gar nicht** – auch nicht auf die Kipp-Position. Der Merker übersteht seit 2.7.0 auch einen Neustart von Home Assistant; nach 24 Stunden wird er verworfen, weil eine Fahrt von vorgestern nichts mehr darüber sagt, was jetzt gelten soll
- **Bei offenem oder gekipptem Fenster schon auf die Lüftungsposition fahren** – erscheint nur zusammen mit der Nachholfunktion. Ohne den Haken bleibt der Rollladen stehen, wo er steht, bis das Fenster zugeht; mit ihm fährt er auf die Position für „offen" bzw. „gekippt", so weit es der Aussperrschutz zulässt, und die volle Fahrt bleibt vorgemerkt. Vorgabe aus: er bewegt sonst in jeder zufriedenen Anlage abends Rollläden
- **Fensterkontakt fährt den Rollladen** – Vorgabe an. Aus macht den Kontakt zum reinen Riegel: er bewegt selbst nichts (keine Lüftungs- oder Kippposition), automatische Fahrten warten aber auf ihn und laufen nach dem Schließen. Gedacht für Terrassentüren und Raffstores, die nicht reagieren sollen, wenn jemand durchgeht
- **Auch das Hochfahren nachholen** – bei offenem oder gekipptem Fenster wird eine fällige Hochfahrt (Zeit oder Helligkeit) zurückgehalten und nach dem Schließen ausgeführt, samt Lamellenwinkel. Vorgabe aus und unabhängig von der Nachholfunktion: wer die gesetzt hat, fährt morgens weiter hoch wie bisher. Gedacht für Raffstores, bei denen „auf" und „zu" dieselbe Position haben und die Hochfahrt den Behang vor eine offene Tür fahren würde
- **Antrieb meldet keine Position (blind fahren)** – für einseitigen Funk wie Somfy RTS. Solche Antriebe antworten nicht, und jede Prüfung, die eine Position braucht, gab bisher auf – damit waren Fenstertrigger und automatisches Lüften für sie stillschweigend abgeschaltet. Mit dem Haken rechnet Shutter Pilot stattdessen mit der Position, die es zuletzt gesendet hat. Die Fahrtkontrolle überspringt solche Rollläden ohnehin, weil es nichts zu prüfen gibt
- **„My"-Position** – erscheint nur zusammen mit dem Haken darüber. Somfy RTS und Verwandte kennen eine dritte, einmal am Motor angelernte Stellung; Home Assistant bietet sie als Knopf an (Overkiz) oder man packt sie in ein Skript. Entität eintragen und angeben, welchem Prozentwert sie entspricht – jede Fahrt, die höchstens 15 % daneben liegt, drückt dann diesen Knopf, statt auf einen Endanschlag auszuweichen. Ohne sie wird an so einem Antrieb aus jeder Zwischenposition ein Endanschlag **Auch für Antriebe, die Positionen können, aber nichts zurückmelden** (Jarolift-Controller bieten beides): Mit dem Haken darüber gewinnt der Knopf gegen den Positionsbefehl für ein Ziel nahe am angelernten Wert, denn die Position eines solchen Antriebs ist nur die zeitbasierte Schätzung des Controllers. Ohne den Haken bleibt die Zahl die genauere Anweisung.
- **Verzögerung beim Schließen** – wie lange „geschlossen" anhalten muss, bevor der Rollladen zurückfährt (0–30 s, Standard 5 s). Beim Drehen des Griffs von „gekippt" auf „offen" läuft der Kontakt kurz durch „geschlossen"; ohne Wartezeit fährt der Rollladen sofort zurück und die Offen-Position wird nie erreicht. `0` schaltet die Wartezeit ab
- **Rückfahrt nach dem Schließen verzögern** – so viele Minuten (0–120, Standard 0 = aus) wartet der Rollladen nach dem Schließen von Fenster oder Tür zusätzlich zur Verzögerung oben, bevor er zurückfährt. Gedacht für die Terrassentür im Winter: kurz raus, die Tür gegen die Kälte hinter sich zuziehen, ohne ausgesperrt zu werden. Öffnest du die Tür wieder, beginnt die Zeit von vorn. Ein Neustart oder das Speichern einer Einstellung bricht die Wartezeit ab
- **Offen lassen vor der Hochfahrt** – steht die planmäßige Hochfahrt innerhalb dieser Minuten an (0–240, Standard 0 = aus), fährt der Rollladen beim Schließen des Fensters nicht zurück, sondern bleibt oben. Gedacht fürs Lüften kurz vor Sonnenaufgang. Maßgeblich ist der Bereich fürs Hochfahren im Zeit- oder Sonnenmodus; im Helligkeitsmodus und bei gesperrter Hochfahrt (Wochenendhaken, „nicht hochfahren“-Bedingung) gilt die Option nicht, dann fährt er wie bisher zurück

### Dashboard

Das Dashboard zeigt alle Bereiche als Karten mit:
- Aktuelle Rollladen-Positionen (live)
- Raumtemperatur, wenn im Bereich ein Sensor dafür hinterlegt ist (reine Anzeige)
- Auto-Modus-Schalter pro Bereich
- **Sonnenstand-Info** für Sonnenstand-Bereiche: nächster Sonnenaufgang/-untergang, Offset, berechnete Trigger-Zeit, aktuelle Elevation
- Schnellaktions-Buttons: **Hoch**, **Stop**, **Runter**, **Sonnenschutz**, **Lüften**

Über den Karten steht ein Block für alles, was für das ganze Haus gilt: dieselben
fünf Knöpfe für alle Rollläden zugleich, Automatik und Beschattung für alle
Bereiche an oder aus, und die Werte, die man sonst je Bereich nachsehen müsste –
Sonnenauf- und -untergang, aktuelle Elevation und Azimut, Höchsttemperatur und
Wetterlage von heute.

## Services

| Service | Beschreibung |
|---------|-------------|
| `shutter_pilot.open_group` | Alle Rollläden eines Bereichs öffnen |
| `shutter_pilot.close_group` | Alle Rollläden eines Bereichs schließen |
| `shutter_pilot.stop_group` | Alle fahrenden Rollläden, Markisen und Dachfenster eines Bereichs anhalten |
| `shutter_pilot.sun_protect_group` | Alle Rollläden eines Bereichs in Sonnenschutz-Position fahren |
| `shutter_pilot.ventilate_group` | Alle Rollläden eines Bereichs in die Lüftungsposition fahren |
| `shutter_pilot.retract_awnings` | Alle Markisen sofort einfahren – ohne Staffelung, für eine angekündigte Sturmwarnung |
| `shutter_pilot.emergency_open` | Die [Notfallöffnung](#notfallöffnung) von Hand auslösen |
| `shutter_pilot.emergency_reset` | Die Notfallöffnung quittieren. Wird abgelehnt, solange ein Auslöser noch meldet, außer mit `force: true` |
| `shutter_pilot.resume_automation` | Rollläden an die Automatik zurückgeben, nachdem sie von aussen gefahren wurden. Löscht die manuelle Übersteuerung und fährt sofort auf die Position, die gerade gilt. Mit `area_id` sind alle Rollläden gemeint, die der Bereich in *irgendeiner* Richtung fährt |

`area_id` (z. B. `living`, `schlafzimmer`) ist bei **allen** Diensten **optional**:
ohne Bereich gilt der Dienst für alle Bereiche – „alle Rollläden hoch" ist damit
ein Aufruf und nicht einer je Bereich. Jeder Rollladen fährt dabei auf seine
eigene konfigurierte Position, und keiner fährt doppelt: der Hoch-Dienst filtert
über den Hoch-Bereich, die Runter-Dienste über den Runter-Bereich.

## Entitäten

Zusätzlich zum Panel legt Shutter Pilot Entitäten an, die du auf normalen Dashboards und in eigenen Automationen verwenden kannst:

| Entität | Beschreibung |
|---------|-------------|
| `switch.shutter_pilot_system` | Master-Schalter für die gesamte Automatik |
| `switch.shutter_pilot_auto_<bereich>` | Automatik pro Bereich |
| `switch.shutter_pilot_sonnenschutz_<bereich>` | Beschattung pro Bereich – nur sie, die übrige Automatik läuft weiter |
| `switch.shutter_pilot_rollladen_<name>` | Automatik pro Rollladen (Name aus dem Feld **Name**) |
| `sensor.shutter_pilot_<bereich>_nächste_fahrt` | Zeitstempel der nächsten geplanten Fahrt, Attribut `direction` = `up`/`down` |
| `binary_sensor.shutter_pilot_<bereich>_sonnenschutz` | `on`, solange die Beschattung aktiv ist |
| `sensor.shutter_pilot_status` | Das Haus auf einen Blick: Zustand `open` / `closed` / `partial`, Attribute `open`, `closed`, `partial`, `mostly`, `display`, `awnings_extended`, `awnings_retracted`, `windows_open`, `windows_closed`, `shading_active`, `shading_areas`, `shading_covers`. Markisen und Dachfenster zählen getrennt – eine eingefahrene Markise ist in Ruhe, nicht „das Haus ist zu", und ein gekipptes Dachfenster macht das Haus nicht offen |
| `sensor.shutter_pilot_hinweis` | Der wichtigste Hinweis: Notfallöffnung, Störung, Fahrt, Einbruchschutz, Beschattung oder Teilöffnung, siehe [Status und Hinweis](#status-und-hinweis-auf-dem-dashboard) |
| `switch.shutter_pilot_notfalloffnung_ausgelost` | **Notfallöffnung ausgelöst** – `on`, solange sie steht. Ausschalten quittiert, Einschalten löst aus. Attribute: `since`, `triggered_by`, `triggers`, `triggers_active` |
| `switch.shutter_pilot_benachrichtigungen` | Benachrichtigungen an/aus – derselbe Wert wie der Haken unter Einstellungen |
| `button.shutter_pilot_notfalloffnung_quittieren` | Quittiert die Notfallöffnung – für ein Dashboard, auf dem ein Schalter einen Tipp zu nah am Auslösen ist |
| `switch.shutter_pilot_markise_<name>` | Automatik pro Markise (der Wind- und Regenschutz gilt trotzdem) |
| `switch.shutter_pilot_dachfenster_<name>` | Automatik pro Dachfenster (der Regen-, Wind- und Frostschutz gilt trotzdem) |
| `binary_sensor.shutter_pilot_<name>_sperre` | `on`, solange die Markise nicht ausfahren bzw. das Dachfenster nicht öffnen darf. Attribute: `reasons`, `release_in_seconds` |

### Status und Hinweis auf dem Dashboard

Zwei Entitäten beantworten zwei Fragen: **Wie steht das Haus?** und **Gibt es etwas zu wissen?** Home Assistant zeigt beide auf Deutsch an; in Automationen bleiben die englischen Werte aus der Tabelle.

`sensor.shutter_pilot_status` meldet `partial`, sobald ein einziger Rollladen anders steht. Das Attribut `mostly` nennt, wie die Mehrheit steht (`open` / `closed`, bei Gleichstand `partial`). So lässt sich „Geschlossen + Teilöffnung" anzeigen.

`sensor.shutter_pilot_hinweis` zeigt immer den wichtigsten Hinweis, in dieser Reihenfolge:

| Zustand | Anzeige | `detail` nennt |
| --- | --- | --- |
| `emergency` | Notfallöffnung | – |
| `fault` | Störung: Ein Rollladen hat sein Ziel nicht erreicht. Braucht **Fahrten überprüfen** in den Einstellungen. Verschwindet, sobald er sich wieder bewegt, und bei einem Neustart | die Rollläden |
| `moving` | Fährt. Nur bei Antrieben, die ihre Bewegung melden | die Rollläden |
| `burglar` | Einbruchschutz | die geschützten Rollläden |
| `shading` | Beschattung | die Bereiche |
| `partial` | Teilöffnung, ohne die gerade beschatteten Rollläden | die Rollläden |
| `normal` | Nichts zu melden | – |

Gilt mehreres zugleich, stehen alle Hinweise im Attribut `active` und die Namen je Hinweis in gleichnamigen Attributen. Für eine Karte ohne Template:

```yaml
type: tile
entity: sensor.shutter_pilot_hinweis
state_content:
  - state
  - detail
```

**Fahrt als erstes Wort:** Für „Fährt, Beschattung" statt „Geöffnet, Fährt" gibt es zwei weitere Attribute:

| Attribut | Inhalt |
| --- | --- |
| `display` am Status | `moving`, solange etwas fährt (auch Markise oder Dachfenster), sonst derselbe Wert wie `mostly` |
| `context` am Hinweis | der wichtigste Hinweis ohne die Fahrt selbst, sonst `normal`. Ein fahrender Rollladen zählt hier nicht als Teilöffnung |

`context` nennt, was im Haus gerade gilt, nicht unbedingt den Grund der Fahrt.

Der Name der Entität richtet sich nach der Sprache von Home Assistant, auf Englisch heißt sie `sensor.shutter_pilot_notice`.

## Automatik abschalten

Die Automatik lässt sich auf drei Ebenen anhalten, jede für sich:

| Ebene | Wirkung |
|-------|---------|
| **Hauptschalter** | die gesamte Integration fährt nichts mehr |
| **Bereich** | nur dieser Bereich pausiert |
| **Rollladen** | genau dieser Rollladen bleibt stehen, der Rest des Bereichs fährt weiter |

Die Rollladen-Ebene ist für den Fall gedacht, dass ein Rollladen vorübergehend nicht fahren darf – ein defekter Antrieb, der auf ein Ersatzteil wartet.

Umschalten geht an drei Stellen, alle gleichwertig:

- im **Dashboard** direkt in der Rollladenzeile des Bereichs
- im Tab **Rollläden** in der Liste
- über die Entität `switch.shutter_pilot_rollladen_<name>`, auch aus eigenen Automationen

Der Haken **Automatik aktiv** im Rollladenformular legt den Startwert fest. Ein abgeschalteter Rollladen bekommt im Dashboard zusätzlich ein Symbol, damit man nicht rätselt, warum er stehen bleibt.

Wichtig: Abgeschaltet ist nur die **Automatik**. Von Hand fährt der Rollladen weiter – über die Knöpfe im Dashboard, die Dienste `open_group`/`close_group` und ganz normal über die Cover-Entität. Sonst könnte man ihn nach der Reparatur nicht einmal prüfen.

## Von Hand gefahrene Positionen

Shutter Pilot unterscheidet die eigenen Fahrten von allen anderen – Wandschalter,
Fernbedienung, die Cover-Entität auf einem Dashboard. Ein Rollladen, den jemand
von Hand auf halbe Höhe gestellt hat, wird von der nächsten automatischen
Hochfahrt nicht geöffnet. Wie lange das gilt, steht je Bereich unter
**Manuelle Position**:

| Einstellung | Wirkung |
|-------------|---------|
| **Bis zur nächsten Schließfahrt** (Vorgabe) | die Handposition gilt, bis der Bereich abends wieder schließt |
| **Nur am selben Tag** | am nächsten Morgen übernimmt die Automatik wieder |
| **Automatik hat Vorrang** | die nächste geplante Fahrt bewegt den Rollladen wie gewohnt |
| **Pause, danach nachholen** | die Automatik lässt den Rollladen eine feste Zeit in Ruhe (5–720 Minuten, Vorgabe 120) und übernimmt dann wieder |

**Pause, danach nachholen** hält anders als die ersten beiden nicht nur das
Hochfahren zurück, sondern auch die Abendfahrt, die Beschattung und das Lüften –
nur für den Rollladen, der von Hand gefahren wurde. Fiel in der Pause eine
geplante Fahrt aus, wird sie danach nachgeholt, sofern sie dann noch passt: eine
verpasste Abendfahrt nicht mehr am nächsten Morgen. Wer nach der Abendfahrt noch
einmal öffnet, hat nichts verpasst, der Rollladen bleibt offen. Jede weitere
Handfahrt startet die Pause neu, einen Neustart übersteht sie. Wind-, Regen- und
Frostschutz, Notfallöffnung, Sichtschutz und Fensterkontakt laufen weiter. Auf
dem Dashboard zeigt ein Hand-Symbol in der Zeile, bis wann die Pause gilt. Hier
zählt auch ein ganz zugefahrener Rollladen als Handfahrt.

Bei den übrigen Einstellungen zählen nur **Zwischenpositionen**. Ein von Hand geschlossener Rollladen ist
einfach zu – genau das, was die Automatik auch getan hätte – und öffnet morgens
wie gewohnt. Wer Rollläden sofort zurückgeben will, ruft
`shutter_pilot.resume_automation` auf.

## Nach einem Neustart

Jede Position wird gespeichert, zusammen damit, ob die Automatik oder jemand
anderes sie angefahren hat. Manche Cover-Integrationen stellen nach einem
Neustart von Home Assistant den falschen Zustand wieder her; weicht die
gemeldete Position um mehr als 8 % von der gespeicherten ab, fährt Shutter Pilot
auf die gespeicherte zurück. Eine vorgemerkte Nachholfahrt übersteht den
Neustart ebenfalls (siehe Rollladen-Einstellungen oben).

## Event

Bei jeder automatischen Fahrt wird `shutter_pilot_cover_moved` auf dem Event-Bus gefeuert – ideal für eigene Benachrichtigungen:

```yaml
automation:
  - alias: Melden wenn Rollläden schließen
    trigger:
      - platform: event
        event_type: shutter_pilot_cover_moved
    condition: "{{ trigger.event.data.position < 20 }}"
    action:
      - service: notify.mobile_app
        data:
          message: >
            {{ trigger.event.data.entity_id }} auf
            {{ trigger.event.data.position }}% ({{ trigger.event.data.reason }})
```

Enthaltene Felder: `entity_id`, `position`, `tilt_position`, `reason`, `area_id`, `source`.

Die [Notfallöffnung](#notfallöffnung) löst ein eigenes Event aus, `shutter_pilot_emergency`: beim Beginn, beim Ende und wenn Rollläden nicht aufgefahren sind (Felder `active`, `since`, `sources`, `failed_covers`).

## Fehlersuche

Für Fehlerberichte ist der schnellste Weg der **Export der Einstellungen** im Tab **Einstellungen** des Panels: ein Bericht mit allen Einstellungen, den aktuellen Sensorwerten und der Beschattungs-Entscheidung von genau jetzt – je Rollladen mit Begründung. Kopieren oder herunterladen und an den Forumsbeitrag oder das Issue hängen. Enthalten sind nur Shutter Pilots eigene Einstellungen und die Namen der von dir gewählten Entitäten, keine Zugangsdaten und kein Standort.

Der Diagnose-Download geht ebenfalls: **Einstellungen → Geräte & Dienste → Shutter Pilot → ⋮ → Diagnoseinformationen herunterladen**. Die Datei enthält Konfiguration, Laufzeitstatus und Sonnendaten – Standortkoordinaten werden geschwärzt.

## Unterstützte Sprachen

Das Shutter Pilot Panel passt sich automatisch an die Spracheinstellung deines Home Assistant an:

| Sprache | Code | |
|---------|:----:|---|
| Deutsch | `de` | :de: |
| English (Englisch) | `en` | :gb: |
| Français (Französisch) | `fr` | :fr: |
| Español (Spanisch) | `es` | :es: |
| Italiano (Italienisch) | `it` | :it: |
| Nederlands (Niederländisch) | `nl` | :netherlands: |
| Dansk (Dänisch) | `da` | :denmark: |
| Svenska (Schwedisch) | `sv` | :sweden: |
| Polski (Polnisch) | `pl` | :poland: |
| Português (Portugiesisch) | `pt` | :portugal: |
| Norsk Bokmål (Norwegisch) | `nb` | :norway: |

Wenn deine Sprache nicht aufgeführt ist, wird automatisch Englisch verwendet. Du möchtest eine Übersetzung beitragen? Pull Requests sind willkommen!

## Markisen

Seit 2.12.0 gibt es einen eigenen Tab **Markisen**. Eine Markise ist kein
umgedrehter Rollladen, auch wenn der Fahrweg derselbe ist – zwei Dinge sind
grundlegend anders, und beide sind hier umgesetzt.

### Sie fährt in keinem Zeitplan mit

Uhrzeit, Helligkeit, Sonnenauf- und -untergang bewegen eine Markise nicht.
Ausgefahren wird sie allein von der Beschattung. Die rechnet mit denselben
Regeln wie bei den Rollläden – Sonnenhöhe, Fensterrichtung, bis zu vier
Zusatzbedingungen, Beschattungszeitraum, Haltezeit –, deshalb bekommt die
Markise auch nur *einen* Bereich: den, dessen Sonnenschutz gelten soll.

Sie hat entsprechend nur zwei Positionen:

| Position | Bedeutung | Vorgabe |
| --- | --- | --- |
| Ruhestellung | eingefahren, wenn keine Beschattung nötig ist | 0 % |
| Beschattung | ausgefahren zum Beschatten | 100 % |

Fensterkontakt, Aussperrschutz, Lamellen, abweichende Schließposition,
Frostposition und automatisches Lüften gibt es an einer Markise nicht – das
Formular zeigt sie gar nicht erst.

### Wind-, Regen- und Frostschutz

Der Teil, ohne den eine Markisensteuerung nicht betriebssicher ist.

Unter **Einstellungen** stehen alle drei Sensoren – Wind, Regen und Temperatur
(Frost). Sie gelten für jede Markise im Haus.

Beim **Wind** kann eine einzelne Markise davon abweichen: eigener Sensor (ein
Balkon hinterm Haus sieht anderen Wind als die Terrasse) oder nur eigene
Schwellen (ein kleiner Gelenkarm muss früher rein als eine Kassette am selben
Sensor). **Regen und Frost gibt es nur global** – die fallen über dem ganzen
Haus gleich, und ein zweites Feld dafür wäre nur eine weitere Zeile zum
Übersehen.

Wie es wirkt:

* **Über der Einfahrschwelle** fährt die Markise sofort ein und darf nicht mehr
  ausfahren.
* **Freigegeben** wird sie erst wieder unter der zweiten Schwelle **und** nach
  einer Sperrzeit (Vorgabe 20 min bei Wind, 30 min bei Regen). Eine Bö ist nach
  zwanzig Sekunden vorbei – die Markise soll trotzdem nicht sofort wieder
  heraus. Jede neue Überschreitung startet die Zeit von vorn.
* **Reagiert wird in Sekunden, nicht im Minutentakt:** der Schutz hängt direkt
  an den Sensoren, der Minutentakt ist nur das Sicherheitsnetz.

> ⚠️ **Der Schutz gilt auch bei ausgeschalteten Schaltern.** Hauptschalter aus,
> Bereichsautomatik aus, Markisen-Automatik aus: eingefahren wird trotzdem. Das
> ist eine bewusste Abweichung von der sonst geltenden Rangfolge. Ein Schutz,
> der sich versehentlich abschalten lässt, ist keiner – abschalten geht
> absichtlich, indem der Sensor entfernt wird.

**Toter Sensor:** Meldet der Sensor `unavailable` oder `unknown`, weiß niemand,
was der Wind tut. Ausgefahren wird dann ab der ersten Sekunde nicht mehr. Eine
bereits ausgefahrene Markise wird erst nach einer Karenzzeit (Vorgabe 10 min)
hereingeholt – ein Sensor, der beim Neustart kurz aussetzt, soll nicht das ganze
Haus einfahren. Dieselbe Behandlung bekommt seit 2.21.5 ein Sensor, der zwar
lebt, dessen Zahlenschwelle aber nie eingetragen wurde – auch dort lässt sich
sonst nichts entscheiden, und die Markise darf nicht stillschweigend so
behandelt werden, als wäre alles in Ordnung.

**Invertierte Sensoren.** Meldet der Regen- oder Frostsensor die Gefahr
umgekehrt – ein Kontakt, dessen „aus" eigentlich „nass" heißt, oder ein
Melder, dessen „an" eigentlich „warm" bedeutet –, lässt sich das seit 2.21.5
über die Checkbox **„Bedeutung umkehren"** direkt unter dem Sensorfeld
eintragen. Ohne sie gilt weiterhin die natürliche Lesart: „an" ist Gefahr.

### Ausfahrlänge nach Sonnenhöhe

Optional, Vorgabe aus. Steht die Sonne hoch, reicht wenig Ausfall; sinkt sie,
braucht dieselbe Fläche mehr. Zwei Stützpunkte, gerade Linie dazwischen:

```
Sonne steht hoch bei 60°  →  ausfahren auf  60 %
Sonne steht tief bei 20°  →  ausfahren auf 100 %
```

Dazu eine **Mindeständerung** (Vorgabe 10 %). Ohne die liefe der Antrieb jede
Minute ein paar Prozent – der sicherste Weg, ein Getriebe zu verschleißen.

### Bei Dämmerung einfahren, ohne automatische Wiederausfahrt

Ein eigener Sensor, unabhängig von der Beschattung – dafür seit 2.22.0 im
Formular jeder Markise unter **„Bei Dämmerung einfahren"**. Der Unterschied
ist bewusst: die Beschattung fährt bei Bedarf aus und wieder ein, je nachdem
ob die Bedingung gerade gilt. Dieser Sensor fährt **nur ein** – wird es
morgens wieder hell, bleibt die Markise drin, bis jemand sie von Hand
ausfährt oder die Beschattung (falls eingeschaltet) das übernimmt.

Für einen Helligkeitssensor gilt „dunkler als" ohne eigenes Ankreuzen, genau
wie beim Frost- und Eisschutz – ein Wert unter der ersten Schwelle löst aus,
freigegeben wird erst wieder über der zweiten. Ein Schalter oder
Binärsensor gilt als „an" bedeutet dunkel, mit derselben Checkbox
**„Bedeutung umkehren"** wie beim Wind-, Regen- und Frostschutz, falls der
eigene Sensor es andersherum meldet.

Der Sensor gehört zur einzelnen Markise, nicht zum Bereich – anders als
Regen und Frost, die im ganzen Haus gleich gelten. Er respektiert
Hauptschalter, Bereichsautomatik und die Automatik der Markise selbst
(anders als der Wetterschutz, der bewusst keinen davon fragt): eine
Komfortfunktion soll nicht greifen, wenn jemand die Automatik ausgeschaltet
hat.

### Entitäten, Dienst und Ereignis

| Art | Name |
| --- | --- |
| Binärsensor | `binary_sensor.shutter_pilot_<name>_sperre` – an, solange nicht ausgefahren werden darf. Attribute: Grund und Restzeit |
| Schalter | `switch.shutter_pilot_markise_<name>` – Automatik je Markise (der Schutz gilt trotzdem) |
| Dienst | `shutter_pilot.retract_awnings` – alle Markisen sofort einfahren, ohne Staffelung. Für eine angekündigte Sturmwarnung |
| Ereignis | `shutter_pilot_awning_retracted` mit `entity_id` und `reasons` – für eigene Benachrichtigungen |

### Einen bestehenden Rollladen übernehmen

Wer eine Markise erst als Rollladen angelegt hat: im Markisen-Tab dieselbe
Cover-Entität auswählen, dann erscheint ein Knopf **„Als Markise übernehmen"**.
Fenster-, Lamellen- und Schließ-Einstellungen werden dabei gelöscht statt
stehengelassen, und die beiden Positionen auf die Markisen-Vorgabe gesetzt.

### Antriebe ohne Positionsmeldung

Viele Markisenmotoren kennen nur auf, stop und zu. Shutter Pilot weicht dort
selbstständig auf `cover.open_cover` bzw. `cover.close_cover` aus, und der
Export nennt, welches der beiden Kommandos deine Positionen jeweils ergeben –
„sie fährt verkehrt herum" lässt sich aus den Positionen allein nicht
beantworten, denn welches Kommando „ausfahren" heißt, entscheidet die
Verdrahtung.

Teilpositionen und die Ausfahrlänge nach Sonnenhöhe funktionieren an solchen
Antrieben nur mit einer **„My"-Position** (siehe Rollladen-Einstellungen oben):
die angelernte dritte Stellung ist die einzige Zwischenposition, die so ein
Motor anfahren kann. Ohne sie wird aus jedem Wert ab 50 % „ganz ausfahren" –
das steht einmal als Warnung im Log und im Export.


## Höhe und Lamellen getrennt

Ein Raffstore, der den ganzen Tag unten steht und über die Lamellen geregelt wird, muss je Zustand sagen können: „Höhe nicht anfassen" oder „Winkel nicht anfassen". Bei aktivierten Lamellen hat jeder der drei Zustände (auf, zu, Sonnenschutz) neben seiner Position einen Haken **Höhe unverändert lassen** und jeder Winkel einen Haken **Lamellen unverändert lassen**. Angekreuzt entfällt der Schieber, und nur die andere Hälfte wird gefahren. Beides aus (die Vorgabe): der Zustand fährt Höhe und Winkel wie bisher. Beides angekreuzt sendet für diesen Zustand nichts.

Die abweichenden Schließpositionen, die zweite Beschattungsposition und eine Beschattungsposition aus einer Hilfs-Entität behalten ihre Zahlen. Die Gruppenknöpfe und die Dienste beachten die Einstellung ebenfalls.

**Lamellen erst nach erreichter Höhe senden** (Vorgabe aus): viele KNX-Aktoren setzen den Lamellenwinkel nach einer Höhenfahrt zurück, ein zusammen mit der Höhe gesendeter Winkel geht also verloren. Mit dem Haken wartet Shutter Pilot, bis das Cover die Höhe meldet, und sendet den Winkel dann, spätestens nach drei Minuten. Eine neue Fahrt für dasselbe Cover ersetzt einen wartenden Winkel.

## Windschutz für Raffstores

Ein Raffstore verträgt mehr Wind als eine Markise, aber nicht beliebig viel, und „sicher" heißt etwas anderes: nicht `position_open` (meist unten mit offenen Lamellen), sondern oben mit offenen Lamellen. Deshalb ist der Schutz eine eigene Einstellung am Rollladen, zum Zuschalten, im Abschnitt *Windschutz Raffstore* (erscheint, sobald Lamellen aktiv sind):

- **Windschutz für diesen Raffstore** – Vorgabe aus, dann ändert sich nichts. An: Meldet der Wind-Sensor Gefahr, fährt der Raffstore sofort auf die **Sturmposition** (Vorgabe 100 %, Lamellen 100 %), am Mindestabstand, am Hauptschalter und an den Automatik-Schaltern vorbei – wie beim Markisenschutz. Solange der Sturm anhält, startet für ihn **keine automatische Fahrt** (Zeitplan, Helligkeit, Beschattung, Lüften, Fensterkontakt). Handfahrten, Dashboard-Knöpfe und Dienste bleiben möglich. Nach dem Sturm wird nur die Sperre aufgehoben, nichts nachgeholt; die nächste planmäßige Fahrt gilt.
- **Wind-Sensor für Raffstores** – unter *Einstellungen*, getrennt vom Markisen-Windsensor, damit Raffstores eine eigene Schwelle haben. Entweder ein Windgeschwindigkeits-Sensor mit Ein- und Ausschwelle oder ein **Alarm-Binärsensor** (`on` = Sturm), zum Beispiel der, den die Wetterstation schon liefert. Ein Raffstore kann statt des globalen einen eigenen Sensor eintragen. Die Sperrzeit nach dem letzten Alarm ist 20 Minuten.
- Ein Sensor, der nichts liefert, sperrt den Raffstore ab der ersten Sekunde und fährt ihn nach der Karenz hoch – genau wie beim Markisenschutz.

### Sperr-Entität

Jeder Rollladen kann eine **Sperr-Entität** (`binary_sensor`, `switch` oder `input_boolean`) eintragen. Solange sie `on` ist, sendet Shutter Pilot diesem Cover nichts Automatisches – gedacht für die Windsperre des Aktors oder einen Helfer „Fenster putzen". Von Hand fahren geht weiter. Die Fahrtkontrolle wertet ein gesperrtes Cover nicht als Fehler und wiederholt den Befehl nicht. Eine Rückfahrt nach einem Fenster oder einer Tür, die unter der Sperre geschlossen wurden, wird nachgeholt, sobald die Sperre endet (Haken *Rückfahrt nach der Sperre nachholen* entfernen, damit der Rollladen stehen bleibt). Sonst wird nichts nachgeholt. Eine fehlende oder nicht erreichbare Entität sperrt nicht. Der Windschutz fährt den Raffstore auch durch eine Sperre hindurch hoch.

## Dachfenster

Seit 2.20.0 gibt es einen eigenen Tab **Dachfenster**. Dahinter steckt dieselbe
Maschine wie bei den Markisen – nur zeigt die Gefahr in die andere Richtung:
eine Markise muss **ein**fahren, wenn es bläst, ein Dachfenster muss **zu**,
wenn es regnet.

### Es fährt in keinem Zeitplan mit

Wie die Markise. Uhrzeit, Helligkeit und Sonnenstand bewegen ein Dachfenster
nicht, und Fensterkontakt, Aussperrschutz, Lamellen und Nachholfahrt gibt es
dort nicht – der Cover *ist* das Fenster.

Geöffnet wird es allein über die **Bedingungen** seines Bereichs. Üblich ist
die Innentemperatur: „über 24 °C kippen, unter 22 °C wieder zu". Sonnenhöhe und
Fensterrichtung lassen sich dafür abschalten, dann bleibt eine reine
Bedingungssteuerung. Der Bereichsmodus **Kein Zeitplan** passt dazu.

Drei Stellungen:

| Stellung | Bedeutung | Vorgabe |
| --- | --- | --- |
| Geschlossen | die sichere Stellung – dorthin fährt der Schutz | 0 % |
| Lüftungsstellung | so weit öffnet es, solange die Bedingungen zutreffen | 30 % |
| Ganz offen | nur für den Auf-Knopf von Hand | 100 % |

### Regen-, Wind- und Frostschutz

Dieselben drei Sensoren wie bei den Markisen, unter **Einstellungen**, mit
derselben Mechanik: Binärsensor, Zahlenwert mit Ein- und Ausschaltschwelle oder
Zustandsliste, dazu eine **Sperrzeit** je Sensor. Nach dem letzten Tropfen
bleibt das Fenster also noch die eingestellte Zeit zu, und erst danach öffnet
es wieder – sofern die Bedingung noch gilt.

Ein Regensensor, der **nichts mehr meldet**, sperrt sofort und schließt nach
einer Karenzzeit. An einem Fenster ist das die richtige Richtung: „ich weiß es
nicht" heißt zu.

Für eine Ecowitt-Wetterstation ist die **Regenrate** der richtige Wert
(`sensor.*_rain_rate`, mm/h), nicht die Tagessumme – die rechnet hoch und geht
nach dem Regen nicht mehr herunter.

> ⚠️ **Verlass dich nicht allein darauf.** Zwischen dem ersten Tropfen und dem
> geschlossenen Fenster liegen die Wetterstation, Home Assistant und die
> Laufzeit des Motors. Bei einem plötzlichen Schauer ist Wasser im Raum, bevor
> das Fenster zu ist. Ein Regensensor **am Fenster selbst** – Velux und Roto
> haben so etwas – schließt ohne diese Kette. Shutter Pilot ist der Komfort
> obendrauf, nicht der Ersatz dafür.

## Sonnenschutz nur bei echter Sonne und Wärme

Höhenwinkel und Himmelsrichtung sagen nur, **wo** die Sonne steht – nicht, ob sie tatsächlich scheint oder ob es überhaupt warm genug ist. Im Frühjahr und Herbst ist die Sonnenwärme im Zimmer ja oft erwünscht.

Deshalb lassen sich pro Bereich bis zu **vier Zusatzbedingungen** hinterlegen. Beschattet wird nur, wenn alle erfüllt sind:

| Quelle | Verhalten |
|--------|-----------|
| **Binärsensor oder Schalter** (`binary_sensor`, `input_boolean`, `switch`, `schedule`) | Erfüllt, solange er `on` ist. Keine Schwellen nötig – die Hysterese steckt in deinem Sensor |
| **Zahlensensor** (Lux, Watt/m², °C – auch `input_number`) | Erfüllt ab „Beschatten ab", aufgehoben erst unter „Aufheben unter" |
| **Textzustand** (`weather.*`, `input_select`, Scrape-Sensor) | Erfüllt, wenn der gemeldete Zustand einer der ausgewählten ist. Mehrere sind erlaubt |

Der Abstand zwischen den beiden Schwellen verhindert, dass die Rollläden bei durchziehenden Wolken ständig hin- und herfahren. Lässt du „Aufheben unter" leer, gilt derselbe Wert.

**Helfer gehen genauso.** „Hausmodus" als `input_select` (Zuhause / Abwesend / Urlaub), „Reinigungsdienst" als `input_boolean` – beides steht in der Auswahl und braucht keinen Template-Sensor. Bei einem Auswahl-Helfer bietet das Formular direkt seine hinterlegten Möglichkeiten als Knöpfe an.

Ein leeres Feld bedeutet: keine Bedingung. Ein nicht verfügbarer oder defekter Sensor blockiert die Beschattung nie.

### Wetter und Vorhersage

Hinterlege im Tab **Einstellungen** deine `weather.*`-Entität. Shutter Pilot ruft dann selbst die Tagesvorhersage ab und stellt drei Sensoren bereit:

| Sensor | Inhalt |
|--------|--------|
| Vorhersage Höchsttemperatur | erwarteter Tageshöchstwert, wie die Quelle ihn gerade meldet |
| Vorhersage Tageshöchstwert | der **höchste** Wert, der heute gemeldet wurde |
| Vorhersage Wetterlage | erwartete Wetterlage, z. B. `sunny` |

Alle wählst du ganz normal als Bedingung aus. Typisch: **Vorhersage Höchsttemperatur, beschatten ab 24 °C**. Damit wird an kühlen Tagen nicht beschattet, und die Sonne wärmt das Haus.

**Wann welcher der beiden Temperaturwerte?** Eine Tagesvorhersage wird im Lauf des Tages fortgeschrieben, und die meisten Quellen setzen sie herunter, sobald die Spitze vorbei ist: Um 21 Uhr steht bei „Höchsttemperatur heute" womöglich 25 °C, obwohl es um 15 Uhr 28 °C hatte. Für Entscheidungen am Tag – beschatten – nimm den laufenden Wert. Für Entscheidungen am Abend – abweichendes Schließen, Nachtlüftung – nimm den **Tageshöchstwert**; der steigt bis Mitternacht nur noch.

Ein nicht erreichbares Wetter-Backend blockiert die Beschattung nie – der letzte bekannte Wert bleibt erhalten.

### Sensoren mit Textzustand

Bedingungen können auch **Zustände** vergleichen statt Zahlen. Damit lassen sich eine `weather.*`-Entität oder ein selbstgebauter Scrape-Sensor direkt eintragen: Du wählst einfach die Wetterlagen aus, bei denen beschattet werden soll. Bei Wetter-Entitäten stehen die Standardlagen als Schaltflächen bereit.

### Beschattungszeitraum

Pro Bereich lässt sich einstellen, in welchen Monaten überhaupt beschattet wird – etwa nur April bis September. Zeiträume über den Jahreswechsel sind möglich, z. B. Oktober bis März.

Meist erübrigt sich das durch eine Temperaturbedingung: Wenn die Vorhersage im Winter ohnehin unter der Schwelle bleibt, wird gar nicht erst beschattet.

### Wenn ein Bedingungssensor ausfällt

Ein Sensor ohne Wert wird bei der Beschattung ignoriert. Mit **„Ohne Sensorwert nicht beschatten“** (Bereich, unter den Bedingungen, Vorgabe aus) **beginnt** die Beschattung dann nicht, etwa direkt nach einem Neustart, wenn die Wetterstation noch nicht gemeldet hat. Eine laufende Beschattung bleibt bestehen.

### Beschattung nur zu bestimmten Uhrzeiten

Elevation, Fensterrichtung, Bedingungen und Beschattungszeitraum beschreiben
alle *die Sonne*. Manchmal geht es aber um den Haushalt: „in den Schulferien
soll das Kinderzimmer bis neun dunkel bleiben".

Dafür gibt es zwei Felder, **beide einzeln optional**:

| Feld | Bedeutung |
| --- | --- |
| Beschattung frühestens ab | vorher wird nicht beschattet |
| Beschattung nur bis | danach wird freigegeben |

„Erst ab 09:00" reicht also für sich, eine obere Grenze braucht es nicht.
Einstellbar **je Bereich und je Rollladen** – leer am Rollladen heißt: der
Bereichswert gilt. Gedacht ist es für das eine Zimmer, das eine andere Regel
braucht.

Zwei Dinge, die man wissen sollte:

* Endet die Beschattung an dieser Grenze, wird **sofort freigegeben**. Die
  Haltezeit gilt dafür nicht – sie ist für durchziehende Wolken da, und eine
  Uhrzeit kommt innerhalb der Haltezeit nicht zurück.
* Ein Fenster **über Mitternacht gibt es nicht**. Steht die zweite Zeit vor der
  ersten, wird die Einstellung verworfen und im Log genannt, statt sie
  stillschweigend als Umschlag zu lesen.

> 💡 Für „der Rollladen soll morgens später **hochfahren**" ist nicht dieses
> Feld zuständig, sondern der **Sondertage-Sensor** des Bereichs – siehe unten.

### Einen Rollladen von der Beschattung ausnehmen

Manchmal soll ein einzelnes Fenster in einem sonst beschatteten Raum nie
mitfahren – der Arbeitsplatz am Nordfenster, die Tür zur Terrasse, das
Aquarium. Dafür gibt es im Rollladenformular den Haken **„An der Beschattung
teilnehmen"** (Vorgabe: an).

Abwählen nimmt **nur die Beschattung** heraus. Zeitplan, Lüften und
Fensterkontakt laufen weiter, und der Rollladen fährt morgens hoch wie alle
anderen. Steht er beim Abwählen gerade auf Beschattungshöhe, wird er
freigegeben statt dort eingefroren.

> 💡 Der **Automatik-Schalter** am Rollladen ist etwas anderes: der hält *jede*
> automatische Fahrt an, auch das Öffnen am Morgen. Er ist für den defekten
> Antrieb gedacht, nicht für „dieses Fenster bitte nicht beschatten".

### Zweite Beschattungsposition

Eine Beschattungsposition ist ein Kompromiss: tief genug gegen die Mittagshitze
heißt an einem milden Tag unnötig dunkel. Deshalb lassen sich **zwei**
hinterlegen.

| Wo | Was |
| --- | --- |
| Bereich | die Bedingung, unter der die zweite gilt |
| Rollladen | die zweite Position selbst |

Dasselbe Paar wie beim abweichenden Schließen. Die Bedingung ist ein ganz
normaler Bedingungs-Slot: ein Schalter, ein Helfer, ein Zeitplan, ein Zahlenwert
mit Hysterese oder eine Zustandsliste. Trifft sie zu, fahren alle Rollläden mit
hinterlegter zweiter Position dorthin – **auch mitten in einer laufenden
Beschattung**, nicht erst beim nächsten Mal. Ohne hinterlegte Position an einem
Rollladen ändert sich für ihn nichts.

Wer es stufenlos braucht, trägt stattdessen eine **Entität** ein: ein
`input_number`, ein Template-Sensor, irgendetwas, das eine Zahl von 0 bis 100
liefert. Die gewinnt über beide festen Positionen. Ist der Wert unlesbar oder
außerhalb 0–100, gilt weiter die eingestellte Position – eine Beschattung, die
wegen eines Templates aussetzt, wäre der schlechtere Ausfall.

### Gar nicht hochfahren – Wochenende, Ferien, Urlaub

Der Sondertage-Sensor unten verschiebt die Uhrzeit. Manchmal soll aber
**überhaupt nicht** geöffnet werden. Dafür gibt es zwei Wege je Bereich, beide
im Abschnitt „Hochfahren unterbinden":

| Einstellung | Wofür |
| --- | --- |
| Am Wochenende gar nicht hochfahren | ausschlafen statt später aufstehen |
| Bedingung „nicht hochfahren" | Ferien, Urlaub, Feiertag, Homeoffice – was immer ein Helfer weiß |

**Beide betreffen nur das Hochfahren.** Runterfahren und Beschattung laufen
weiter – sonst stünde das Haus abends offen zur Straße.

Der Wochenend-Haken hängt am selben Wochenendbegriff wie alles andere in
Shutter Pilot: **ist ein Sondertage-Sensor eingetragen, entscheidet der.**
Damit gilt der Haken automatisch auch für Feiertage, Ferien und Schichtdienst.

> 💡 **Nur sonntags ausschlafen, samstags nicht?** Einen Workday-Sensor mit
> `excludes: [sun]` anlegen und als Sondertage-Sensor eintragen. Dann ist
> Sonnabend ein Arbeitstag – es gelten die Wochentagszeiten –, und nur am
> Sonntag greift die Wochenendregel.

Die Bedingung nimmt alles, was die anderen Bedingungsfelder auch nehmen: einen
`input_boolean` (Urlaubsschalter), einen `schedule`-Helfer, eine Auswahlliste
oder einen Zahlenwert mit Hysterese. Solange sie zutrifft, bleibt der Rollladen
morgens unten. **Ein nicht lesbarer Sensor blockiert nicht** – andersherum
bliebe jeder Rollladen unten, bis es jemand merkt, und aus dem Zimmer heraus
kommt man daran nicht vorbei.

**Ausgefallene Hochfahrt nachholen** (Haken im selben Abschnitt, Zeit- und Sonnenmodus, Vorgabe aus): Fällt die Bedingung weg, solange es noch Tag ist, wird einmal hochgefahren. Ein Sensor, der nichts meldet, löst kein Nachholen aus. Nach einem Neustart oder Speichern wird nichts nachgeholt. Im Helligkeitsmodus braucht es den Haken nicht, er fährt bei der nächsten passenden Meldung selbst.

### Noch nicht schließen – solange jemand im Raum ist

Das Gegenstück für den Abend, im Abschnitt **„Noch nicht schließen"** des
Bereichs: Solange die Bedingung zutrifft, wartet die Abendfahrt – etwa ein
Präsenzmelder im Wohnzimmer, damit man noch in den Garten schauen kann.

| Einstellung | Bedeutung |
| --- | --- |
| Nicht schließen, solange | Präsenzmelder, Fernseher-Schalter, Zeitplan-Helfer, Zahlenwert – dieselben Möglichkeiten wie bei jeder Bedingung |
| Nachlaufzeit | so lange muss die Bedingung vorbei sein, Vorgabe **5 Minuten**. Kommt jemand zurück, beginnt sie von vorn |
| Spätestens schließen um | optional: dann schließt der Bereich trotzdem, auch wenn noch jemand da ist – gegen einen hängenden Präsenzmelder oder das Einschlafen auf dem Sofa. Nach Mitternacht möglich (00:30), leer = keine Grenze |
| Wie „Runter spätestens" im Zeitplan | im Sonnen- und Helligkeitsmodus: statt einer eigenen Uhrzeit gilt die aus dem Zeitplan des Bereichs, getrennt für Wochentage und Wochenende. Steht dort keine, gilt die eigene |

- Gilt für Zeit-, Sonnen- und Helligkeitsmodus, auch für „spätestens schließen um".
- Die Abendfahrt wird **immer nachgeholt**, sobald der Raum lange genug leer ist –
  auch nach Mitternacht, aber nicht mehr, wenn schon der Morgen begonnen hat.
- Die zurückgehaltene Fahrt übersteht einen Neustart.
- **Ein nicht lesbarer Sensor hält nichts zurück** – sonst bliebe das Haus die
  ganze Nacht offen. Handfahrten und Dienste wie `close_group` sind nie betroffen.

### Später hochfahren an Ferien- und Feiertagen

Der **Sondertage-Sensor** je Bereich (früher „Workday-Sensor") schaltet zwischen
Wochentags- und Wochenend-Zeitplan um. Er wirkt in **allen drei Modi** – Zeit,
Helligkeit und Sonnenstand.

Damit lassen sich Feiertage, Urlaub, Schichtdienst **und Schulferien**
abbilden. Das Rezept für Ferien:

1. Einen Binärsensor bauen, der `on` meldet, solange Schule ist – und `off` an
   Ferien- **und** Wochenendtagen
2. Ihn als Sondertage-Sensor des Bereichs eintragen
3. „Hoch Wochenende" auf `09:00` stellen, **„Runter Wochenende" leer lassen**
   (leere Wochenendwerte fallen auf die Wochentagswerte zurück)

Dann bleibt der Rollladen in den Ferien bis neun unten und fährt abends
unverändert zu.

**Abends nach dem nächsten Tag richten:** Im Feld **Sondertage-Sensor für den Abend** kann ein zweiter Sensor stehen, etwa „Arbeitstag morgen". Dann gelten vor einem freien Tag abends die Wochenendzeiten und am Sonntagabend die Wochentagszeiten, während der Morgen weiter nach dem ersten Sensor geht. Ist das Feld leer oder der Sensor nicht lesbar, richtet sich der Abend nach demselben Tag wie der Morgen.

Soll das nur für **ein einzelnes Zimmer** gelten: dem Rollladen einen eigenen
**Hoch-Bereich** geben und den gemeinsamen Runter-Bereich behalten. Hoch- und
Runter-Bereich dürfen verschieden sein. Die Beschattung ändert sich dadurch
nicht – die entscheidet der Runter-Bereich.

### Beschattung ein- und ausschalten, ohne die Automatik anzufassen

Jeder Bereich mit eingeschaltetem Sonnenschutz bekommt einen eigenen Schalter
`switch.shutter_pilot_sonnenschutz_<Bereich>` – und einen Schalter auf der
Dashboard-Karte gleich neben der Statuszeile.

Er ist bewusst **getrennt** vom Automatik-Schalter des Bereichs: 35 °C heute
und 20 °C morgen ist ein Grund, die Beschattung zu lassen. Es ist kein Grund,
die Rollläden morgens unten zu lassen. Bisher blieb dafür nur der
Beschattungszeitraum in Monaten – für einen Wetterumschwung viel zu grob.

**Ausschalten gibt frei, was gerade beschattet ist**: die betroffenen Rollläden
fahren auf. Sie stehenzulassen wäre die schlechtere Hälfte – wer wegen kühlerem
Wetter abschaltet, will nicht bis zum Abend auf halber Höhe sitzen.

### Zwei Haken zum Verhalten der Beschattung

Beide stehen im Sonnenschutz-Block des Bereichs, beide sind **standardmäßig
aus**, weil sie das Fahrverhalten ändern.

**Am Ende des Beschattungstags wieder öffnen.** Sinkt die Sonne unter den
eingestellten Bereich, bleibt der Rollladen sonst auf Beschattungshöhe stehen,
bis der Abendplan ihn schließt. Im Sonnenmodus sind das Minuten – im
Helligkeits- und Zeitmodus können es Stunden sein, und dann sitzt man den
ganzen Nachmittag hinter halb geschlossenen Rollläden. Angehakt fährt er
stattdessen sofort auf.

**Nur beschatten, was schon offen ist.** Beschatten und Öffnen ist derselbe
Fahrbefehl mit einer anderen Zahl – ein nachts geschlossener Rollladen wird von
der Beschattung deshalb *hochgefahren*, auf die Beschattungshöhe. Wer das nicht
will, hakt es an: dann bleibt er unten, bis er regulär geöffnet hat.

### Sensoren pro Fenster statt pro Bereich

Bedingungen lassen sich sowohl im **Bereich** als auch am **einzelnen Rollladen** hinterlegen. Die Regel ist einfach:

> Der Bereich liefert den Standard. Was am Rollladen gesetzt ist, gilt für dieses Fenster.

Der Rückfall wirkt **je Bedingung**, nicht alles oder nichts. Typischer Aufbau:

- **Bereich:** Bedingung 1 = Vorhersage Höchsttemperatur ab 24 °C. Gilt für alle Fenster.
- **Südfenster:** Bedingung 2 = Helligkeitssensor am Südfenster.
- **Westfenster:** Bedingung 2 = Helligkeitssensor am Westfenster.

Beide Fenster erben die Temperaturbedingung und haben trotzdem ihren eigenen Helligkeitssensor. Genauso lässt sich eine Raumtemperatur pro Rollladen hinterlegen.

Bei einer **Textbedingung** – etwa der Wetterlage – bietet das Formular die Zustände als Knöpfe an. Bei einer `weather.*`-Entität sind das die 15 Standardlagen von Home Assistant. Ein gewöhnlicher Sensor meldet dagegen immer nur seinen *aktuellen* Zustand; dort lassen sich die übrigen darum von Hand eintragen, statt auf den nächsten Regen zu warten.

Jedes Fenster führt seine Hysterese getrennt – eine Wolke vor dem einen Fenster hebt die Beschattung des anderen nicht auf.

## Nach Sonnenstand fahren, aber nicht zu früh

Im Sonnenmodus lässt sich der berechnete Zeitpunkt in ein Uhrzeitfenster klemmen:

| Einstellung | Wirkung |
|---|---|
| Hoch frühestens 07:30 | Im Sommer geht die Sonne um 5 Uhr auf – gefahren wird trotzdem erst um 7:30 |
| Hoch spätestens 09:00 | Im Winter wird es erst spät hell – spätestens um 9 Uhr geht der Rollladen hoch |

Für das Wochenende gibt es eigene Werte. Bleiben die leer, gelten die Wochentagswerte. Leere Felder bedeuten generell: keine Grenze.

Alle Uhrzeiten sind Ortszeit – die Zeitzone aus den Home-Assistant-Einstellungen. Im Dashboard steht neben der Fahrzeit, warum sie von der Sonnenzeit abweicht: „· frühestens 07:30", wenn die Klammer greift, oder „· Präsenz: +4 min" bei aktiver Präsenzsimulation.

### Nach Sonnenhöhe statt Versatz

Der Versatz reicht bis ±60 Minuten. Mit **„Nach Sonnenhöhe statt Versatz fahren“** (Bereich im Sonnenmodus, Experten-Ansicht) fährt der Bereich stattdessen, wenn die Sonne eine eingestellte Höhe erreicht, getrennt für Hoch und Runter (−90° bis +90°, per Schieber oder als Zahl). Etwa 0° ist Sonnenauf- bzw. -untergang, −6° das Ende der bürgerlichen Dämmerung. Zeitgrenzen und Zufallsversatz gelten weiter. Steigt die Sonne morgens nicht so hoch oder sinkt sie abends nicht so tief (z. B. −18° im Sommer), gilt **„Hoch spätestens“** bzw. **„Runter spätestens“**; ohne diese Zeit Sonnenauf-/-untergang mit dem gespeicherten Versatz.

**Morgens nur nach Uhrzeit, abends nach Dämmerung:** „Hochfahren bei Sonnenhöhe“ auf 90° stellen, „Hoch spätestens“ auf die gewünschte Zeit und „Runterfahren bei Sonnenhöhe“ auf −6°.

Unter jedem Schieber stehen die gängigen Begriffe als Knöpfe: Goldene Stunde (6°), Sonne am Horizont (0°), bürgerliche (−6°), nautische (−12°) und astronomische Dämmerung (−18°). Sie setzen nur den Schieber; jeder andere Wert geht weiterhin.

## Reihenfolge der Rollläden

Die Rollläden eines Bereichs fahren nacheinander in der Reihenfolge der gespeicherten Liste, mit der **Verzögerung zwischen Rollläden** des Bereichs dazwischen. Diese Reihenfolge war bisher die, in der du sie angelegt hast, und ließ sich nicht ändern. Im **Dashboard** hat jede Bereichskarte einen Knopf mit Sortier-Symbol (nur für Administratoren, ab zwei Rollläden). Anklicken, und jeder Rollladen bekommt einen Pfeil nach oben und einen nach unten; die Reihenfolge wird ein paar Sekunden nach dem letzten Klick gespeichert. Die Liste im Tab **Rollläden** bleibt alphabetisch, das Dashboard zeigt die tatsächliche Fahrreihenfolge.

- Die Reihenfolge gilt für die ganze Liste, weil ein Rollladen in zwei Bereichen stehen kann. Das Verschieben innerhalb eines Bereichs lässt die anderen, wo sie sind.
- Speichern lädt die Integration neu, wie jedes andere Speichern: Die Laufzeit-Merker („gilt als oben/unten") fangen danach bei null an. Deshalb werden mehrere Klicks zusammen gespeichert.
- **Bereiche** laufen gleichzeitig, jeder mit seiner eigenen Verzögerung; der **Mindestabstand zwischen Fahrbefehlen** unter *Einstellungen* staffelt sie über die Bereiche hinweg, in der Reihenfolge, in der die Bereiche gespeichert sind.

Die **Knöpfe im Dashboard** (Hoch, Runter, Sonnenschutz, Lüften für einen Bereich oder das ganze Haus) nutzen jetzt dieselbe Verzögerung wie die Automatik: das Größere aus der Verzögerung des Bereichs und dem Mindestabstand. Vor 2.27.0 schickten sie alle Befehle auf einmal. *Stop* wartet nur den Mindestabstand ab. Seit 2.52.0 läuft die Abfolge in Home Assistant statt im Browser: Das Panel darf zu, das Tablet darf schlafen. Ein zweiter Klick ersetzt die laufende Abfolge, *Stop* streicht auch die Rollläden, die noch warten, und ein Knopf in der Zeile nimmt seinen Rollladen heraus. Unter den Knöpfen steht, wie viele noch warten. Nur ein Neustart von Home Assistant bricht eine laufende Abfolge ab.

## Mindestabstand zwischen Fahrbefehlen

Funk-Empfänger – 433 MHz, HmIP und Verwandte – verschlucken Befehle, die im selben Moment ankommen. Die **Verzögerung im Bereich** hilft dagegen nur teilweise: Sie staffelt die Rollläden *eines* Bereichs, aber jeder Bereich fährt in einem eigenen Vorgang. Fahren abends zwei Bereiche gleichzeitig los, treffen die Befehle trotzdem zusammen.

Im Tab **Einstellungen** gibt es deshalb einen **Mindestabstand zwischen Fahrbefehlen** (0–10 s). Er wirkt an der einen Stelle, durch die *jede* Fahrt läuft – automatisch wie von Hand – und staffelt sie über alle Bereiche hinweg. Gedrosselt heißt dabei gewartet, nicht weggelassen: Jeder Rollladen bekommt seinen Befehl, nur eben nacheinander.

`0` schaltet die Drosselung ab; das ist das Verhalten vor Version 2.7.0.

## Fahrten überprüfen

Funk-Rollläden verlieren gelegentlich einen Befehl. Ohne Kontrolle merkt das niemand, und die Integration rechnet danach mit einer Position weiter, die der Rollladen nie erreicht hat.

Im Tab **Einstellungen** lässt sich deshalb die Überprüfung aktivieren. Nach jeder automatischen Fahrt wird nach einer einstellbaren Wartezeit geprüft, ob die Position innerhalb der Toleranz erreicht wurde, und der Befehl sonst wiederholt.

Schlägt es endgültig fehl, wird der gespeicherte Wert korrigiert und das Ereignis `shutter_pilot_cover_failed` gefeuert – mit `entity_id`, `requested`, `actual` und `reason`. Damit lässt sich eine Benachrichtigung bauen:

```yaml
automation:
  - alias: Rollladen reagiert nicht
    trigger:
      - platform: event
        event_type: shutter_pilot_cover_failed
    action:
      - service: notify.mobile_app
        data:
          message: >
            {{ trigger.event.data.entity_id }} steht auf
            {{ trigger.event.data.actual }}% statt
            {{ trigger.event.data.requested }}%
```

Rollläden, die nur auf und zu kennen und keine Position melden, werden automatisch übersprungen.

Ohne eigene Automation geht es seit 2.47.0 mit den **Benachrichtigungen** (nächster Abschnitt).

## Benachrichtigungen

Shutter Pilot schickt eine Nachricht aufs Handy, wenn etwas nicht klappt. Einrichten unter **Einstellungen → Benachrichtigungen** (Experten-Ansicht):

| Einstellung | Bedeutung |
|---|---|
| Benachrichtigungen senden | Hauptschalter, wirkt sofort ohne Speichern. Auch als Entität `switch.shutter_pilot_benachrichtigungen`. Vorgabe aus |
| Empfänger | die Benachrichtigungsdienste von Home Assistant, für die Companion App `notify.mobile_app_…`. Mehrere möglich |
| Fahrt fehlgeschlagen | braucht **Fahrten überprüfen** und einen Rollladen mit Positionsmeldung |
| Schutzfahrt bei Wind, Regen oder Frost | Markisen, Dachfenster und der Windschutz der Raffstores |
| Notfallöffnung | einmal je Auslösung, dazu eine Nachricht, wenn ein Rollladen nicht aufgegangen ist |
| Schutzsensor liefert keinen Wert | Wind-, Regen-, Frost- oder Frostsperren-Sensor meldet `unknown`/`unavailable`; einmal, wenn er verstummt |
| Ruhezeit ab / bis | in dieser Zeit wird nichts geschickt, außer bei der Notfallöffnung |
| Testnachricht senden | an die gewählten Empfänger, auch vor dem Speichern |

Je Rollladen und Anlass kommt höchstens eine Nachricht pro Stunde. Die Texte kommen in der Sprache von Home Assistant.

## Räume mit Fenstern in mehreren Himmelsrichtungen

Höhenwinkel und Himmelsrichtung gelten normalerweise für den ganzen Bereich. Zeigt ein Fenster in eine andere Richtung als die übrigen im selben Raum, aktivierst du beim betreffenden Rollladen **Eigene Ausrichtung** und stellst dort Höhenwinkel und Azimut ein.

So werden Süd- und Westfenster desselben Raums zu unterschiedlichen Tageszeiten beschattet, ohne dass du zwei Bereiche mit doppeltem Zeitplan pflegen musst.

## Abends nur teilweise schließen

Sollen bestimmte Rollläden an heißen Abenden nicht ganz zufahren, um weiter zu lüften:

1. Im **Bereich** unter *Abweichendes Schliessen* eine Bedingung hinterlegen – naheliegend ist der Sensor **Vorhersage Tageshöchstwert**, den Shutter Pilot selbst bereitstellt
2. Optional eine **zweite Bedingung** – beide müssen dann zutreffen. Typisch: „der Tag war warm“ **und** „jemand ist zu Hause“
3. Bei den betreffenden **Rollläden** eine Teilposition setzen, z. B. 50 %

Nur Rollläden mit gesetzter Teilposition weichen ab, alle anderen schließen normal. Ein toter Sensor gilt hier als *nicht erfüllt* – dann wird normal geschlossen, statt jeden Rollladen die Nacht über halb offen stehen zu lassen.

## Adventszeit

Vom 1. Advent bis Heilige Drei Könige sollen die Rollläden hinter der Fensterdeko abends nicht gleich ganz zugehen. Eingestellt wird an zwei Stellen (Experten-Ansicht):

**Am Bereich**, Abschnitt *Adventszeit*:

| Einstellung | Bedeutung |
| --- | --- |
| Adventszeit für diesen Bereich | Hauptschalter, Vorgabe aus |
| Beginn / Ende (TT.MM.) | leer = 1. Advent (jedes Jahr neu berechnet) bis 06.01.; über den Jahreswechsel möglich |
| Entität bestimmt die Adventszeit | optional, ersetzt Beginn und Ende. Schalter, Sensor oder Kalender: solange an. Textsensor: wenn er Advent oder Weihnachten meldet, oder genau die Zustände, die du einträgst. Nicht lesbar = Beginn und Ende gelten. Ein Abend, der als Adventsabend begonnen hat, bleibt es bis zum Schließen, auch wenn die Entität um Mitternacht umspringt |
| Abends | auf die Adventsstellung der Rollläden fahren – oder gar nicht fahren |
| Ganz schließen um | Uhrzeit, für das Wochenende eine eigene (leer = wie unter der Woche); Zeiten nach Mitternacht gehen |
| Oder sofort, wenn diese Entität an ist | z. B. ein Schalter „Schlafenszeit“; mit **Umkehren** schließt es, wenn die Lichterkette ausgeht |

**Am Rollladen**: *Nimmt an der Adventszeit teil* und die **Adventsstellung** (Höhe und Lamellen, je auch „unverändert“). Nur Rollläden mit dem Haken machen mit, die anderen schließen wie immer.

So läuft ein Abend:

1. Die normale Abendfahrt (Zeit, Helligkeit oder Sonnenstand) fährt die beteiligten Rollläden auf die Adventsstellung – oder lässt sie stehen.
2. Zur Uhrzeit (oder wenn die Entität schaltet) fahren sie ganz zu – auf die normale, die abweichende oder die Frost-Schließposition, je nachdem, was an diesem Abend gilt.
3. Am nächsten Morgen fährt alles wie gewohnt hoch, abends beginnt es von vorn.

Was Vorrang hat:

- **Frostschutz** gewinnt schon am Abend – bei Frost wird ganz normal auf die Frostposition geschlossen.
- **Eine Handfahrt** nach der Abendfahrt ist das letzte Wort für die Nacht; das späte Schließen fällt aus.
- **Offenes Fenster, Sichtschutz, ausgeschaltete Automatik** halten das späte Schließen zurück, bis sie vorbei sind.
- Kommt die Abendfahrt erst **nach** der späten Uhrzeit (Helligkeit, Neustart), schließt sie gleich ganz.

Das Dashboard zeigt in der Saison auf der Bereichskarte 🎄 mit der Uhrzeit des späten Schließens.

## Einstellungen von einem anderen Rollladen übernehmen

Wer zehn Fenster gleich konfigurieren will, muss nicht zehnmal dasselbe tippen. Im Rollladenformular steht unter dem Namen eine Auswahl **Einstellungen übernehmen von** – Vorlage wählen, **Übernehmen** klicken, fertig.

Kopiert werden Positionen, Lamellenwinkel, Beschattung mit Geometrie und Bedingungen, Frost- und Lüftungswerte sowie die Fenster-Einstellungen.

Bewusst **nicht** kopiert wird, was einen Rollladen ausmacht:

- Cover-Entität und Name
- Bereich für Hoch und Runter
- Fenster- und Kippsensor

Genau diese Felder unterscheiden zwei sonst gleiche Rollläden – würden sie mitkopiert, hätte man hinterher zweimal dasselbe Fenster.

## Helligkeitsmodus mit Sonnengrenze

Ein Gewitter am Nachmittag drückt die Helligkeit unter die Schwelle – und die Rollläden schließen am helllichten Tag. Uhrzeitfenster helfen dagegen nur begrenzt, denn der Sonnenuntergang wandert übers Jahr um Stunden.

Im Helligkeitsmodus gibt es deshalb zwei zusätzliche Grenzen:

| Einstellung | Wirkung |
|---|---|
| Runter frühestens X Min. vor Sonnenuntergang | Vor dieser Zeit wird nicht geschlossen, egal wie dunkel es wird |
| Hoch frühestens X Min. vor Sonnenaufgang | Vor dieser Zeit wird nicht geöffnet |

Beispiel: Sonnenuntergang 21:10 und „60" bedeutet, dass frühestens ab 20:10 geschlossen wird. Beide Grenzen gelten **zusätzlich** zu den Uhrzeitfenstern – die engere gewinnt.

Leer heißt: keine Grenze. Der Wert `0` ist etwas anderes als leer – er bedeutet „genau ab Sonnenuntergang".

## Feste Zeit, wenn die Lux-Schwelle nie erreicht wird

In der dunklen Jahreszeit bleibt es tagelang trüb, und die Hoch-Schwelle wird nie überschritten. Die Uhrzeitfenster helfen nicht: Sie **erlauben** eine Fahrt nur, sie lösen keine aus.

Dafür gibt es je Bereich zwei abschaltbare Fristen:

| Einstellung | Wirkung |
|---|---|
| Spätestens hochfahren um | Zu dieser Uhrzeit wird geöffnet, unabhängig vom Helligkeitswert |
| Spätestens runterfahren um | Zu dieser Uhrzeit wird geschlossen, unabhängig vom Helligkeitswert |

Beide sind **standardmäßig aus** – eingeschaltet fahren sie einmal am Tag, auch außerhalb der Zeitfenster. Für das Wochenende gibt es je einen eigenen Wert; bleibt er leer, gilt der Wert der Woche.

Was die Frist **nicht** tut: einen Rollladen bewegen, der bereits in diese Richtung gefahren ist. Wurde morgens per Lux geöffnet, passiert um 09:00 nichts mehr. Beschattung und eine manuelle Position haben weiterhin Vorrang, und nach einem Neustart wird eine bereits vergangene Frist nicht nachgeholt.

## Ein Ausreißer des Sensors fährt nicht das ganze Haus zu

Ein Helligkeitssensor meldet auch mal Unsinn: eine Wetterstation, die neu startet, liefert kurz 0 lx, ein Funkaussetzer ebenso. Ohne Gegenmaßnahme ist diese eine Meldung eine vollständige Abendfahrt – um 15:12 Uhr bei 21 000 lx, so ist es passiert.

Dagegen gibt es je Bereich die **Mindestdauer an der Schwelle** (Minuten, Vorgabe `0` = die erste Meldung fährt). Ist sie gesetzt, muss der Lux-Wert so viele Minuten *am Stück* unter der Runter-Schwelle liegen, bevor geschlossen wird – und über der Hoch-Schwelle, bevor geöffnet wird. Eine Meldung dazwischen, die die Schwelle wieder verlässt, setzt die Uhr zurück. Meldet der Sensor in der Dämmerung minutenlang denselben Wert, läuft die Frist trotzdem ab: der Minutentakt prüft den letzten bekannten Wert nach. 2–3 Minuten reichen; die echte Abenddämmerung dauert länger, der Ausreißer nicht.

## Ständiges Hoch und Runter bei Wolken

Gegen Rauschen am Sensor ist vorgesorgt: getrennte Schwellen für Ein und Aus, eine Hysterese je Bedingung, und pro Phase wird nur einmal in dieselbe Richtung gefahren. Eine durchziehende Wolke ist aber kein Rauschen – sie beendet die Bedingung wirklich, und der Rollladen fuhr sofort auf.

Dafür gibt es im Bereich **Beschattung halten** (0–120 Minuten). So lange bleibt die Beschattung stehen, auch wenn die Bedingung nicht mehr gilt. Kommt die Sonne vorher zurück, beginnt die Zeit beim nächsten Mal von vorn.

Zwei Dinge bleiben bewusst sofort:

- **Das Beschatten selbst.** Wenn die Sonne aufs Fenster trifft, soll der Rollladen nicht erst eine Stunde warten.
- **Das Ende des Tages.** Sinkt die Sonne unter den eingestellten Höhenwinkel, ist die Beschattung vorbei – dann übernimmt der normale Abendplan ohne Verzögerung.

`0` behält das bisherige Verhalten.

## Beschattung allein über Helligkeitssensoren

Wer rund ums Haus Helligkeitssensoren verteilt hat, braucht Höhenwinkel und Himmelsrichtung nicht – der Sensor weiß bereits, ob die Sonne aufs Fenster scheint. Dafür ist keine eigene Betriebsart nötig:

1. Im **Bereich** den Sonnenschutz aktivieren
2. **Himmelsrichtung ausschalten** (Haken raus) – dann wird der Azimut nicht geprüft
3. **„Sonnenhöhe prüfen" ausschalten** (Haken raus) – dann spielt der Höhenwinkel keine Rolle mehr
4. Den Helligkeitssensor als **Zusatzbedingung** eintragen, mit Ein- und Ausschaltschwelle

Damit entscheidet allein die Helligkeit. Die zwei Schwellen sind hier wichtiger als sonst: Sie verhindern, dass eine durchziehende Wolke die Beschattung sofort wieder aufhebt.

Weil die Bedingungen **pro Rollladen** überschrieben werden können, bekommt jedes Fenster seinen eigenen Sensor, während der Rest der Einstellungen im Bereich stehen bleibt.

## Automatisch lüften

Lüften war bisher nur von Hand möglich – über den Knopf im Dashboard oder den Dienst. Im **Bereich** lässt sich unter *Automatisches Lüften* jetzt festlegen, wann es von selbst passieren soll:

1. **Automatisch lüften** aktivieren
2. Bis zu zwei Bedingungen angeben, die **beide** erfüllt sein müssen – etwa ein Anwesenheitssensor auf „an" und eine Raumtemperatur über 24 °C

Sind alle Bedingungen erfüllt, fahren die Rollläden des Bereichs auf ihre **Lüftungsposition** (dieselbe wie bei gekipptem Fenster). Fällt eine Bedingung weg, fahren sie dorthin zurück, wo sie vorher standen – nicht auf „offen", was nachts falsch wäre.

Die Rangfolge, falls mehreres zugleich zutrifft:

| Vorrang | Grund |
|---|---|
| 1. Fensterkontakt | reagiert darauf, was jemand tatsächlich am Fenster getan hat |
| 2. Beschattung | Hitze geht vor |
| 3. Automatisches Lüften | fährt nur Rollläden an, die sonst stillstehen |

Ohne eingetragene Bedingung passiert nichts. Hauptschalter, Bereichs- und Rollladenautomatik gelten wie überall; wird der Bereich abgeschaltet, während gelüftet wird, fährt der Rollladen noch zurück, statt halb offen stehen zu bleiben.

## Frostschutz oder Frostsperre?

Zwei getrennte Funktionen, die sich nicht gegenseitig brauchen:

| | Frostschutz beim Schließen | Frostsperre |
| --- | --- | --- |
| Wo eingestellt | Bedingung im **Bereich**, Frostschutz-Position am Rollladen unter *Positionen* | Sensor unter **Einstellungen**, Haken am Rollladen unter *Verriegelungen* |
| Was passiert | Abends schließt der Rollladen nur bis zur Frostschutz-Position, morgens öffnet er optional nur bis zu einer eigenen, sonst fährt alles wie geplant | Der Rollladen fährt gar nicht mehr automatisch, optional einmal auf eine Position |
| Wofür | Lamellen sollen nicht am Rahmen festfrieren | Eis oder Schnee: der Antrieb soll gar nicht laufen |

Wer nur eine davon will, lässt die andere leer. Bei einem Temperatursensor fragen beide immer „kälter als"; den Haken „Bedeutung umkehren" gibt es dort deshalb nicht, nur bei Binärsensoren und Zustandslisten.

## Frostschutz

Bei Frost kann ein ganz geschlossener Rollladen am Rahmen festfrieren. Damit das nicht passiert, bleibt ein Spalt offen:

1. Im **Bereich** unter *Frostschutz beim Schließen* eine Bedingung hinterlegen – naheliegend ist der Sensor **Vorhersage Tiefsttemperatur**, den Shutter Pilot selbst bereitstellt, sobald eine Wetter-Entität eingetragen ist
2. Bei den betreffenden **Rollläden** eine Frostposition setzen, z. B. 10 %

Anders als bei allen übrigen Bedingungen wird hier **nach unten** verglichen: Der Frostschutz greift *unter* dem ersten Wert und bleibt aktiv, bis der zweite überschritten ist. Die Hysterese verhindert, dass er um den Gefrierpunkt herum ständig ein- und ausschaltet.

Frostschutz gewinnt gegen das abweichende Schließen – Schutz geht vor Komfort. Beides wirkt im Zeit-, Sonnen- und Helligkeitsmodus. Ein Rollladen ohne gesetzte Frostposition schließt unverändert ganz, selbst wenn die Bedingung des Bereichs erfüllt ist.

**Frostschutz beim Öffnen:** Oben kann ein Rollladen genauso festfrieren, etwa eine bodentiefe Terrassentür, die bei Schnee ganz im Kasten steckt. Mit dem Haken **Frostschutz-Position beim Öffnen hinterlegen** am Rollladen fährt er bei Frost morgens nur bis zu dieser Position, z. B. 85 %, statt ganz hoch. Es gilt dieselbe Bedingung wie beim Schließen, und zwar die des Bereichs, der den Rollladen **hochfährt**. Das wirkt bei der Morgenfahrt im Zeit-, Sonnen- und Helligkeitsmodus, beim Nachholen nach dem Sichtschutz und bei der Freigabe am Ende der Beschattung. Die zweite Öffnungsstufe und der Insektenschutz warten, solange es friert. Endet der Frost tagsüber, bleibt der Rollladen auf seiner Position bis zur nächsten Fahrt.

## Frostsperre

Der Frostschutz oben kürzt nur die Abendfahrt. Wer bei Frost **gar nicht fahren** will – eingefrorene Lamellen, vereiste Führungsschienen, Schnee auf den Lamellen – nutzt die **Frostsperre**:

1. Unter **Einstellungen → Frostsperre für Rollläden** den Außentemperatursensor eintragen und die zwei Schwellen setzen, z. B. *Sperren unter 2 °C, freigeben über 4 °C*. Ein ausgefallener Sensor sperrt nie, sonst legt ein leerer Akku das Haus für den ganzen Winter still.
2. Am **Rollladen** den Haken **Frostsperre für diesen Rollladen** setzen. Optional eine **Position bei Frost** (und Lamellen), die er beim Einsetzen des Frosts anfährt; ohne Position bleibt er einfach stehen.

Solange gesperrt ist, fährt der Rollladen **keine automatische Fahrt**: weder Zeitplan noch Beschattung, Lüften, Fensterkontakt, Sichtschutz, zweite Öffnungs- oder Schließstufe, Insektenschutz oder Referenzfahrt. Einzige Ausnahme ist die Position bei Frost, die beim Einsetzen des Frosts einmal angefahren wird. **Von Hand** (Dashboard-Knöpfe, Dienste, am Antrieb) geht immer alles.

Mit **Nach dem Frost nachholen** (Vorgabe an) fährt der Rollladen nach der Freigabe dorthin, wo der Zeitplan ihn jetzt haben will, etwa morgens offen. Wurde er in der Zwischenzeit von Hand gefahren, bleibt er stehen; bei offenem Fenster oder ausgeschalteter Automatik wird ebenfalls nichts nachgeholt. Die Frostposition wird nicht auf ein offenes Fenster gefahren, nicht über den Sichtschutz und nicht gegen den Windschutz; die Sperre gilt trotzdem. Die Frostfahrt selbst respektiert den Hauptschalter und die Automatik-Schalter: ist die Automatik aus, hält die Sperre nur still und fährt nicht. Die Sperre übersteht einen Neustart und ein Neuladen der Integration, es wird also nichts doppelt gefahren. Fällt der Sensor mitten im Frost aus, beendet das eine laufende Sperre nicht.

## Einbruchschutz

Ist die **Haustür abgeschlossen** und draußen **dunkel**, schließen ausgewählte Rollläden schon vor der normalen Schließzeit – gedacht für Terrassentür, bodentiefe Fenster und alles, was man vom Garten aus erreicht.

**Fürs ganze Haus** (Einstellungen → Einbruchschutz):

| Einstellung | Bedeutung |
| --- | --- |
| Türschloss | `lock`, Alarmanlage („scharf" zählt als abgeschlossen), Schalter oder Binärsensor. Ohne Eintrag ist die Funktion aus |
| Gilt ab Sonnenhöhe unter | Vorgabe 0° (Sonnenuntergang), −6° ist das Ende der Dämmerung |
| Wartezeit | Vorgabe 2 Minuten, in beide Richtungen: Kurzes Ab- und Aufschließen löst nichts aus, Heimkommen und wieder Abschließen auch nicht |
| Zusatzbedingung 1 und 2 | optional, zum Beispiel Anwesenheit oder Licht. Alle müssen erfüllt sein |
| Morgens mit der Hochfahrt enden | Vorgabe aus. An: Der Rollladen öffnet zur geplanten Hochfahrt seines Bereichs (auch „Hoch spätestens“), selbst wenn es noch dunkel und abgeschlossen ist. Bis mittags beginnt der Schutz für ihn nicht neu, am Abend wieder |

**Je Rollladen** (Abschnitt Einbruchschutz): der Haken **Beim Einbruchschutz schließen**, dazu Position und Lamellen (Vorgabe 0 %).

- **Offenes oder gekipptes Fenster:** Der Rollladen wartet, bis es zu ist und die Wartezeit lang zu bleibt. Dafür braucht er einen Fensterkontakt. **Ohne Kontakt schließt er auch, wenn jemand draußen steht** – das Formular warnt davor. Ein geschlossener Kontakt sagt allerdings nicht, ob noch jemand auf der Terrasse ist.
- **Solange der Schutz gilt,** warten Hochfahrt, Sonnenschutz und Lüften. Die Abendfahrt läuft, bleibt aber auf der Einbruchschutz-Position: Ein Frost-, Lauabend- oder Adventsspalt kommt erst danach.
- **Er endet jeden Morgen von selbst,** sobald die Sonne über der eingestellten Höhe steht – auch wenn noch abgeschlossen ist – und beginnt am Abend neu. Die Rollläden bleiben also nicht tagelang unten.
- **Endet er** (aufgeschlossen oder Tageslicht), wird eine verpasste Hochfahrt nachgeholt, sonst geht es zurück auf die vorherige Position. Nach der Abendfahrt bleibt der Rollladen unten. Wer morgens im Dunkeln hochfahren lässt, setzt den Haken **Morgens mit der Hochfahrt enden** oder schließt dafür auf – sonst fährt der Rollladen erst bei Tageslicht.
- **Vorrang:** Einbruchschutz vor Sichtschutz. Notfallöffnung, Windschutz, Frostsperre, Sperr-Entität und ausgeschaltete Automatik halten auch ihn an. Eine Handfahrt bleibt stehen.
- **Meldet sich das Schloss nicht,** bleibt alles, wie es ist; das Tageslicht beendet den Schutz trotzdem. Ein Neustart ändert nichts.

## Notfallöffnung

Ein Rauchmelder schlägt an, und die Rollläden müssen offen sein – egal, was Zeitplan, Beschattung oder Fensterkontakt sagen. Die Notfallöffnung fährt sie auf und verhindert, dass die Automatik sie wieder zufährt.

**Was passiert.** Sobald eine der Auslöser-Entitäten `on` meldet, fahren alle Rollläden sofort ganz auf – auch ein von Hand zugefahrener –, die Lamellen stehen auf ihrem offenen Winkel. „Ganz auf“ ist das offene Ende der eigenen Skala des Rollladens (100 %, bzw. 0 %, wo *offen* kleiner als *geschlossen* eingestellt ist), nicht seine eingestellte Öffnungsposition, die ein bewusster Wert wie 80 % sein kann. Solange die Notfallöffnung ansteht, machen die Rollläden **keine automatische Fahrt**: kein Zeitplan, keine Beschattung, keine Helligkeit, kein Lüften, kein Fensterkontakt, kein Sichtschutz, keine zweite Stufe, kein Insektenschutz, keine Referenzfahrt und keine Wiederholung der Fahrtkontrolle. Fahrten **von Hand** (Dashboard, Gruppendienste wie `close_group`, am Motor) funktionieren weiter und werden nicht rückgängig gemacht; `resume_automation` und `reference_run` lassen die angehaltenen Rollläden aus. Markisen und Dachfenster nehmen nicht teil: Eine Markise soll im Brandfall nicht ausfahren, und ein Dachfenster ruht geschlossen.

**Einrichtung.** Unter **Einstellungen → Notfallöffnung** eine oder mehrere Auslöser-Entitäten wählen (`binary_sensor`, `input_boolean` oder `switch`). Als ausgelöst gilt eine Entität, wenn sie `on` meldet; ein Melder, der `unavailable` oder `unknown` ist, löst nichts aus. *Notfallöffnung jetzt testen* an derselben Stelle öffnet wirklich alles – danach quittieren.

**Quittieren.** Die Notfallöffnung ist gespeichert: Sie bleibt bestehen, wenn der Melder wieder rückgesetzt ist, und überlebt einen Neustart und ein Neuladen der Integration. Sie endet erst mit dem Quittieren:

- **Von Hand**, immer möglich: den Schalter `switch.shutter_pilot_notfalloffnung_ausgelost` (*Notfallöffnung ausgelöst*) ausschalten, den Button `button.shutter_pilot_notfalloffnung_quittieren` drücken, im roten Banner des Panels *Quittieren* nehmen oder den Dienst `shutter_pilot.emergency_reset` aufrufen. Schalter und Button sind global und können auf jedes Dashboard. Solange ein Melder noch meldet, wird das Quittieren abgelehnt – das Panel fragt vorher nach, der Dienst kennt `force: true`.
- **Automatisch**, mit dem Haken **Automatisch quittieren** in den Einstellungen (Vorgabe aus): sobald alle Auslöser wieder „aus“ melden. Ein ausgefallener Melder zählt nicht als zurückgesetzt. Das gilt nur, wenn Melder die Notfallöffnung ausgelöst haben – eine von Hand gestartete (Dienst, Schalter, Panel) wird auch von Hand quittiert.

Ohne diese Option beendet nichts die Notfallöffnung von selbst: Die Rollläden bleiben offen und die Automatik bleibt angehalten, bis jemand quittiert.

Nach dem Quittieren wird nichts nachgeholt; es gilt die nächste planmäßige Fahrt. Mit dem Haken **Nach dem Quittieren Automatik wieder übernehmen** fahren die Rollläden stattdessen sofort dorthin, wo die Automatik sie jetzt haben will – dasselbe wie `shutter_pilot.resume_automation`.

**Von Hand auslösen.** Mit `shutter_pilot.emergency_open`, durch Einschalten des Schalters oder mit *Notfallöffnung jetzt testen* im Panel. Ein erneuter Aufruf öffnet noch einmal, etwa nachdem ein Rollladen von Hand zugefahren wurde; ein zweiter Melder, der anschlägt, während sie steht, tut das nicht.

**Einen Rollladen ausnehmen.** Am Rollladen im Abschnitt **Verriegelungen** den Haken **Notfallöffnung ignorieren** setzen (Vorgabe aus). Dieser Rollladen folgt weiter seiner Automatik.

**Zuverlässigkeit.** Nach 20 Sekunden prüft Shutter Pilot jeden Rollladen und wiederholt den Befehl, bis zu dreimal, für die, die nicht angekommen sind. Das hängt nicht an der Fahrtkontrolle, die standardmäßig aus ist. Ein Rollladen, der nach dem Öffnen von Hand zugefahren wurde, bleibt unangetastet. Hat einer danach noch immer nicht geöffnet, nennt ihn `failed_covers` im Event. Wird beim Start eine bestehende Notfallöffnung gefunden, öffnet sie noch einmal alles, weil ein Rollladen beim ersten Mal offline gewesen sein kann; ist der Alarm dann vorbei und *Automatisch quittieren* an, wird stattdessen quittiert.

Das ersetzt keine zertifizierte Brandschutzlösung. Wo Rollläden zum Fluchtweg gehören, bleibt ein Hardware-Kontakt am Motor die verlässlichere Ergänzung.

## Geplant

Wünsche, die nachvollziehbar sind, aber (noch) keinen Code haben – gebündelt
hier statt verstreut über Issues und Forum, damit sie nicht zwischen echten
Fehlermeldungen untergehen. Ein 👍 auf dem verlinkten Issue hilft bei der
Priorisierung mehr als ein neuer Kommentar.

- **Fahrzeit-Simulation für Antriebe ohne Positionsrückmeldung** (z. B.
  Jarolift-Controller): statt nur `open_cover`/`close_cover` als Rückfall
  eine Zwischenposition über die konfigurierte Fahrzeit annähern.
  [#11](https://github.com/fschubi/shutter_pilot/issues/11)

## Unterstützt mich

Shutter Pilot entsteht in meiner Freizeit und ist und bleibt kostenlos und quelloffen. Wenn dir die Integration den Alltag erleichtert und du dich erkenntlich zeigen möchtest, freue ich mich über einen Kaffee:

<a href="https://paypal.me/fschubi">
  <img src="https://img.shields.io/badge/PayPal-Spenden-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="Über PayPal spenden" />
</a>

Genauso hilfreich und völlig kostenlos: einen ⭐ hierlassen, einen [Fehler melden](https://github.com/fschubi/shutter_pilot/issues) oder eine Übersetzung beisteuern.

## Mindestanforderungen

- Home Assistant **2024.6.0** oder neuer

## Lizenz

MIT – siehe die [LICENSE](LICENSE) Datei für Details.

### Lamellen von Hand verstellt

Mit dem Haken **Handverstellung der Lamellen erkennen** zählt bei einem Raffstore eine reine Winkeländerung (Höhe unverändert) wie eine Handfahrt: wartende Nachholfahrten und der Fensterzyklus werden verworfen, und die Übersteuerungs-Einstellung des Bereichs gilt. Die Nachmeldung der eigenen Fahrt (innerhalb von 8 %), ein fahrender Antrieb und die ersten 15 s nach einer Höhenänderung werden ignoriert, weil manche Aktoren dort kurz falsche Winkel melden. Vorgabe aus.

Im Dashboard hat jeder Raffstore mit Lamellen neben Auf, Stopp und Ab zwei **Lamellen-Knöpfe** (−10 % / +10 %). Wie die anderen Zeilenknöpfe zählen sie als Handfahrt.

### Beschattungsstufen

Über der normalen Beschattung kann ein Bereich bis zu **drei weitere Stufen** definieren, jede mit eigener Bedingung (Binärsensor, Zahl mit Ein-/Ausschaltschwelle oder Textzustand – z. B. Helligkeit 2.000 / 4.000 / 6.000 lx). Position und Lamellenwinkel je Stufe stellst du am Rollladen ein (oder „unverändert"). Die **höchste zutreffende Stufe gewinnt**, auch gegen die zweite Beschattungsposition. Eine **Haltezeit der Stufen** (0–120 min, Vorgabe 0) hält eine höhere Stufe nach Wegfall ihrer Bedingung, damit eine Wolke den Behang nicht pendeln lässt. Die Haltezeit gilt nur für Messwerte (Helligkeit, Temperatur); eine Stufe hinter einem Schalter oder Textzustand („TV an“) endet sofort. Ein Rollladen ohne Eintrag für eine Stufe überspringt sie.

### Sichtschutz

Seit 2.52.0 übersteht die Ausgangsstellung auch einen Neustart und das Speichern im Panel: Endet der Sichtschutz danach, fährt der Rollladen trotzdem dorthin zurück, wo er vorher stand.

Trage am Rollladen eine **Sichtschutz-Entität** ein (Badbelegung, Licht, Schalter oder Binärsensor). Solange sie „an“ ist – oder „aus“, wenn du *Bedeutung umkehren* setzt –, steht der Rollladen auf seiner eigenen **Sichtschutz-Position** mit eigenen Lamellen (oder „unverändert“). Das hat Vorrang vor Morgenfahrt, Beschattung und Lüften; das Zufahren am Abend läuft weiter – dabei fährt die Höhe, die Lamellen bleiben auf der Sichtschutz-Stellung und bekommen den Winkel des Schließens erst, wenn der Sichtschutz endet. Endet der Sichtschutz, fährt der Rollladen auf die vorherige Höhe zurück oder holt eine zurückgehaltene Morgenfahrt nach, außer er wurde inzwischen von Hand bewegt oder die Abendfahrt, ein Dienst oder das Ende der Frostsperre haben ihn gefahren – dann bleibt er, wie er ist, auch wenn Sichtschutz und „geschlossen“ dieselbe Höhe haben. Wartet die Abendfahrt noch auf ein offenes Fenster, gilt die Rückfahrt wie gewohnt. Ohne Entität ändert sich nichts.

**Zweite Sichtschutz-Stufe:** Mit einer **zweiten Sichtschutz-Entität** und eigener Position und eigenen Lamellen gibt es eine stärkere Stufe, z. B. im Bad: Licht an dreht nur die Lamellen zu (Höhe unverändert), Baden oder Duschen fährt den Raffstore ganz herunter. Die zweite hat Vorrang, auch vor der Sonnen-Stellung. Geht sie aus und die erste ist noch an, gilt wieder die erste samt der ursprünglichen Höhe. Schaltest du sie erst nach der Abendfahrt oder einer Handfahrt ein, fährt sie trotzdem und danach dorthin zurück, wo der Rollladen davor stand. Sie funktioniert auch ohne erste Entität.

**Zweite Stellung, wenn die Sonne vor dem Fenster steht:** mit dem Haken nimmt der Sichtschutz eine eigene Position und eigene Lamellen, solange die Sonne vor dem Fenster steht (Sonnenhöhe und Himmelsrichtung der Beschattung des Bereichs), z. B. Lamellen 50 beim Fernsehen, bei Blendung auf dem Bildschirm ganz zu. Scheint die Sonne nicht mehr, wechselt er zurück.

**Blendschutz am Fernseher:** Als Sichtschutz-Entität geht auch ein Fernseher (`media_player`); Abspielen, Pause und Leerlauf zählen als „an“. Soll der Rollladen nur bei Blendung fahren, setze die zweite Stellung bei Sonne und lass die Sichtschutz-Höhe „unverändert“ – das geht in diesem Fall auch ohne Lamellen. Dann bleibt der Rollladen beim Fernsehen stehen, fährt auf die Position bei Sonne, sobald die Sonne vor dem Fenster steht, und danach wieder zurück.

### Beschattung nach einer Handfahrt pausieren

Mit dem Haken **Nach einer Handfahrt pausieren** im Bereich (Sonnenschutz) lässt die Beschattung einen Rollladen in Ruhe, nachdem du Höhe oder Lamellen von Hand verstellt hast, solange die Sonne vor dem Fenster steht. Die Pause endet, wenn die Sonne das Fenster verlässt (Himmelsrichtung, Sonnenhöhe, Zeitraum, Zeitfenster); eine wegfallende Bedingung wie eine Wolke beendet sie nicht. Optional mit Höchstdauer in Minuten. Die Abendfahrt kommt trotzdem.

### Zweite Öffnungsstufe

Mit dem Haken **Zweite Öffnungsstufe** am Rollladen teilst du den Morgen in zwei Schritte: Die normale Hochfahrt bleibt wie eingestellt (zum Beispiel nur die Lamellen, Höhe unverändert), und ab der eingetragenen Uhrzeit – und solange eine optionale Bedingungs-Entität „an“ meldet, etwa jemand zu Hause und schönes Wetter – fährt der Rollladen einmal am Tag in die zweite Stellung. Sie vollendet nur eine Morgenfahrt, die wirklich stattfand, und lässt den Rollladen nach einer Handfahrt am selben Tag, bei offenem Fenster, aktivem Sichtschutz oder während der Beschattung in Ruhe.

### Zweite Schließstufe

Das Gegenstück für den Abend: Mit dem Haken **Zweite Schließstufe** bleibt die normale Abendfahrt wie eingestellt (zum Beispiel Höhe 0, Lamellen 80, damit noch etwas Licht hereinkommt), und später fährt der Rollladen einmal je Nacht in eine zweite Stellung (zum Beispiel Lamellen 60). Wann, bestimmen bis zu drei Auslöser, und was gesetzt ist, muss alles zutreffen:

| Auslöser | Beispiel |
| --- | --- |
| Helligkeitssensor, höchstens N lx, so lange dunkel | 5 Minuten bei höchstens 1 lx |
| Frühestens ab einer Uhrzeit | 23:00 (auch nach Mitternacht, z. B. 00:30) |
| Bedingungs-Entität „an“ | Nachtmodus, niemand mehr wach |

Ist keiner gesetzt, fährt die Stufe nie. Ist es bei der Abendfahrt schon lange genug dunkel, folgt sie direkt danach. Sie vollendet nur eine Abendfahrt, die wirklich auf die normale Schließposition gefahren ist – am lauen Abend oder bei Frost bleibt der Rollladen auf seiner Teilposition – und lässt ihn nach einer Handfahrt seit der Abendfahrt, bei offenem Fenster oder offener Tür, aktivem Sichtschutz, Sperre oder ausgeschalteter Automatik in Ruhe. Die Morgenfahrt setzt sie für die nächste Nacht zurück.

### Insektenschutz

Wespen nisten gern in Raffstore-Kästen, die lange nicht ganz hochfahren, etwa weil der Behang den ganzen Sommer in der Beschattung steht. Mit dem Haken **Insektenschutz** fährt der Rollladen einmal am Tag kurz bis zum oberen Anschlag und gleich wieder dorthin zurück, wo er stand, Lamellen eingeschlossen. Das gilt auch aus der Beschattung heraus.

| Einstellung | Vorgabe | Wofür |
| --- | --- | --- |
| Zeitfenster | 11:00–16:00 | wann die Fahrt kommen darf |
| Temperatursensor + „erst ab“ | leer, 15 °C | nur in der Wespensaison, nie bei Frost |
| Bedingung | leer | z. B. niemand zu Hause, damit sie niemanden stört. Gefahren wird, wenn sie „an“ ist; mit *Bedeutung umkehren*, wenn sie „aus“ ist (z. B. ein Helfer „nicht hochfahren“) |

Der Insektenschutz entfällt an einem Tag, an dem der Rollladen ohnehin ganz oben war. Er wartet bei offenem Fenster, aktivem Sichtschutz, einer Sperre, Sturm, Frostsperre, der Frostschutz-Position beim Öffnen oder ausgeschalteter Automatik und kommt dann später im Zeitfenster. Bei umgekehrter Skala (offen = 0) fährt er Richtung 0. Ein toter Sensor hält ihn zurück.

### Referenzfahrt

Mit dem Haken **Referenzfahrt** fährt ein Raffstore im eingestellten Abstand (Vorgabe 30 Tage) zur eingestellten Uhrzeit (Vorgabe 03:00) einmal auf seine konfigurierte *auf*-Position, dann auf *zu* und zurück auf die vorherige Höhe samt Lamellenwinkel. Das setzt die Zählung eines Motors zurück, der über die Laufzeit positioniert wird. Der Lauf wartet auf jede Position und wird übersprungen (und am nächsten Tag wiederholt), wenn Automatik aus ist oder der Rollladen gesperrt ist, bei Sturm, Sichtschutz oder offenem Fenster. Der erste Lauf kommt einen Abstand nach dem Einschalten. Der Dienst `shutter_pilot.reference_run` startet ihn für einen genannten Rollladen sofort.

Die Uhrzeit ist einstellbar (nachts hört man den Lauf im Schlafzimmer, mittags geht genauso). Optional ein **Wochentag** (fährt am ersten solchen Tag, nachdem der Abstand um ist) oder ein **Tag im Monat** (einmal im Monat an diesem Tag, 31 = letzter Tag; der Abstand gilt dann nicht). **Bis zu den echten Endanschlägen fahren** fährt ganz nach oben (100 %) und ganz nach unten (0 %) statt zu den eigenen „auf“- und „zu“-Positionen, bei umgekehrter Skala andersherum.
