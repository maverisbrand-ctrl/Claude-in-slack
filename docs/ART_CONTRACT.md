# ART CONTRACT — Schnittstelle zwischen Core-Agent und Art-Agent

Der Core-Agent kennt **nur** diese API. Der Art-Agent darf intern alles
umbauen, solange diese Signaturen und die Sprite-Namen stabil bleiben.

## API von `src/art/artpack.js`

```js
export const ART_TILE = 32;            // Kantenlänge einer Kachel in Art-Pixeln
export function createArtPack();       // → ArtPack (synchron, ohne await nutzbar)
```

`ArtPack` (Objekt mit Methoden):

```js
art.TILE                       // number, = ART_TILE
art.ready                      // Promise<void>, resolved wenn Atlas fertig ist
                               // (darf sofort resolved sein; draw() muss auch
                               //  vorher schon funktionieren — notfalls Fallback)

art.has(name)                  // boolean — existiert dieser Sprite?

art.draw(ctx, name, dx, dy, opts?)
  // Zeichnet Sprite `name` mit der linken oberen Ecke auf (dx, dy) in
  // ctx-Koordinaten. Größe = TILE×TILE (bzw. die im Namen dokumentierte).
  // opts = {
  //   rot:   0|1|2|3   Rotation im Uhrzeigersinn (0 = nach Osten/rechts)
  //   frame: number    Animationsframe, wird intern modulo frameCount genommen
  //   scale: number    Default 1
  //   alpha: number    Default 1
  //   tint:  string|null  optionale Einfärbung (CSS-Farbe), Default null
  // }

art.frameCount(name)           // number — Anzahl Animationsframes (>=1)
art.palette                    // { name: '#rrggbb', ... } Farbpalette
art.createParticles()          // → ParticleSystem
```

`ParticleSystem`:

```js
ps.spawn(kind, x, y, opts?)    // kind: 'smoke'|'spark'|'dust'|'steam'|'pop'|'sparkle'
ps.update(dtMs)
ps.draw(ctx)
ps.clear()
ps.count                       // number, aktive Partikel
```

**Wichtig:** `art.draw()` darf für unbekannte Namen **nicht** werfen. Es malt
dann ein auffälliges Magenta-Placeholder-Quadrat.

## Sprite-Namen (Single Source of Truth: `src/art/sprite-names.js`)

Diese Datei exportiert `export const SPRITE_NAMES = [...]`. Der Core-Agent
darf sich auf **jeden** hier gelisteten Namen verlassen.

### Terrain (32×32, keine Rotation)
`ground.grass` `ground.dirt` `ground.sand` `ground.stone` `ground.water`
Jeweils zusätzlich mit Varianten-Suffix `.a` `.b` `.c` für Kachel-Abwechslung.

### Ressourcen-Overlays (32×32, über Terrain gezeichnet)
`ore.iron` `ore.copper` `ore.coal` `ore.stone` `ore.crystal` `ore.oil`
Jeweils Dichte-Suffix `.1` `.2` `.3` (dünn → dicht).

### Gebäude (32×32, `rot` wird respektiert)
| Name | Frames | Bemerkung |
|---|---|---|
| `belt` | 8 | Laufband gerade, animiert in Laufrichtung |
| `belt.curve.cw` / `belt.curve.ccw` | 8 | Kurve rein→raus |
| `belt.fast` / `belt.fast.curve.cw` / `belt.fast.curve.ccw` | 8 | schnellere Stufe, andere Farbe |
| `tunnel.in` / `tunnel.out` | 1 | Untergrundband |
| `miner` | 6 | Bohrer, animiert |
| `furnace` | 4 | Schmelzofen, Glut-Animation |
| `assembler` | 6 | 2×2-Logik, aber als 32×32 Kachel gezeichnet |
| `cutter` | 4 | |
| `press` | 4 | |
| `mixer` | 4 | |
| `splitter` | 2 | |
| `merger` | 2 | |
| `sink` | 4 | Abgabestelle / Level-Ziel |
| `trash` | 2 | Vernichter |
| `pole` | 1 | Strommast (später) |
| `generator` | 4 | |

Jedes Gebäude zusätzlich als `<name>.idle` (Frame 0, gedimmt) — der Core
zeichnet `.idle`, wenn die Maschine steht (kein Input / blockiert).

### Items (16×16, Suffix-frei skaliert)
`item.iron_ore` `item.copper_ore` `item.coal` `item.stone` `item.crystal`
`item.iron_plate` `item.copper_plate` `item.glass` `item.gear` `item.wire`
`item.circuit` `item.rod` `item.frame` `item.engine` `item.battery`
`item.computer` `item.robot`

### UI-Overlays (32×32)
`ui.select` `ui.invalid` `ui.valid` `ui.arrow` `ui.lock` `ui.star`

## Regeln für den Art-Agenten

- Palette: max. 48 Farben, klare Pixel-Art-Ästhetik, 1px-Outline, konsistente
  Lichtquelle **oben links**.
- Alles wird **einmalig beim Start** in einen Offscreen-Atlas gerendert
  (`document.createElement('canvas')`), danach ist `draw()` nur noch ein
  `drawImage`-Blit. Kein Per-Frame-Pfad-Zeichnen.
- Rotation über 4 vorgerenderte Varianten im Atlas (nicht via `ctx.rotate`
  zur Laufzeit — das kostet und verwischt Pixel).
- Atlas-Budget: unter ~2048×2048 px bleiben.
- Testseite `src/art/preview.html` bauen: zeigt alle Sprites + Animationen +
  Partikel in einem Raster, damit die Grafik unabhängig vom Spiel prüfbar ist.
