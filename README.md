# QUALLENKÖNIG 🪼👑

Ein kleines Pixel-Art-Boss-Rush im Browser. Der Boss ist die Qualle aus der Vorlage —
und mit jeder Phase, die du besiegst, wird sie **stärker und cooler**.

Alles steckt in einer einzigen Datei: [`index.html`](index.html).
Keine Abhängigkeiten, keine Build-Schritte, keine Bilddateien — die komplette Pixel-Grafik
wird zur Laufzeit auf einen 256×192-Pixel-Buffer gezeichnet.

## Spielen

```bash
# einfach im Browser öffnen
open index.html          # macOS
xdg-open index.html      # Linux

# oder über einen lokalen Server
python3 -m http.server 8000   # → http://localhost:8000
```

## Steuerung

| Eingabe | Aktion |
|---|---|
| Pfeiltasten / WASD | U-Boot bewegen |
| Leertaste / J / Z | schießen |
| P | Pause |
| M | Ton an/aus |
| Touchpad (unter dem Spielfeld) | halten & ziehen — bewegt das U-Boot, schießt automatisch |

### Touchpad

Auf Touchgeräten erscheint unter dem Spielfeld ein Trackpad. Es steuert **relativ**,
wie das Touchpad eines Laptops: Finger irgendwo aufsetzen, ziehen — das U-Boot bewegt
sich um dieselbe Strecke mit. Wo genau man aufsetzt, spielt keine Rolle.

So bleibt der Daumen unterhalb des Bildschirms und verdeckt das Spielfeld nicht.
Solange der Finger liegt, wird automatisch geschossen.

Im Hauptmenü lässt sich das Pad über **TOUCHPAD: AN/AUS** umschalten — aus heißt,
man zieht wieder direkt auf dem Spielfeld. Am Desktop ist es standardmäßig aus,
funktioniert dort aber auch mit der Maus.

## Die fünf Phasen

Jede Phase ist eine neue Gestalt derselben Qualle. Sie bekommt mehr Leben, schnellere
Muster — und sichtbar mehr Auftritt.

| # | Name | Was sich verändert | Angriffe |
|---|---|---|---|
| 1 | **AURELIA** | die Vorlage: helle blaue Glocke, winzige Goldkrone, 5 Tentakel | Ringe, gezielte Salven, Fächer |
| 2 | **DER GEKRÖNTE** | Krone wächst auf 5 Zacken, Cyan-Aura, 7 Tentakel | + Spirale, Regen |
| 3 | **NEONSTURM** | violett-neon, Dornenkranz, leuchtende Augen, 9 Tentakel | + Laser, Tentakelschläge |
| 4 | **ABYSSALER ZORN** | purpurrot, 4 Augen, orbitierende Edelsteine, 11 Tentakel | + Mini-Quallen |
| 5 | **HERRSCHER DES ABGRUNDS** | golden, schwebende Krone mit Heiligenschein, 13 Tentakel | alles gleichzeitig |

Unter 30 % Leben geht jede Form in **Enrage** — die Muster werden dichter und schneller.

Nach Phase 5 öffnet sich **Zyklus 2**: alle fünf Formen kehren mit deutlich mehr Leben
und Tempo zurück, endlos weiter skalierend.

## Belohnungen

- **Phase 3 und 5:** Feuerkraft-Upgrade (1 → 2 → 3 Schuss)
- **Phase 4:** ein Herz mehr Maximalleben
- nach ungeraden Phasen: ein Herz aufgefüllt

## Technik

- Reines Canvas 2D auf 256×192, ganzzahlig hochskaliert (`image-rendering: pixelated`)
- Qualle prozedural gezeichnet: Glocken-Ellipse mit zeilenweisem Farbverlauf, Sinus-Tentakel
  mit Alpha-Abfall, Krone aus Zackenblöcken, Aura- und Halo-Ringe
- Eigener 3×5-Bitmap-Font für die HUD-Beschriftung
- Sound per WebAudio (Rechteck-Oszillatoren + Rausch-Buffer), kein Asset nötig
- Bestwert in `localStorage`
