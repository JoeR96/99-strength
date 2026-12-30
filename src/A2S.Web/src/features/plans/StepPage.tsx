/** One step of starting a plan: back, how far along you are, close; a question, its answers and one button. */

import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STEPS = 4;

interface StepPageProps {
  step: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  /** Where back goes when the page was opened from a link. */
  backTo: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function StepPage({ step, title, description, backTo, footer, children }: StepPageProps) {
  const navigate = useNavigate();
  const { key } = useLocation();
  const round = 'size-11 shrink-0 rounded-full text-foreground';

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col bg-background lg:min-h-dvh">
      <header className="sticky top-0 z-30 surface-bar" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-2 sm:px-4">
          <Button type="button" variant="ghost" size="icon" className={round} onClick={() => (key === 'default' ? navigate(backTo, { replace: true }) : navigate(-1))} aria-label="Back">
            <ChevronLeft className="size-6" aria-hidden="true" />
          </Button>
          <div role="progressbar" aria-label="Start a plan" aria-valuemin={0} aria-valuemax={STEPS} aria-valuenow={step} className="flex flex-1 gap-1.5">
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} className={cn('h-1 flex-1 rounded-full', i < step ? 'bg-primary' : 'bg-foreground/15')} />
            ))}
          </div>
          <Button asChild variant="ghost" size="icon" className={round}>
            <Link to="/train" aria-label="Close">
              <X className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pb-6 pt-3">
        <header>
          <h1 className="text-hero">{title}</h1>
          <p className="mt-1 text-muted-foreground">{description}</p>
        </header>
        {children}
      </main>
      {footer && (
        <div className="surface-bar sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-border lg:bottom-0">
          <div className="mx-auto max-w-2xl space-y-1 px-4 py-3">{footer}</div>
        </div>
      )}
    </div>
  );
}
