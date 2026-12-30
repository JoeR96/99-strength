import { useEffect, useState } from 'react';

/** Whole minutes since `startedAt`, kept up to date; null when there is no start or it was over 12 hours ago. */
export function useMinutesSince(startedAt: string | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, [startedAt]);
  if (startedAt === null) return null;
  const minutes = Math.floor((now - Date.parse(startedAt)) / 60_000);
  return minutes >= 0 && minutes < 12 * 60 ? minutes : null;
}
