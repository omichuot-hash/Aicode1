"use client";

import React, { useCallback } from "react";

interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

interface SourceFile {
  name: string;
  cards: SubtitleCard[];
}

interface MergePreviewModalProps {
  sources: SourceFile[];
  mergedCards: SubtitleCard[];
  overlapCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

function msToTimestamp(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * MergePreviewModal
 *
 * Shown when 2+ subtitle files are dropped simultaneously.
 * Displays per-file cue counts, merged result stats, and any overlap warnings.
 * Keyboard: Enter = Merge & Apply, Escape = Cancel.
 *
 * Reusable for future AI-merge and translation-import workflows.
 */
export const MergePreviewModal: React.FC<MergePreviewModalProps> = ({
  sources,
  mergedCards,
  overlapCount,
  onConfirm,
  onCancel,
}) => {
  const totalInputCues = sources.reduce((sum, s) => sum + s.cards.length, 0);
  const resultDurationStart = mergedCards[0]?.start_time_ms ?? 0;
  const resultDurationEnd = mergedCards[mergedCards.length - 1]?.end_time_ms ?? 0;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter") onConfirm();
      if (e.key === "Escape") onCancel();
    },
    [onConfirm, onCancel]
  );

  const overlayStyle: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0, 0, 0, 0.6)",
    backdropFilter: "blur(4px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  };

  const modalStyle: React.CSSProperties = {
    background: "rgba(15, 15, 25, 0.97)",
    border: "1px solid rgba(255, 255, 255, 0.12)",
    borderRadius: "12px",
    padding: "28px 32px",
    minWidth: "380px",
    maxWidth: "480px",
    boxShadow: "0 24px 64px rgba(0,0,0,0.6)",
    outline: "none",
  };

  return (
    <div style={overlayStyle} role="dialog" aria-modal="true" aria-labelledby="merge-modal-title">
      <div
        style={modalStyle}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        // Auto-focus on mount
        ref={(el) => el?.focus()}
      >
        {/* Title */}
        <h3
          id="merge-modal-title"
          style={{ margin: "0 0 20px", fontSize: "16px", fontWeight: "600", color: "#fff" }}
        >
          Merge {sources.length} subtitle file{sources.length !== 1 ? "s" : ""}?
        </h3>

        {/* Per-file breakdown */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            marginBottom: "16px",
            padding: "12px 14px",
            background: "rgba(255,255,255,0.04)",
            borderRadius: "8px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          {sources.map((src, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: "13px",
              }}
            >
              <span style={{ color: "rgba(255,255,255,0.7)" }}>
                📄 {src.name}
              </span>
              <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "12px" }}>
                {src.cards.length} cue{src.cards.length !== 1 ? "s" : ""}
              </span>
            </div>
          ))}
        </div>

        {/* Result summary */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            marginBottom: "16px",
            fontSize: "13px",
            color: "rgba(255,255,255,0.6)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Result</span>
            <span style={{ color: "#fff", fontWeight: "500" }}>
              {mergedCards.length} cue{mergedCards.length !== 1 ? "s" : ""}
              {overlapCount > 0 ? ` (${overlapCount} overlap${overlapCount !== 1 ? "s" : ""} removed)` : ""}
            </span>
          </div>
          {mergedCards.length > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Duration</span>
              <span style={{ color: "rgba(255,255,255,0.8)", fontFamily: "monospace", fontSize: "12px" }}>
                {msToTimestamp(resultDurationStart)} → {msToTimestamp(resultDurationEnd)}
              </span>
            </div>
          )}
        </div>

        {/* Overlap warning */}
        {overlapCount > 0 && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "10px 12px",
              background: "rgba(245,158,11,0.08)",
              border: "1px solid rgba(245,158,11,0.3)",
              borderRadius: "6px",
              marginBottom: "20px",
              fontSize: "12px",
              color: "rgba(245,158,11,0.9)",
            }}
          >
            <span style={{ flexShrink: 0 }}>⚠</span>
            <span>
              {overlapCount} overlapping cue{overlapCount !== 1 ? "s were" : " was"} automatically
              de-duplicated by shifting start times forward.
            </span>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
          <button
            onClick={onCancel}
            aria-label="Cancel merge and keep current subtitle track"
            style={{
              padding: "8px 18px",
              fontSize: "13px",
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "6px",
              color: "rgba(255,255,255,0.7)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            aria-label={`Merge ${sources.length} files and apply ${mergedCards.length} cues`}
            style={{
              padding: "8px 18px",
              fontSize: "13px",
              background: "rgba(245,158,11,0.15)",
              border: "1px solid rgba(245,158,11,0.4)",
              borderRadius: "6px",
              color: "rgba(245,158,11,1)",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Merge &amp; Apply
          </button>
        </div>

        <p
          style={{
            marginTop: "12px",
            fontSize: "11px",
            color: "rgba(255,255,255,0.25)",
            textAlign: "right",
          }}
        >
          Enter to merge · Escape to cancel
        </p>
      </div>
    </div>
  );
};
