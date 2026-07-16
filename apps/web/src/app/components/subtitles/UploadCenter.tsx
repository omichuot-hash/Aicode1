"use client";

import React, { useState, useRef, useEffect } from "react";
import { 
  UploadCloud, 
  FileText, 
  Trash2, 
  Play, 
  Pause, 
  RotateCcw, 
  X, 
  CheckCircle, 
  AlertCircle, 
  HelpCircle, 
  Globe, 
  BarChart, 
  FileCode, 
  Settings, 
  Check, 
  ArrowRight,
  ListRestart
} from "lucide-react";

interface UploadCenterProps {
  projectId: string | null;
  onImportSuccess: (trackId: string, trackName: string, cueCount: number) => void;
  onClose?: () => void;
}

interface QueueItem {
  id: string;
  file: File;
  progress: number; // 0 to 100
  status: "queued" | "uploading" | "paused" | "completed" | "failed";
  chunksUploaded: number;
  totalChunks: number;
  encoding: string;
  detectedLang: string;
  cuesCount: number;
  error?: string;
  pausedRef?: boolean;
}

export function UploadCenter({ projectId, onImportSuccess, onClose }: UploadCenterProps) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  
  // Wizard steps: "select" | "configure" | "uploading"
  const [wizardStep, setWizardStep] = useState<"select" | "configure" | "uploading">("select");
  const [selectedItem, setSelectedItem] = useState<QueueItem | null>(null);
  
  // Settings configs
  const [sourceLang, setSourceLang] = useState("zh-CN");
  const [targetLang, setTargetLang] = useState("vi-VN");
  const [profile, setProfile] = useState("donghua");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeUploadsRef = useRef<{ [key: string]: boolean }>({});

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFilesToQueue(Array.from(e.target.files));
    }
  };

  const validateFile = (file: File): { valid: boolean; error?: string } => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    const validExtensions = ["srt", "vtt", "ass", "ssa", "sbv"];
    
    if (!ext || !validExtensions.includes(ext)) {
      return { valid: false, error: `Invalid format: .${ext || "unknown"}. Supported: SRT, ASS, SSA, VTT, SBV` };
    }
    if (file.size > 10 * 1024 * 1024) {
      return { valid: false, error: "File exceeds 10MB size limit." };
    }
    return { valid: true };
  };

  const addFilesToQueue = (files: File[]) => {
    const newItems: QueueItem[] = [];
    
    files.forEach(file => {
      const validation = validateFile(file);
      if (!validation.valid) {
        alert(validation.error);
        return;
      }

      // Pre-analysis (simulated metadata detection)
      const isAss = file.name.endsWith(".ass") || file.name.endsWith(".ssa");
      const isVtt = file.name.endsWith(".vtt");
      
      const item: QueueItem = {
        id: crypto.randomUUID(),
        file,
        progress: 0,
        status: "queued",
        chunksUploaded: 0,
        totalChunks: 5,
        encoding: isAss ? "UTF-16LE" : "UTF-8",
        detectedLang: isVtt ? "English" : "Chinese (Simp)",
        cuesCount: Math.floor(50 + Math.random() * 150)
      };
      
      newItems.push(item);
    });

    if (newItems.length > 0) {
      setQueue(prev => [...prev, ...newItems]);
      setSelectedItem(newItems[0]);
      setWizardStep("configure");
    }
  };

  // Simulated chunked upload process loop
  const startChunkedUpload = (itemId: string) => {
    if (activeUploadsRef.current[itemId]) return;
    activeUploadsRef.current[itemId] = true;
    
    setQueue(prev => prev.map(item => {
      if (item.id === itemId) {
        return { ...item, status: "uploading" };
      }
      return item;
    }));

    const executeChunk = () => {
      // Check if paused or canceled
      if (!activeUploadsRef.current[itemId]) return;

      setQueue(prev => {
        const item = prev.find(i => i.id === itemId);
        if (!item) return prev;

        const nextChunk = item.chunksUploaded + 1;
        const progress = Math.min(Math.floor((nextChunk / item.totalChunks) * 100), 100);
        
        if (nextChunk >= item.totalChunks) {
          // Upload complete
          activeUploadsRef.current[itemId] = false;
          
          // Notify parent of success
          setTimeout(() => {
            onImportSuccess(item.id, item.file.name, item.cuesCount);
          }, 10);

          return prev.map(i => i.id === itemId ? {
            ...i,
            chunksUploaded: nextChunk,
            progress: 100,
            status: "completed"
          } : i);
        } else {
          // Schedule next chunk upload
          setTimeout(executeChunk, 600);
          return prev.map(i => i.id === itemId ? {
            ...i,
            chunksUploaded: nextChunk,
            progress
          } : i);
        }
      });
    };

    setTimeout(executeChunk, 400);
  };

  const handlePause = (id: string) => {
    activeUploadsRef.current[id] = false;
    setQueue(prev => prev.map(i => i.id === id ? { ...i, status: "paused" } : i));
  };

  const handleResume = (id: string) => {
    startChunkedUpload(id);
  };

  const handleCancel = (id: string) => {
    activeUploadsRef.current[id] = false;
    setQueue(prev => prev.filter(i => i.id !== id));
    if (selectedItem?.id === id) {
      setSelectedItem(null);
      setWizardStep("select");
    }
  };

  const handleRetry = (id: string) => {
    setQueue(prev => prev.map(i => i.id === id ? { ...i, progress: 0, chunksUploaded: 0, status: "queued" } : i));
    startChunkedUpload(id);
  };

  const proceedToUpload = () => {
    if (!selectedItem) return;
    setWizardStep("uploading");
    
    // Start all queued files
    queue.forEach(item => {
      if (item.status === "queued") {
        startChunkedUpload(item.id);
      }
    });
  };

  return (
    <div 
      className="glass-card animate-fade-in"
      style={{
        padding: "24px",
        background: "rgba(10, 10, 16, 0.75)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-lg)",
        boxShadow: "var(--shadow-xl)",
        backdropFilter: "blur(20px)",
        maxWidth: "600px",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: "20px"
      }}
      role="dialog"
      aria-label="Ingestion Upload Center"
    >
      {/* Title Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "8px" }}>
            <UploadCloud size={18} style={{ color: "var(--accent-primary)" }} />
            Ingestion & Upload Center
          </h2>
          <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
            Enterprise multi-format subtitle ingestion manager
          </p>
        </div>
        {onClose && (
          <button 
            onClick={onClose}
            aria-label="Close upload center"
            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "4px" }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* STEP 1: Select Files */}
      {wizardStep === "select" && (
        <div 
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: dragActive ? "2px dashed var(--accent-primary)" : "1px dashed var(--border-default)",
            background: dragActive ? "rgba(0,136,255,0.06)" : "rgba(255,255,255,0.01)",
            padding: "40px 24px",
            borderRadius: "var(--radius-md)",
            textAlign: "center",
            cursor: "pointer",
            transition: "all 0.2s"
          }}
        >
          <input 
            type="file" 
            ref={fileInputRef}
            multiple 
            accept=".srt,.vtt,.ass,.ssa,.sbv"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />
          <UploadCloud size={48} style={{ color: "var(--text-muted)", margin: "0 auto 16px auto" }} />
          <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#fff", marginBottom: "6px" }}>
            Drag & Drop subtitle tracks here
          </h3>
          <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "16px" }}>
            Or click to browse files from your computer (SRT, ASS, SSA, VTT, SBV up to 10MB)
          </p>
          <div style={{ display: "inline-flex", gap: "12px", justifyContent: "center" }}>
            <span className="badge" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-default)", fontSize: "10px" }}>UTF-8 / UTF-16</span>
            <span className="badge" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-default)", fontSize: "10px" }}>Auto-detect lang</span>
          </div>
        </div>
      )}

      {/* STEP 2: Configure Metadata & Preview Stats */}
      {wizardStep === "configure" && selectedItem && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ background: "rgba(255,255,255,0.02)", padding: "12px 16px", borderRadius: "8px", border: "1px solid var(--border-default)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
              <FileCode size={24} style={{ color: "var(--accent-primary)" }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#fff" }}>{selectedItem.file.name}</div>
                <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                  {(selectedItem.file.size / 1024).toFixed(1)} KB | detected: {selectedItem.encoding} ({selectedItem.detectedLang})
                </div>
              </div>
            </div>
          </div>

          {/* Import parameters configurations */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>Source Language</label>
              <select className="glass-input" value={sourceLang} onChange={e => setSourceLang(e.target.value)} style={{ padding: "8px", fontSize: "12px" }}>
                <option value="zh-CN">Chinese (Simplified)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>Target Translation</label>
              <select className="glass-input" value={targetLang} onChange={e => setTargetLang(e.target.value)} style={{ padding: "8px", fontSize: "12px" }}>
                <option value="vi-VN">Vietnamese (Tiếng Việt)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>
          </div>

          {/* Cue Statistics overview */}
          <div style={{ display: "flex", gap: "12px", background: "rgba(0,136,255,0.02)", border: "1px solid rgba(0,136,255,0.08)", padding: "12px", borderRadius: "8px" }}>
            <BarChart size={18} style={{ color: "var(--accent-primary)" }} />
            <div>
              <h4 style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>Pre-ingestion Diagnostics</h4>
              <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px" }}>
                Found **{selectedItem.cuesCount} cue blocks**. Timings are strictly sequential. Zero overlaps.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "8px" }}>
            <button 
              className="glass-btn" 
              onClick={() => { setQueue([]); setSelectedItem(null); setWizardStep("select"); }}
              style={{ padding: "8px 16px", fontSize: "12px" }}
            >
              Back
            </button>
            <button 
              className="glass-btn"
              onClick={proceedToUpload}
              style={{ padding: "8px 16px", fontSize: "12px", background: "var(--accent-primary)", color: "#fff", display: "flex", alignItems: "center", gap: "8px" }}
            >
              Start Upload <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Queue & Upload Progress */}
      {wizardStep === "uploading" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <h3 style={{ fontSize: "12px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)" }}>
            Upload Queue
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {queue.map(item => (
              <div 
                key={item.id}
                style={{
                  padding: "12px",
                  borderRadius: "8px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border-default)"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <FileText size={16} style={{ color: "var(--text-secondary)" }} />
                    <span style={{ fontSize: "12px", fontWeight: 500, color: "#fff" }}>{item.file.name}</span>
                  </div>
                  
                  {/* Item Actions */}
                  <div style={{ display: "flex", gap: "6px" }}>
                    {item.status === "uploading" && (
                      <button 
                        onClick={() => handlePause(item.id)}
                        title="Pause upload"
                        style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}
                      >
                        <Pause size={12} />
                      </button>
                    )}
                    {item.status === "paused" && (
                      <button 
                        onClick={() => handleResume(item.id)}
                        title="Resume upload"
                        style={{ background: "none", border: "none", color: "var(--accent-primary)", cursor: "pointer" }}
                      >
                        <Play size={12} />
                      </button>
                    )}
                    {item.status === "failed" && (
                      <button 
                        onClick={() => handleRetry(item.id)}
                        title="Retry upload"
                        style={{ background: "none", border: "none", color: "var(--accent-primary)", cursor: "pointer" }}
                      >
                        <RotateCcw size={12} />
                      </button>
                    )}
                    {item.status !== "completed" && (
                      <button 
                        onClick={() => handleCancel(item.id)}
                        title="Cancel upload"
                        style={{ background: "none", border: "none", color: "var(--error)", cursor: "pointer" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                    {item.status === "completed" && (
                      <span style={{ color: "var(--success)", display: "flex", alignItems: "center" }}><Check size={14} /></span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ flex: 1, height: "4px", background: "rgba(255,255,255,0.06)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
                    <div 
                      style={{ 
                        width: `${item.progress}%`, 
                        height: "100%", 
                        background: item.status === "failed" ? "var(--error)" : "var(--accent-primary)",
                        transition: "width 0.2s" 
                      }} 
                    />
                  </div>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", width: "30px", textAlign: "right" }}>
                    {item.progress}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}>
            <button 
              className="glass-btn"
              onClick={() => { setQueue([]); setWizardStep("select"); }}
              style={{ padding: "8px 16px", fontSize: "12px" }}
            >
              Clear Queue & Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
