"use client";

import React, { useState } from "react";

interface CharacterOption {
  id: string;
  name: string;
}

interface SpeakerMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  speakers: string[];
  characters: CharacterOption[];
  onSave: (mapping: Record<string, string>) => void;
}

export const SpeakerMapModal: React.FC<SpeakerMapModalProps> = ({
  isOpen,
  onClose,
  speakers,
  characters,
  onSave,
}) => {
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const handleChange = (speaker: string, charId: string) => {
    setSelectedMap((prev) => ({
      ...prev,
      [speaker]: charId,
    }));
  };

  const handleSave = () => {
    onSave(selectedMap);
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
          width: "480px",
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
            Assign Speaker Mappings (Diarization)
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
          Automatically map speaker voices identified in audio tracks to your cast character IDs.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px", margin: "8px 0" }}>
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
              }}
            >
              <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--accent-primary)" }}>
                🎙️ {spk}
              </span>
              <select
                className="glass-input"
                style={{ width: "200px", padding: "5px", fontSize: "12px", background: "#1a1a24" }}
                value={selectedMap[spk] || ""}
                onChange={(e) => handleChange(spk, e.target.value)}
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
            aria-label="Apply speaker assignments"
          >
            Save Cast Assignments
          </button>
        </div>
      </div>
    </div>
  );
};
