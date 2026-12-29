# Changelog

Alle wichtigen Änderungen an Shutter Pilot werden in dieser Datei dokumentiert.

Das Format basiert auf [Keep a Changelog](https://keepachangelog.com/de/1.1.0/).

## [2.58.0]

### Neu
- **„Fährt“ als erstes Wort einer Karte** (Linos, simon42 #327): Der Status-Sensor hat das Attribut
  `display` (`moving` während einer Fahrt, sonst wie `mostly`), der Hinweis-Sensor das Attribut
  `context` (wichtigster Hinweis ohne die Fahrt). Zustände und vorhandene Attribute bleiben unverändert.

## [2.57.0]

### Neu
- **Einbruchschutz endet mit der Hochfahrt** (CDSystem1283, simon42 #326): optionaler Haken. Der
  Rollladen öffnet dann zur geplanten Zeit, auch „Hoch spätestens“, selbst wenn es noch dunkel und
  abgeschlossen ist. Am Abend gilt der Schutz wieder.
- **Sonnenhöhe von −90° bis +90°** (CDSystem1283), per Schieber, als Zahl oder über die Begriffe.

### Geändert
- Steigt die Sonne nicht so hoch wie eingestellt (abends: sinkt sie nicht so tief), gilt „spätestens“
  statt Sonnenauf-/-untergang. 90° beim Hochfahren heißt damit „nur nach Uhrzeit“. Ohne „spätestens“
  bleibt es wie bisher. Betrifft auch −18° an Sommerabenden, wenn „Runter spätestens“ gesetzt ist.

## [2.56.0]

### Neu
- **Dämmerung mit Namen** (elektrikpe2, simon42 #323): beim Fahren nach Sonnenhöhe setzen Knöpfe die
  gängigen Werte – Goldene Stunde, Sonne am Horizont, bürgerliche, nautische, astronomische Dämmerung.
- **Entität bestimmt die Adventszeit** (elektrikpe2): optional statt Beginn und Ende. Schalter, Sensor
  oder Kalender, oder ein Textsensor, der Advent oder Weihnachten meldet. Ist sie nicht lesbar, gilt
  das Datum. Ohne Entität bleibt alles wie bisher.

### Behoben
- **EnOcean-Fenstergriffe** (wendy2702, simon42 #324): Home Assistant meldet „gekippt“ dort als `tilt`.
  Das galt als geschlossen – der Rollladen fuhr beim Kippen hoch und gleich wieder zurück, und eine
  Abendfahrt nahm keine Rücksicht auf das gekippte Fenster.

## [2.55.0]

### Neu
- **Hinweis-Sensor** (Linos, simon42 #318): zeigt fürs Dashboard das Wichtigste neben offen und
  geschlossen – Notfallöffnung, Störung, Fahrt, Einbruchschutz, Beschattung oder Teilöffnung – und
  nennt in `detail` die Bereiche oder Rollläden.
- **Statussensor übersetzt**: „Geöffnet“, „Geschlossen“, „Teilweise geöffnet“. Die Werte für
  Automationen bleiben `open` / `closed` / `partial`. Neues Attribut `mostly` für die Mehrheit. Er
  reagiert jetzt sofort auf Fahrten statt einmal pro Minute.
- **„Noch nicht schließen“ bis zur Uhrzeit aus dem Zeitplan** (CDSystem1283, simon42 #319): im
  Sonnen- und Helligkeitsmodus gilt auf Wunsch „Runter spätestens“, getrennt für Woche und Wochenende.
- **Eigener Sondertage-Sensor für den Abend** (CDSystem1283), etwa „Arbeitstag morgen“.

### Behoben
- Der Statussensor gibt `windows_open` und `windows_closed` jetzt aus; die Anleitung nannte sie schon.

### Geändert
- Der Text zum Einbruchschutz sagt gleich vorn, dass der Schutz jeden Morgen bei Tageslicht endet.

## [2.54.0]

### Neu
- **Einbruchschutz** (Olli/octek0815, simon42 #313). Ist die Haustür abgeschlossen und draußen
  dunkel, schließen ausgewählte Rollläden schon vor der normalen Schließzeit. Schloss, Sonnenhöhe,
  Wartezeit und bis zu zwei Zusatzbedingungen (Anwesenheit, Licht) stehen unter Einstellungen, am
  Rollladen genügt ein Haken mit eigener Position. Kurzes Ab- und Aufschließen löst nichts aus, bei
  offenem oder gekipptem Fenster wartet der Rollladen. Hochfahrt, Sonnenschutz und Lüften ruhen
  solange, eine verpasste Hochfahrt wird nachgeholt. Übersteht einen Neustart. Vorgabe aus.
- Beide Assistenten fragen danach, der Export nennt einen aktiven Einbruchschutz.

## [2.53.1]

### Behoben
- **Das Bereichsformular zeigt die Uhrzeit, die wirklich gilt** (Christian, simon42 #312). War eine
  Uhrzeit nie gespeichert worden, stand im Formular immer 07:00, auch wenn Shutter Pilot mit einem
  anderen Wert arbeitete. Bei „Spätestens hochfahren um" waren das 09:00: Der Bereich fuhr um 7 Uhr
  nicht hoch, obwohl 07:00 im Feld stand. Betroffen waren auch „Spätestens runterfahren um" (gilt:
  18:00), die Zeitfenster im Helligkeitsmodus (gilt: ganztägig) und die Uhrzeiten im Zeitmodus.
  Formular, Assistent und Übersichtskarte zeigen jetzt denselben Wert, nach dem gefahren wird.
- Wer „Spätestens hochfahren" oder „Spätestens runterfahren" einschaltet, bekommt die angezeigte
  Uhrzeit jetzt auch gespeichert.

An den Fahrten selbst ändert sich nichts. Wer dort bisher 07:00 gelesen, aber nie eingestellt hat,
sieht jetzt 09:00 und stellt die gewünschte Zeit einmal ein.

## [2.53.0]

### Neu
- **Hilfe hinter einem Fragezeichen** (Tristan, smarthome #206). In den Formularen stehen die
  Erklärungen nicht mehr dauerhaft unter den Feldern, sondern hinter einem Fragezeichen direkt an
  der Beschriftung. Ein Klick klappt den Text genau unter dieser Einstellung auf, ein zweiter wieder
  zu. Warnungen, gemeldete Sensorwerte und die Einleitung eines Abschnitts bleiben sichtbar, die
  Assistenten erklären weiterhin ohne Klick.

### Geändert
- **Kein Offset-Hinweis, wenn eine Zeitgrenze die Fahrt bestimmt** (Tristan, smarthome #206). Bei
  Sonnenaufgang 08:23 und „spätestens 08:00“ stand „Offset: +15 min → Hoch-Fahrt um 08:00“. Jetzt
  steht dort nur noch die Fahrzeit und die Grenze, die gilt.

### Behoben
- **Fenster-Hilfetexte passen zum eingerichteten Kontakt** (Tristan, smarthome #206). Der Text zu
  *Nachholen* verwies auf einen „nächsten Haken“, den es erst nach dem Setzen gibt. Die beiden
  Verzögerungen sprachen vom Drehen des Griffs von „gekippt“ auf „offen“, auch wenn der Kontakt gar
  kein „gekippt“ kennt; dort steht jetzt, was sie an einem solchen Kontakt bewirken.
- **Verzögerung beim Schließen** zeigte 0 s, wenn nichts gespeichert war. Gefahren wurde mit der
  Vorgabe 5 s, und die steht jetzt auch da.

## [2.52.1]

### Behoben
- **Zweite Öffnungsstufe nach einem Neustart am Abend** (Claus, simon42 #309). Ein Raffstore,
  der offen und zu auf derselben Höhe steht und sich nur in den Lamellen unterscheidet, galt nach
  der Wiederherstellung beim Start als „oben“. Der Merker „Stufe 2 heute gefahren“ lag außerdem
  nur im Speicher. Zusammen fuhr der Raffstore kurz nach dem Neustart mitten am Abend auf die
  zweite Stufe. Jetzt entscheiden bei gleicher Höhe die Lamellen (ohne lesbaren Winkel wird nichts
  geraten), und die zweite Stufe merkt sich den Tag auf der Platte.
- **Ein Wiederherstellungsbefehl je Rollladen** (Claus, simon42 #309). Nach dem Start bekam jeder
  Rollladen, dessen Position nicht stimmte, denselben Befehl bis zu viermal, weil KNX-Aktoren die
  neue Position erst nach dem Fahren melden. Wiederholt wird nur noch für Rollläden, die beim Start
  noch nicht erreichbar waren, oder wenn der Befehl nicht angekommen ist.

## [2.52.0]

### Neu
- **Pause nach einer Handfahrt, danach nachholen** (octek0815, simon42 #289). Neue Auswahl unter
  *Manuelle Position* am Bereich: Nach einer Handfahrt lässt die Automatik diesen Rollladen eine
  feste Zeit in Ruhe (5–720 Minuten, Vorgabe 120) – Zeitplan, Helligkeit, Beschattung und Lüften,
  in beide Richtungen. Danach übernimmt sie wieder und holt eine ausgefallene Fahrt nach, wenn sie
  noch passt. Wind-, Regen- und Frostschutz, Notfallöffnung, Sichtschutz und Fensterkontakt laufen
  weiter. Die Pause übersteht einen Neustart; das Dashboard zeigt je Rollladen, bis wann sie gilt,
  der Export ebenso. Auch im Bereich-Assistenten.

### Geändert
- **Gruppenknöpfe laufen in Home Assistant statt im Browser** (mameier1234, GitHub #38). Die
  Knöpfe im Dashboard zählten die Verzögerung zwischen den Rollläden im Browser-Tab: Schlief das
  Tablet ein oder wurde die Seite geschlossen, fuhren nur die ersten. Jetzt genügt der Klick. Ein
  zweiter Klick ersetzt die laufende Abfolge, statt eine zweite daneben zu starten, *Stop* erreicht
  auch die noch wartenden Rollläden, und unter den Knöpfen steht, wie viele noch warten. Auch der
  Dienst `stop_group` beendet eine laufende Gruppenfahrt. Aussperr- und Wetterschutz werden im
  Augenblick der Fahrt geprüft, nicht beim Klick. Die Rechte je Rollladen prüft weiterhin Home
  Assistant für den angemeldeten Benutzer.

### Behoben
- **Sichtschutz: Lamellen fuhren nach einem Neustart nicht zurück** (Claus, simon42 #300). Wurde
  Home Assistant neu gestartet oder im Panel gespeichert, während der Sichtschutz an war, ging die
  Ausgangsstellung verloren; danach galt die Sichtschutz-Stellung selbst als Ausgangspunkt, und
  auch beim nächsten Mal bewegte sich nichts. Sie wird jetzt gespeichert, samt gehaltener
  Morgenfahrt und dem Winkel einer Abendfahrt. Nach dem Start wartet Shutter Pilot bis zu fünf
  Minuten, bis Sensor und Rollladen sich gemeldet haben.
- Die erste Meldung eines Rollladens nach einem Neustart zählt nicht mehr als Handfahrt, wenn er
  dort steht, wo er vorher stand, oder Shutter Pilot ihn bisher nie gefahren hat.

## [2.51.0]

### Neu
- **Assistenten für Bereiche, Rollläden und Einstellungen** (Tristan, Forum #197; manatarms,
  simon42 #295; bjoerg #122/#144). Statt eines langen Formulars mit vielen Haken geht ein Assistent
  Frage für Frage durch: *Soll der Bereich vor Sonne schützen?*, *Was soll passieren, wenn das
  Fenster geöffnet wird?*, *Abends ist Schließzeit, aber das Fenster ist offen – was dann?* Jede
  Frage erklärt, was sie bewirkt, und sagt, welchen Sensor oder Helfer man dafür braucht.
  - **Bereich:** Steuerung und Zeiten (im Sonnenmodus auch nach Sonnenhöhe und mit Zeitklammern,
    im Helligkeitsmodus mit eigenen Wochenendfenstern), Feiertage, Zufallszeiten, morgens unten
    bleiben, abends warten, Sonnenschutz mit Kompass, Zeitraum und Bedingungen, zweite
    Beschattungsposition und Stufen, laue Abende, Frost, Lüften, Handfahrten, Licht, Adventszeit.
    Beim Bearbeiten stehen die Rollläden des Bereichs in einer Liste, jeder mit eigenem Assistenten.
  - **Rollladen, Markise, Dachfenster:** Art (Fenster, Terrassentür, Raffstore, Rollladen am
    Dachfenster, Markise, Dachfenster mit Motor) mit passenden Startwerten, Positionen mit
    **Probefahrt**, Positionsmeldung, Lamellen, Fensterkontakt mit allen Reaktionen,
    Aussperrschutz, Sonnenschutz (auch Höhe aus einer Entität, zweite Position und Stufen),
    Advent, Sichtschutz und Fernseher mit zweiter Entität, Wind, Referenzfahrt,
    Insektenschutz, Sperren; bei Markisen Ausfahrlänge, Dämmerung und eigener Windsensor.
  - **Einstellungen:** Wettervorhersage, Wind/Regen/Frost, Wind für Raffstores, Frostsperre,
    Notfallöffnung, Fahrtkontrolle, Benachrichtigungen, Befehlsabstand, Ansicht.
- **Nachträglich ändern:** Der ✨-Knopf in jeder Listenzeile öffnet den Assistenten für diesen
  Eintrag – mit einer Übersicht aller Fragen und ihrer aktuellen Antwort. Geändert wird nur, was man
  anfasst; was keine Antwort genau beschreibt, bleibt als **„Eigene Einstellung"** stehen. Vor dem
  Speichern zeigt der Assistent, was sich ändert (alt → neu), was Vorrang hat und wo etwas fehlt.
- **In den Formularen** hat jeder passende Abschnitt einen ✨-Knopf, der nur diesen Abschnitt mit
  dem Assistenten durchgeht. Die Formulare selbst bleiben unverändert.
- Bei jeder gewählten Entität steht, was sie **gerade meldet** – so fällt sofort auf, wenn statt des
  Fenstergriffs ein zweiwertiger Sensor gewählt wurde. Beim Sonnenschutz steht, wo die Sonne gerade
  steht und ob sie im gewählten Bereich liegt.

### Geändert
- Der geführte Einstieg beim ersten Start ist jetzt der Bereich-Assistent. Am Ende wählt man je
  Rollladen eine Art; gespeichert wird wie bisher in einem Zug.

## [2.50.0]

### Neu
- **Noch nicht schließen, solange jemand im Raum ist** (Tristan, Forum #197). Neuer Abschnitt am
  Bereich: Solange eine Bedingung zutrifft – etwa ein Präsenzmelder im Wohnzimmer –, wartet die
  Abendfahrt. Ist die Bedingung eine einstellbare **Nachlaufzeit** lang vorbei (Vorgabe 5 Minuten),
  wird sie nachgeholt, auch nach Mitternacht, aber nicht mehr am Morgen. Gilt für Zeit-, Sonnen- und
  Helligkeitsmodus; die zurückgehaltene Fahrt übersteht einen Neustart. Ein nicht lesbarer Sensor
  hält nichts zurück, Handfahrten und Dienste sind nie betroffen.
- **Spätestens schließen um** (optional, im selben Abschnitt): Zu dieser Uhrzeit schließt der
  Bereich trotzdem, auch wenn die Bedingung noch zutrifft – falls ein Präsenzmelder hängt oder
  jemand auf dem Sofa einschläft. Auch nach Mitternacht möglich (z. B. 00:30); leer heißt keine
  Grenze.
- **Assistent für weitere Bereiche** (Tristan, Forum #197). Der geführte Einstieg erschien bisher
  nur, solange kein Rollladen angelegt war. Jetzt startet ihn der Knopf **Bereich mit Assistent
  anlegen** im Reiter *Bereiche* für jeden weiteren Raum: neuer Bereich, Zeiten, und nur die
  Rollläden, die noch nicht eingerichtet sind.

## [2.49.0]

Ein Paket aus Rückmeldungen von Tristan (TristansSmartesHeim, Forum #197): weniger suchen,
weniger rätseln.

### Neu
- **Blendschutz am Fernseher.** Als Sichtschutz-Entität lässt sich jetzt ein Fernseher
  (`media_player`) wählen; Abspielen, Pause und Leerlauf zählen als „an“. Mit „Zweite Stellung bei
  Sonne“ kann auch ein Rollladen **ohne Lamellen** die Sichtschutz-Höhe auf „unverändert“ stellen:
  Ohne Sonne bleibt er stehen, steht die Sonne vor dem Fenster, fährt er auf die Position bei Sonne
  und danach zurück.
- **Bereich im Entitätsnamen.** Seit Home Assistant 2026.11 heißt ein Gerät oft nur noch
  „Rollladen“. Alle Entitätsauswahlen zeigen deshalb den Bereich davor (z. B. „Büro · Rollladen“),
  und die Suche findet auch nach dem Raum.
- **Einstellungen übernehmen auch für Bereiche.** Ein neuer Bereich kann Modus, Zeiten, Beschattung
  und Bedingungen von einem bestehenden übernehmen; Name, ID und das Licht der Folgeaktion bleiben.

### Geändert
- Bei der Rollladen-, Markisen- und Dachfensterauswahl stehen **schon eingerichtete Geräte nicht mehr
  in der Liste**. Der Name wird aus der Entität vorgeschlagen, solange keiner getippt ist.
- Die **Notfallöffnung** bietet einen schon gewählten Auslöser nicht ein zweites Mal an.
- Die **Empfänger der Benachrichtigungen** sind eine Auswahlliste mit Suche statt eines Hakens je
  Dienst.
- Ohne Fensterkontakt zeigt der Abschnitt **Fenster & Lüftung** keine Fensterzustände, Positionen und
  Haken mehr, sondern einen Hinweis.
- Die Sonnenauf- und -untergangs-Versätze haben einen **Strich bei 0**.
- Verständlichere Texte: „Fensterkontakt fährt den Rollladen“ heißt jetzt „Beim Öffnen des Fensters
  auf die Lüftungsposition fahren“, und der Hinweis zum Nachholen sagt, welcher Haken gemeint ist.

## [2.48.3]

### Behoben
- **Zweite Schließstufe übersteht einen Neustart.** Wurde Home Assistant am Abend neu gestartet
  (oder eine Einstellung gespeichert), kam die zweite Schließstufe in dieser Nacht nicht mehr –
  dieselbe Ursache wie bei der Adventszeit in 2.48.2. Der Abend wird jetzt auf der Platte gemerkt
  und nach dem Start für den laufenden Abend zurückgeholt; liegt der Zeitpunkt der zweiten Stufe
  schon hinter dem Neustart, kommt sie gleich. Eine Handfahrt nach der Abendfahrt beendet die
  zweite Stufe für diese Nacht sofort, auch über einen Neustart hinweg.

## [2.48.2]

### Behoben
- **Adventszeit übersteht einen Neustart** (MartyBr, simon42 #291). Wurde Home Assistant am Abend
  neu gestartet (oder eine Einstellung gespeichert), blieb der Rollladen die ganze Nacht auf der
  Adventsstellung: „heute Abend schon gefahren“ stand nur im Arbeitsspeicher. Der Abend wird jetzt
  zusätzlich auf der Platte gemerkt und nach dem Start für den laufenden Abend zurückgeholt; liegt
  die späte Uhrzeit schon hinter dem Neustart, schließt er gleich. Eine Handfahrt am Abend gilt
  jetzt sofort und damit auch über einen Neustart hinweg.

## [2.48.1]

### Behoben
- **Zweite Schließstufe wartet auf die Adventszeit.** Hatte ein Rollladen beides, griff die zweite
  Stufe schon am Advent-Abend, wenn die Adventsstellung dieselbe Höhe wie „geschlossen“ hat
  (Raffstore unten mit offenen Lamellen) oder die Schließhöhe auf „unverändert“ steht – die
  Lamellen drehten zu, bevor das späte Schließen kam. Jetzt wartet die zweite Stufe, solange die
  Adventszeit den Abend hält, und folgt erst nach dem späten Schließen.

## [2.48.0]

### Neu
- **Adventszeit** (eurofinder, simon42 #286, nach ASC_Adv aus FHEM). Am Bereich, Abschnitt
  *Adventszeit* (Experten-Ansicht): Zeitraum (leer = 1. Advent, jedes Jahr neu berechnet, bis
  06.01.), abends auf die Adventsstellung fahren oder gar nicht fahren, Uhrzeit fürs ganze
  Schließen (Woche und Wochenende getrennt, auch nach Mitternacht) und/oder eine Entität, die
  sofort ganz schließt – umkehrbar für „Lichterkette aus“. Am Rollladen: *Nimmt an der
  Adventszeit teil* und die Adventsstellung (Höhe und Lamellen, je auch „unverändert“).
  Frostschutz geht vor, eine Handfahrt nach der Abendfahrt gilt bis zum Morgen, offenes Fenster,
  Sichtschutz und ausgeschaltete Automatik halten das späte Schließen zurück. Das Dashboard zeigt
  in der Saison 🎄 mit der Uhrzeit. Vorgabe aus, keine Migration.

## [2.47.0]

### Neu
- **Benachrichtigungen aufs Handy** (hamanni, simon42 #285). Unter *Einstellungen →
  Benachrichtigungen* (Experten-Ansicht): Empfänger aus den `notify`-Diensten von Home Assistant
  (Companion App: `notify.mobile_app_…`), je ein Haken für fehlgeschlagene Fahrt, Schutzfahrt bei
  Wind/Regen/Frost, Notfallöffnung und Schutzsensor ohne Wert, dazu eine Ruhezeit und ein
  Testknopf. Höchstens eine Nachricht je Rollladen und Anlass pro Stunde, die Notfallöffnung kommt
  auch in der Ruhezeit. Texte in der Sprache von Home Assistant. Vorgabe aus.
- **`switch.shutter_pilot_benachrichtigungen`** schaltet die Benachrichtigungen, für Dashboards und
  Automationen. Er hat keinen eigenen Zustand, sondern zeigt und schreibt die Einstellung. Der Haken
  im Panel wirkt sofort und wird beim Speichern der Einstellungen nicht mitgeschickt.

## [2.46.2]

### Behoben
- **Speichern eines Rollladens schaltete die Automatik ab** (eurofinder, simon42 #286). Der
  Automatik-Schalter im Dashboard und die Schalter-Entität ändern nur den laufenden Zustand, das
  Häkchen „Automatik aktiv“ im Formular zeigte aber den zuletzt gespeicherten Wert. Stand der auf
  „aus“, schaltete Speichern die gerade eingeschaltete Automatik wieder ab. Das Formular übernimmt
  beim Öffnen jetzt den Stand des Schalters, bei Rollläden, Markisen und Dachfenstern.

## [2.46.1]

### Behoben
- **Abendfahrt während des Sichtschutzes lässt die Lamellen stehen** (Claus, simon42 #280). Die
  Höhe fährt wie bisher zu, die Lamellen bleiben auf der Sichtschutz-Stellung. Endet der
  Sichtschutz, stellen sie sich auf den Winkel des Schließens. Gilt für Zeitplan, Helligkeit, die
  auf das Fenster wartende Fahrt und das Nachholen nach der Frostsperre. Dienste fahren wie
  verlangt.

## [2.46.0]

### Neu
- **Sonnenmodus nach Sonnenhöhe** (GitHub #27). Statt ±60 Minuten Versatz fährt der Bereich bei
  einer eingestellten Sonnenhöhe, getrennt für Hoch und Runter. Zeitgrenzen und Zufallsversatz
  gelten weiter; wird die Höhe nie erreicht, gilt Sonnenauf-/-untergang mit Versatz.
- **Ausgefallene Hochfahrt nachholen** (GitHub #14). Fällt „nicht hochfahren“ tagsüber weg, wird
  im Zeit- und Sonnenmodus einmal hochgefahren.
- **Ohne Sensorwert nicht beschatten** (GitHub #22). Ein ausgefallener Bedingungssensor
  verhindert den Beginn der Beschattung; eine laufende bleibt.

Alle drei sind abgeschaltet, bis du sie anhakst.

## [2.45.1]

### Behoben
- **Sonnenschutz-Knopf im Dashboard** (Alfe-66, GitHub #10). Er fuhr immer die normale
  Beschattungsposition. Jetzt nimmt er dieselbe wie der Dienst `sun_protect_group`: zweite
  Position, Beschattungsstufen und Positions-Entität. Steht die Höhe auf „unverändert“, fahren
  nur die Lamellen. Bei „Lamellen erst nach erreichter Höhe senden“ schickt der Knopf zusammen
  mit der Höhe keinen Winkel.
- **Export** nennt jetzt auch die aktuellen Werte der übrigen Bereichsbedingungen:
  abweichendes Schließen, Frostschutz, „nicht hochfahren“, zweite Position, Stufen und Lüften
  (angestoßen durch GitHub #33).

## [2.45.0]

### Neu
- **Verzögerung beim Öffnen des Fensters** (Christian, wildcs, GitHub #37). Manche
  Fenstersensoren melden „gekippt“ und „offen“ nacheinander; der Rollladen fuhr dann zweimal.
  `window_open_delay` (0–60 s, Vorgabe 0 = wie bisher) wartet ab der ersten Meldung, liest den
  Kontakt neu und fährt einmal. Nur „geschlossen“ bricht die Wartezeit ab.
- **Notfallöffnung** (Christian, wildcs, GitHub #37). Meldet ein Auslöser wie ein Rauchmelder,
  fahren alle Rollläden ganz auf und ihre Automatik hält an, bis quittiert wird – auch bei
  ausgeschalteter Automatik oder gesperrtem Rollladen. Von Hand und über die Gruppendienste
  bleibt alles möglich; Markisen und Dachfenster nehmen nicht teil. Quittieren per Schalter,
  Button, Panel, Dienst oder optional automatisch. Einzelne Rollläden lassen sich ausnehmen.
  Ohne eingetragenen Auslöser ändert sich nichts. Kein Ersatz für eine zertifizierte
  Brandschutzlösung.

### Geändert
- Der Abschnitt „Frostsperre“ am Rollladen heißt jetzt „Verriegelungen“ und enthält auch
  „Notfallöffnung ignorieren“.

## [2.44.0]

### Neu
- **Insektenschutz: Bedingung umkehrbar** (Claus, simon42 #276). Mit dem neuen Haken fährt der
  Insektenschutz, wenn die Bedingung „aus“ ist, etwa bei einem Helfer „nicht hochfahren“. Ein
  ausgefallener Sensor hält ihn auch dann zurück. Vorgabe aus, bestehende Einstellungen bleiben.

## [2.43.0]

### Neu
- **Zweite Sichtschutz-Stufe** (Claus, simon42 #276). Eine zweite Entität mit eigener Höhe und
  eigenem Lamellenwinkel hat Vorrang vor der ersten, z. B. Licht an: nur Lamellen zu, Baden: ganz
  herunter. Geht sie aus und die erste ist noch an, gilt wieder die erste samt der ursprünglichen
  Höhe. Wird sie erst nach der Abendfahrt oder einer Handfahrt eingeschaltet, fährt sie trotzdem
  und danach dorthin zurück, wo der Rollladen davor stand. Funktioniert auch ohne erste Stufe.
  Opt-in, Experten-Ansicht.

## [2.42.1]

### Behoben
- **Sichtschutz: Rückfahrt hebt die Abendfahrt nicht mehr auf** (Claus, simon42 #276). Lag die
  Sichtschutz-Höhe auf der Schließposition, fuhr der Rollladen beim Ende des Sichtschutzes auf
  die Stellung von vorher zurück und blieb die Nacht über offen. Was während des Sichtschutzes
  entschieden wird (Abendfahrt, Dienste, nachgeholte Frostfahrt), gilt jetzt auch danach. Das
  betrifft auch „Höhe unverändert“: Die Lamellen bleiben zu.
- Eine vor der Abendfahrt zurückgehaltene Morgenfahrt wird am Abend nicht mehr nachgeholt.
- Die „Sonne vor dem Fenster“-Stellung überschreibt das Schließen am Abend nicht mehr.
- Wechselt die Sonnen-Stellung auf „Höhe unverändert“, kommt die ursprüngliche Höhe zurück.
- Das Ende der Frostsperre öffnet nicht mehr über den Sichtschutz; die Fahrt wird nach dem
  Sichtschutz nachgeholt.
- Die zurückgehaltene Morgenfahrt kommt auch dann, wenn der Sichtschutz über Nacht lief und
  die Schließposition eine andere Höhe hat als der Sichtschutz.

## [2.42.0]

### Neu
- **Insektenschutz** (Claus, simon42 #267). Gegen Wespennester im Raffstore-Kasten fährt der
  Rollladen einmal am Tag kurz bis zum oberen Anschlag und zurück, Lamellen eingeschlossen und
  auch aus der Beschattung heraus. Einstellbar sind ein Zeitfenster (Vorgabe 11–16 Uhr), ein
  Temperatursensor mit Mindestwert (Vorgabe 15 °C, also nur in der Wespensaison) und eine
  Bedingung wie „niemand zu Hause“. Entfällt, wenn der Rollladen an dem Tag ohnehin ganz oben
  war. Wartet bei offenem Fenster, Sichtschutz, Sperre, Sturm, Frost oder ausgeschalteter
  Automatik.
- **Frostschutz beim Öffnen** (MartyBr, simon42 #268). Bei Frost fährt der Rollladen morgens nur
  bis zu einer eigenen Position (z. B. 85 %), statt ganz in den Kasten, wo er bei Schnee
  festfrieren kann. Es gilt dieselbe Frost-Bedingung wie beim Schließen. Das wirkt bei der
  Morgenfahrt, beim Nachholen nach dem Sichtschutz und bei der Freigabe nach der Beschattung;
  die zweite Öffnungsstufe wartet, solange es friert.



### Neu
- **Zweite Schließstufe** (Claus, simon42 #267), das Gegenstück zur zweiten Öffnungsstufe. Die
  Abendfahrt bleibt wie eingestellt (z. B. Höhe 0, Lamellen 80); wird es draußen ganz dunkel,
  fährt der Rollladen einmal je Nacht in eine zweite Stellung (z. B. Lamellen 60). Auslöser:
  Helligkeitssensor mit Schwelle und Dauer (z. B. 5 Minuten bei höchstens 1 lx), frühestens ab
  einer Uhrzeit, eine Bedingungs-Entität – was gesetzt ist, muss alles zutreffen. Nur nach einer
  Abendfahrt, die wirklich auf die normale Schließposition gefahren ist (nicht am lauen Abend
  oder bei Frost), nicht nach einer Handfahrt seit der Abendfahrt, bei offenem Fenster,
  Sichtschutz, Sperre oder ausgeschalteter Automatik. Ersetzt eine Zusatz-Automation, deren
  Lamellenfahrt Shutter Pilot bisher als Handverstellung gewertet hat. Experten-Ansicht,
  Rollladen → nach der zweiten Öffnungsstufe.

## [2.40.2]

### Behoben
- **Leere Schieber zeigten 0 %, gefahren wurde etwas anderes** (Claus, simon42 #267). Ein nie
  bewegter Schieber wird nicht gespeichert, und das Backend nimmt dann seinen Vorgabewert – beim
  Sichtschutz 30 %. Das Panel zeigte trotzdem 0 %, und ein KNX-Raffstore fuhr bei aktivem
  Sichtschutz auf 30 % statt ganz zu. Jetzt zeigt jeder leere Schieber den Wert, mit dem
  tatsächlich gefahren wird (Sichtschutz 30, zweite Öffnungsstufe 100, My-Position 50, bei
  Markisen und Dachfenstern deren eigene Vorgaben). Eine gespeicherte 0 bleibt 0.
  **Wer den Sichtschutz auf 0 % haben will und den Schieber nie bewegt hat: einmal anfassen
  und speichern.**

### Geändert
- **Helligkeitsmodus: Hoch-Schwelle unter der Runter-Schwelle ist erlaubt**, wenn sich die
  Zeitfenster nicht überschneiden (z. B. morgens hoch ab 50 lx, abends runter schon bei 100 lx).
  Die Warnung erscheint nur noch, wenn beide Fenster zur selben Uhrzeit offen sind – nur dann
  pendelt der Rollladen.

## [2.40.1]

### Behoben
- **Frostschutz im Bereich und Eisschutz der Markise: „Bedeutung umkehren" entfällt bei
  Temperatursensoren** (eurofinder, simon42 #262). Abgewählt wurde aus dem Frostschutz ein
  Wärmeschalter (der Rollladen schloss an warmen Abenden nur bis zur Frostschutz-Position) und
  aus dem Eisschutz eine Sperre bei Wärme (Markise den ganzen Sommer eingefahren). Beide fragen
  jetzt wie die Frostsperre immer „kälter als"; ein früher abgewählter Haken wird ignoriert.
  Bei Binärsensoren und Zustandslisten bleibt die Umkehr.
- **Export** zeigt bei der Frostsperre die tatsächlich geltende Richtung (vorher konnte ein
  alter, abgewählter Haken dort noch „ab … / frei unter …" anzeigen).

### Geändert
- **Frostschutz und Frostsperre klarer getrennt.** Der Abschnitt im Bereich heißt jetzt
  „Frostschutz beim Schließen", der Hinweis erklärt, dass sonst alles wie geplant fährt und
  „gar nicht fahren" die Frostsperre ist. Die Position am Rollladen heißt
  „Frostschutz-Position (abends)" statt „Position bei Frost" (das bleibt der Name bei der
  Frostsperre). README: Gegenüberstellung beider Funktionen. In allen elf Sprachen.

## [2.40.0]

### Neu
- **Einfache Ansicht und Experten-Ansicht.** Ein Schalter im Dashboard (Block „Ganzes Haus") und
  oben in den Einstellungen. Die einfache Ansicht zeigt am Bereich Name, Modus und Zeitplan, am
  Rollladen Entität, Bereiche, die drei Positionen und den Fensterkontakt, in den Einstellungen
  den Export. Die Reiter Markisen und Dachfenster gibt es dort nur, wenn schon etwas angelegt ist.
  Der Schalter ändert nur die Anzeige: kein Wert wird gelöscht, keine Automatik verhält sich
  anders, und die Integration lädt beim Umschalten nicht neu. Was vom Standard abweicht, bleibt
  auch in der einfachen Ansicht sichtbar; am Formularende steht, wie viel ausgeblendet ist.
  Neue Installationen starten einfach, bestehende mit Rollläden bleiben in der Experten-Ansicht.
- **Geführter Einstieg.** Solange kein Rollladen angelegt ist, zeigt das Dashboard drei Schritte:
  Bereich und Modus, Zeiten, Rollläden auswählen. Gespeichert wird in einem Zug. Überspringbar
  und über „Geführte Einrichtung" wieder aufrufbar.
- **Export:** nennt die Ansicht („Panel-Modus").

## [2.39.0]

### Behoben
- **Helligkeitsmodus: Hochfahrt nach der Abendfahrt, Stunden nach dem Hoch-Fenster** (Claus,
  simon42 #249). Fällt der Sensor im Hoch-Fenster unter die Schwelle, merkt sich der Bereich
  „heute noch hochfahren", damit die Fahrt auch kommt, wenn es erst nach dem Fenster hell wird.
  Diese Vormerkung entstand auch *nach* der Morgenfahrt (Licht an, Gewitter), wurde dann von
  niemandem mehr eingelöst und galt bis Mitternacht – nach der Abendfahrt öffnete die erste
  helle Sensormeldung den Rollladen wieder. Jetzt wird nur vorgemerkt, solange im Bereich noch
  etwas hochzufahren ist, und die Abendfahrt beendet die Vormerkung.

### Neu
- **Rückfahrt nach dem Schließen verzögern** (heinzel, simon42 #252). Neu am Rollladen beim
  Fensterkontakt: 0–120 Minuten Wartezeit nach dem Schließen von Fenster oder Tür, zusätzlich
  zur bisherigen Verzögerung (max. 30 s). Wer im Winter kurz aus der Terrassentür geht und sie
  hinter sich zuzieht, wird nicht mehr ausgesperrt. Erneutes Öffnen startet die Zeit neu.
  Vorgabe 0 = wie bisher.
- **Export:** „Laufender Zustand" zeigt die vorgemerkte Hochfahrt im Helligkeitsmodus.

## [2.38.2]

### Behoben
- **Frostsperre: „Bedeutung umkehren" entfällt bei Temperatursensoren** (eurofinder, simon42 #244).
  Abgewählt wurde aus der Frostsperre eine Wärmesperre. Sie fragt jetzt immer „kälter als"
  („Sperren unter / Wieder freigeben über"); ein früher abgewählter Haken wird ignoriert. Bei
  Binärsensoren und Zustandslisten bleibt die Umkehr.
- **Texte der Frostsperre** ohne Markisen-Wortlaut („Einfahren", „sichere Seite", „die Markise
  bleibt eingefahren"), in allen elf Sprachen. Der Hinweis am Rollladen nennt jetzt alles, was
  gesperrt wird (auch Sichtschutz, zweite Öffnungsstufe, Referenzfahrt), und die Frostposition
  als einzige Ausnahme.
- **Die Fahrt auf die Frostposition** fährt nicht mehr auf ein offenes Fenster, nicht über den
  Sichtschutz und nicht gegen den Windschutz am selben Raffstore. Die Sperre gilt trotzdem.
- **Ein ausgefallener Sensor beendet eine laufende Sperre nicht mehr.** Vorher holte eine Minute
  „nicht verfügbar" mitten in der Frostnacht nach und öffnete den Rollladen.
- **Neustart und Neuladen:** Die Sperre wird gespeichert. Es wird nicht noch einmal auf die
  Frostposition gefahren, und ein Frostende während des Neustarts wird nachgeholt.
- Nach der Freigabe werden ein hängender Fensterzyklus und eine vorgemerkte Nachholfahrt
  verworfen; Lamellen bei Frost nur noch bei Rollläden mit Lamellen.
- Export: „frei" statt „darf ausfahren" bei Frostsperre und Windschutz.

### Neu
- Warnung bei „Sperren unter" über 10 °C und am Rollladen, wenn in den Einstellungen noch kein
  Temperatursensor eingetragen ist.
- README: Dachfenster-Beispiel entfernt (die Frostsperre gibt es nur für Rollläden).

## [2.38.1]

### Behoben
- **Text bei der Frostsperre** (eurofinder, simon42 #242): Unter den Schwellen stand
  „…pendelt die Markise an der Schwelle", obwohl es um Rollläden ging. Der Satz ist
  jetzt neutral formuliert, in allen elf Sprachen.

### Geändert
- **Wind- und Regenschutz für Markisen** ist in den Einstellungen ausgegraut, solange
  weder eine Markise noch ein Dachfenster angelegt ist. Aufklappen und einstellen
  geht weiterhin.

## [2.38.0]

### Neu
- **Frostsperre für Rollläden** (eurofinder, simon42 #237). Der Frostschutz kürzt nur
  die Abendfahrt – wer bei Frost **gar nicht fahren** will (Velux-Rollladen,
  eingefrorene Führungsschienen), hatte nur Umwege über Zusatzbedingung oder
  Helfer. Jetzt unter **Einstellungen → Frostsperre für Rollläden** ein
  Außentemperatursensor mit zwei Schwellen (z. B. sperren unter 2 °C, freigeben
  über 4 °C) und am Rollladen der Haken **Frostsperre**. Solange gesperrt ist,
  fährt der Rollladen keine automatische Fahrt (Zeitplan, Beschattung, Lüften,
  Fensterkontakt, Sichtschutz, zweite Öffnungsstufe). Von Hand, über das Dashboard
  und die Dienste geht immer alles. Optional eine **Position bei Frost** (und
  Lamellen), die er beim Einsetzen des Frosts anfährt; ohne Position bleibt er
  stehen. **Nach dem Frost nachholen** (Vorgabe an) fährt ihn auf das, was der
  Zeitplan jetzt will, etwa morgens offen; eine Handfahrt während des Frosts oder
  ein offenes Fenster verhindern das. Ein ausgefallener Sensor sperrt nie. Ohne
  Haken ändert sich nichts. Der Export zeigt Schwellen und Urteil.

## [2.37.0]

### Neu
- **Fenster zu kurz vor der Hochfahrt: Rollladen bleibt oben** (Horst, simon42 #233).
  Wer morgens vor dem Sonnenaufgang das Bad lüftet, hatte den Rollladen durchs
  Fenster hochgefahren und beim Schließen wieder zu – obwohl er Minuten später
  ohnehin aufgeht. Am Rollladen gibt es unter dem Fensterkontakt jetzt **„Offen
  lassen vor der Hochfahrt (Min.)“** (0–240, Vorgabe 0 = aus). Steht die
  planmäßige Hochfahrt des Bereichs innerhalb dieser Zeit an, fährt der
  Rollladen beim Schließen des Fensters nicht zurück. Gilt für Zeit- und
  Sonnenmodus; im Helligkeitsmodus (kein fester Zeitpunkt) und bei gesperrter
  Hochfahrt (Wochenendhaken, „nicht hochfahren“) fährt er wie bisher zurück, damit
  er nicht den ganzen Tag offen bleibt. Eine Rückfahrt nach oben (Fenster tagsüber
  halb geöffnet) bleibt unberührt. Ohne Eintrag ändert sich nichts.

## [2.36.0]

### Neu
- **Beschattung pausiert nach einer Handfahrt** (Claus #229). Die Sonne blendet
  trotz Beschattung, du drehst die Lamellen selbst – bisher setzte die nächste
  Neuberechnung sie zurück. Mit dem Haken **„Nach einer Handfahrt pausieren“** im
  Bereich (Abschnitt Sonnenschutz) lässt die Beschattung den Rollladen danach in
  Ruhe, bis die **Sonne das Fenster verlässt** (Himmelsrichtung, Sonnenhöhe,
  Zeitraum, Zeitfenster). Eine Wolke oder eine andere wegfallende Bedingung
  beendet die Pause nicht. Optional eine Höchstdauer in Minuten (0 = bis die Sonne
  weg ist). Gilt für Höhe und Lamellen, die Abendfahrt kommt trotzdem. Ohne
  Haken ändert sich nichts.

### Verbessert
- **Dashboard-Zeilen**: Lange Namen („Essen Schiebetür“) werden nicht mehr vom
  Automatik-Schalter überdeckt, die Bedienknöpfe rutschen bei Platzmangel in die
  nächste Zeile. Die Lamellen-Knöpfe tragen ein − bzw. + neben dem Symbol, und
  neben der Höhe steht der aktuelle Lamellenwinkel („14 % · L 60 %“).

## [2.35.0]

### Neu
- **Zweite Öffnungsstufe je Rollladen** (Claus #225). Morgens nur die Lamellen
  öffnen (normale Hochfahrt mit „Höhe unverändert“), später ganz hochfahren – bisher
  mit einer Zusatz-Automation gelöst. Mit dem Haken **„Zweite Öffnungsstufe“**
  trägst du eine Uhrzeit (Vorgabe 10:00), eine optionale Bedingungs-Entität und
  eine eigene Position und Lamellen ein. Ab der Uhrzeit und solange die Bedingung
  „an“ ist, fährt der Rollladen einmal am Tag in die zweite Stellung. Sie
  vollendet nur eine Morgenfahrt, die wirklich stattfand, und lässt den Rollladen
  bei einer Handfahrt am selben Tag, offenem Fenster, Sichtschutz oder Beschattung
  stehen. Ein nicht erreichbarer Sensor hält die Stufe zurück (die Lamellen stehen
  schon offen, warten schadet nicht). Ohne Haken ändert sich nichts.

## [2.34.0]

### Neu
- **Sichtschutz: zweite Stellung, wenn die Sonne vor dem Fenster steht**
  (Claus #226). Mit dem Haken nimmt der Sichtschutz eine eigene Position und
  eigene Lamellen, solange die Sonne vor dem Fenster steht – gerechnet mit
  Sonnenhöhe und Himmelsrichtung der Beschattung des Bereichs, nicht mit deren
  Bedingungen oder Zeitfenster. Steht sie nicht mehr dort, wechselt der
  Sichtschutz zurück auf die erste Stellung; nach dem Ende kehrt der Rollladen wie
  bisher auf die Höhe und den Winkel von vorher zurück. Ohne Haken ändert sich
  nichts.

## [2.33.0]

### Neu
- **Lamellen im Dashboard verstellen** (Claus #225). Jeder Raffstore mit Lamellen
  bekommt in der Dashboard-Zeile zwei Knöpfe, die den Winkel um 10 % verringern
  oder erhöhen. Sie rufen wie die übrigen Zeilenknöpfe den `cover`-Dienst direkt
  auf, zählen also als Handfahrt. Ohne Lamellen im Rollladen ändert sich nichts.

## [2.32.0]

### Neu
- **Referenzfahrt: Wochentag, Tag im Monat, echte Endanschläge** (Claus #225).
  Die Uhrzeit war schon einstellbar; jetzt lässt sich der Lauf zusätzlich auf
  einen **Wochentag** legen (fährt am ersten passenden Tag, nachdem der Abstand
  um ist) oder auf einen **Tag im Monat** (einmal im Monat, 31 = letzter Tag des
  Monats; der Abstand gilt dann nicht). Mit **„Bis zu den echten Endanschlägen
  fahren“** fährt er ganz nach oben (100 %) und ganz nach unten (0 %) statt zu den
  eigenen „auf“- und „zu“-Positionen, bei umgekehrter Skala andersherum. Alles
  ohne Migration: wer nichts einstellt, behält den Lauf wie bisher.

## [2.31.1]

### Geändert
- **Haltezeit der Beschattungsstufen gilt nur für Messwerte** (Claus #225). Die
  Haltezeit soll eine durchziehende Wolke bei 2.000 lx glätten. Eine Stufe hinter
  einem Schalter oder Textzustand („TV an“, Wetterlage) endet dagegen sofort,
  wenn die Bedingung wegfällt. Wer keine Haltezeit eingestellt hat (Vorgabe 0),
  merkt keinen Unterschied.

## [2.31.0]

### Neu
- **Referenzfahrt** (Raffstore, Stufe 7, Claus #172). Ein Raffstore, der über
  die Motorlaufzeit positioniert wird, verliert über Monate den Bezug zwischen
  gezählter und echter Position und Lamellenwinkel. Mit dem Haken
  **„Referenzfahrt“** im Rollladen-Formular (Vorgabe aus) fährt er im
  eingestellten Abstand (Vorgabe 30 Tage) zur eingestellten Uhrzeit (Vorgabe
  03:00) einmal auf die konfigurierte „auf“-Position, dann auf „zu“ und zurück
  auf die vorherige Höhe samt Lamellenwinkel. Die Enden sind die eigenen
  „auf“- und „zu“-Positionen des Rollladens, ein Raffstore mit umgekehrter
  Skala braucht keine Sonderbehandlung. Der Lauf wartet auf das Erreichen jeder
  Position und wird übersprungen (und am nächsten Tag wiederholt), wenn
  Automatik aus, Sperre, Sturm, Sichtschutz, ein offenes Fenster oder ein
  laufender Fensterzyklus dagegen sprechen. Der erste Lauf kommt einen Abstand
  nach dem Einschalten, nicht in der ersten Nacht.
- **Dienst `shutter_pilot.reference_run`** startet die Referenzfahrt für einen
  genannten Rollladen sofort, zum Testen und für den Einzelfall.

## [2.30.0]

### Neu
- **Sichtschutz** (Raffstore, Stufe 6, Claus #172). Im Rollladen-Formular kannst
  du eine **Sichtschutz-Entität** eintragen (Badbelegung, Licht, Schalter oder
  Binärsensor). Solange sie „an“ ist (oder „aus“, wenn du die Bedeutung
  umkehrst), steht der Rollladen auf einer eigenen **Sichtschutz-Position** mit
  eigenen Lamellen – beides auch „unverändert“. Das hat **Vorrang vor der
  Morgenfahrt, der Beschattung und dem Lüften**; das Zufahren am Abend läuft
  weiter. Endet der Sichtschutz, fährt der Rollladen auf die vorherige Höhe
  zurück oder holt die zurückgehaltene Morgenfahrt nach – nicht aber, wenn er
  inzwischen von Hand oder durch die Abendfahrt bewegt wurde. Ohne eingetragene
  Entität ändert sich nichts. „Hochfahren nur, wenn der Raum leer ist“ geht
  weiter über die Bedingung *Nicht hochfahren* des Bereichs.

## [2.29.0]

### Neu
- **Mehrstufiger Sonnenschutz** (Raffstore, Stufe 5, Claus #172). Über der
  normalen Beschattung gibt es bis zu **drei weitere Stufen**, jede mit eigener
  Bedingung am Bereich (Binärsensor, Zahlenwert mit Ein-/Ausschaltschwelle oder
  Textzustand, z. B. Helligkeit 2.000 / 4.000 / 6.000 lx) und eigener Position
  und eigenem Lamellenwinkel am Rollladen – beides auch „unverändert". Die
  **höchste zutreffende Stufe gewinnt**, auch gegen die zweite Beschattungsposition.
  Die **Haltezeit der Stufen** (Bereich, 0–120 min, Vorgabe 0) hält eine höhere
  Stufe nach Wegfall ihrer Bedingung so lange, damit eine Wolke den Behang nicht
  zwischen zwei Stufen pendeln lässt. Ein Rollladen ohne eingetragene Stufe
  ignoriert die Bedingung; wer nichts einträgt, merkt keinen Unterschied. Der
  Export nennt die aktuelle Stufe und warnt, wenn eine Stufe am Rollladen steht,
  aber im Bereich keine Bedingung.

## [2.28.0]

### Neu
- **Rückfahrt nach der Sperre nachholen** (Claus, Forum #215/#222). Sperrt sich
  ein Aktor bei offener Tür selbst (Aussperrschutz in der ETS) und ist diese
  Sperre als Sperr-Entität hinterlegt, wurde das Schließen der Tür verworfen,
  solange die Sperre stand – die gemerkte Höhe wurde nie wieder angefahren. Jetzt
  fährt der Rollladen zurück, sobald die Sperre endet und das Fenster zu ist
  (einmal, mit Entprellung). Wer eine Handsperre will, die den Rollladen
  absichtlich stehen lässt, nimmt im Rollladen-Formular den Haken
  **„Rückfahrt nach der Sperre nachholen"** heraus. Das gilt nur für Rollläden
  mit Sperr-Entität; alle anderen merken nichts.
- **Handverstellung der Lamellen erkennen** (Raffstore, Stufe 4, Claus #172).
  Wird nur der Winkel von Hand verstellt, blieb das unsichtbar. Mit dem neuen
  Haken **„Handverstellung der Lamellen erkennen"** (Vorgabe aus) zählt es wie
  eine Handfahrt: wartende Nachholfahrten und der Fensterzyklus werden verworfen,
  und die Übersteuerungs-Einstellung des Bereichs gilt. Nicht erkannt werden die
  Nachmeldung unserer eigenen Fahrt (8 % Toleranz zum gesendeten Winkel), ein
  fahrender Antrieb und die ersten 15 Sekunden nach einer Höhenänderung – manche
  KNX-Aktoren melden dort kurz falsche Winkel. Ohne den Haken ändert sich nichts.

## [2.27.2]

### Behoben
- **Rollladen und Dachfenster schalteten ihre Automatik zusammen**
  (Fatmax, Forum #205/#218). Beide Einträge trugen in `shutter_auto_entity_id`
  denselben Schalter, obwohl jedes Cover seinen eigenen hat. Der Schlüssel
  konnte hängen bleiben, wenn an einem bestehenden Eintrag die Cover-Entität
  getauscht oder er als Dachfenster übernommen wurde. Das Panel liest den
  Schalter über diesen Schlüssel, das Umschalten ruft den Dienst auf genau
  diese Entität. Jetzt setzt der Schalter den Schlüssel beim Start auf seinen
  eigenen Wert (auch wenn dort ein fremder stand), das Speichern nimmt den
  Schalter aus der Registry, und das Umschalten fragt ebenfalls die Registry.
  **Du musst nichts tun**: nach dem Update und einem Neustart stimmt es.
- **Helligkeitsmodus: von Hand ganz hochgefahren galt als „zu"** (Claus, Forum
  #217). Bei einem Raffstore, dessen Zustände „auf" und „zu" fast dieselbe Höhe
  haben (auf 0 %, zu 15 %), galt jede von Hand gefahrene Position ab 7 % als
  „zu" – auch das ganz hochgefahrene 96 %. Der Rollladen blieb als „unten"
  vermerkt, die Dämmerung fuhr nicht mehr zu. Jetzt gibt es ein „jenseits von
  zu" nur noch, wo „auf" und „zu" mehr als 16 Prozentpunkte auseinanderliegen.
  Normale Rollläden (auf 100, zu 0 oder 36) sind nicht betroffen.

### Neu (Diagnose)
- Der **Export** zeigt unter „Laufender Zustand" seit wann die Helligkeits-Phase
  eines Bereichs läuft und wann ein Rollladen zuletzt von Hand bewegt wurde
  („vor N min"). Damit lässt sich ein ausgefallener Abend nachvollziehen, ohne
  dass die Merker beim Speichern verloren sind.
- Hält die Sperr-Entität (oder Sturmschutz, oder ausgeschaltete Automatik) die
  Rückfahrt nach dem Schließen eines Fensters zurück, steht jetzt eine Zeile im
  Protokoll. Vorher blieb der Rollladen einfach stehen.

**Was ändert sich für mich?** Nur wenn du einen Raffstore mit fast gleicher
Höhe für „auf" und „zu" im Helligkeitsmodus hast, oder Rollladen und
Dachfenster teilten sich einen Schalter (wird beim Start berichtigt).

## [2.27.1]

### Behoben
- **Fenster schließen fuhr den Rollladen auf eine veraltete Höhe**, wenn
  dazwischen ein Gruppendienst gefahren war (StephanD77, GitHub #20). Der
  Fenstertrigger merkt sich beim Öffnen die Rückfahrhöhe und fährt beim
  Schließen darauf zurück. Handfahrt und Zeitplan verwarfen diese Höhe, die
  Dienste `open_group`, `close_group`, `sun_protect_group`, `ventilate_group`
  und `resume_automation` nicht. Wer sie aus einem externen Scheduler ruft,
  bekam mittags den Rollladen auf die Nachthöhe zurück. Jetzt ist die Fahrt
  über einen Dienst eine neuere Entscheidung und verwirft die gemerkte Höhe
  samt einer wartenden Nachholfahrt.
- **My-Position bei Antrieben, die Positionen können, aber nichts
  zurückmelden** (Reinhard-M, GitHub #21). Jarolift-Controller bieten
  `set_cover_position` *und* den „Shade"-Knopf an. Die My-Position wurde nur
  benutzt, wo der Antrieb gar keine Positionsfahrt kennt, der Knopf blieb also
  ungedrückt. Mit dem Haken **„Antrieb meldet keine Position"** und einer
  eingetragenen My-Position gewinnt jetzt der Knopf, wenn das Ziel höchstens
  15 % daneben liegt. Ohne den Haken bleibt alles wie bisher.

**Was ändert sich für mich?** Nur wenn du Gruppendienste aus einer
Automation rufst und den Fensterkontakt nutzt, oder „Antrieb meldet keine
Position" zusammen mit einer My-Position eingetragen hast.

## [2.27.0]

### Neu
- **Reihenfolge der Rollläden festlegen** (DerTomm, GitHub #17). Im Dashboard
  hat jede Bereichskarte (für Administratoren, ab zwei Rollläden) einen Knopf
  mit Sortier-Symbol: Pfeile nach oben und unten an jedem Rollladen, die
  Reihenfolge wird ein paar Sekunden nach dem letzten Klick gespeichert. Die
  Rollläden eines Bereichs fahren in dieser Reihenfolge, mit der Verzögerung
  des Bereichs dazwischen. Neuer WebSocket-Befehl `reorder_shutters`
  (Administrator).

### Behoben
- **„Verzögerung zwischen Rollläden" galt nicht für die Dashboard-Knöpfe**
  (DerTomm, GitHub #18). Hoch, Runter, Sonnenschutz und Lüften schickten alle
  Befehle auf einmal – genau das, was die Verzögerung für den Stromkreis
  verhindern soll. Die Knöpfe nehmen jetzt das Größere aus der Verzögerung des
  Bereichs und dem Mindestabstand. *Stop* wartet nie. Die Abfolge läuft im
  Browser-Tab; das Panel muss offen bleiben, bis der letzte Rollladen gefahren
  ist.
- **Sensor-Formular von Wind, Regen und Frost** (Frankchief, Forum #212): drei
  gleich aussehende Kästen mit je einer Checkbox „Bedeutung umkehren" waren
  nicht auseinanderzuhalten. Jeder Schutz hat jetzt einen Rahmen mit Titel.
  Dazu zwei Warnungen: **kein Schwellwert eingetragen** (ohne ihn gilt der
  Sensor als Gefahr, die Markise bleibt eingefahren) und **Schwellwerte
  verkehrt herum** (etwa Frost bei „Bedeutung umkehren" aus mit 15 und 20).

**Was ändert sich für mich?** Wenn du die Verzögerung im Bereich gesetzt hast
(Vorgabe 10 Sekunden), fahren die Dashboard-Knöpfe jetzt nacheinander statt
gleichzeitig. Mit Verzögerung 0 ändert sich nichts. Die Automatik fährt wie
bisher.

## [2.26.1]

### Behoben
- **Helligkeitsmodus: Abendfahrt fiel aus, nachdem der Rollladen von Hand ein
  Stück gehoben wurde** (Claus, Forum #207). Wurde ein Rollladen nach der
  Abendfahrt von Hand auf eine Zwischenposition gefahren (weder „auf" noch
  „zu"), blieb er für den Rest des Tages als „heute schon unten gewesen"
  vermerkt, und die echte Dämmerung später fuhr nicht mehr zu. Jetzt hebt eine
  Handfahrt auf eine Zwischenposition diesen Vermerk auf. Damit ein
  Rollladen, den du im Dunkeln von Hand ein Stück hebst, nicht sofort wieder
  zufährt, merkt sich Shutter Pilot den Zeitpunkt jeder Handfahrt: in der
  laufenden Dunkel-Episode bleibt es dabei, erst die **nächste** Episode
  (die Helligkeit war zwischendurch wieder über der Schwelle) fährt wieder zu.
- **Export:** der Wert `manual_override` steht jetzt mit der Beschriftung aus
  dem Panel (`never (Bis zur nächsten Schließfahrt)`). Das gespeicherte Wort
  `never` klang nach „nie".

**Was ändert sich für mich?** Nur wenn du einen Rollladen im Helligkeitsmodus
von Hand auf eine Zwischenposition fährst: Er wird bei der nächsten
Dunkel-Episode wieder zugefahren, statt bis zum nächsten Tag stehen zu
bleiben. Im Zeit- und Sonnenmodus ändert sich nichts.

## [2.26.0]

### Neu
- **Höhe und Lamellen getrennt** (je Zustand: auf, zu, Sonnenschutz). Bei
  aktivierten Lamellen lässt sich für jeden Zustand „Höhe unverändert lassen"
  und für jeden Winkel „Lamellen unverändert lassen" ankreuzen. Gedacht für
  Raffstores, die den ganzen Tag unten stehen und nur über die Lamellen
  geregelt werden. Zeitplan, Helligkeit, Beschattung, Gruppenknöpfe und eine
  vorgemerkte Nachholfahrt beachten es.
- **Lamellen erst nach erreichter Höhe senden** (Vorgabe aus). Viele
  KNX-Aktoren setzen den Winkel nach einer Höhenfahrt zurück; mit dem Haken
  wartet Shutter Pilot, bis die Höhe gemeldet wird, und sendet den Winkel dann,
  spätestens nach drei Minuten.
- Der Export nennt, welche Zustände Höhe oder Lamellen unverändert lassen.

**Was ändert sich für mich?** Nichts, solange du die Haken nicht setzt: jeder
Zustand fährt Höhe und Winkel wie bisher.

## [2.25.0]

### Neu
- **Windschutz für Raffstores** (je Rollladen zuschaltbar, Vorgabe aus). Bei
  Sturm fährt der Raffstore auf eine eigene Sturmposition (Vorgabe 100 %,
  Lamellen 100 %) und startet danach keine automatische Fahrt, solange der
  Sturm anhält. Eigener Wind-Sensor unter Einstellungen, getrennt von den
  Markisen: wahlweise Windgeschwindigkeit mit eigener Schwelle oder ein
  Alarm-Binärsensor der Wetterstation. Sperrzeit 20 Minuten. Nach dem Sturm
  wird nur die Sperre aufgehoben.
- **Sperr-Entität** je Rollladen (`binary_sensor`, `switch`, `input_boolean`).
  Solange sie `on` ist, sendet Shutter Pilot diesem Cover nichts
  Automatisches; die Fahrtkontrolle wertet das nicht als Fehler. Für die
  Windsperre eines KNX-Aktors oder „Fenster putzen".
- Der Export zeigt beides.

**Was ändert sich für mich?** Nichts, solange du die Haken nicht setzt und
keine Sperr-Entität einträgst. Die Markisen-Windeinstellungen bleiben
unberührt.

## [2.24.0]

### Neu
- **Fensterkontakt als reiner Riegel** („Fensterkontakt fährt den Rollladen",
  je Rollladen, Vorgabe an). Aus: der Kontakt bewegt nichts, weder auf die
  Lüftungs- noch auf die Kippposition, hält aber automatische Fahrten zurück
  und führt sie nach dem Schließen aus. Anlass: eine Terrassentür mit
  Raffstore, der tagsüber unten steht und beim Öffnen der Tür sonst bewegt
  wurde.
- **Auch das Hochfahren nachholen** (je Rollladen, Vorgabe aus). Bei offenem
  oder gekipptem Fenster wird eine fällige Hochfahrt (Zeit oder Helligkeit)
  vorgemerkt und nach dem Schließen ausgeführt, samt Lamellenwinkel. Bei einem
  Raffstore mit gleicher Position für „auf" und „zu" fährt die Hochfahrt den
  Behang sonst vor die offene Tür.

**Was ändert sich für mich?** Nichts, solange du die beiden Haken nicht
setzt: der Kontakt verhält sich wie bisher, und wer „Nachholen wenn Fenster
offen" schon nutzt, fährt morgens bei offenem Fenster weiter hoch.

## [2.23.5]

### Behoben
- **Neustart am Abend: Rollläden stehen danach offen.** Nach einem Neustart
  melden manche Cover-Integrationen zuerst eine Standardposition (100 %).
  Shutter Pilot hielt das für eine Handfahrt, überschrieb damit die gemerkte
  Position, und die Wiederherstellung nach dem Start sah nichts mehr
  zurückzuholen. Die Wiederherstellung liest jetzt den Stand von vor dem
  Neustart und verbucht den Rollladen danach wieder als „unten", damit ihn
  der nächste Morgen nicht überspringt. Meldet ein Cover nach dem Start
  seine gespeicherte Position, ändert sich nichts.

  **Gut zu wissen:** Ein Rollladen, der genau während des Neustarts von Hand
  bewegt wurde, fährt auf die gespeicherte Position zurück.

## [2.23.4]

Shutter Pilot ist seit dem 18. Oktober 2026 im **offiziellen HACS-Store**
(hacs/default#9592). Aus dem Review dazu kam ein Hinweis auf einen echten
Fehler, der hier behoben ist.

### Behoben
- **„Konfigurieren"-Dialog auf Home Assistant 2024.6 bis 2024.10.** Der
  Optionsdialog las `self.config_entry`, das Home Assistant erst ab 2024.11
  selbst setzt – auf älteren Versionen brach der Dialog mit einem Fehler ab.
  Der Eintrag wird jetzt beim Anlegen übergeben; die Mindestversion 2024.6.0
  bleibt. Das Panel war davon nie betroffen.

### Dokumentation
- **Installation über HACS ohne benutzerdefiniertes Repository**, in beiden
  README-Sprachen und im Forumstext. Wer schon über ein benutzerdefiniertes
  Repository installiert hat, muss nichts tun.
- **README mit dem Funktionsumfang abgeglichen** (beide Sprachen): vier statt
  drei Modi, bis zu vier statt zwei Beschattungsbedingungen, neue Abschnitte
  zu von Hand gefahrenen Positionen (die drei Übersteuerungsmodi) und zum
  Verhalten nach einem Neustart, der Export der Einstellungen unter
  Fehlersuche, und eine längere Funktionsliste oben.

## [2.23.3]

Eine Forumsmeldung (Linos, community.simon42.com/90112/185): Die Rollläden
fuhren morgens erst um 07:30 hoch, obwohl die Helligkeit schon seit 07:19
über der Schwelle lag. Mit seinem Export nachgerechnet – kein Fehler in der
Logik, aber eine Einstellung, die man leicht falsch versteht.

### Geändert
- **Hinweis bei den „Zusätzlichen Sonnengrenzen" im Helligkeitsmodus.** Ein
  leeres Feld bedeutet „keine Grenze", eine **0** dagegen „erst ab
  Sonnenaufgang bzw. Sonnenuntergang". Das steht jetzt dauerhaft als
  Untertext unter den Feldern; steht in einem Feld eine 0, erscheint
  zusätzlich eine Warnung mit dem Ausweg (Feld leeren oder einen Minus-Wert
  eintragen). In allen elf Sprachen. Das Verhalten selbst ist unverändert.

## [2.23.2]

Eine Forumsmeldung (Bjoerg, community-smarthome.com/11378/166): Kippen des
Fensters reagierte nach der Abendfahrt nicht, und ein Rollladen blieb
morgens auf der Kippposition stehen. Mit seinem Export nachgerechnet und mit
Tests nachgestellt.

### Behoben
- **Fenster auf „gekippt" nach der Abendfahrt bei offenem Fenster
  wirkungslos.** Fuhr die Abendfahrt bei offenem Fenster auf die
  Lüftungsposition (Haken „Bei offenem Fenster schon auf die Lüftungsposition
  fahren") und wurde das Fenster danach gekippt, passierte nichts: der
  Rollladen galt dem Fenstertrigger als „offen". Er steht dort aber wegen des
  Fensters. Erst nach „zu" und wieder „auf" griff gekippt. Jetzt reagiert der
  Rollladen, solange seine Vollfahrt auf das Schließen des Fensters wartet.
- **Eigene Fahrt als Handfahrt gebucht.** Meldete ein Antrieb nach Ablauf der
  90 Sekunden Karenz noch eine leicht abweichende Position (31 statt 30 %),
  galt das als Handfahrt: Quelle „manual", bei „Manuelle Übersteuerung:
  nie" blockierte das das automatische Hochfahren, und der Fensterzyklus
  ging verloren. Eine Meldung nahe dem zuletzt gesendeten Ziel (±3 %) bleibt
  jetzt Automatik; eine echte Handfahrt zählt weiter als manuell.

## [2.23.1]

Eine Forumsmeldung (Linos, community.simon42.com/90112/167): „Alle Rollladen
sind am Abend ordnungsgemäß geschlossen → einer wird per Wandschalter
geöffnet → kurz darauf wird dieser von Shutter Pilot wieder geschlossen."
Mit seinem Export nachgerechnet und mit Tests nachgestellt.

### Behoben
- **Helligkeitsmodus: ein nach der Abendfahrt von Hand geöffneter Rollladen
  wurde bei der nächsten Sensormeldung wieder zugefahren.** Die Handfahrt
  nimmt den Rollladen aus dem „gilt als unten"-Merker heraus (richtig so,
  sonst würde ein morgens nie gefahrener Rollladen abends übersprungen). Im
  Zeit- und Sonnenmodus ist die Abendfahrt danach vorbei – ein Ereignis. Im
  Helligkeitsmodus war sie ein Pegel: jede Lux-Meldung unter der
  Runter-Schwelle im Zeitfenster lief die Abendfahrt erneut und fand den
  Rollladen wieder als „nicht unten" vor. Jetzt fährt die Helligkeit jeden
  Rollladen **je Dunkel-Episode nur einmal** zu; eine Episode beginnt beim
  Unterschreiten der Schwelle und endet, wenn es dazwischen wieder hell wird
  oder das Zeitfenster schließt. bjoergs Fall aus 2.23.0 bleibt damit
  erhalten: nach einem Ausreißer am Nachmittag und dem Öffnen von Hand fährt
  die echte Dämmerung als neue Episode wieder zu.
- **Dasselbe im Hochfahr-Fenster:** ein von Hand ganz geschlossener Rollladen
  gilt bewusst nicht als Übersteuerung, sondern als „unten" – und wurde bei
  der nächsten hellen Meldung wieder geöffnet. Auch hier jetzt einmal je
  Hell-Episode. Ein aus anderem Grund übersprungener Rollladen (Beschattung,
  manuelle Zwischenposition) kommt in derselben Episode weiterhin dran,
  sobald der Grund wegfällt.

Keine Änderung an Einstellungen nötig. Wer über das Dashboard von Shutter
Pilot statt per Wandschalter öffnet, war übrigens nie anders dran – beide
Wege rufen dieselben `cover`-Dienste; der Unterschied lag an der Uhrzeit
(nach Ende des Runter-Fensters kommt keine Abendfahrt mehr).

## [2.23.0]

Vier Forumsmeldungen aus zwei Threads (community.simon42.com/90112 ab
Beitrag 150, community-smarthome.com/11378/147), jede gegen den Code
nachgerechnet und mit einem Test nachgestellt, bevor etwas geändert wurde.

### Neu
- **Mindestdauer an der Lux-Schwelle** (`lux_hold`, je Bereich im
  Helligkeitsmodus, Vorgabe `0` = wie bisher). bjoerg: um 15:12 Uhr fuhren
  alle Jalousien herunter – bei 21 000 lx. Nachgerechnet lässt sich dieses
  Muster nur durch eine einzelne Sensormeldung unterhalb der Runter-Schwelle
  erzeugen, also einen Ausreißer der MQTT-Wetterstation (Neustart,
  Funkaussetzer). Bisher war eine einzige solche Meldung eine vollständige
  Abendfahrt. Mit gesetzter Mindestdauer muss der Lux-Wert so viele Minuten
  am Stück unter der Runter- bzw. über der Hoch-Schwelle liegen; eine Meldung
  dazwischen setzt die Uhr zurück. Meldet der Sensor in der Dämmerung lange
  denselben Wert, prüft der Minutentakt den letzten bekannten Wert nach,
  damit die Frist auch ohne neues Sensor-Ereignis abläuft. Panel-Feld mit
  Hinweis in allen elf Sprachen, im Export sichtbar.

### Behoben
- **Nach einem manuellen Hochfahren fuhr der Rollladen beim Schließen des
  Fensters wieder auf die Nachtposition.** c.radi, an zwei Tagen beobachtet:
  fährt die Automatik morgens hoch, reagiert der Fensterkontakt danach
  richtigerweise nicht mehr; fährt man von Hand hoch, fuhr der Rollladen beim
  Umstellen des Fensters von gekippt auf geschlossen herunter. Der
  Fenstertrigger hatte sich nachts beim Kippen die Rückfahrhöhe gemerkt
  (26 %); die automatische Hochfahrt räumt diesen Merker auf, die erkannte
  Handfahrt tat es nicht. Jetzt beendet auch eine Handfahrt den
  Fensterzyklus – dieselbe Stelle, die seit 2.22.3 die vorgemerkte
  Nachhol-Fahrt aufhebt.
- **Eine Zustandsmeldung des Antriebs ohne Positionswechsel galt als
  Handfahrt.** Der Bus meldet jede Änderung am Zustandsobjekt, etwa einen
  Funkpegel oder Batteriewert. Bisher hob das die Nachhol-Vormerkung auf und
  schrieb die Quelle im Positionsspeicher auf „manuell" um – womit die nächste
  automatische Fahrt eine Übersteuerung sah, die es nie gab. Ohne
  Positionswechsel wird jetzt nichts davon angefasst.
- **`resume_automation` mit `area_id` erreichte nur die Rollläden, deren
  Runter-Bereich passte.** pcsv17: „macht nur ein Rollo, obwohl ich zwei im
  Bereich habe." Der Dienst filterte wie die Gruppendienste über eine
  Richtung, hat aber selbst keine. Wer morgens raumweise und abends alle
  zusammen fährt, hat den Raum nur als Hoch-Bereich – jetzt sind alle
  Rollläden gemeint, die der Bereich in irgendeiner Richtung fährt.
- **Panel: die Lux-Schwellen im Bereichsformular standen auf Telefon und
  Tablet hochkant außerhalb des Rahmens.** wolfvs. Die feste Breite des
  Zahlenfelds neben dem Schieber (seit 2.21.x im CSS) hat nie gewirkt:
  `:not([type=…])` zählt wie eine Klasse, die Sammelregel für Eingabefelder
  gewann weiterhin und blies das Feld auf die ganze Zeile auf. Im Browser
  bei 375 px nachgemessen: vorher 349 px, jetzt 88 px, die Einheit steht
  wieder im Rahmen. Der zugehörige Test rechnet die Spezifität beider Regeln
  jetzt gegeneinander, statt nur den Selektor-Text zu prüfen.

## [2.22.4]

Eine Forumsmeldung (c.radi, community.simon42.com/90112/144): „Mein Rolladen
Schlafzimmer links fährt abends nicht herunter."

### Behoben
- **Ein Rollladen, der tagsüber automatisch wieder ganz geöffnet wurde, konnte
  abends als „schon unten" gelten und wurde übersprungen.** Die Bereichs- und
  Helligkeitsautomatik merken sich für jeden Rollladen, in welche Richtung er
  zuletzt gefahren wurde (`covers_driven_down`/`covers_driven_up`), um dieselbe
  Richtung nicht laufend neu anzustoßen. Zwei Fahrwege setzten diesen Merker
  beim Hochfahren aber nicht zurück: der Dienst `resume_automation` (übergibt
  einen von Hand gefahrenen Rollladen zurück an die Automatik) und die
  Beschattungsfreigabe am Ende des Beschattungszeitraums
  (`shade_release_opens`). Betroffen war insbesondere die Kombination aus
  aktivierter Beschattung mit Freigabe und einer Sperre fürs morgendliche
  Hochfahren (z. B. die Wochenend-Sperre „Hochfahren unterbinden"): der
  Rollladen blieb morgens korrekt unten, die Beschattungsfreigabe fuhr ihn
  später am Tag trotzdem ganz auf – der alte „unten"-Merker überlebte diese
  Fahrt unverändert und ließ die abendliche Automatik glauben, für heute sei
  nichts mehr zu tun. Beide Stellen pflegen den Merker jetzt genauso wie
  `open_group`/`close_group` und die Zeit-/Helligkeitsautomatik es tun.

## [2.22.3]

Zwei Forumsmeldungen vom selben Tag (community-smarthome.com/11378), beide
gegen den Code nachgerechnet. Ein Fund war reines Konfigurationsverhalten
(keine Codeänderung, siehe Forumsantwort), zwei waren echte Fehler.

### Behoben
- **Ein von Hand voll hochgefahrener Rollladen konnte beim Öffnen eines
  Fensters wieder herunterfahren.** Der Fenstertrigger behandelte einen
  Beschattungs-Merker als unbedingten Grund zu reagieren, „whatever the
  position" – auch wenn der Rollladen längst von Hand aus der Beschattung
  herausgefahren wurde und der Merker dadurch nicht mehr zur tatsächlichen
  Position passte. Der Merker gilt jetzt nur noch, solange der Rollladen
  nicht bereits effektiv offen steht; der ursprüngliche Grund für den
  unbedingten Bypass (ein tatsächlich an der Beschattungsposition
  geparkter Rollladen muss dem Fensterkontakt weiterhin weichen) bleibt
  unverändert erhalten.
- **Eine vorgemerkte Nachhol-Fahrt („Fahrt nach dem Schließen nachholen")
  konnte eine zwischenzeitliche manuelle Fahrt überleben.** Stand ein
  Fenster beim abendlichen Zufahren offen, merkte sich die Automatik die
  Zielposition für später vor. Fuhr jemand den Rollladen in der
  Zwischenzeit von Hand woanders hin, blieb die alte Vormerkung
  unberührt stehen – schloss das Fenster irgendwann später, fuhr der
  längst anders positionierte Rollladen unerwartet auf die überholte
  Vormerkung zu. Eine erkannte Handfahrt verwirft jetzt auch eine noch
  offene Vormerkung für denselben Rollladen.

## [2.22.2]

Kein Forumsbeitrag – eine beauftragte, systematische Analyse der gesamten
Beschattungs-, Lüftungs-, Dämmerungs- und Schutzlogik auf Widersprüche und
Regressionen, mit drei bestätigten und durch echte Testläufe (nicht nur
Codelektüre) verifizierten Funden.

### Behoben
- **`resume_automation` konnte eine durch Wind, Regen oder Frost gesperrte
  Markise oder ein gesperrtes Dachfenster trotzdem fahren.** Der Dienst ist
  laut README, `services.yaml` und CLAUDE.md ausdrücklich nur für Rollläden
  gedacht, filterte aber nicht danach – und seine letzte Fahrstufe (Übergabe
  an den Zeitplan) fragte den Wetterschutz nirgends ab, anders als
  `open_group`/`close_group`/`sun_protect_group` in derselben Datei. Im
  reproduzierten Fall fuhr der Dienst ein durch aktiven Regen gesperrtes
  Dachfenster wieder auf 100 % auf. Behoben mit zwei Riegeln: der Dienst
  filtert jetzt auf Rollläden (Markisen/Dachfenster werden weder gefahren
  noch von manueller Übersteuerung oder Beschattungsmerkern befreit), und
  eine zusätzliche, defensive Wetterschutz-Prüfung sitzt direkt vor der
  letzten Fahrt – falls eine künftige Geräteart denselben Fahrweg einmal
  doch erreicht.
- **Nach einer nachgeholten Abendfahrt konnte ein Rollladen nachts auf eine
  längst überholte Beschattungshöhe zurückfahren.** Öffnete ein Fenster
  während der Beschattung, merkte sich der Fenstertrigger diese Höhe als
  Rückfahrziel. Kam abends eine vorgemerkte Fahrt hinzu (Fenster noch
  offen), lief diese beim Schließen korrekt durch – der Fenstertrigger
  räumte seinen eigenen Zyklus dabei aber nicht auf. Ein späteres,
  unabhängiges Lüften in der Nacht restaurierte dadurch auf die alte,
  längst nicht mehr gültige Höhe statt auf die aktuell richtige (etwa: die
  geschlossene) Position.
- **Eine Markise, die abends bei Dämmerung einfuhr, konnte danach dauerhaft
  von der Beschattung „vergessen" werden.** Die Dämmerungs-Einfahrt
  hinterließ den Beschattungsmerker unverändert auf „ausgefahren", obwohl
  die Markise längst eingefahren war – am auffälligsten bei abgeschalteter
  Elevationsprüfung (sensor-/temperaturgesteuerte Beschattung ohne
  Sonnenhöhe), wo nichts anderes diesen Merker von selbst aufräumt. Ohne
  Fix hätte dieselbe, weiterhin erfüllte Beschattungsbedingung die Markise
  nie wieder ausgefahren. Jetzt räumt die Dämmerungsfunktion den Merker
  beim Einfahren korrekt auf, und die Beschattung hält sich zusätzlich
  zurück, solange die Markise als „dämmerungsbedingt eingefahren" gilt –
  bis die Dämmerungsfunktion selbst wieder freigibt. Wind-, Regen- und
  Frostschutz bleiben davon unberührt und behalten weiterhin Vorrang.

### Sonstiges
- Geprüft, ob die fehlende Reihenfolgegarantie zwischen Beschattung,
  Wetterschutz und Dämmerungsfunktion auf dem gemeinsamen Minutentakt zu
  einem Fehler führen kann (alle drei starten nur einen eigenen
  Hintergrund-Task, keine Serialisierung). In keiner der sechs möglichen
  Reihenfolgen ließ sich ein unsicheres Ausfahren erzeugen; nicht
  serialisiert, sondern dokumentiert (`__init__.py`) und mit
  Regressionstests festgeschrieben.
- Die Beschattungs-Logzeile behauptete bei abgeschalteter Elevationsprüfung
  weiterhin einen geprüften Höhenbereich („elev=… in […]"). Sie sagt jetzt
  „elevation check disabled", wenn die Höhe für diese Fahrt gar nicht
  entschieden hat.

### Was ändert sich für mich?
Nichts an der Bedienung. Wer `resume_automation` bisher auf eine Markise
oder ein Dachfenster angewendet hat, sieht dort künftig keine Fahrt mehr –
der Dienst war dafür nie vorgesehen. Alle drei Funde griffen nur in eher
seltenen zeitlichen Zusammentreffen; normale Rollläden ohne diese
Kombinationen verhalten sich unverändert.

## [2.22.1]

Ein Fund beim systematischen Durchgehen der gesamten Beschattungs- und
Schutzlogik: der Wind-, Regen- und Frostschutz wurde vor einer
Beschattungsfahrt bisher nur für Markisen gefragt, nicht für Dachfenster.

### Behoben
- **Die Beschattung konnte ein Dachfenster trotz aktivem Regenschutz auf
  die Lüftungsspalt-Position öffnen.** Der Schutz-Check vor einer
  Beschattungsfahrt hing an „ist das eine Markise?" statt an „braucht
  dieses Gerät überhaupt Schutz?" – aus der Zeit, als die Markise die
  einzige geschützte Geräteart war. Seit das Dachfenster denselben Schutz
  bekam, lief diese eine Stelle nicht mit. Verschärft durch die
  „einmal pro Gefahrenepisode"-Sperre des Schutzes selbst: ein einmal
  zugefahrenes Dachfenster hätte die Beschattung während anhaltendem
  Regen beliebig oft wieder öffnen können, weil der Schutz sich für diese
  Episode bereits für erledigt hielt.

### Was ändert sich für mich?
Nichts an der Bedienung. Wer ein Dachfenster mit Wetterschutz **und**
Beschattung für dessen Bereich eingerichtet hat, ist jetzt zusätzlich
geschützt; Markisen und gewöhnliche Rollläden verhalten sich unverändert.

## [2.22.0]

Ein Wunsch aus dem Forum (bjoerg): eine Markise soll abends bei Dämmerung
einfahren, aber nicht automatisch wieder ausfahren – sein eigener Workaround
über „Hochfahren unterbinden" griff nicht, weil Markisen von diesem Fahrweg
grundsätzlich ausgenommen sind.

### Neu
- **„Bei Dämmerung einfahren"** – ein neuer Abschnitt in jedem
  Markisenformular. Ein eigener Sensor (Helligkeit, Sonnenhöhe oder ein
  Schalter) löst eine einmalige Einfahrt aus; eine automatische
  Wiederausfahrt gibt es nicht – ausfahren bleibt Sache der Beschattung
  (falls eingeschaltet) oder von Hand. Unabhängig vom Sonnenschutz-Schalter
  des Bereichs: eine Markise kann beides haben, nur eins oder keins.
- Für die Schwellen gilt „dunkler als" ohne eigenes Ankreuzen, wie bei Frost
  und Eis; ein Schalter oder Binärsensor liest „an" als dunkel, mit
  derselben Invertier-Checkbox wie beim Wetterschutz.
- Anders als der Wetterschutz respektiert die neue Funktion Hauptschalter,
  Bereichsautomatik und die Automatik der Markise selbst – eine
  Komfortfunktion soll nicht greifen, wenn die Automatik ausgeschaltet ist.
- Der Einstellungs-Export zeigt Wert, Schwelle und aktuellen Zustand der
  Dämmerungs-Automatik, sofern konfiguriert.

### Was ändert sich für mich?
Nichts, solange die neue Sensor-Auswahl leer bleibt. Erst ein eingetragener
Sensor aktiviert die Funktion.

## [2.21.7]

bjoerg im Forum, zwei Screenshots: eine leere Stelle statt eines Icons, und
ein Schieberegler, der wie ein Schalter aussah. Beide gegen den Code
nachgestellt, nicht geglaubt.

### Behoben
- **Vor „Hochfahren unterbinden" fehlte das Icon.** Ursache: `mdi:weekend`
  existiert im Material-Design-Icons-Set nicht (verwechselt mit einem
  gleichnamigen Icon aus einem anderen Icon-Set) – `<ha-icon>` zeichnet bei
  einem unbekannten Namen einfach nichts. Jetzt `mdi:calendar-weekend`,
  passend zum Untertext „Wochenende, Ferien, Urlaub" und bereits an anderer
  Stelle im Panel verwendet.
- **Der Lux-Schieberegler war auf einen winzigen Streifen zusammengequetscht,
  das Zahlenfeld daneben füllte fast die ganze Zeile.** Dieselbe Fehlerklasse
  wie die Checkbox-Beschriftung aus 2.18.0, nur an einem zweiten Eingabetyp:
  die Sammelregel `.field input:not([type=checkbox])` schloss `type=range`
  nicht mit aus und stülpte Rahmen, Polsterung und dunklen Hintergrund über
  den nativen Schieberegler. Gleichzeitig verlor die eigene Breitenregel des
  Zahlenfelds gegen dieselbe Sammelregel, weil beide dieselbe CSS-Spezifität
  hatten. Betroffen waren alle Schieberegler mit einem Zahlenfeld daneben
  (Lux-Schwellen im Helligkeitsmodus), nicht nur die im Screenshot gezeigten.

### Was ändert sich für mich?
Nur die Optik zweier Formularelemente. Am Verhalten ändert sich nichts.

## [2.21.6]

Direkte Folge von 2.21.5: die neue Invertier-Checkbox macht eine bestehende
Beschriftungslücke im Einstellungs-Export erreichbar, die vorher nur den
Frost-/Eis-Slot betraf und dort niemandem auffiel.

### Behoben
- **Der Einstellungs-Export beschriftete Schwellen immer als „nicht
  invertiert", unabhängig vom tatsächlichen Wert.** Beim Markisen-/
  Dachfensterschutz stand am Eis-Slot „einfahren ab -2 / frei unter 2" –
  tatsächlich gilt das Gegenteil: Gefahr **unter** -2, frei **ab** 2. Bisher
  betraf das nur Eis (Vorgabe: invertiert, niemand hat es angeschaut). Seit
  eine Invertierung jetzt für Wind, Regen und jede Beschattungsbedingung per
  Checkbox einstellbar ist, hätte dieselbe Beschriftungslücke jeden
  invertierten Slot betroffen. Beide Berichtstabellen (Markisen-/
  Dachfensterschutz und Beschattungsbedingungen eines Bereichs) lesen die
  Invertierung jetzt genauso wie die Auswertung selbst.
- **Ein Schalter oder Binärsensor am Wetterschutz zeigte „einfahren ab – /
  frei unter –"** – eine leere Schwelle, die wie eine vergessene Einstellung
  aussieht. Zeigt jetzt „an = Gefahr" bzw. „aus = Gefahr" (invertiert), genau
  wie die Beschattungsbedingungen das seit 2.14.0 schon für „an = erfüllt" tun.

### Was ändert sich für mich?
Nur die Anzeige im Einstellungs-Export. Ein nicht invertierter Wind-, Regen-
oder Frostsensor sieht unverändert aus.

## [2.21.5]

Keine Forum-Meldung diesmal, sondern ein gezielter Blick auf die drei
unterschiedlichen Antworten, die ein toter oder falscher Sensor je nach
Zusammenhang bekommen muss – Beschattung lässt durch, Schließen/Frost/Lüften
sperrt, Markisen- und Dachfensterschutz nimmt Gefahr an. Beim Nachrechnen
gegen den echten Code kam heraus: zwei dieser drei Antworten waren an
mehreren Stellen leiser vertauscht, als der Code selbst behauptet.

### Behoben
- **Eine halb ausgefüllte Regen- oder Frostschwelle am Markisen-/
  Dachfensterschutz galt als „keine Gefahr" statt als „nicht auswertbar".**
  Eine Entität, die lebt und etwas meldet, aber deren Zahlenschwelle nie
  eingetragen wurde (oder deren Text zu keiner konfigurierten Zustandsliste
  passt), lief bisher durch dieselbe Weiche wie eine tote Sensor-Entität –
  nur dass diese Weiche innen die Beschattungs-Antwort trug: „blockiert
  nicht". Für den Wetterschutz heißt „blockiert nicht" aber „keine Gefahr",
  und eine vergessene Schwelle wurde damit zur dauerhaften, dauerhaft
  unauffälligen Freigabe. Ein vergessener numerischer Schwellenwert am
  Frost-/Eis-Slot lief sogar in die andere, ungefährlichere Richtung –
  dauerhaft „Gefahr", unabhängig von der tatsächlichen Temperatur, mit dem
  bloßen Slotnamen als Grund statt eines erkennbaren Hinweises. Beide
  Richtungen sind jetzt dieselbe, klar benannte: wie ein toter Sensor, mit
  Karenzzeit statt Sofortsperre, und einem Grund, den Panel und Export als
  „Sensor tot" statt als Wetterereignis anzeigen.
- **Eine Invertierung war nur für Zahlen möglich, nie für Schalter oder
  Zustandslisten.** Ein Regenkontakt, dessen „aus" eigentlich „nass"
  bedeutet, oder ein Frostmelder, dessen „an" eigentlich „warm" heißt,
  konnte das nirgendwo eintragen – die Invertierung griff ausschließlich im
  Zahlenzweig. Am gefährlichsten beim Wetterschutz: ein so verdrahteter
  Regenkontakt hätte eine Markise oder ein Dachfenster bei echtem Regen
  lautlos für „trocken" gehalten.
- **Der Invertier-Schlüssel des Markisen-/Dachfensterschutzes wurde beim
  Speichern verworfen**, unabhängig vom Punkt darüber – `resolve_guard_config()`
  kannte ihn nicht in seiner eigenen Schlüsselliste. Gespeichert, im Formular
  sichtbar (nach diesem Update), wirkungslos gewesen wäre er trotzdem.

### Neu
- **Eine Checkbox „Bedeutung umkehren"** an jeder Bedingung mit Schalter oder
  Binärsensor – bei den Beschattungs- und Schließbedingungen eines Bereichs
  ebenso wie am Markisen-/Dachfensterschutz. Frost und Eis behalten ihre
  bisherige Vorgabe (umgekehrt vergleichen), alle anderen Bedingungen starten
  weiterhin unverändert.
- **Der Export warnt jetzt auch bei Regen und Frost vor einer unplausiblen
  Einheit**, genau wie bisher schon beim Wind (m/s neben einer Schwelle, die
  nach km/h aussieht). Eine Regenrate (mm/h) mit einer Schwelle aus dem
  Bereich einer Tagessumme lässt den Schutz kaum greifen; eine Tagessumme mit
  einer Raten-Schwelle verwechselt sperrt dagegen ab dem ersten Tropfen bis
  zum Reset des Sensors. Eine Frostschwelle in °F, aber nach °C gedacht (oder
  umgekehrt), wird so gut wie nie erreicht.

### Was ändert sich für mich?
Ein gewöhnlicher Wind-, Regen- oder Frostsensor mit der natürlichen
Bedeutung (an/hoher Wert = Gefahr) verhält sich unverändert. Wer einen Regen-
oder Frostslot am Schutz konfiguriert, aber die Schwelle nie eingetragen hat,
sieht ab jetzt „Sensor tot" statt einer stillen Dauersperre oder einer
stillen Dauerfreigabe – die Einstellung selbst gehört trotzdem nachgetragen.
Wer einen Sensor hat, dessen „aus" die eigentliche Gefahr bedeutet, kann das
jetzt über die neue Checkbox eintragen; vorher gab es dafür keinen Weg.

## [2.21.4]

Eine Rückmeldung zu 2.21.3, und diesmal war nichts kaputt: **die Beschriftung
sagte „offen", der Fahrweg meint „offen oder gekippt"** – und wer ein gekipptes
Fenster hat, ordnet die beiden Haken seinem Fall gar nicht zu.

### Geändert
- **„Nachholen wenn Fenster offen" heißt jetzt „Nachholen wenn Fenster offen oder gekippt"** (c.radi). Gemeldet als „wenn das Fenster auf gekippt steht, wird der Rollladen gar nicht geschlossen". Genau so ist es gedacht: mit der Nachholfunktion wird die Abendfahrt vorgemerkt und erst beim Schließen des Fensters ausgeführt – bis dahin bleibt der Rollladen stehen. Wer stattdessen die Kipp-Position angefahren haben will, setzt den Haken darunter. Nur hieß der „Bei **offenem** Fenster schon auf die Lüftungsposition fahren", und beide Hinweistexte sprachen ebenfalls nur von „offen". Beschriftungen und Hinweise nennen jetzt beides und sagen, welche Position gefahren wird; in allen elf Sprachen.
- **Der Export erklärt die vorgemerkte Fahrt selbst.** Steht die Nachholfunktion an und der Haken darunter aus, sagt der Bericht am betroffenen Rollladen, dass zur Schließzeit **gar nichts** fährt, solange ein Fenster offen oder gekippt ist – samt der beiden Positionen, die mit dem Haken gefahren würden, und dem Zustand, den der Kontakt gerade meldet. Zweite Meldung dieser Art nach 2.18.0 („im Schlafzimmer hat sich gar nichts bewegt"), und beide Male stand die Antwort in keiner Zeile des Berichts.

### Was ändert sich für mich?
Am Verhalten **nichts** – es ändern sich nur Beschriftungen und der Export.
Wer bisher dachte, ein gekipptes Fenster sei von der Nachholfunktion nicht
betroffen, findet die Einstellung jetzt dort, wo er sie sucht.

## [2.21.3]

Eine Meldung, ein Fehler – und die Zahl im Bericht war der ganze Hinweis:
**der Rollladen parkte auf 74 %, einem Wert, der in keiner Einstellung steht.**

### Behoben
- **Beim Schließen des Fensters blieb der Rollladen auf einer Zwischenstellung stehen** (c.radi). Sein Fenstergriff meldet offen, gekippt und geschlossen; offen und gekippt wurden korrekt angefahren, beim Schließen landete er auf 74 % – weder seine Schließposition (0 %) noch eine der Fensterpositionen (100 % / 15 %). Ursache: beim Schließen fährt der Rollladen auf die Höhe zurück, auf der er **vor** dem Öffnen des Fensters stand, und diese Höhe wurde als Momentaufnahme der gemeldeten Position gemerkt. Wer abends das Fenster öffnet, während die Automatik den Rollladen noch herunterfährt, merkt sich damit eine Zahl mitten aus dem Fahrweg – und fährt später genau dorthin zurück. Gemerkt wird jetzt, wo der Rollladen **steht**: solange er fährt, gilt das Ziel, das die Automatik ihm zuletzt geschickt hat.
- **Dasselbe beim automatischen Lüften.** Der Minutentakt konnte die Abendfahrt mitten im Weg treffen und sich ebenfalls eine Durchgangszahl als Rückfahrhöhe merken.

### Was ändert sich für mich?
Nichts, solange Fenster nur bei stehendem Rollladen bewegt werden. Wer das
Fenster öffnet, während der Rollladen gerade fährt, bekommt beim Schließen
jetzt die Position, auf die die Automatik unterwegs war – bisher blieb er auf
einer zufälligen Zwischenhöhe stehen und rührte sich bis zur nächsten
geplanten Fahrt nicht mehr.

Ein Antrieb, der Home Assistant **nicht** meldet, dass er gerade fährt (kein
`opening` / `closing`), verhält sich unverändert – dort ist von außen nicht zu
erkennen, dass die gemeldete Position nur eine Durchgangszahl ist.

## [2.21.2]

Zwei Rückmeldungen zu 2.21.1, beide berechtigt – und die erste war ein Fehler,
den man nicht sehen konnte: **eine Kipp-Position unterhalb der Mindesthöhe des
Aussperrschutzes wurde nie gefahren.**

### Behoben
- **Der Aussperrschutz klemmte auch bei gekipptem Fenster** (bjoerg). Sein Fenstergriff meldet `open` / `tilted` / `closed`, die Kipp-Position steht auf 30 %, die Mindesthöhe auf 95 % – gefahren wurden immer 95 %. Nachgerechnet: der Zustand wird richtig erkannt und die Kipp-Position richtig bestimmt, und dann klemmt der Schutz sie hoch. Eine Kipp-Position unterhalb der Mindesthöhe war damit **grundsätzlich unerreichbar**: gespeichert, im Formular sichtbar und wirkungslos. Der Aussperrschutz gilt jetzt nur noch bei **ganz geöffnetem** Fenster – durch einen Kippspalt steigt niemand, dort gibt es den Fall nicht, gegen den er schützt. Für zweiwertige Kontakte ändert sich nichts: die melden „offen", nie „gekippt".

### Geändert
- **Der Kopierknopf überträgt jetzt auch die Bereiche** (TanjaHH). Bisher blieben sie außen vor, mit der Begründung, genau die Bereichszuordnung unterscheide zwei sonst gleiche Rollläden. In der Praxis ist es umgekehrt: wer „Einstellungen übernehmen von …" drückt, will einen zweiten Rollladen wie den ersten – und der hängt fast immer an denselben Bereichen. Entität, Name und Fenstersensoren bleiben weiterhin unangetastet, die Geräteart ebenso.

### Was ändert sich für mich?
Wer einen Aussperrschutz **und** eine Kipp-Position unterhalb der Mindesthöhe
eingestellt hat, bekommt ab jetzt die Kipp-Position, die dort steht. Genau das
war die Absicht beim Eintragen – vorher wurde sie stillschweigend überschrieben.

## [2.21.1]

Vier Meldungen an einem Tag, und die erste war ein Fehler von mir aus 2.20.0:
**das Bearbeiten-Formular ließ sich nicht mehr öffnen.**

### Behoben
- **„awning is not defined" beim Bearbeiten oder Anlegen** (Wolf, charly166, TanjaHH, hollizone). Beim Einbau der Dachfenster habe ich eine Variable umbenannt und zwei Verwendungen übersehen. Betroffen war der Block „Einstellungen übernehmen von …" – und den gibt es erst **ab dem zweiten Eintrag derselben Geräteart**. Deshalb ging der erste Rollladen und der zweite nicht, deshalb ging es auf dem einen Gerät und auf dem anderen nicht. Gültige Syntax, also fand `node --check` nichts davon. Das Panel wird jetzt bei jedem Push vollständig durchgerendert – alle Ansichten, alle Formulare, alle Bereichsmodi, ausdrücklich mit mehreren Einträgen je Art.
- **Ein Dachfenster wurde aufgerissen statt geschlossen, wenn die Bedingung wegfiel** (gefunden beim Nachstellen von hollizones Fall). Die Freigabe fuhr auf `position_open` – bei einer Markise heißt das „eingefahren", bei einem Fenster „weit auf". Sobald der Raum abkühlte, stand das Fenster offen. Die Ruhestellung kommt jetzt aus der Geräteart, genau wie beim Schutz.
- **`resume_automation` ließ einen ganz geschlossenen Rollladen stehen** (pcsv17). Der Dienst las „gilt als unten" – ein Merker, der sagt, wohin zuletzt *gefahren* wurde, nicht, wo die Automatik ihn *haben will*. Wer von Hand zufährt, landet darin, und resume zementierte damit genau die Übersteuerung, die es aufheben soll. Jetzt wird die Tageshälfte aus dem Zeitplan abgeleitet: steht als Nächstes eine Abwärtsfahrt an, gehört der Rollladen bis dahin nach oben. In einem Bereich **ohne** Zeitplan wird bewusst keine Endlage erfunden.

### Neu
- **Die Listen sind nach Namen sortiert** (charly166) – Rollläden, Markisen und Dachfenster, mit Umlauten und Zahlen in der richtigen Reihenfolge.
- **Der Export erklärt ein Dachfenster, das nichts tut** (hollizone): kein Bereich, Sonnenschutz im Bereich aus, oder keine Bedingung hinterlegt. Ohne die öffnet ein Dachfenster nie – es fährt in keinem Zeitplan mit.
- **Der Export erkennt einen Kipp-Zustand, den der Kontakt nicht melden kann** (bjoerg). Ein `binary_sensor` kennt nur „an" und „aus". Steht dort trotzdem ein Kipp-Zustand, wird die Kipp-Position nie gefahren – und der Wechsel von offen auf gekippt ist für den Sensor **keine Änderung**, es kommt also kein Ereignis an. Von aussen sieht das aus, als hänge die Abfrage des Fenstergriffs.

## [2.21.0]

pcsv17 im Forum: „Ich möchte tagsüber mein Baby hinlegen. Dafür habe ich mir
einen Schalter gebaut, damit das Rollo auf circa 20 % runterfährt. Wenn ich den
Schalter deaktiviere, fährt das Rollo wieder hoch. Danach macht die Automatik
aber leider nicht mehr weiter."

Erst nachgerechnet, und dabei kam ein Fehler heraus, der nicht in seiner Frage
stand: **die Beschattung merkt nicht, wenn jemand den Rollladen von aussen
wegfährt.**

### Behoben
- **Die Beschattung holte einen von aussen verstellten Rollladen nie zurück.** Solange der Merker „ist beschattet" steht, folgt sie nur einer geänderten *Zielposition* – dass der Rollladen längst woanders steht, weil ihn ein eigener Schalter oder eine eigene Automation gefahren hat, sieht sie nicht. Der Rollladen stand danach offen in der Sonne, und der Merker sagte weiterhin „beschattet". Behoben nicht dadurch, dass die Beschattung ihn eigenmächtig zurückholt – das wäre das Gegenteil dessen, was jemand will, der gerade bewusst abgedunkelt hat –, sondern über den neuen Dienst unten.

### Neu
- **`shutter_pilot.resume_automation` – „Automatik wieder übernehmen".** Genau der Trigger, nach dem pcsv17 gefragt hat: der Dienst löscht die manuelle Übersteuerung, vergisst den Beschattungs-Merker und fährt **sofort** auf die Position, die gerade gilt – die Beschattungshöhe, wenn beschattet werden soll, sonst offen oder geschlossen je nach Tageshälfte. Beide Angaben sind optional: `entity_id` für einzelne Rollläden, `area_id` für einen Bereich, ohne beides gilt er fürs ganze Haus.

  ```yaml
  action: shutter_pilot.resume_automation
  data:
    entity_id: cover.kinderzimmer
  ```

  Bewusst ein Dienst und nichts, was von allein geschieht: nur wer im Raum steht, weiß, wann das Nickerchen vorbei ist. Automatisch ausgelöst würde er den Rollladen eine Minute nach dem Abdunkeln wieder hochziehen.

### Was ändert sich für mich?
Nichts, solange der Dienst nicht aufgerufen wird. Wer eigene Schalter oder
Automationen für einzelne Rollläden gebaut hat, hängt den Dienst ans Ende –
danach macht die Automatik nahtlos weiter, ohne dass „Automatik hat Vorrang"
in den Bereichseinstellungen umgestellt werden muss.

## [2.20.0]

Ein Wunsch aus dem Forum (hollizone): **eine Regensteuerung für Dachfenster,
gerne über eine externe Wetterstation.** Gebaut nicht als zweites Datenmodell,
sondern als dritte Geräteart neben Rollladen und Markise – denn der Schutz, der
eine Markise bei Sturm hereinholt, ist derselbe, der ein Dachfenster bei Regen
zuzieht. Nur die sichere Stellung liegt am anderen Ende.

### Neu
- **Dachfenster als eigene Geräteart**, mit eigenem Tab neben den Markisen. Ein Dachfenster fährt in keinem Zeitplan mit: geöffnet wird es über die Bedingungen seines Bereichs – üblich ist die Innentemperatur, „über 24 °C kippen, unter 22 °C wieder zu" –, geschlossen über den Schutz. Drei Stellungen: **geschlossen** (die sichere, dorthin fährt der Schutz), **Lüftungsstellung** (so weit öffnet es, solange die Bedingungen gelten) und **ganz offen** (nur für den Knopf von Hand). Fensterkontakt, Aussperrschutz, Lamellen und Nachholfahrt gibt es dort nicht – der Cover *ist* das Fenster.
- **Regen-, Wind- und Frostschutz für Dachfenster.** Dieselben drei Sensoren wie bei den Markisen und dieselbe Mechanik: Binärsensor, Zahlenwert mit Ein- und Ausschaltschwelle oder Zustandsliste, dazu eine Sperrzeit je Sensor. Nach dem letzten Tropfen bleibt das Fenster die eingestellte Zeit zu und öffnet erst danach wieder – sofern die Bedingung noch gilt. Ein Sensor, der nichts mehr meldet, sperrt sofort und schließt nach einer Karenz: an einem Fenster heißt „ich weiß es nicht" zu.
- **Ein bestehender Rollladen lässt sich übernehmen.** Trägt schon ein Eintrag dieselbe Cover-Entität, bietet das Formular an, ihn als Dachfenster zu übernehmen – und räumt dabei die Schlüssel weg, die dort nichts bedeuten.
- **`sensor.shutter_pilot_status` zählt Dachfenster getrennt** (`windows_open`, `windows_closed`, `windows_unknown`). Ein gekipptes Dachfenster macht das Haus nicht „offen", genauso wenig wie eine eingefahrene Markise es „zu" macht.

### Geändert
- **Die Geräteart wird jetzt positiv gefragt.** Der Zeitplan-Filter hieß „alles außer Markisen" – und hätte ein Dachfenster stillschweigend mitgenommen, abends zugefahren und vom Fensterkontakt behandelt. Was aufgezählt gehört, sind die Teilnehmer, nicht die Ausnahmen. Für bestehende Anlagen ändert sich dadurch nichts: ein fehlender Schlüssel ist weiterhin ein Rollladen, es gibt keine Migration.

> ⚠️ **Ein Hinweis, der zur Sache gehört:** Zwischen dem ersten Tropfen und dem
> geschlossenen Fenster liegen die Wetterstation, Home Assistant und die
> Laufzeit des Motors. Bei einem plötzlichen Schauer ist Wasser im Raum, bevor
> das Fenster zu ist. Ein Regensensor **am Fenster selbst** – Velux und Roto
> haben so etwas – schließt ohne diese Kette. Shutter Pilot ist der Komfort
> obendrauf, nicht der Ersatz dafür. Derselbe Hinweis steht im Formular.

## [2.19.0]

Ein Beitrag, zwei Funde – und der eine erklärt eine Beobachtung, für die es
bisher keine Erklärung gab: **ein leer gelassenes Schwellenfeld wurde als 0
gespeichert.** „Leer" heißt laut dem Hinweis darunter „gleicher Wert wie
Beschatten ab"; 0 heißt an einem Helligkeits-, Strahlungs- oder Windsensor
etwas völlig anderes, nämlich „nie wieder aufheben".

### Behoben
- **Ein geleertes Zahlenfeld wurde zu 0** (bjoerg). „Während eines Gewitters fiel die Helligkeit auf rund 6000 lx, die Beschattung blieb trotzdem unten. Beim zweiten Wert habe ich nichts eingetragen." Beides stimmte: der Feld-Helfer des Panels machte aus einer leeren Eingabe `Number("")` – und das ist 0, nicht „leer". Damit stand als Aufhebepunkt eine echte Schwelle, die ein Lux-Sensor nie unterschreitet: einmal ausgelöst, blieb die Bedingung bis zum nächsten Neustart erfüllt. Betroffen waren **alle** Schwellenpaare, die auch leer bleiben dürfen – die vier Beschattungsbedingungen, abweichendes Schließen, Frost, Lüften, „nicht hochfahren" und der Markisenschutz. Beim Wind war es am schärfsten: „Einfahren ab 0" heißt, dass die Markise gar nicht mehr ausfährt. Leere Felder bleiben jetzt leer.
- **Der Export benennt einen bereits gespeicherten Aufhebepunkt bei 0.** Die Reparatur oben verhindert nur neue Fälle; wer den Wert schon in der Konfiguration stehen hat, merkt sonst nichts davon. In der Bedingungstabelle steht dafür jetzt ein Hinweis samt der Zahl, die stattdessen gemeint war.
- **Gelöschte Bereiche und Rollläden ließen ihre Entitäten stehen** (bjoerg, gemeldet über Spook: „Nicht existierende Entität registriert von: Shutter Pilot"). `delete_shutter` räumte im Entitätsregister gar nichts auf, `delete_area` nur den Automatik-Schalter – der Sonnenschutz-Schalter, der Sensor „nächste Fahrt" und der Binärsensor „Sonnenschutz aktiv" blieben zurück. Das ist nicht nur unordentlich: die entity_id bleibt belegt, ein wieder angelegter Rollladen bekommt deshalb `..._2`, und die Konfiguration zeigt weiter auf die alte. Beide Befehle räumen jetzt vollständig auf.

### Unverändert, aber der Vollständigkeit halber
- **Ein Regensensor, der „nass"/„trocken" anzeigt, braucht kein Textfeld.** Das ist ein `binary_sensor` mit `device_class: moisture`; sein Zustand *ist* `on`/`off`, „Nass"/„Trocken" ist nur die Anzeige von Home Assistant. Das Formular zeigt dort zu Recht den Hinweis „‚on' gilt als Gefahr" statt einer Zustandsliste. Die Zustandsliste aus 2.18.0 ist für Sensoren gedacht, deren Zustand wirklich ein Wort ist.
- **„Manuelle Position" steht im Bereichsformular unter „Kalender & manuelle Bedienung"**, nicht unter „Grunddaten". Die Angabe im Forum war falsch, das Feld ist da.

## [2.18.0]

Vier Beiträge, und drei davon beschreiben dieselbe Stelle: **der Fensterkontakt
erreichte nur den (nahezu) geschlossenen Rollladen.** Die Prüfung dahinter war
richtungsblind – sie soll verhindern, dass ein offenes Fenster mittags einen
offenen Rollladen herunterzieht, sperrte damit aber auch den Aussperrschutz
aus. Und der ist auf diesem Weg das Einzige, was überhaupt nach *oben* fährt.

### Behoben
- **Der Aussperrschutz griff nicht, wenn der Rollladen halb offen stand** (pcsv17, in Wolfs Export ebenso). „Das Rollo fährt nur in diese Position, wenn es vorher ganz geschlossen war. Wurde es manuell auf z. B. 45 % gefahren und ich öffne dann die Tür, passiert nichts." Genau so war es. Die Prüfung fragt jetzt zusätzlich, in welche **Richtung** die Fahrt ginge: würde sie den Rollladen öffnen – und mehr macht der Aussperrschutz nicht –, wird gefahren, egal wo er steht. Ihr eigentlicher Zweck bleibt: ohne Aussperrschutz zieht ein offenes Fenster einen offenen Rollladen weiterhin nicht herunter.
- **Die Kontrollkästchen im Formular sahen aus wie Eingabefelder** (bjoerg). „Bei einigen Anhaak-Kästchen ist es ein wenig schwierig die Zugehörigkeit zu erkennen." Das war kein Geschmacksurteil, sondern eine Regel zu viel: `width:100%` galt samt Rahmen und Polsterung auch für Kontrollkästchen, aus dem Haken wurde ein formularbreiter Kasten, das Häkchen stand mittig darin und die Beschriftung rutschte in die Zeile darunter. Haken und Text stehen jetzt nebeneinander, und zwischen den Einstellungen liegt eine feine Trennlinie – genau das Gewünschte.
- **Ein Schutzsensor mit Textzuständen sperrte die Markise dauerhaft** (bjoerg). „Mein Regensensor liefert nur ‚nass' und ‚trocken'." Das Formular bot dafür nur Zahlenfelder an, und im Markisenschutz gilt ein Wert, der sich nicht mit der Schwelle vergleichen lässt, als **Gefahr** – die Markise fährt ein und nie wieder aus, während daneben eine Schwelle steht, die so aussieht, als würde sie geprüft. Die Zustandsliste, die es bei den Beschattungsbedingungen längst gibt, steht jetzt auch hier; der Export benennt den Fall zusätzlich.
- **Die festgestellten Reiter blieben auf manchen Android-Tablets nicht stehen** (Wolf). Der Rückfall `overflow-x:hidden` macht das Panel selbst zum Scrollbereich, und ein „sticky" Element darin klebt an nichts. Auf Browsern, die `overflow:clip` kennen, fiel das nicht auf – auf älteren WebViews schon, und deshalb funktionierte dasselbe Panel auf dem Telefon und auf dem Tablet nicht. Der Rückfall ist weg; breite Inhalte scrollen ohnehin in ihrem eigenen Rahmen.
- **Das Lux-Zahlenfeld ließ sich auf dem Tablet nicht ändern** (Wolf). Das Feld zeichnete sich bei jedem Tastendruck neu; auf manchen Android-WebViews springt dabei der Cursor oder das Zeichen geht verloren. Der Wert wird weiterhin bei jedem Tastendruck übernommen, neu gezeichnet wird erst beim Verlassen des Feldes.

### Neu
- **Ein Block für alle Bereiche oben im Dashboard** (Smons, Linos). Alle Rollläden hoch, Stop, runter, Sonnenschutz und Lüften mit einem Klick; Automatik und Beschattung für alle Bereiche an oder aus; und die Werte, die man sonst je Bereich nachschlägt: Sonnenauf- und -untergang, aktuelle Elevation und Azimut, Höchsttemperatur und Wetterlage von heute.
- **`area_id` ist bei allen Gruppen-Diensten optional** (Smons, Linos – „für das HA-Dashboard"). Ohne Bereich gilt der Dienst für alle Bereiche, „alle Rollläden hoch" ist damit **ein** Aufruf statt einer je Bereich. Dazu neu: `shutter_pilot.stop_group`.
- **`sensor.shutter_pilot_status`** (Linos). Der Primärstatus als Zustand – `open`, `closed` oder `partial` –, alles Weitere als Attribute: die Zahlen je Gruppe und, als Sekundärstatus, `shading_active` und `shading_areas` mit den Namen der gerade beschatteten Bereiche. Markisen zählen getrennt: eine eingefahrene Markise ist in Ruhe, nicht „das Haus ist zu".
- **„Bei offenem Fenster schon auf die Lüftungsposition fahren"** (bjoerg). „Müsste dann aber nicht die Jalousie auf die Position für ‚gekippt' fahren? Im Schlafzimmer hat sich gar nichts bewegt." Richtig – bisher blieb der Rollladen mit vorgemerkter Nachholfahrt einfach stehen. Der neue Haken je Rollladen fährt ihn so weit, wie es der Aussperrschutz zulässt; die volle Fahrt bleibt vorgemerkt und läuft, sobald das Fenster zugeht. **Vorgabe aus.**
- **„My"-Position für Antriebe ohne Positionierung** (Wolf). Somfy RTS und Verwandte kennen eine dritte, am Motor angelernte Stellung; Overkiz bietet sie als `button.<markise>_my_position` an. Entität eintragen und angeben, welchem Prozentwert sie entspricht – jede Fahrt, die höchstens 15 % daneben liegt, drückt dann diesen Knopf. Erst damit bedeutet „Ausfahrlänge nach Sonnenhöhe" an so einem Antrieb überhaupt etwas: ohne sie wird aus jedem Wert ab 50 % „ganz ausfahren".
- **Der Export nennt das Fahrkommando** (bjoerg). „An der Fahrtrichtung ändert es nichts." Aus den Positionen allein ist das nicht zu beantworten: an einem Antrieb ohne Positionierung sendet Shutter Pilot keine Zahl, sondern `open_cover` oder `close_cover` – und welches der beiden „ausfahren" heißt, entscheidet die Verdrahtung. Der Bericht schreibt beide Kommandos samt Position hin, und warnt, wenn die Sonnennachführung an einem Antrieb läuft, der keine Zwischenstellung anfahren kann.

## [2.17.0]

Vier Forumsbeiträge an einem Tag. Drei davon waren Fehler – und zwei davon
hängen zusammen: **die Knöpfe im Dashboard fahren an der halben Automatik
vorbei**, weil sie die `cover`-Dienste direkt aufrufen.

### Behoben
- **Der Aussperrschutz galt bei den Dashboard-Knöpfen nicht** (Linos). „Ich habe den Button „Sonnenschutz" betätigt und es sind alle Rollläden gefahren, auch der mit Aussperrschutz." Genau so war es: `close_group` und `sun_protect_group` klemmen die Zielposition seit jeher, die Knöpfe im Panel aber rufen die `cover`-Dienste direkt auf – damit Home Assistant die Rechte je Entität prüft und das Panel auch für Nicht-Admins bedienbar bleibt (2.7.1). Der Aussperrschutz war damit an genau der Stelle wirkungslos, an der man ihn am ehesten auslöst: mit offener Terrassentür daneben. Jetzt klemmen **Runter, Sonnenschutz und Lüften** auch dort auf die Mindesthöhe. Zweite Stelle für dieselbe Regel, aus demselben Grund wie beim Markisenschutz – die Alternative wäre ein Loch in der Rechteprüfung.
- **Die Gruppenknöpfe eines Bereichs fuhren abgeschaltete Rollläden mit** (Linos, c.radi). „Betätige ich den ‚hoch'-Button werden beide Rolläden bedient, obwohl der linke deaktiviert ist. Der ist aktuell defekt." Ein Gruppenknopf ist der Bereich, der handelt – der Schalter am Rollladen gilt also, und er steht zwei Zeilen über dem Knopf. **Die Knöpfe in der Rollladenzeile fahren ihn weiterhin**: genau damit prüft man ihn nach der Reparatur. Die Dienste `open_group`/`close_group` bleiben ebenfalls unverändert, sie sind der Weg „von Hand".
- **Von Hand zufahren sperrte das automatische Hochfahren – dauerhaft** (Smons). Wer abends selbst schließt (Wandschalter, eigene Automation, der Runter-Knopf im Dashboard), erzeugt eine Position mit der Quelle „manuell". Bei der Übersteuerungs-Einstellung „nie" blockiert die das Öffnen bis zum nächsten Schließen – und gelöscht wurde der Merker nur von einer *automatischen* Fahrt. Wer immer von Hand schloss, bekam also nie wieder ein automatisches Auf. Jetzt gilt: eine Handposition, die **eine der Schließpositionen dieses Rollladens** ist, ist keine Übersteuerung, sondern das, was die Automatik selbst gefahren wäre. Eine Position dazwischen bleibt eine Übersteuerung wie bisher.
- **Eine blockierte Fahrtrichtung fror die andere ein** (c.radi). „Der Bereich fährt weder hoch noch runter." Die Merker „gilt als oben/unten" hielten einen Rollladen von der nächsten Fahrt in dieselbe Richtung ab und wurden bisher nur von eigenen Fahrten gepflegt. Blieb das morgendliche Hochfahren einmal aus, galt der Rollladen für immer als „unten" – und die Abendfahrt fiel ab da ebenfalls aus, auch wenn man ihn zwischendurch von Hand hochzog. Fahrten von Hand werden jetzt mitgeschrieben, aber nur an den beiden Enden: eine Position dazwischen sagt nichts darüber, in welcher Tageshälfte der Rollladen steht.
- **Lüften kannte den Aussperrschutz nicht.** `ventilate_group` fährt nach unten wie jedes Schließen, klemmte die Position aber als einziger Fahrweg nicht.
- **Der Dateiname des Exports stand in UTC**, der Kopf des Berichts in Ortszeit. Zwei Stunden Unterschied – beim Vergleich zweier Exporte sah der neuere nach dem älteren aus.

### Neu
- **Zweite Beschattungsposition** (pcsv17). „Wäre es möglich, eine 2. Beschattungsposition anzulegen, die binär aktiviert wird, oder die eine Beschattungsposition variabel per Entität zu verändern?" Beides. Die **Bedingung** steht am Bereich, die **Position** am Rollladen – dasselbe Paar wie beim abweichenden Schließen, und dieselbe Bedingungsmechanik: Schalter, Helfer, Zeitplan, Zahlenwert mit Hysterese oder Zustandsliste. Sie greift **sofort**, auch mitten in einer laufenden Beschattung. Stufenlos geht über eine **Entität** (`input_number`, Template-Sensor, alles was 0–100 liefert); die gewinnt über beide festen Positionen. Ein unlesbarer Wert lässt die eingestellte Position gelten – eine Beschattung, die wegen eines Templates aussetzt, wäre der schlechtere Ausfall.
- **Einen Rollladen von der Beschattung ausnehmen** (Linos). „Wie schließe ich den Rollladen generell aus dem Beschatten aus?" Bisher nur über den Automatik-Schalter – und der hält auch das Öffnen am Morgen an. Der neue Haken **„An der Beschattung teilnehmen"** nimmt nur die Beschattung heraus; Zeitplan, Lüften und Fensterkontakt laufen weiter. Wer ihn abwählt, während der Rollladen gerade beschattet ist, bekommt ihn freigegeben statt eingefroren.
- **Der Export beantwortet „warum fährt er morgens nicht hoch"**. Bisher stand dort nichts dazu: jede Sperre auf diesem Weg ist lautlos und hinterlässt keinen Merker – zu sehen war nur, dass nichts gefahren ist, und das ist das Symptom. Der Bericht nennt jetzt je Rollladen den Hauptschalter, die Bereichs- und Rollladenautomatik, die Wochenend- und „nicht hochfahren"-Sperre und eine blockierende Handposition **samt ihrem Wert**.
- Der Export nennt außerdem die **gerade geltende Beschattungsposition** und woher sie kommt (feste Position, zweite Position, Entität) – und warnt, wenn eine zweite Position hinterlegt ist, für die es im Bereich keine Bedingung gibt.

### Geändert
- Die Merker im Export heißen jetzt **„gilt als oben"** und **„gilt als unten"**. Sie hießen „heute schon hoch-/runtergefahren", und das stimmte schon vorher nicht ganz – sie überleben den Tageswechsel und werden seit dieser Version auch von Fahrten von Hand gesetzt.

## [2.16.0]

Zwei Forumsbeiträge, vier Wünsche – und ein Fund in Wolfs Export, nach dem
niemand gefragt hatte.

### Neu
- **Vierter Betriebsmodus: „Kein Zeitplan"** (malleYay). „Ich würde Shutter Pilot gerne nur für den Sonnenschutz verwenden – gibt es eine Möglichkeit, keinen der 3 Steuerungsmodi zu verwenden?" Bisher nicht: die Bereichsautomatik auszuschalten nimmt die Beschattung mit, und ein Bereich ohne gewählten Modus fällt auf „Zeit" zurück und fährt um 07:00 und 19:00. Der neue Modus fährt weder nach Uhr noch nach Lux oder Sonnenstand – **Sonnenschutz und Lüften laufen weiter**. Wichtig dabei: **am Ende des Beschattungstags wird immer geöffnet**, ohne dass man den Haken aus 2.15.0 setzen müsste. Ohne Zeitplan gibt es keine Abendfahrt, die den Rollladen von der Beschattungshöhe holt – er stünde sonst für immer dort. Derselbe Modus ist auch die richtige Wahl für Bereiche, in denen nur Markisen hängen: Scheduler und Helligkeitsmodus filtern Markisen ohnehin aus, die Lux-Schwellen dort waren immer schon wirkungslos.
- **Die Tab-Leiste bleibt beim Scrollen oben stehen** (Wolf). Für jeden Wechsel zwischen Dashboard, Bereichen und Einstellungen musste man vorher erst wieder ganz nach oben.
- **Lux-Schwellen ohne Deckel** (Wolf). „Mir sind die 1000 Lux als Schwelle zum Hochfahren zu niedrig." Der Schieber endete bei 1000 – für einen Außensensor, der im Sommer Zehntausende Lux meldet, um zwei Zehnerpotenzen zu wenig. Neben dem Schieber steht jetzt ein Zahlenfeld, das jeden Wert nimmt; der Schieber deckt weiterhin den Feinbereich ab.

### Behoben
- **Shutter-Pilot-eigene Schalter und Sensoren standen in *jedem* Auswahlfeld ganz oben** – auch dort, wo sie nie hingehören. Das Vorziehen war für die Bedingungsfelder gebaut (dort ist es richtig und gewollt), galt aber für Wind-, Regen-, Frost-, Helligkeits-, Temperatur- und Sondertage-Sensor genauso. Zwei Anlagen sind dadurch schon in eine Rückkopplung gelaufen: ein Auto-Schalter als Windsensor (meldet dauerhaft „an", also dauerhaft Sturm, also fährt die Markise nie wieder aus) und der eigene Sonnenschutz-Sensor als Sondertage-Sensor (kippt mitten am Tag zwischen Wochentags- und Wochenendzeiten). In Messfeldern stehen sie jetzt nicht mehr vorne, und wer dort einen einträgt, bekommt eine Warnung unter dem Feld. Vorhersage-Sensoren sind ausgenommen: die kommen von der Wetter-Entität, nicht aus einer Entscheidung dieser Integration.

### Geändert
- **Das Bereichsformular zeigt ohne Zeitplan nur noch, was wirkt.** Zeitplan- und Kalenderabschnitt sind dann weg, die Abschnitte für abweichendes Schließen, Frost, „nicht hochfahren" und die Licht-Folgeaktion tragen einen Hinweis: sie hängen alle an einer Fahrt nach oben oder unten, die es dort nicht gibt. Gespeicherte Werte bleiben unangetastet und gelten wieder, sobald ein Modus gewählt ist.
- **Der Export benennt Bereiche ohne Zeitplan** – und warnt, wenn dort auch der Sonnenschutz aus ist: dann fährt der Bereich gar nichts, und jede einzelne Einstellung sieht für sich plausibel aus.

## [2.15.0]

Zwei Wochen Forum in einem Zug: vier Fehler und vier Wünsche, dazu drei
Antworten, für die es keinen Code brauchte.

### Neu
- **Sonnenschutz je Bereich abschaltbar** (MartyBr). Ein eigener Schalter `switch.shutter_pilot_sonnenschutz_<Bereich>`, dazu ein Schalter auf der Dashboard-Karte. Bewusst getrennt vom Automatik-Schalter: 35 °C heute und 20 °C morgen ist ein Grund, die Beschattung zu lassen – kein Grund, die Rollläden morgens unten zu lassen. Bisher blieb dafür nur der Beschattungszeitraum in Monaten, und ein Monat ist für einen Wetterumschwung viel zu grob. **Abschalten gibt frei, was gerade beschattet ist** – wer wegen kühlerem Wetter ausschaltet, will nicht bis zum Abend auf halber Höhe sitzen.
- **Am Wochenende gar nicht hochfahren** (c.radi, Linos, hollsten). Ein Haken je Bereich. Er hängt am selben Wochenendbegriff wie alles andere: **ist ein Sondertage-Sensor eingetragen, entscheidet der** – damit gilt der Haken auch für Feiertage, Ferien und Schichtdienst. Wer samstags arbeitet und nur sonntags ausschlafen will, trägt einen Workday-Sensor mit `excludes: [sun]` ein; dann ist Sonnabend ein Arbeitstag. Nur das Hochfahren ist betroffen, Runterfahren und Beschattung laufen weiter.
- **Bedingung „nicht hochfahren"** (Vorschlag von Linos). Ein Bedingungs-Slot je Bereich, gebaut wie alle anderen: an/aus-Helfer, Zeitplan-Helfer, Auswahlliste oder Zahl mit Hysterese. Solange sie zutrifft, bleiben die Rollläden morgens unten – Ferien, Urlaub, Feiertag, Homeoffice, was immer der eigene Helfer weiß. **Ein nicht lesbarer Sensor blockiert nicht**: andersherum bliebe jeder Rollladen unten, bis es jemand merkt.
- **Nur beschatten, was schon offen ist** (charly166, Linos). Beschatten und Öffnen ist derselbe Fahrbefehl mit einer anderen Zahl – ein nachts geschlossener Rollladen wurde von der Beschattung deshalb **hochgefahren**, auf die Beschattungshöhe. Angehakt bleibt er unten, bis er regulär geöffnet hat. Vorgabe aus, damit sich für niemanden ungefragt etwas ändert.
- **Am Ende des Beschattungstags wieder öffnen** (bjoerg). Sinkt die Sonne unter den eingestellten Bereich, blieb der Rollladen bisher auf Beschattungshöhe stehen, bis der Abendplan ihn schließt. Im Sonnenmodus sind das Minuten – im Helligkeits- und Zeitmodus können es Stunden sein, und genau das wurde als „der Sonnenschutz wird nie zurückgesetzt" gemeldet. Angehakt fährt er stattdessen sofort auf. Vorgabe aus.
- **Zweiter Fensterkontakt je Rollladen** (Thsu). Für Doppelflügelfenster mit einem Kontakt pro Flügel. Beide werden zusammen gelesen: das Fenster gilt als offen, sobald einer der beiden es meldet – damit greifen Aussperrschutz, Lüftungsposition und das Nachholen der Fahrt auch dann, wenn nur der zweite Flügel offen steht.

### Behoben
- **Die Markisenschutz-Einstellungen standen nach dem Speichern wieder leer im Formular** (bjoerg, charly166). Gespeichert und angewendet waren sie – der Export zeigte sie ja –, zurückgeschickt wurden sie nie: das Panel bekam nur sechs fest verdrahtete Schlüssel. Wer eine Windschwelle korrigieren wollte, musste raten, was drinsteht. Jetzt kommt alles zurück, was gespeichert ist. **Das ist auch die Ursache hinter einem zweiten Bericht**: eine Markise, die „nie ausfährt", weil beim Neueintragen versehentlich ein Shutter-Pilot-eigener Schalter als Windsensor stand – der meldet dauerhaft „on", also gilt dauerhaft Sturm. Der Export benennt das jetzt ausdrücklich.
- **Der Hinweis zur Sperrzeit stand bei Wind, Regen und Frost derselbe da** (bjoerg). Bei Frost beschrieb der Satz über die Bö sogar das Gegenteil dessen, was die Sperrzeit dort tut. Jetzt drei eigene Texte, in allen elf Sprachen.
- **Der Export widersprach sich in der Zeile „Fensterrichtung"** (in bjoergs Bericht aufgefallen). Sie las die Geometrieprüfung *insgesamt* – also Höhe **und** Richtung. Bei tiefstehender Sonne stand deshalb ein ❌ an einer Richtung, die passte, und der Wert in derselben Klammer sagte das Gegenteil. Die Zeile prüft jetzt nur noch, was sie behauptet.
- **Das Anlegen des neuen Bereichsschalters hätte einen zusätzlichen Neuladen des Config-Entrys während des Starts ausgelöst.** Beim Testen fiel auf, dass der mitten in die erste Beschattungsauswertung fallen kann. Der Schalter schreibt sich deshalb als einziger nicht in die Optionen zurück – gebraucht wird die ID nur im laufenden Prozess.

### Geändert
- **Der Export nennt, warum heute nicht hochgefahren wird** – Wochenende, Sondertag oder Bedingung. Beide Sperren wirken sonst lautlos und hinterlassen keine Spur in den Merkern; da stünde nur, dass nichts gefahren ist.
- **Der Export zeigt den Zustand des Sonnenschutz-Schalters** in der Bereichszeile, getrennt von „nicht eingerichtet".

### Ohne Codeänderung beantwortet
- **Beschattung erst, wenn die Dachfenster zu sind** (hollizone): Das kann die Integration seit 2.6.0. Am Rollladen einen Fensterkontakt eintragen und **„Fahrt nach dem Schließen nachholen"** anhaken – die Beschattung ist einer der Fahrwege, die das benutzen. Steht dann ein Fenster offen, wird die Beschattungsfahrt vorgemerkt und läuft, sobald geschlossen wird. Drei Tests halten das jetzt fest, damit es nicht bei einer Behauptung bleibt.
- **Sonnabend und Sonntag getrennt** (hollsten): Der Sondertage-Sensor kann das. Ein Workday-Sensor mit `excludes: [sun]` macht Sonnabend zum Arbeitstag – dann gelten samstags die Wochentagszeiten und nur sonntags die Wochenendzeiten. Der neue Wochenend-Haken oben richtet sich nach demselben Sensor.
- **Rollläden, die überhaupt nicht automatisch fahren sollen** (DocSpiders Hausmodus, wieder aufgetaucht): dafür gibt es seit 2.5.0 den Auto-Schalter je Rollladen.

## [2.14.0]

Aus dem Forum (DocSpider): „Hausmodus", „Kino Modus" und „Reinigungsdienst"
liegen bei ihm als Helfer vor – und ließen sich als Bedingung nicht auswählen.

### Behoben
- **Helfer waren als Bedingung nicht auswählbar – und wurden, wenn doch eingetragen, stillschweigend ignoriert.** Die Auswahl bot nur `binary_sensor`, `sensor` und `weather` an. Ein `input_boolean` fiel im Hintergrund zusätzlich in den Zahlen-Zweig, ließ sich nicht als Zahl lesen und galt damit als **erfüllt** – die schlechtestmögliche Antwort: beschattet wurde ausgerechnet durch den Zustand hindurch, der es verhindern sollte. Ein an/aus-Helfer wird jetzt wie ein Binärsensor gelesen (`input_boolean`, `switch`, `schedule`), und das gilt für alle Bedingungsfelder – Beschattung, Abweichendes Schließen, Frost, Lüften und den Markisenschutz.

### Neu
- **Helfer stehen in jedem Bedingungsfeld zur Auswahl**: Schalter (`input_boolean`), Auswahl (`input_select`), Zahl (`input_number`), dazu `switch`, `number` und `schedule`. Damit lassen sich Haus-, Anwesenheits- oder Kinomodus ohne einen einzigen Template-Sensor als Bedingung nutzen.
- **Ein Auswahl-Helfer bietet seine eigenen Möglichkeiten als Knöpfe an.** Bisher zeigte das Formular nur den gerade gemeldeten Zustand, alles andere musste man abtippen – und „Urlaub" gegen „urlaub" ging dabei daneben. Jetzt stehen alle hinterlegten Optionen da; ausgewählt werden dürfen mehrere („Urlaub **oder** Abwesend").
- **Der Export zeigt bei einem an/aus-Helfer „an = erfüllt"** statt „ab – / auf unter –". Der Strich las sich wie eine vergessene Schwelle.

## [2.13.0]

Aus GitHub-Diskussion #5 (Fireblade900rr): das Kinderzimmer soll in den
Schulferien morgens dunkel bleiben.

### Neu
- **Beschattung nur zu bestimmten Uhrzeiten.** Elevation, Fensterrichtung, Bedingungen und Beschattungszeitraum beschreiben alle *die Sonne* – für „erst ab neun" gab es bisher nichts. Zwei neue Felder, **beide einzeln optional**: „Beschattung frühestens ab" reicht für sich, eine obere Grenze braucht es nicht. Einstellbar je Bereich und **je Rollladen** – der gefragte Fall ist immer ein einzelnes Zimmer, nicht das ganze Geschoss. Leer am Rollladen heißt: der Bereichswert gilt. Ein Fenster über Mitternacht gibt es bewusst nicht; steht die zweite Zeit vor der ersten, wird die Einstellung verworfen und im Log genannt, statt sie stillschweigend als Umschlag zu lesen.
- Endet die Beschattung an dieser Grenze, wird **sofort freigegeben** – die Haltezeit gilt dafür nicht. Sie ist für durchziehende Wolken da; eine Uhrzeit kommt innerhalb der Haltezeit nicht zurück, und der Rollladen zählte solange weiter als beschattet, was das planmäßige Öffnen zusätzlich blockiert hätte.

### Geändert
- **Der „Workday-Sensor" heißt jetzt „Sondertage-Sensor".** Der alte Name verschwieg seinen wichtigsten Einsatz: Damit lassen sich Feiertage, Urlaub, Schichtdienst **und Schulferien** abbilden. Der Hinweistext nennt jetzt das vollständige Rezept – Ferien-Sensor eintragen, „Hoch Wochenende" auf 09:00, „Runter Wochenende" leer lassen –, mit dem genau die gefragte Ferienregelung ohne eine Zeile Code entsteht. Gespeicherter Schlüssel und Verhalten bleiben unverändert.
- **Der Export nennt die Uhrzeit-Grenze**, wenn eine gesetzt ist: aktuelle Uhrzeit, Fenster und Ergebnis in derselben Zeile wie Elevation und Azimut.

### Behoben
- **Ein Tippfehler in einem Zeitfeld erfand eine Grenze.** Der gemeinsame Zeit-Parser fällt bei unlesbaren Werten auf 06:00 zurück. Für die neuen Felder wäre daraus eine Beschattungssperre jeden Morgen geworden, die niemand eingetragen hat. Sie prüfen jetzt streng auf `HH:MM` und ignorieren alles andere – mit einer Zeile im Log.

## [2.12.0]

Markisen. Nicht als umgedrehter Rollladen, sondern mit dem Teil, der eine
Markise erst betriebssicher macht: Wind- und Regenschutz.

### Neu
- **Eigener Tab „Markisen".** Eine Markise wird dort angelegt statt bei den Rollläden. Sie hat nur zwei Positionen – Ruhestellung (eingefahren) und Beschattung (ausgefahren) –, dazu einen Beschattungsbereich statt Hoch- und Runter-Bereich. **Eine Markise fährt in keinem Zeitplan mit**: weder Uhrzeit noch Helligkeit noch Sonnenauf- und -untergang bewegen sie. Ausgefahren wird sie allein von der Beschattung, und die rechnet mit denselben Regeln wie bei den Rollläden – Sonnenhöhe, Fensterrichtung, Zusatzbedingungen, Saison, Haltezeit.
- **Wind-, Regen- und Frostschutz.** Wind-, Regen- und Temperatursensor stehen global unter Einstellungen und gelten für jede Markise. Beim **Wind** darf eine einzelne Markise abweichen – eigener Sensor oder nur eigene Schwellen –, weil Wind örtlich verschieden ist; Regen und Frost fallen übers ganze Haus gleich und bleiben global. Über der Einfahrschwelle fährt die Markise sofort ein und darf nicht mehr ausfahren; freigegeben wird sie erst wieder unter der zweiten Schwelle **und** nach einer Sperrzeit (Vorgabe 20 min bei Wind, 30 min bei Regen). Eine Bö ist nach zwanzig Sekunden vorbei – die Markise soll trotzdem nicht sofort wieder heraus, und jede neue Überschreitung startet die Zeit von vorn. Dasselbe für Regen und, nach unten vergleichend, für Frost.
- **Der Schutz gilt auch bei ausgeschalteten Schaltern.** Hauptschalter aus, Bereichsautomatik aus, Markisen-Automatik aus: eingefahren wird trotzdem. Das ist eine bewusste Abweichung von der sonstigen Rangfolge. Ein Schutz, der sich versehentlich abschalten lässt, ist keiner; abschalten geht absichtlich, indem der Sensor entfernt wird.
- **Toter Sensor: ausfahren sofort gesperrt, einfahren nach Karenz.** Meldet der Sensor `unavailable` oder `unknown`, weiß niemand, was der Wind tut – ausgefahren wird ab der ersten Sekunde nicht mehr. Eine bereits ausgefahrene Markise wird erst nach einer Karenzzeit (Vorgabe 10 min) hereingeholt, damit ein Sensor, der beim Neustart kurz aussetzt, nicht das ganze Haus einfährt.
- **Ausfahrlänge nach Sonnenhöhe** (optional, Vorgabe aus). Steht die Sonne hoch, reicht wenig Ausfall; sinkt sie, braucht dieselbe Fläche mehr. Zwei Stützpunkte, gerade Linie dazwischen, dazu eine Mindeständerung – ohne die liefe der Antrieb jede Minute ein paar Prozent.
- **Sperr-Sensor je Markise** (`binary_sensor.…_sperre`) mit Grund und Restzeit als Attribute, **Dienst `shutter_pilot.retract_awnings`** für eine angekündigte Sturmwarnung (fährt alle Markisen sofort ein, ohne Staffelung), und das Ereignis `shutter_pilot_awning_retracted` für eigene Benachrichtigungen.
- **Bestehenden Rollladen als Markise übernehmen.** Wer eine Markise erst als Rollladen angelegt hat, wählt sie im Markisen-Tab aus und bekommt einen Knopf dafür. Fenster-, Lamellen- und Schließ-Einstellungen werden dabei gelöscht statt stehengelassen – gespeichert, sichtbar und wirkungslos ist genau die Sorte Einstellung, die der Export seit 2.10.2 anprangert.

### Behoben
- **Antriebe ohne Positionsmeldung ließen sich gar nicht fahren.** Viele Markisenmotoren und etliche ältere Rollladenantriebe kennen nur auf, stop und zu; `cover.set_cover_position` scheitert dort. Seit 2.8.0 wird eine gescheiterte Fahrt jede Minute wiederholt – aus einem stummen Fehler wurde also eine Endlosschleife. Jetzt wird auf „ganz auf" bzw. „ganz zu" ausgewichen, und eine Teilposition an so einem Antrieb steht einmal als Warnung im Log. Betrifft Rollläden genauso.

### Geändert
- **Der Export beantwortet „warum ist die Markise nicht draußen".** Je Markise eine Tabelle mit Wert, Einheit, Schwellen und Ergebnis je Schutz, dazu die Freigabezeit. Warnt außerdem, wenn ein Windsensor in m/s misst und die Schwelle nach km/h aussieht: Faktor 3,6 daneben heißt, die Markise fährt nie ein.
- **Der Auto-Schalter einer Markise heißt „Markise <Name>"** statt „Rollladen <Name>". Bestehende Entitäts-IDs bleiben.

## [2.11.1]

Aus dem Forum, Viktor: ein Rollladen liess sich zweimal anlegen.

### Behoben
- **Derselbe Rollladen konnte mehrfach hinzugefügt werden.** Ein Fehlklick reichte – und mit verschiedenen Bereichen an den beiden Einträgen fuhr der Rollladen im Minutentakt hin und her, weil jeder Eintrag für sich entscheidet und die beiden sich widersprechen. In der Liste sieht man den Doppeleintrag kaum. Das Panel warnt jetzt direkt unter der Auswahl, und der Server nimmt einen zweiten Eintrag für dieselbe Cover-Entität gar nicht mehr an. Den bestehenden Eintrag zu bearbeiten geht unverändert. (Forum, Viktor)

### Geändert
- **Der Export benennt bestehende Doppeleinträge.** Wer den Fehler schon in seiner Konfiguration hat, findet ihn im Bericht statt beim Suchen: die Zeile steht bei beiden Einträgen, mit dem Hinweis, einen davon zu löschen.

## [2.11.0]

Aus dem Forum, hollizone: im Helligkeitsmodus fehlte eine Uhrzeit, zu der
gefahren wird, wenn der Lux-Wert nie hoch genug steigt.

### Neu
- **„Spätestens hochfahren um" und „Spätestens runterfahren um" im Helligkeitsmodus.** In der dunklen Jahreszeit bleibt es tagelang trüb und die Hoch-Schwelle wird nie überschritten – die Zeitfenster helfen dagegen nicht, sie *erlauben* eine Fahrt nur und lösen keine aus. Die neuen Fristen fahren einmal am Tag unabhängig vom Helligkeitswert. **Beide sind standardmäßig aus**, damit sich in bestehenden Anlagen nichts von selbst bewegt. Für das Wochenende gibt es je einen eigenen Wert; bleibt er leer, gilt der Wert der Woche. Ein Rollladen, der bereits in diese Richtung gefahren ist, bleibt stehen – Beschattung und eine manuelle Position haben weiterhin Vorrang, und eine bereits vergangene Frist wird nach einem Neustart nicht nachgeholt. (Forum, hollizone)

## [2.10.3]

Wieder aus Wolfs Export – diesmal aus einer Zeile, über die niemand gestolpert
war, weil sie sauber aussah.

### Behoben
- **„Sonnenhöhe prüfen" wirkte am einzelnen Rollladen nicht.** Der Haken kam in 2.10.1 für Bereich *und* Rollladen. Gespeichert wurde er auch am Rollladen, gelesen nie: die Beschattung fragte dort weiter den Bereich. Wer die Höhenprüfung an einem Fenster abschalten wollte – dem mit dem eigenen Helligkeitssensor –, bekam sie trotzdem. Ab jetzt zählt der Haken am Rollladen, sobald „Eigene Ausrichtung" eingeschaltet ist; ohne diesen Schalter gelten wie bei allen anderen Geometriewerten die Werte des Bereichs. (Forum, Wolf)

### Geändert
- **Der Bericht wird als `.txt` heruntergeladen.** Inhalt und Aufbau bleiben gleich, nur die Endung ändert sich: das Forum nimmt `.md` nicht an, `.txt` schon. Wer den Bericht stattdessen einfügt, merkt keinen Unterschied. (Forum, Wolf)
- **Der Export nennt auch eine abgeschaltete Höhenprüfung, die niemand liest.** Steht sie am Rollladen auf „aus", während „Eigene Ausrichtung" aus ist, dann entscheidet der Bereich – der Haken steht in der Tabelle wie jeder wirksame Wert. Eingeschaltet bleibt er unerwähnt: das ist die Vorgabe und sagt nichts aus.

## [2.10.2]

Aus Wolfs Einstellungs-Export im Forum. Der Bericht hat einen Fehler
aufgedeckt, der noch keinem aufgefallen war – und dabei gleich gezeigt, wo er
selbst in die Irre führt.

### Behoben
- **Der Aussperrschutz galt beim Fensterkontakt nicht.** Er greift an jedem automatischen Fahrweg – nur nicht an dem einzigen, der ausschließlich *bei offenem Fenster* fährt. Wer die Position bei offenem Fenster niedriger eingestellt hatte als die Mindesthöhe des Aussperrschutzes, bekam genau das, was die Einstellung verhindern soll: Terrassentür auf, Rollladen davor zu. Aufgefallen bei einem Rollladen, der beschattet auf halber Höhe stand – seit 2.8.1 erreicht der Fensterkontakt auch den beschatteten Rollladen, und ab da war der Weg offen. Die Zielposition wird jetzt genauso gedeckelt wie bei jeder anderen Fahrt. (Forum, Wolf)
- **„Bericht herunterladen" tat auf Android nichts.** Der Knopf reagierte, die Datei kam nie an. Zwei Ursachen, auf dem Rechner beide unsichtbar: die App verwirft den Klick auf einen Download-Verweis, der nicht in der Seite hängt, und die erzeugte Datei wurde sofort wieder freigegeben, bevor der Download anlief. (Forum, Wolf)

### Geändert
- **Der Export sagt jetzt, wenn die Merker gerade erst geleert wurden.** Jedes Speichern im Panel lädt die Integration neu, und dabei fangen „beschattete Rollläden", „heute schon hochgefahren" und die wartenden Nachhol-Fahrten wieder bei null an. Wer direkt nach einer Änderung exportierte – also fast jeder – bekam eine Tabelle voller Striche und obendrein den Hinweis, dass das in einen Fehlerbericht gehört. Der Bericht nennt jetzt den Zeitpunkt des letzten Ladens und erklärt die leeren Zeilen, statt sie anzuschwärzen.
- **Der Export benennt zwei Einstellungen, die dastehen und nichts tun.** Eigene Werte für Sonnenhöhe und Fensterrichtung am Rollladen, während „Eigene Ausrichtung" aus ist – dann gelten die Werte des Bereichs. Und eine Position für „Fenster offen" an einem Kontakt ohne Kipp-Zustand: der ist zweiwertig, gefahren wird immer die Kipp-Position. Beide Werte stehen in der Tabelle wie jeder andere, und nichts unterschied sie bisher von denen, die wirken.
- **Warnung im Formular, wenn die Lux-Schwellen verkehrt herum stehen.** Hochgefahren wird oberhalb der Hoch-Schwelle, runter unterhalb der Runter-Schwelle. Liegt die Hoch-Schwelle darunter, gilt zwischen beiden Werten beides gleichzeitig – überschneiden sich dann noch die Zeitfenster, pendelt der Rollladen. Dieselbe Art Hinweis wie bei den Bedingungsschwellen seit 2.8.0.

## [2.10.1]

Drei Wünsche aus dem Forum, und einer davon deckte eine Falle auf, die neue
Nutzer seit jeher trifft.

### Neu
- **„Sonnenhöhe prüfen" lässt sich abschalten** – je Bereich und je Rollladen. Wer an jedem Fenster einen Helligkeitssensor hängen hat, will den entscheiden lassen: der misst die Sonne bereits. Die Höhenspanne ist dann eine Zahl, die man raten müsste. Aus heißt: allein die Bedingungen zählen; die Fensterrichtung bleibt davon unberührt. Bestehende Bereiche prüfen unverändert weiter. (Forum, charly166)
- **Raumtemperatur auf der Dashboard-Karte.** Optionaler Sensor je Bereich, rein zur Anzeige – er entscheidet nichts. Ein toter oder fehlender Sensor lässt die Zeile einfach weg. (Forum, hollizone)

### Behoben
- **Ein neu angelegter Bereich beschattete tagsüber nie.** Die Vorgabe für die Sonnenhöhe stand auf **0°–15°** – im Sommer steht die Mittagssonne bei 60°. Wer einen Bereich anlegte, den Sonnenschutz einschaltete, seine Bedingung eintrug und sonst nichts änderte, bekam Beschattung nur kurz nach Sonnenaufgang und vor Sonnenuntergang. Neue Bereiche starten jetzt mit **0°–90°**. Bestehende Bereiche behalten ihre Werte.

## [2.10.0]

### Neu
- **Zwei Bedingungen für „Abweichendes Schliessen".** Bisher gab es nur eine, und „der Tag war warm" allein ist selten die ganze Regel – „und jemand ist zu Hause" ist die andere Hälfte. Die zweite erscheint, sobald die erste steht; sind beide eingetragen, muss abends auch beides zutreffen. Wie beim automatischen Lüften. Bestehende Einstellungen bleiben unverändert, die erste Bedingung behält ihren Schlüssel. (Forum, Linos)

### Behoben
- **Ein wegen offenem Fenster nachgeholter Rollladen blieb am nächsten Morgen unten.** Abends fahren alle runter, einer bleibt wegen offenem Fenster oben und wird vorgemerkt, nach dem Schließen holt er die Fahrt nach – und am nächsten Morgen fährt alles hoch außer ihm. Der Nachhol-Zweig verließ die Schleife, **bevor** die Merker „heute schon hoch-/runtergefahren" gesetzt wurden. Der Rollladen galt damit weiter als „heute hochgefahren", und genau danach filtert der nächste Morgen. (Forum, heinzie)
- **Diagnose und Export zeigten „heute schon hochgefahren" dauerhaft leer.** Beim Beginn eines Fahrzyklus wurde die Merkliste durch eine **neue** ersetzt, während Zeitplan und Helligkeitsmodus weiter auf die alte schrieben. Ab der ersten Fahrt zeigten Diagnose und Export deshalb etwas anderes an als das, wonach tatsächlich entschieden wurde – und der Aufruf selbst blieb wirkungslos. Beide Listen sind jetzt dieselbe.

### Geändert
- **„Beschatten ab" stand auch dort, wo nichts beschattet wird.** Dieselben Felder tragen die Bedingung für Abweichendes Schliessen, Frostschutz und Lüften – beschriftet waren sie überall mit den Wörtern des Sonnenschutzes, samt Hinweis auf „durchziehende Wolken". Außerhalb des Sonnenschutzes heißt es jetzt „Trifft zu ab", und der Hinweis spricht von der Schwelle statt vom Wetter. An der Funktion ändert sich nichts – die Bedingungen hingen nie am Sonnenschutz. (Forum, Linos)

## [2.9.1]

### Geändert
- **Die Abschnitte in den Formularen lassen sich auf- und zuklappen.** Bereich, Rollladen und Einstellungen waren eine einzige lange Bahn – im Bereichsformular über 20 Felder am Stück. Jede Überschrift ist jetzt ein Schalter, und **zugeklappt bleibt sie mit einer kurzen Erklärung stehen**: „Sonnenschutz – Sonnenhöhe, Richtung, Bedingungen", „Kalender & manuelle Bedienung – Feiertage, Zufallsversatz, manuelle Übersteuerung". So ist der Aufbau eines Formulars auf einen Blick zu lesen, statt ihn zu erscrollen. Fünf Überschriften hatten noch gar keine Erklärung – die haben jetzt eine. Was du auf- oder zuklappst, merkt sich der Browser; beim ersten Mal steht der erste Abschnitt offen. Ein zugeklappter Abschnitt ändert nichts an den Werten: gespeichert wird immer der ganze Datensatz. (Forum, Linos)

## [2.9.0]

Ausführliches Feedback von **Linos** im Forum – Aufbau, Beschriftungen und zwei
Fragen, hinter denen echte Lücken steckten.

### Neu
- **Sensor „Vorhersage Tageshöchstwert".** Eine Tagesvorhersage wird im Lauf des Tages fortgeschrieben, und die meisten Quellen setzen sie herunter, sobald die Spitze vorbei ist: um 21 Uhr steht bei „Höchsttemperatur heute" womöglich 25 °C, obwohl es um 15 Uhr 28 °C hatte. Eine Bedingung wie „nur halb schließen, wenn es über 26 °C hatte" wird genau dann geprüft – gegen eine Zahl, die sich klammheimlich davongestohlen hat. Der neue Sensor hält den höchsten Wert des Tages fest und steigt bis Mitternacht nur noch. Für Entscheidungen am Tag nimmt man weiter den laufenden Wert, für Entscheidungen am Abend diesen.
- **Bereich duplizieren.** Knopf in der Bereichsliste: öffnet eine Kopie mit allen Einstellungen zum Umbenennen. ID und Automatik-Schalter bleiben leer, damit die Kopie nicht am Schalter des Originals hängt.

### Behoben
- **„Warte auf passende Sonnenhöhe" stand da, wenn die Sonnenhöhe passte.** Der Text erschien immer dann, wenn die Geometrie stimmte und der Sonnenschutz trotzdem nicht aktiv war – wer 0°–90° einstellte, bekam ihn den ganzen Tag und suchte den Fehler bei der Elevation. Das Dashboard sagt jetzt, woran es wirklich liegt: Sonnenhöhe daneben, falsche Himmelsrichtung, oder Geometrie passt und die Bedingungen fehlen noch.

### Geändert
- **Die beiden Offsets erklären ihr Vorzeichen.** Die Schieber gehen von −60 bis +60, nur stand nirgends, in welche Richtung. Es gilt: Plus verschiebt nach hinten, Minus nach vorn – −15 fährt eine Viertelstunde vor Sonnenaufgang. An der Rechnung ändert sich nichts, es steht jetzt nur dabei.
- **Bereiche stehen überall alphabetisch.** Gespeichert wird weiter in Anlagereihenfolge, angezeigt sortiert – vorher stand derselbe Bereich im Dashboard an anderer Stelle als im Bereiche-Tab.
- **Shutter Pilots eigene Entitäten stehen in der Auswahlliste ganz oben.** Die Vorhersage-Sensoren sind für die Bedingungsfelder gedacht, standen aber irgendwo zwischen tausend fremden Entitäten.

## [2.8.2]

Nacharbeit zu 2.8.1, aus heinzies Diagnose-Datei gelesen.

### Behoben
- **Die Position für „Fenster offen" tat bei den meisten Kontakten nichts.** Ein Kontakt ohne eigenen Kipp-Zustand meldet nur offen und zu; offen und gekippt sind für ihn dasselbe, gefahren wird deshalb die **Kipp-Position** – auch bei „offen". Im Formular standen trotzdem zwei Schieber untereinander, und der obere sah aus wie der zuständige. Wer dort 97 % einstellte, bekam die 98 % vom Feld darunter. Ohne Kipp-Zustand steht jetzt **ein** Schieber da, mit dem Hinweis daneben, warum. Sobald ein Kipp-Zustand eingetragen ist, erscheinen wieder beide.
- **Der Hinweis dazu war schlicht falsch.** Er sagte, die Position gelte, „wenn der Rollladen geschlossen ist" – seit 2.8.1 stimmt das doppelt nicht mehr. Jetzt steht dort, was tatsächlich der Fall ist.

## [2.8.1]

Der Export aus 2.8.0 hat sofort geliefert: MartyBrs Bericht beantwortete seine
Meldung in einer Zeile, und heinzies Fensterkontakt liess sich damit auf zwei
Ursachen zurückführen, von denen jede für sich gereicht hätte.

### Behoben
- **„open" als Fenster-Status traf bei einem `binary_sensor` nie zu.** Das Formular bietet „on", „open", „true" und „offen" zur Auswahl an – ein `binary_sensor` meldet aber ausschliesslich `on` oder `off`. Wer „open" wählte, hatte einen Kontakt konfiguriert, der dauerhaft als geschlossen galt: keine Lüftungsposition, keine Rückfahrt, kein Aussperrschutz, und nirgends ein Hinweis darauf. Die gebräuchlichen Wörter für „offen" und „zu" gelten jetzt als gleichbedeutend, bestehende Einstellungen ändern sich dadurch nicht. Zusätzlich steht **„off"** zur Wahl – für Kontakte, die andersherum melden – und unter dem Feld steht, was die gewählte Entität gerade meldet. (Forum, heinzie)
- **Der Fensterkontakt erreichte einen beschatteten Rollladen nicht.** Reagiert wurde nur, wenn der Rollladen (nahezu) geschlossen war. Die Beschattung parkt ihn aber auf halber Höhe – weder zu noch offen –, und damit fiel er durch die Prüfung. Wer nachmittags die Terrassentür öffnete, stand vor dem heruntergefahrenen Rollladen. Die Rangfolge lautet Fensterkontakt > Beschattung > Lüften; jetzt gilt sie auch hier. Ein tagsüber offener Rollladen bleibt unverändert in Ruhe. (Forum, heinzie)
- **Endete die Beschattung bei offenem Fenster, fuhr der Rollladen später wieder herunter.** Die Rückfahrhöhe des Fensterkontakts blieb stehen und wurde beim Schliessen angefahren – auf die Beschattungsposition, Stunden nachdem die Beschattung vorbei war. Die Freigabe räumt sie jetzt mit weg, so wie Zeitplan und Helligkeitsmodus es beim Hochfahren schon tun.

### Geändert
- **Der Export nennt die Einheit des Sensors.** „559,7" neben der Schwelle „30000" sieht nach „noch nicht hell genug" aus; „559,7 W/m²" neben „30000" zeigt, dass dieser Sensor die Schwelle nie erreichen wird, weil dort Lux-Werte eingetragen sind. Genau dieser Fall steckte in MartyBrs Bericht.
- **Der Export sagt, wenn eine Entscheidung gar nicht gefahren wird.** Bei ausgeschaltetem Haupt-, Bereichs- oder Rollladenschalter stand dort bisher „Ergebnis: beschatten", ohne dass irgendetwas passieren konnte.
- **Der Export erklärt die beiden stillen Haken.** Ein ✅ hinter einem Sensor, der `unknown` meldet, heisst nicht „Bedingung erfüllt", sondern „blockiert nicht" – das steht jetzt daneben. Ebenso wird die verkehrt herum gesetzte Schwelle aus 2.8.0 im Bericht benannt, nicht nur im Formular und im Log.

## [2.8.0]

Zwei Meldungen aus dem Forum (MartyBr, heinzie) liessen sich aus ihren
Screenshots **nicht** beantworten – die Einstellung, auf die es ankam, war nie
im Bild. Deshalb steht am Anfang dieser Version ein Export, und dahinter fünf
Fehler, die beim Nachprüfen des Codes zutage kamen.

### Neu
- **Einstellungen exportieren** (Einstellungen → „Einstellungen exportieren"). Erzeugt einen Bericht mit allen gespeicherten Einstellungen jedes Bereichs und jedes Rollladens, den **aktuellen Sensorwerten** und – das eigentlich Nützliche – der **Beschattungs-Entscheidung von genau jetzt**, je Rollladen mit Begründung Zeile für Zeile: Elevation im Bereich? Richtung? Zeitraum? Welche Bedingung erfüllt, welche nicht? Kopieren oder als `.md` herunterladen und ins Forum stellen. Enthalten sind nur Shutter Pilots eigene Einstellungen und die Namen der gewählten Entitäten – keine Zugangsdaten, kein Standort. Gerechnet wird ausdrücklich gegen eine **Kopie** des Hysterese-Gedächtnisses: eine Frage zu stellen darf die Antwort nicht verändern.

### Behoben
- **Eine Beschattung, die beim Fahren scheiterte, wurde nie wiederholt.** Der Merker „dieser Rollladen ist beschattet" wurde gesetzt, *bevor* gefahren wurde. Blieb der Fahrbefehl stecken, galt die Beschattung ab der nächsten Minute als erledigt – der Rollladen stand offen in der Sonne, dauerhaft und ohne Fehlermeldung. Der Merker folgt jetzt der Fahrt, statt ihr vorauszugehen.
- **Ein beschattetes Fenster sperrte das Hochfahren im ganzen Bereich.** Die Beschattung wird seit 2.7.0 je Rollladen geführt, die Sperre fürs automatische Öffnen fragte aber weiter die Bereichs-Summe. Betroffen war jeder andere Rollladen desselben Bereichs, der zufällig nahe seiner Beschattungsposition stand – und nur der, weil genau die Position verglichen wird. Deshalb half es, ihn von Hand ein Stück zu verfahren. (Forum, heinzie)
- **Die Haltezeit hielt auch das berechtigte Ende der Beschattung auf.** „Beschattung halten" ist für durchziehende Wolken gedacht. Sie lief aber auch, wenn die Sonne aus dem Fenster gewandert, über den Höhenbereich gestiegen oder der Beschattungszeitraum vorbei war – bis zu zwei Stunden dunkel, obwohl nichts davon zurückkommt. Für den Wolkenfall gilt sie unverändert, und sie schreibt ihre Restzeit jetzt sichtbar ins Log.
- **„Aufheben unter" über „Beschatten ab" wurde stillschweigend verworfen.** Die beiden Werte sind ein Einschaltpunkt mit einem Aufhebepunkt darunter, keine Spanne von–bis. Wer beim Azimut 40 und 130 einträgt und den Bereich 40°–130° meint, bekam die Bedingung „Azimut ≥ 40" – von morgens bis abends erfüllt, aus der falschen Himmelsrichtung inklusive. Das Formular warnt jetzt an Ort und Stelle, und einmal je Bedingung steht es auch im Log. Für eine Spanne von Himmelsrichtungen gibt es „Nur bei passender Fensterrichtung". (Forum, MartyBr)
- **„Eigene Ausrichtung für diesen Rollladen" verschob die Höhengrenzen, ohne dass man etwas eingab.** Bei einem Bereich, der noch die alte Einzelschwelle trug, warf der Haken sie weg und fiel auf die eingebaute Vorgabe zurück: aus „ab 25°" wurde „zwischen 1° und 4°", also praktisch nie. Die Grenzen des Bereichs bleiben jetzt stehen, bis wirklich eigene Werte gesetzt sind.
- **Die Felder hinter „Eigene Ausrichtung" standen an der falschen Stelle.** Auf den Haken folgte zuerst der Bedingungsblock und erst dahinter die Höhen- und Richtungsfelder, die der Haken freischaltet. Man hakte an, sah darunter Bedingungen erscheinen, füllte sie aus – und bekam die eigentlichen Felder nie zu Gesicht. Sie stehen jetzt direkt darunter, mit dem Hinweis, dass ab dann sie statt der Bereichswerte gelten.

## [2.7.2]

### Behoben
- **Bei einer Textbedingung liess sich praktisch nur ein Zustand auswählen.** Das Formular bot die Zustände als Knöpfe an – bei einer `weather.*`-Entität die 15 Standardlagen von Home Assistant, bei jedem anderen Sensor aber nur den **gerade gemeldeten** Zustand. Wer einen Template- oder Scrape-Sensor für die Wetterlage benutzt, hätte bis zum nächsten Regen warten müssen, um „rainy" anklicken zu können. Dort lässt sich jetzt zusätzlich ein Zustand von Hand eintragen. Bei Wetter-Entitäten ändert sich nichts – dort ist die Liste vollständig bekannt. (GitHub #6)

## [2.7.1]

Nacharbeit zu 2.7.0.

### Behoben
- **Der Mindestabstand galt nicht für die Knöpfe im Dashboard.** Die Drosselung sitzt im Backend, die Knöpfe riefen die Cover-Dienste aber direkt auf – und zwar mit **einem** Aufruf für alle Rollläden eines Bereichs, den Home Assistant dann gleichzeitig ausführt. Ausgerechnet der Knopf, den man drückt, erzeugte also genau den Funk-Burst, gegen den die Einstellung gebaut ist. Die Knöpfe staffeln jetzt ebenfalls. Sie rufen weiterhin direkt die Cover-Dienste auf, damit Home Assistant die Rechte je Entität selbst prüft.

### Geändert
- **Das Panel ist in allen elf Sprachen vollständig.** In den neun kleineren Sprachen fehlten 52 Texte und erschienen auf Englisch – darunter ganze Abschnitte: Zeitklammern im Sonnenstand-Modus, Fahrtkontrolle, Wetter, Beschattungszeitraum, abweichendes Schließen, eigene Ausrichtung je Rollladen sowie die Sonnenschutz-Anzeige auf dem Dashboard.
- **Die Vorhersagesensoren heißen jetzt in der Sprache der Oberfläche.** Sie waren hart deutsch, auch für englische Nutzer – daran war im Forum jemand gescheitert, der nach „forecast" gesucht hatte. **Bestehende Entitäts-IDs ändern sich nicht**, Automationen laufen unverändert weiter; auf Deutsch bleibt auch der angezeigte Name derselbe.

## [2.7.0]

Zwei Fehlerberichte von GitHub und der gesammelte Rest aus dem Forum – die Liste ist damit abgearbeitet. Danke an vitals5, Vorhand, Viktor, MartyBr, charly166, Smons und Linos.

### Behoben
- **Rollladen fuhr im Minutentakt zwischen offen und Sonnenschutz hin und her.** Betroffen waren Rollläden, die zum Hochfahren einen **anderen Bereich** benutzen als zum Runterfahren – also genau das Muster „morgens raumweise, abends alle zusammen". Die Beschattung wurde vom Runter-Bereich gesetzt, aber vom Hoch-Bereich wieder aufgehoben; unterschieden sich deren Bedingungen, Beschattungszeiträume oder Ausrichtungen, hoben sich beide jede Minute gegenseitig auf. Der Bereich, mit dem ein Rollladen schließt, entscheidet jetzt allein über seine Beschattung. (GitHub #4)
- **Eigener Rollladenname wurde im Dashboard nicht angezeigt.** Dort stand der Name der Cover-Entität, auch wenn im Formular ein eigener eingetragen war. Der eigene Name gewinnt jetzt – so wie im Tab Rollläden schon immer. (GitHub #3)
- **Nachhol-Fahrten gingen bei einem Neustart verloren.** Stand die Schließzeit an, während das Fenster noch offen war, verschwand der Merker beim nächsten Neustart lautlos und der Rollladen blieb die Nacht über oben. Er wird jetzt gespeichert – und nach 24 Stunden verworfen, weil eine Fahrt von vorgestern nichts mehr darüber sagt, was jetzt gelten soll.
- **Fahrtkontrolle konnte eine laufende Prüfung aus den Augen verlieren.** Wurde eine Fahrt durch eine neue ersetzt, räumte die abgebrochene Prüfung anschließend den Eintrag der neuen weg.

### Neu
- **Mindestabstand zwischen Fahrbefehlen** (Einstellungen, 0–10 s). Funk-Empfänger verschlucken Befehle, die gleichzeitig ankommen. Die Verzögerung im Bereich hilft dagegen nicht, weil jeder Bereich für sich fährt. Der neue Abstand wirkt an der einen Stelle, durch die **jede** Fahrt läuft – automatisch wie von Hand – und staffelt sie über alle Bereiche hinweg. Gedrosselt heißt gewartet, nicht weggelassen.
- **Beschattung halten** (Bereich, 0–120 Min.). Eine durchziehende Wolke beendet die Bedingung wirklich, und der Rollladen fuhr sofort auf. So lange bleibt die Beschattung jetzt stehen. Das Beschatten selbst und das Ende des Tages bleiben bewusst sofort.
- **Sonnengrenzen im Helligkeitsmodus.** „Runter frühestens X Minuten vor Sonnenuntergang" – damit ein Gewitter am Nachmittag die Rollläden nicht am helllichten Tag schließt. Uhrzeitfenster können das nicht, weil der Sonnenuntergang übers Jahr um Stunden wandert.
- **Einstellungen von einem anderen Rollladen übernehmen.** Vorlage wählen, übernehmen, fertig. Cover-Entität, Name, Bereiche und Fenstersensoren bleiben unverändert – genau die unterscheiden zwei sonst gleiche Rollläden.
- **Antrieb ohne Positionsrückmeldung (blind fahren).** Für einseitigen Funk wie Somfy RTS. Solche Antriebe antworten nicht, und jede Prüfung, die eine Position braucht, gab bisher auf – womit Fenstertrigger und automatisches Lüften für sie stillschweigend abgeschaltet waren. Mit dem Haken rechnet Shutter Pilot mit der zuletzt gesendeten Position.
- **Rollläden lassen sich im Dashboard einzeln bedienen.** Jede Rollladenzeile in der Bereichskarte hat eigene Knöpfe für hoch, stop und runter.

### Geändert
- **Hinweis beim Frostschutz**, welcher Sensor sich als Bedingung anbietet – der Name „Vorhersage Tiefsttemperatur" war schwer zu finden, wenn man nach „forecast" gesucht hat.
- **README**: neue Abschnitte zur Beschattung allein über Helligkeitssensoren (das ging schon immer, stand aber nirgends), zum Mindestabstand, zu den Sonnengrenzen, zur Haltezeit und zum Kopierknopf.

> **Nach dem Update den Browser hart neu laden** (Strg+F5 bzw. Cmd+Shift+R), sonst zeigt die Seitenleiste weiter das alte Panel.

## [2.6.0]

Aus dem Forum: zwei bestätigte Fehlermeldungen von Xerenas und drei Anregungen von Xerenas und Linos.

### Neu
- **Verzögerung beim Schließen des Fensterkontakts.** Beim Drehen des Griffs von „gekippt" auf „offen" läuft der Kontakt kurz durch „geschlossen". Shutter Pilot beendete daraufhin sofort die Lüftung und fuhr zurück; die Offen-Position wurde danach teils gar nicht mehr angefahren. Je Rollladen lässt sich jetzt einstellen, wie lange „geschlossen" anhalten muss, bevor darauf reagiert wird – **0 bis 30 Sekunden, Standard 5**. Kommt in dieser Zeit wieder „offen" oder „gekippt", wird die Rückfahrt verworfen und stattdessen die passende Fensterposition angefahren. **Das gilt auch für bestehende Rollläden:** die Rückfahrt nach dem Schließen setzt künftig fünf Sekunden später ein. Wer das nicht möchte, stellt den Regler auf 0.
- **Automatisches Lüften.** Bisher ging Lüften nur von Hand. Im Bereich lässt sich jetzt festlegen, unter welchen Bedingungen die Rollläden von selbst auf ihre Lüftungsposition fahren – bis zu zwei Entitäten, die beide erfüllt sein müssen, etwa Anwesenheit *und* Raumtemperatur über 24 °C. Fällt eine Bedingung weg, fährt der Rollladen dorthin zurück, wo er vorher stand, nicht auf „offen". Fensterkontakt und Beschattung haben Vorrang.
- **Frostschutz.** Bei erfüllter Bedingung schließen Rollläden mit hinterlegter Frostposition nur so weit, damit die Lamellen nicht am Rahmen festfrieren. Anders als bei allen übrigen Bedingungen wird hier **nach unten** verglichen: unter dem ersten Wert greift der Schutz, über dem zweiten fällt er wieder weg. Dazu kommt ein dritter Vorhersagesensor, die **Tiefsttemperatur** – der naheliegende Auslöser.

### Behoben
- **Fahrten im Sonnenstand-Modus kamen ein bis zwei Stunden zu spät.** Wer „Runter frühestens 21:00" eingestellt hatte, bei dem fuhr der Rollladen im Sommer erst um 23:00. Home Assistant liefert die Sonnenzeiten in Weltzeit (UTC); Shutter Pilot rechnete sie nicht in die Ortszeit um und legte die eingestellte Uhrzeit deshalb auf die falsche Zeitleiste – aus 21:00 Ortszeit wurde 21:00 UTC. Im Winter war der Versatz eine Stunde, im Sommer zwei. Betroffen war jeder Bereich im Sonnenstand-Modus mit einer Zeitklammer („frühestens" oder „spätestens"); ohne Klammer war alles korrekt. Das galt auch für den Sensor „nächste Fahrt". **Nach dem Update fahren betroffene Bereiche wieder zur eingestellten Zeit** – ohne Zutun.
- **Ein später Sonnenuntergang konnte die Abendfahrt ganz ausfallen lassen.** Derselbe Ursprung: Lag die berechnete Zeit in Weltzeit schon hinter Mitternacht, ordnete Shutter Pilot sie dem falschen Kalendertag zu und fuhr an diesem Tag gar nicht. Betraf vor allem Zeitzonen westlich von Greenwich.
- **Abweichendes Schließen wirkte im Helligkeitsmodus nicht.** Die Teilposition für laue Abende galt bisher nur für Zeit- und Sonnenstand-Bereiche. Jetzt entscheiden beide Pfade gleich.
- **Eine unlesbare Bedingung löste das abweichende Schließen aus.** War der Sensor der Schließbedingung `unavailable` oder `unknown`, galt die Bedingung als erfüllt und die Rollläden schlossen nur teilweise. Ein toter Sensor bedeutet jetzt „Bedingung gilt nicht". Bei den Beschattungsbedingungen bleibt es bewusst umgekehrt: dort darf ein toter Sensor die Rollläden nie oben halten.

### Geändert
- **Das Dashboard zeigt die tatsächliche Fahrzeit.** Bisher stand dort die rohe Sonnenzeit: bei Sonnenaufgang 06:07 und „Hoch frühestens 07:30" hieß es weiterhin „Hoch-Fahrt um 06:07". Zeitklammern und die Streuung der Präsenzsimulation flossen nicht ein – das Panel konnte beides gar nicht berechnen. Die Zeit kommt jetzt aus der Integration selbst und stimmt mit dem überein, was wirklich passiert. Daneben steht, **warum** sie abweicht: „· frühestens 07:30" oder „· Präsenz: +4 min". Die reinen Sonnenauf- und -untergangszeiten bleiben sichtbar, damit der Unterschied erkennbar ist.

> **Nach dem Update den Browser hart neu laden** (Strg+F5 bzw. Cmd+Shift+R), sonst zeigt die Seitenleiste weiter das alte Panel.

## [2.5.1]

### Geändert
- **Automatik pro Rollladen direkt im Panel schaltbar.** Bisher ging das nur über die Entität. Jetzt sitzt der Schalter dort, wo man ihn sucht: im **Dashboard** in der Rollladenzeile des Bereichs und im Tab **Rollläden** in der Liste – genau wie der Automatik-Schalter am Bereich. Der Haken im Rollladenformular bleibt als Startwert erhalten.
- **Eindeutigere Namen für die Rollladen-Schalter.** Sie hiessen `switch.shutter_pilot_auto_<name>` – dasselbe Muster wie die Bereichsschalter. Trugen ein Bereich und ein Rollladen denselben Namen (Wohnzimmer ist beides), standen zwei gleich benannte Schalter in der Liste und Home Assistant hängte an einen davon ein `_2`. Die Rollladen-Schalter heissen jetzt **Shutter Pilot Rollladen &lt;Name&gt;** und nutzen das Namensfeld aus dem Rollladenformular. Bei Installationen, die bereits 2.5.0 hatten, ändert sich nur der Anzeigename; die Entitäts-ID bleibt, wie Home Assistant sie angelegt hat.

## [2.5.0]

Aus dem Feld-Feedback von Linos aus dem Forum.

### Neu
- **Automatik pro Rollladen abschaltbar.** Bisher ließ sich die Automatik nur global oder für einen ganzen Bereich anhalten. Jetzt gibt es eine dritte Ebene: Der Haken **Automatik aktiv** im Rollladenformular nimmt genau einen Rollladen aus allen automatischen Fahrten – Zeit, Helligkeit, Sonnenstand und Fensterkontakt. Gedacht für einen defekten Antrieb, der auf ein Ersatzteil wartet: Der Rollladen bleibt stehen, seine Einstellungen bleiben erhalten, und der Rest des Bereichs fährt weiter. Von Hand fährt er unverändert – über die Knöpfe im Dashboard, die Dienste und die Cover-Entität. Je Rollladen entsteht dafür ein Schalter `switch.shutter_pilot_auto_<rollladen>`, der sich auch in eigenen Automationen verwenden lässt. Im Dashboard kennzeichnet ein Symbol die abgeschalteten Rollläden.

## [2.4.2]

### Geändert
- **Konfiguration nur noch für Administratoren.** Aus dem Review zur Aufnahme in HACS (danke, @frenck): Die schreibenden WebSocket-Befehle prüften keine Rechte. Jeder angemeldete Benutzer ohne Administratorrechte konnte damit Bereiche und Rollläden umkonfigurieren sowie den Hauptschalter und die Automatik pro Bereich umlegen. Alle ändernden Befehle – Bereiche und Rollläden speichern und löschen, Einstellungen speichern, Hauptschalter, Automatik pro Bereich – verlangen jetzt Administratorrechte. Der lesende Statusbefehl bleibt unverändert.
- **Panel passt sich den Rechten an.** Es bleibt für alle Benutzer in der Seitenleiste, denn es ist zugleich die Bedienoberfläche für die Rollläden. Ohne Administratorrechte erscheint nur das Dashboard mit den Bedienknöpfen; die Tabs für Bereiche, Rollläden und Einstellungen sowie Hauptschalter und Automatik-Schalter sind ausgeblendet. Die Bedienung selbst läuft über die normalen `cover`-Dienste, für die Home Assistant die Rechte ohnehin selbst prüft.

## [2.4.1]

### Neu
- **Menü-Knopf auf dem Handy.** Auf schmalen Bildschirmen blendet Home Assistant die Seitenleiste aus – aus dem Panel kam man dann nur noch über den Zurück-Knopf des Browsers heraus. Links neben dem Titel steht jetzt das gewohnte Menü-Symbol, das die Seitenleiste aufklappt.

### Behoben
- **Hauptschalter startete nach einer Neuinstallation ausgeschaltet.** Home Assistant merkt sich den Zustand eines Schalters über die Entitäts-ID, nicht über die Integration. Wer Shutter Pilot entfernt und neu hinzufügt, bekam wieder dieselbe Entitäts-ID – und erbte damit ein „aus" aus der alten Installation. Der Schalter merkt sich jetzt, zu welcher Installation ein Zustand gehört, und startet bei einer neuen eingeschaltet. Ein bewusst ausgeschalteter Schalter aus einer älteren Version bleibt beim Update unverändert.
- **Hauptschalter startete ausgeschaltet, wenn die Entität beim letzten Beenden nicht bereit war.** `unavailable` und `unknown` wurden als „aus" gewertet. Beides gilt jetzt als „an", denn es ist keine Entscheidung des Nutzers.
- **Panel konnte weiß bleiben.** Das Panel holt sich seine Basisklasse aus einem bereits geladenen Element des Home-Assistant-Frontends. War keins der beiden bisher geprüften Elemente vorhanden, brach das Panel wortlos ab. Jetzt werden zehn Elemente geprüft, Mixins in der Vererbungskette übersprungen, und wenn wirklich nichts passt, erscheint eine Meldung mit Hinweis statt einer weißen Seite. Fehler beim Aufbau der Ansicht werden ebenfalls angezeigt, statt sie leer zu lassen.

## [2.4.0]

Umsetzung der Architekturdiskussion aus dem Forum.

### Neu
- **Bedingungen pro Rollladen, mit Rückfall auf den Bereich.** Jeder Rollladen kann eigene Bedingungen bekommen – etwa einen Helligkeitssensor direkt am Fenster oder die Temperatur des jeweiligen Raums. Bleibt ein Feld leer, gilt weiterhin der Wert des Bereichs. Der Rückfall wirkt **je Bedingung**: Man kann den Sensor pro Fenster setzen und die Wetterbedingung trotzdem einmal zentral im Bereich pflegen. Damit steht der Standard im Bereich und nur die Ausnahme am Fenster.
- **Früheste und späteste Uhrzeit im Sonnenmodus.** Der aus dem Sonnenstand berechnete Zeitpunkt lässt sich in ein Uhrzeitfenster klemmen: „nach Sonnenstand fahren, aber frühestens 7:30 und spätestens 9:00". Mit eigenen Wochenendwerten, die wie gewohnt auf die Wochentagswerte zurückfallen, wenn sie leer bleiben. Wirkt auch auf den Sensor „nächste Fahrt".
- **Fahrten werden überprüft.** Optional prüft Shutter Pilot nach jeder automatischen Fahrt, ob die Position tatsächlich erreicht wurde, und wiederholt den Befehl sonst. Einzustellen im Tab **Einstellungen** mit Wartezeit, erlaubter Abweichung und Anzahl der Wiederholungen. Rollläden, die keine Position melden, werden übersprungen.

### Behoben
- **Gescheiterte Fahrten wurden als erfolgreich gespeichert.** Nach dem Befehl wurde die Zielposition als Tatsache abgelegt. Bei Funk-Rollläden geht gelegentlich ein Befehl verloren, und die Integration rechnete danach dauerhaft mit einer nie erreichten Position weiter – etwa beim Überspringen eines automatischen Hochfahrens. Bei aktiver Überprüfung wird der gespeicherte Wert jetzt korrigiert und das Ereignis `shutter_pilot_cover_failed` gefeuert.
- **Hysterese wurde zwischen Rollläden geteilt.** Der Hysterese-Zustand hing am Bereich. Mit Bedingungen pro Fenster hätte eine Wolke vor dem einen Fenster die Beschattung des anderen aufgehoben. Der Zustand wird jetzt pro Rollladen geführt.
- `get_sun_condition_status` entpackte drei Werte aus einem Vierer-Tupel und wäre beim ersten Aufruf abgestürzt.

## [2.3.0]

Umsetzung der Rückmeldungen aus dem zweiten Forum.

### Neu
- **Wetter und Vorhersage direkt in der Integration.** Im neuen Tab **Einstellungen** lässt sich eine `weather.*`-Entität hinterlegen. Shutter Pilot ruft dann selbst die Tagesvorhersage ab und stellt zwei Sensoren bereit: **Vorhersage Höchsttemperatur** und **Vorhersage Wetterlage**. Beide sind ganz normal als Bedingung auswählbar – der Template-Sensor aus der README ist damit nicht mehr nötig. Seit Home Assistant 2024.4 liegen Vorhersagen nicht mehr in Attributen, sondern nur noch hinter dem Dienst `weather.get_forecasts`.
- **Bedingungen können Zustände vergleichen.** Bisher wurden nur Zahlen und Binärsensoren ausgewertet. Jetzt lässt sich auch auf Textzustände prüfen – etwa `sunny` oder `bewölkt`. Damit funktionieren Wetter-Entitäten und selbstgebaute Scrape-Sensoren direkt als Bedingung. Bei Wetter-Entitäten werden die Standardlagen als Schaltflächen angeboten statt sie abtippen zu müssen.
- **Vier Bedingungen statt zwei.** Bedingung 3 und 4 erscheinen erst, wenn die vorherige gefüllt ist.
- **Beschattungszeitraum pro Bereich.** „Nur von April bis September" – Zeiträume über den Jahreswechsel sind möglich, z. B. Oktober bis März. Damit bleibt die Wintersonne draußen aus der Beschattung und drinnen als Wärme.
- **Eigene Ausrichtung pro Rollladen.** Für Räume mit Fenstern in mehreren Himmelsrichtungen lassen sich Höhenwinkel und Azimut jetzt am einzelnen Rollladen überschreiben. Süd- und Westfenster desselben Raums werden dadurch zu unterschiedlichen Tageszeiten beschattet. Ohne diesen Schalter gelten unverändert die Werte des Bereichs.
- **Abweichende Schließposition.** Der Bereich legt über eine Bedingung fest *wann*, der einzelne Rollladen über eine Teilposition *wie weit*. So schließen an heißen Abenden nur ausgewählte Rollläden teilweise, um weiter zu lüften.

### Behoben
- **Sensoren mit Textzustand wurden stillschweigend ignoriert.** `float()` schlug fehl, die Bedingung galt als erfüllt, und es gab keinerlei Hinweis – der Sensor sah konfiguriert aus und tat nichts. Ohne hinterlegte Zustandsliste erscheint jetzt eine Warnung im Log.

### Hinweis
Ein fehlendes, nicht erreichbares oder fehlerhaft antwortendes Wetter-Backend blockiert die Beschattung nie. Der letzte bekannte Wert bleibt erhalten, gewarnt wird nur einmal.

## [2.2.1]

### Geändert
- **Entitätsauswahl klappt jetzt zu.** In 2.2.0 stand die Trefferliste dauerhaft offen und belegte pro Feld rund sieben Zeilen – bei mehreren Auswahlfeldern in einem Formular wurde das schnell unübersichtlich. Jetzt ist nur eine Zeile sichtbar. Ein Klick darauf klappt die Suche auf, der Cursor springt direkt ins Suchfeld, und nach der Auswahl klappt alles wieder zu. Schliessen geht auch mit `Esc` oder über den Pfeil. Es ist immer höchstens eine Auswahl gleichzeitig offen.
- **Formulare in Abschnitte gegliedert.** Bereichs- und Rollladen-Formular liefen bisher als eine lange Feldliste durch, ohne erkennbare Grenzen zwischen den Themen. Beide haben jetzt Überschriften mit Symbol und Trennlinie:
  - Bereich: Grunddaten · Zeitplan · Kalender & manuelle Bedienung · Sonnenschutz · Licht
  - Rollladen: Rollladen · Bereiche · Positionen · Fenster & Lüftung · Lamellen
- **Zeitplan steht jetzt direkt hinter der Modusauswahl.** Vorher standen die Zeitfelder ganz am Ende des Formulars, weit weg von der Einstellung, zu der sie gehören.

## [2.2.0]

Dieses Release setzt die Rückmeldungen aus dem Forum um.

### Neu
- **Entitätsauswahl komplett überarbeitet.** Statt einer Auswahlliste mit sämtlichen Entitäten einer Domain gibt es jetzt ein Suchfeld mit Trefferliste. Sortiert wird nach **Anzeigename** statt nach Entity-ID – ein Sensor namens „Flur Sensor" mit der ID `sensor.0x00158d0001abcdef` steht jetzt unter F und nicht mehr unter 0. Passende Entitäten stehen oben unter „Passende", alle übrigen bleiben darunter erreichbar. Die Vorauswahl nutzt `device_class` **und** den Namen, damit auch Sensoren ohne gesetzte `device_class` gefunden werden.
- **Zweiter Fenstersensor pro Rollladen** für Hardware, die „offen" und „gekippt" als zwei getrennte Entitäten meldet. Der Kipp-Kontakt hat Vorrang, weil viele Fenster im Kippzustand zusätzlich „offen" melden. Ohne zweiten Sensor bleibt alles wie bisher.
- **Lüftungsposition ist jetzt direkt ansteuerbar** – bisher war sie nur über einen Fensterkontakt erreichbar. Neu: Service `shutter_pilot.ventilate_group` und ein Knopf **Lüften** auf jeder Bereichskarte. Es wird dieselbe Position genutzt wie bei gekipptem Fenster, es gibt also kein zusätzliches Feld zum Ausfüllen.
- **Zusatzbedingungen für den Sonnenschutz.** Pro Bereich lassen sich bis zu zwei Bedingungen hinterlegen, die zusätzlich zu Höhenwinkel und Himmelsrichtung erfüllt sein müssen:
  - Ein **Binärsensor** (z. B. „hohe Sonneneinstrahlung") wirkt direkt – die Hysterese steckt dann im Sensor selbst.
  - Ein **Zahlensensor** bekommt eine Schwelle „Beschatten ab" und optional „Aufheben unter". Der Abstand zwischen beiden verhindert, dass die Rollläden bei durchziehenden Wolken hin- und herfahren.

  Damit lässt sich beides abbilden: nur beschatten, wenn wirklich die Sonne knallt, und nur, wenn es warm genug ist. Im Frühjahr und Herbst bleibt die Sonnenwärme so erwünschterweise drin. Ein fehlender, unbekannter oder nicht verfügbarer Sensor blockiert die Beschattung nie.

### Geändert
- Die Sonnenschutz-Freigabe berücksichtigt die neuen Bedingungen: Fällt eine Bedingung weg, während Sonnenstand und Richtung noch passen, fahren die Rollläden wieder hoch.
- Das Panel nutzt jetzt auf allen Plattformen dieselbe Entitätsauswahl. Der Sonderfall für die macOS-App entfällt damit an dieser Stelle.

### Hinweis zur Wettervorhersage
Eine eigene Vorhersage-Auswertung ist bewusst nicht eingebaut. Wer nach der Tageshöchsttemperatur beschatten will, legt einen Template-Sensor mit dem Vorhersagewert an und trägt diesen als Bedingung ein – siehe README.

### Tests
143 statt 107 Tests. Neu abgedeckt: Fensterzustand mit zwei Sensoren, Bedingungen mit Hysterese, `ventilate_group`. Die Sortier- und Vorfilterlogik des Panels ist zusätzlich mit einem eigenständigen Node-Skript geprüft.

## [2.1.4]

### Behoben
- **In der Home-Assistant-App für macOS liessen sich Auswahlfelder nicht bedienen.** Die Pfeile waren sichtbar, aber ein Klick öffnete nichts. In Mac Catalyst sind native Formular-Popups im WebView defekt – das betraf sowohl die in 2.1.3 eingeführten Stunden-/Minuten-Felder als auch die Entitätsauswahl (Workday-Sensor, Helligkeitssensor, Lampe, Cover).
- **Zeitfelder in der macOS-App**: eigenes Steuerelement mit `−`/`+`-Schaltflächen für Stunde und Minute, mit Überlauf (23 → 00) und weiterhin direkter Eingabemöglichkeit.
- **Entitätsauswahl in der macOS-App**: Suchfeld mit anklickbarer Ergebnisliste statt Dropdown.
- Beides nutzt ausschliesslich `<button>` und `<input type="text">`, also Elemente, die in dieser Umgebung nachweislich funktionieren. Auf iPhone, iPad, Android und in allen Browsern bleiben die nativen Elemente unverändert erhalten.

## [2.1.3]

### Geändert
- **Zeit-Picker auf Handy und im Browser zurück.** In 2.1.2 wurden alle Zeitfelder zu Textfeldern, um den Absturz der macOS-App zu vermeiden – das verschlechterte aber die Bedienung überall sonst, wo man vorher bequem scrollend auswählen konnte. Der native Picker kommt jetzt überall zurück; nur die Home-Assistant-App für macOS bekommt eine Alternative, weil ausschliesslich dort der Absturz auftritt.
- **In der macOS-App: zwei Auswahlfelder für Stunde und Minute** statt Tippen. `<select>` nutzt dort ein natives Menü und löst den `UIPickerView`-Absturz nicht aus.
- Erkannt wird die betroffene Umgebung über Companion-App + macOS + keine Touch-Punkte. iPhone, iPad, Android und alle Browser behalten den nativen Picker.

## [2.1.2]

### Behoben
- **Home-Assistant-App für macOS stürzte beim Klick auf ein Zeitfeld komplett ab.** Ursache war nicht das Panel, sondern eine Einschränkung von Mac Catalyst: Für `<input type="time">` öffnet WebKit einen `UIDatePicker` mit `UIPickerView`, und `UIPickerView` ist im Mac-Idiom nicht unterstützt. UIKit wirft dann eine ungefangene Exception (`_throwForUnsupportedMacIdiomBehaviorWithReason:`), die die gesamte App beendet. Alle Zeitfelder sind jetzt normale Textfelder im Format `HH:MM` und lösen keinen nativen Picker mehr aus. Die Eingabe akzeptiert `7:00`, `0700`, `07.00` und `07:00` und normalisiert automatisch; ungültige Eingaben werden auf den letzten gültigen Wert zurückgesetzt.

  Die in 2.1.1 vermutete Ursache (Re-Render-Sturm) war falsch – sie erklärte das Schließen des Dialogs, nicht den Absturz der App. Die Änderungen aus 2.1.1 bleiben trotzdem sinnvoll und aktiv.

## [2.1.1]

### Behoben
- **Formular schloss sich beim Klick auf ein Zeitfeld (Desktop)**: Das Panel rendert bei jeder Zustandsänderung in Home Assistant neu – also viele Male pro Sekunde. Dabei wurde der Wert aller Eingabefelder neu gesetzt, was den nativen Zeit-Dialog des Browsers sofort wieder schloss. Auf dem iPhone fiel das nicht auf, weil der Picker dort ein eigenes Overlay ist. Solange ein Formular geöffnet ist, lösen reine `hass`-Updates jetzt kein Re-Render mehr aus.
- **Entitäten liessen sich nicht auswählen (z. B. Workday-Sensor)**: Die Auswahlfelder waren Textfelder mit `<datalist>`. Safari zeigt Datalists praktisch nicht an, dort war schlicht nichts anklickbar. Ersetzt durch ein natives `<select>`, das in jedem Browser funktioniert und Freundlichnamen samt Entity-ID anzeigt.
- **Cursor sprang beim Tippen**: Text- und Zeitfelder lösten bei jedem Tastendruck ein Re-Render aus. Entfernt.
- Ein bereits gespeicherter, aktuell nicht verfügbarer Entitätswert bleibt jetzt erhalten und wird mit Hinweis angezeigt, statt beim Speichern unbemerkt verloren zu gehen.

### Neu
- `brand/icon@2x.png` (512×512). Seit Home Assistant 2026.3 liefern Custom Integrations ihre Brand-Bilder selbst aus dem Ordner `brand/` aus; das Brands-Repository nimmt dafür keine Beiträge mehr an.

## [2.1.0]

### Neu
- **Sonnenschutz nach Himmelsrichtung (Azimut)**: Pro Bereich kann jetzt die Fensterrichtung angegeben werden. Die Beschattung greift nur noch, wenn die Sonne tatsächlich vor den Fenstern steht. Bisher wurde der Höhenwinkel-Bereich (z. B. 0–15°) **zweimal täglich** durchlaufen – ein Westzimmer wurde damit auch morgens beschattet. Schnellwahl für Nord/Ost/Süd/West, Bereiche über 0° hinweg (z. B. 315°–45°) werden korrekt behandelt.
- **Workday-Sensor pro Bereich**: Optional ersetzt ein `binary_sensor` (z. B. der Workday-Helper) die harte Samstag/Sonntag-Logik. Deckt Feiertage, Urlaub und Schichtarbeit ab. Ohne Sensor bleibt das Verhalten unverändert.
- **Lamellen-Steuerung**: Pro Rollladen optional Lamellenwinkel für Offen, Geschlossen und Sonnenschutz (`set_cover_tilt_position`). Entitäten ohne Lamellen-Unterstützung werden übersprungen.
- **Anwesenheitssimulation**: Zufälliger Offset von ±X Minuten auf die geplanten Fahrzeiten, pro Tag stabil, damit Panel und Scheduler dieselbe Zeit anzeigen.
- **Manuelle Übersteuerung mit Ablauf**: Pro Bereich wählbar, ob eine von Hand gesetzte Position bis zur nächsten Schließfahrt (bisheriges Verhalten), nur am selben Tag oder gar nicht die Automatik blockiert.
- **Neue Entitäten**: `sensor.<bereich>_nächste_fahrt` (Zeitstempel + Richtung) und `binary_sensor.<bereich>_sonnenschutz` – nutzbar auf normalen Dashboards und in eigenen Automationen.
- **Bus-Event `shutter_pilot_cover_moved`** bei jeder automatischen Fahrt, mit `entity_id`, `position`, `tilt_position`, `reason`, `area_id` und `source`.
- **Diagnose-Download** (Einstellungen → Geräte & Dienste → Shutter Pilot → ⋮ → Diagnoseinformationen) mit Konfiguration, Laufzeitstatus und Sonnendaten.

### Behoben
- **Services ignorierten die Positionen pro Rollladen**: `open_group` fuhr fest auf 100 %, `close_group` fest auf 0 %. Jetzt gelten die konfigurierten Offen-/Geschlossen-Positionen, wie beim Scheduler.
- **`sun_protect_group` nutzte die Sonnenschutz-Position des ersten Rollladens für alle** Rollläden des Bereichs. Jetzt bekommt jeder Rollladen seinen eigenen Wert.
- **Panel zeigte veraltete Daten**: Sonnenstand, Sonnenschutz-Status und die berechneten Fahrzeiten wurden nur beim Öffnen geladen. Das Panel aktualisiert sich jetzt alle 30 Sekunden (pausiert, solange ein Formular offen ist).
- **Fehlende Manifest-Abhängigkeiten**: `http`, `frontend` und `websocket_api` waren nicht deklariert, obwohl die Integration sie nutzt.
- **`async_migrate_entry` lag als Methode in der ConfigFlow-Klasse** und wurde deshalb nie aufgerufen. Jetzt korrekt auf Modulebene.
- **Fehlende Übersetzungen zeigten den Rohschlüssel** im Panel. Es wird jetzt auf Englisch zurückgefallen.
- **Unnötige Wartezeit**: Nach dem letzten Rollladen einer Gruppe wurde weiterhin die Fahrverzögerung abgewartet (bei 8 Rollläden × 10 s eine ganze Minute).

### Geändert
- **Nur noch ein Minuten-Timer** statt zwei: Scheduler und Sonnenschutz teilen sich einen gemeinsamen Ticker.
- **`single_config_entry`** im Manifest – Panel und WebSocket-API waren immer auf eine Instanz ausgelegt.
- **Options-Flow von 858 auf ~200 Zeilen eingedampft**: Er verwies auf Dialoge, die das Panel längst vollständig ersetzt hat, enthielt tote Schritte und hart kodierte deutsche Menütexte. Er zeigt jetzt nur noch den Hinweis auf das Panel.
- **Sonnenschutz-Freigabe**: Fällt die Sonne unter den Bereich, wird nicht mehr aufgefahren – dort übernimmt der Abend-/Nachtzeitplan.

### Projekt
- MIT-Lizenz ergänzt (die READMEs verwiesen bereits auf eine LICENSE-Datei, die es nicht gab).
- `.gitignore` ergänzt und versehentlich eingecheckte `__pycache__`-Dateien entfernt.
- GitHub Actions für **hassfest** und **HACS**-Validierung sowie Issue-Vorlagen.
- **Testsuite** mit 107 Tests (`pytest-homeassistant-custom-component`) für Zeitfenster, Wochenend-/Workday-Logik, Elevation und Azimut, Aussperrschutz, Positionen pro Rollladen und den kompletten Setup-Pfad.

## [2.0.40]

### Behoben
- **Abends Rollladen öffnet voll statt zu**: Bei überlappenden Lux-Schwellen (z. B. Hoch 10 / Runter 25) konnte ab der Runter-Zeit (16:00) trotzdem die **Hoch**-Logik laufen (lux > 10). Dadurch konnte ein Rollladen erst zu- und danach wieder aufgefahren werden. Die Helligkeits-**Hoch**-Logik läuft jetzt **nur noch vor** der globalen Runter-Zeit (morgens/tagsüber); ab Runter-Zeit wird nur noch **Runter** ausgeführt.
- **2-Zustands-Fensterkontakte öffnen abends voll statt Lüftung**: Wenn ein Fensterkontakt nur offen/geschlossen unterscheidet (`window_tilted_state = none`) und der Rollladen geschlossen ist, fährt der Rollladen jetzt auf `position_when_window_tilted` (Lüftung, z. B. 50 %) statt auf 100 %. Tagsüber bleibt das Verhalten unverändert: Ist der Rollladen bereits offen, greift der Fenster-Trigger nicht.

## [1.4.42]

### Behoben
- **Helligkeit Oszillation (hoch → runter → hoch)**: Bei überlappenden Lux-Schwellen (z. B. Hoch 10 / Runter 25) hat die Runter-Logik morgens mit `lux <= 25` immer gewonnen. Mit aktivem „Zeitfenster ignorieren“ wird **Runter per Helligkeit nur noch ab der eingestellten Runter-Zeit** (z. B. 16:00) ausgeführt – morgens kein Schließen mehr durch Lux.
- **Schlafbereich zu früh hoch**: Hochfahren per Helligkeit erfolgt pro Bereich nur noch **innerhalb des Zeitplan-Hochfensters** (Hoch ab … Hoch bis). Schlafzimmer-Rollläden mit `group_up = sleep` öffnen per Lux erst, wenn z. B. WE 07:00–09:00 erreicht ist; davor übernimmt der Scheduler oder spätere Lux-Updates.
- **Wohnbereich bleibt zu (nach zu dunklem Zeitfenster)**: Wenn der Scheduler im Hoch-Fenster (z. B. 05:00–06:00) wegen zu wenig Lux blockiert wurde, wird das Hochfahren nun als **„pending“** markiert und bei `lux > Hoch-Schwelle` **einmalig nachgeholt**, auch wenn das Zeitfenster inzwischen vorbei ist (z. B. 06:33).
### Geändert
- `scheduler.is_within_group_up_schedule_window()` für die Abfrage des Hoch-Zeitfensters pro Gruppe.
- Pending/Catch-up zwischen Scheduler und Helligkeitslistener für „Hoch“ bei zu dunklem Zeitfenster.

## [1.4.05] - 2025-03-02

### Behoben
- **500 Internal Server Error**: Menu-Optionen auf Dict-Format umgestellt (kein Translation-Lookup mehr), zusätzliche Info-Logs zur Fehlersuche
- services.yaml vereinfacht (example/required entfernt)
- Unbenutzten Import entity_registry entfernt

### Geändert
- TROUBLESHOOTING.md: Anleitung für Debug-Logging ergänzt, falls keine Logs sichtbar sind

## [1.4.04] - 2025-03-02

### Behoben
- services.yaml hinzugefügt – behebt Fehler "Failed to load services.yaml for integration: shutter_pilot"

## [1.4.03] - 2025-03-02

### Behoben
- **500 Internal Server Error** (Fortsetzung): Migration alter Konfigurationseinträge, DEFAULT_OPTIONS-Merge für inkonsistente Optionen, robustere Verarbeitung von `shutters`
- TROUBLESHOOTING.md für Fehleranalyse ergänzt

## [1.4.02] - 2025-03-02

### Behoben
- **500 Internal Server Error** beim Konfigurieren: Options-Flow absicherung für `options=None`, Fehler „settings“ → „settings_menu“ korrigiert
- Icon (Rollladen + Sonne) hinzugefügt – Bereitstellung für Home Assistant Brands Repository

## [1.4.01] - 2025-03-02

### Geändert
- **Einrichtung vereinfacht**: Latitude/Longitude werden automatisch aus dem Home Assistant Heimatstandort übernommen – keine manuelle Eingabe mehr nötig
- **integration_type**: Von `helper` auf `service` geändert – erscheint nun vollwertig unter Integrationen
- **Konfigurationsanleitung**: Klare Anleitung: Tab Integrationen → Shutter Pilot → Menü (⋮) → Konfigurieren
- HACS: README.md und hacs.json im Repository-Root für die Anzeige in Home Assistant ergänzt

### Behoben
- Nutzer sehen nach der Einrichtung nun klar, wo sie die Integration konfigurieren können

## [1.3.0]

- Rollladensteuerung mit Fenster-Trigger, Sunrise/Sunset, Auto-Modi
- Zeiten pro Gruppe (Living, Sleep, Children)
- Drive-After-Close, Helligkeitssensor, Elevation-Sonnenschutz
