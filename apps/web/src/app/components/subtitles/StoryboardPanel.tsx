"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface StoryboardFrame {
  id: string;
  project_id: string;
  scene_id?: string;
  shot_number: number;
  prompt: string;
  camera_angle?: string;
  lens?: string;
  movement?: string;
  lighting?: string;
  mood?: string;
  file_url?: string;
  seed?: number;
  status: string;
  version: number;
  created_at: string;
}

interface StoryboardPanelProps {
  projectId: string | null;
  onAddAssetToSequencer: (asset: any) => void;
}

export const StoryboardPanel: React.FC<StoryboardPanelProps> = ({
  projectId,
  onAddAssetToSequencer,
}) => {
  const [frames, setFrames] = useState<StoryboardFrame[]>([]);
  const [selectedFrame, setSelectedFrame] = useState<StoryboardFrame | null>(null);
  
  // Custom Generation Settings
  const [prompt, setPrompt] = useState("");
  const [shotNumber, setShotNumber] = useState(1);
  const [cameraAngle, setCameraAngle] = useState("Medium Close Up");
  const [lens, setLens] = useState("35mm anamorphic");
  const [movement, setMovement] = useState("static pan");
  const [lighting, setLighting] = useState("cinematic golden hour");
  const [mood, setMood] = useState("neon cyberpunk");
  const [seed, setSeed] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [compiledPrompt, setCompiledPrompt] = useState("");

  useEffect(() => {
    fetchStoryboardFrames();
  }, [projectId]);

  const fetchStoryboardFrames = async () => {
    if (!projectId) return;
    try {
      const res = await api.get(`/storyboards/project/${projectId}`);
      setFrames(res.data);
      if (res.data.length > 0 && !selectedFrame) {
        selectFrame(res.data[0]);
      }
    } catch (err) {
      console.error("Failed to load storyboard frames", err);
    }
  };

  const selectFrame = (frame: StoryboardFrame) => {
    setSelectedFrame(frame);
    setPrompt(frame.prompt);
    setShotNumber(frame.shot_number);
    setCameraAngle(frame.camera_angle || "Medium Close Up");
    setLens(frame.lens || "35mm anamorphic");
    setMovement(frame.movement || "static pan");
    setLighting(frame.lighting || "cinematic golden hour");
    setMood(frame.mood || "neon cyberpunk");
    setSeed(frame.seed ? frame.seed.toString() : "");
    setCompiledPrompt("");
  };

  const handleCreateFrame = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const payload = {
        project_id: projectId,
        shot_number: frames.length + 1,
        prompt: prompt || "A wide shot of Zephyr standing on the launchpad looking at the starship.",
        camera_angle: cameraAngle,
        lens,
        movement,
        lighting,
        mood,
        seed: seed ? parseInt(seed) : undefined
      };

      const res = await api.post("/storyboards", payload);
      setFrames(prev => [...prev, res.data]);
      selectFrame(res.data);
    } catch (err) {
      console.error("Failed to add storyboard frame", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateFrame = async () => {
    if (!selectedFrame) return;
    setIsSaving(true);
    try {
      const payload = {
        project_id: projectId || "",
        shot_number: shotNumber,
        prompt,
        camera_angle: cameraAngle,
        lens,
        movement,
        lighting,
        mood,
        seed: seed ? parseInt(seed) : undefined
      };

      const res = await api.put(`/storyboards/${selectedFrame.id}`, payload);
      setSelectedFrame(res.data);
      setFrames(prev => prev.map(f => f.id === res.data.id ? res.data : f));
      alert("Storyboard scene card updated successfully!");
    } catch (err) {
      console.error("Failed to update frame details", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCompilePrompt = () => {
    if (!prompt.trim()) return;
    const compiled = (
      `A professional cinematic shot. ${prompt}. ` +
      `Shot type: ${cameraAngle}, filmed with lens: ${lens}. ` +
      `Camera movement: ${movement}. Lighting profile: ${lighting}, atmospheric mood: ${mood}. ` +
      `Photorealistic, detailed film frame, --seed ${seed || "random"}`
    );
    setCompiledPrompt(compiled);
  };

  const handleAddToTimeline = () => {
    if (!selectedFrame) return;
    onAddAssetToSequencer({
      id: selectedFrame.id,
      file_url: selectedFrame.file_url || "",
      file_type: "image",
      filename: selectedFrame.prompt,
      duration_seconds: 4.0
    });
    alert("Storyboard frame successfully synced to multitrack sequencer timeline!");
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: "20px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Sidebar: Shot List Timeline */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Storyboard Shot List</h3>
        
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
          {frames.map((frame, idx) => (
            <div
              key={frame.id}
              onClick={() => selectFrame(frame)}
              className={`glass-btn ${selectedFrame?.id === frame.id ? "" : "glass-btn-secondary"}`}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "10px",
                display: "grid",
                gridTemplateColumns: "60px 1fr",
                gap: "10px",
                alignItems: "center"
              }}
            >
              <div style={{ width: "50px", height: "35px", background: "rgba(255,255,255,0.05)", border: "1px solid var(--glass-border)", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {frame.file_url ? (
                  <span style={{ fontSize: "8px", color: "var(--accent-primary)", fontWeight: "600" }}>FRAME</span>
                ) : (
                  <span style={{ fontSize: "8px" }}>MOCK</span>
                )}
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: "600", fontSize: "12px" }}>Shot #{frame.shot_number}</span>
                  <span style={{ fontSize: "9px", color: "var(--text-secondary)" }}>v{frame.version}</span>
                </div>
                <span style={{ fontSize: "10px", color: "var(--text-secondary)", display: "block", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                  {frame.prompt}
                </span>
              </div>
            </div>
          ))}
        </div>

        <button onClick={handleCreateFrame} className="glass-btn" style={{ width: "100%" }}>
          + Add Storyboard Scene Card
        </button>
      </div>

      {/* Main Panel: Storyboard Editor Canvas */}
      {selectedFrame ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: "20px", overflowY: "auto" }}>
          
          {/* Column 1: Scene Cards, Shot Settings */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "700" }}>Scene Card #{selectedFrame.shot_number}</h2>
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={handleAddToTimeline} className="glass-btn" style={{ border: "1px solid var(--accent-primary)", color: "var(--accent-primary)" }}>
                  Link to Timeline
                </button>
                <button onClick={handleUpdateFrame} disabled={isSaving} className="glass-btn">
                  {isSaving ? "Saving..." : "Update Card Details"}
                </button>
              </div>
            </div>

            <div>
              <label className="glass-label">Visual Frame Descriptor Prompt</label>
              <textarea
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                className="glass-input"
                rows={4}
                style={{ width: "100%", padding: "10px", resize: "none" }}
              />
            </div>

            {/* AI suggestions grid selectors */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              
              <div>
                <label className="glass-label">AI Camera Suggestions</label>
                <select
                  value={cameraAngle}
                  onChange={e => setCameraAngle(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  <option value="Extreme Close Up">Extreme Close Up (ECU)</option>
                  <option value="Close Up">Close Up (CU)</option>
                  <option value="Medium Close Up">Medium Close Up (MCU)</option>
                  <option value="Medium Shot">Medium Shot (MS)</option>
                  <option value="Medium Wide Shot">Medium Wide Shot (MWS)</option>
                  <option value="Wide Shot">Wide Shot (WS)</option>
                  <option value="Extreme Wide Shot">Extreme Wide Shot (EWS)</option>
                </select>
              </div>

              <div>
                <label className="glass-label">Lens Suggestions</label>
                <select
                  value={lens}
                  onChange={e => setLens(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  <option value="18mm Ultra-Wide">18mm Ultra-Wide</option>
                  <option value="35mm Anamorphic">35mm Anamorphic</option>
                  <option value="50mm Cinematic Standard">50mm Cinematic Standard</option>
                  <option value="85mm Portrait Telephoto">85mm Portrait Telephoto</option>
                  <option value="135mm Telephoto Close-Up">135mm Telephoto Close-Up</option>
                </select>
              </div>

            </div>

            {/* Camera movement, lighting, mood selectors */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
              
              <div>
                <label className="glass-label">Camera Movement</label>
                <select
                  value={movement}
                  onChange={e => setMovement(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "6px", fontSize: "11px" }}
                >
                  <option value="static pan">Static Pan</option>
                  <option value="tracking dolly">Tracking Dolly</option>
                  <option value="tilt up/down">Tilt Up/Down</option>
                  <option value="crane boom shot">Crane Boom Shot</option>
                  <option value="handheld shake">Handheld Shake</option>
                </select>
              </div>

              <div>
                <label className="glass-label">Lighting Profile</label>
                <select
                  value={lighting}
                  onChange={e => setLighting(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "6px", fontSize: "11px" }}
                >
                  <option value="cinematic golden hour">Cinematic Golden Hour</option>
                  <option value="high key daylight">High Key Daylight</option>
                  <option value="low-key chiaroscuro">Low-Key Chiaroscuro</option>
                  <option value="neon noir night">Neon Noir Night</option>
                  <option value="dramatic volumetric rays">Dramatic Volumetric Rays</option>
                </select>
              </div>

              <div>
                <label className="glass-label">Atmospheric Mood</label>
                <select
                  value={mood}
                  onChange={e => setMood(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "6px", fontSize: "11px" }}
                >
                  <option value="neon cyberpunk">Neon Cyberpunk</option>
                  <option value="industrial grit">Industrial Grit</option>
                  <option value="utopian clean">Utopian Clean</option>
                  <option value="surreal dreamscape">Surreal Dreamscape</option>
                  <option value="melancholic space void">Melancholic Space Void</option>
                </select>
              </div>

            </div>

            {/* Version revision counter */}
            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Revision Version History</span>
              <span style={{ fontSize: "12px", color: "var(--accent-primary)", fontWeight: "600" }}>
                Active Version: v{selectedFrame.version}
              </span>
            </div>

          </div>

          {/* Column 2: Prompt compiler outputs & Image generation queue */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Diffusion Compiler & Queue</h3>

            {/* Compiled Prompt Export */}
            <div>
              <button onClick={handleCompilePrompt} className="glass-btn" style={{ width: "100%", marginBottom: "10px" }}>
                Compile Prompt Output
              </button>
              {compiledPrompt && (
                <div style={{ border: "1px solid var(--accent-primary)", padding: "12px", borderRadius: "6px", background: "var(--accent-glow)", marginBottom: "15px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "600", display: "block", marginBottom: "4px", color: "var(--accent-primary)" }}>
                    Compiled SDXL Diffusion Prompt
                  </span>
                  <p style={{ fontSize: "11px", margin: 0, color: "var(--text-primary)", wordBreak: "break-word" }}>
                    {compiledPrompt}
                  </p>
                </div>
              )}
            </div>

            {/* Live frame canvas container */}
            <div style={{ width: "100%", aspectRatio: "16/9", background: "#050508", border: "1px solid var(--glass-border)", borderRadius: "8px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", overflow: "hidden" }}>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Storyboard Image Live Frame</span>
              <span style={{ fontSize: "10px", color: "#444", marginTop: "4px" }}>Status: {selectedFrame.status.toUpperCase()}</span>
            </div>

            {/* Simulated generation queue parameters */}
            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
              <span style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "8px" }}>Image Generation Queue</span>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.02)", padding: "8px 12px", borderRadius: "4px", fontSize: "11px" }}>
                <span>Shot #{selectedFrame.shot_number} compile task</span>
                <span style={{ color: "var(--accent-success)", fontWeight: "600" }}>COMPLETED</span>
              </div>
            </div>

          </div>

        </div>
      ) : (
        <div className="glass-panel animate-fade-in" style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
          <p style={{ color: "var(--text-secondary)" }}>Add a new storyboard frame or select an item from the shot list to begin customizing.</p>
        </div>
      )}

    </div>
  );
};
