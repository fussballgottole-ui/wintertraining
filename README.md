# Wintertraining – 6-Wochen-Plan als App

Web-App fürs Handy: zeigt jeden Tag die passende Einheit aus dem Fußball-Wintertrainingsplan,
protokolliert Sätze, Schüsse (Routine / Zielzone / Tor), RPE, Leiste und Lernjournal und zeigt
den Fortschritt Richtung Verbandsliga.

## Starten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 20.

```bash
npm install      # einmalig
npm run dev      # startet die App unter http://localhost:5173
```

Der Befehl zeigt auch eine Netzwerk-Adresse (z. B. `http://192.168.0.23:5173`). Die kannst du auf dem
Handy im selben WLAN öffnen.

Weitere Befehle:

| Befehl | Was passiert |
| --- | --- |
| `npm test` | alle Tests ausführen |
| `npm run build` | fertige App nach `dist/` bauen |
| `npm run preview` | gebaute App lokal ansehen |

## Auf dem Handy wie eine App

Die App ist eine Web-App (PWA). Am einfachsten über GitHub Pages:

1. Den Code in ein GitHub-Repository hochladen (Branch `main`).
2. Im Repository unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ wählen.
3. Bei jedem Push laufen die Tests, danach wird die App automatisch unter
   `https://<dein-name>.github.io/<repo-name>/` veröffentlicht.
4. Den Link auf dem Handy öffnen und **„Zum Startbildschirm hinzufügen“** wählen
   (iPhone: Teilen-Symbol, Android: Menü ⋮). Danach startet sie wie eine App und läuft auch offline.

**Deine Daten bleiben nur auf deinem Handy** (im Browser-Speicher). Der Code auf GitHub enthält
keine Protokolle. Unter **Mehr → Backup** kannst du eine Sicherung herunterladen und wieder laden,
z. B. beim Handywechsel.

## Bedienung in Kürze

- **Heute:** Einheit des Tages mit allen Übungen, Sätzen, Wiederholungen und Pausen. Satz antippen,
  dann startet die Pause automatisch und piept am Ende („Los!“). Bei Zeitübungen (z. B. 4 × 45 s)
  läuft nach „▶ Start“ alles von selbst: Satz → Piep → Pause → Piep → nächster Satz, und die Sätze
  werden abgehakt. Steht im Plan keine Pause (z. B. Plank), startet nur der nächste Satz.
  Bei „pro Seite“ gibt es 5 s zum Seitenwechsel.
- **Starttest nachholen:** Fehlt der Starttest, bietet die App ihn in den 2 Wochen danach an jedem Tag an
  („Starttest an diesem Tag machen“). Er ersetzt dort die geplante Einheit und zählt als erledigt. An Testtagen
  zählt der RPE nicht für den Zielbereich der Steigerungsregel, weil du mit vollem Einsatz testest.
- **So geht's:** Bei jeder Übung lässt sich eine Anleitung aufklappen (Aufbau, Ablauf, Tipps).
- **Einheit ersetzen:** Wenn du an einem Trainingstag etwas anderes machst (z. B. Mannschaftstraining
  oder ein Spiel), tippst du auf „Einheit ersetzen“. Das gilt nur für diesen Tag. Die Einheit zählt für die
  Steigerungsregel als erledigt, ihr RPE aber nicht für den Zielbereich. Die Leiste zählt wie immer.
  Die geplanten Übungen lassen sich trotzdem einblenden. An Ruhetagen heißt der Link „Heute doch trainiert
  oder gekickt? Eintragen“, z. B. für „Mit Freunden kicken“. Ruhetage zählen nicht für die Steigerungsregel,
  die Leiste schon.
- **Einheit verschieben:** Eine Einheit mit einem anderen Tag derselben Woche tauschen, z. B. wenn ein
  Feiertag dazwischenkommt. Die Steigerungsregel und die Testtermine zählen die Einheit dann am neuen Tag.
  „Tausch rückgängig“ geht, solange noch nichts eingetragen ist.
