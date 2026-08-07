# PIXELWORKS — Art Pack

Alles wird zur Laufzeit prozedural gezeichnet. Keine Bilddateien, keine
Base64-Blobs, keine externe Library. Die öffentliche API steht in
`docs/ART_CONTRACT.md` und ist unverändert: `ART_TILE`, `createArtPack()` und
das zurückgegebene Objekt (`TILE, ready, palette, has, frameCount, draw,
createParticles`).

## Dateien

| Datei | Inhalt |
|---|---|
| `artpack.js` | Öffentliche API, Atlas-Bau, Sprite-Dispatch, `draw()`-Blit, Tint-Cache |
| `sprite-names.js` | Single Source of Truth der Sprite-Namen (unverändert übernommen) |
| `palette.js` | 48 benannte Farben + `ART_DIM_MAP` (kalte Partnerfarbe je Farbe) |
| `pixel-buffer.js` | Mini-Zeichentoolkit auf `Uint32Array` (Linien, Discs, Polygone, Dither, Outline, Rotation, Dimmen) |
| `draw-terrain.js` | Boden-Kacheln + Erz-Overlays |
| `draw-buildings.js` | Alle Gebäude inkl. Band-Renderer und Kurvengeometrie |
| `draw-items.js` | Items 16×16 |
| `draw-ui.js` | UI-Overlays 32×32 |
| `particles.js` | Partikelsystem (Structure-of-Arrays) |
| `preview.html` | Eigenständige Testseite (alle Sprites, Animationen, Rotationen, Idle, Partikel, Zoom 1/2/4×) |

## Wie es funktioniert

1. `createArtPack()` zeichnet **einmalig** jeden Namen aus `SPRITE_NAMES` –
   alle Frames × alle 4 Rotationen – Pixel für Pixel in einen `Uint32Array`
   und schiebt das Ganze mit **einem** `putImageData` in ein Offscreen-Canvas.
2. `draw()` ist danach nur noch ein `drawImage` aus diesem Atlas. Kein
   `ctx.rotate`, kein Pfad-Zeichnen pro Frame, keine Allokation.
3. `tint` ist der einzige Sonderfall: die eingefärbte Variante wird lazy in ein
   kleines Canvas gerendert und gecacht (max. 192 Einträge).
4. Unbekannte Namen werfen nie – es kommt ein Magenta-Placeholder mit
   schwarzem Kern.

Atlas: **1024 × 544 px**, 522 Zellen, Aufbau **~55–65 ms** (kalt, Chromium
headless; warm ~26 ms). Budget 2048×2048 / 100 ms ist damit eingehalten.

## Konventionen

* **Licht kommt von oben links.** Gehäuse werden immer unrotiert gezeichnet,
  damit die Lichtrichtung stabil bleibt; nur richtungsabhängige Details
  (Auswurf, Pfeile, Bandlauf) werden über `artPxDir`/`artRectDir` gespiegelt.
* `dir` ist die **Ausgangsrichtung**: 0 = Ost, 1 = Süd, 2 = West, 3 = Nord.
* Band-Kurven: `cw` heißt, das Item dreht im Uhrzeigersinn, kommt also aus
  Richtung `(dir + 3) % 4` und verlässt die Kachel Richtung `dir`.
  `ccw` entsprechend aus `(dir + 1) % 4`.
* **Nahtlose Kacheln**: jede wiederkehrende Struktur hat eine Periode, die 32
  teilt (4/8/16), und jedes Zufallsdetail wird mit `artPxWrap` gezeichnet.
  Was rechts rausläuft, kommt links wieder rein – dadurch ist die Pixeldichte
  am Kachelrand identisch zur Kachelmitte und es entsteht kein sichtbares
  Raster, egal welche Varianten nebeneinander liegen.
* **`.idle`** ist Frame 0, durch `ART_DIM_MAP` palettentreu abgedunkelt. Glut-
  und Statusfarben fallen dabei auf totes Grau – eine stehende Maschine ist
  auf einen Blick erkennbar, ohne dass Farben außerhalb der Palette entstehen.
* **Item-Lesbarkeit** ist eine Gameplay-Anforderung: jedes Item hat eine eigene
  Silhouetten-Klasse (Klumpen / Barren / Ring / Spule / hohler Rahmen / hoch /
  Figur) **und** einen eigenen Farbton. Die Bandoberfläche ist bewusst ruhig
  gehalten (schmale Chevrons, kein Hatching), damit Items darauf herausstechen.

## Namensregeln (Bundler)

`build.js` bricht bei doppelten Top-Level-Namen ab. Deshalb trägt hier **jeder**
Top-Level-Name das Präfix `art`/`ART` (einzige Ausnahme: `createArtPack`, das
so im Contract steht). Auch modulinterne Kürzel sind eindeutig: die
Paletten-Abkürzung heißt `artPB`/`artPT`/`artPI`/`artPU` statt `P`.
ESM-Subset: keine Default-Exporte, kein `export { }`, kein `import * as`, nur
relative Imports mit `.js`.

## Testen

`preview.html` läuft eigenständig, braucht aber einen HTTP-Server (ES-Module
über `file://` blockiert der Browser):

```
npx http-server -p 8080 .      # oder python3 -m http.server 8080
# http://localhost:8080/src/art/preview.html
```

Die Seite zeigt Palette, Nahtlosigkeits-Feld, alle Gebäude mit allen Frames und
allen 4 Rotationen, den Idle-Vergleich, den Item-Lesbarkeitstest auf laufendem
Band, alle Sprites im Raster und einen Partikel-Spielplatz mit Stresstest.
Fehlende oder kaputte Sprites werden rot markiert; das Ergebnis liegt zusätzlich
maschinenlesbar in `window.artPreviewReport` (für Headless-Tests).

Geprüft mit Playwright/Chromium headless: keine Konsolenfehler, alle 107 Namen
rendern etwas anderes als den Placeholder, 1200 Partikel bei ~0,8 ms pro Frame
(Update + Draw).

## Bekannte Lücken

* `pole` hat noch keine Leitungs-Sprites zwischen zwei Masten (im Contract auch
  nicht vorgesehen) – nur Stummel an den Kachelrändern.
* `assembler` ist laut Design 2×2, wird aber – wie im Contract festgelegt – als
  einzelne 32×32-Kachel gezeichnet.
* `ore.<kind>` ohne Dichte-Suffix ist absichtlich identisch mit `.2` (mittlere
  Dichte).
* Terrain-Übergänge zwischen zwei Bodenarten (Kanten-Tiles) gibt es nicht; die
  Sorten stoßen hart aneinander, weil der Contract keine Übergangs-Sprites
  vorsieht.
