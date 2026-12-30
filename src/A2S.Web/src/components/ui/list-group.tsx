import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { cn } from '@/lib/utils';

/**
 * An inset grouped list, the iOS Settings pattern: an optional section label over one filled card
 * whose rows are separated by hairlines. Use it for settings, menus and short lists of things to open.
 */
export function ListGroup({ label, action, children, className }: { label?: string; /** Right of the label: a small link or button. */ action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const id = React.useId();
  return (
    <section className={cn('space-y-1.5', className)} aria-labelledby={label ? id : undefined}>
      {label && (
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 id={id} className="text-section">
            {label}
          </h2>
          {action}
        </div>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">{children}</ul>
    </section>
  );
}

interface ListRowProps {
  label: React.ReactNode;
  /** Secondary line under the label. */
  description?: React.ReactNode;
  /** Shown on the right: a value, a badge or a control. */
  value?: React.ReactNode;
  icon?: React.ReactNode;
  /** A route to open. Adds a chevron. */
  to?: string;
  onClick?: () => void;
  destructive?: boolean;
}

/** One row of a ListGroup. With `to` or `onClick` the whole row is the tap target (at least 44px tall). */
export function ListRow({ label, description, value, icon, to, onClick, destructive }: ListRowProps) {
  const body = (
    <>
      {icon && <span className="text-muted-foreground [&_svg]:size-5">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate', destructive && 'text-destructive')}>{label}</span>
        {description && <span className="block text-sm text-muted-foreground">{description}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-sm text-muted-foreground">{value}</span>}
      {(to || onClick) && !destructive && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
    </>
  );
  const rowClass = 'flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left';
  const tappable = 'transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
  return (
    <li>
      {to ? (
        <Link to={to} className={cn(rowClass, tappable)}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(rowClass, tappable)}>
          {body}
        </button>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
