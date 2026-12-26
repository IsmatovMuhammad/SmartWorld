import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Work that must not be lost when the user leaves a page and comes back. It is kept in this browser, separately
 * for each account.
 */

export function readSaved<T>(key: string, storage: Storage = localStorage): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null; // Storage is switched off or the text is damaged: the user starts from the beginning.
  }
}

/** null removes what was saved. */
export function writeSaved(key: string, value: unknown, storage: Storage = localStorage): void {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is switched off or full: the page works as before, only nothing is remembered.
  }
}

/**
 * Like useState, but the value is also saved. The setter writes at once, not after drawing, so an answer that comes
 * after the window was closed is saved too.
 */
export function useSavedState<T>(name: string, initial: () => T, isUsable: (saved: T) => boolean = () => true) {
  const { user } = useAuth();
  const key = `learnio_${name}_${user?.userId ?? ''}`;
  const [value, setValue] = useState<T>(() => {
    const saved = readSaved<T>(key);
    return saved !== null && isUsable(saved) ? saved : initial();
  });
  const latest = useRef(value);
  const update = useCallback(
    (change: (old: T) => T) => {
      latest.current = change(latest.current);
      writeSaved(key, latest.current);
      setValue(latest.current);
    },
    [key],
  );
  return [value, update] as const;
}
