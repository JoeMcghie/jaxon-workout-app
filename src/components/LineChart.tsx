import { formatDay } from '../lib/dates';

/** Small SVG line chart of best value per session. */
export default function LineChart({ points, format = (v) => String(v), lowerIsBetter }: {
  points: { date: string; value: number }[];
  format?: (v: number) => string;
  lowerIsBetter?: boolean;
}) {
  if (points.length < 2) return <div className="empty small">Log this exercise in two sessions to see a chart.</div>;
  const W = 340, H = 160, L = 40, R = 10, T = 12, B = 24;
  const vals = points.map((p) => p.value);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.1;
  min -= pad; max += pad;
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R);
  const y = (v: number) => (lowerIsBetter ? T + ((v - min) / (max - min)) * (H - T - B) : H - B - ((v - min) / (max - min)) * (H - T - B));
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [min + pad, (min + max) / 2, max - pad];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Progress chart">
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
          <text x={L - 6} y={y(t) + 3} textAnchor="end">{format(Math.round(t * 10) / 10)}</text>
        </g>
      ))}
      <path className="line" d={d} />
      {points.map((p, i) => <circle key={i} className="pt" cx={x(i)} cy={y(p.value)} r={3.5} />)}
      <text x={L} y={H - 6}>{formatDay(points[0].date)}</text>
      <text x={W - R} y={H - 6} textAnchor="end">{formatDay(points[points.length - 1].date)}</text>
    </svg>
  );
}
