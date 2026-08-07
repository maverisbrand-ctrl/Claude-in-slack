# PIXELWORKS — Game Design

Factory-Automation auf einem Kachelgitter. Rohstoffe abbauen → über Bänder
transportieren → in Maschinen veredeln → an der Abgabestelle (`sink`) abliefern.
Der Reiz entsteht aus **Durchsatz, Verstopfung und Layout**, nicht aus Grafik.

## Kern-Mechaniken

### Bänder
- Jede Band-Kachel hat feste Slots (Empfehlung: 4 Slots pro Kachel).
- Ein Item rückt vor, wenn der nächste Slot frei ist → **Rückstau entsteht
  von selbst** und ist die zentrale Fehlerquelle, die Spieler lösen müssen.
- Kurven ergeben sich automatisch aus der Nachbarschaft (Input-Richtung ≠
  Output-Richtung → `belt.curve.cw` / `.ccw`).
- Schnelles Band (`belt.fast`) als spätere Stufe, ~2× Durchsatz.
- Tunnel (`tunnel.in`/`tunnel.out`): überbrückt bis zu N Kacheln, um andere
  Bänder zu kreuzen.

### Maschinen
Einheitliches Modell: `inputs` (Buffer je Item-Typ) → `duration` Ticks →
`outputs`. Läuft nur, wenn alle Inputs da sind **und** der Output-Puffer nicht
voll ist. Ausgabe wird in die Kachel vor der Ausgangsseite geschoben.

| Maschine | Funktion |
|---|---|
| `miner` | fördert Erz aus dem Feld darunter; Rate ∝ Erzdichte |
| `furnace` | 1 Erz + Kohle → 1 Platte |
| `press` | 2 Platten → 1 Zahnrad / Stab |
| `cutter` | 1 Platte → 2 Draht |
| `mixer` | 2 Zutaten → Legierung/Glas |
| `assembler` | bis zu 3 Inputs → 1 Produkt |
| `splitter` | 1 Eingang → 2 Ausgänge, round-robin |
| `merger` | 2 Eingänge → 1 Ausgang, fair |
| `sink` | Abgabestelle, zählt Lieferungen (Level-Ziel) |
| `trash` | vernichtet Items (Überschuss) |

### Rezeptbaum (Beispiel, vom Core-Agenten final festzulegen)
```
iron_ore  --furnace--> iron_plate --press--> gear
copper_ore--furnace--> copper_plate--cutter--> wire
sand      --furnace--> glass
iron_plate + 3 wire        --assembler--> circuit
2 gear + 1 rod + 1 frame   --assembler--> engine
circuit + glass + wire     --assembler--> computer
engine + computer + battery + frame --assembler--> robot
```

### Ziele & Bewertung
Zwei Zielarten:
1. **Menge**: „liefere 40 Zahnräder"
2. **Durchsatz**: „halte 30 Platten/min für 45 s" ← ab Mitte des Spiels der
   interessantere Typ, weil er echte Optimierung erzwingt.

3-Sterne-Wertung pro Level: ★ geschafft · ★ unter Zeit-/Tick-Grenze ·
★ mit ≤ N Gebäuden (Effizienz). Fortschritt in `localStorage`.

## Level-Progression (20 Level + Sandbox)

**Akt I — Transport** (nur Band, ein Erz, keine Zeitlimits, sehr fehlertolerant)
1. *Erste Schritte* — 3 Bänder von Kiste zu Abgabe. Nur Band. 10 Erz.
2. *Der Bohrer* — Bohrer setzen + Band. 25 Eisenerz.
3. *Um die Ecke* — Hindernis, Kurven nötig. 40 Kupfererz.
4. *Zwei Adern* — Merger, zwei Bohrer, eine Abgabe.

**Akt II — Verarbeitung**
5. *Feuer* — Schmelzofen: Erz → Platte. 30 Platten.
6. *Brennstoff* — Ofen braucht Kohle: zweiter Strom, zwei Bohrer.
7. *Zahnräder* — Presse, 2 Platten → 1 Zahnrad.
8. *Teilen* — Splitter versorgt zwei Öfen aus einem Bohrer.
9. *Durchsatz* — erstes Raten-Ziel; zwingt zu paralleler Produktion.

**Akt III — Logistik**
10. *Untergrund* — Tunnel, Bänder kreuzen sich.
11. *Draht* — Cutter, Kupferkette.
12. *Schaltkreise* — Assembler, erste 2-stufige Kette (Platte + 3 Draht).
13. *Enge* — kleines Baufeld + Budget-Limit, Layout-Puzzle.
14. *Sortieren* — gemischtes Band, Items nach Typ auf drei Abgaben verteilen.

**Akt IV — Fabrik**
15. *Glas* — Sand → Glas, dritte Rohstoffart.
16. *Motoren* — 3-Input-Assembler, tiefer Baum.
17. *Batterien* — Kristallkette + Kühlung/Verlust-Mechanik.
18. *Rechner* — hoher Durchsatz, mehrere Zwischenprodukte parallel.

**Akt V — Meisterschaft**
19. *Roboter* — kompletter Baum, große Karte, hartes Raten-Ziel.
20. *Endlosfabrik* — kein Ende: Punkte/min, persönlicher Rekord.

**Sandbox** — alles frei, unbegrenzte Ressourcen, großes Feld.

Kurve der Schwierigkeit: Level 1–4 sind in <60 s lösbar und erklären je genau
**eine** neue Sache. Ab Level 9 gibt es keine Handhalterei mehr.

## UX-Anforderungen (Browser)

- **Ziehen zum Band-Legen** (Klick-Drag zieht eine ganze Linie/L-Form) —
  ohne das ist das Spiel unspielbar.
- Hotkeys: `1..9` Gebäude, `R` drehen, `X`/Rechtsklick abreißen, `Q` Pipette,
  `Leertaste` Pause, `+/-` Simulationsgeschwindigkeit (1×/2×/4×), `Esc` Menü.
- Kamera: Mausrad zoomen (auf Cursor), Mittel-/Rechtsdrag oder WASD schieben.
- **Touch**: Ein-Finger baut, Zwei-Finger pinch-zoom/pan. Toolbar groß genug
  für Daumen.
- Zielanzeige immer sichtbar (Fortschrittsbalken + Items/min live).
- Blockierte/hungernde Maschinen visuell markieren (`.idle`-Sprite + Icon) —
  das ist das wichtigste Debug-Werkzeug für den Spieler.
- Rückgängig (`Strg+Z`) für Bauaktionen.
- Level-Auswahl mit Sternen, Fortschritt in `localStorage`, „Level neu starten".
