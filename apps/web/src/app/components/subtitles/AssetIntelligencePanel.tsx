"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface Asset {
  id: string;
  name: string;
  type: string;
  url: string;
  tags: string[];
  embedding_vector: number[];
  file_hash: string;
  version: number;
  usage_count: number;
  character_match: string;
  voice_match: string;
  subtitle_match: string;
  scene_match: string;
  history: Array<{ version: number; timestamp: string; action: string }>;
}

interface Collection {
  name: string;
  asset_ids: string[];
}

interface Analytics {
  total_assets_registered: number;
  total_scenes_uses: number;
  average_uses_per_asset: number;
  metadata_accuracy_pct: number;
}

interface DuplicateMatch {
  original_asset_id: string;
  duplicate_asset_id: string;
  file_hash: string;
  reason: string;
}

interface AssetIntelligencePanelProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AssetIntelligencePanel: React.FC<AssetIntelligencePanelProps> = ({
  onLogMessage,
  onError,
}) => {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  // Search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [useVector, setUseVector] = useState<boolean>(true);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);

  // Details drawer
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  useEffect(() => {
    fetchHubData();
  }, []);

  const fetchHubData = async () => {
    try {
      const resA = await api.get("/asset-intelligence/assets");
      setAssets(resA.data.assets);

      const resD = await api.get("/asset-intelligence/duplicates");
      setDuplicates(resD.data.duplicates);

      const resC = await api.get("/asset-intelligence/collections");
      setCollections(resC.data.collections);

      const resAn = await api.get("/asset-intelligence/analytics");
      setAnalytics(resAn.data.metrics);
    } catch (err) {
      // Non-blocking error
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    try {
      const res = await api.post("/asset-intelligence/assets/search", {
        query: searchQuery,
        vector_search: useVector
      });
      setSearchResults(res.data.results);
      onLogMessage(`Semantic search returned ${res.data.count} matches.`);
    } catch (err) {
      onError("Failed to execute vector search query.");
    }
  };

  const handleAutoTag = async (assetId: string) => {
    try {
      const res = await api.post("/asset-intelligence/assets/tag", {
        asset_id: assetId
      });
      onLogMessage(`Auto-tagging complete for asset ${assetId}. New version: v${res.data.new_version}`);
      fetchHubData();
      
      // Update selected asset details if open
      if (selectedAssetId === assetId) {
        setSelectedAssetId(null);
        setTimeout(() => setSelectedAssetId(assetId), 100);
      }
    } catch (err) {
      onError("Auto-tagging pipeline failed.");
    }
  };

  const selectedAsset = assets.find(a => a.id === selectedAssetId);
  const displayedAssets: Asset[] = searchResults ? searchResults.map((r: any) => r.asset as Asset) : assets;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "240px 1fr 320px", gap: "20px", height: "70vh" }} className="animate-fade-in">
      
      {/* LEFT PANEL: Collections folders sidebar & Analytics */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "20px", overflowY: "auto" }}>
        
        {/* Analytics stats */}
        {analytics && (
          <div>
            <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Library Status</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "11px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Assets:</span>
                <strong>{analytics.total_assets_registered} files</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Total Uses:</span>
                <strong>{analytics.total_scenes_uses} scenes</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Avg Uses:</span>
                <strong>{analytics.average_uses_per_asset} uses/file</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Accuracy:</span>
                <strong style={{ color: "#10b981" }}>{analytics.metadata_accuracy_pct}%</strong>
              </div>
            </div>
          </div>
        )}

        {/* AI Collections Folders */}
        <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
          <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>AI Smart Collections</h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {collections.map((col, idx) => (
              <div
                key={idx}
                style={{
                  padding: "8px 12px",
                  borderRadius: "6px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--glass-border)",
                  fontSize: "12px",
                  cursor: "pointer"
                }}
                onClick={() => {
                  // Simulate filtering
                  const filtered = assets.filter(a => col.asset_ids.includes(a.id));
                  setSearchResults(filtered.map(a => ({ asset: a, similarity_score_pct: 100.0 })));
                  onLogMessage(`Selected collection: ${col.name}`);
                }}
              >
                📁 {col.name}
                <span style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                  {col.asset_ids.length} smart assets
                </span>
              </div>
            ))}
            {searchResults && (
              <button onClick={() => setSearchResults(null)} className="glass-btn glass-btn-secondary" style={{ fontSize: "10px", padding: "4px" }}>
                Reset Collection Filter
              </button>
            )}
          </div>
        </div>

      </div>

      {/* CENTER WORKSPACE: Search bar and asset grid */}
      <div style={{ display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto" }}>
        
        {/* Semantic search console */}
        <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px", background: "rgba(255,255,255,0.01)" }}>
          <div style={{ display: "flex", gap: "10px" }}>
            <input
              type="text"
              placeholder="Query semantic search... (e.g. 'cinematic sunset')"
              className="glass-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
            <button onClick={handleSearch} className="glass-btn" style={{ padding: "6px 16px", fontSize: "12px" }}>
              🔍 Semantic Query
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "15px", fontSize: "11px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <input type="checkbox" checked={useVector} onChange={e => setUseVector(e.target.checked)} />
              Enable Embedding Vector search matching
            </label>
            {searchResults && (
              <button onClick={() => { setSearchQuery(""); setSearchResults(null); }} style={{ background: "transparent", border: "none", color: "var(--accent-primary)", cursor: "pointer" }}>
                Clear Search
              </button>
            )}
          </div>
        </div>

        {/* Duplicates warning banner */}
        {duplicates.length > 0 && (
          <div style={{ background: "rgba(245,158,11,0.1)", border: "1px solid #f59e0b", padding: "10px 14px", borderRadius: "6px", fontSize: "12px", display: "flex", flexDirection: "column", gap: "5px" }}>
            <strong style={{ color: "#f59e0b" }}>⚠️ DUPLICATE ASSETS DETECTED IN WORKSPACE</strong>
            {duplicates.map((dup, i) => (
              <div key={i} style={{ color: "var(--text-secondary)", fontSize: "11px" }}>
                - File duplication: <code>{dup.duplicate_asset_id}</code> matches <code>{dup.original_asset_id}</code>. Hash: <code>{dup.file_hash.slice(0, 15)}...</code>
              </div>
            ))}
          </div>
        )}

        {/* Smart assets grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
          {displayedAssets.map(a => {
            const resultMatch = searchResults?.find(r => r.asset.id === a.id);
            const score = resultMatch ? resultMatch.similarity_score_pct : null;

            return (
              <div
                key={a.id}
                onClick={() => setSelectedAssetId(a.id)}
                className="glass-panel"
                style={{
                  padding: "16px",
                  cursor: "pointer",
                  border: selectedAssetId === a.id ? "2px solid var(--accent-primary)" : "1px solid var(--glass-border)",
                  background: selectedAssetId === a.id ? "rgba(0,136,255,0.08)" : "rgba(255,255,255,0.01)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  position: "relative"
                }}
              >
                {/* Similarity score badge */}
                {score !== null && (
                  <span style={{ position: "absolute", top: "10px", right: "10px", fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid #10b981", fontWeight: "bold" }}>
                    {score}% match
                  </span>
                )}

                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <div style={{ fontSize: "20px" }}>{a.type === "video" ? "📹" : "🎵"}</div>
                  <div>
                    <h5 style={{ fontSize: "13px", fontWeight: "bold" }}>{a.name}</h5>
                    <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>ID: {a.id} | Ver: v{a.version}</span>
                  </div>
                </div>

                {/* Tags */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {a.tags.map(tag => (
                    <span key={tag} className="badge badge-success" style={{ fontSize: "8px", padding: "1px 4px" }}>
                      {tag}
                    </span>
                  ))}
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", borderTop: "1px solid var(--glass-border)", paddingTop: "8px", marginTop: "4px", color: "var(--text-muted)" }}>
                  <span>Usage: <strong>{a.usage_count} scenes</strong></span>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleAutoTag(a.id); }}
                    className="glass-btn glass-btn-secondary"
                    style={{ fontSize: "9px", padding: "2px 6px" }}
                  >
                    Auto-Tag
                  </button>
                </div>

              </div>
            );
          })}
        </div>

      </div>

      {/* RIGHT PANEL: Metadata Inspector & Version history */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto" }}>
        <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Intelligence Inspector</h3>

        {selectedAsset ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            
            {/* Semantic character/voice matches */}
            <div style={{ background: "rgba(0,0,0,0.2)", padding: "10px", borderRadius: "6px" }}>
              <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>AI Matching Recognitions</h4>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "11px" }}>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>Character:</span>
                  <div style={{ fontWeight: "bold" }}>👤 {selectedAsset.character_match}</div>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>Voice Profile:</span>
                  <div style={{ fontWeight: "bold" }}>🗣️ {selectedAsset.voice_match}</div>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>Subtitle Text:</span>
                  <div style={{ fontWeight: "bold", fontStyle: "italic" }}>💬 {selectedAsset.subtitle_match}</div>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>Timeline Scene:</span>
                  <div style={{ fontWeight: "bold" }}>🎬 {selectedAsset.scene_match}</div>
                </div>
              </div>
            </div>

            {/* Embedding Vector inspect */}
            <div>
              <span style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>Vector Embedding</span>
              <div style={{ fontSize: "10px", fontFamily: "monospace", color: "#a9b1d6", background: "rgba(0,0,0,0.3)", padding: "8px", borderRadius: "4px", overflowX: "auto" }}>
                [{selectedAsset.embedding_vector.join(", ")}]
              </div>
            </div>

            {/* File Hash inspect */}
            <div>
              <span style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>SHA-256 File Hash</span>
              <div style={{ fontSize: "9px", fontFamily: "monospace", wordBreak: "break-all", background: "rgba(0,0,0,0.3)", padding: "8px", borderRadius: "4px" }}>
                {selectedAsset.file_hash}
              </div>
            </div>

            {/* Edit version history logs */}
            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
              <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Asset Version History</h4>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "150px", overflowY: "auto" }}>
                {selectedAsset.history.map((h, i) => (
                  <div key={i} style={{ fontSize: "10px", borderBottom: "1px dashed var(--glass-border)", paddingBottom: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <strong>v{h.version} | {h.action}</strong>
                    </div>
                    <span style={{ color: "var(--text-muted)" }}>{h.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        ) : (
          <div style={{ color: "var(--text-muted)", fontSize: "12px", textAlign: "center", padding: "20px 0" }}>
            Select an asset in grid to inspect intelligent embeddings.
          </div>
        )}

      </div>

    </div>
  );
};
