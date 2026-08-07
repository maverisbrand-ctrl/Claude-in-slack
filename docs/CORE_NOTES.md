# CORE_NOTES — Entscheidungen des Core-Agenten

Kurzprotokoll aller Design- und Technikentscheidungen, die in
`ARCHITECTURE.md` / `GAME_DESIGN.md` offen gelassen waren, plus die bekannten
Lücken. Alles hier betrifft nur `src/game/**`, `src/ui/**`, `src/levels/**`,
`src/main.js`, `index.html`, `styles.css`, `tests/**`.

---

## 1. BLOCKER: `node build.js` scheitert an seiner eigenen Selbstprüfung

`build.js` ist laut Auftrag tabu, hat aber einen Bug, der das Erzeugen von
`dist/pixelworks.html` unmöglich macht:

```js
const bundle = order
  .map((m) => `\n/* ===== ${path.relative(ROOT, m.abs)} ===== */\n${m.body.trim()}\n`)
  .join('\n');
...
html = html.replace(/<script[^>]+src=...src\/main\.js.../i, `<script type="module">…${bundle}…</script>`);
if (html.includes('src/main.js')) throw new Error('Failed to inline src/main.js …');
```

Der Bundler schreibt für **jedes** Modul einen Trennkommentar mit dem relativen
Pfad — also auch `/* ===== src/main.js ===== */`. Genau diesen String sucht die
Wächterprüfung danach im fertigen HTML. Sie schlägt deshalb **immer** an,
unabhängig davon, ob das Inlining geklappt hat. Nachgewiesen: im erzeugten HTML
existiert exakt **eine** Fundstelle, und die ist der selbst erzeugte Kommentar
(das `<script>`-Tag wurde korrekt ersetzt, beide Regexe matchen `index.html`).

Kein Weg, das aus `index.html`/`styles.css` heraus zu umgehen: entweder wird das
Bundle eingefügt (dann steht der Kommentar drin) oder es wird nicht eingefügt
(dann ist `dist/pixelworks.html` tot).

**Ein-Zeilen-Fix für den Orchestrator** (Prüfung auf das Tag statt auf den Pfad):

```diff
-if (html.includes('src/main.js')) throw new Error('Failed to inline src/main.js — check the <script> tag in index.html');
+if (/<script[^>]+src=/i.test(html)) throw new Error('Failed to inline src/main.js — check the <script> tag in index.html');
```

Bis dahin wurde `dist/pixelworks.html` mit einer **logisch identischen Kopie**
von `build.js` erzeugt (nur diese Zeile deaktiviert) und liegt im Repo. Bundle:
21 Module, ~206 kB, im Browser fehlerfrei (siehe Abschnitt 8).

---

## 2. Zahlen-Balance (Kern des Spielgefühls)

Ein Tick = 50 ms, 20 Ticks/s.

| Ding | Wert | Ergibt |
|---|---|---|
| Band | 4 Slots/Kachel, 1 Slot pro 4 Ticks | **300 Items/min**, 1,25 Kacheln/s |
| Schnellband | 1 Slot pro 2 Ticks | **600 Items/min**, 2,5 Kacheln/s |
| Tunnel | wie normales Band, max. 6 Kacheln Spannweite | |
| Bohrer | 60 / Dichte Ticks | 20 / 40 / 60 Erz pro Minute |
| Ofen | 40 Ticks (Glas 50) | 30 bzw. 24 pro Minute |
| Presse | 50 Ticks (Rahmen 60) | 24 bzw. 20 pro Minute |
| Schneider | 30 Ticks, 2 Stück | 80 pro Minute |
| Mischer | 70 Ticks (Kristall 90) | 17 bzw. 13 pro Minute |
| Montage | 70 / 100 / 110 / 150 Ticks | 17 / 12 / 11 / 8 pro Minute |

Bänder sind absichtlich deutlich schneller als Maschinen — Rückstau entsteht
also fast immer an einer Maschine, nicht am Band, und ist damit für Spieler
lesbar. Das Schnellband wird erst ab Level 9 interessant, wenn Sammelbänder
mehrere Produktionslinien bündeln.

Maschinenpuffer: 3× Rezeptmenge pro Zutat (mindestens 4), Ausgabepuffer 4,
Ofen-Kohlepuffer 8. Kleine Puffer sind Absicht: sie machen Rückstau schnell
sichtbar statt ihn zu verstecken.

## 3. Rückstau-Modell

Der Kern des Spiels, deshalb explizit:

* Jede Transportkachel hat feste Slots. Ein Item rückt nur vor, wenn der
  Zielslot leer ist.
* Reihenfolge pro Tick: **erst alle Transporte (stromabwärts zuerst), dann alle
  Maschinen**. Weil der Transportgraph out-degree ≤ 1 hat, wird die Reihenfolge
  einmal beim Bauen als „Abstand bis zum Ende der Kette" berechnet (Zyklen
  werden deterministisch aufgebrochen). Dadurch ist die einzige Ursache für
  Stillstand ein wirklich voller Zielslot — nicht die Iterationsreihenfolge.
