"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface Dataset {
  id: string;
  name: string;
  type: string;
  samples_count: number;
  size_bytes: number;
  status: string;
}

interface TrainingJob {
  id: string;
  name: string;
  type: string;
  dataset_id: string;
  status: string;
  progress: number;
  epochs: number;
  learning_rate: number;
  checkpoints: string[];
  metrics: { loss: number; accuracy: number };
  history: Array<{ version: number; timestamp: string; changed_by: string }>;
}

interface Evaluation {
  lora_id: string;
  base_model: string;
  fid_score: number;
  user_rating: number;
  status: string;
}

interface AITrainingCenterPanelProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AITrainingCenterPanel: React.FC<AITrainingCenterPanelProps> = ({
  onLogMessage,
  onError,
}) => {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [jobs, setJobs] = useState<TrainingJob[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);

  // Forms / tabs
  const [activeSubTab, setActiveSubTab] = useState<"jobs" | "optimizer" | "evals">("jobs");
  
  // Register dataset form
  const [isRegisteringDataset, setIsRegisteringDataset] = useState<boolean>(false);
  const [newDatasetName, setNewDatasetName] = useState<string>("My Dataset");
  const [newDatasetType, setNewDatasetType] = useState<string>("images");
  const [samplesCount, setSamplesCount] = useState<number>(30);
  const [sizeBytes, setSizeBytes] = useState<number>(45000000);

  // Launch job form
  const [isLaunchingJob, setIsLaunchingJob] = useState<boolean>(false);
  const [newJobName, setNewJobName] = useState<string>("My LoRA Run");
  const [newJobType, setNewJobType] = useState<string>("lora_character");
  const [newDatasetId, setNewDatasetId] = useState<string>("");
  const [newEpochs, setNewEpochs] = useState<number>(15);
  const [newLr, setNewLr] = useState<number>(0.0001);

  // Selected job for checkpoints details
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  // Prompt optimizer
  const [rawPrompt, setRawPrompt] = useState<string>("a character sitting in a dark room");
  const [targetStyle, setTargetStyle] = useState<string>("Cinematic Film Noir Close-Up");
  const [optimizedResult, setOptimizedResult] = useState<any>(null);

  useEffect(() => {
    fetchHubData();
    const interval = setInterval(fetchHubData, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchHubData = async () => {
    try {
      const resD = await api.get("/training-center/datasets");
      setDatasets(resD.data.datasets);
      if (resD.data.datasets.length > 0 && !newDatasetId) {
        setNewDatasetId(resD.data.datasets[0].id);
      }

      const resJ = await api.get("/training-center/jobs");
      setJobs(resJ.data.jobs);

      const resEv = await api.get("/training-center/evaluations");
      setEvaluations(resEv.data.evaluations);
    } catch (err) {
      // Non-blocking error
    }
  };

  const handleRegisterDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/training-center/datasets", {
        name: newDatasetName,
        type: newDatasetType,
        samples_count: samplesCount,
        size_bytes: sizeBytes
      });
      onLogMessage(`Dataset '${newDatasetName}' registered successfully.`);
      setIsRegisteringDataset(false);
      fetchHubData();
    } catch (err) {
      onError("Failed to register dataset.");
    }
  };

  const handleLaunchJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post("/training-center/jobs", {
        name: newJobName,
        type: newJobType,
        dataset_id: newDatasetId,
        epochs: newEpochs,
        learning_rate: newLr
      });
      onLogMessage(`Launched training job ${newJobName}. ID: ${res.data.job_id}`);
      setIsLaunchingJob(false);
      fetchHubData();
    } catch (err) {
      onError("Failed to launch training job.");
    }
  };

  const handleOptimizePrompt = async () => {
    try {
      const res = await api.post("/training-center/prompts/optimize", {
        raw_prompt: rawPrompt,
        target_style: targetStyle
      });
      setOptimizedResult(res.data);
      onLogMessage("Prompt optimization complete.");
    } catch (err) {
      onError("Prompt optimization pipeline failed.");
    }
  };

  const selectedJob = jobs.find(j => j.id === selectedJobId);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "250px 1fr", gap: "25px" }} className="animate-fade-in">
      
      {/* LEFT COLUMN: Dataset manager */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto", height: "70vh" }}>
        <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Dataset Manager</h3>
        
        <button onClick={() => setIsRegisteringDataset(true)} className="glass-btn" style={{ fontSize: "11px", padding: "6px" }}>
          + Register Training Dataset
        </button>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "10px" }}>
          {datasets.map(d => (
            <div key={d.id} style={{ padding: "10px", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", borderRadius: "6px", fontSize: "11px" }}>
              <div style={{ fontWeight: "bold" }}>📦 {d.name}</div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", marginTop: "4px" }}>
                <span>Type: {d.type}</span>
                <span>Samples: {d.samples_count}</span>
              </div>
              <div style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "2px" }}>
                Size: {(d.size_bytes / 1000000).toFixed(1)} MB
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT COLUMN: Active workspace panels */}
      <div style={{ display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto", height: "70vh" }}>
        
        {/* Navigation sub-tabs */}
        <div style={{ display: "flex", gap: "10px", borderBottom: "1px solid var(--glass-border)", paddingBottom: "10px" }}>
          <button
            onClick={() => setActiveSubTab("jobs")}
            className={`glass-btn ${activeSubTab === "jobs" ? "" : "glass-btn-secondary"}`}
            style={{ padding: "6px 16px", fontSize: "12px" }}
          >
            🏋️ Training Jobs
          </button>
          <button
            onClick={() => setActiveSubTab("optimizer")}
            className={`glass-btn ${activeSubTab === "optimizer" ? "" : "glass-btn-secondary"}`}
            style={{ padding: "6px 16px", fontSize: "12px" }}
          >
            🎯 Prompt Optimizer
          </button>
          <button
            onClick={() => setActiveSubTab("evals")}
            className={`glass-btn ${activeSubTab === "evals" ? "" : "glass-btn-secondary"}`}
            style={{ padding: "6px 16px", fontSize: "12px" }}
          >
            📊 Experiment Evaluations
          </button>
        </div>

        {/* SUB TAB 1: Training Jobs */}
        {activeSubTab === "jobs" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h4 style={{ fontSize: "14px", fontWeight: "bold" }}>Training Run Pipelines</h4>
              <button onClick={() => setIsLaunchingJob(true)} className="glass-btn" style={{ fontSize: "11px", padding: "6px 12px" }}>
                ⚡ Launch New Training Job
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "20px" }}>
              
              {/* Jobs Table */}
              <div className="glass-panel" style={{ padding: "16px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                      <th style={{ padding: "6px" }}>Name</th>
                      <th style={{ padding: "6px" }}>Type</th>
                      <th style={{ padding: "6px" }}>Status</th>
                      <th style={{ padding: "6px" }}>Progress</th>
                      <th style={{ padding: "6px" }}>Metrics</th>
                      <th style={{ padding: "6px", textAlign: "right" }}>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map(j => {
                      let statusColor = "var(--text-muted)";
                      if (j.status === "training") statusColor = "var(--accent-primary)";
                      if (j.status === "completed") statusColor = "#10b981";

                      return (
                        <tr key={j.id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                          <td style={{ padding: "6px", fontWeight: "bold" }}>{j.name}</td>
                          <td style={{ padding: "6px", textTransform: "uppercase" }}>{j.type.replace("_", " ")}</td>
                          <td style={{ padding: "6px", color: statusColor, fontWeight: "bold" }}>{j.status.toUpperCase()}</td>
                          <td style={{ padding: "6px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <div style={{ flex: 1, height: "4px", background: "rgba(255,255,255,0.05)", borderRadius: "2px", overflow: "hidden" }}>
                                <div style={{ height: "100%", width: `${j.progress}%`, background: "var(--accent-primary)" }} />
                              </div>
                              <span>{j.progress}%</span>
                            </div>
                          </td>
                          <td style={{ padding: "6px", color: "var(--text-secondary)" }}>
                            loss: {j.metrics.loss} | acc: {j.metrics.accuracy}%
                          </td>
                          <td style={{ padding: "6px", textAlign: "right" }}>
                            <button onClick={() => setSelectedJobId(j.id)} className="glass-btn glass-btn-secondary" style={{ fontSize: "9px", padding: "2px 6px" }}>
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Checkpoints & metrics details */}
              <div className="glass-panel" style={{ padding: "16px" }}>
                <h5 style={{ fontSize: "12px", fontWeight: "700", marginBottom: "10px" }}>Experiment Details</h5>

                {selectedJob ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "11px" }}>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Job ID:</span>
                      <div style={{ fontFamily: "monospace" }}>{selectedJob.id}</div>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Learning Rate:</span>
                      <div><code>{selectedJob.learning_rate}</code></div>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Total Epochs:</span>
                      <div>{selectedJob.epochs} epochs</div>
                    </div>

                    <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "10px", marginTop: "5px" }}>
                      <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Trained Checkpoints (Safetensors)</span>
                      
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "6px" }}>
                        {selectedJob.checkpoints.length > 0 ? (
                          selectedJob.checkpoints.map(cp => (
                            <div key={cp} style={{ padding: "6px", background: "rgba(0,0,0,0.2)", border: "1px solid var(--glass-border)", borderRadius: "4px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <span>💾 {cp}</span>
                              <span style={{ color: "var(--accent-primary)", fontSize: "9px" }}>Ready</span>
                            </div>
                          ))
                        ) : (
                          <div style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No checkpoints compiled yet (training in progress).</div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ color: "var(--text-muted)", fontSize: "11px", textAlign: "center", padding: "20px 0" }}>
                    Select a training job to view metrics log.
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* SUB TAB 2: Prompt Optimizer */}
        {activeSubTab === "optimizer" && (
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "bold" }}>AI Prompt Optimization Engine</h4>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "25px" }}>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Raw Prompt Input</label>
                  <textarea
                    className="glass-input"
                    rows={4}
                    value={rawPrompt}
                    onChange={e => setRawPrompt(e.target.value)}
                    style={{ fontSize: "12px" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Target Film style Template</label>
                  <select className="glass-input" value={targetStyle} onChange={e => setTargetStyle(e.target.value)} style={{ background: "#1a1a24" }}>
                    <option value="Cinematic Film Noir Close-Up">Cinematic Film Noir Close-Up</option>
                    <option value="Ethereal Sunset Landscape">Ethereal Sunset Landscape</option>
                  </select>
                </div>

                <button onClick={handleOptimizePrompt} className="glass-btn" style={{ marginTop: "10px" }}>
                  ⚡ Optimize Prompt Templates
                </button>
              </div>

              {/* Optimized Results */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase" }}>Optimized prompt template output</span>

                {optimizedResult ? (
                  <div className="glass-panel" style={{ padding: "16px", background: "rgba(0,136,255,0.05)", border: "1px solid var(--accent-primary)", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontSize: "12px", lineHeight: "1.5", color: "var(--text-secondary)" }}>
                      {optimizedResult.optimized_prompt}
                    </div>

                    <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "8px", fontSize: "10px", color: "#10b981", fontWeight: "bold" }}>
                      ✓ Estimated tokens saved: ~{optimizedResult.tokens_saved_estimate} tokens
                    </div>
                  </div>
                ) : (
                  <div style={{ flex: 1, border: "1px dashed var(--glass-border)", borderRadius: "6px", display: "flex", justifyContent: "center", alignItems: "center", color: "var(--text-muted)", fontSize: "11px" }}>
                    Run prompt templates optimization checks.
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* SUB TAB 3: Experiment Evaluations */}
        {activeSubTab === "evals" && (
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "bold" }}>LoRA / Fine-Tune Model Evaluations</h4>
            
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px" }}>Trained ID</th>
                  <th style={{ padding: "8px" }}>Base Model Coordinates</th>
                  <th style={{ padding: "8px" }}>FID Score (Lower is Better)</th>
                  <th style={{ padding: "8px" }}>User Rating</th>
                  <th style={{ padding: "8px" }}>Status Check</th>
                </tr>
              </thead>
              <tbody>
                {evaluations.map(ev => (
                  <tr key={ev.lora_id} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "8px", fontWeight: "bold" }}>{ev.lora_id}</td>
                    <td style={{ padding: "8px" }}>{ev.base_model}</td>
                    <td style={{ padding: "8px" }}>{ev.fid_score > 0 ? ev.fid_score : "N/A (Audio)"}</td>
                    <td style={{ padding: "8px", color: "#f59e0b", fontWeight: "bold" }}>⭐ {ev.user_rating} / 5.0</td>
                    <td style={{ padding: "8px" }}>
                      <span className="badge badge-success" style={{ fontSize: "9px" }}>{ev.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* MODAL: Register Dataset */}
      {isRegisteringDataset && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleRegisterDataset} className="glass-panel" style={{ padding: "25px", width: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Register Training Dataset</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Dataset Name</label>
              <input type="text" className="glass-input" value={newDatasetName} onChange={e => setNewDatasetName(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Dataset Type</label>
              <select className="glass-input" value={newDatasetType} onChange={e => setNewDatasetType(e.target.value)} style={{ background: "#1a1a24" }}>
                <option value="images">Image Samples (LoRA)</option>
                <option value="audio">Voice Audio Samples (TTS)</option>
                <option value="text">Text Prompts dataset</option>
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Samples Count</label>
                <input type="number" min="1" className="glass-input" value={samplesCount} onChange={e => setSamplesCount(parseInt(e.target.value) || 10)} required />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Dataset Size (Bytes)</label>
                <input type="number" min="1000" className="glass-input" value={sizeBytes} onChange={e => setSizeBytes(parseInt(e.target.value) || 1000000)} required />
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Register Dataset</button>
              <button type="button" onClick={() => setIsRegisteringDataset(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Launch Training Job */}
      {isLaunchingJob && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <form onSubmit={handleLaunchJob} className="glass-panel" style={{ padding: "25px", width: "400px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>Launch AI Training Run</h3>
            
            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Job Name</label>
              <input type="text" className="glass-input" value={newJobName} onChange={e => setNewJobName(e.target.value)} required />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Tuning Type</label>
              <select className="glass-input" value={newJobType} onChange={e => setNewJobType(e.target.value)} style={{ background: "#1a1a24" }}>
                <option value="lora_character">Character LoRA Fine-tune</option>
                <option value="lora_style">Style LoRA Fine-tune</option>
                <option value="voice_finetuning">Voice Fine-tuning TTS</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Training Dataset ID</label>
              <select className="glass-input" value={newDatasetId} onChange={e => setNewDatasetId(e.target.value)} style={{ background: "#1a1a24" }}>
                {datasets.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.type})</option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Epochs count</label>
                <input type="number" min="1" max="100" className="glass-input" value={newEpochs} onChange={e => setNewEpochs(parseInt(e.target.value) || 10)} required />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Learning Rate (LR)</label>
                <input type="number" step="0.000001" min="0.000001" max="0.01" className="glass-input" value={newLr} onChange={e => setNewLr(parseFloat(e.target.value) || 0.0001)} required />
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              <button type="submit" className="glass-btn" style={{ flex: 1 }}>Launch Run</button>
              <button type="button" onClick={() => setIsLaunchingJob(false)} className="glass-btn glass-btn-secondary" style={{ flex: 1 }}>Cancel</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
