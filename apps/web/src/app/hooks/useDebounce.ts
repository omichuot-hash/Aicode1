import { useState, useEffect } from "react";

/**
 * useDebounce
 * Returns a debounced copy of `value` that only updates after `delayMs`
 * of silence. Uses trailing-edge debounce via useEffect + setTimeout.
 *
 * @example
 * const debouncedCards = useDebounce(cards, 2000);
 * useEffect(() => { autosave(debouncedCards); }, [debouncedCards]);
 */
export function useDebounce<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    // Cancel previous timer if value changes before delay expires
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
