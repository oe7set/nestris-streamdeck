# NestrisLTM für das Stream Deck

Tasten für [NestrisLTM](../nestris-ltm), den Turnier-Manager des
Retroverse-Tetris-Turniers.

| Taste | Anzeige | Drücken |
|---|---|---|
| **Herzen** | Name und Herzen des Spielers, dessen Karte an der Station liegt; ohne Karte der Name der Station. `SIEG`/`RAUS` am Ende | kurz: 2 → 1 → 0 → 2; lang (0,6 s): letzte Änderung des Matches rückgängig |
| **OBS: 1 Spieler** | Spieler einer Station, ohne Karte „Station 1" | OBS-Szene sofort live schalten |
| **OBS: 2 Spieler** | Spieler zweier Stationen, `vs` | OBS-Szene sofort live schalten |
| **OBS: 4 Spieler** | Spieler von vier Stationen | OBS-Szene sofort live schalten |
| **OBS: Szene** | eigener Text, auf Wunsch mit Pause-Zeichen | OBS-Szene sofort live schalten |
| **Nächste Runde** | Szene, Rundennummer, grün `weiter`, wenn alle fertig sind | nächste Runde; läuft noch ein Spiel, fragt sie `Sicher?` |
| **Slot zurücksetzen** | Spieler und Status | `Sicher?`, zweiter Druck innerhalb von 3 s setzt zurück |
| **Runden-Automatik** | `MANUELL` / `AUTO` | umschalten (gilt für alle Szenen) |

Jede Station kann eine Hintergrundfarbe bekommen (Blau, Gelb, Rot, Grün, …).
Die OBS-Szene, die gerade live ist, hat einen roten Rahmen und `LIVE`, auch wenn
in OBS selbst umgeschaltet wurde. Die OBS-Tasten schalten auch ohne NestrisLTM.

Rückgängig gilt für das ganze Match: War die letzte Änderung beim Gegner, wird
diese zurückgenommen.

## Einrichten

1. `dist/at.retroverse.nestrisltm.streamDeckPlugin` doppelklicken
   (Stream-Deck-Software ab 6.5).
2. In NestrisLTM unter *Einstellungen → API-Tokens* ein Token mit dem Bereich
   `control` anlegen.
3. Eine Taste aus der Kategorie *NestrisLTM* aufs Deck ziehen, unten Adresse
   (z. B. `http://192.168.1.11:7990`) und Token eintragen. Beides gilt für alle
   NestrisLTM-Tasten.
4. Liste mit ⟳ neu laden und Station oder Szene auswählen.
5. Für die OBS-Tasten einmal in OBS *Werkzeuge → WebSocket-Servereinstellungen →
   WebSocket-Server aktivieren* anhaken. OBS muss auf demselben PC laufen; Port und
   Passwort liest das Plugin selbst.

Version 0.2 braucht NestrisLTM ab 0.13.

## Meldungen auf der Taste

| Text | Bedeutung |
|---|---|
| `offline` | NestrisLTM nicht erreichbar; der letzte Stand bleibt abgedunkelt sichtbar |
| `Token?` | Token fehlt, ist falsch oder hat nicht den Bereich `control` |
| `LTM zu alt` | NestrisLTM ist älter als 0.13: aktualisieren |
| `keine Karte` | an der Station liegt keine Spielerkarte |
| `kein Match` | der Spieler hat gerade kein Match mit bekanntem Gegner |
| `OBS aus` | OBS läuft auf diesem PC nicht |
| `WebSocket aus` | der WebSocket-Server in OBS ist nicht aktiviert (siehe oben) |
| `OBS Passwort` | OBS lehnt das Passwort ab: OBS neu starten |
| `QUALI` | noch kein Turnierbaum fixiert, oder die Szene läuft im Quali-Modus |
| `Station?` / `Spieler?` / `Szene?` | nichts ausgewählt, oder die Szene gibt es nicht mehr (umbenannt?) |
| `kein Undo` | in diesem Match gibt es nichts zurückzunehmen |
| `Datenbank?` | NestrisLTM läuft, aber ohne Datenbank |

## Entwickeln

Siehe [CLAUDE.md](CLAUDE.md).