- **Schüsse erfassen:** pro Schuss Routine, Zielzone und Tor jeweils mit Ja oder Nein beantworten.
  Nach der dritten Antwort wird der Schuss gespeichert. Nach einem Fehlschuss erscheint 5 s lang der Reset.
  Bei Druckstufe 3–4 sagt die App nach jeder Serie, ob die Challenge geschafft ist.
- **Einheit abschließen:** RPE, Leiste (0–10), Notiz zur Nervosität und Lernjournal.
  Leiste über 0 zeigt sofort die Warnzeichen-Regel und sperrt 48 h Schüsse und Richtungswechsel.
- **Woche:** Wochenlog, Schüsse gegen Wochenziel, Steigerungsregel (steigern oder Woche wiederholen)
  und Druck-Leiter (Stufe halten bei Routine-Quote unter 70 %).
- **Fortschritt:** Quoten-Verlauf über die Wochen und Tests von Woche 1 und Woche 6 nebeneinander.
- **Timer:** Pausen-Timer, Atemübung (4 s ein, 6 s aus) und 5-Minuten-Visualisierung.
- **Ton:** kurzer Countdown (3-2-1), „piep-piep“ = Pause, steigendes „piep-piep-PIEP“ = los,
  langer Ton = fertig. Im Modus „Immer hörbar“ (Standard) piept es auch im Lautlos-Modus, z. B. über
  AirPods. Musik aus anderen Apps pausiert dann. „Mit Musik“ mischt die Töne in die Musik, dann darf
  das iPhone nicht lautlos sein. Unter **Timer → 🔊 Ton** lässt sich das umstellen und testen.
  Das Display muss an bleiben: Ist das iPhone gesperrt, kann eine Web-App nicht piepen.
- **Visualisierungs-Test:** 6 Szenen (Sehen, Bewegung fühlen, Hören, Kontrolle, Ruhe, Reset), jede 20 s
  mit geschlossenen Augen vorstellen und mit 1–5 bewerten. Danach gibt es den Gesamtwert, Balken pro Bereich
  und Tipps für die schwächsten Bereiche. Diese Tipps zeigt auch die Visualisierung als „Dein Fokus“ an.
  Der Test steht im Start- und Endtest und freiwillig jeden Sonntag im Plan, der Verlauf unter „Fortschritt“.
- **Mehr:** Startdatum, Winterpause 4 oder 6 Wochen, Backup, eigener Plan, Regeln.

Zum Ausprobieren eines anderen Tages: `?heute=2027-01-07` an die Adresse hängen,
z. B. `http://localhost:5173/?heute=2027-01-07`.

## Den Plan anpassen

Der komplette Trainingsplan steht in **`src/data/plan.json`**, nicht im Code. Welche Felder es gibt,
steht in `src/plan/types.ts`. Die wichtigsten:

- `phases`: RPE-Zielbereich, Druckstufe und Schussziel pro Phase
- `schedules`: welche Planwoche bei 6 bzw. 4 Wochen Winterpause dran ist
  (`"4": ["W1", "W3", "W4", "W6"]`)
- `weeks`: Woche → Tag (`mo` … `so`) → Blöcke → Übungen mit `sets`, `reps`, `durationSec`,
  `restSec`, `shots` (Schüsse pro Serie), `pressureLevel`, `intensity`, `note`
- `mental`, `pressureLadder`, `progressionRule`, `groinRule`, `warmup`, `tests`: Regeln und Texte
- `guides`: Anleitungen „So geht's“ je Übungs-ID (`setup`, `steps`, `tips`). Eine Übung kann mit
  `guideId` auf eine andere Anleitung zeigen. Ein Test prüft, dass jede Übung eine Anleitung hat.
- `mental.visualizationTest`: Szenen, Fragen, Tipps, Skala und Bewertungsstufen des Visualisierungs-Tests

