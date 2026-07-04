"use client";

import React, { useState } from "react";

interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

interface SubtitleEditorProps {
  cards: SubtitleCard[];
  onSave: (cards: SubtitleCard[]) => void;
  onUpdateCards: (cards: SubtitleCard[]) => void;
}

export const SubtitleEditor: React.FC<SubtitleEditorProps> = ({ cards, onSave, onUpdateCards }) => {
  const [error, setError] = useState("");

  const handleFieldChange = (index: number, field: keyof SubtitleCard, value: string | number) => {
    setError("");
    const updated = [...cards];
    updated[index] = {
      ...updated[index],
      [field]: value
    };
    onUpdateCards(updated);
  };

  const handleAddCard = () => {
    setError("");
    const lastCard = cards[cards.length - 1];
    const start = lastCard ? lastCard.end_time_ms + 500 : 0;
    const end = start + 2000;
    
    onUpdateCards([...cards, { start_time_ms: start, end_time_ms: end, text: "New subtitle line..." }]);
  };

  const handleDeleteCard = (index: number) => {
    setError("");
    const updated = [...cards];
    updated.splice(index, 1);
    onUpdateCards(updated);
  };

  const handleValidateAndSave = () => {
    setError("");
    // Check timing monotonicity
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (card.start_time_ms > card.end_time_ms) {
        setError(`Error at row ${i + 1}: Start time cannot exceed end time.`);
        return;
      }
    }
    onSave(cards);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h4 style={{ fontSize: "14px", fontWeight: "600" }}>Manage Timing Cards</h4>
        <button onClick={handleAddCard} className="glass-btn" style={{ padding: "4px 10px", fontSize: "11px" }}>+ Add Card</button>
      </div>

      {error && <p style={{ color: "var(--accent-error)", fontSize: "11px", margin: "0" }}>{error}</p>}

      <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "280px", overflowY: "auto", paddingRight: "4px" }}>
        {cards.map((card, i) => (
          <div key={i} style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <input
              type="number"
              className="glass-input"
              style={{ width: "80px", padding: "6px", fontSize: "12px" }}
              value={card.start_time_ms}
              onChange={(e) => handleFieldChange(i, "start_time_ms", parseInt(e.target.value) || 0)}
              placeholder="Start ms"
            />
            <span style={{ color: "var(--text-muted)", fontSize: "11px" }}>to</span>
            <input
              type="number"
              className="glass-input"
              style={{ width: "80px", padding: "6px", fontSize: "12px" }}
              value={card.end_time_ms}
              onChange={(e) => handleFieldChange(i, "end_time_ms", parseInt(e.target.value) || 0)}
              placeholder="End ms"
            />
            <input
              type="text"
              className="glass-input"
              style={{ flex: 1, padding: "6px", fontSize: "12px" }}
              value={card.text}
              onChange={(e) => handleFieldChange(i, "text", e.target.value)}
              placeholder="Subtitles text"
            />
            <button
              onClick={() => handleDeleteCard(i)}
              className="glass-btn"
              style={{ padding: "6px", background: "rgba(239,68,68,0.15)", border: "1px solid var(--accent-error)", color: "var(--accent-error)" }}
            >
              ✕
            </button>
          </div>
        ))}
        {cards.length === 0 && <p style={{ color: "var(--text-muted)", fontSize: "12px", textAlign: "center", padding: "20px" }}>No timed cards loaded.</p>}
      </div>

      <button onClick={handleValidateAndSave} className="glass-btn" style={{ padding: "8px", fontSize: "12px" }}>Save Timeline Changes</button>
    </div>
  );
};
