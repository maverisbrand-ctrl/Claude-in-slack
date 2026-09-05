# Wortstrom

Ein RSVP-Speedreader (Rapid Serial Visual Presentation): Text einfügen, Play drücken,
und der Text läuft Wort für Wort an genau einer Stelle ab — mit rotem Fokusbuchstaben
und Kerbe darüber und darunter, wie beim Spritz-Prinzip.

**Live:** https://claude.ai/code/artifact/9b09f0fe-a30c-42af-9615-1f1cdb9b7994

## Was drin ist

- **Fokuspunkt (ORP):** Der rote Buchstabe sitzt nicht in der Wortmitte, sondern leicht
  links davon (Index 0/1/2/3/4 je nach Wortlänge). Er liegt bei jedem Wort exakt auf
  derselben Bildschirmposition, markiert durch die Kerben in den beiden Haarlinien.
- **Tempo:** 100–1200 wpm per Regler oder Presets (250/400/600/800), auch während
  des Abspielens änderbar.
- **Satzpause:** 0–6 Wortlängen Pause am Satzende (Default 3), Absatzende zusätzlich +60 %.
- **Natürlicher Rhythmus** (optional): Wörter über 7 Buchstaben bekommen +6 % pro
  Zusatzbuchstabe, Kommas/Semikolons +0,4 Wortlängen.
- **Transport:** Play/Pause (Pause spult ein Wort zurück), Satz vor/zurück, von vorn,
  Scrubber mit Satzmarken auf der Leiste.
- **Kontextzeile** (optional): Nachbarwörter blass unter dem Fenster.
- **Tastatur:** Leertaste = Play/Pause, ←/→ = Wort, Shift+←/→ = Satz, ↑/↓ = Tempo ±25.
- Text, Position und Einstellungen bleiben im `localStorage` erhalten.

Abkürzungen (`z.B.`, `Dr.`, `1.`, …) lösen keine Satzpause aus.

## Datei

`reader.html` ist die Artifact-Quelle: Inhalt ohne `<!doctype>`/`<html>`/`<body>`,
weil der Artifact-Dienst diese Hülle beim Veröffentlichen selbst setzt. Zum Aktualisieren
dieselbe Datei erneut unter derselben URL veröffentlichen.
