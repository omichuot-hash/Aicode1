"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useSubtitleHistory, SubtitleCard } from "../hooks/useSubtitleHistory";
import { useDebounce } from "../hooks/useDebounce";
import { MergePreviewModal } from "./subtitles/MergePreviewModal";
import { useAuth } from "../auth-context";
import { GlossaryPanel } from "./subtitles/GlossaryPanel";

// ---------------------------------------------------------------------------
// Types & constants
// ---------------------------------------------------------------------------

interface SubtitleEditorProps {
  cards: SubtitleCard[];
  subtitleId: string | null;
  onSave: (cards: SubtitleCard[]) => void;
  /** Called after every committed state change (drag, type, delete, etc.) */
  onUpdateCards: (cards: SubtitleCard[]) => void;
  diarizedSegments?: Array<{ speaker: string; start_time_ms: number; end_time_ms: number }>;
  speakerColors?: Record<string, string>;
}

const CARD_HEIGHT = 52; // px — fixed row height for virtual scroll
const AUTOSAVE_DEBOUNCE = 2000; // ms
const DIRTY_THRESHOLD = 5; // use PATCH for ≤ this many dirty cards, else PUT

type SaveStatus = "idle" | "saving" | "saved" | "error";

// ---------------------------------------------------------------------------
// Client-side de-overlap (TypeScript port of subtitle_parser.py)
// ---------------------------------------------------------------------------
function deOverlap(cards: SubtitleCard[]): SubtitleCard[] {
  if (cards.length === 0) return [];
  const sorted = [...cards].sort((a, b) => a.start_time_ms - b.start_time_ms);
  const result: SubtitleCard[] = [];
  for (const cue of sorted) {
    let { start_time_ms, end_time_ms, text } = cue;
    if (result.length > 0) {
      const prevEnd = result[result.length - 1].end_time_ms;
      if (start_time_ms < prevEnd) start_time_ms = prevEnd;
    }
    if (end_time_ms > start_time_ms) result.push({ start_time_ms, end_time_ms, text });
  }
  return result;
}

// ---------------------------------------------------------------------------
// SubtitleEditor
// ---------------------------------------------------------------------------

