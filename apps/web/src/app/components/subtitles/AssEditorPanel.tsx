"use client";

import React, { useState } from "react";

interface AssEditorPanelProps {
  subtitleId: string | null;
}

export const AssEditorPanel: React.FC<AssEditorPanelProps> = ({ subtitleId }) => {
  const [fontName, setFontName] = useState("Arial");
  const [fontSize, setFontSize] = useState(48);
  const [primaryColor, setPrimaryColor] = useState("&H00FFFFFF"); // White
  const [outlineColor, setOutlineColor] = useState("&H00000000"); // Black
  const [marginV, setMarginV] = useState(30);
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (!subtitleId) return;
    setIsExporting(true);
    try {
      const url = `/api/v1/subtitles/${subtitleId}/export?format=ass` +
        `&font_name=${encodeURIComponent(fontName)}` +
        `&font_size=${fontSize}` +
        `&primary_color=${encodeURIComponent(primaryColor)}` +
        `&outline_color=${encodeURIComponent(outlineColor)}` +
        `&margin_v=${marginV}`;

      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Export request failed");
      const blob = await res.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `subtitles_${subtitleId}.ass`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("ASS export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        background: "rgba(255, 255, 255, 0.02)",
        border: "1px solid rgba(255, 255, 255, 0.06)",
        borderRadius: "8px",
        padding: "16px",
        marginTop: "12px",
      }}
    >
      <h4 style={{ fontSize: "13px", fontWeight: "600", margin: 0, color: "#fff" }}>
        ASS Subtitle Styling & Karaoke Console
      </h4>
      <p style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.4)", margin: 0 }}>
        Customize visual layout overrides (fonts, sizes, margins) and burn ASS styled subtitle files.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        {/* Font Family selector */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }} htmlFor="ass-font-name">Font Family</label>
          <select
            id="ass-font-name"
            className="glass-input"
            style={{ width: "100%", padding: "5px 6px", fontSize: "11px", background: "#18181b", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" }}
            value={fontName}
            onChange={(e) => setFontName(e.target.value)}
          >
            <option value="Arial">Arial (Standard)</option>
            <option value="Inter">Inter (Sleek)</option>
            <option value="Futura">Futura (Modern)</option>
            <option value="Courier New">Courier (Monospace)</option>
          </select>
        </div>

        {/* Font Size input */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }} htmlFor="ass-font-size">Font Size (px)</label>
          <input
            id="ass-font-size"
            type="number"
            className="glass-input"
            style={{ width: "100%", padding: "5px 6px", fontSize: "11px", background: "#18181b" }}
            value={fontSize}
            min={12}
            max={144}
            onChange={(e) => setFontSize(parseInt(e.target.value) || 48)}
          />
        </div>

        {/* Primary Color select */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }} htmlFor="ass-primary-color">Font Color (Primary)</label>
          <select
            id="ass-primary-color"
            className="glass-input"
            style={{ width: "100%", padding: "5px 6px", fontSize: "11px", background: "#18181b", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" }}
            value={primaryColor}
            onChange={(e) => setPrimaryColor(e.target.value)}
          >
            <option value="&H00FFFFFF">White</option>
            <option value="&H0000FFFF">Yellow</option>
            <option value="&H00FFFF00">Cyan</option>
            <option value="&H0000FF00">Green</option>
            <option value="&H000000FF">Red</option>
          </select>
        </div>

        {/* Outline Color select */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }} htmlFor="ass-outline-color">Outline Color</label>
          <select
            id="ass-outline-color"
            className="glass-input"
            style={{ width: "100%", padding: "5px 6px", fontSize: "11px", background: "#18181b", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" }}
            value={outlineColor}
            onChange={(e) => setOutlineColor(e.target.value)}
          >
            <option value="&H00000000">Black</option>
            <option value="&H00FF0000">Blue</option>
            <option value="&H00808080">Grey</option>
          </select>
        </div>

        {/* Vertical Margin slider */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", gridColumn: "span 2" }}>
          <label style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)", display: "flex", justifyContent: "space-between" }} htmlFor="ass-margin-v">
            <span>Vertical Margin</span>
            <span>{marginV}px</span>
          </label>
          <input
            id="ass-margin-v"
            type="range"
            min={10}
            max={120}
            step={5}
            style={{ accentColor: "rgba(245, 158, 11, 0.8)" }}
            value={marginV}
            onChange={(e) => setMarginV(parseInt(e.target.value))}
          />
        </div>
      </div>

      <button
        onClick={handleExport}
        disabled={isExporting || !subtitleId}
        className="glass-btn"
        style={{
          padding: "6px 12px",
          fontSize: "11px",
          width: "fit-content",
          background: "rgba(245, 158, 11, 0.15)",
          border: "1px solid rgba(245, 158, 11, 0.4)",
          color: "rgba(245, 158, 11, 0.9)",
          cursor: isExporting ? "not-allowed" : "pointer"
        }}
        aria-label="Export ASS subtitle file with custom styling"
      >
        {isExporting ? "Exporting..." : "Export Styled ASS Subtitles"}
      </button>
    </div>
  );
};
