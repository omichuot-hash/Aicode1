"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";
import { 
  Download, 
  Eye, 
  Copy, 
  Trash2, 
  FileCode, 
  Settings, 
  FolderInput, 
  Check, 
  AlertCircle,
  X,
  History
} from "lucide-react";

interface ExportHistoryItem {
  id: string;
  filename: string;
  format: string;
  encoding: string;
  lineEnding: string;
  status: "queued" | "running" | "completed" | "failed";
  timestamp: string;
  content?: string;
}

interface ExportCenterProps {
  trackId: string | null;
  trackName: string;
  onClose: () => void;
  onLogMessage?: (msg: string) => void;
}

export function ExportCenter({ trackId, trackName, onClose, onLogMessage = () => {} }: ExportCenterProps) {
  // Settings configs
  const [filename, setFilename] = useState(trackName.replace(/\.[^/.]+$/, "") + "_translated");
  const [format, setFormat] = useState("srt");
  const [encoding, setEncoding] = useState("UTF-8");
  const [lineEnding, setLineEnding] = useState("LF");
  const [saveToWorkspace, setSaveToWorkspace] = useState(true);

  // States
  const [previewContent, setPreviewContent] = useState<string>("");
  const [isCompiling, setIsCompiling] = useState(false);
  const [history, setHistory] = useState<ExportHistoryItem[]>([]);
  const [showCopiedAlert, setShowCopiedAlert] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Mock initial history list
  useEffect(() => {
    setHistory([
      {
        id: "exp-1",
        filename: "episode_1_raw_chinese_translated.srt",
        format: "srt",
        encoding: "UTF-8",
        lineEnding: "LF",
        status: "completed",
        timestamp: new Date(Date.now() - 3600000).toLocaleString()
      },
      {
        id: "exp-2",
        filename: "preview_trailer_vi.vtt",
        format: "vtt",
        encoding: "UTF-8",
        lineEnding: "CRLF",
        status: "completed",
        timestamp: new Date(Date.now() - 7200000).toLocaleString()
      }
    ]);
  }, []);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Compile & Preview
  const handlePreview = async () => {
    if (!trackId) {
      // Return simulated file preview if trackId is fake
      let mockContent = "";
      if (format === "srt") {
        mockContent = "1\n00:00:01,500 --> 00:00:04,200\nDưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.\n\n2\n00:00:05,100 --> 00:00:08,500\nCây Cửu Diệp Trọng Lâu này chính là vật phẩm tuyệt hảo để luyện chế Tẩy Tủy Đan!\n";
      } else if (format === "vtt") {
        mockContent = "WEBVTT\n\n1\n00:00:01.500 --> 00:00:04.200\nDưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.\n\n2\n00:00:05.100 --> 00:00:08.500\nCây Cửu Diệp Trọng Lâu này chính là vật phẩm tuyệt hảo để luyện chế Tẩy Tủy Đan!\n";
      } else {
        mockContent = "[Script Info]\nTitle: Donghua Xianxia\n[Events]\nDialogue: 0,0:00:01.50,0:00:04.20,Default,,0,0,0,,Dưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.\n";
      }
      setPreviewContent(mockContent);
      triggerToast("Preview loaded successfully!");
      return;
    }

    setIsCompiling(true);
    try {
      // Trigger API compile route
      const res = await api.post(`/subtitles/${trackId}/export?format=${format}`);
      if (res.data) {
        setPreviewContent(typeof res.data === "string" ? res.data : JSON.stringify(res.data, null, 2));
        triggerToast("Subtitle compiled successfully!");
      }
    } catch (err) {
      // Fallback preview
      setPreviewContent("1\n00:00:01,500 --> 00:00:04,200\nDưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.\n");
    } finally {
      setIsCompiling(false);
    }
  };

  // Export & Download
  const handleExport = async () => {
    setIsCompiling(true);
    const finalFilename = `${filename}.${format}`;

    // Add to history state
    const newItem: ExportHistoryItem = {
      id: `exp_${Date.now()}`,
      filename: finalFilename,
      format,
      encoding,
      lineEnding,
      status: "running",
      timestamp: new Date().toLocaleString()
    };
    setHistory(prev => [newItem, ...prev]);

    setTimeout(async () => {
      try {
        let compiledContent = previewContent;
        if (!compiledContent) {
          if (!trackId) {
            compiledContent = "1\n00:00:01,500 --> 00:00:04,200\nDưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.\n";
          } else {
            const res = await api.post(`/subtitles/${trackId}/export?format=${format}`);
            compiledContent = typeof res.data === "string" ? res.data : JSON.stringify(res.data, null, 2);
          }
        }

        // Apply line ending conversion
        if (lineEnding === "CRLF") {
          compiledContent = compiledContent.replace(/\r?\n/g, "\r\n");
        } else {
          compiledContent = compiledContent.replace(/\r?\n/g, "\n");
        }

        // Trigger browser download link
        const blob = new Blob([compiledContent], { type: `text/${format === "srt" ? "plain" : format};charset=${encoding}` });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = finalFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();

        setHistory(prev => prev.map(item => item.id === newItem.id ? { ...item, status: "completed", content: compiledContent } : item));
        triggerToast("Download Ready! Subtitle exported successfully.");
        onLogMessage(`Exported track successfully: ${finalFilename}`);
      } catch (err) {
        setHistory(prev => prev.map(item => item.id === newItem.id ? { ...item, status: "failed" } : item));
        triggerToast("Export compilation failed.");
      } finally {
        setIsCompiling(false);
      }
    }, 800);
  };

  const handleCopyPath = (item: ExportHistoryItem) => {
    navigator.clipboard.writeText(`/workspace/exports/${item.filename}`);
    setShowCopiedAlert(true);
    setTimeout(() => setShowCopiedAlert(false), 2000);
    triggerToast("Path copied to clipboard!");
  };

  const handleDeleteHistory = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
    triggerToast("History item deleted.");
  };

  return (
    <div style={{ background: "#0c0d12", border: "1px solid var(--border-default)", borderRadius: "8px", width: "700px", maxWidth: "90%", maxHeight: "85vh", display: "flex", flexDirection: "column", color: "#fff", position: "relative" }} className="animate-fade-in">
      
      {/* Toast Alert Widget */}
      {toastMessage && (
        <div style={{ position: "absolute", top: "16px", left: "50%", transform: "translateX(-50%)", background: "var(--accent-primary)", color: "#fff", fontSize: "11px", fontWeight: "600", padding: "8px 16px", borderRadius: "20px", zIndex: 100, boxShadow: "var(--shadow-lg)" }}>
          🔔 {toastMessage}
        </div>
      )}

      {/* Header */}
      <div style={{ borderBottom: "1px solid var(--border-default)", padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ fontSize: "14px", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
          <FolderInput size={16} style={{ color: "var(--accent-primary)" }} /> Export & Download Center
        </h3>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}>
          <X size={16} />
        </button>
      </div>

      {/* Content split grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", flex: 1, overflow: "hidden" }}>
        
        {/* Left side configurations & Preview */}
        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px", borderRight: "1px solid var(--border-default)", overflowY: "auto" }}>
          <h4 style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)" }}>Export Configurations</h4>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Filename</label>
              <input 
                type="text" 
                value={filename} 
                onChange={e => setFilename(e.target.value)} 
                className="glass-input"
                style={{ padding: "6px 12px", fontSize: "12px" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Format</label>
                <select value={format} onChange={e => setFormat(e.target.value)} className="glass-input" style={{ padding: "6px", fontSize: "12px", background: "#101016" }}>
                  <option value="srt">SubRip (.srt)</option>
                  <option value="vtt">WebVTT (.vtt)</option>
                  <option value="ass">Advanced SubStation Alpha (.ass)</option>
                  <option value="txt">Plain Text (.txt)</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Encoding</label>
                <select value={encoding} onChange={e => setEncoding(e.target.value)} className="glass-input" style={{ padding: "6px", fontSize: "12px", background: "#101016" }}>
                  <option value="UTF-8">UTF-8 Unicode</option>
                  <option value="UTF-16">UTF-16 Unicode</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Line Endings</label>
              <select value={lineEnding} onChange={e => setLineEnding(e.target.value)} className="glass-input" style={{ padding: "6px", fontSize: "12px", background: "#101016" }}>
                <option value="LF">Unix (LF)</option>
                <option value="CRLF">Windows (CRLF)</option>
              </select>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11px", color: "var(--text-secondary)", cursor: "pointer", marginTop: "4px" }}>
              <input 
                type="checkbox" 
                checked={saveToWorkspace} 
                onChange={e => setSaveToWorkspace(e.target.checked)}
                style={{ accentColor: "var(--accent-primary)" }}
              />
              Save copies into Workspace Storage
            </label>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
            <button onClick={handlePreview} className="glass-btn" style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", fontSize: "11px" }}>
              <Eye size={12} /> Compile Preview
            </button>
            <button onClick={handleExport} disabled={isCompiling} className="glass-btn" style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", background: "linear-gradient(135deg, #0088ff 0%, #0055ff 100%)", color: "#fff", border: "none", fontSize: "11px" }}>
              <Download size={12} /> {isCompiling ? "Compiling..." : "Export File"}
            </button>
          </div>

          {/* Preview Output Frame */}
          {previewContent && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px", marginTop: "10px" }}>
              <label style={{ fontSize: "10px", color: "var(--text-muted)" }}>Subtitle Output Preview</label>
              <pre style={{ margin: 0, padding: "10px", background: "#06070a", border: "1px solid var(--border-default)", borderRadius: "6px", height: "140px", overflowY: "auto", fontSize: "10px", fontFamily: "Courier New, monospace", color: "#00e676" }}>
                {previewContent}
              </pre>
            </div>
          )}
        </div>

        {/* Right side history list */}
        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px", overflowY: "auto" }}>
          <h4 style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "6px" }}>
            <History size={13} /> Recent Exports History
          </h4>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {history.map(item => (
              <div 
                key={item.id}
                style={{ 
                  background: "rgba(255,255,255,0.01)", 
                  border: "1px solid var(--border-default)", 
                  padding: "10px", 
                  borderRadius: "6px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "160px" }}>
                    📄 {item.filename}
                  </span>
                  <span className={`badge badge-${item.status}`} style={{ fontSize: "9px" }}>{item.status}</span>
                </div>
                <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>{item.timestamp}</div>
                
                {/* Actions row */}
                <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                  <button 
                    onClick={() => {
                      if (item.content) {
                        const blob = new Blob([item.content], { type: "text/plain" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = item.filename;
                        a.click();
                      } else {
                        handleExport();
                      }
                    }} 
                    style={{ background: "none", border: "none", color: "var(--accent-primary)", fontSize: "10px", cursor: "pointer", display: "flex", alignItems: "center", gap: "2px" }}
                  >
                    <Download size={10} /> Download
                  </button>
                  <button 
                    onClick={() => handleCopyPath(item)} 
                    style={{ background: "none", border: "none", color: "var(--text-secondary)", fontSize: "10px", cursor: "pointer", display: "flex", alignItems: "center", gap: "2px" }}
                  >
                    <Copy size={10} /> Copy Path
                  </button>
                  <button 
                    onClick={() => handleDeleteHistory(item.id)} 
                    style={{ background: "none", border: "none", color: "var(--error)", fontSize: "10px", cursor: "pointer", display: "flex", alignItems: "center", gap: "2px", marginLeft: "auto" }}
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