export const SubtitleEditor: React.FC<SubtitleEditorProps> = ({
  cards: initialCards,
  subtitleId,
  onSave,
  onUpdateCards,
  diarizedSegments = [],
  speakerColors = {},
}) => {
  // ── History / undo-redo ──────────────────────────────────────────────────
  const { cards, push, undo, redo, reset, canUndo, canRedo } =
    useSubtitleHistory(initialCards, subtitleId);

  // Sync external card changes (e.g. server load) into history
  const prevSubtitleIdRef = useRef(subtitleId);
  useEffect(() => {
    if (subtitleId !== prevSubtitleIdRef.current) {
      prevSubtitleIdRef.current = subtitleId;
      reset(initialCards);
    }
  }, [subtitleId, initialCards, reset]);

  // Propagate card changes upward
  useEffect(() => {
    onUpdateCards(cards);
  }, [cards, onUpdateCards]);

  // ── Dirty tracking for autosave ──────────────────────────────────────────
  const dirtyIndices = useRef<Set<number>>(new Set());
  const structuralDirty = useRef(false);

  const markDirty = (index: number) => dirtyIndices.current.add(index);
  const markStructural = () => { structuralDirty.current = true; };
  const clearDirty = () => {
    dirtyIndices.current.clear();
    structuralDirty.current = false;
  };

  // ── Row Locking & Team Collaboration ────────────────────────────────────
  const { user } = useAuth();
  const userIdRef = useRef<string>("");
  if (!userIdRef.current) {
    userIdRef.current = user?.id || `editor_user_${Math.random().toString(36).substring(2, 8)}`;
  }
  const currentUserId = userIdRef.current;

  const [lockedByOthers, setLockedByOthers] = useState<Record<number, string>>({});

  const handleFocusCard = useCallback(async (index: number) => {
    if (!subtitleId) return;
    try {
      const res = await fetch(`/api/v1/subtitles/${subtitleId}/card/${index}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: currentUserId }),
      });
      if (res.status === 409) {
        const data = await res.json();
        const owner = data.detail.split("user: ")[1] || "another user";
        setLockedByOthers(prev => ({ ...prev, [index]: owner }));
      } else if (res.ok) {
        setLockedByOthers(prev => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      }
    } catch {}
  }, [subtitleId, currentUserId]);

  const handleBlurCard = useCallback(async (index: number) => {
    if (!subtitleId) return;
    setTimeout(async () => {
      const activeEl = document.activeElement;
      if (activeEl) {
        const ariaLabel = activeEl.getAttribute("aria-label") || "";
        if (ariaLabel.includes(`Card ${index + 1}`)) {
          return;
        }
      }
      try {
        await fetch(`/api/v1/subtitles/${subtitleId}/card/${index}/unlock`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: currentUserId }),
        });
      } catch {}
    }, 100);
  }, [subtitleId, currentUserId]);

  // ── Autosave ─────────────────────────────────────────────────────────────
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const debouncedCards = useDebounce(cards, AUTOSAVE_DEBOUNCE);

  const doAutosave = useCallback(
    async (cardsToSave: SubtitleCard[]) => {
      if (!subtitleId) return;
      setSaveStatus("saving");
      try {
        const useFullPut =
          structuralDirty.current || dirtyIndices.current.size > DIRTY_THRESHOLD;

        if (useFullPut) {
          await fetch(`/api/v1/subtitles/${subtitleId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ cards: cardsToSave }),
          }).then((r) => { if (!r.ok) throw new Error("PUT failed"); });
        } else {
          // Parallel PATCH for ≤ DIRTY_THRESHOLD dirty cards
          const patches = Array.from(dirtyIndices.current).map((idx) =>
            fetch(`/api/v1/subtitles/${subtitleId}/card/${idx}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify(cardsToSave[idx]),
            }).then((r) => { if (!r.ok) throw new Error(`PATCH ${idx} failed`); })
          );
          const results = await Promise.allSettled(patches);
          // Re-dirty any failed indices
          results.forEach((r, i) => {
            if (r.status === "rejected") {
              const idxArr = Array.from(dirtyIndices.current);
              dirtyIndices.current.add(idxArr[i]);
            }
          });
        }
        clearDirty();
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    },
    [subtitleId]
  );

  useEffect(() => {
    if (subtitleId) doAutosave(debouncedCards);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedCards]);

  // ── Virtual scroll ───────────────────────────────────────────────────────
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const viewportHeight = 300; // fixed viewport height in px

  const onScroll = useCallback(() => {
    if (scrollRef.current) setScrollTop(scrollRef.current.scrollTop);
  }, []);

  const visibleStart = Math.floor(scrollTop / CARD_HEIGHT);
  const visibleEnd = Math.min(
    cards.length,
    Math.ceil((scrollTop + viewportHeight) / CARD_HEIGHT) + 1
  );

  // ── Search & replace ─────────────────────────────────────────────────────
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);

  const matchIndices = useMemo(() => {
    if (!searchQuery) return [];
    return cards.reduce<number[]>((acc, c, i) => {
      const hay = caseSensitive ? c.text : c.text.toLowerCase();
      const needle = caseSensitive ? searchQuery : searchQuery.toLowerCase();
      if (hay.includes(needle)) acc.push(i);
      return acc;
    }, []);
  }, [cards, searchQuery, caseSensitive]);

  const [matchCursor, setMatchCursor] = useState(0);

  // Jump to first match when query changes
  useEffect(() => {
    setMatchCursor(0);
    if (matchIndices.length > 0 && scrollRef.current) {
      scrollRef.current.scrollTop = matchIndices[0] * CARD_HEIGHT;
    }
  }, [matchIndices]);

  const replaceOne = useCallback(() => {
    const idx = matchIndices[matchCursor];
    if (idx === undefined) return;
    const next = cards.map((c, i) =>
      i === idx ? { ...c, text: c.text.replace(searchQuery, replaceText) } : c
    );
    push(next);
    markStructural();
  }, [cards, matchIndices, matchCursor, searchQuery, replaceText, push]);

  const replaceAll = useCallback(() => {
    const needle = caseSensitive ? searchQuery : searchQuery.toLowerCase();
    const next = cards.map((c) => {
      const hay = caseSensitive ? c.text : c.text.toLowerCase();
      return hay.includes(needle)
        ? { ...c, text: c.text.replace(new RegExp(searchQuery, caseSensitive ? "g" : "gi"), replaceText) }
        : c;
    });
    push(next);
    markStructural();
  }, [cards, searchQuery, replaceText, caseSensitive, push]);

  // ── Batch time shift ─────────────────────────────────────────────────────
  const [shiftMs, setShiftMs] = useState(0);
  const [shiftError, setShiftError] = useState("");

  const applyShift = useCallback(async () => {
    setShiftError("");
    if (cards.some((c) => c.start_time_ms + shiftMs < 0)) {
      setShiftError("Shift would produce a negative timestamp.");
      return;
    }
    if (!subtitleId) return;
    const shifted = cards.map((c) => ({
      ...c,
      start_time_ms: c.start_time_ms + shiftMs,
      end_time_ms: c.end_time_ms + shiftMs,
    }));
    push(shifted);
    markStructural();
    // Also call the server shift endpoint
    try {
      await fetch(`/api/v1/subtitles/${subtitleId}/shift`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ shift_ms: shiftMs }),
      });
    } catch { /* autosave debounce will catch up */ }
  }, [cards, shiftMs, subtitleId, push]);

  // ── Add / delete ─────────────────────────────────────────────────────────
  const handleAddCard = useCallback(() => {
    const last = cards[cards.length - 1];
    const start = last ? last.end_time_ms + 500 : 0;
    const next = [...cards, { start_time_ms: start, end_time_ms: start + 2000, text: "New subtitle line..." }];
    push(next);
    markStructural();
    // Scroll to bottom
    setTimeout(() => {
      if (scrollRef.current)
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, 50);
  }, [cards, push]);

  const handleDeleteCard = useCallback(
    (index: number) => {
      const next = cards.filter((_, i) => i !== index);
      push(next);
      markStructural();
    },
    [cards, push]
  );

  const handleFieldBlur = useCallback(
    (index: number, field: keyof SubtitleCard, value: string | number) => {
      const next = cards.map((c, i) =>
        i === index ? { ...c, [field]: value } : c
      );
      push(next);
      markDirty(index);
    },
    [cards, push]
  );

  const [liveValues, setLiveValues] = useState<SubtitleCard[]>(initialCards);
  useEffect(() => { setLiveValues(cards); }, [cards]);

  const handleFieldChange = useCallback(
    (index: number, field: keyof SubtitleCard, value: string | number) => {
      setLiveValues((prev) => prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)));
    },
    []
  );

  // ── Validation error ─────────────────────────────────────────────────────
  const [error, setError] = useState("");

  const handleValidateAndSave = useCallback(() => {
    setError("");
    for (let i = 0; i < cards.length; i++) {
      if (cards[i].start_time_ms >= cards[i].end_time_ms) {
        setError(`Row ${i + 1}: start time must be less than end time.`);
        return;
      }
    }
    onSave(cards);
  }, [cards, onSave]);

  // ── Multi-file drop zone ─────────────────────────────────────────────────
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [dropError, setDropError] = useState("");
  const [mergeState, setMergeState] = useState<{
    sources: { name: string; cards: SubtitleCard[] }[];
    merged: SubtitleCard[];
    overlapCount: number;
  } | null>(null);

  const parseFileText = (text: string, filename: string): SubtitleCard[] => {
    const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const TS = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/g;
    const pad = (s: string) => parseInt((s + "000").slice(0, 3), 10);
    const toMs = (h: string, m: string, s: string, ms: string) =>
      parseInt(h) * 3600000 + parseInt(m) * 60000 + parseInt(s) * 1000 + pad(ms);
    const raw: SubtitleCard[] = [];
    let m: RegExpExecArray | null;
    while ((m = TS.exec(lines)) !== null) {
      const start = toMs(m[1], m[2], m[3], m[4]);
      const end = toMs(m[5], m[6], m[7], m[8]);
      const rest = lines.slice(m.index + m[0].length).split("\n");
      const textLines: string[] = [];
      for (const line of rest) {
        const t = line.trim();
        if (t === "" || /^\d+$/.test(t)) break;
        textLines.push(t);
      }
      const text = textLines.join(" ").trim();
      if (text) raw.push({ start_time_ms: start, end_time_ms: end, text });
    }
    return raw;
  };

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingFile(false);
      setDropError("");
      const files = Array.from(e.dataTransfer.files);
      const validFiles = files.filter(
        (f) => f.name.endsWith(".srt") || f.name.endsWith(".vtt")
      );
      if (validFiles.length === 0) {
        setDropError("Only .srt and .vtt files are supported.");
        return;
      }
      if (validFiles.length < files.length) {
        setDropError(`${files.length - validFiles.length} unsupported file(s) ignored.`);
      }

      const sources = await Promise.all(
        validFiles.map(async (f) => {
          const text = await f.text();
          return { name: f.name, cards: parseFileText(text, f.name) };
        })
      );

      if (sources.length === 1) {
        // Single file: replace immediately with undo snapshot
        push(sources[0].cards);
        markStructural();
        return;
      }

      // Multiple files: compute merged result, show preview modal
      const allCards = sources.flatMap((s) => s.cards);
      const beforeCount = allCards.length;
      const merged = deOverlap(allCards);
      const overlapCount = beforeCount - merged.length;
      setMergeState({ sources, merged, overlapCount });
    },
    [push]
  );

  const confirmMerge = useCallback(() => {
    if (!mergeState) return;
    push(mergeState.merged);
    markStructural();
    setMergeState(null);
  }, [mergeState, push]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") { e.preventDefault(); undo(); }
      else if (e.ctrlKey && (e.key === "y" || (e.shiftKey && e.key === "Z"))) { e.preventDefault(); redo(); }
      else if (e.ctrlKey && e.key === "f") { e.preventDefault(); setShowSearch((v) => !v); }
      else if (e.altKey && e.key === "n") { e.preventDefault(); handleAddCard(); }
      else if (e.key === "Escape") { setShowSearch(false); }
    };
    el.addEventListener("keydown", handler);
    return () => el.removeEventListener("keydown", handler);
  }, [undo, redo, handleAddCard]);

  // ── Save status badge ─────────────────────────────────────────────────────
  const statusBadge: Record<SaveStatus, { label: string; color: string }> = {
    idle:   { label: "",             color: "transparent" },
    saving: { label: "● Saving...",  color: "rgba(245,158,11,0.8)" },
    saved:  { label: "✓ Saved",      color: "rgba(34,197,94,0.8)" },
    error:  { label: "⚠ Save failed", color: "rgba(239,68,68,0.8)" },
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        position: "relative",
        outline: "none",
      }}
      aria-label="Subtitle editor. Use Ctrl+Z/Y to undo/redo, Ctrl+F to search, Alt+N to add a card."
    >
      {/* Merge preview modal */}
      {mergeState && (
        <MergePreviewModal
          sources={mergeState.sources}
          mergedCards={mergeState.merged}
          overlapCount={mergeState.overlapCount}
          onConfirm={confirmMerge}
          onCancel={() => setMergeState(null)}
        />
      )}

      {/* Drag-over overlay */}
      {isDraggingFile && (
        <div
          aria-live="polite"
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(245,158,11,0.08)",
            border: "2px dashed rgba(245,158,11,0.5)",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 20,
            pointerEvents: "none",
          }}
        >
          <span style={{ color: "rgba(245,158,11,0.9)", fontSize: "13px", fontWeight: 600 }}>
            Drop .srt or .vtt files here
          </span>
        </div>
      )}

      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h4 style={{ fontSize: "14px", fontWeight: "600", margin: 0 }}>
          Manage Timing Cards
          <span style={{ fontSize: "11px", fontWeight: 400, color: "rgba(255,255,255,0.35)", marginLeft: "8px" }}>
            {cards.length} cues
          </span>
        </h4>
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          {/* Autosave badge */}
          <span
            aria-live="polite"
            style={{
              fontSize: "10px",
              color: statusBadge[saveStatus].color,
              minWidth: "80px",
              textAlign: "right",
            }}
          >
            {statusBadge[saveStatus].label}
          </span>

          {/* Undo / Redo */}
          <button
            onClick={undo}
            disabled={!canUndo}
            aria-label="Undo last change"
            style={iconBtnStyle(!canUndo)}
          >↩</button>
          <button
            onClick={redo}
            disabled={!canRedo}
            aria-label="Redo last undone change"
            style={iconBtnStyle(!canRedo)}
          >↪</button>

          {/* Search toggle */}
          <button
            onClick={() => setShowSearch((v) => !v)}
            aria-label="Toggle search and replace bar (Ctrl+F)"
            aria-pressed={showSearch}
            style={iconBtnStyle(false)}
          >⌕</button>

          {/* Add card */}
          <button
            onClick={handleAddCard}
            aria-label="Add new subtitle card (Alt+N)"
            className="glass-btn"
            style={{ padding: "4px 10px", fontSize: "11px" }}
          >
            + Add Card
          </button>
        </div>
      </div>

      {/* Search & replace toolbar */}
      {showSearch && (
        <div
          style={{
            display: "flex",
            gap: "6px",
            alignItems: "center",
            padding: "8px 10px",
            background: "rgba(255,255,255,0.04)",
            borderRadius: "6px",
            border: "1px solid rgba(255,255,255,0.08)",
            flexWrap: "wrap",
          }}
        >
          <input
            className="glass-input"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: "140px", padding: "5px 8px", fontSize: "12px" }}
            aria-label="Search text in subtitle cues"
          />
          <input
            className="glass-input"
            placeholder="Replace with..."
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            style={{ width: "140px", padding: "5px 8px", fontSize: "12px" }}
            aria-label="Replacement text"
          />
          <label style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", display: "flex", gap: "4px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              aria-label="Case-sensitive search"
            />
            Aa
          </label>
          <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)" }}>
            {matchIndices.length > 0
              ? `${matchCursor + 1} / ${matchIndices.length}`
              : searchQuery ? "0 matches" : ""}
          </span>
          <button
            onClick={() => setMatchCursor((c) => Math.max(0, c - 1))}
            disabled={matchIndices.length === 0}
            style={iconBtnStyle(matchIndices.length === 0)}
            aria-label="Previous match"
          >▲</button>
          <button
            onClick={() => setMatchCursor((c) => Math.min(matchIndices.length - 1, c + 1))}
            disabled={matchIndices.length === 0}
            style={iconBtnStyle(matchIndices.length === 0)}
            aria-label="Next match"
          >▼</button>
          <button
            className="glass-btn"
            onClick={replaceOne}
            disabled={matchIndices.length === 0}
            style={{ padding: "4px 8px", fontSize: "11px" }}
            aria-label="Replace current match"
          >Replace</button>
          <button
            className="glass-btn"
            onClick={replaceAll}
            disabled={matchIndices.length === 0}
            style={{ padding: "4px 8px", fontSize: "11px" }}
            aria-label="Replace all matches"
          >Replace All</button>
        </div>
      )}

      {/* Error messages */}
      {error && <p style={{ color: "var(--accent-error)", fontSize: "11px", margin: 0 }} role="alert">{error}</p>}
      {dropError && <p style={{ color: "rgba(245,158,11,0.8)", fontSize: "11px", margin: 0 }} role="alert">{dropError}</p>}

      {/* Virtual scroll card list */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        style={{
          height: `${viewportHeight}px`,
          overflowY: "auto",
          position: "relative",
          paddingRight: "4px",
        }}
        aria-label="Subtitle card list"
        role="list"
      >
        {/* Spacer to maintain scroll height */}
        <div style={{ height: `${cards.length * CARD_HEIGHT}px`, position: "relative" }}>
          {liveValues.slice(visibleStart, visibleEnd).map((card, relIdx) => {
            const i = visibleStart + relIdx;
            const isMatch = matchIndices.includes(i);
            const isLocked = lockedByOthers[i] !== undefined;

            // Real-time quality & readability analytics
            const durationMs = card.end_time_ms - card.start_time_ms;
            const durationSec = durationMs / 1000.0;
            const charCount = card.text.length;
            const cps = durationSec > 0 ? charCount / durationSec : 0;
            const wordsCount = card.text.trim().split(/\s+/).filter(Boolean).length;
            const wpm = durationSec > 0 ? (wordsCount / durationSec) * 60 : 0;

            // Sequence checks against previous index
            const isOverlapping = i > 0 && card.start_time_ms < liveValues[i - 1].end_time_ms;
            const isShortGap = i > 0 && !isOverlapping && (card.start_time_ms - liveValues[i - 1].end_time_ms) < 100;

            // Speaker assignments
            const cardCenter = (card.start_time_ms + card.end_time_ms) / 2;
            const segment = diarizedSegments?.find(
              (s) => cardCenter >= s.start_time_ms && cardCenter <= s.end_time_ms
            );
            const speakerColor = segment ? speakerColors?.[segment.speaker] || "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.7)";

            return (
              <div
                key={i}
                role="listitem"
                style={{
                  position: "absolute",
                  top: `${i * CARD_HEIGHT}px`,
                  left: 0,
                  right: 0,
                  height: `${CARD_HEIGHT}px`,
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  paddingBottom: "4px",
                  borderLeft: isMatch ? "3px solid rgba(245,158,11,0.8)" : "3px solid transparent",
                  paddingLeft: isMatch ? "4px" : "0",
                }}
              >
                <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.2)", width: "20px", textAlign: "right", flexShrink: 0 }}>
                  {i + 1}
                </span>
                <input
                  type="number"
                  className="glass-input"
                  style={{
                    width: "80px",
                    padding: "5px 6px",
                    fontSize: "12px",
                    opacity: isLocked ? 0.5 : 1,
                    border: isOverlapping ? "1px solid rgba(239,68,68,0.5)" : undefined
                  }}
                  value={card.start_time_ms}
                  disabled={isLocked}
                  onFocus={() => handleFocusCard(i)}
                  onChange={(e) => handleFieldChange(i, "start_time_ms", parseInt(e.target.value) || 0)}
                  onBlur={(e) => {
                    handleFieldBlur(i, "start_time_ms", parseInt(e.target.value) || 0);
                    handleBlurCard(i);
                  }}
                  aria-label={`Card ${i + 1} start time in milliseconds`}
                />
                <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "11px", flexShrink: 0 }}>→</span>
                <input
                  type="number"
                  className="glass-input"
                  style={{ width: "80px", padding: "5px 6px", fontSize: "12px", opacity: isLocked ? 0.5 : 1 }}
                  value={card.end_time_ms}
                  disabled={isLocked}
                  onFocus={() => handleFocusCard(i)}
                  onChange={(e) => handleFieldChange(i, "end_time_ms", parseInt(e.target.value) || 0)}
                  onBlur={(e) => {
                    handleFieldBlur(i, "end_time_ms", parseInt(e.target.value) || 0);
                    handleBlurCard(i);
                  }}
                  aria-label={`Card ${i + 1} end time in milliseconds`}
                />
                <input
                  type="text"
                  className="glass-input"
                  style={{
                    flex: 1,
                    padding: "5px 6px",
                    fontSize: "12px",
                    opacity: isLocked ? 0.5 : 1,
                    borderLeft: segment ? `3px solid ${speakerColor}` : undefined
                  }}
                  value={card.text}
                  disabled={isLocked}
                  onFocus={() => handleFocusCard(i)}
                  onChange={(e) => handleFieldChange(i, "text", e.target.value)}
                  onBlur={(e) => {
                    handleFieldBlur(i, "text", e.target.value);
                    handleBlurCard(i);
                  }}
                  aria-label={`Card ${i + 1} subtitle text`}
                />
                
                {/* Speaker indicator badge */}
                {segment && (
                  <span
                    style={{
                      fontSize: "9px",
                      fontWeight: "600",
                      padding: "2px 6px",
                      borderRadius: "3px",
                      background: `${speakerColor}22`,
                      color: speakerColor,
                      border: `1px solid ${speakerColor}55`,
                      whiteSpace: "nowrap",
                      flexShrink: 0
                    }}
                    title={`Assigned Speaker: ${segment.speaker}`}
                  >
                    👤 {segment.speaker}
                  </span>
                )}

                {/* Overlap & short gap warnings */}
                {(isOverlapping || isShortGap) && (
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: "600",
                      padding: "3px 6px",
                      borderRadius: "4px",
                      background: isOverlapping ? "rgba(239, 68, 68, 0.2)" : "rgba(245, 158, 11, 0.15)",
                      color: isOverlapping ? "#f87171" : "#fbbf24",
                      border: isOverlapping ? "1px solid rgba(239, 68, 68, 0.4)" : "1px solid rgba(245, 158, 11, 0.3)",
                      whiteSpace: "nowrap",
                      flexShrink: 0
                    }}
                    title={isOverlapping ? "Time overlap with previous card" : "Short gap (< 100ms)"}
                  >
                    {isOverlapping ? "Overlap 🚨" : "Gap ⚠️"}
                  </span>
                )}

                {/* CPS speedometer warning indicator badge */}
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: "600",
                    padding: "3px 6px",
                    borderRadius: "4px",
                    background: cps > 20 ? "rgba(239, 68, 68, 0.15)" : cps > 16 ? "rgba(245, 158, 11, 0.15)" : "rgba(16, 185, 129, 0.12)",
                    color: cps > 20 ? "#f87171" : cps > 16 ? "#fbbf24" : "#34d399",
                    border: cps > 20 ? "1px solid rgba(239, 68, 68, 0.3)" : cps > 16 ? "1px solid rgba(245, 158, 11, 0.3)" : "1px solid rgba(16, 185, 129, 0.2)",
                    flexShrink: 0,
                    minWidth: "62px",
                    textAlign: "center"
                  }}
                  title={`CPS: ${cps.toFixed(1)} | WPM: ${wpm.toFixed(0)}`}
                >
                  {cps.toFixed(1)} CPS
                </span>
                {isLocked && (
                  <span
                    style={{ fontSize: "11px", color: "var(--accent-error)", flexShrink: 0 }}
                    title={`Locked by ${lockedByOthers[i]}`}
                    role="img"
                    aria-label="Locked icon"
                  >
                    🔒
                  </span>
                )}
                <button
                  onClick={() => handleDeleteCard(i)}
                  disabled={isLocked}
                  className="glass-btn"
                  style={{
                    padding: "5px 7px",
                    background: isLocked ? "rgba(255,255,255,0.02)" : "rgba(239,68,68,0.1)",
                    border: isLocked ? "1px solid rgba(255,255,255,0.05)" : "1px solid rgba(239,68,68,0.3)",
                    color: isLocked ? "rgba(255,255,255,0.2)" : "rgba(239,68,68,0.8)",
                    flexShrink: 0,
                    cursor: isLocked ? "not-allowed" : "pointer"
                  }}
                  aria-label={`Delete subtitle card ${i + 1}`}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        {cards.length === 0 && (
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "12px", textAlign: "center", padding: "30px" }}>
            No subtitle cues loaded. Drop a .srt or .vtt file here.
          </p>
        )}
      </div>

      {/* Batch time shift panel */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "8px 10px",
          background: "rgba(255,255,255,0.03)",
          borderRadius: "6px",
          border: "1px solid rgba(255,255,255,0.06)",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.45)" }}>Shift all timings by</span>
        <input
          type="number"
          className="glass-input"
          value={shiftMs}
          onChange={(e) => setShiftMs(parseInt(e.target.value) || 0)}
          style={{ width: "90px", padding: "5px 8px", fontSize: "12px" }}
          aria-label="Milliseconds to shift all subtitle timings"
        />
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)" }}>ms</span>
        <button
          className="glass-btn"
          onClick={applyShift}
          style={{ padding: "5px 12px", fontSize: "11px" }}
          aria-label="Apply timing shift to all subtitle cards"
        >
          Apply
        </button>
        {shiftError && (
          <span style={{ fontSize: "11px", color: "rgba(239,68,68,0.8)" }} role="alert">
            {shiftError}
          </span>
        )}
      </div>

      {/* Glossary & Term Locks Panel */}
      {subtitleId && (
        <div style={{ marginBottom: "15px" }}>
          <GlossaryPanel
            subtitleId={subtitleId}
            sourceLang="en"
            targetLang="es"
          />
        </div>
      )}

      {/* Save button */}
      <button
        onClick={handleValidateAndSave}
        className="glass-btn"
        style={{ padding: "8px", fontSize: "12px" }}
        aria-label="Validate and save timeline changes"
      >
        Save Timeline Changes
      </button>
    </div>
  );
};

// ── Shared button styles ───────────────────────────────────────────────────

function iconBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    padding: "4px 8px",
    fontSize: "13px",
    background: disabled ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "5px",
    color: disabled ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.7)",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
  };
}
