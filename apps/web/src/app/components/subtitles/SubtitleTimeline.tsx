"use client";

import React from "react";

interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

interface SubtitleTimelineProps {
  cards: SubtitleCard[];
  onSelectCard?: (index: number) => void;
}

export const SubtitleTimeline: React.FC<SubtitleTimelineProps> = ({ cards, onSelectCard }) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", background: "rgba(0,0,0,0.3)", padding: "12px", borderRadius: "8px", border: "1px solid var(--glass-border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{ width: "80px", fontSize: "11px", color: "var(--text-secondary)", fontWeight: "600" }}>SUBTITLES</div>
        <div style={{ flex: 1, background: "rgba(255,255,255,0.01)", height: "38px", border: "1px solid rgba(255,255,255,0.04)", borderRadius: "4px", position: "relative", overflow: "hidden" }}>
          {cards.map((card, i) => {
            // Map timestamps (ms) to percentage offsets (assuming 10s max duration mock)
            const maxDuration = 10000;
            const leftPct = Math.min((card.start_time_ms / maxDuration) * 100, 95);
            const widthPct = Math.min(((card.end_time_ms - card.start_time_ms) / maxDuration) * 100, 95 - leftPct);
            
            return (
              <div
                key={i}
                onClick={() => onSelectCard && onSelectCard(i)}
                style={{
                  position: "absolute",
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  height: "26px",
                  top: "5px",
                  background: "rgba(245,158,11,0.15)",
                  border: "1px solid var(--accent-warning)",
                  borderRadius: "3px",
                  fontSize: "9px",
                  padding: "4px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  color: "#fff"
                }}
                title={card.text}
              >
                "{card.text}"
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "var(--text-muted)", paddingLeft: "92px" }}>
        <span>00:00:00</span>
        <span>00:00:02</span>
        <span>00:00:04</span>
        <span>00:00:06</span>
        <span>00:00:08</span>
        <span>00:00:10</span>
      </div>
    </div>
  );
};
