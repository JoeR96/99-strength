/** YouTube in the app: the video id from any usual link, and the player's messages (no script from YouTube needed). */

import { useEffect, type RefObject } from 'react';

const ORIGIN = 'https://www.youtube-nocookie.com';

export function youTubeId(link: string | null | undefined): string | null {
  try {
    const url = new URL((link ?? '').trim());
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    const id =
      host === 'youtu.be'
        ? url.pathname.slice(1).split('/')[0]
        : host === 'youtube.com' || host === 'youtube-nocookie.com'
          ? (url.searchParams.get('v') ?? /^\/(?:embed|shorts|live)\/([^/]+)/.exec(url.pathname)?.[1] ?? '')
          : '';
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const embedUrl = (id: string, autoplay = false): string =>
  `${ORIGIN}/embed/${id}?enablejsapi=1&playsinline=1&rel=0${autoplay ? '&autoplay=1' : ''}&origin=${encodeURIComponent(window.location.origin)}`;

export const watchUrl = (id: string): string => `https://www.youtube.com/watch?v=${id}`;

/** Calls `onEnded` with the video's length in seconds (0 when unknown) once it has played to the end. */
export function useVideoEnded(frame: RefObject<HTMLIFrameElement | null>, onEnded: (seconds: number) => void): { listen: () => void } {
  useEffect(() => {
    let duration = 0;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const info = (JSON.parse(e.data) as { info?: { playerState?: number; duration?: number } | null }).info;
        if (typeof info?.duration === 'number' && info.duration > 0) duration = info.duration;
        if (info?.playerState === 0) onEnded(duration);
      } catch {
        /* not one of ours */
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [frame, onEnded]);

  // The player only reports back once it has been asked to.
  return { listen: () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), ORIGIN) };
}
