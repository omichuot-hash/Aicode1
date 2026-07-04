"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";

export interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

export interface VideoTrackClip {
  id: string;
  start_time_ms: number;
  end_time_ms: number;
  prompt: string;
}

export interface AudioTrackClip {
  id: string;
  start_time_ms: number;
  end_time_ms: number;
  filename: string;
}

export interface SubtitleTimelineProps {
  cards: SubtitleCard[];
  currentTimeMs: number;
  totalDurationMs: number;
  selectedIndex: number | null;
  snapResolutionMs?: number;        // Default: 100ms
  videoClips?: VideoTrackClip[];
  audioTracks?: AudioTrackClip[];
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

function snapTo(value: number, resolution: number, enabled: boolean): number {
  if (!enabled || resolution <= 0) return value;
  return Math.round(value / resolution) * resolution;
}

function msToLabel(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const SubtitleTimeline: React.FC<SubtitleTimelineProps> = ({
  cards,
  currentTimeMs,
  totalDurationMs,
  selectedIndex,
  snapResolutionMs = 100,
  videoClips = [],
  audioTracks = [],
  onSeek,
  onCardChange,
  onSelectCard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pixelsPerSecond, setPixelsPerSecond] = useState(80);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapIndicatorX, setSnapIndicatorX] = useState<number | null>(null);

  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(800);

  const RULER_H = 22;
  const TRACK_H = 28;
  const TRACK_GAP = 6;
  const TOTAL_H = RULER_H + (TRACK_H + TRACK_GAP) * 3 + 10; // 134px height
  const HANDLE_W = 6;

  const totalDurationSec = Math.max(totalDurationMs / 1000, 1);
  const trackWidth = totalDurationSec * pixelsPerSecond;

  const pxToMs = useCallback((px: number) => (px / pixelsPerSecond) * 1000, [pixelsPerSecond]);
  const msToPx = useCallback((ms: number) => (ms / 1000) * pixelsPerSecond, [pixelsPerSecond]);

  // Handle container scrolling
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollLeft(e.currentTarget.scrollLeft);
  };

