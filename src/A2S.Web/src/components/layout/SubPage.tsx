/**
 * A page opened from a tab: back button, title and one action on a single row, content under it and an
 * optional button fixed above the tab bar. Back returns to where the person came from, or to `backTo`
 * when the page was opened from a link.
 */

import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Navbar } from './Navbar';

interface SubPageProps {
  title: ReactNode;
  backTo: string;
  /** Right of the title: usually a ⋯ menu button. */
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function SubPage({ title, backTo, action, footer, children }: SubPageProps) {
  const navigate = useNavigate();
  const { key } = useLocation();
  // The first entry of a visit has the key "default": there is nothing of ours to go back to.
  const back = () => (key === 'default' ? navigate(backTo, { replace: true }) : navigate(-1));

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] flex-col bg-background lg:min-h-dvh">
      <div className="hidden lg:block">
        <Navbar />
      </div>
      <header className="sticky top-0 z-30 surface-bar lg:static lg:bg-transparent" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2 sm:px-4">
          <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 rounded-full text-foreground" onClick={back} aria-label="Back">
            <ChevronLeft className="size-6" aria-hidden="true" />
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
          {action}
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pb-6 pt-1">{children}</main>
      {footer && (
        <div className="surface-bar sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-border lg:bottom-0">
          <div className="mx-auto max-w-2xl space-y-2 px-4 py-3">{footer}</div>
        </div>
      )}
    </div>
  );
}
