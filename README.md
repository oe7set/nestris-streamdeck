# NestrisLTM für das Stream Deck

Tasten für [NestrisLTM](../nestris-ltm), den Turnier-Manager des
Retroverse-Tetris-Turniers.

| Taste | Anzeige | Drücken |
|---|---|---|
| **Herzen** | Name und Herzen eines Spielers, gefüllt oder leer, `SIEG`/`RAUS` | kurz: 2 → 1 → 0 → 2; lang (0,6 s): letzte Änderung des Matches rückgängig |
| **Nächste Runde** | Szene, Rundennummer, grün `weiter`, wenn alle fertig sind | nächste Runde; läuft noch ein Spiel, fragt sie `Sicher?` |
| **Slot zurücksetzen** | Spieler und Status | `Sicher?`, zweiter Druck innerhalb von 3 s setzt zurück |
| **Runden-Automatik** | `MANUELL` / `AUTO` | umschalten (gilt für alle Szenen) |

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
4. Liste mit ⟳ neu laden und Spieler oder Szene auswählen.

## Meldungen auf der Taste

| Text | Bedeutung |
|---|---|
| `offline` | NestrisLTM nicht erreichbar; der letzte Stand bleibt abgedunkelt sichtbar |
| `Token?` | Token fehlt, ist falsch oder hat nicht den Bereich `control` |
| `LTM zu alt` | NestrisLTM kennt `GET /api/control/state` noch nicht: aktualisieren |
| `kein Match` | dem Spielerpaar der Szene ist kein Match zugeordnet |
| `QUALI` | die Szene läuft im Quali-Modus, ohne Runden und Herzen |
| `Spieler?` / `Szene?` | nichts ausgewählt, oder die Szene gibt es nicht mehr |
| `kein Undo` | in diesem Match gibt es nichts zurückzunehmen |
| `Datenbank?` | NestrisLTM läuft, aber ohne Datenbank |

## Entwickeln

Siehe [CLAUDE.md](CLAUDE.md).
