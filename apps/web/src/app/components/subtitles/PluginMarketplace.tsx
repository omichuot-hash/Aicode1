"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface Review {
  user: string;
  rating: number;
  comment: string;
}

interface Plugin {
  id: string;
  name: string;
  version: string;
  category: string;
  description: string;
  compatibility: string;
  signature_verified: boolean;
  rating: number;
  reviews: Review[];
  installed: boolean;
}

interface PluginMarketplaceProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const PluginMarketplace: React.FC<PluginMarketplaceProps> = ({
  onLogMessage,
  onError,
}) => {
  const [activeTab, setActiveTab] = useState<"marketplace" | "developer">("marketplace");
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Review state
  const [reviewPluginId, setReviewPluginId] = useState<string | null>(null);
  const [newRating, setNewRating] = useState<number>(5);
  const [newComment, setNewComment] = useState<string>("");

  // Sandbox testing state
  const [sandboxCode, setSandboxCode] = useState<string>(`@plugin_hook("pre_tts")\ndef filter_text(payload):\n    payload["text"] = payload.get("text", "") + " [Sandboxed Filter]"\n    return payload`);
  const [sandboxHook, setSandboxHook] = useState<string>("pre_tts");
  const [sandboxPayload, setSandboxPayload] = useState<string>(`{\n  "text": "Hello world"\n}`);
  const [sandboxResult, setSandboxResult] = useState<any>(null);
  const [sandboxError, setSandboxError] = useState<string | null>(null);

  // Template / Sign state
  const [generatedName, setGeneratedName] = useState<string>("custom_filter");
  const [generatedCategory, setGeneratedCategory] = useState<string>("voice");

  useEffect(() => {
    fetchPlugins();
  }, [categoryFilter, searchQuery]);

  const fetchPlugins = async () => {
    try {
      let url = "/marketplace/plugins";
      const params: string[] = [];
      if (categoryFilter !== "all") {
        params.push(`category=${categoryFilter}`);
      }
      if (searchQuery) {
        params.push(`search=${searchQuery}`);
      }
      if (params.length > 0) {
        url += `?${params.join("&")}`;
      }
      const res = await api.get(url);
      setPlugins(res.data.plugins);
    } catch (e) {
      onError("Failed to fetch marketplace plugins.");
    }
  };

  const handleInstall = async (pluginId: string) => {
    try {
      await api.post("/marketplace/plugins/install", { plugin_id: pluginId });
      onLogMessage(`Installed plugin: ${pluginId}`);
      fetchPlugins();
    } catch (e: any) {
      onError(e.response?.data?.detail || "Install failed.");
    }
  };

  const handleUninstall = async (pluginId: string) => {
    try {
      await api.post("/marketplace/plugins/uninstall", { plugin_id: pluginId });
      onLogMessage(`Uninstalled plugin: ${pluginId}`);
      fetchPlugins();
    } catch (e: any) {
      onError(e.response?.data?.detail || "Uninstall failed.");
    }
  };

  const handleUpdate = async (pluginId: string, nextVersion: string) => {
    try {
      await api.post("/marketplace/plugins/update", { plugin_id: pluginId, target_version: nextVersion });
      onLogMessage(`Updated plugin ${pluginId} to version ${nextVersion}`);
      fetchPlugins();
    } catch (e: any) {
      onError(e.response?.data?.detail || "Update failed.");
    }
  };

  const handleAddReview = async () => {
    if (!reviewPluginId) return;
    try {
      await api.post(`/marketplace/plugins/${reviewPluginId}/review`, {
        rating: newRating,
        comment: newComment
      });
      onLogMessage("Review submitted successfully.");
      setReviewPluginId(null);
      setNewComment("");
      setNewRating(5);
      fetchPlugins();
    } catch (e: any) {
      onError("Failed to submit review.");
    }
  };

  const handleRunSandbox = async () => {
    setSandboxResult(null);
    setSandboxError(null);
    try {
      let parsedPayload = {};
      try {
        parsedPayload = JSON.parse(sandboxPayload);
      } catch (jsonErr) {
        setSandboxError("Invalid JSON input payload data format.");
        return;
      }

      const res = await api.post("/marketplace/plugins/sandbox/test", {
        code_content: sandboxCode,
        hook_name: sandboxHook,
        payload_data: parsedPayload
      });
      setSandboxResult(res.data.result);
      onLogMessage("Sandbox execution successful.");
    } catch (e: any) {
      setSandboxError(e.response?.data?.detail || "Sandbox execution failed.");
    }
  };

  const handleGenerateTemplate = () => {
    const code = `@plugin_hook("pre_render")\ndef on_pre_render(payload):\n    # Category: ${generatedCategory}\n    # Plugin: ${generatedName}\n    payload["resolution"] = "1920x1080"\n    payload["render_optimized"] = True\n    return payload`;
    setSandboxCode(code);
    setSandboxHook("pre_render");
    setSandboxPayload(`{\n  "resolution": "1280x720"\n}`);
    onLogMessage("Template generated in workspace.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }} className="animate-fade-in">
      
      {/* Tabs */}
      <div className="glass-panel" style={{ padding: "8px 16px", display: "flex", gap: "8px" }}>
        <button
          onClick={() => setActiveTab("marketplace")}
          className="glass-btn"
          style={{
            fontSize: "12px",
            padding: "6px 14px",
            background: activeTab === "marketplace" ? "rgba(0,136,255,0.15)" : "transparent",
            border: activeTab === "marketplace" ? "1px solid var(--accent-primary)" : "1px solid var(--glass-border)",
            color: activeTab === "marketplace" ? "var(--accent-primary)" : "var(--text-secondary)"
          }}
        >
          🌐 Plugin Marketplace
        </button>
        <button
          onClick={() => setActiveTab("developer")}
          className="glass-btn"
          style={{
            fontSize: "12px",
            padding: "6px 14px",
            background: activeTab === "developer" ? "rgba(0,136,255,0.15)" : "transparent",
            border: activeTab === "developer" ? "1px solid var(--accent-primary)" : "1px solid var(--glass-border)",
            color: activeTab === "developer" ? "var(--accent-primary)" : "var(--text-secondary)"
          }}
        >
          🛠️ Developer Tools & Sandbox
        </button>
      </div>

      {activeTab === "marketplace" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Controls */}
          <div className="glass-panel" style={{ padding: "16px", display: "flex", flexWrap: "wrap", gap: "15px", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              {["all", "subtitles", "voice", "video"].map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className="glass-btn glass-btn-secondary"
                  style={{
                    fontSize: "11px",
                    padding: "4px 10px",
                    background: categoryFilter === cat ? "rgba(255,255,255,0.1)" : "transparent"
                  }}
                >
                  {cat.toUpperCase()}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Search plugins..."
              className="glass-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ maxWidth: "250px", fontSize: "12px", padding: "6px 12px" }}
            />
          </div>

          {/* Plugin Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
            {plugins.map(p => (
              <div key={p.id} className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px", background: "rgba(255,255,255,0.01)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "4px" }}>{p.name}</h3>
                    <p style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase" }}>{p.category} | Version {p.version}</p>
                  </div>
                  
                  {p.signature_verified ? (
                    <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: "rgba(16,185,129,0.15)", border: "1px solid #10b981", color: "#10b981", fontWeight: "bold" }}>
                      ✓ SECURE SIGNATURE
                    </span>
                  ) : (
                    <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: "rgba(245,158,11,0.15)", border: "1px solid #f59e0b", color: "#f59e0b", fontWeight: "bold" }}>
                      ⚠ UNSIGNED
                    </span>
                  )}
                </div>

                <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>{p.description}</p>
                <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>Compatibility: {p.compatibility}</div>

                {/* Rating summary */}
                <div style={{ display: "flex", gap: "10px", alignItems: "center", fontSize: "12px" }}>
                  <span style={{ color: "#f59e0b", fontWeight: "bold" }}>★ {p.rating}</span>
                  <span style={{ color: "var(--text-muted)" }}>({p.reviews.length} reviews)</span>
                  <button onClick={() => setReviewPluginId(p.id)} className="glass-btn glass-btn-secondary" style={{ fontSize: "10px", padding: "2px 6px" }}>Write Review</button>
                </div>

                {/* Action buttons */}
                <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                  {p.installed ? (
                    <>
                      <button onClick={() => handleUninstall(p.id)} className="glass-btn" style={{ flex: 1, borderColor: "var(--accent-error)", color: "var(--accent-error)" }}>
                        Uninstall
                      </button>
                      <button onClick={() => handleUpdate(p.id, p.version)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>
                        Sync/Update
                      </button>
                    </>
                  ) : (
                    <button onClick={() => handleInstall(p.id)} className="glass-btn" style={{ flex: 1, borderColor: "var(--accent-primary)", color: "var(--accent-primary)" }}>
                      Install Plugin
                    </button>
                  )}
                </div>

                {/* Reviews List */}
                {p.reviews.length > 0 && (
                  <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "10px", marginTop: "5px" }}>
                    <h5 style={{ fontSize: "11px", fontWeight: "700", marginBottom: "6px", color: "var(--text-muted)" }}>User Reviews</h5>
                    {p.reviews.map((r, ri) => (
                      <div key={ri} style={{ fontSize: "11px", marginBottom: "6px" }}>
                        <span style={{ fontWeight: "700" }}>{r.user}</span> <span style={{ color: "#f59e0b" }}>★ {r.rating}</span>
                        <p style={{ color: "var(--text-secondary)", margin: "2px 0 0 0" }}>{r.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review Modal Dialog */}
      {reviewPluginId && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <div className="glass-panel" style={{ padding: "25px", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Add Review</h3>
            <div>
              <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>Rating (1 - 5 stars)</label>
              <select value={newRating} onChange={e => setNewRating(parseInt(e.target.value))} className="glass-input" style={{ background: "#1a1a24" }}>
                {[1, 2, 3, 4, 5].map(n => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>Comments</label>
              <textarea
                className="glass-input"
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                placeholder="Share your experience..."
                style={{ minHeight: "80px", fontSize: "12px" }}
              />
            </div>
            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button onClick={handleAddReview} className="glass-btn" style={{ flex: 1 }}>Submit Review</button>
              <button onClick={() => setReviewPluginId(null)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "developer" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "25px" }}>
          {/* IDE Editor view */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Plugin SDK Workspace</h3>
            <textarea
              className="glass-input"
              value={sandboxCode}
              onChange={e => setSandboxCode(e.target.value)}
              placeholder="Paste python plugin code here..."
              style={{ minHeight: "350px", fontFamily: "monospace", fontSize: "12px", color: "#a9b1d6", background: "#0e0e16" }}
            />
            
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={handleRunSandbox} className="glass-btn" style={{ flex: 1, borderColor: "var(--accent-primary)", color: "var(--accent-primary)" }}>
                🚀 Run Sandboxed Test
              </button>
            </div>
          </div>

          {/* Sandbox Config & Console logs */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            
            {/* Template generator */}
            <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Plugin Boilerplate Generator</h4>
              <div style={{ display: "flex", gap: "10px" }}>
                <input
                  type="text"
                  placeholder="Plugin class name..."
                  className="glass-input"
                  value={generatedName}
                  onChange={e => setGeneratedName(e.target.value)}
                  style={{ fontSize: "12px" }}
                />
                <select
                  value={generatedCategory}
                  onChange={e => setGeneratedCategory(e.target.value)}
                  className="glass-input"
                  style={{ fontSize: "12px", background: "#1a1a24" }}
                >
                  <option value="workflow">Workflow</option>
                  <option value="voice">Voice</option>
                  <option value="subtitles">Subtitles</option>
                  <option value="video">Video</option>
                  <option value="render">Render</option>
                </select>
              </div>
              <button onClick={handleGenerateTemplate} className="glass-btn" style={{ fontSize: "12px" }}>
                Compile Template
              </button>
            </div>

            {/* Test Payload Parameters */}
            <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Sandbox Input Config</h4>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px", color: "var(--text-muted)" }}>Target Hook Trigger</label>
                <select value={sandboxHook} onChange={e => setSandboxHook(e.target.value)} className="glass-input" style={{ fontSize: "12px", background: "#1a1a24" }}>
                  <option value="pre_render">pre_render</option>
                  <option value="post_render">post_render</option>
                  <option value="pre_tts">pre_tts</option>
                  <option value="post_tts">post_tts</option>
                  <option value="pre_diffusion">pre_diffusion</option>
                  <option value="agent_hook">agent_hook</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px", color: "var(--text-muted)" }}>JSON Payload Data</label>
                <textarea
                  className="glass-input"
                  value={sandboxPayload}
                  onChange={e => setSandboxPayload(e.target.value)}
                  style={{ minHeight: "100px", fontFamily: "monospace", fontSize: "12px" }}
                />
              </div>
            </div>

            {/* Console Log Terminal */}
            <div className="glass-panel" style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Sandbox Console Output</h4>
              
              <div style={{ flex: 1, minHeight: "120px", background: "#050508", padding: "12px", border: "1px solid var(--glass-border)", borderRadius: "6px", fontFamily: "monospace", fontSize: "11px", overflowY: "auto" }}>
                {sandboxError && (
                  <div style={{ color: "var(--accent-error)" }}>[ERROR] {sandboxError}</div>
                )}
                {sandboxResult && (
                  <div style={{ color: "var(--accent-success)" }}>
                    [SUCCESS] Hook Executed.<br/>
                    Result Payload:<br/>
                    <pre style={{ margin: "5px 0 0 0", color: "#a9b1d6" }}>{JSON.stringify(sandboxResult, null, 2)}</pre>
                  </div>
                )}
                {!sandboxError && !sandboxResult && (
                  <div style={{ color: "var(--text-muted)" }}>Idle. Run tests to display sandboxed outputs.</div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
