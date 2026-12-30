/** A tiny trend line for a list row. Decorative: the row says the number and the change in words. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${2 + (i / (values.length - 1)) * 52},${22 - ((v - min) / span) * 18}`);
  const [x, y] = points[points.length - 1].split(',');
  return (
    <svg width="58" height="26" viewBox="0 0 58 26" className={className} aria-hidden="true">
      <polyline points={points.join(' ')} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x} cy={y} r="2.5" fill="var(--color-primary)" />
    </svg>
  );
}
