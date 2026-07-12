"use client";

import React, { useEffect, useState } from "react";
import { api } from "../../auth-context";

interface QCWarnItem {
  cue_index: number;
  rule_type: string;
  message: string;
  severity: string;
  suggestions: string[];
}

interface QCDashboardProps {
  subtitleId: string | null;
  onSelectCue: (index: number) => void;
  onApplySplit: (index: number, text: string) => void;
  onClose: () => void;
}

export const QCDashboard: React.FC<QCDashboardProps> = ({
  subtitleId,
  onSelectCue,
  onApplySplit,
  onClose,
}) => {
  const [warnings, setWarnings] = useState<QCWarnItem[]>([]);
  const [score, setScore] = useState<number>(100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const runQCAudit = async () => {
    if (!subtitleId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/subtitles/${subtitleId}/qc`);
      setWarnings(res.data.warnings_list || []);
      setScore(res.data.translation_quality_score ?? 100);
    } catch (err: any) {
      setError("Failed to run timing and consistency audit checks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runQCAudit();
  }, [subtitleId]);

  return (
    <div
      className="glass-card"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        height: "100%",
        background: "rgba(22, 22, 29, 0.95)",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: "8px",
        padding: "20px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ fontSize: "14px", fontWeight: "600", margin: 0, color: "#fff" }}>
          Subtitle Quality Control (QC)
        </h3>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            onClick={runQCAudit}
            disabled={loading}
            className="glass-btn"
            style={{ padding: "4px 8px", fontSize: "10px" }}
            aria-label="Refresh quality checks"
          >
            {loading ? "Scanning..." : "Sync Scan"}
          </button>
          <button
            onClick={onClose}
            className="glass-btn"
            style={{ padding: "4px 8px", fontSize: "10px" }}
            aria-label="Close QC panel"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Quality Score gauge */}
      <div
        style={{
          background: "rgba(255, 255, 255, 0.02)",
          border: "1px solid rgba(255, 255, 255, 0.04)",
          borderRadius: "6px",
          padding: "12px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <span style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.45)" }}>
          Translation & Consistency Score
        </span>
        <div
          style={{
            fontSize: "24px",
            fontWeight: "700",
            color: score > 90 ? "#34d399" : score > 75 ? "#fbbf24" : "#f87171",
          }}
        >
          {score.toFixed(1)}%
        </div>
        <div
          style={{
            width: "100%",
            height: "4px",
            background: "rgba(255, 255, 255, 0.05)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${score}%`,
              height: "100%",
              background: score > 90 ? "#10b981" : score > 75 ? "#f59e0b" : "#ef4444",
            }}
          />
        </div>
      </div>

      {error && (
        <p style={{ color: "var(--accent-error)", fontSize: "11px", margin: 0 }} role="alert">
          {error}
        </p>
      )}

      {/* Warnings listing */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          overflowY: "auto",
          flex: 1,
          maxHeight: "360px",
        }}
      >
        {warnings.map((warn, index) => {
          const isError = warn.severity === "error";
          return (
            <div
              key={index}
              onDoubleClick={() => onSelectCue(warn.cue_index)}
              style={{
                background: "rgba(255,255,255,0.01)",
                borderLeft: isError ? "3px solid #ef4444" : "3px solid #f59e0b",
                border: "1px solid rgba(255,255,255,0.04)",
                padding: "10px",
                borderRadius: "4px",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
              title="Double click to scroll and jump to this Timing Cue"
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: "600",
                    background: isError ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                    color: isError ? "#f87171" : "#fbbf24",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }}
                >
                  Cue #{warn.cue_index + 1}
                </span>
                <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.25)" }}>
                  {warn.rule_type.toUpperCase()}
                </span>
              </div>
              <p style={{ fontSize: "12px", margin: 0, color: "rgba(255,255,255,0.85)" }}>
                {warn.message}
              </p>

              {warn.suggestions.map((sug, sIdx) => {
                const canSplit = warn.rule_type === "line_length_excess" && sug.startsWith("Split line:");
                const suggestedText = canSplit ? sug.split("'")[1] : "";
                
                return (
                  <div
                    key={sIdx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "rgba(255,255,255,0.02)",
                      padding: "4px 8px",
                      borderRadius: "3px",
                      marginTop: "4px",
                    }}
                  >
                    <span style={{ fontSize: "11px", color: "var(--accent-primary)" }}>
                      💡 {sug}
                    </span>
                    {canSplit && suggestedText && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onApplySplit(warn.cue_index, suggestedText);
                          // Re-audit after splitting
                          setTimeout(runQCAudit, 150);
                        }}
                        className="glass-btn"
                        style={{
                          padding: "2px 6px",
                          fontSize: "9px",
                          color: "var(--accent-success)",
                          border: "1px solid var(--accent-success)",
                        }}
                      >
                        Split Line
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}

        {!loading && warnings.length === 0 && (
          <div
            style={{
              padding: "40px",
              textAlign: "center",
              color: "rgba(255,255,255,0.25)",
              fontSize: "12px",
            }}
          >
            ✓ Zero quality warnings found. Good work!
          </div>
        )}
      </div>
    </div>
  );
};
