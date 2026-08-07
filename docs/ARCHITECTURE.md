# PIXELWORKS — Architektur & Arbeitsteilung

Ein Pixel-Art Factory-Automation-Spiel im Browser. Kein Build-Step nötig,
reine ES-Module. Ein zusätzlicher Bundler (`build.js`, Node, keine Deps)
erzeugt am Ende eine einzelne self-contained `dist/pixelworks.html`.

## Grundregeln (für ALLE Beteiligten)

1. **Kein npm, keine externen Libraries, keine Netzwerk-Assets.** Alles läuft
   offline aus dem Repo. Grafik wird zur Laufzeit prozedural auf Canvas
   gezeichnet (kein PNG/Base64-Blob nötig).
2. **Canvas 2D**, `imageSmoothingEnabled = false`, integer-Pixel-Positionen.
3. **ESM-Subset für den Bundler** — halte dich strikt daran:
   - Imports nur oben in der Datei, Form: `import { a, b } from './pfad.js';`
   - Exporte nur als `export function f()`, `export const x`, `export class C`
   - **Kein** `export default`, **kein** `export { a as b }`, **kein**
     `import * as ns`, kein dynamisches `import()`.
   - Top-Level-Namen müssen projektweit eindeutig sein (Modulpräfix im Namen
     hilft, z.B. `artDrawBelt`, `simTickBelts`).
4. Sprache im UI: **Deutsch**. Code/Kommentare: Englisch.
5. **Nicht committen.** Der Orchestrator committet. Einfach Dateien schreiben.

## Datei-Eigentum (NICHT in fremde Dateien schreiben)

| Bereich | Dateien | Eigentümer |
|---|---|---|
| Simulation, Level, UI, Entry | `src/game/**`, `src/ui/**`, `src/levels/**`, `src/main.js`, `index.html`, `styles.css` | Core-Agent |
| Grafik, Sprites, Animation, Partikel | `src/art/**` | Art-Agent |
| Bundler, Docs | `build.js`, `docs/**` | Orchestrator |

Die einzige Schnittstelle zwischen beiden ist `src/art/artpack.js` +
`src/art/sprite-names.js` (siehe `docs/ART_CONTRACT.md`).

## Laufzeit-Architektur

```
main.js
 ├─ art/artpack.js      createArtPack()  → prerendert Sprite-Atlas (offscreen)
 ├─ game/sim.js         reine Simulation, fixer Tick (20 Hz), kein DOM
 ├─ game/render.js      liest Sim-State, zeichnet via ArtPack
 ├─ game/input.js       Maus/Touch/Tastatur → Commands an Sim
 ├─ levels/levels.js    Level-Definitionen (Daten, kein Code-Logik-Dump)
 └─ ui/hud.js           DOM-Overlay: Toolbar, Ziele, Statistiken
```

- **Fixed timestep**: Simulation läuft in festen Ticks (`TICK_MS = 50`),
  Rendering interpoliert. Accumulator-Loop, max. 5 Catch-up-Ticks pro Frame.
- **Determinismus**: Die Simulation darf `Math.random()` nur über einen
  seeded PRNG benutzen, damit Level reproduzierbar sind.
- **Performance-Budget**: 60 FPS bei 200×200 Grid und ~5000 Items auf Bändern.
  Nur sichtbare Kacheln zeichnen (Culling über die Kamera-Bounds), statische
  Terrain-Ebene in ein Offscreen-Canvas cachen und nur bei Änderung neu malen.
