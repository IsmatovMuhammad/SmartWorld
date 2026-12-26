import { useEffect } from 'react';

/** A learned lesson was practised again: a better result than before is saved by itself, without a button. */
export function useBetterStars(stars: number, best: number, onBetter?: (stars: number) => void) {
  useEffect(() => {
    if (onBetter && stars > best) onBetter(stars);
    // Once for each result, not again when the page passes a new function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stars]);
}
