"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { diff, patch, PatchOp } from "../utils/jsonPatch";

export interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

/** Maximum number of diff steps retained in the undo chain. */
const MAX_HISTORY = 50;

/** sessionStorage budget cap per subtitle (bytes). Oldest diffs pruned when exceeded. */
const STORAGE_CAP_BYTES = 2 * 1024 * 1024; // 2 MB

interface PersistedHistory {
  /** The oldest full snapshot (anchor). */
  base: SubtitleCard[];
  /** Forward diff chain from base. diffs[0] transforms base → state after first edit. */
  diffs: PatchOp[][];
  /** Current position in the diff chain (0 = at base). */
  pointer: number;
}

function storageKey(subtitleId: string): string {
  return `subtitle_history_${subtitleId}`;
}

function loadFromSession(subtitleId: string): PersistedHistory | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey(subtitleId));
    return raw ? (JSON.parse(raw) as PersistedHistory) : null;
  } catch {
    return null;
  }
}

function saveToSession(subtitleId: string, entry: PersistedHistory): void {
  if (typeof window === "undefined") return;
  try {
    let serialized = JSON.stringify(entry);
    // Enforce 2 MB cap: prune oldest diffs and advance base until within budget
    while (serialized.length > STORAGE_CAP_BYTES && entry.diffs.length > 0) {
      // Advance base by applying the first diff
      entry.base = patch(entry.base, entry.diffs[0]);
      entry.diffs = entry.diffs.slice(1);
      entry.pointer = Math.max(0, entry.pointer - 1);
      serialized = JSON.stringify(entry);
    }
    sessionStorage.setItem(storageKey(subtitleId), serialized);
  } catch {
    // Storage full or unavailable — fail silently
  }
}

/**
 * useSubtitleHistory
 *
 * Manages an undo/redo stack for subtitle card arrays.
 * - Uses RFC 6902-style diffs for compact storage (~60 bytes/edit vs ~200KB full snapshot).
 * - Persists the diff chain to sessionStorage (survives page refresh; cleared on tab close).
 * - Capped at MAX_HISTORY=50 diff steps and 2 MB sessionStorage budget.
 *
 * @param initial  The initial subtitle card array.
 * @param subtitleId  The subtitle track ID used as the sessionStorage key.
 */
export function useSubtitleHistory(
  initial: SubtitleCard[],
  subtitleId: string | null
) {
  // Reconstruct current state from base + diffs[0..pointer]
  const computeState = useCallback(
    (entry: PersistedHistory): SubtitleCard[] => {
      let state = entry.base;
      for (let i = 0; i < entry.pointer; i++) {
        state = patch(state, entry.diffs[i]);
      }
      return state;
    },
    []
  );

  // Initialize: try to restore from sessionStorage, fall back to initial
  const [history, setHistory] = useState<PersistedHistory>(() => {
    if (subtitleId) {
      const saved = loadFromSession(subtitleId);
      if (saved) return saved;
    }
    return { base: initial, diffs: [], pointer: 0 };
  });

  // Memoize current state: only recompute when history object reference changes.
  // Without memo, computeState re-runs the full diff chain on every re-render
  // (including unrelated ones like saveStatus changes) — O(n) work per render.
  const cards: SubtitleCard[] = useMemo(
    () => computeState(history),
    [history, computeState]
  );

  // Persist to sessionStorage whenever history changes
  const prevHistoryRef = useRef(history);
  useEffect(() => {
    if (history !== prevHistoryRef.current && subtitleId) {
      prevHistoryRef.current = history;
      saveToSession(subtitleId, history);
    }
  }, [history, subtitleId]);

  /**
   * push
   * Record a new state snapshot. Resets any redo branch ahead of the current pointer.
   */
  const push = useCallback(
    (nextCards: SubtitleCard[]) => {
      setHistory((prev) => {
        const currentState = computeState(prev);
        const newDiff = diff(currentState, nextCards);

        // Truncate redo branch and any diffs past the current pointer
        const trimmedDiffs = prev.diffs.slice(0, prev.pointer);
        const updatedDiffs = [...trimmedDiffs, newDiff];

        // Enforce MAX_HISTORY cap: drop oldest diff and advance base
        let base = prev.base;
        let diffs = updatedDiffs;
        if (diffs.length > MAX_HISTORY) {
          base = patch(base, diffs[0]);
          diffs = diffs.slice(1);
        }

        return { base, diffs, pointer: diffs.length };
      });
    },
    [computeState]
  );

  /**
   * undo — Step back one snapshot. No-op at the beginning of history.
   */
  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.pointer === 0) return prev;
      return { ...prev, pointer: prev.pointer - 1 };
    });
  }, []);

  /**
   * redo — Step forward one snapshot. No-op at the end of history.
   */
  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.pointer >= prev.diffs.length) return prev;
      return { ...prev, pointer: prev.pointer + 1 };
    });
  }, []);

  /** Replace cards wholesale (e.g. after loading from server). Resets history. */
  const reset = useCallback(
    (nextCards: SubtitleCard[]) => {
      const fresh: PersistedHistory = { base: nextCards, diffs: [], pointer: 0 };
      setHistory(fresh);
      if (subtitleId) saveToSession(subtitleId, fresh);
    },
    [subtitleId]
  );

  return {
    cards,
    push,
    undo,
    redo,
    reset,
    canUndo: history.pointer > 0,
    canRedo: history.pointer < history.diffs.length,
  };
}
