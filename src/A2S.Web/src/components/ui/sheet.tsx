import type { ReactNode } from 'react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface SheetProps {
  onClose: () => void;
  title: ReactNode;
  /** One line under the title. */
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  testId?: string;
}

/** A dialog that docks to the bottom on phones. Mount it to open it; it asks to close through `onClose`. */
export function Sheet({ onClose, title, description, children, className, testId }: SheetProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          'sheet-surface bottom-0 top-auto max-h-[92dvh] w-full translate-y-0 content-start gap-4 focus:outline-none overflow-y-auto rounded-b-none rounded-t-2xl p-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:top-1/2 sm:w-[calc(100%-2rem)] sm:-translate-y-1/2 sm:rounded-2xl sm:p-6',
          className
        )}
        data-testid={testId}
        // Focus the sheet, not its first field, so a phone does not open the keyboard straight away.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <header className="px-1">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          {description && <DialogDescription className="mt-1.5">{description}</DialogDescription>}
        </header>
        {children}
      </DialogContent>
    </Dialog>
  );
}
