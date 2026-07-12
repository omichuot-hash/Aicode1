"use client";

import React, { useState, useEffect, useCallback } from "react";
import { api } from "../../auth-context";

// ─── Types ───────────────────────────────────────────────────────────────────

interface CatalogItem {
  id: string;
  name: string;
  category: string;
  publisher: string;
  version: string;
  latest_version: string;
  description: string;
  tags: string[];
  price: number;
  license: string;
  installs: number;
  rating: number;
  featured?: boolean;
  installed?: boolean;
  update_available?: boolean;
  dependencies: string[];
  compatibility: string;
  signature_verified: boolean;
  published_at: string;
  updated_at: string;
}

interface Category {
  id: string;
  label: string;
  icon: string;
  description: string;
  item_count: number;
  installed_count: number;
}

interface InstalledItem {
  id: string;
  name: string;
  category: string;
  version: string;
  latest_version: string;
  installed_at: string;
  installed_by: string;
  update_available: boolean;
  category_label: string;
}

interface AnalyticsOverview {
  summary: {
    total_items: number;
    total_installs: number;
    total_publishers: number;
    total_installed_by_workspace: number;
    avg_catalog_rating: number;
  };
  top_downloaded: { id: string; name: string; installs: number; category: string }[];
  top_rated: { id: string; name: string; rating: number; category: string }[];
  category_breakdown: {
    category: string; label: string; icon: string;
    item_count: number; total_installs: number; avg_rating: number;
  }[];
}

interface PublisherStats {
  published_items: number;
  total_installs: number;
  average_rating: number;
  total_reviews: number;
}

interface MarketplaceDashboardProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

type SubTab = "discover" | "browse" | "installed" | "publisher" | "analytics";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const StarRating: React.FC<{ rating: number; size?: number }> = ({ rating, size = 12 }) => {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return (
    <span style={{ fontSize: `${size}px`, color: "#f59e0b" }}>
      {"★".repeat(full)}
      {half ? "½" : ""}
      {"☆".repeat(5 - full - (half ? 1 : 0))}
    </span>
  );
};

const CategoryBadge: React.FC<{ category: string; icon?: string }> = ({ category, icon }) => {
  const colors: Record<string, string> = {
    plugin: "#6366f1", ai_model: "#8b5cf6", prompt: "#06b6d4",
    workflow: "#10b981", subtitle_style: "#f59e0b", character: "#ec4899",
    voice: "#14b8a6", asset: "#f97316", theme: "#a855f7", community_template: "#3b82f6"
  };
  const color = colors[category] || "#6b7280";
  return (
    <span style={{
      background: `${color}22`, color: color, border: `1px solid ${color}44`,
      fontSize: "9px", padding: "2px 7px", borderRadius: "10px", fontWeight: "600",
      textTransform: "uppercase", letterSpacing: "0.05em"
    }}>
      {icon && `${icon} `}{category.replace("_", " ")}
    </span>
  );
};

const KpiCard: React.FC<{ label: string; value: string | number; sub?: string; accent?: string }> = ({
  label, value, sub, accent = "#6366f1"
}) => (
  <div className="glass-panel" style={{ padding: "14px", borderLeft: `3px solid ${accent}` }}>
    <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>{label}</div>
    <div style={{ fontSize: "22px", fontWeight: "800", color: accent }}>{value}</div>
    {sub && <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>{sub}</div>}
  </div>
);

// ─── Item Card ────────────────────────────────────────────────────────────────

