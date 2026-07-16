"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { api, useAuth } from "../../auth-context";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  X, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Cpu, 
  DollarSign, 
  Terminal, 
  Search, 
  Filter, 
  ArrowUpDown,
  History,
  Loader2
} from "lucide-react";

interface QueueItem {
  id: string;
  name: string;
  provider: string;
  model: string;
  progress: number;
  status: "queued" | "running" | "paused" | "completed" | "failed";
  cost: number;
  currentSegment: string;
  totalSegments: number;
  completedSegments: number;
  etaSeconds: number;
  logs: string[];
  createdAt: string;
}

interface TranslationQueueProps {
  onClose?: () => void;
}

export function TranslationQueue({ onClose }: TranslationQueueProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"createdAt" | "progress" | "cost">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  const { activeWorkspaceId } = useAuth();
  const [jobs, setJobs] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = async () => {
    if (!activeWorkspaceId) return;
    try {
      const res = await api.get(`/translation-jobs?workspace_id=${activeWorkspaceId}`);
      if (res.data) {
        const mapped = res.data.map((job: any) => {
          let statusLabel = job.status;
          if (statusLabel === "completed") statusLabel = "completed";
          else if (statusLabel === "failed") statusLabel = "failed";
          else if (statusLabel === "running") statusLabel = "running";
          else statusLabel = "queued";

          return {
            id: job.id,
            name: `Track Subtitle ${job.track_id.slice(0, 8)}`,
            provider: job.provider_id || "Gemini",
            model: "gemini-1.5-flash",
            progress: job.progress || 0.0,
            status: statusLabel,
            cost: 0.02,
            currentSegment: job.status === "running" ? `Translating segments (${Math.floor(job.progress)}%)...` : job.status,
            totalSegments: 100,
            completedSegments: Math.floor(job.progress),
            etaSeconds: job.status === "running" ? Math.max(30 - Math.floor(job.progress / 3.3), 0) : 0,
            logs: [
              `[System] Translation job registered under ${job.id}`,
              `[System] Status updated to: ${job.status}`,
              `[System] Progress checkpoint: ${job.progress}%`
            ],
            createdAt: job.created_at
          };
        });
        setJobs(mapped);
      }
    } catch (err) {
      console.error("Failed to load translation queue", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const timer = setInterval(() => {
      fetchJobs();
    }, 2000);
    return () => clearInterval(timer);
  }, [activeWorkspaceId]);

  // Filter & Sort Logic
  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      const matchesSearch = job.name.toLowerCase().includes(query.toLowerCase()) ||
                            job.provider.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === "all" ? true : job.status === statusFilter;
      return matchesSearch && matchesStatus;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === "createdAt") {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === "progress") {
        comparison = a.progress - b.progress;
      } else if (sortBy === "cost") {
        comparison = a.cost - b.cost;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [jobs, query, statusFilter, sortBy, sortOrder]);

  // Keyboard navigation inside list
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredJobs.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredJobs.length) % Math.max(1, filteredJobs.length));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredJobs]);

  const handleAction = async (id: string, action: "resume" | "pause" | "cancel" | "retry") => {
    try {
      if (action === "pause" || action === "cancel") {
        await api.post(`/translation-jobs/${id}/cancel`);
      } else if (action === "retry") {
        await api.post(`/translation-jobs/${id}/retry`);
      } else if (action === "resume") {
        await api.post(`/translation-jobs/${id}/start`);
      }
      fetchJobs();
    } catch (err) {
      console.error("Action failed", err);
    }
  };

  const selectedJob = filteredJobs[selectedIndex];

  return (
    <div 
      className="glass-card animate-fade-in"
      style={{
        padding: "24px",
        background: "rgba(10, 10, 16, 0.8)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-lg)",
        boxShadow: "var(--shadow-xl)",
        backdropFilter: "blur(20px)",
        maxWidth: "960px",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: "20px"
      }}
      role="dialog"
      aria-label="Translation Queue Hub"
    >
      {/* Title Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "8px" }}>
            <Loader2 size={18} className="spin" style={{ color: "var(--accent-primary)" }} />
            Translation Jobs & Orchestration Queue
          </h2>
          <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
            Real-time batch orchestration pipelines dashboard
          </p>
        </div>
        {onClose && (
          <button 
            onClick={onClose}
            aria-label="Close Translation Queue"
            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "4px" }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Filters & Sorting controls */}
      <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
          <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
          <input 
            type="text" 
            placeholder="Filter by file name..." 
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="glass-input"
            style={{ padding: "6px 12px 6px 30px", fontSize: "12px" }}
          />
        </div>

        {/* Status Filter */}
        <select 
          value={statusFilter} 
          onChange={e => setStatusFilter(e.target.value)} 
          className="glass-input"
          style={{ width: "130px", fontSize: "12px", padding: "6px" }}
        >
          <option value="all">All Statuses</option>
          <option value="running">Running</option>
          <option value="queued">Queued</option>
          <option value="paused">Paused</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>

        {/* Sort Controls */}
        <button 
          onClick={() => {
            setSortOrder(prev => prev === "asc" ? "desc" : "asc");
          }}
          className="glass-btn"
          style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "12px", padding: "6px 10px" }}
        >
          <ArrowUpDown size={12} />
          <span>Sort {sortOrder.toUpperCase()}</span>
        </button>
      </div>

      {/* Main Workspace split panel: Queue List / Live logs & details */}
      <div style={{ display: "grid", gridTemplateColumns: "400px 1fr", gap: "20px", height: "420px" }}>
        
        {/* Left: Queue List Scrollpane */}
        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", paddingRight: "4px" }}>
          {filteredJobs.length === 0 ? (
            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "40px 0" }}>
              No active translation jobs match filters.
            </div>
          ) : (
            filteredJobs.map((job, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div 
                  key={job.id}
                  onClick={() => setSelectedIndex(idx)}
                  style={{
                    padding: "12px",
                    borderRadius: "8px",
                    background: isSelected ? "rgba(0,136,255,0.06)" : "rgba(255,255,255,0.01)",
                    border: isSelected ? "1px solid var(--accent-primary)" : "1px solid var(--border-default)",
                    cursor: "pointer",
                    transition: "all 0.15s"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      📄 {job.name}
                    </span>
                    <span className={`badge badge-${job.status}`} style={{ fontSize: "9px", padding: "1px 5px", textTransform: "uppercase" }}>
                      {job.status}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "12px", fontSize: "10px", color: "var(--text-muted)" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "2px" }}><Cpu size={10} /> {job.provider}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "2px" }}><Clock size={10} /> {job.etaSeconds > 0 ? `${job.etaSeconds}s` : "completed"}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "2px" }}><DollarSign size={10} /> ${job.cost.toFixed(2)}</span>
                  </div>

                  {/* Progress bar */}
                  <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{ flex: 1, height: "4px", background: "rgba(255,255,255,0.04)", borderRadius: "var(--radius-full)", overflow: "hidden" }}>
                      <div 
                        style={{ 
                          width: `${job.progress}%`, 
                          height: "100%", 
                          background: job.status === "failed" ? "var(--error)" : "var(--accent-primary)",
                          transition: "width 0.3s"
                        }} 
                      />
                    </div>
                    <span style={{ fontSize: "9px", color: "var(--text-secondary)", width: "26px", textAlign: "right" }}>{job.progress}%</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Job details, segments, live logs terminal */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", background: "rgba(255,255,255,0.01)", border: "1px solid var(--border-default)", borderRadius: "8px", padding: "16px", overflowY: "auto" }}>
          {selectedJob ? (
            <>
              {/* Header Info */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid var(--border-default)", paddingBottom: "12px" }}>
                <div>
                  <h3 style={{ fontSize: "14px", fontWeight: 700, color: "#fff" }}>{selectedJob.name}</h3>
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px", display: "flex", gap: "12px" }}>
                    <span>Model: **{selectedJob.model}**</span>
                    <span>Cost: **${selectedJob.cost.toFixed(3)}**</span>
                    <span>Progress: **{selectedJob.completedSegments}/{selectedJob.totalSegments} segments**</span>
                  </div>
                </div>

                {/* Operations buttons */}
                <div style={{ display: "flex", gap: "6px" }}>
                  {selectedJob.status === "running" && (
                    <button 
                      onClick={() => handleAction(selectedJob.id, "pause")}
                      className="glass-btn"
                      title="Pause Job"
                      style={{ padding: "4px 8px" }}
                    >
                      <Pause size={12} />
                    </button>
                  )}
                  {selectedJob.status === "paused" && (
                    <button 
                      onClick={() => handleAction(selectedJob.id, "resume")}
                      className="glass-btn"
                      title="Resume Job"
                      style={{ padding: "4px 8px" }}
                    >
                      <Play size={12} style={{ color: "var(--success)" }} />
                    </button>
                  )}
                  {selectedJob.status === "failed" && (
                    <button 
                      onClick={() => handleAction(selectedJob.id, "retry")}
                      className="glass-btn"
                      title="Retry Job"
                      style={{ padding: "4px 8px" }}
                    >
                      <RotateCcw size={12} />
                    </button>
                  )}
                  {(selectedJob.status === "running" || selectedJob.status === "queued" || selectedJob.status === "paused") && (
                    <button 
                      onClick={() => handleAction(selectedJob.id, "cancel")}
                      className="glass-btn"
                      title="Cancel Job"
                      style={{ padding: "4px 8px", color: "var(--error)" }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Current Segment Translation status */}
              <div>
                <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700, marginBottom: "6px" }}>Current Active Segment</h4>
                <div style={{ background: "rgba(255,255,255,0.02)", padding: "10px", borderRadius: "6px", border: "1px solid var(--border-default)", fontSize: "12px", color: "var(--text-secondary)", fontStyle: "italic" }}>
                  "{selectedJob.currentSegment}"
                </div>
              </div>

              {/* Logs Terminal console */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px", minHeight: "140px" }}>
                <h4 style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                  <Terminal size={12} /> Live Execution logs
                </h4>
                <div style={{ flex: 1, background: "#06070a", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "10px", fontFamily: "monospace", fontSize: "11px", color: "#38bdf8", overflowY: "auto" }}>
                  {selectedJob.logs.map((log, i) => (
                    <div key={i} style={{ marginBottom: "4px", lineHeight: "1.4" }}>{log}</div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)" }}>
              Select a job to view details.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
