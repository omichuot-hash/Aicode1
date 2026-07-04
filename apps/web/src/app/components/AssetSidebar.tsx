"use client";

import React, { useState, useEffect } from "react";
import { api } from "../auth-context";

interface MediaAsset {
  id: string;
  project_id: string;
  file_url: string;
  file_type: "video" | "audio" | "image";
  filename: string;
  duration_seconds: number;
}

interface AssetSidebarProps {
  projectId: string;
  onAddAssetToSequencer: (asset: MediaAsset) => void;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AssetSidebar: React.FC<AssetSidebarProps> = ({
  projectId,
  onAddAssetToSequencer,
  onLogMessage,
  onError,
}) => {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [activeFilter, setActiveFilter] = useState<"video" | "audio" | "image">("video");
  
  // Form states for manually registering metadata mock assets
  const [uploading, setUploading] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [newFileUrl, setNewFileUrl] = useState("");
  const [newDuration, setNewDuration] = useState("5.0");

  const fetchAssets = async () => {
    if (!projectId) return;
    try {
      const res = await api.get(`/projects/${projectId}/assets`);
      setAssets(res.data);
    } catch (err: any) {
      // Fallback local initial state if offline or during local testing
      setAssets([
        { id: "v_fallback_1", project_id: projectId, file_url: "/storage/videos/scene1.mp4", file_type: "video", filename: "scene_1_shot_1.mp4", duration_seconds: 5.0 },
        { id: "a_fallback_1", project_id: projectId, file_url: "/storage/audio/dial1.wav", file_type: "audio", filename: "commander_dial_01.wav", duration_seconds: 4.2 }
      ]);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [projectId]);

  const handleRegisterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !newFilename.trim() || !newFileUrl.trim()) {
      onError("Please input asset filename and reference URL.");
      return;
    }
    setUploading(true);
    onError("");
    try {
      const res = await api.post(`/projects/${projectId}/assets`, {
        filename: newFilename,
        file_url: newFileUrl,
        file_type: activeFilter,
        duration_seconds: parseFloat(newDuration) || 0.0,
      });
      onLogMessage(`Registered new asset: ${res.data.filename}`);
      setNewFilename("");
      setNewFileUrl("");
      fetchAssets();
    } catch (err: any) {
      onError("Failed to register media asset reference.");
    } finally {
      setUploading(false);
    }
  };

  const filteredAssets = assets.filter((a) => a.file_type === activeFilter);

  return (
    <div
      className="glass-card"
      style={{
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        minHeight: "400px",
      }}
    >
      <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#fff", margin: 0 }}>
        📁 Workspace Asset Library
      </h3>

      {/* Filter Tabs */}
      <div style={{ display: "flex", gap: "6px" }}>
        {(["video", "audio", "image"] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className="glass-btn"
            style={{
              flex: 1,
              padding: "6px",
              fontSize: "11px",
              background: activeFilter === filter ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.03)",
              border: activeFilter === filter ? "1px solid var(--accent-primary)" : "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {filter.toUpperCase()}S
          </button>
        ))}
      </div>

      {/* Asset List */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          maxHeight: "180px",
          overflowY: "auto",
          paddingRight: "4px",
        }}
      >
        {filteredAssets.map((asset) => (
          <div
            key={asset.id}
            style={{
              padding: "10px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.04)",
              borderRadius: "6px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "600",
                  color: "rgba(255,255,255,0.8)",
                  wordBreak: "break-all",
                }}
              >
                {asset.filename}
              </span>
              <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }}>
                {asset.duration_seconds}s
              </span>
            </div>
            <button
              onClick={() => onAddAssetToSequencer(asset)}
              className="glass-btn"
              style={{
                padding: "4px 8px",
                fontSize: "10px",
                color: "var(--accent-primary)",
                border: "1px solid var(--accent-primary)",
                alignSelf: "flex-end",
              }}
            >
              Add to Sequencer +
            </button>
          </div>
        ))}
        {filteredAssets.length === 0 && (
          <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.25)", textAlign: "center", padding: "10px" }}>
            No assets registered yet in this category.
          </span>
        )}
      </div>

      {/* Asset Ingestion / Metadata Register Form */}
      <div
        style={{
          borderTop: "1px solid rgba(255,255,255,0.06)",
          paddingTop: "12px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <span style={{ fontSize: "11px", fontWeight: "600", color: "rgba(255,255,255,0.45)" }}>
          Register Media Asset metadata
        </span>
        <form onSubmit={handleRegisterAsset} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <input
            type="text"
            className="glass-input"
            placeholder="Filename (e.g. shot1.mp4)"
            style={{ fontSize: "11px", padding: "6px" }}
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
          />
          <input
            type="text"
            className="glass-input"
            placeholder="File S3 Reference URL"
            style={{ fontSize: "11px", padding: "6px" }}
            value={newFileUrl}
            onChange={(e) => setNewFileUrl(e.target.value)}
          />
          {activeFilter !== "image" && (
            <input
              type="number"
              step="0.1"
              className="glass-input"
              placeholder="Duration in seconds"
              style={{ fontSize: "11px", padding: "6px" }}
              value={newDuration}
              onChange={(e) => setNewDuration(e.target.value)}
            />
          )}
          <button
            type="submit"
            disabled={uploading}
            className="glass-btn"
            style={{ padding: "6px 12px", fontSize: "11px" }}
          >
            {uploading ? "Registering..." : "Register Metadata Reference"}
          </button>
        </form>
      </div>
    </div>
  );
};
