/** The picture of a move on its light tile: a library picture, or a simple drawing where there is none. */

import { cn } from '@/lib/utils';
import { FIGURES, type FigureName } from './figures';

interface ExercisePictureProps {
  src?: string;
  figure?: FigureName;
  /** Leave out when the name is written beside it. */
  alt?: string;
  /** Flips it for the right side. */
  mirrored?: boolean;
  className?: string;
}

export function FigureDrawing({ name, className }: { name: FigureName; className?: string }) {
  const f: { prop?: string; back?: string; body: string; hot: string; hx: number; hy: number } = FIGURES[name];
  return (
    <svg viewBox="0 0 240 160" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M16 146H224" stroke="#a9c6d6" strokeWidth="6" />
      {f.prop && <path d={f.prop} stroke="#7f9aab" strokeWidth="8" />}
      {f.back && <path d={f.back} stroke="#7891a3" strokeWidth="13" />}
      <path d={f.body} stroke="#1f3350" strokeWidth="15" />
      <path d={f.hot} stroke="#d95f10" strokeWidth="15" />
      <circle cx={f.hx} cy={f.hy} r="13" fill="#1f3350" />
    </svg>
  );
}

export function ExercisePicture({ src, figure, alt, mirrored, className }: ExercisePictureProps) {
  if (!src && !figure) return null;
  return (
    <span
      className={cn('grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[#daf1fb]', mirrored && '-scale-x-100', className)}
      {...(!src && alt ? { role: 'img', 'aria-label': alt } : {})}
    >
      {src ? <img src={src} alt={alt ?? ''} className="size-full object-cover" /> : <FigureDrawing name={figure!} className="w-full" />}
    </span>
  );
}

/** The credit the picture library's licence asks for. */
export function PictureCredit() {
  return (
    <p className="text-center text-sm text-muted-foreground">
      <a href="https://repdb.co" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Exercise data by RepDB (repdb.co)
      </a>
    </p>
  );
}