  // Monitor element size changes
  useEffect(() => {
    if (!containerRef.current) return;
    const obs = new ResizeObserver((entries) => {
      const w = entries[0].contentRect.width;
      if (w > 0) setViewportWidth(w);
    });
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // Keyboard snap bypass (Alt key)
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

  // Global mouse release cleanup
  useEffect(() => {
    const onGlobalMouseUp = () => {
      setDrag(null);
      setSnapIndicatorX(null);
    };
    window.addEventListener("mouseup", onGlobalMouseUp);
    return () => window.removeEventListener("mouseup", onGlobalMouseUp);
  }, []);

  // Auto-scroll timeline to follow playhead
  useEffect(() => {
    if (!containerRef.current) return;
    const playheadX = msToPx(currentTimeMs);
    const { scrollLeft: currentScroll, clientWidth } = containerRef.current;
    if (playheadX < currentScroll || playheadX > currentScroll + clientWidth) {
      containerRef.current.scrollLeft = Math.max(0, playheadX - clientWidth / 2);
    }
  }, [currentTimeMs, pixelsPerSecond, msToPx]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Support High-DPI screens
    const dpr = window.devicePixelRatio || 1;
    canvas.width = viewportWidth * dpr;
    canvas.height = TOTAL_H * dpr;
    ctx.scale(dpr, dpr);

    // Clear background
    ctx.fillStyle = "#1e1e24";
    ctx.fillRect(0, 0, viewportWidth, TOTAL_H);

    // 1. Draw Ruler Background
    ctx.fillStyle = "rgba(255, 255, 255, 0.02)";
    ctx.fillRect(0, 0, viewportWidth, RULER_H);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER_H);
    ctx.lineTo(viewportWidth, RULER_H);
    ctx.stroke();

    // 2. Draw Ruler Ticks
    const tickIntervalSec = pixelsPerSecond < 40 ? 5 : 1;
    const startSec = Math.floor(pxToMs(scrollLeft) / 1000);
    const endSec = Math.ceil(pxToMs(scrollLeft + viewportWidth) / 1000);

    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.font = "9px Inter, sans-serif";
    ctx.textAlign = "center";

    for (let sec = startSec; sec <= endSec; sec++) {
      if (sec % tickIntervalSec === 0) {
        const x = msToPx(sec * 1000) - scrollLeft;
        if (x >= 0 && x <= viewportWidth) {
          ctx.fillText(msToLabel(sec * 1000), x, 14);
          ctx.beginPath();
          ctx.moveTo(x, 18);
          ctx.lineTo(x, RULER_H);
          ctx.stroke();
        }
      }
    }

    // 3. Draw Track Lanes Background Guides
    ctx.fillStyle = "rgba(255,255,255,0.01)";
    for (let i = 0; i < 3; i++) {
      const laneY = RULER_H + 5 + (TRACK_H + TRACK_GAP) * i;
      ctx.fillRect(0, laneY, viewportWidth, TRACK_H);
      ctx.strokeStyle = "rgba(255,255,255,0.02)";
      ctx.strokeRect(0, laneY, viewportWidth, TRACK_H);
    }

    // 4. Draw Track 0: Subtitle Cards (Cues)
    cards.forEach((card, idx) => {
      const startX = msToPx(card.start_time_ms);
      const endX = msToPx(card.end_time_ms);
      const w = Math.max(endX - startX, 4);

      // Visibility bounds check
      if (startX + w < scrollLeft || startX > scrollLeft + viewportWidth) {
        return;
      }

      const x = startX - scrollLeft;
      const y = RULER_H + 5;
      const h = TRACK_H;
      const isSelected = idx === selectedIndex;

      // Card fill background (Yellow for subtitles)
      ctx.fillStyle = isSelected ? "rgba(245, 158, 11, 0.28)" : "rgba(245, 158, 11, 0.12)";
      ctx.fillRect(x, y, w, h);

      // Card border
      ctx.strokeStyle = isSelected ? "rgba(245, 158, 11, 0.85)" : "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      // Resize handles
      if (w > HANDLE_W * 2) {
        ctx.fillStyle = "rgba(245, 158, 11, 0.35)";
        ctx.fillRect(x, y, HANDLE_W, h); // Left
        ctx.fillRect(x + w - HANDLE_W, y, HANDLE_W, h); // Right
      }

      // Card Text
      ctx.fillStyle = "#ffffff";
      ctx.font = "10px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      
      const labelPadding = HANDLE_W + 4;
      const maxTextWidth = w - labelPadding * 2;
      
      if (maxTextWidth > 8) {
        let text = card.text;
        let textWidth = ctx.measureText(text).width;
        if (textWidth > maxTextWidth) {
          while (text.length > 0 && textWidth > maxTextWidth) {
            text = text.slice(0, -1);
            textWidth = ctx.measureText(text + "...").width;
          }
          text += "...";
        }
        ctx.fillText(text, x + labelPadding, y + h / 2);
      }
    });

    // 5. Draw Track 1: Video Clips (Blue blocks)
    videoClips.forEach((clip) => {
      const startX = msToPx(clip.start_time_ms);
      const endX = msToPx(clip.end_time_ms);
      const w = Math.max(endX - startX, 4);

      if (startX + w < scrollLeft || startX > scrollLeft + viewportWidth) {
        return;
      }

      const x = startX - scrollLeft;
      const y = RULER_H + 5 + (TRACK_H + TRACK_GAP) * 1;
      const h = TRACK_H;

      ctx.fillStyle = "rgba(59, 130, 246, 0.12)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(59, 130, 246, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = "#ffffff";
      ctx.font = "10px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      const text = `🎥 ${clip.prompt}`;
      const maxTextW = w - 12;
      if (maxTextW > 8) {
        let t = text;
        let tw = ctx.measureText(t).width;
        if (tw > maxTextW) {
          while (t.length > 0 && tw > maxTextW) {
            t = t.slice(0, -1);
            tw = ctx.measureText(t + "...").width;
          }
          t += "...";
        }
        ctx.fillText(t, x + 6, y + h / 2);
      }
    });

    // 6. Draw Track 2: Audio Tracks (Green blocks)
    audioTracks.forEach((track) => {
      const startX = msToPx(track.start_time_ms);
      const endX = msToPx(track.end_time_ms);
      const w = Math.max(endX - startX, 4);

      if (startX + w < scrollLeft || startX > scrollLeft + viewportWidth) {
        return;
      }

      const x = startX - scrollLeft;
      const y = RULER_H + 5 + (TRACK_H + TRACK_GAP) * 2;
      const h = TRACK_H;

      ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = "#ffffff";
      ctx.font = "10px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      const text = `🎙️ ${track.filename}`;
      const maxTextW = w - 12;
      if (maxTextW > 8) {
        let t = text;
        let tw = ctx.measureText(t).width;
        if (tw > maxTextW) {
          while (t.length > 0 && tw > maxTextW) {
            t = t.slice(0, -1);
            tw = ctx.measureText(t + "...").width;
          }
          t += "...";
        }
        ctx.fillText(t, x + 6, y + h / 2);
      }
    });

    // 7. Draw Snap Indicator
    if (snapIndicatorX !== null) {
      const snapX = snapIndicatorX - scrollLeft;
      if (snapX >= 0 && snapX <= viewportWidth) {
        ctx.strokeStyle = "rgba(245, 158, 11, 0.6)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(snapX, 0);
        ctx.lineTo(snapX, TOTAL_H);
        ctx.stroke();
        ctx.setLineDash([]); // Reset
      }
    }

    // 8. Draw Playhead
    const playheadX = msToPx(currentTimeMs) - scrollLeft;
    if (playheadX >= 0 && playheadX <= viewportWidth) {
      ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, TOTAL_H);
      ctx.stroke();
    }
  }, [cards, videoClips, audioTracks, currentTimeMs, totalDurationMs, selectedIndex, pixelsPerSecond, scrollLeft, viewportWidth, snapIndicatorX, msToPx, pxToMs]);

  // Determine cursor based on coordinates
  const getMouseLocation = (clientX: number, clientY: number) => {
    if (!containerRef.current) return { handle: "none", index: -1 };
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left + scrollLeft;
    const y = clientY - rect.top;

    if (y <= RULER_H) {
      return { handle: "ruler", index: -1 };
    }

    // Check Track 0 (Subtitles) lane boundaries for edit dragging actions
    if (y >= RULER_H + 5 && y <= RULER_H + 5 + TRACK_H) {
      for (let idx = 0; idx < cards.length; idx++) {
        const card = cards[idx];
        const left = msToPx(card.start_time_ms);
        const right = msToPx(card.end_time_ms);
        if (x >= left && x <= right) {
          if (x <= left + HANDLE_W) return { handle: "left", index: idx };
          if (x >= right - HANDLE_W) return { handle: "right", index: idx };
          return { handle: "move", index: idx };
        }
      }
    }

    return { handle: "none", index: -1 };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const loc = getMouseLocation(e.clientX, e.clientY);
    if (loc.handle === "ruler") {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left + scrollLeft;
      onSeek(Math.max(0, Math.round(pxToMs(clickX))));
    } else if (loc.handle !== "none" && loc.index !== -1) {
      onSelectCard(loc.index);
      setDrag({
        index: loc.index,
        handle: loc.handle as "move" | "left" | "right",
        startX: e.clientX,
        origStart: cards[loc.index].start_time_ms,
        origEnd: cards[loc.index].end_time_ms,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (drag) {
      const deltaX = e.clientX - drag.startX;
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

      setSnapIndicatorX(snapEnabled ? msToPx(drag.handle === "right" ? newEnd : newStart) : null);
      onCardChange(drag.index, Math.round(newStart), Math.round(newEnd));
    } else {
      // Set hovering cursors
      const loc = getMouseLocation(e.clientX, e.clientY);
      if (loc.handle === "ruler") {
        canvas.style.cursor = "col-resize";
      } else if (loc.handle === "left") {
        canvas.style.cursor = "w-resize";
      } else if (loc.handle === "right") {
        canvas.style.cursor = "e-resize";
      } else if (loc.handle === "move") {
        canvas.style.cursor = "grab";
      } else {
        canvas.style.cursor = "default";
      }
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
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
          MULTITRACK TIMELINE SEQUENCER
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
        onScroll={handleScroll}
        style={{ overflowX: "auto", overflowY: "hidden", position: "relative" }}
      >
        <div style={{ width: `${Math.max(trackWidth, viewportWidth)}px`, height: `${TOTAL_H}px`, position: "relative" }}>
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            style={{
              position: "absolute",
              left: `${scrollLeft}px`,
              top: 0,
              width: `${viewportWidth}px`,
              height: `${TOTAL_H}px`,
              display: "block",
            }}
          />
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