Nach einer Änderung `npm test` ausführen. Ein Test prüft, ob der Plan gültig ist (z. B. doppelte
Übungs-IDs, fehlende Tage, unbekannte Druckstufen). Alternativ geht es ohne Code: In der App unter
**Mehr → Trainingsplan anpassen** den Plan herunterladen, ändern und wieder laden.

### Annahmen beim Übertragen des Plans

Wo der Plan keine genauen Mengen nennt, steht in der App ein Hinweis an der Einheit:

- Phase 2, Serie C „aus 4 Winkeln“: 4 × 4 Schüsse (eine Serie pro Winkel).
- Phase 3, Woche 5: Mengen im Abschluss-Block (Mo) und in der Challenge-Runde (Do) wie in Phase 2.
  Freistöße und Antritte am Donnerstag sind nicht aufgeführt und deshalb nicht drin.
- Woche 6, Montag: lockerer Abschluss mit 1 × 6 + 1 × 4 (schwacher Fuß), also etwa halbes Volumen.
- Der Starttest liegt am Donnerstag von Woche 1 vor dem normalen Programm.
- Für die Steigerungsregel zählen die Trainingstage (Mo, Di, Do, Sa) als „alle Einheiten“.
  RPE: jede Einheit muss im Zielbereich liegen (`progressionRule.rpeCheck`, alternativ `"average"`).
- Pausen, die der Plan nicht nennt, sind leer gelassen.
- Dienstag (Fitnessstudio): auf Wunsch 6 Übungen, davon 4 nach drei Core-Videos für Fußballer
  (Medizinball-Rotations-Slams, Kettlebell Pull-Through, Swiss-Ball-Rollout, Russian Twists) und 2 ausgewählt:
  Ball Curl (Oberschenkel-Rückseite, wegen der Sprints am Samstag) und Copenhagen-Plank (Leiste). Steigerung
  wie im Plan (Woche 3–4 mehr Wiederholungen, Woche 5 weniger Sätze, Woche 6 2 Sätze). Die früheren
  Kraftübungen und Sprünge am Dienstag stehen in der Git-Historie.
- Montag: zusätzlich 2 Sätze Copenhagen-Plank am Ende, damit er 2× pro Woche dran ist (Leistenprävention).
- Der Visualisierungs-Test ist eine Ergänzung (nicht im ursprünglichen Plan): eine Selbsteinschätzung,
  angelehnt an übliche Bereiche der Vorstellungsfähigkeit (Sehen, Bewegungsgefühl, Hören, Kontrolle).
  Er ist kein wissenschaftlich geprüfter Fragebogen. Am wichtigsten ist der eigene Verlauf.

## Logik und Tests

Die Logik steckt in reinen Funktionen unter `src/logic/`:

| Datei | Inhalt |
| --- | --- |
| `schedule.ts` | Phase, Woche und Einheit nach Datum, 4/6-Wochen-Zuordnung, Wochen wiederholen |
| `quotes.ts` | Routine-, Zielzonen- und Torquote, Quoten je Druckstufe, Challenge |
| `progression.ts` | Steigerungsregel und Druck-Leiter |
| `groin.ts` | Warnzeichen-Regel Leiste (48-h-Sperre, Arzt nach 3 Tagen) |
| `testresults.ts` | Start-/End-Test, Wiederholsprints (Durchschnitt, Abfall) |
| `timerEngine.ts` | Timer-Ablauf: Sätze und Pausen nacheinander, Töne und ihre Zeitpunkte |
| `visualization.ts` | Visualisierungs-Test: Punkte, Stufe, Fokus-Bereiche, Vergleich, Wochenverlauf |

Tests liegen in `tests/` (Vitest). `tests/app.test.tsx` klickt außerdem eine komplette Einheit durch.

```bash
npm test
```

## Technik

React 19, TypeScript, Vite. Keine Server, keine Konten. Der Service Worker für den Offline-Betrieb
wird beim Build automatisch erzeugt (`vite.config.ts`).
