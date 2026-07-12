"use client";

import React, { useState, useEffect } from "react";

interface CharacterOption {
  id: string;
  name: string;
}

interface SpeakerMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  speakers: string[];
  characters: CharacterOption[];
  onSave: (mapping: Record<string, string>, colors: Record<string, string>) => void;
  initialMapping?: Record<string, string>;
  initialColors?: Record<string, string>;
}

const DEFAULT_COLORS = [
  "#f59e0b", // Orange-Amber
  "#10b981", // Emerald
  "#3b82f6", // Blue
  "#ec4899", // Pink
  "#8b5cf6", // Violet
  "#ef4444", // Red
  "#06b6d4", // Cyan
  "#14b8a6", // Teal
];

export const SpeakerMapModal: React.FC<SpeakerMapModalProps> = ({
  isOpen,
  onClose,
  speakers,
  characters,
  onSave,
  initialMapping = {},
  initialColors = {},
}) => {
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>(initialMapping);
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>(initialColors);

  // Sync state with props when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedMap(initialMapping);
      
      const newColors = { ...initialColors };
      speakers.forEach((spk, idx) => {
        if (!newColors[spk]) {
          newColors[spk] = DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
        }
      });
      setSelectedColors(newColors);
    }
  }, [isOpen, speakers, initialMapping, initialColors]);

  if (!isOpen) return null;

  const handleCharChange = (speaker: string, charId: string) => {
    setSelectedMap((prev) => ({
      ...prev,
      [speaker]: charId,
    }));
  };

  const handleColorChange = (speaker: string, color: string) => {
    setSelectedColors((prev) => ({
      ...prev,
      [speaker]: color,
    }));
  };

  const handleSave = () => {
    onSave(selectedMap, selectedColors);
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="speaker-modal-title"
    >
      <div
        className="glass-card"
        style={{
          width: "520px",
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          background: "rgba(30, 30, 36, 0.9)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 id="speaker-modal-title" style={{ fontSize: "16px", fontWeight: "600", margin: 0, color: "#fff" }}>
            Assign Speaker Mappings & Colors
          </h3>
          <button
            onClick={onClose}
            className="glass-btn"
            style={{ padding: "4px 8px", fontSize: "11px" }}
            aria-label="Close speaker assignment dialog"
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.45)", margin: 0 }}>
          Map detected audio speaker voices to character casting profiles and assign distinct colors to organize timing tracks.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px", margin: "8px 0", maxHeight: "240px", overflowY: "auto" }}>
          {speakers.map((spk) => (
            <div
              key={spk}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.04)",
                borderRadius: "6px",
                gap: "8px"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <input
                  type="color"
                  value={selectedColors[spk] || "#ffffff"}
                  onChange={(e) => handleColorChange(spk, e.target.value)}
                  style={{
                    width: "28px",
                    height: "28px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    borderRadius: "4px",
                    padding: 0
                  }}
                  aria-label={`Color mapping picker for ${spk}`}
                />
                <span style={{ fontSize: "12px", fontWeight: "600", color: selectedColors[spk] || "#fff" }}>
                  🎙️ {spk}
                </span>
              </div>

              <select
                className="glass-input"
                style={{ width: "200px", padding: "5px", fontSize: "12px", background: "#1a1a24" }}
                value={selectedMap[spk] || ""}
                onChange={(e) => handleCharChange(spk, e.target.value)}
                aria-label={`Character mapping for ${spk}`}
              >
                <option value="">Unassigned (None)</option>
                {characters.map((char) => (
                  <option key={char.id} value={char.id}>
                    {char.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
          {speakers.length === 0 && (
            <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.2)", textAlign: "center", padding: "20px" }}>
              No speakers detected yet. Trigger diarization first.
            </span>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
          <button
            onClick={onClose}
            className="glass-btn glass-btn-secondary"
            style={{ padding: "8px 16px", fontSize: "12px" }}
            aria-label="Cancel assignment"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={speakers.length === 0}
            className="glass-btn"
            style={{ padding: "8px 16px", fontSize: "12px" }}
            aria-label="Apply speaker assignments and color maps"
          >
            Save Cast Assignments
          </button>
        </div>
      </div>
    </div>
  );
};
