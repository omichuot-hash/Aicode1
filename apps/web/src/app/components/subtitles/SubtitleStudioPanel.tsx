"use client";

import React, { useState, useEffect } from "react";
import { 
  UploadCloud, 
  FileText, 
  Download, 
  Trash2, 
  AlertTriangle, 
  CheckCircle, 
  Loader2, 
  Plus, 
  ArrowRight,
  RefreshCw,
  Edit2
} from "lucide-react";

interface Track {
  id: string;
  language_code: string;
  cue_count: number;
  created_at: string;
}

interface Cue {
  id: string;
  sequence: number;
  start_time_ms: number;
  end_time_ms: number;
  text: string;
  translated_text: string;
  status: string;
  speaker: string;
  confidence: number;
}

interface SubtitleStudioPanelProps {
  projectId: string;
}

export const SubtitleStudioPanel: React.FC<SubtitleStudioPanelProps> = ({ projectId }) => {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  
  // States for feedback logs
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loadingCues, setLoadingCues] = useState(false);

  useEffect(() => {
    fetchTracks();
  }, [projectId]);

  useEffect(() => {
    if (selectedTrackId) {
      fetchCues(selectedTrackId);
    } else {
      setCues([]);
    }
  }, [selectedTrackId]);

  const fetchTracks = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/projects/${projectId}/subtitles`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setTracks(data);
      }
    } catch (err) {
      console.error("Failed to fetch tracks", err);
    }
  };

  const fetchCues = async (trackId: string) => {
    setLoadingCues(true);
    try {
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/${trackId}/cues`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setCues(data);
      }
    } catch (err) {
      console.error("Failed to fetch cues", err);
    } finally {
      setLoadingCues(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await handleUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await handleUploadFile(e.target.files[0]);
    }
  };

  const handleUploadFile = async (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setWarnings([]);
    setIsUploading(true);
    setUploadProgress(10);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("language_code", "zh-CN");

    try {
      setUploadProgress(40);
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/projects/${projectId}/subtitles/import`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        },
        body: formData
      });
      setUploadProgress(80);

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(`Imported track successfully: ${data.cue_count} cues parsed.`);
        if (data.warnings && data.warnings.length > 0) {
          setWarnings(data.warnings);
        }
        await fetchTracks();
        setSelectedTrackId(data.track_id);
      } else {
        setErrorMsg(data.detail || "Import failed. Please check file formatting.");
      }
    } catch (err) {
      setErrorMsg("Network error. Unable to contact API server.");
    } finally {
      setUploadProgress(100);
      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
      }, 500);
    }
  };

  const handleUpdateCue = async (cueId: string, translatedText: string) => {
    if (!selectedTrackId) return;
    try {
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/${selectedTrackId}/cues/${cueId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ translated_text: translatedText })
      });
      if (res.ok) {
        const data = await res.json();
        // Update local state cue record
        setCues(prev => prev.map(c => c.id === cueId ? { ...c, translated_text: data.cue.translated_text, status: data.cue.status } : c));
      }
    } catch (err) {
      console.error("Failed to patch cue card", err);
    }
  };

  const handleExport = async (format: "srt" | "vtt" | "ass") => {
    if (!selectedTrackId) return;
    try {
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/${selectedTrackId}/export?format=${format}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `subtitle_export_${selectedTrackId}.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      console.error("Export failure", err);
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    if (!confirm("Are you sure you want to delete this subtitle track?")) return;
    try {
      const res = await fetch(`http://localhost:8000/api/v1/subtitles/${trackId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        }
      });
      if (res.ok) {
        if (selectedTrackId === trackId) {
          setSelectedTrackId(null);
        }
        await fetchTracks();
      }
    } catch (err) {
      console.error("Delete track failure", err);
    }
  };

  const formatTime = (ms: number) => {
    const s = ms / 1000;
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = Math.floor(s % 60);
    const millis = Math.floor(ms % 1000);
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${millis.toString().padStart(3, "0")}`;
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: "24px", padding: "20px 0" }}>
      {/* Sidebar: Tracks list & Upload Panel */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Upload Container */}
        <div 
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          style={{ 
            border: dragActive ? "2px dashed var(--accent-primary)" : "1px dashed var(--border-default)",
            borderRadius: "var(--radius-md)",
            padding: "24px 16px",
            textAlign: "center",
            background: dragActive ? "rgba(59, 130, 246, 0.05)" : "rgba(255, 255, 255, 0.01)",
            cursor: "pointer",
            position: "relative"
          }}
        >
          <input 
            type="file" 
            accept=".srt,.vtt" 
            onChange={handleFileSelect}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
          />
          <UploadCloud size={32} style={{ color: "var(--text-muted)", marginBottom: "12px" }} />
          <h4 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "4px" }}>Import Subtitle</h4>
          <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>Drag-and-drop or click to upload .srt / .vtt</p>
          <div style={{ fontSize: "10px", color: "var(--accent-primary)", marginTop: "6px", fontWeight: 500 }}>CN → VN Default</div>
        </div>

        {/* Upload Progress Bar */}
        {isUploading && (
          <div style={{ background: "rgba(255,255,255,0.02)", padding: "10px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "6px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><Loader2 size={12} className="spin" /> Parsing file...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{ height: "4px", background: "rgba(255,255,255,0.06)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
              <div style={{ width: `${uploadProgress}%`, height: "100%", background: "var(--accent-primary)", transition: "width 0.2s" }} />
            </div>
          </div>
        )}

        {/* Tracks List Panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <h3 style={{ fontSize: "13px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)" }}>Subtitle Tracks</h3>
          
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {tracks.length > 0 ? (
              tracks.map((t) => (
                <div 
                  key={t.id} 
                  onClick={() => setSelectedTrackId(t.id)}
                  style={{ 
                    padding: "12px", 
                    borderRadius: "var(--radius-sm)", 
                    border: selectedTrackId === t.id ? "1px solid var(--accent-primary)" : "1px solid var(--border-default)",
                    background: selectedTrackId === t.id ? "rgba(59, 130, 246, 0.03)" : "rgba(255,255,255,0.01)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    transition: "border-color 0.2s"
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div style={{ fontSize: "13px", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
                      <FileText size={14} style={{ color: "var(--accent-primary)" }} /> 
                      Track {t.id.slice(0, 5)}
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {t.cue_count} Cues | {t.language_code}
                    </div>
                  </div>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDeleteTrack(t.id); }}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "4px" }}
                    className="hover-red"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            ) : (
              <div style={{ padding: "20px", textAlign: "center", color: "var(--text-muted)", fontSize: "12px", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)" }}>
                No subtitle tracks uploaded yet.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Main Panel: Cues workspace list */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Feedback Logs Banner */}
        {errorMsg && (
          <div style={{ background: "var(--error-glow)", borderLeft: "3px solid var(--error)", color: "var(--error)", padding: "12px", borderRadius: "var(--radius-sm)", fontSize: "13px", fontWeight: 500 }}>
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div style={{ background: "rgba(16, 185, 129, 0.08)", borderLeft: "3px solid #10b981", color: "#10b981", padding: "12px", borderRadius: "var(--radius-sm)", fontSize: "13px", fontWeight: 500, display: "flex", alignItems: "center", gap: "6px" }}>
            <CheckCircle size={16} /> {successMsg}
          </div>
        )}
        {warnings.length > 0 && (
          <div style={{ background: "rgba(245, 158, 11, 0.08)", borderLeft: "3px solid #f59e0b", color: "#f59e0b", padding: "12px", borderRadius: "var(--radius-sm)", fontSize: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "6px" }}><AlertTriangle size={15} /> Warnings detected during import:</div>
            <ul style={{ margin: 0, paddingLeft: "16px" }}>
              {warnings.slice(0, 3).map((w, idx) => <li key={idx}>{w}</li>)}
              {warnings.length > 3 && <li>And {warnings.length - 3} other timing warnings...</li>}
            </ul>
          </div>
        )}

        {/* Cues grid workspace header */}
        {selectedTrackId ? (
          <div className="glass-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ fontSize: "18px", fontWeight: 600 }}>Editing Subtitle Cues</h2>
                <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>Active Track: {selectedTrackId}</p>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => handleExport("srt")} className="glass-btn" style={{ padding: "8px 16px", fontSize: "13px", gap: "6px" }}>
                  <Download size={14} /> Export SRT
                </button>
                <button onClick={() => handleExport("vtt")} className="glass-btn glass-btn-secondary" style={{ padding: "8px 16px", fontSize: "13px", gap: "6px" }}>
                  <Download size={14} /> Export VTT
                </button>
              </div>
            </div>

            {/* Cues Grid List */}
            {loadingCues ? (
              <div style={{ padding: "80px 0", display: "flex", justifyContent: "center", gap: "10px", color: "var(--text-muted)" }}>
                <Loader2 size={20} className="spin" /> Loading cues data...
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                
                {/* Header row */}
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "60px 180px 1.2fr 1fr 120px", 
                  gap: "16px", 
                  borderBottom: "1px solid var(--border-default)", 
                  paddingBottom: "10px",
                  fontSize: "11px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  letterSpacing: "0.05em"
                }}>
                  <div>Index</div>
                  <div>Timeline</div>
                  <div>Chinese Source</div>
                  <div>Vietnamese Translation</div>
                  <div>Status</div>
                </div>

                {/* List rows */}
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "550px", overflowY: "auto", paddingRight: "4px" }}>
                  {cues.length > 0 ? (
                    cues.map((c) => (
                      <div 
                        key={c.id}
                        style={{ 
                          display: "grid", 
                          gridTemplateColumns: "60px 180px 1.2fr 1fr 120px", 
                          gap: "16px", 
                          alignItems: "center",
                          padding: "10px 0",
                          borderBottom: "1px solid var(--border-subtle)"
                        }}
                      >
                        <div style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>#{c.sequence}</div>
                        <div style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {formatTime(c.start_time_ms)} <ArrowRight size={10} style={{ margin: "0 2px" }} /> <br /> {formatTime(c.end_time_ms)}
                        </div>
                        <div style={{ fontSize: "14px", fontWeight: 500 }}>{c.text}</div>
                        <div>
                          <input 
                            type="text"
                            placeholder="Enter translation..."
                            className="glass-input"
                            style={{ height: "34px", padding: "6px 10px", fontSize: "13px" }}
                            value={c.translated_text}
                            onChange={(e) => handleUpdateCue(c.id, e.target.value)}
                          />
                        </div>
                        <div>
                          <span style={{ 
                            display: "inline-flex", 
                            fontSize: "10px", 
                            fontWeight: 600, 
                            padding: "2px 8px", 
                            borderRadius: "var(--radius-full)",
                            background: c.status === "translated" ? "rgba(16, 185, 129, 0.08)" : "rgba(255,255,255,0.03)",
                            color: c.status === "translated" ? "#10b981" : "var(--text-muted)",
                            border: c.status === "translated" ? "1px solid rgba(16, 185, 129, 0.2)" : "1px solid var(--border-subtle)",
                            textTransform: "uppercase"
                          }}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>
                      This subtitle track contains no cues.
                    </div>
                  )}
                </div>

              </div>
            )}

          </div>
        ) : (
          <div style={{ 
            height: "400px", 
            border: "1px dashed var(--border-default)", 
            borderRadius: "var(--radius-md)", 
            display: "flex", 
            flexDirection: "column",
            alignItems: "center", 
            justifyContent: "center", 
            gap: "12px", 
            color: "var(--text-muted)",
            background: "rgba(255,255,255,0.01)" 
          }}>
            <FileText size={48} style={{ strokeWidth: 1 }} />
            <h3 style={{ fontSize: "16px", fontWeight: 500 }}>No Track Selected</h3>
            <p style={{ fontSize: "12px" }}>Upload a new subtitle file or select a track from the sidebar to begin editing.</p>
          </div>
        )}

      </div>
    </div>
  );
};