const ItemCard: React.FC<{
  item: CatalogItem;
  onInstall: (id: string) => void;
  onUninstall: (id: string) => void;
  onUpdate: (id: string) => void;
  installing?: string;
}> = ({ item, onInstall, onUninstall, onUpdate, installing }) => {
  const isBusy = installing === item.id;
  return (
    <div className="glass-panel" style={{
      padding: "16px", display: "flex", flexDirection: "column", gap: "10px",
      borderTop: item.featured ? "2px solid #f59e0b" : "none",
      position: "relative"
    }}>
      {item.featured && (
        <span style={{
          position: "absolute", top: "8px", right: "10px",
          fontSize: "9px", color: "#f59e0b", fontWeight: "700"
        }}>⭐ FEATURED</span>
      )}
      <div style={{ display: "flex", alignItems: "start", gap: "10px" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: "13px", fontWeight: "700", marginBottom: "3px" }}>{item.name}</div>
          <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>by {item.publisher}</div>
        </div>
        <CategoryBadge category={item.category} />
      </div>
      <div style={{ fontSize: "11px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
        {item.description.length > 100 ? item.description.slice(0, 100) + "…" : item.description}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "3px" }}>
        {item.tags.slice(0, 4).map(t => (
          <code key={t} style={{
            fontSize: "9px", background: "rgba(255,255,255,0.04)",
            padding: "1px 5px", borderRadius: "3px", color: "var(--text-muted)"
          }}>{t}</code>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <StarRating rating={item.rating} />
          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
            {item.installs.toLocaleString()} installs
          </span>
          {item.signature_verified && (
            <span style={{ fontSize: "9px", color: "#10b981" }}>✓ Verified</span>
          )}
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {item.update_available && (
            <button onClick={() => onUpdate(item.id)} className="glass-btn"
              style={{ fontSize: "9px", padding: "3px 8px", background: "rgba(245,158,11,0.15)", color: "#f59e0b", border: "1px solid #f59e0b" }}>
              ↑ Update
            </button>
          )}
          {item.installed ? (
            <button onClick={() => onUninstall(item.id)} className="glass-btn glass-btn-secondary"
              style={{ fontSize: "9px", padding: "3px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
              Uninstall
            </button>
          ) : (
            <button onClick={() => onInstall(item.id)} className="glass-btn"
              disabled={isBusy}
              style={{ fontSize: "9px", padding: "3px 10px" }}>
              {isBusy ? "Installing…" : "Install"}
            </button>
          )}
        </div>
      </div>
      {item.dependencies.length > 0 && (
        <div style={{ fontSize: "9px", color: "var(--text-muted)" }}>
          Requires: {item.dependencies.join(", ")}
        </div>
      )}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export const MarketplaceDashboard: React.FC<MarketplaceDashboardProps> = ({ onLogMessage, onError }) => {
  const [subTab, setSubTab] = useState<SubTab>("discover");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [featured, setFeatured] = useState<CatalogItem[]>([]);
  const [trending, setTrending] = useState<CatalogItem[]>([]);
  const [installed, setInstalled] = useState<InstalledItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [pubStats, setPubStats] = useState<PublisherStats | null>(null);
  const [pubItems, setPubItems] = useState<CatalogItem[]>([]);

  // Browse filters
  const [filterCat, setFilterCat] = useState<string>("");
  const [searchQ, setSearchQ] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("installs");
  const [installing, setInstalling] = useState<string>("");

  // Publisher form
  const [pubName, setPubName] = useState("");
  const [pubDesc, setPubDesc] = useState("");
  const [pubCategory, setPubCategory] = useState("plugin");
  const [pubVersion, setPubVersion] = useState("1.0.0");
  const [pubTags, setPubTags] = useState("");
  const [pubLicense, setPubLicense] = useState("MIT");
  const [pubLoading, setPubLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get("/marketplace/hub/categories");
      setCategories(res.data.categories);
    } catch { /* non-blocking */ }
  }, []);

  const fetchFeatured = useCallback(async () => {
    try {
      const res = await api.get("/marketplace/hub/featured");
      setFeatured(res.data.featured || []);
      setTrending(res.data.trending || []);
    } catch { /* non-blocking */ }
  }, []);

  const fetchCatalog = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterCat) params.append("category", filterCat);
      if (searchQ) params.append("search", searchQ);
      if (sortBy) params.append("sort", sortBy);
      const res = await api.get(`/marketplace/hub/catalog?${params.toString()}`);
      setItems(res.data.items || []);
    } catch { /* non-blocking */ }
  }, [filterCat, searchQ, sortBy]);

  const fetchInstalled = useCallback(async () => {
    try {
      const res = await api.get("/marketplace/hub/installed");
      setInstalled(res.data.installed || []);
    } catch { /* non-blocking */ }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await api.get("/marketplace/hub/analytics/overview");
      setAnalytics(res.data);
    } catch { /* non-blocking */ }
  }, []);

  const fetchPublisher = useCallback(async () => {
    try {
      const [statsRes, itemsRes] = await Promise.all([
        api.get("/marketplace/hub/publisher/stats"),
        api.get("/marketplace/hub/publisher/my-items"),
      ]);
      setPubStats(statsRes.data);
      setPubItems(itemsRes.data.items || []);
    } catch { /* non-blocking */ }
  }, []);

  useEffect(() => {
    fetchCategories();
    fetchFeatured();
  }, [fetchCategories, fetchFeatured]);

  useEffect(() => {
    if (subTab === "browse") fetchCatalog();
    if (subTab === "installed") fetchInstalled();
    if (subTab === "analytics") fetchAnalytics();
    if (subTab === "publisher") fetchPublisher();
    if (subTab === "discover") { fetchCategories(); fetchFeatured(); }
  }, [subTab, fetchCatalog, fetchInstalled, fetchAnalytics, fetchPublisher, fetchCategories, fetchFeatured]);

  useEffect(() => {
    if (subTab === "browse") fetchCatalog();
  }, [filterCat, searchQ, sortBy, subTab, fetchCatalog]);

  // ─── Actions ───────────────────────────────────────────────────────────────
  const handleInstall = async (itemId: string) => {
    setInstalling(itemId);
    try {
      const res = await api.post("/marketplace/hub/install", { item_id: itemId, resolve_dependencies: true });
      const d = res.data;
      onLogMessage(`✅ Installed "${d.name}" v${d.version}${d.dependencies_installed?.length ? ` (+${d.dependencies_installed.length} deps)` : ""}`);
      fetchCatalog(); fetchInstalled();
    } catch { onError("Failed to install item."); }
    setInstalling("");
  };

  const handleUninstall = async (itemId: string) => {
    try {
      const res = await api.post("/marketplace/hub/uninstall", { item_id: itemId });
      onLogMessage(`🗑️ Uninstalled "${res.data.name}"`);
      fetchCatalog(); fetchInstalled();
    } catch { onError("Failed to uninstall."); }
  };

  const handleUpdate = async (itemId: string) => {
    try {
      const res = await api.post("/marketplace/hub/update", { item_id: itemId });
      onLogMessage(`⬆️ Updated to v${res.data.new_version}`);
      fetchInstalled();
    } catch { onError("Failed to update item."); }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPubLoading(true);
    try {
      const res = await api.post("/marketplace/hub/publish", {
        name: pubName, category: pubCategory, description: pubDesc,
        version: pubVersion, license: pubLicense,
        tags: pubTags.split(",").map(t => t.trim()).filter(Boolean),
      });
      onLogMessage(`📤 Published "${pubName}" to marketplace (ID: ${res.data.item_id})`);
      setPubName(""); setPubDesc(""); setPubTags("");
      fetchPublisher();
    } catch { onError("Failed to publish item."); }
    setPubLoading(false);
  };

  // ─── Sub-tab nav ───────────────────────────────────────────────────────────
  const subTabs: { key: SubTab; label: string }[] = [
    { key: "discover", label: "🏪 Discover" },
    { key: "browse", label: "📦 Browse" },
    { key: "installed", label: "✅ Installed" },
    { key: "publisher", label: "📤 Publisher" },
    { key: "analytics", label: "📊 Analytics" },
  ];

  return (
    <div className="animate-fade-in" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

      {/* Sub-tab nav */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {subTabs.map(t => (
          <button key={t.key} onClick={() => setSubTab(t.key)}
            className={`glass-btn ${subTab === t.key ? "" : "glass-btn-secondary"}`}
            style={{ padding: "7px 14px", fontSize: "12px" }}>
            {t.label}
            {t.key === "installed" && installed.length > 0 && (
              <span style={{
                marginLeft: "6px", background: "#6366f1", color: "#fff",
                fontSize: "9px", padding: "1px 5px", borderRadius: "8px"
              }}>{installed.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ─── DISCOVER ──────────────────────────────────────────────────────── */}
      {subTab === "discover" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Hero banner */}
          <div className="glass-panel" style={{
            padding: "28px 32px",
            background: "linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(139,92,246,0.15) 50%, rgba(6,182,212,0.1) 100%)",
            borderLeft: "4px solid #6366f1"
          }}>
            <h2 style={{ fontSize: "22px", fontWeight: "800", marginBottom: "8px" }}>
              🏪 FilmAI Studio Marketplace
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "16px" }}>
              Discover, install and publish plugins, AI models, prompts, workflows, styles, characters, voices, assets and themes.
            </p>
            <div style={{ display: "flex", gap: "20px", fontSize: "12px" }}>
              <span style={{ color: "#10b981" }}>✓ {categories.reduce((a, c) => a + c.item_count, 0)} Items Available</span>
              <span style={{ color: "#6366f1" }}>✓ {categories.length} Categories</span>
              <span style={{ color: "#f59e0b" }}>✓ One-Click Install</span>
              <span style={{ color: "#06b6d4" }}>✓ Community Publisher</span>
            </div>
          </div>

          {/* Category grid */}
          <div>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>Browse Categories</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px" }}>
              {categories.map(cat => (
                <button key={cat.id}
                  onClick={() => { setFilterCat(cat.id); setSubTab("browse"); }}
                  className="glass-panel"
                  style={{
                    textAlign: "center", padding: "16px 10px", cursor: "pointer",
                    border: "1px solid var(--glass-border)", background: "none",
                    color: "var(--text-primary)", transition: "all 0.2s"
                  }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = "#6366f1")}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = "var(--glass-border)")}
                >
                  <div style={{ fontSize: "24px", marginBottom: "6px" }}>{cat.icon}</div>
                  <div style={{ fontSize: "11px", fontWeight: "700", marginBottom: "2px" }}>{cat.label}</div>
                  <div style={{ fontSize: "10px", color: "#6366f1" }}>{cat.item_count} items</div>
                  {cat.installed_count > 0 && (
                    <div style={{ fontSize: "9px", color: "#10b981", marginTop: "2px" }}>
                      {cat.installed_count} installed
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Featured items */}
          {featured.length > 0 && (
            <div>
              <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>⭐ Featured</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
                {featured.slice(0, 6).map(item => (
                  <ItemCard key={item.id} item={item}
                    onInstall={handleInstall} onUninstall={handleUninstall} onUpdate={handleUpdate}
                    installing={installing} />
                ))}
              </div>
            </div>
          )}

          {/* Trending */}
          {trending.length > 0 && (
            <div>
              <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "14px" }}>🔥 Trending</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {trending.slice(0, 5).map((item, idx) => (
                  <div key={item.id} className="glass-panel" style={{
                    display: "flex", alignItems: "center", gap: "14px", padding: "12px 16px"
                  }}>
                    <span style={{ fontSize: "18px", fontWeight: "900", color: "var(--text-muted)", minWidth: "24px" }}>
                      {idx + 1}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "12px", fontWeight: "700" }}>{item.name}</div>
                      <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>{item.publisher}</div>
                    </div>
                    <CategoryBadge category={item.category} />
                    <span style={{ fontSize: "11px", color: "#f59e0b" }}>★ {item.rating}</span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{item.installs.toLocaleString()}</span>
                    <button onClick={() => handleInstall(item.id)} className="glass-btn"
                      disabled={!!item.installed || installing === item.id}
                      style={{ fontSize: "10px", padding: "4px 12px" }}>
                      {item.installed ? "Installed ✓" : "Install"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── BROWSE ────────────────────────────────────────────────────────── */}
      {subTab === "browse" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Filters bar */}
          <div className="glass-panel" style={{ padding: "14px", display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <input className="glass-input" placeholder="🔍 Search marketplace…" value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              style={{ flex: "1 1 200px", padding: "7px 12px", fontSize: "12px" }} />
            <select className="glass-input" value={filterCat} onChange={e => setFilterCat(e.target.value)}
              style={{ background: "#1a1a24", fontSize: "12px", padding: "7px 10px", minWidth: "150px" }}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
            <select className="glass-input" value={sortBy} onChange={e => setSortBy(e.target.value)}
              style={{ background: "#1a1a24", fontSize: "12px", padding: "7px 10px", minWidth: "130px" }}>
              <option value="installs">Most Installed</option>
              <option value="rating">Top Rated</option>
              <option value="updated">Recently Updated</option>
              <option value="name">Name A-Z</option>
            </select>
            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{items.length} results</span>
          </div>

          {/* Catalog grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
            {items.map(item => (
              <ItemCard key={item.id} item={item}
                onInstall={handleInstall} onUninstall={handleUninstall} onUpdate={handleUpdate}
                installing={installing} />
            ))}
          </div>
          {items.length === 0 && (
            <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>
              No items match your filters.
            </div>
          )}
        </div>
      )}

      {/* ─── INSTALLED ─────────────────────────────────────────────────────── */}
      {subTab === "installed" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Check updates button */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>
              Installed Items
              <span style={{ marginLeft: "8px", fontSize: "12px", color: "#6366f1" }}>({installed.length})</span>
            </h3>
            <button className="glass-btn glass-btn-secondary" style={{ fontSize: "11px", padding: "6px 14px" }}
              onClick={async () => {
                try {
                  const res = await api.get("/marketplace/hub/check-updates");
                  onLogMessage(`Found ${res.data.count} update(s) available.`);
                  fetchInstalled();
                } catch { onError("Update check failed."); }
              }}>
              🔄 Check Updates
            </button>
          </div>

          {installed.length === 0 ? (
            <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>
              No items installed. Browse the Marketplace to get started.
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "10px", textAlign: "left" }}>Name</th>
                  <th style={{ padding: "10px", textAlign: "left" }}>Category</th>
                  <th style={{ padding: "10px", textAlign: "left" }}>Version</th>
                  <th style={{ padding: "10px", textAlign: "left" }}>Installed</th>
                  <th style={{ padding: "10px", textAlign: "center" }}>Status</th>
                  <th style={{ padding: "10px", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {installed.map(item => (
                  <tr key={item.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "10px", fontWeight: "600" }}>{item.name}</td>
                    <td style={{ padding: "10px" }}>
                      <CategoryBadge category={item.category} />
                    </td>
                    <td style={{ padding: "10px", fontFamily: "monospace" }}>
                      v{item.version}
                      {item.update_available && (
                        <span style={{ marginLeft: "6px", fontSize: "9px", color: "#f59e0b" }}>
                          → v{item.latest_version}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px", color: "var(--text-muted)" }}>
                      {item.installed_at?.slice(0, 10)}
                    </td>
                    <td style={{ padding: "10px", textAlign: "center" }}>
                      {item.update_available ? (
                        <span style={{ fontSize: "9px", color: "#f59e0b", fontWeight: "bold" }}>UPDATE AVAILABLE</span>
                      ) : (
                        <span style={{ fontSize: "9px", color: "#10b981" }}>✓ Up to date</span>
                      )}
                    </td>
                    <td style={{ padding: "10px", textAlign: "center" }}>
                      <div style={{ display: "flex", gap: "6px", justifyContent: "center" }}>
                        {item.update_available && (
                          <button onClick={() => handleUpdate(item.id)} className="glass-btn"
                            style={{ fontSize: "9px", padding: "2px 8px", color: "#f59e0b", border: "1px solid #f59e0b" }}>
                            Update
                          </button>
                        )}
                        <button onClick={() => handleUninstall(item.id)} className="glass-btn glass-btn-secondary"
                          style={{ fontSize: "9px", padding: "2px 8px", color: "#ef4444", border: "1px solid #ef4444" }}>
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ─── PUBLISHER ─────────────────────────────────────────────────────── */}
      {subTab === "publisher" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "20px" }}>
          {/* Left: my items + stats */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Publisher KPIs */}
            {pubStats && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
                <KpiCard label="Published Items" value={pubStats.published_items} accent="#6366f1" />
                <KpiCard label="Total Installs" value={pubStats.total_installs.toLocaleString()} accent="#10b981" />
                <KpiCard label="Avg Rating" value={pubStats.average_rating > 0 ? `★ ${pubStats.average_rating}` : "N/A"} accent="#f59e0b" />
                <KpiCard label="Total Reviews" value={pubStats.total_reviews} accent="#06b6d4" />
              </div>
            )}

            {/* Published items */}
            <div className="glass-panel" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px" }}>My Published Items</h3>
              {pubItems.length === 0 ? (
                <div style={{ padding: "30px", textAlign: "center", color: "var(--text-muted)", fontSize: "12px" }}>
                  No items published yet. Use the form to publish your first item.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {pubItems.map(item => (
                    <div key={item.id} className="glass-panel" style={{
                      display: "flex", justifyContent: "space-between",
                      alignItems: "center", padding: "10px 14px"
                    }}>
                      <div>
                        <div style={{ fontSize: "12px", fontWeight: "600" }}>{item.name}</div>
                        <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                          v{item.version} · {item.installs} installs · ★ {item.rating}
                        </div>
                      </div>
                      <CategoryBadge category={item.category} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Publish form */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "16px", textTransform: "uppercase", color: "var(--text-muted)" }}>
              📤 Publish New Item
            </h3>
            <form onSubmit={handlePublish} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Item Name</label>
                <input className="glass-input" value={pubName} onChange={e => setPubName(e.target.value)} required placeholder="My Awesome Plugin" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Category</label>
                <select className="glass-input" value={pubCategory} onChange={e => setPubCategory(e.target.value)} style={{ background: "#1a1a24" }}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Description</label>
                <textarea className="glass-input" value={pubDesc} onChange={e => setPubDesc(e.target.value)}
                  required rows={3} style={{ resize: "vertical" }} placeholder="Describe what your item does…" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Version</label>
                  <input className="glass-input" value={pubVersion} onChange={e => setPubVersion(e.target.value)} placeholder="1.0.0" />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>License</label>
                  <select className="glass-input" value={pubLicense} onChange={e => setPubLicense(e.target.value)} style={{ background: "#1a1a24" }}>
                    {["MIT", "Apache-2.0", "CC-BY-4.0", "CC0", "GPL-3.0"].map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Tags (comma-separated)</label>
                <input className="glass-input" value={pubTags} onChange={e => setPubTags(e.target.value)} placeholder="video, render, plugin" />
              </div>
              <button type="submit" className="glass-btn" disabled={pubLoading} style={{ padding: "10px" }}>
                {pubLoading ? "Publishing…" : "📤 Publish to Marketplace"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── ANALYTICS ─────────────────────────────────────────────────────── */}
      {subTab === "analytics" && analytics && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Summary KPIs */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px" }}>
            <KpiCard label="Total Items" value={analytics.summary.total_items} accent="#6366f1" />
            <KpiCard label="Total Installs" value={analytics.summary.total_installs.toLocaleString()} accent="#10b981" />
            <KpiCard label="Publishers" value={analytics.summary.total_publishers} accent="#8b5cf6" />
            <KpiCard label="Workspace Installs" value={analytics.summary.total_installed_by_workspace} accent="#06b6d4" />
            <KpiCard label="Avg Rating" value={`★ ${analytics.summary.avg_catalog_rating}`} accent="#f59e0b" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
            {/* Top Downloaded */}
            <div className="glass-panel" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px" }}>🏆 Top Downloaded</h3>
              {analytics.top_downloaded.map((item, idx) => (
                <div key={item.id} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "8px 0", borderBottom: idx < 4 ? "1px solid var(--glass-border)" : "none"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "900", color: idx === 0 ? "#f59e0b" : "var(--text-muted)", minWidth: "20px" }}>
                      {idx + 1}
                    </span>
                    <div>
                      <div style={{ fontSize: "11px", fontWeight: "600" }}>{item.name}</div>
                      <CategoryBadge category={item.category} />
                    </div>
                  </div>
                  <span style={{ fontSize: "11px", color: "#10b981", fontWeight: "700" }}>
                    {item.installs.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            {/* Top Rated */}
            <div className="glass-panel" style={{ padding: "20px" }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px" }}>⭐ Top Rated</h3>
              {analytics.top_rated.map((item, idx) => (
                <div key={item.id} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "8px 0", borderBottom: idx < 4 ? "1px solid var(--glass-border)" : "none"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "900", color: idx === 0 ? "#f59e0b" : "var(--text-muted)", minWidth: "20px" }}>
                      {idx + 1}
                    </span>
                    <div>
                      <div style={{ fontSize: "11px", fontWeight: "600" }}>{item.name}</div>
                      <CategoryBadge category={item.category} />
                    </div>
                  </div>
                  <span style={{ fontSize: "11px", color: "#f59e0b", fontWeight: "700" }}>
                    ★ {item.rating}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="glass-panel" style={{ padding: "20px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "14px" }}>📊 Category Breakdown</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "10px" }}>
              {analytics.category_breakdown.map(cat => (
                <div key={cat.category} style={{
                  padding: "12px", background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--glass-border)", borderRadius: "8px", textAlign: "center"
                }}>
                  <div style={{ fontSize: "20px", marginBottom: "4px" }}>{cat.icon}</div>
                  <div style={{ fontSize: "10px", fontWeight: "700", marginBottom: "6px" }}>{cat.label}</div>
                  <div style={{ fontSize: "13px", fontWeight: "800", color: "#6366f1" }}>{cat.item_count}</div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)" }}>items</div>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#10b981", marginTop: "4px" }}>
                    {cat.total_installs.toLocaleString()}
                  </div>
                  <div style={{ fontSize: "9px", color: "var(--text-muted)" }}>installs</div>
                  {cat.avg_rating > 0 && (
                    <div style={{ fontSize: "10px", color: "#f59e0b", marginTop: "4px" }}>★ {cat.avg_rating}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
