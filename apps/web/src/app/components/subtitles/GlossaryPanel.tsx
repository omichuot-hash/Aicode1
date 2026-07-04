"use client";

import React, { useState, useEffect, useCallback } from "react";

interface GlossaryPanelProps {
  subtitleId: string | null;
  sourceLang?: string;
  targetLang?: string;
}

export const GlossaryPanel: React.FC<GlossaryPanelProps> = ({
  subtitleId,
  sourceLang = "en",
  targetLang = "es",
}) => {
  const [terms, setTerms] = useState<Record<string, string>>({});
  const [newSource, setNewSource] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchGlossary = useCallback(async () => {
    if (!subtitleId) return;
    try {
      const res = await fetch(
        `/api/v1/subtitles/${subtitleId}/glossary?source_lang=${sourceLang}&target_lang=${targetLang}`,
        { credentials: "include" }
      );
      if (res.ok) {
        const data = await res.json();
        setTerms(data.terms || {});
      }
    } catch {
      setError("Failed to load glossary terms.");
    }
  }, [subtitleId, sourceLang, targetLang]);

  useEffect(() => {
    fetchGlossary();
  }, [fetchGlossary]);

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!subtitleId) {
      setError("No active subtitle track loaded.");
      return;
    }
    if (!newSource.trim() || !newTarget.trim()) {
      setError("Term fields cannot be empty.");
      return;
    }

    try {
      const res = await fetch(`/api/v1/subtitles/${subtitleId}/glossary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          source_term: newSource.trim(),
          target_term: newTarget.trim(),
          source_lang: sourceLang,
          target_lang: targetLang,
        }),
      });

      if (res.ok) {
        setSuccess("Term mapping successfully added!");
        setNewSource("");
        setNewTarget("");
        fetchGlossary();
      } else {
        const data = await res.json();
        setError(data.detail || "Failed to add term mapping.");
      }
    } catch {
      setError("Network error. Please try again.");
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
      }}
    >
      <h4 style={{ fontSize: "13px", fontWeight: "600", margin: 0, color: "#fff" }}>
        Glossary & Term Locks
      </h4>
      <p style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.4)", margin: 0 }}>
        Lock translation mappings for specific words or entities (e.g. character names).
      </p>

      {/* Add form */}
      <form onSubmit={handleAddTerm} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            className="glass-input"
            style={{ flex: 1, padding: "5px 8px", fontSize: "11px", background: "rgba(0,0,0,0.2)" }}
            placeholder="Source word (e.g. Commander)"
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            aria-label="Glossary source word"
          />
          <span style={{ display: "flex", alignItems: "center", color: "rgba(255,255,255,0.3)" }}>→</span>
          <input
            className="glass-input"
            style={{ flex: 1, padding: "5px 8px", fontSize: "11px", background: "rgba(0,0,0,0.2)" }}
            placeholder="Target word (e.g. Comandante)"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            aria-label="Glossary target word"
          />
        </div>
        <button
          type="submit"
          className="glass-btn"
          style={{ padding: "4px 8px", fontSize: "11px", width: "fit-content" }}
          aria-label="Add glossary term mapping"
        >
          Add Term Mapping
        </button>
      </form>

      {/* Feedbacks */}
      {error && <span style={{ color: "rgba(239, 68, 68, 0.8)", fontSize: "10px" }} role="alert">{error}</span>}
      {success && <span style={{ color: "rgba(34, 197, 94, 0.8)", fontSize: "10px" }} role="status">{success}</span>}

      {/* Active terms list */}
      <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "10px", marginTop: "4px" }}>
        <span style={{ fontSize: "10px", fontWeight: "600", color: "rgba(255, 255, 255, 0.3)" }}>
          ACTIVE TERM LOCKS ({Object.keys(terms).length})
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            marginTop: "8px",
            maxHeight: "100px",
            overflowY: "auto",
          }}
        >
          {Object.keys(terms).map((key) => (
            <div
              key={key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "4px 8px",
                background: "rgba(255,255,255,0.01)",
                border: "1px solid rgba(255,255,255,0.03)",
                borderRadius: "4px",
                fontSize: "11px",
              }}
            >
              <span style={{ color: "rgba(255, 255, 255, 0.65)" }}>{key}</span>
              <span style={{ color: "rgba(255, 255, 255, 0.3)" }}>→</span>
              <span style={{ color: "rgba(245, 158, 11, 0.85)" }}>{terms[key]}</span>
            </div>
          ))}
          {Object.keys(terms).length === 0 && (
            <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.2)", fontStyle: "italic" }}>
              No term locks defined.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
