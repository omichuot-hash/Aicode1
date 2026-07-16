"use client";

import React, { useState, useRef, useEffect } from "react";
import { 
  MoreVertical, 
  Trash2, 
  Edit3, 
  Copy, 
  Download, 
  FileCode, 
  FolderInput, 
  Check, 
  Plus, 
  AlertTriangle,
  ArrowUpDown,
  Search,
  Filter,
  Info
} from "lucide-react";

export interface SubtitleTrackFile {
  id: string;
  name: string;
  file_size_bytes: number;
  cues_count: number;
  encoding: string;
  language: string;
  createdAt: string;
}

interface SubtitleAssetManagerProps {
  tracks: SubtitleTrackFile[];
  selectedTrackId: string;
  onSelectTrack: (id: string) => void;
  onTracksChange: (updated: SubtitleTrackFile[]) => void;
  onTriggerImport: () => void;
  onInspect: (track: SubtitleTrackFile | null) => void;
}

export function SubtitleAssetManager({
  tracks,
  selectedTrackId,
  onSelectTrack,
  onTracksChange,
  onTriggerImport,
  onInspect
}: SubtitleAssetManagerProps) {
  const [filterQuery, setFilterQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "size" | "cues">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Modal / Dropdown states
  const [contextMenuTrackId, setContextMenuTrackId] = useState<string | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });
  const [actionMenuTrackId, setActionMenuTrackId] = useState<string | null>(null);
  const [renamingTrackId, setRenamingTrackId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [trackToDelete, setTrackToDelete] = useState<SubtitleTrackFile | null>(null);

  const contextMenuRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenuTrackId(null);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuTrackId(null);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Filter & Sort tracks
  const processedTracks = React.useMemo(() => {
    return tracks.filter(t => t.name.toLowerCase().includes(filterQuery.toLowerCase()))
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === "name") {
          cmp = a.name.localeCompare(b.name);
        } else if (sortBy === "size") {
          cmp = a.file_size_bytes - b.file_size_bytes;
        } else if (sortBy === "cues") {
          cmp = a.cues_count - b.cues_count;
        }
        return sortOrder === "asc" ? cmp : -cmp;
      });
  }, [tracks, filterQuery, sortBy, sortOrder]);

  const handleSelectTrack = (track: SubtitleTrackFile) => {
    onSelectTrack(track.id);
    onInspect(track);
  };

  const handleRightClick = (e: React.MouseEvent, trackId: string) => {
    e.preventDefault();
    setContextMenuTrackId(trackId);
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  const handleRenameSubmit = (trackId: string) => {
    if (!renameValue.trim()) return;
    const updated = tracks.map(t => t.id === trackId ? { ...t, name: renameValue } : t);
    onTracksChange(updated);
    setRenamingTrackId(null);
    onInspect(updated.find(t => t.id === trackId) || null);
  };

  const handleDuplicate = (track: SubtitleTrackFile) => {
    const dup: SubtitleTrackFile = {
      ...track,
      id: crypto.randomUUID(),
      name: track.name.replace(/\.[^/.]+$/, "") + "_copy." + track.name.split(".").pop(),
      createdAt: new Date().toISOString()
    };
    const updated = [...tracks, dup];
    onTracksChange(updated);
    setContextMenuTrackId(null);
    setActionMenuTrackId(null);
  };

  const handleDownload = (track: SubtitleTrackFile) => {
    const blob = new Blob(["mock subtitle raw srt file contents"], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = track.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setContextMenuTrackId(null);
    setActionMenuTrackId(null);
  };

  const handleDeleteConfirm = () => {
    if (!trackToDelete) return;
    const updated = tracks.filter(t => t.id !== trackToDelete.id);
    onTracksChange(updated);
    if (selectedTrackId === trackToDelete.id) {
      onSelectTrack("");
      onInspect(null);
    }
    setTrackToDelete(null);
  };

  const toggleSelectId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleBulkDelete = () => {
    if (!confirm(`Are you sure you want to delete ${selectedIds.length} items?`)) return;
    const updated = tracks.filter(t => !selectedIds.includes(t.id));
    onTracksChange(updated);
    setSelectedIds([]);
    onSelectTrack("");
    onInspect(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
      {/* Sorting & Filters Bar */}
      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search size={12} style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
          <input 
            type="text" 
            placeholder="Filter files..." 
            value={filterQuery}
            onChange={e => setFilterQuery(e.target.value)}
            className="glass-input"
            style={{ padding: "4px 8px 4px 24px", fontSize: "11px" }}
          />
        </div>
        
        <select 
          value={sortBy} 
          onChange={e => setSortBy(e.target.value as any)} 
          className="glass-input"
          style={{ width: "80px", padding: "4px", fontSize: "11px" }}
        >
          <option value="name">Name</option>
          <option value="size">Size</option>
          <option value="cues">Cues</option>
        </select>

        <button 
          onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
          className="glass-btn"
          style={{ padding: "4px 6px" }}
        >
          <ArrowUpDown size={12} />
        </button>
      </div>

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(244,63,94,0.05)", border: "1px solid rgba(244,63,94,0.15)", padding: "6px 10px", borderRadius: "6px" }}>
          <span style={{ fontSize: "10px", color: "var(--error)", fontWeight: 600 }}>{selectedIds.length} items selected</span>
          <button className="glass-btn" onClick={handleBulkDelete} style={{ background: "var(--error)", color: "#fff", border: "none", fontSize: "10px", padding: "2px 8px" }}>
            Bulk Delete
          </button>
        </div>
      )}

      {/* Track Files Scrollable Workspace List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "160px", overflowY: "auto" }}>
        {processedTracks.map(t => {
          const isSelected = selectedTrackId === t.id;
          const isMultiSelected = selectedIds.includes(t.id);
          const isRenaming = renamingTrackId === t.id;

          return (
            <div 
              key={t.id}
              onClick={() => handleSelectTrack(t)}
              onContextMenu={e => handleRightClick(e, t.id)}
              style={{
                padding: "8px 10px",
                borderRadius: "6px",
                background: isSelected ? "rgba(0,136,255,0.08)" : "rgba(255,255,255,0.01)",
                border: isSelected ? "1px solid var(--accent-primary)" : "1px solid var(--border-default)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px"
              }}
            >
              {/* Checkbox for multi-select */}
              <input 
                type="checkbox"
                checked={isMultiSelected}
                onClick={e => e.stopPropagation()}
                onChange={e => toggleSelectId(t.id, e as any)}
                style={{ cursor: "pointer", accentColor: "var(--accent-primary)" }}
              />

              {/* Name inline rename */}
              <div style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {isRenaming ? (
                  <input 
                    type="text"
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onBlur={() => handleRenameSubmit(t.id)}
                    onKeyDown={e => { if (e.key === "Enter") handleRenameSubmit(t.id); }}
                    className="glass-input"
                    style={{ padding: "2px 6px", fontSize: "11px" }}
                    autoFocus
                  />
                ) : (
                  <span style={{ fontSize: "11px", fontWeight: isSelected ? 600 : 500, color: isSelected ? "#fff" : "var(--text-secondary)" }}>
                    📄 {t.name}
                  </span>
                )}
              </div>

              {/* Three-dot Action Trigger */}
              <div style={{ display: "flex", alignItems: "center" }}>
                <button 
                  onClick={e => {
                    e.stopPropagation();
                    setActionMenuTrackId(actionMenuTrackId === t.id ? null : t.id);
                  }}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "2px" }}
                >
                  <MoreVertical size={13} />
                </button>
              </div>

              {/* Three-dot dropdown menu overlay */}
              {actionMenuTrackId === t.id && (
                <div 
                  ref={actionMenuRef}
                  style={{
                    position: "absolute",
                    background: "#0c0d12",
                    border: "1px solid var(--border-default)",
                    borderRadius: "6px",
                    boxShadow: "var(--shadow-md)",
                    padding: "4px 0",
                    zIndex: 10,
                    display: "flex",
                    flexDirection: "column",
                    width: "120px"
                  }}
                >
                  <button 
                    onClick={() => { setRenamingTrackId(t.id); setRenameValue(t.name); setActionMenuTrackId(null); }}
                    style={{ padding: "6px 12px", border: "none", background: "none", color: "#fff", fontSize: "10px", textAlign: "left", cursor: "pointer" }}
                  >
                    Rename
                  </button>
                  <button 
                    onClick={() => handleDuplicate(t)}
                    style={{ padding: "6px 12px", border: "none", background: "none", color: "#fff", fontSize: "10px", textAlign: "left", cursor: "pointer" }}
                  >
                    Duplicate
                  </button>
                  <button 
                    onClick={() => handleDownload(t)}
                    style={{ padding: "6px 12px", border: "none", background: "none", color: "#fff", fontSize: "10px", textAlign: "left", cursor: "pointer" }}
                  >
                    Download
                  </button>
                  <button 
                    onClick={() => { setTrackToDelete(t); setActionMenuTrackId(null); }}
                    style={{ padding: "6px 12px", border: "none", background: "none", color: "var(--error)", fontSize: "10px", textAlign: "left", cursor: "pointer" }}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right-click Context Menu */}
      {contextMenuTrackId && (
        <div 
          ref={contextMenuRef}
          style={{
            position: "fixed",
            left: `${contextMenuPos.x}px`,
            top: `${contextMenuPos.y}px`,
            background: "#0c0d12",
            border: "1px solid var(--border-default)",
            borderRadius: "6px",
            boxShadow: "var(--shadow-lg)",
            padding: "4px 0",
            zIndex: 100,
            display: "flex",
            flexDirection: "column",
            width: "130px"
          }}
        >
          <button 
            onClick={() => {
              const t = tracks.find(x => x.id === contextMenuTrackId);
              if (t) {
                setRenamingTrackId(t.id);
                setRenameValue(t.name);
              }
              setContextMenuTrackId(null);
            }}
            style={{ padding: "8px 12px", border: "none", background: "none", color: "#fff", fontSize: "11px", textAlign: "left", cursor: "pointer" }}
          >
            Rename File
          </button>
          <button 
            onClick={() => {
              const t = tracks.find(x => x.id === contextMenuTrackId);
              if (t) handleDuplicate(t);
            }}
            style={{ padding: "8px 12px", border: "none", background: "none", color: "#fff", fontSize: "11px", textAlign: "left", cursor: "pointer" }}
          >
            Duplicate Copy
          </button>
          <button 
            onClick={() => {
              const t = tracks.find(x => x.id === contextMenuTrackId);
              if (t) handleDownload(t);
            }}
            style={{ padding: "8px 12px", border: "none", background: "none", color: "#fff", fontSize: "11px", textAlign: "left", cursor: "pointer" }}
          >
            Download SRT
          </button>
          <button 
            onClick={() => {
              const t = tracks.find(x => x.id === contextMenuTrackId);
              if (t) setTrackToDelete(t);
              setContextMenuTrackId(null);
            }}
            style={{ padding: "8px 12px", border: "none", background: "none", color: "var(--error)", fontSize: "11px", textAlign: "left", cursor: "pointer" }}
          >
            Delete Track
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal Dialog */}
      {trackToDelete && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#0c0d12", border: "1px solid var(--border-default)", padding: "20px", borderRadius: "8px", maxWidth: "400px", width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "8px" }}>
              <AlertTriangle size={16} style={{ color: "var(--error)" }} /> Confirm Deletion
            </h3>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              Are you sure you want to delete subtitle track **{trackToDelete.name}**? This action is permanent.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button className="glass-btn" onClick={() => setTrackToDelete(null)} style={{ fontSize: "11px", padding: "6px 12px" }}>
                Cancel
              </button>
              <button className="glass-btn" onClick={handleDeleteConfirm} style={{ background: "var(--error)", border: "none", color: "#fff", fontSize: "11px", padding: "6px 12px" }}>
                Delete Permanent
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