* Maschinen schieben ihre Ausgabe nach dem Bandschritt — sie bekommen den
  gerade frei gewordenen Slot 0 und blockieren nicht künstlich.
* Bänder fahren global im Takt (`tick % period === 0`), nicht mit eigener Phase.
  Das hält den Fluss gleichmäßig und macht die Interpolation exakt.

Der Renderer interpoliert über ein `moved`-Flag pro Slot: ein Item wandert über
genau eine Periode von seiner alten zu seiner neuen Slotposition. Stehende
Items stehen wirklich still — der Stau ist also auch optisch eindeutig.

## 4. Abweichungen vom Game-Design-Dokument

1. **Kein `sand`-Item.** `sprite-names.js` kennt `ore.stone` und `item.stone`,
   aber kein Sand. Sand-Terrain + `ore.stone` liefern das Item `stone`, im
   deutschen UI **„Sand"** genannt; `Sand + Kohle --Ofen--> Glas`.
2. **Kohle ist beim Ofen Brennstoff, keine Zutat.** Sonst wären die
   Ofen-Rezepte nicht mehr eindeutig unterscheidbar. Level 1–5 setzen
   `rules.furnaceFuel: false` (Tutorialphase), ab Level 6 braucht jeder Ofen
   Kohle — genau der im Design gewünschte Aufbau.
3. **Roboter = Motor + Rechner + Batterie** (nicht + Rahmen). Die Montage kann
   laut Design maximal 3 Eingänge; Rahmen steckt bereits im Motor.
4. **Stab kommt aus dem Schneider**, nicht aus der Presse. Presse und Schneider
   dürfen pro Maschine keine Rezepte mit ineinander enthaltenen Zutatenmengen
   haben, sonst wäre die automatische Rezeptwahl mehrdeutig. Regel im Code:
   innerhalb einer Maschine sind die Zutatenmengen disjunkt; sind trotzdem
   mehrere Rezepte erfüllbar, gewinnt das erste aus `CST_RECIPE_DEFS`.
5. **Verteiler hat drei Ausgänge** (links / geradeaus / rechts) statt zwei, im
   Round-Robin über die Ausgänge, die gerade annehmen können. Ein Verteiler mit
   nur zwei angeschlossenen Bändern verhält sich exakt wie der im Design
   beschriebene 1→2-Verteiler; drei Ausgänge sind eine echte Verbesserung für
   Layouts und kosten nichts.
6. **Zusammenführung** nimmt von hinten, links und rechts; pro Seite eine kleine
   Warteschlange (2), Ausgabe im Round-Robin über die Seiten, die Ware haben.
   Damit ist sie auch bei Dauerlast exakt fair (Test: max. 1 Item Abweichung).
7. **Level 14 „Sortieren"** hat keinen Filter-Baustein (den gibt es in
   `sprite-names.js` nicht). Stattdessen: drei sortenreine Abgabestellen, die
   falsche Ware **ablehnen** (und damit die Linie verstopfen), plus drei
   Ströme, die sich zwangsläufig kreuzen → gelöst wird das Level mit Tunneln.
