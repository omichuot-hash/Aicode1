"use client";

import React, { useEffect, useState, useRef } from "react";
import { api } from "../../auth-context";

interface Screenplay {
  id: string;
  project_id: string;
  fountain_content: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface ScreenplayVersion {
  version: number;
  description?: string;
  created_at: string;
}

interface ScreenplayComment {
  id: string;
  screenplay_id: string;
  user_id: string;
  line_number: number;
  comment_text: string;
  created_at: string;
}

interface ScreenplayEditorProps {
  projectId: string | null;
}

export const ScreenplayEditor: React.FC<ScreenplayEditorProps> = ({ projectId }) => {
  const [screenplay, setScreenplay] = useState<Screenplay | null>(null);
  const [content, setContent] = useState("");
  const [versions, setVersions] = useState<ScreenplayVersion[]>([]);
  const [comments, setComments] = useState<ScreenplayComment[]>([]);
  const [outline, setOutline] = useState<string[]>([]);

  // Editing state
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Draft synched");
  const [selectedText, setSelectedText] = useState("");
  const [aiResult, setAiResult] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Committing description
  const [commitDesc, setCommitDesc] = useState("Incremental backup");

  // Comment input
  const [commentLine, setCommentLine] = useState<number>(3);
  const [commentText, setCommentText] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const fetchScreenplayData = async () => {
    if (!projectId) return;
    try {
      const res = await api.get(`/projects/${projectId}/screenplay`);
      setScreenplay(res.data);
      setContent(res.data.fountain_content || "");
      updateOutline(res.data.fountain_content || "");
      fetchHistoryAndComments(res.data.id);
    } catch (err) {
      // Handle fallback errors
    }
  };

  const fetchHistoryAndComments = async (screenplayId: string) => {
    try {
      const resVersions = await api.get(`/screenplays/${screenplayId}/versions`);
      setVersions(resVersions.data || []);
      const resComments = await api.get(`/screenplays/${screenplayId}/comments`);
      setComments(resComments.data || []);
    } catch (err) {
      // Quietly continue
    }
  };

  useEffect(() => {
    fetchScreenplayData();
  }, [projectId]);

  // Real-time Fountain Scene outline parser
  const updateOutline = (text: string) => {
    const lines = text.split("\n");
    const headers: string[] = [];
    lines.forEach((line) => {
      const trimmed = line.trim().toUpperCase();
      if (trimmed.startsWith("INT.") || trimmed.startsWith("EXT.")) {
        headers.push(line.trim());
      }
    });
    setOutline(headers);
  };

  // Debounced auto-save simulator
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    updateOutline(val);
    setSaveStatus("Changes pending...");

    // Simulate auto save debouncing indicator
    setIsSaving(true);
    const timer = setTimeout(async () => {
      if (screenplay) {
        try {
          await api.post(`/screenplays/${screenplay.id}/save`, {
            fountain_content: val,
            version_description: "Auto-saved backup",
          });
          setSaveStatus("Auto-saved!");
        } catch (err) {
          setSaveStatus("Autosave error.");
        } finally {
          setIsSaving(false);
        }
      }
    }, 1500);

    return () => clearTimeout(timer);
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenplay) return;
    setIsSaving(true);
    setSaveStatus("Saving version...");
    try {
      const res = await api.post(`/screenplays/${screenplay.id}/save`, {
        fountain_content: content,
        version_description: commitDesc || "Manual checkpoint save",
      });
      setScreenplay(res.data);
      setSaveStatus("Checkpoint committed!");
      fetchHistoryAndComments(screenplay.id);
      setCommitDesc("Incremental backup");
    } catch (err) {
      setSaveStatus("Commit failed.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleTextSelection = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end) {
        setSelectedText(content.substring(start, end));
      }
    }
  };

  const handleAIAction = async (action: "rewrite" | "expand" | "shorten" | "tone_adjustment") => {
    if (!screenplay || !selectedText.trim()) return;
    setIsAiLoading(true);
    setAiResult("");
    try {
      const res = await api.post(`/screenplays/${screenplay.id}/ai-action`, {
        action,
        target_text: selectedText,
        tone_profile: "sci-fi tension",
      });
      setAiResult(res.data.suggested_text);
    } catch (err) {
      setAiResult("AI suggestion engine currently unreachable.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleApplyAiRewrite = () => {
    if (textareaRef.current && aiResult) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      const updated = content.substring(0, start) + aiResult + content.substring(end);
      setContent(updated);
      updateOutline(updated);
      setAiResult("");
      setSelectedText("");
      // Autosave updated buffer
      if (screenplay) {
        api.post(`/screenplays/${screenplay.id}/save`, {
          fountain_content: updated,
          version_description: "Applied AI suggestion rewriting",
        });
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenplay || !commentText.trim()) return;
    try {
      await api.post(`/screenplays/${screenplay.id}/comments`, {
        line_number: commentLine,
        comment_text: commentText,
      });
      setCommentText("");
      fetchHistoryAndComments(screenplay.id);
    } catch (err) {
      // Handle error states
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "250px 1fr 300px", gap: "20px", height: "100%" }}>
      
      {/* 1. Left Outline Sidebar */}
      <div
        className="glass-card"
        style={{
          background: "rgba(22, 22, 29, 0.95)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "8px",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <h4 style={{ fontSize: "13px", fontWeight: "600", margin: 0, color: "#fff" }}>
          Fountain Script Outline
        </h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", overflowY: "auto", maxHeight: "400px" }}>
          {outline.map((header, idx) => (
            <button
              key={idx}
              className="glass-btn glass-btn-secondary"
              style={{
                fontSize: "11px",
                textAlign: "left",
                padding: "8px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title="Click to seek text header"
            >
              🎬 {header}
            </button>
          ))}
          {outline.length === 0 && (
            <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)", textAlign: "center", padding: "20px 0" }}>
              Empty outline. Use INT./EXT. headers.
            </span>
          )}
        </div>
      </div>

      {/* 2. Center Script Canvas */}
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        
        {/* Editor Info Toolbar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "rgba(255, 255, 255, 0.02)",
            border: "1px solid rgba(255, 255, 255, 0.04)",
            padding: "8px 16px",
            borderRadius: "6px",
          }}
        >
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <span style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.4)" }}>Status:</span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                color: saveStatus.includes("Auto-saved") ? "#34d399" : "#fbbf24",
              }}
            >
              {saveStatus}
            </span>
          </div>
          {screenplay && (
            <span style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.4)" }}>
              Active Version: v{screenplay.version}
            </span>
          )}
        </div>

        {/* Script Editor Area */}
        <div style={{ position: "relative", flex: 1 }}>
          <textarea
            ref={textareaRef}
            className="glass-input"
            rows={18}
            value={content}
            onChange={handleContentChange}
            onMouseUp={handleTextSelection}
            onKeyUp={handleTextSelection}
            placeholder="Type your screenplay here using Fountain format..."
            style={{
              fontFamily: "Courier New, Courier, monospace",
              fontSize: "14px",
              lineHeight: "1.6",
              letterSpacing: "0.02em",
              background: "#16161d",
              color: "#f5f5f7",
              padding: "20px",
              resize: "none",
            }}
          />
        </div>

        {/* AI Selection Rewrite Widget */}
        {selectedText && (
          <div
            className="glass-card animate-fade-in"
            style={{
              padding: "12px",
              border: "1px solid var(--accent-primary)",
              background: "rgba(0, 136, 255, 0.04)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "11px", color: "var(--accent-primary)", fontWeight: "600" }}>
                AI Rewrite Panel for selected text
              </span>
              <button
                onClick={() => setSelectedText("")}
                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", fontSize: "11px" }}
              >
                ✕ Close
              </button>
            </div>
            <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.6)", margin: 0, fontStyle: "italic" }}>
              "{selectedText}"
            </p>

            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={() => handleAIAction("rewrite")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>
                Rewrite
              </button>
              <button onClick={() => handleAIAction("expand")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>
                Expand Description
              </button>
              <button onClick={() => handleAIAction("shorten")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>
                Shorten
              </button>
              <button onClick={() => handleAIAction("tone_adjustment")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>
                Adjust Tone
              </button>
            </div>

            {isAiLoading && <div style={{ fontSize: "10px", color: "#fff" }}>Generating rewrite suggestions...</div>}
            
            {aiResult && (
              <div
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.05)",
                  padding: "8px",
                  borderRadius: "4px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <p style={{ fontSize: "11px", color: "var(--accent-success)", margin: 0 }}>
                  Suggested: {aiResult}
                </p>
                <button
                  onClick={handleApplyAiRewrite}
                  className="glass-btn"
                  style={{
                    alignSelf: "flex-end",
                    padding: "2px 6px",
                    fontSize: "9px",
                    background: "rgba(16,185,129,0.1)",
                    border: "1px solid #10b981",
                  }}
                >
                  Apply AI Edit
                </button>
              </div>
            )}
          </div>
        )}

        {/* Checkpoint Commit Uploader */}
        <form
          onSubmit={handleManualSave}
          style={{
            display: "flex",
            gap: "10px",
            background: "rgba(255, 255, 255, 0.01)",
            padding: "10px",
            borderRadius: "6px",
            border: "1px solid rgba(255,255,255,0.03)",
          }}
        >
          <input
            type="text"
            className="glass-input"
            value={commitDesc}
            onChange={(e) => setCommitDesc(e.target.value)}
            placeholder="Describe this version commit (e.g. Added dialogue tweaks)"
            style={{ fontSize: "12px" }}
            required
          />
          <button type="submit" disabled={isSaving} className="glass-btn" style={{ padding: "6px 14px", fontSize: "12px" }}>
            Commit Checkpoint
          </button>
        </form>
      </div>

      {/* 3. Right Review Sidebar */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Revision logs */}
        <div
          className="glass-card"
          style={{
            background: "rgba(22, 22, 29, 0.95)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "8px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <h4 style={{ fontSize: "13px", fontWeight: "600", margin: 0, color: "#fff" }}>
            Screenplay History Log
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", maxHeight: "150px" }}>
            {versions.map((ver, idx) => (
              <div
                key={idx}
                style={{
                  background: "rgba(255,255,255,0.01)",
                  border: "1px solid rgba(255,255,255,0.04)",
                  padding: "6px 10px",
                  borderRadius: "4px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "11px", fontWeight: "600", color: "#fff" }}>
                    Version #{ver.version}
                  </span>
                  <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }}>
                    {ver.description}
                  </span>
                </div>
                <span style={{ fontSize: "9px", color: "rgba(255,255,255,0.3)" }}>
                  {new Date(ver.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Anchored Comments and feedback reviews */}
        <div
          className="glass-card"
          style={{
            background: "rgba(22, 22, 29, 0.95)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "8px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            flex: 1,
          }}
        >
          <h4 style={{ fontSize: "13px", fontWeight: "600", margin: 0, color: "#fff" }}>
            Collaborator Review comments
          </h4>

          {/* Comments list */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", maxHeight: "160px" }}>
            {comments.map((comm) => (
              <div
                key={comm.id}
                style={{
                  background: "rgba(255, 255, 255, 0.02)",
                  borderLeft: "2px solid var(--accent-primary)",
                  padding: "8px",
                  borderRadius: "3px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "9px", color: "var(--accent-primary)", fontWeight: "600" }}>
                    Line #{comm.line_number}
                  </span>
                  <span style={{ fontSize: "8px", color: "rgba(255,255,255,0.3)" }}>
                    {new Date(comm.created_at).toLocaleTimeString()}
                  </span>
                </div>
                <p style={{ fontSize: "11px", margin: 0, color: "rgba(255,255,255,0.85)" }}>
                  {comm.comment_text}
                </p>
              </div>
            ))}
            {comments.length === 0 && (
              <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.2)", textAlign: "center", padding: "10px 0" }}>
                Zero reviewer comments posted.
              </span>
            )}
          </div>

          {/* Comment submitter form */}
          <form onSubmit={handleAddComment} style={{ display: "flex", flexDirection: "column", gap: "8px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "12px" }}>
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)" }}>Line Index:</span>
              <input
                type="number"
                className="glass-input"
                value={commentLine}
                onChange={(e) => setCommentLine(parseInt(e.target.value) || 1)}
                style={{ width: "60px", padding: "4px", fontSize: "11px" }}
                required
              />
            </div>
            <textarea
              className="glass-input"
              rows={2}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Leave review comments..."
              style={{ fontSize: "11px", resize: "none" }}
              required
            />
            <button type="submit" className="glass-btn" style={{ padding: "4px 8px", fontSize: "11px" }}>
              Post Comment
            </button>
          </form>
        </div>

      </div>

    </div>
  );
};
