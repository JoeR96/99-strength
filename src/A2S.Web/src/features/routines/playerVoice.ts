/** Spoken instructions for the routine player, using the phone's own voice. Silent where speech is unavailable. */

import { useState } from 'react';

const KEY = 'a2s:player-voice';

export function hush(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* speech is a nicety */
  }
}

export function say(text: string): void {
  try {
    if (!window.speechSynthesis) return;
    hush();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    window.speechSynthesis.speak(utterance);
  } catch {
    /* ignore */
  }
}

/** iOS only lets a page talk after a tap has started speech once: call it from the tap that opens the player. */
export const primeVoice = (): void => say(' ');

/** Whether the player talks; remembered on this device, on by default. */
export function useVoice(): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const toggle = () => {
    hush();
    try {
      localStorage.setItem(KEY, on ? 'off' : 'on');
    } catch {
      /* private mode */
    }
    setOn(!on);
  };
  return [on, toggle];
}
