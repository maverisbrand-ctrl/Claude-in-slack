# CLOUDBORNE — Der Ritter der unendlichen Wolken

Ein endloser Wolken-Hüpfer für den Browser. Ein Ritter springt Wolke um Wolke
immer weiter nach oben, durch sechs Himmelswelten, die sich mit der Höhe
verwandeln. Kein Ende, nur die eigene Bestmarke.

**Spielen:** `index.html` im Browser öffnen. Das war's — eine einzige Datei,
keine Installation, kein Server, keine Abhängigkeiten.

## Steuerung

| Taste | Wirkung |
|---|---|
| `A` / `D` oder `←` `→` | Bewegen (die Maus steuert ebenfalls) |
| `S` / `↓` | **Umhang-Gleiten** — der Mantel bläht sich zum Fallschirm |
| `Leertaste` | **Klingen-Dash** — einmal pro Sprung, zerschneidet Wolken und Gegner |
| `P` / `Esc` | Pause · `M` Ton · `R` Neustart |

### Auf dem Handy

Der Bildschirm ist in drei Spalten geteilt:

| Zone | Wirkung |
|---|---|
| Linker Rand (34 %) | Nach links |
| Rechter Rand (34 %) | Nach rechts |
| **Mitte kurz antippen** | **Klingen-Dash** — zerschneidet Wolken und Gegner |
| **Mitte gedrückt halten** | Umhang-Gleiten |

Die Mittelspalte ist also eine einzige Zone: Antippen schlägt zu, Halten gleitet.
Bei den ersten drei Läufen blendet sich die Einteilung kurz ein.

Geräteneigung steuert ebenfalls, sofern der Browser sie ohne Rückfrage
freigibt — auf iOS verlangt Safari dafür eine Berechtigung, die das Spiel nicht
anfordert; dort funktionieren die Touch-Zonen.

## Was das Spiel ausmacht

- **Ein echt simulierter Umhang.** Der Mantel ist ein Verlet-Stoffnetz aus 56
  Massepunkten mit Struktur-, Quer- und Diagonalverbindungen. Er fängt Wind,
  schleppt hinter Bewegungen her — und beim Gleiten bläht er sich auf und wird
  zum Fallschirm. Simulation und Spielmechanik sind dasselbe Objekt.
- **Aufwinde.** Sichtbare Luftsäulen tragen dich weit nach oben, aber nur, wenn
  du im Gleitflug hineinsegelst. Gleiten ist damit kein Bremsen, sondern Technik.
- **Wolken zerschneiden.** Der Dash spaltet Wolken in zwei auseinandertreibende
  Hälften und füllt dafür das Äther-Herz.
- **Die Kette.** Jede noch unbetretene Wolke erhöht den Multiplikator — landest
  du zweimal auf derselben, fällt er auf null. Das treibt nach oben statt zum
  Verweilen.
- **Die Auffahrt.** Ist das Äther-Herz voll, löst sich der Ritter in einen
  Regenbogenflug auf: unverwundbar, alles zerschneidend, mit farbig
  durchlaufendem Umhang.
- **Dein eigener Geist.** Der beste Lauf wird aufgezeichnet und läuft beim
  nächsten Versuch als durchscheinender Ritter neben dir her.
- **Sechs Himmelswelten** mit eigener Farbstimmung, eigenem Wetter, eigener
  Musik und eigenen Bewohnern: Morgenbresche (Vögel) · Azurweite ·
  Donnergewölbe (Regen, Blitze, Sturmaale) · Nordlichtschleier (Polarlicht,
  Sternenwale) · Stratoskante (Eiskristalle, Kristallrochen) · Das Leere Oben
  (Nebel, Planeten, Void-Quallen).

## Wolkenarten

| Wolke | Verhalten |
|---|---|
| Normal | Trägt zuverlässig |
| Treibend | Wandert seitlich |
| Mürbe (warm) | Bricht nach einer Landung weg |
| Sturm (dunkel) | Federt weit, entlädt Blitze |
| Prisma (schillernd) | Schleudert doppelt so hoch |
| Phasen | Blendet rhythmisch ein und aus — nur sichtbar tragfähig |
| Glut | Ganz oben; federt kräftig und sprüht Funken |

Dazu Sterne (Äther), Schilde und Federantriebe als Gegenstände sowie Gargoyles
und Wraiths als Gegner — von oben zertreten oder im Dash zerschlagen.

## Technik

Alles ist prozedural: es gibt keine einzige Bild- oder Audiodatei.

- **Grafik** in Canvas 2D. Wolken werden als Ellipsen-Metaballs in Offscreen-
  Canvases vorgerendert und pro Biom neu eingefärbt, statt jeden Frame neu
  gezeichnet zu werden. Bloom läuft über einen Glüh-Puffer in einem Drittel der
  Auflösung.
- **Ritter und Gegner** sind reine Vektorpfade mit Metallverläufen — Helm,
  Visier, Schulterplatten, Schild, Schwert, wehender Helmbusch.
- **Musik und Effekte** entstehen live in der Web Audio API: Pad-Synth mit
  Filter-LFO, generative Arpeggios auf biomabhängigen Skalen und ein
  Faltungshall aus erzeugtem Rauschen.
- **Physik** läuft in festen 1/90-Sekunden-Schritten mit Akkumulator, die
  Darstellung entkoppelt davon.
- **Qualitätsstufen** regeln sich selbst: bleibt die Bildrate zweimal in Folge
  unter etwa 38 fps, werden Partikel, Glühen und Auflösung reduziert; erholt sie
  sich dauerhaft, steigt die Qualität wieder. Optimiert für Chrome.

Zum Inspizieren steht in der Konsole `window.__CB` bereit — Zustand lesen,
`__CB.warp(8000)` für eine Höhe, `__CB.setQuality(2)` für die Qualitätsstufe.