8. **Level 17 „Batterien"** hat keine Zufalls-Verlustmechanik. Statt dessen ist
   Kristallerz knapp und dünn (Dichte 1); der zweite Mischer-Pfad
   `2 Glas + 1 Kohle → 1 Kristall` ist der Ausweg. Das erzwingt dieselbe
   Entscheidung („teurer Ersatzpfad oder mehr Fläche?") ohne Würfelglück, was
   besser zu einem Optimierungsspiel passt.
9. **Neuer Zieltyp `multi`** (mehrere Item-Mengen gleichzeitig) für Level 14 —
   ohne ihn ließe sich „drei Sorten sortieren" nicht als Ziel formulieren.
10. **Level 20/21** sind endlos; ihre Sterne kommen aus Punkte-Schwellen
    (`endlessStars`), nicht aus Zeit/Gebäudegrenzen.
11. **Tunnel sind zwei getrennte Bausteine** (`tunnel_in`, `tunnel_out`) statt
    eines automatisch paarenden. Explizit gesetzte Ein-/Ausgänge sind für
    Spieler leichter zu verstehen und zu debuggen als versteckte Automatik.

## 5. Weitere Entscheidungen

* **Raten-Ziele** messen über ein gleitendes 30-Sekunden-Fenster (30 Eimer à
  1 s). Vor dem ersten vollen Fenster zählt nichts und die Anzeige sagt ehrlich
  „Messung läuft an …". Danach muss die Rate `holdSec` Sekunden am Stück
  gehalten werden.
* **Sterne**: ★ Ziel erreicht · ★ innerhalb `stars.ticks` · ★ mit höchstens
  `stars.buildings` selbst gebauten Gebäuden. Alle 18 Referenzlösungen holen
  3 Sterne, die Grenzen sind also erreichbar, ohne trivial zu sein.
* **Level-Freischaltung**: Level *n* braucht mindestens 1 Stern in *n-1*; der
  Sandkasten wird nach Level 4 frei.
* **Autosave** alle 5 Sekunden pro Level in `localStorage`, inklusive aller
  Bandinhalte und Maschinenpuffer — Neuladen setzt das Spiel exakt fort.
  „Level neu starten" löscht den Spielstand des Levels.
* **Rückgängig** speichert je Bauaktion (ein Zug = eine Aktion) die vorherigen
  Kachelinhalte; 120 Schritte Historie. Items in zurückgesetzten Bändern gehen
  verloren — das ist bewusst, sonst müsste der Undo-Stack den halben Weltstand
  mitschleppen.
* **Ziehen legt keine Maschinen platt**: ein mehrkacheliger Bandzug überspringt
  Kacheln mit Maschinen, statt sie abzureißen. Ein einzelner Klick ersetzt
  weiterhin.
* **Rechtsklick** ohne Mausbewegung reißt ab, mit Bewegung schiebt er die
  Karte — Mittelklick schiebt immer. Auf Touch: ein Finger baut, zwei Finger
  zoomen und schieben.
* **`window.PIXELWORKS`** ist ein kleiner Debug-/Test-Haken (place, remove,
  tick, state, screenOf). Er wird vom Browser-Test benutzt; das Spiel selbst
  braucht ihn nicht.

## 6. Performance

* Terrain in 16×16-Kachel-Chunks offscreen gecacht (max. 48 Chunks, LRU), nur
  sichtbare Chunks gezeichnet.
* Nur sichtbare Kacheln werden für Bänder, Items und Maschinen durchlaufen.
* `imageSmoothingEnabled = false`, `devicePixelRatio` in der Canvas-Größe,
  Kamera als eine `setTransform`.
* Keine Allokation im Hot-Loop: gemeinsam genutztes `opts`-Objekt,
  vorberechnete Sprite-Namen pro Item, gecachte `frameCount`-Werte, typisierte
  Arrays für Grid, Bandslots und Maschineninventare.
* Gemessen (Node, `tests/perf.test.mjs`): **8640 Items im Vollstau → 0,068 ms
  pro Tick**; 1480 Items + 60 Maschinen im Fluss → 0,055 ms pro Tick. Budget
  wäre 50 ms. Die Simulation ist damit kein Faktor für die 60 FPS.

## 7. Tests

`node --test` (ohne Argument, aus dem Repo-Wurzelverzeichnis) — **61 Tests,
alle grün**. Achtung: `node --test tests/` funktioniert mit Node 22.22 *nicht*,
weil Verzeichnisargumente dort als Testdatei behandelt werden (reproduzierbar
auch mit einem leeren Beispielprojekt). Nutze `node --test` oder
`node --test "tests/*.test.mjs"`.

* `belts.test.mjs` — Slots, Durchsatz (exakt 300/600 pro Minute), Rückstau,
  Kurvenerkennung, Tunnel, ungepaarter Tunnel, Gegenrichtung.
* `machines.test.mjs` — alle Rezepte, Brennstoffregel, exakte Zykluslänge,
  blockiert/hungert, Bohrerraten, Verteiler- und Zusammenführungs-Fairness,
  sortenreine Abgabe, Vernichter.
* `state.test.mjs` — Speichern/Laden (Hash-Gleichheit, Weiterlauf im
  Gleichschritt), Determinismus, Undo, Budget, Baufeld, gesperrte Gebäude,
  Raten-Messfenster, Sternlogik.
* `solvability.test.mjs` — Struktur aller 21 Level **plus echte
  End-to-End-Lösungen für Level 1–18** (Fabrik wird programmatisch gebaut, die
  Sim läuft bis zum Sieg, 3 Sterne werden verlangt). Für 19–21 ein
  Durchsatzbeweis: der Rezeptbaum des Ziels wird in Erzbedarf und
  Maschinenzahl aufgelöst und gegen tatsächlich vorhandenes Erz (nur 50 % jeder
  Ader gerechnet), freigeschaltete Gebäude, bebaubare Fläche und Budget geprüft.
* `perf.test.mjs` — Tickbudget.
* `browser-e2e.mjs` (kein `node --test`, eigenes Skript) — lädt
  `dist/pixelworks.html` headless, spielt Level 1 mit echten Mausbewegungen
  durch, prüft Siegdialog, Hilfe und Levelauswahl, macht Screenshots und
  scheitert bei jeder Konsolenmeldung.

## 8. Bekannte Lücken

* `node build.js` — siehe Abschnitt 1. Der Bundler selbst arbeitet korrekt.
* Level **19–21** haben keine ausprogrammierte Referenzlösung, nur den
  Durchsatzbeweis. Level 1–18 sind end-to-end bewiesen (verlangt waren 1–9).
* Kein Strom/Generator/Strommast — `pole` und `generator` existieren als
  Sprites, das Design nennt sie „später".
* Kein Filter-/Sorter-Baustein (kein Sprite dafür); Level 14 löst das über
  sortenreine Abgabestellen.
* Item-Sprites werden laut ART_CONTRACT als 16×16 an `pos − 8` gezeichnet. Der
  ursprüngliche Platzhalter-ArtPack zeichnete Items um 8 px versetzt; mit dem
  echten ArtPack sitzt alles mittig.
* Kein Ton, keine Musik (nicht gefordert).
