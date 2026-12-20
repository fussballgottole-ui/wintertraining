import { useEffect, useRef, useState } from 'react';
import { formatPercent } from '../logic/quotes';

export interface ChartPoint {
  label: string;
  values: (number | null)[];
}

export interface ChartSeries {
  name: string;
  /** CSS-Variable der Serienfarbe */
  color: string;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(260, el.clientWidth));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Liniendiagramm der Quoten (0–100 %) über die Wochen, mit Hover/Tippen. */
export function QuoteChart({
  points,
  series,
  reference,
  label = 'Verlauf der Quoten pro Woche. Die Werte stehen auch in der Tabelle darunter.',
}: {
  points: ChartPoint[];
  series: ChartSeries[];
  reference?: { value: number; label: string };
  /** Beschreibung für Screenreader */
  label?: string;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const m = { top: 14, right: 78, bottom: 28, left: 40 };
  const w = width - m.left - m.right;
  const h = height - m.top - m.bottom;
  const n = points.length;
  const x = (i: number) => m.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => m.top + (1 - v) * h;

  // Linienstücke (Lücken bei Wochen ohne Schüsse)
  const paths = series.map((_, si) => {
    let d = '';
    let pen = false;
    points.forEach((p, i) => {
      const v = p.values[si];
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  });

  // Direkte Beschriftung am letzten Punkt jeder Linie, ohne Überlappung
  const endLabels = series
    .map((s, si) => {
      let last = -1;
      points.forEach((p, i) => p.values[si] !== null && (last = i));
      return last === -1 ? null : { si, name: s.name, x: x(last), y: y(points[last].values[si] as number) };
    })
    .filter((l): l is { si: number; name: string; x: number; y: number } => l !== null)
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < endLabels.length; i++) {
    if (endLabels[i].y - endLabels[i - 1].y < 14) endLabels[i].y = endLabels[i - 1].y + 14;
  }

  function onPointer(e: React.PointerEvent<SVGRectElement>) {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (n === 0) return;
    const idx = n <= 1 ? 0 : Math.round(((px - m.left) / w) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, idx)));
  }

  const hp = hover !== null ? points[hover] : null;
  const tooltipLeft = hover !== null ? Math.min(Math.max(x(hover) - 70, 4), width - 144) : 0;

  return (
    <div className="chart" ref={ref}>
      <div className="chart__legend" aria-hidden="true">
        {series.length > 1 && series.map((s) => (
          <span key={s.name} className="chart__legend-item">
            <span className="chart__swatch" style={{ background: `var(${s.color})` }} />
            {s.name}
          </span>
        ))}
        {reference && (
          <span className="chart__legend-item">
            <span className="chart__swatch chart__swatch--dashed" />
            {reference.label}
          </span>
        )}
      </div>
      <svg width={width} height={height} role="img" aria-label={label}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={m.left} x2={m.left + w} y1={y(t)} y2={y(t)} className={t === 0 ? 'chart__axis' : 'chart__grid'} />
            <text x={m.left - 6} y={y(t)} className="chart__tick" textAnchor="end" dominantBaseline="middle">
              {Math.round(t * 100)} %
            </text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={p.label} x={x(i)} y={height - 8} className="chart__tick" textAnchor="middle">
            {p.label}
          </text>
        ))}
        {reference && (
          <line x1={m.left} x2={m.left + w} y1={y(reference.value)} y2={y(reference.value)} className="chart__ref" />
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + h} className="chart__crosshair" />}
        {series.map((s, si) => (
          <g key={s.name}>
            <path d={paths[si]} fill="none" stroke={`var(${s.color})`} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) =>
              p.values[si] === null ? null : (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(p.values[si] as number)}
                  r={hover === i ? 5.5 : 4}
                  fill={`var(${s.color})`}
                  className="chart__dot"
                />
              ),
            )}
          </g>
        ))}
        {endLabels.map((l) => (
          <g key={l.name}>
            <circle cx={m.left + w + 10} cy={l.y} r={3} fill={`var(${series[l.si].color})`} />
            <text x={m.left + w + 17} y={l.y} className="chart__label" dominantBaseline="middle">
              {l.name}
            </text>
          </g>
        ))}
        <rect
          x={m.left - 10}
          y={m.top}
          width={w + 20}
          height={h}
          fill="transparent"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hp && (
        <div className="chart__tooltip" style={{ left: tooltipLeft }}>
          <div className="chart__tooltip-title">{hp.label}</div>
          {series.map((s, si) => (
            <div key={s.name} className="chart__tooltip-row">
              <span className="chart__swatch" style={{ background: `var(${s.color})` }} />
              {s.name}
              <strong>{formatPercent(hp.values[si])}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
