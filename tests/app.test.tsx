import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { AppStoreProvider } from '../src/store/AppStore';
import { STORAGE_KEY, emptyData } from '../src/store/storage';
import { TimerProvider } from '../src/store/timer';
import type { AppData } from '../src/logic/model';

function renderApp(hash: string, data: AppData = emptyData()) {
  window.location.hash = hash;
  return render(
    <AppStoreProvider initialData={data}>
      <TimerProvider>
        <App />
      </TimerProvider>
    </AppStoreProvider>,
  );
}

function stored(): AppData {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
}

describe('App: eine Einheit komplett protokollieren', () => {
  it('zeigt die Einheit, erfasst Sätze und Schüsse und speichert das Protokoll', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-21');

    // Montag, Woche 1, Phase 1
    expect(await screen.findByText('Technik und Dribbling + Abschluss-Block')).toBeTruthy();
    expect(screen.getByText('Phase 1')).toBeTruthy();
    expect(screen.getByText('Ziel-RPE 6–7')).toBeTruthy();
    expect(screen.getByText('Annahme mit Schulterblick')).toBeTruthy();

    // Satz abhaken → Pausen-Timer startet
    await user.click(screen.getByRole('button', { name: 'Annahme mit Schulterblick Satz 1' }));
    expect(screen.getByRole('timer')).toBeTruthy();
    expect(stored().logs['2026-12-21'].doneSets.annahme).toBe(1);

    // Schüsse erfassen
    await user.click(screen.getByRole('link', { name: /Schüsse erfassen · 0\/12/ }));
    await screen.findByText('Routine eingehalten?');
    await user.click(screen.getByRole('button', { name: 'Routine eingehalten? Ja' }));
    await user.click(screen.getByRole('button', { name: 'Zielzone getroffen? Ja' }));
    await user.click(screen.getByRole('button', { name: 'Tor? Ja' }));
    await user.click(screen.getByRole('button', { name: 'Routine eingehalten? Nein' }));
    await user.click(screen.getByRole('button', { name: 'Zielzone getroffen? Nein' }));
    await user.click(screen.getByRole('button', { name: 'Tor? Nein' }));
    // Nach dem Fehlschuss kommt der Reset
    const reset = await screen.findByRole('dialog', { name: 'Reset nach Fehlschuss' });
    await user.click(reset);
    const shots = stored().logs['2026-12-21'].shots;
    expect(shots).toHaveLength(2);
    expect(shots[0]).toMatchObject({ exerciseId: 'ruhend', pressureLevel: 1, routine: true, zone: true, goal: true });
    expect(shots[1]).toMatchObject({ routine: false, zone: false, goal: false });

    // Einheit abschließen
    window.location.hash = '#/tag/2026-12-21/abschluss';
    await screen.findByText('Lernjournal');
    await user.click(screen.getByRole('radio', { name: 'RPE (Anstrengung) 7' }));
    await user.click(screen.getByRole('radio', { name: 'Leiste (0–10) 0' }));
    await user.type(screen.getByPlaceholderText(/z\. B\./), 'Erster Schuss nervös');
    await user.type(screen.getByLabelText('Was lief gut?'), 'Routine');
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    expect(await screen.findByText('Einheit erledigt ✓')).toBeTruthy();
    const log = stored().logs['2026-12-21'];
    expect(log.finishedAt).toBeTruthy();
    expect(log).toMatchObject({ rpe: 7, groin: 0, nervousNote: 'Erster Schuss nervös' });
    expect(log.journal[0]).toBe('Routine');

    // Wochenlog zeigt die Einheit
    window.location.hash = '#/woche/1';
    const montag = (await screen.findByText('Montag')).closest('li')!;
    expect(within(montag).getByText('RPE 7')).toBeTruthy();
    expect(within(montag).getByText('Routine 50 %')).toBeTruthy();
  });

  it('verlangt RPE und Leistenwert und zeigt bei Leiste über 0 die Warnzeichen-Regel', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-22/abschluss');
    await screen.findByText('Lernjournal');
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(screen.getByRole('alert').textContent).toContain('RPE');

    await user.click(screen.getByRole('radio', { name: 'RPE (Anstrengung) 6' }));
    await user.click(screen.getByRole('radio', { name: 'Leiste (0–10) 3' }));
    expect(screen.getByText('48 h keine Schüsse und keine Richtungswechsel.')).toBeTruthy();
    expect(screen.getByText(/Arzt oder Physiotherapeut/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(stored().logs['2026-12-22'].groin).toBe(3);
  });

  it('führt durch den Visualisierungs-Test und speichert das Ergebnis mit Tipps', async () => {
    const user = userEvent.setup();
    renderApp('#/visualisierungstest');
    await user.click(await screen.findByRole('button', { name: 'Test starten' }));

    const ratings = [4, 2, 3, 2, 4, 3];
    for (const value of ratings) {
      const group = await screen.findByRole('radiogroup', { name: /\?$/ });
      await user.click(within(group).getByRole('radio', { name: new RegExp(` ${value}$`) }));
      await user.click(screen.getByRole('button', { name: 'Weiter' }));
    }
    await user.click(screen.getByRole('radio', { name: 'Aus meinen Augen (Innensicht)' }));
    await user.click(screen.getByRole('button', { name: 'Auswerten' }));

    expect(await screen.findByText('Dein Ergebnis')).toBeTruthy();
    expect(screen.getByText('Ausbaufähig')).toBeTruthy();
    expect(screen.getByText('So visualisierst du besser')).toBeTruthy();
    const saved = stored().visualizationResults!;
    expect(saved).toHaveLength(1);
    expect(saved[0].scores).toEqual({ sehen: 4, fuehlen: 2, hoeren: 3, kontrolle: 2, ruhe: 4, reset: 3 });
    expect(saved[0].perspective).toBe('Aus meinen Augen (Innensicht)');

    // Fortschritt zeigt den Test
    window.location.hash = '#/fortschritt';
    expect(await screen.findByText('🧠 Visualisierung')).toBeTruthy();
    expect(screen.getByText('18/30')).toBeTruthy();
  });

  it('ersetzt den Gym-Tag durch Mannschaftstraining und protokolliert ihn', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-22');
    await screen.findByText('Fitnessstudio: Rumpf-Training und Leistenprävention');
    await user.click(screen.getByRole('button', { name: /Einheit ersetzen/ }));
    await user.click(screen.getByRole('radio', { name: 'Mannschaftstraining' }));
    await user.type(screen.getByPlaceholderText('z. B. Halle'), 'Halle');
    await user.click(screen.getByRole('button', { name: 'Ersetzen' }));

    expect(await screen.findByText('🔁 Heute: Mannschaftstraining (Halle)')).toBeTruthy();
    expect(screen.queryByText('Swiss-Ball-Rollout')).toBeNull(); // geplante Übungen eingeklappt
    await user.click(screen.getByRole('button', { name: 'Geplante Übungen trotzdem anzeigen' }));
    expect(screen.getByText('Copenhagen-Plank Kurzhebel')).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Mannschaftstraining abschließen' }));
    await screen.findByText('Lernjournal');
    expect(screen.getByText(/zählt aber nicht für den RPE-Zielbereich/)).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'RPE (Anstrengung) 8' }));
    expect(screen.queryByText(/außerhalb von 6–7/)).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'Leiste (0–10) 0' }));
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    expect(await screen.findByText('Einheit erledigt ✓')).toBeTruthy();
    expect(stored().logs['2026-12-22']).toMatchObject({ replacement: { title: 'Mannschaftstraining', note: 'Halle' }, rpe: 8, groin: 0 });

    window.location.hash = '#/woche/1';
    expect(await screen.findByText(/🔁 Mannschaftstraining/)).toBeTruthy();
  });

  it('verschiebt den Starttest von Heiligabend auf Mittwoch und kann es rückgängig machen', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-24');
    await screen.findByText('Starttest');
    await user.click(screen.getByRole('button', { name: 'Einheit auf einen anderen Tag verschieben' }));
    await user.click(screen.getByRole('button', { name: /Mi, 23\.12\./ }));
    await user.click(screen.getByRole('button', { name: 'Tauschen' }));

    expect(await screen.findByText('↔ Einheit verschoben')).toBeTruthy();
    expect(screen.getByText('Mittwoch, 23. Dezember 2026')).toBeTruthy();
    expect(screen.getByText('Starttest')).toBeTruthy();
    expect(stored().settings.swaps).toEqual([['2026-12-24', '2026-12-23']]);

    await user.click(screen.getByRole('button', { name: 'Tausch rückgängig' }));
    expect(stored().settings.swaps).toEqual([]);
    expect(await screen.findByText('Erholung + Visualisierung')).toBeTruthy();
  });

  it('klappt bei einer Übung die Anleitung „So geht\'s“ auf', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-26');
    const card = (await screen.findByText('5-10-5-Lauf')).closest('li')!;
    expect(within(card).queryByText('Start am mittleren Hütchen.')).toBeNull();
    await user.click(within(card).getByRole('button', { name: "So geht's" }));
    expect(within(card).getByText('Start am mittleren Hütchen.')).toBeTruthy();
    expect(within(card).getByText(/3 Hütchen in einer Reihe, je 5 m Abstand/)).toBeTruthy();
    await user.click(within(card).getByRole('button', { name: "So geht's ausblenden" }));
    expect(within(card).queryByText('Start am mittleren Hütchen.')).toBeNull();
  });

  it('trägt am Ruhetag „Mit Freunden kicken“ ein (z. B. 2 Touch)', async () => {
    const user = userEvent.setup();
    renderApp('#/tag/2026-12-27');
    await screen.findByText('Spaziergang');
    await user.click(screen.getByRole('button', { name: 'Heute doch trainiert oder gekickt? Eintragen' }));
    expect(screen.getByRole('radio', { name: 'Mit Freunden kicken' }).getAttribute('aria-checked')).toBe('true');
    await user.type(screen.getByPlaceholderText(/2 Touch/), '2 Touch Challenges');
    await user.click(screen.getByRole('button', { name: 'Ersetzen' }));
    expect(await screen.findByText('🔁 Heute: Mit Freunden kicken (2 Touch Challenges)')).toBeTruthy();
    expect(screen.getByText(/Ruhetage zählen nicht für die Steigerungsregel/)).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Mit Freunden kicken abschließen' }));
    await screen.findByText('Lernjournal');
    await user.click(screen.getByRole('radio', { name: 'RPE (Anstrengung) 5' }));
    await user.click(screen.getByRole('radio', { name: 'Leiste (0–10) 0' }));
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Einheit erledigt ✓')).toBeTruthy();
    expect(stored().logs['2026-12-27']).toMatchObject({
      replacement: { title: 'Mit Freunden kicken', note: '2 Touch Challenges' },
      rpe: 5,
      groin: 0,
    });
  });

  it('holt den verpassten Starttest am Montag nach und kann es rückgängig machen', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/?heute=2026-12-28');
    renderApp('#/tag/2026-12-28');
    expect(await screen.findByText('📏 Starttest nachholen?')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Starttest an diesem Tag machen' }));

    expect(await screen.findByText('📏 Heute: Starttest nachholen')).toBeTruthy();
    expect(screen.getByText('Schusstest: ruhender Ball aus 16 m')).toBeTruthy();
    expect(screen.queryByText('Wandpässe rechts/links')).toBeNull();
    expect(stored().settings.startTestDate).toBe('2026-12-28');

    await user.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(await screen.findByText('Wandpässe rechts/links')).toBeTruthy();
    expect(stored().settings.startTestDate).toBeUndefined();
  });

  describe('Zeitübung mit Timer', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('läuft nach Start alle Sätze mit Pausen von selbst durch und hakt sie ab', async () => {
      renderApp('#/tag/2026-12-21');
      await screen.findByText('Wandpässe rechts/links');
      // Erst nach dem Laden auf die simulierte Uhr umschalten
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
      vi.setSystemTime(new Date('2026-12-21T10:00:00'));

      // Wandpässe: 4 × 45 s, Pause 30 s
      // Direkter Klick (user-event verträgt sich nicht mit der simulierten Uhr)
      act(() => {
        screen.getByRole('button', { name: /Start · 4 × 45 s/ }).click();
      });
      const label = () => document.querySelector('.timerbar__label')?.textContent;
      const doneSets = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!).logs['2026-12-21']?.doneSets.wandpass ?? 0;
      const advance = async (sec: number) => {
        await act(async () => {
          vi.advanceTimersByTime(sec * 1000);
        });
      };

      expect(label()).toBe('Satz 1/4 · 45 s');
      await advance(45.3);
      expect(doneSets()).toBe(1);
      expect(label()).toBe('Pause → Satz 2/4');
      await advance(30);
      expect(label()).toBe('Satz 2/4 · 45 s'); // geht ohne Tippen weiter
      await advance(45 + 30 + 45 + 30 + 45);
      expect(doneSets()).toBe(4);
      expect(document.querySelector('.timerbar')?.textContent).toContain('Fertig');
    });
  });
});
