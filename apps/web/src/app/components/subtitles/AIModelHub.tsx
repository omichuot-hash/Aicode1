"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface ModelDef {
  id: string;
  name: string;
  version: string;
  provider: string;
  capabilities: string[];
  latency_ms: number;
  cost_per_1k_tokens: number;
  priority: number;
  fallbacks: string[];
}

interface ProviderState {
  status: string;
  api_key_set: boolean;
}

interface BenchmarkProfile {
  provider: string;
  status: string;
  latency_benchmark_ms: number;
  reliability_score: number;
  api_key_set: boolean;
}

interface Metrics {
  total_calls: number;
  total_usd_cost: number;
  total_tokens_processed: number;
  routing_failovers_triggered: number;
}

interface AIModelHubProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AIModelHub: React.FC<AIModelHubProps> = ({
  onLogMessage,
  onError,
}) => {
  const [models, setModels] = useState<ModelDef[]>([]);
  const [providers, setProviders] = useState<Record<string, ProviderState>>({});
  const [benchmarks, setBenchmarks] = useState<BenchmarkProfile[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  // Playground / Router options
  const [testCapability, setTestCapability] = useState<string>("text");
  const [testTargetModel, setTestTargetModel] = useState<string>("");
  const [testPrompt, setTestPrompt] = useState<string>("Analyze screen characters dialog syntax.");
  const [testStrategy, setTestStrategy] = useState<string>("hybrid");
  const [routingResult, setRoutingResult] = useState<any>(null);

  // Model registration form
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [newModelId, setNewModelId] = useState<string>("deepseek-chat");
  const [newModelName, setNewModelName] = useState<string>("DeepSeek-V3");
  const [newModelProvider, setNewModelProvider] = useState<string>("deepseek");
  const [newCapabilities, setNewCapabilities] = useState<string[]>(["text"]);
  const [newLatency, setNewLatency] = useState<number>(190);
  const [newPriority, setNewPriority] = useState<number>(1);
  const [newCost, setNewCost] = useState<number>(0.0002);

  useEffect(() => {
    fetchHubData();
  }, []);

  const fetchHubData = async () => {
    try {
      const [resM, resP, resMet, resB] = await Promise.all([
        api.get("/model-hub/models"),
        api.get("/model-hub/providers"),
        api.get("/model-hub/metrics"),
        api.get("/model-hub/benchmarks")
      ]);
      setModels(resM.data.models);
      setProviders(resP.data.providers);
      setMetrics(resMet.data);
      setBenchmarks(resB.data.benchmarks);
    } catch (err) {
      // Non-blocking
    }
  };

  const handleRegisterModel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/model-hub/models", {
        id: newModelId,
        name: newModelName,
        version: "v1.0",
        provider: newModelProvider,
        capabilities: newCapabilities,
        latency_ms: newLatency,
        cost_per_1k_tokens: newCost,
        priority: newPriority,
        fallbacks: []
      });
      onLogMessage(`Model '${newModelName}' registered inside registry.`);
      setIsRegistering(false);
      fetchHubData();
    } catch (err) {
      onError("Failed to register model definition.");
    }
  };

  const handleDeleteModel = async (id: string) => {
    try {
      await api.delete(`/model-hub/models/${id}`);
      onLogMessage(`Model '${id}' deleted from registry.`);
      fetchHubData();
    } catch (err) {
      onError("Failed to delete model.");
    }
  };

  const handleUpdateProviderStatus = async (providerName: string, status: string) => {
    try {
      await api.post("/model-hub/providers/status", {
        provider_name: providerName,
        status: status
      });
      onLogMessage(`Provider '${providerName}' status updated to ${status}.`);
      fetchHubData();
    } catch (err) {
      onError("Failed to update provider status.");
    }
  };

  const handleTestRoute = async () => {
    try {
      const res = await api.post("/model-hub/route/optimize", {
        capability: testCapability,
        strategy: testStrategy,
        prompt: testPrompt,
        target_model_id: testTargetModel || null
      });
      setRoutingResult(res.data);
      onLogMessage(`Routed request using '${testStrategy}' policy. Final model: ${res.data.routed_model_id}`);
      fetchHubData();
    } catch (err: any) {
      onError(err.response?.data?.detail || "Routing error: all providers offline.");
      setRoutingResult({
        error: true,
        detail: err.response?.data?.detail || "Service unavailable"
      });
    }
  };

  const handleRunBenchmarks = async () => {
    try {
      const res = await api.post("/model-hub/benchmark/run");
      setBenchmarks(res.data.benchmarks);
      onLogMessage("AI Provider benchmark sweeps completed successfully.");
      fetchHubData();
    } catch (err) {
      onError("Failed to trigger benchmark scans.");
    }
  };

  const handleHealthCheck = async () => {
    try {
      await api.post("/model-hub/providers/health-check");
      onLogMessage("AI Provider health diagnostics audit completed.");
      fetchHubData();
    } catch (err) {
      onError("Failed to trigger health diagnostics check.");
    }
  };

  const toggleCapability = (cap: string) => {
    if (newCapabilities.includes(cap)) {
      setNewCapabilities(newCapabilities.filter(c => c !== cap));
    } else {
      setNewCapabilities([...newCapabilities, cap]);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "25px" }} className="animate-fade-in">
      
      {/* SECTION 1: Performance metrics cards */}
      {metrics && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "20px" }}>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Total Routed Calls</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "var(--accent-primary)", marginTop: "4px" }}>
              {metrics.total_calls} Calls
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Cumulative Cost</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "#10b981", marginTop: "4px" }}>
              ${metrics.total_usd_cost.toFixed(4)}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Tokens Processed</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", marginTop: "4px" }}>
              {metrics.total_tokens_processed.toLocaleString()}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: "16px", background: "rgba(255,255,255,0.02)" }}>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase" }}>Failovers Recoveries</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: "var(--accent-error)", marginTop: "4px" }}>
              {metrics.routing_failovers_triggered} Triggers
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Control Toolbar */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.01)" }}>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={() => setIsRegistering(true)} className="glass-btn" style={{ fontSize: "12px" }}>
            + Register Custom Model
          </button>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={handleHealthCheck} className="glass-btn glass-btn-secondary" style={{ fontSize: "12px" }}>
            🔍 Scan Health Status
          </button>
          <button onClick={handleRunBenchmarks} className="glass-btn glass-btn-secondary" style={{ fontSize: "12px" }}>
            📊 Trigger Benchmark Sweep
          </button>
        </div>
      </div>

      {/* SECTION 3: Main dashboard grids split */}
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1.1fr", gap: "25px" }}>
        
        {/* Left Side: Model Registry & Benchmark scores */}
        <div style={{ display: "flex", flexDirection: "column", gap: "25px" }}>
          
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Central Model Registry</h3>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px" }}>Model ID</th>
                  <th style={{ padding: "8px" }}>Name</th>
                  <th style={{ padding: "8px" }}>Provider</th>
                  <th style={{ padding: "8px" }}>Capabilities</th>
                  <th style={{ padding: "8px" }}>Cost (1K tok)</th>
                  <th style={{ padding: "8px" }}>Latency</th>
                  <th style={{ padding: "8px", textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {models.map(m => (
                  <tr key={m.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "8px", fontFamily: "monospace" }}>{m.id}</td>
                    <td style={{ padding: "8px", fontWeight: "bold" }}>{m.name}</td>
                    <td style={{ padding: "8px", textTransform: "uppercase" }}>{m.provider}</td>
                    <td style={{ padding: "8px" }}>
                      <div style={{ display: "flex", gap: "4px" }}>
                        {m.capabilities.map(cap => (
                          <span key={cap} className="badge badge-success" style={{ fontSize: "8px", padding: "1px 4px" }}>{cap}</span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: "8px", color: "#10b981" }}>${m.cost_per_1k_tokens}</td>
                    <td style={{ padding: "8px" }}>{m.latency_ms}ms</td>
                    <td style={{ padding: "8px", textAlign: "right" }}>
                      <button onClick={() => handleDeleteModel(m.id)} style={{ background: "transparent", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "11px" }}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Benchmark Table */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Provider Benchmark Sweep Metrics</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "6px" }}>Provider</th>
                  <th style={{ padding: "6px" }}>Latency Sweep</th>
                  <th style={{ padding: "6px" }}>Reliability Index</th>
                  <th style={{ padding: "6px" }}>Credentials</th>
                  <th style={{ padding: "6px" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map(b => (
                  <tr key={b.provider} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "6px", fontWeight: "bold", textTransform: "uppercase" }}>{b.provider}</td>
                    <td style={{ padding: "6px" }}>{b.latency_benchmark_ms} ms</td>
                    <td style={{ padding: "6px" }}>{b.reliability_score * 100}%</td>
                    <td style={{ padding: "6px", color: "var(--text-secondary)" }}>{b.api_key_set ? "API Key Set" : "Local / None"}</td>
                    <td style={{ padding: "6px" }}>
                      <span className={`badge ${b.status === "online" ? "badge-success" : (b.status === "degraded" ? "badge-warning" : "badge-error")}`}>
                        {b.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>

        {/* Right Side: Provider Outage controls & Optimized auto router */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          <h3 style={{ fontSize: "15px", fontWeight: "700" }}>Providers Outage Toggles</h3>

          <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px", maxHeight: "250px", overflowY: "auto", background: "rgba(255,255,255,0.01)" }}>
            {Object.entries(providers).map(([pName, details]) => {
              let statusColor = "#10b981";
              if (details.status === "degraded") statusColor = "#f59e0b";
              if (details.status === "offline") statusColor = "var(--accent-error)";

              return (
                <div key={pName} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--glass-border)", paddingBottom: "6px" }}>
                  <div>
                    <span style={{ fontSize: "12px", fontWeight: "bold", textTransform: "uppercase" }}>{pName}</span>
                    <span style={{ display: "block", fontSize: "9px", color: "var(--text-muted)" }}>
                      API Key: {details.api_key_set ? "Registered" : "Unset"}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span style={{ height: "8px", width: "8px", borderRadius: "50%", background: statusColor }} />
                    <select
                      className="glass-input"
                      value={details.status}
                      onChange={e => handleUpdateProviderStatus(pName, e.target.value)}
                      style={{ fontSize: "10px", padding: "2px 6px", background: "#1a1a24", width: "90px" }}
                    >
                      <option value="online">Online</option>
                      <option value="degraded">Degraded</option>
                      <option value="offline">Offline</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* SECTION 4: Optimized Failover Routing Playground */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Auto Routing Playground</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Optimization Policy</label>
              <select className="glass-input" value={testStrategy} onChange={e => setTestStrategy(e.target.value)} style={{ background: "#1a1a24", padding: "5px" }}>
                <option value="hybrid">⚖️ Balanced (Hybrid)</option>
                <option value="cost">💰 Cost Optimized</option>
                <option value="latency">⚡ Latency Optimized</option>
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Target Capability</label>
                <select className="glass-input" value={testCapability} onChange={e => setTestCapability(e.target.value)} style={{ background: "#1a1a24", padding: "5px" }}>
                  <option value="text">Text Generation</option>
                  <option value="vision">Vision Recognition</option>
                  <option value="image">Image Generation</option>
                  <option value="voice">Voice TTS</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Model Override (Optional)</label>
                <select className="glass-input" value={testTargetModel} onChange={e => setTestTargetModel(e.target.value)} style={{ background: "#1a1a24", padding: "5px" }}>
                  <option value="">-- Auto Route --</option>
                  {models.filter(m => m.capabilities.includes(testCapability)).map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Test Input prompt</label>
              <textarea className="glass-input" rows={2} value={testPrompt} onChange={e => setTestPrompt(e.target.value)} style={{ fontSize: "11px" }} />
            </div>

            <button onClick={handleTestRoute} className="glass-btn" style={{ padding: "8px", marginTop: "4px" }}>
              Run Auto Routing Optimizer
            </button>

            {routingResult && (
              <div className="glass-panel" style={{ padding: "12px", background: "rgba(0,0,0,0.2)", display: "flex", flexDirection: "column", gap: "8px", fontSize: "11px" }}>
                {routingResult.error ? (
                  <div style={{ color: "var(--accent-error)", fontWeight: "bold" }}>
                    ❌ Route Failed: {routingResult.detail}
                  </div>
                ) : (
                  <>
                    <div>Routed Model: <strong style={{ color: "var(--accent-primary)" }}>{routingResult.routed_model_id}</strong> ({routingResult.provider.toUpperCase()})</div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>Cost: <strong>${routingResult.cost_usd.toFixed(4)}</strong></span>
                      <span>Latency: <strong>{routingResult.latency_ms} ms</strong></span>
                    </div>
                    <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "6px" }}>
                      <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>Traces:</span>
                      <div style={{ color: "var(--accent-error)", fontSize: "10px", maxHeight: "60px", overflowY: "auto" }}>
                        {routingResult.fallback_logs.length > 0 ? (
                          routingResult.fallback_logs.map((log: string, idx: number) => (
                            <div key={idx}>⚠️ {log}</div>
                          ))
                        ) : (
                          <div style={{ color: "#10b981" }}>✓ Routed successfully directly.</div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

          </div>

        </div>

      </div>

      {/* MODAL: Register Custom Model */}
      {isRegistering && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleRegisterModel} className="glass-panel" style={{ padding: "25px", width: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Register Custom Model</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Model ID</label>
              <input type="text" className="glass-input" value={newModelId} onChange={e => setNewModelId(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Model Name</label>
              <input type="text" className="glass-input" value={newModelName} onChange={e => setNewModelName(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Provider ID</label>
              <select className="glass-input" value={newModelProvider} onChange={e => setNewModelProvider(e.target.value)} style={{ background: "#1a1a24" }}>
                <option value="openai">OpenAI</option>
                <option value="gemini">Gemini</option>
                <option value="claude">Claude</option>
                <option value="deepseek">DeepSeek</option>
                <option value="qwen">Qwen</option>
                <option value="grok">Grok</option>
                <option value="ollama">Ollama</option>
                <option value="openrouter">OpenRouter</option>
                <option value="comfyui">ComfyUI</option>
                <option value="flux">Flux</option>
                <option value="wan">WAN</option>
                <option value="elevenlabs">ElevenLabs</option>
                <option value="xtts">XTTS</option>
                <option value="fish_speech">Fish Speech</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Capabilities</label>
              <div style={{ display: "flex", gap: "15px", fontSize: "12px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <input type="checkbox" checked={newCapabilities.includes("text")} onChange={() => toggleCapability("text")} /> Text
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <input type="checkbox" checked={newCapabilities.includes("vision")} onChange={() => toggleCapability("vision")} /> Vision
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <input type="checkbox" checked={newCapabilities.includes("image")} onChange={() => toggleCapability("image")} /> Image
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <input type="checkbox" checked={newCapabilities.includes("voice")} onChange={() => toggleCapability("voice")} /> Voice
                </label>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Latency (ms)</label>
                <input type="number" min="1" className="glass-input" value={newLatency} onChange={e => setNewLatency(parseInt(e.target.value) || 300)} required />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Priority</label>
                <input type="number" min="1" className="glass-input" value={newPriority} onChange={e => setNewPriority(parseInt(e.target.value) || 1)} required />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Cost (USD)</label>
                <input type="number" step="0.0001" min="0" className="glass-input" value={newCost} onChange={e => setNewCost(parseFloat(e.target.value) || 0.0)} required />
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Register Model</button>
              <button type="button" onClick={() => setIsRegistering(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
