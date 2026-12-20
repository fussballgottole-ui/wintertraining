// Mini-Router über den URL-Hash (#/woche/2 …). Funktioniert auch auf GitHub Pages.
import { useEffect, useState } from 'react';
import { isValidISO, todayISO, type ISODate } from './logic/dates';

export type Route =
  | { name: 'today' }
  | { name: 'day'; date: ISODate }
  | { name: 'shots'; date: ISODate; exercise?: string }
  | { name: 'finish'; date: ISODate; abort: boolean }
  | { name: 'week'; week?: number }
  | { name: 'progress' }
  | { name: 'tests'; slot: 'start' | 'end' }
  | { name: 'timer'; tool?: 'atmung' | 'visualisierung' }
  | { name: 'vistest' }
  | { name: 'settings' }
  | { name: 'rules'; section?: string };

export function parseHash(hash: string): Route {
  const [pathPart, queryPart = ''] = hash.replace(/^#/, '').split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const query = new URLSearchParams(queryPart);
  const [a, b, c] = parts;
  switch (a) {
    case undefined:
    case 'heute':
      return { name: 'today' };
    case 'tag':
      if (!b || !isValidISO(b)) return { name: 'today' };
      if (c === 'schuesse') return { name: 'shots', date: b, exercise: query.get('uebung') ?? undefined };
      if (c === 'abschluss') return { name: 'finish', date: b, abort: query.has('abbruch') };
      return { name: 'day', date: b };
    case 'woche': {
      const n = Number(b);
      return { name: 'week', week: Number.isInteger(n) && n > 0 ? n : undefined };
    }
    case 'fortschritt':
      return { name: 'progress' };
    case 'tests':
      return { name: 'tests', slot: b === 'end' ? 'end' : 'start' };
    case 'timer':
      return { name: 'timer', tool: b === 'atmung' || b === 'visualisierung' ? b : undefined };
    case 'visualisierungstest':
      return { name: 'vistest' };
    case 'mehr':
      return { name: 'settings' };
    case 'regeln':
      return { name: 'rules', section: b };
    default:
      return { name: 'today' };
  }
}

export function navigate(path: string) {
  window.location.hash = path;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/**
 * Heutiges Datum. Zum Ausprobieren kann es über ?heute=YYYY-MM-DD
 * in der Adresse überschrieben werden.
 */
export function getToday(): ISODate {
  const override = new URLSearchParams(window.location.search).get('heute');
  if (override && isValidISO(override)) return override;
  return todayISO();
}

/** Aktuelle Zeit; mit ?heute=… wird das Datum überschrieben, die Uhrzeit bleibt. */
export function getNow(): Date {
  const now = new Date();
  const override = new URLSearchParams(window.location.search).get('heute');
  if (!override || !isValidISO(override)) return now;
  const [y, m, d] = override.split('-').map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
}

/** Aktualisiert "heute", wenn die App über Mitternacht offen bleibt oder wieder geöffnet wird. */
export function useToday(): ISODate {
  const [today, setToday] = useState(getToday);
  useEffect(() => {
    const update = () => setToday(getToday());
    const id = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}
