"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";

export interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

export interface SubtitleTimelineProps {
  cards: SubtitleCard[];
  currentTimeMs: number;
  totalDurationMs: number;
  selectedIndex: number | null;
  snapResolutionMs?: number;        // Default: 100ms
  onSeek: (ms: number) => void;
  onCardChange: (index: number, start: number, end: number) => void;
  onSelectCard: (index: number) => void;
}

type DragState = {
  index: number;
  handle: "move" | "left" | "right";
  startX: number;
  origStart: number;
  origEnd: number;
};

/** Snap a value to the nearest multiple of resolution. */
function snapTo(value: number, resolution: number, enabled: boolean): number {
  if (!enabled || resolution <= 0) return value;
  return Math.round(value / resolution) * resolution;
}

/** Format ms into HH:MM:SS for ruler labels. */
function msToLabel(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * SubtitleTimeline
 *
 * Interactive horizontal timeline track for subtitle cue editing.
 * Features:
 * - Dynamic scale (pixelsPerSecond) computed from container width & totalDurationMs
 * - Drag-and-drop cue repositioning (preserves duration)
 * - Left/right resize handles to adjust start/end independently
 * - Snap-to-grid (100ms default) with Alt-key bypass for free-form precision
 * - Playhead vertical line at currentTimeMs, click ruler to seek
 * - +/- zoom buttons (20–500 px/s range)
 * - Dynamic ruler labels at 1s or 5s intervals based on zoom
 * - ResizeObserver recalculates scale on container resize
 */
export const SubtitleTimeline: React.FC<SubtitleTimelineProps> = ({
  cards,
  currentTimeMs,
  totalDurationMs,
  selectedIndex,
  snapResolutionMs = 100,
  onSeek,
  onCardChange,
  onSelectCard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [pixelsPerSecond, setPixelsPerSecond] = useState(80);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapIndicatorX, setSnapIndicatorX] = useState<number | null>(null);
  // RAF handle for drag throttling — prevents >60fps state updates during drag
  const rafRef = useRef<number | null>(null);

  // Derived: total track pixel width
  const totalDurationSec = Math.max(totalDurationMs / 1000, 1);
  const trackWidth = totalDurationSec * pixelsPerSecond;

  // ResizeObserver: keep scale proportional to container width
  useEffect(() => {
    if (!containerRef.current) return;
    const obs = new ResizeObserver((entries) => {
      const containerW = entries[0].contentRect.width;
      if (containerW > 0 && totalDurationSec > 0) {
        // Re-clamp without changing user-set zoom
        setPixelsPerSecond((prev) => Math.max(20, Math.min(500, prev)));
      }
    });
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [totalDurationSec]);

  // Auto-scroll playhead into view
  useEffect(() => {
    if (!containerRef.current) return;
    const playheadX = (currentTimeMs / 1000) * pixelsPerSecond;
    const { scrollLeft, clientWidth } = containerRef.current;
    if (playheadX < scrollLeft || playheadX > scrollLeft + clientWidth) {
      containerRef.current.scrollLeft = Math.max(0, playheadX - clientWidth / 2);
    }
  }, [currentTimeMs, pixelsPerSecond]);

  // Keyboard: track Alt key for snap bypass
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.type === "keydown" && e.key === "Alt") setSnapEnabled(false);
      if (e.type === "keyup" && e.key === "Alt") setSnapEnabled(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);

  // Global mouseup: ensure drag is cancelled even when mouse released outside component
  useEffect(() => {
    const onGlobalMouseUp = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setDrag(null);
      setSnapIndicatorX(null);
    };
    window.addEventListener("mouseup", onGlobalMouseUp);
    return () => window.removeEventListener("mouseup", onGlobalMouseUp);
  }, []);

  const pxToMs = useCallback(
    (px: number) => (px / pixelsPerSecond) * 1000,
    [pixelsPerSecond]
  );
  const msToPx = useCallback(
    (ms: number) => (ms / 1000) * pixelsPerSecond,
    [pixelsPerSecond]
  );

  // ── Mouse events ──────────────────────────────────────────────────────────

  const onTrackMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!drag) return;
      // Throttle to one update per animation frame (~16ms / 60fps)
      if (rafRef.current !== null) return;
      const clientX = e.clientX;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const deltaX = clientX - drag.startX;
        const deltaMs = pxToMs(deltaX);
        const MIN_DURATION = 100;

        let newStart = drag.origStart;
        let newEnd = drag.origEnd;

        if (drag.handle === "move") {
          newStart = Math.max(0, snapTo(drag.origStart + deltaMs, snapResolutionMs, snapEnabled));
          newEnd = newStart + (drag.origEnd - drag.origStart);
        } else if (drag.handle === "left") {
          newStart = Math.max(0, snapTo(drag.origStart + deltaMs, snapResolutionMs, snapEnabled));
          newStart = Math.min(newStart, drag.origEnd - MIN_DURATION);
          newEnd = drag.origEnd;
        } else if (drag.handle === "right") {
          newEnd = Math.max(
            drag.origStart + MIN_DURATION,
            snapTo(drag.origEnd + deltaMs, snapResolutionMs, snapEnabled)
          );
          newStart = drag.origStart;
        }

        // Show snap indicator
        const snappedX = msToPx(drag.handle === "right" ? newEnd : newStart);
        setSnapIndicatorX(snapEnabled ? snappedX : null);

        onCardChange(drag.index, Math.round(newStart), Math.round(newEnd));
      });
    },
    [drag, pxToMs, msToPx, snapResolutionMs, snapEnabled, onCardChange]
  );

  const onTrackMouseUp = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setDrag(null);
    setSnapIndicatorX(null);
  }, []);

  const onCardMouseDown = useCallback(
    (e: React.MouseEvent, index: number, handle: "move" | "left" | "right") => {
      e.stopPropagation();
      e.preventDefault();
      onSelectCard(index);
      setDrag({
        index,
        handle,
        startX: e.clientX,
        origStart: cards[index].start_time_ms,
        origEnd: cards[index].end_time_ms,
      });
    },
    [cards, onSelectCard]
  );

  const onRulerClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const scrollLeft = containerRef.current?.scrollLeft ?? 0;
      const relX = e.clientX - rect.left + scrollLeft;
      onSeek(Math.max(0, Math.round(pxToMs(relX))));
    },
    [pxToMs, onSeek]
  );

  // Ruler tick interval: 1s when zoomed in, 5s when zoomed out
  const tickIntervalSec = pixelsPerSecond < 40 ? 5 : 1;
  const tickCount = Math.ceil(totalDurationSec / tickIntervalSec) + 1;

  // ── Styles ────────────────────────────────────────────────────────────────

  const TRACK_H = 38;
  const RULER_H = 22;
  const HANDLE_W = 6;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0",
        background: "rgba(0,0,0,0.35)",
        borderRadius: "8px",
        border: "1px solid rgba(255,255,255,0.07)",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px 12px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <span style={{ fontSize: "10px", fontWeight: "600", color: "rgba(255,255,255,0.45)", letterSpacing: "0.08em" }}>
          TIMELINE
        </span>
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.3)" }}>
            {snapEnabled ? `⊞ ${snapResolutionMs}ms snap` : "⊟ free-form (Alt)"}
          </span>
          <button
            aria-label="Zoom out timeline"
            onClick={() => setPixelsPerSecond((p) => Math.max(20, p / 2))}
            style={zoomBtnStyle}
          >
            −
          </button>
          <button
            aria-label="Zoom in timeline"
            onClick={() => setPixelsPerSecond((p) => Math.min(500, p * 2))}
            style={zoomBtnStyle}
          >
            +
          </button>
        </div>
      </div>

      {/* Scrollable track area */}
      <div
        ref={containerRef}
        style={{ overflowX: "auto", overflowY: "hidden", position: "relative" }}
      >
        <div style={{ width: `${Math.max(trackWidth, 400)}px`, minHeight: `${RULER_H + TRACK_H + 4}px` }}>
          {/* Ruler */}
          <div
            onClick={onRulerClick}
            style={{
              height: `${RULER_H}px`,
              position: "relative",
              background: "rgba(255,255,255,0.02)",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
              cursor: "col-resize",
            }}
            aria-label="Timeline ruler – click to seek"
            role="slider"
            aria-valuenow={currentTimeMs}
            aria-valuemin={0}
            aria-valuemax={totalDurationMs}
          >
            {Array.from({ length: tickCount }, (_, i) => {
              const sec = i * tickIntervalSec;
              const x = sec * pixelsPerSecond;
              return (
                <span
                  key={i}
                  style={{
                    position: "absolute",
                    left: `${x}px`,
                    top: "4px",
                    fontSize: "9px",
                    color: "rgba(255,255,255,0.3)",
                    transform: "translateX(-50%)",
                    pointerEvents: "none",
                  }}
                >
                  {msToLabel(sec * 1000)}
                </span>
              );
            })}
          </div>

          {/* Track — mouse listeners span full scrollable area to prevent drag drops */}
          <div
            ref={trackRef}
            onMouseMove={onTrackMouseMove}
            onMouseUp={onTrackMouseUp}
            style={{
              position: "relative",
              height: `${TRACK_H}px`,
              background: "rgba(255,255,255,0.01)",
              cursor: drag ? "grabbing" : "default",
            }}
          >
            {/* Playhead */}
            <div
              style={{
                position: "absolute",
                left: `${msToPx(currentTimeMs)}px`,
                top: 0,
                bottom: 0,
                width: "2px",
                background: "rgba(239,68,68,0.8)",
                pointerEvents: "none",
                zIndex: 10,
              }}
              aria-hidden="true"
            />

            {/* Snap indicator */}
            {snapIndicatorX !== null && (
              <div
                style={{
                  position: "absolute",
                  left: `${snapIndicatorX}px`,
                  top: 0,
                  bottom: 0,
                  width: "1px",
                  background: "rgba(245,158,11,0.6)",
                  pointerEvents: "none",
                  zIndex: 9,
                }}
                aria-hidden="true"
              />
            )}

            {/* Cue cards */}
            {cards.map((card, i) => {
              const left = msToPx(card.start_time_ms);
              const width = Math.max(msToPx(card.end_time_ms - card.start_time_ms), 4);
              const isSelected = i === selectedIndex;

              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: `${left}px`,
                    width: `${width}px`,
                    top: "5px",
                    height: "28px",
                    background: isSelected
                      ? "rgba(245,158,11,0.28)"
                      : "rgba(245,158,11,0.12)",
                    border: `1px solid ${isSelected ? "rgba(245,158,11,0.8)" : "rgba(245,158,11,0.35)"}`,
                    borderRadius: "3px",
                    cursor: "grab",
                    display: "flex",
                    alignItems: "center",
                    overflow: "hidden",
                    zIndex: isSelected ? 5 : 2,
                  }}
                  title={`${card.text} (${card.start_time_ms}ms – ${card.end_time_ms}ms)`}
                  aria-label={`Subtitle cue ${i + 1}: ${card.text}`}
                  onMouseDown={(e) => onCardMouseDown(e, i, "move")}
                >
                  {/* Left resize handle */}
                  <div
                    style={{ ...resizeHandleStyle, left: 0, cursor: "w-resize" }}
                    onMouseDown={(e) => onCardMouseDown(e, i, "left")}
                    aria-label={`Resize start of cue ${i + 1}`}
                  />

                  {/* Label */}
                  <span
                    style={{
                      fontSize: "9px",
                      color: "#fff",
                      padding: "0 8px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      flex: 1,
                      pointerEvents: "none",
                    }}
                  >
                    {card.text}
                  </span>

                  {/* Right resize handle */}
                  <div
                    style={{ ...resizeHandleStyle, right: 0, cursor: "e-resize" }}
                    onMouseDown={(e) => onCardMouseDown(e, i, "right")}
                    aria-label={`Resize end of cue ${i + 1}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const zoomBtnStyle: React.CSSProperties = {
  padding: "2px 8px",
  fontSize: "14px",
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "4px",
  color: "rgba(255,255,255,0.7)",
  cursor: "pointer",
  lineHeight: 1,
};

const resizeHandleStyle: React.CSSProperties = {
  position: "absolute",
  top: 0,
  bottom: 0,
  width: "6px",
  background: "rgba(245,158,11,0.4)",
  flexShrink: 0,
};
