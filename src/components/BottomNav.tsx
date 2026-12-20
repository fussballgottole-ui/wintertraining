import type { Route } from '../router';

const ITEMS = [
  { href: '#/', label: 'Heute', icon: '⚽', match: ['today', 'day', 'shots', 'finish'] },
  { href: '#/woche', label: 'Woche', icon: '📅', match: ['week'] },
  { href: '#/fortschritt', label: 'Fortschritt', icon: '📈', match: ['progress', 'tests'] },
  { href: '#/timer', label: 'Timer', icon: '⏱', match: ['timer', 'vistest'] },
  { href: '#/mehr', label: 'Mehr', icon: '☰', match: ['settings', 'rules'] },
];

export function BottomNav({ route }: { route: Route }) {
  return (
    <nav className="bottomnav" aria-label="Hauptnavigation">
      {ITEMS.map((item) => {
        const active = item.match.includes(route.name);
        return (
          <a key={item.href} href={item.href} className={`bottomnav__item ${active ? 'bottomnav__item--on' : ''}`} aria-current={active ? 'page' : undefined}>
            <span className="bottomnav__icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="bottomnav__label">{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
