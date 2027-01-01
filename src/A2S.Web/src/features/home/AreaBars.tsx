/** One bar per area: what the week already had, and (lighter) what today's session added. */

interface AreaBarsProps {
  /** Areas in display order. */
  areas: readonly string[];
  before: Record<string, number>;
  added?: Record<string, number>;
  unit: 'min' | 'sets';
  /** Lists areas with nothing in them too. */
  showEmpty?: boolean;
}

/** 1.5 stays 1.5, 2.0 becomes 2. */
const tidy = (n: number) => String(Math.round(n * 2) / 2);

export function AreaBars({ areas, before, added = {}, unit, showEmpty }: AreaBarsProps) {
  const rows = areas.map((name) => ({ name, had: before[name] ?? 0, more: added[name] ?? 0 })).filter((r) => showEmpty || r.more > 0 || (!Object.keys(added).length && r.had > 0));
  const top = Math.max(unit === 'min' ? 8 : 20, ...rows.map((r) => r.had + r.more));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4rem] items-center gap-2.5">
          <span>{r.name}</span>
          <span className="flex h-2.5 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
            <span className="bg-primary" style={{ width: `${(r.had / top) * 100}%` }} />
            <span className="bg-[#ffb27a]" style={{ width: `${(r.more / top) * 100}%` }} />
          </span>
          <span className="text-right text-sm tabular-nums text-muted-foreground">
            {tidy(r.had + r.more)} {unit === 'sets' && r.had + r.more === 1 ? 'set' : unit}
          </span>
        </li>
      ))}
    </ul>
  );
}
