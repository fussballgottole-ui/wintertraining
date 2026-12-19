import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Card({
  title,
  children,
  tone,
  className = '',
  action,
}: {
  title?: ReactNode;
  children: ReactNode;
  tone?: 'warn' | 'danger' | 'good' | 'accent';
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`card ${tone ? `card--${tone}` : ''} ${className}`}>
      {(title || action) && (
        <div className="card__head">
          {title && <h2 className="card__title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'secondary',
  block,
  small,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; block?: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      className={`btn btn--${variant} ${block ? 'btn--block' : ''} ${small ? 'btn--small' : ''} ${className}`}
      {...props}
    />
  );
}

export function LinkButton({
  href,
  variant = 'secondary',
  block,
  small,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  block?: boolean;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <a href={href} className={`btn btn--${variant} ${block ? 'btn--block' : ''} ${small ? 'btn--small' : ''}`}>
      {children}
    </a>
  );
}

export function Pill({ children, tone }: { children: ReactNode; tone?: 'accent' | 'warn' | 'danger' | 'info' | 'muted' }) {
  return <span className={`pill ${tone ? `pill--${tone}` : ''}`}>{children}</span>;
}

/** Auswahl einer Zahl auf einer Skala (RPE 1–10, Leiste 0–10). */
export function ScaleInput({
  label,
  min,
  max,
  value,
  onChange,
  highlight,
  hint,
  danger,
}: {
  label: string;
  min: number;
  max: number;
  value: number | undefined;
  onChange: (v: number) => void;
  highlight?: { min: number; max: number };
  hint?: ReactNode;
  danger?: (v: number) => boolean;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <fieldset className="scale">
      <legend className="scale__label">{label}</legend>
      {hint && <p className="scale__hint">{hint}</p>}
      <div className="scale__grid" role="radiogroup" aria-label={label}>
        {values.map((v) => {
          const inRange = highlight && v >= highlight.min && v <= highlight.max;
          const selected = value === v;
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${label} ${v}`}
              className={`scale__btn ${inRange ? 'scale__btn--range' : ''} ${selected ? 'scale__btn--on' : ''} ${
                selected && danger?.(v) ? 'scale__btn--danger' : ''
              }`}
              onClick={() => onChange(v)}
            >
              {v}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={`segmented__btn ${o.value === value ? 'segmented__btn--on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, muted }: { label: string; value: ReactNode; sub?: ReactNode; muted?: boolean }) {
  return (
    <div className={`stat ${muted ? 'stat--muted' : ''}`}>
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
      {sub && <div className="stat__sub">{sub}</div>}
    </div>
  );
}

export function PageHeader({ title, sub, back }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="page-head">
      {back && (
        <a className="page-head__back" href={back.href}>
          ‹ {back.label}
        </a>
      )}
      <h1 className="page-head__title">{title}</h1>
      {sub && <div className="page-head__sub">{sub}</div>}
    </header>
  );
}

export function Check({ ok, pending }: { ok: boolean; pending?: boolean }) {
  if (pending) return <span className="check check--pending" aria-label="offen">○</span>;
  return ok ? (
    <span className="check check--ok" aria-label="erfüllt">
      ✓
    </span>
  ) : (
    <span className="check check--fail" aria-label="nicht erfüllt">
      ✗
    </span>
  );
}
