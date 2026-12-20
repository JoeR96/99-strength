import * as React from 'react';

import { cn } from '@/lib/utils';

/** A headline number with its label: duration, volume, sets. Group three in a `grid grid-cols-3 gap-2`. */
export function StatTile({ value, label, className }: { value: React.ReactNode; label: string; className?: string }) {
  return (
    <div className={cn('rounded-lg bg-card px-2 py-3 text-center', className)}>
      <div className="font-display text-xl font-bold leading-tight text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
