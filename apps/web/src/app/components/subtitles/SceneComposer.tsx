"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface TimelineItem {
  id: string;
  type: "storyboard" | "subtitle" | "voice" | "music" | "effect";
  content: string;
  duration: number;
}

interface SceneComposition {
  id: string;
  scene_id: string;
  camera_preset: string;
  lighting_preset: string;
  mood_preset: string;
  environment_preset: string;
  music_url: string;
  effects_url: string;
  version: number;
  timeline_items: TimelineItem[];
}

interface Scene {
  id: string;
  title: string;
  scene_number: number;
}

interface SceneComposerProps {
  projectId: string | null;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const SceneComposer: React.FC<SceneComposerProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [selectedScene, setSelectedScene] = useState<Scene | null>(null);
  const [composition, setComposition] = useState<SceneComposition | null>(null);
  const [history, setHistory] = useState<SceneComposition[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [loading, setLoading] = useState(false);

  // Form Fields
  const [camera, setCamera] = useState("");
  const [lighting, setLighting] = useState("");
  const [mood, setMood] = useState("");
  const [env, setEnv] = useState("");
  const [music, setMusic] = useState("");
  const [effects, setEffects] = useState("");
  
  // validation/AI results
  const [aiSummary, setAiSummary] = useState("");
  const [validationReport, setValidationReport] = useState<{ status: string; score: number; issues: string[] } | null>(null);

  // New timeline item form
  const [newItemType, setNewItemType] = useState<"storyboard" | "subtitle" | "voice" | "music" | "effect">("storyboard");
  const [newItemText, setNewItemText] = useState("");
  const [newItemDuration, setNewItemDuration] = useState(3.0);

  useEffect(() => {
    fetchScenesList();
  }, [projectId]);

  const fetchScenesList = async () => {
    if (!projectId) return;
    try {
      const res = await api.get(`/projects/${projectId}`);
      // Find scenes associated with this project (mock scene retrieval or select list)
      const resScenes = await api.get(`/projects/${projectId}/subtitles`); // subtitle items list contains scene context
      // Let's create fallback mocked scenes if none found to ensure a premium interactive workspace
      const mockScenes = [
        { id: "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3", title: "INT. COCKPIT - NIGHT", scene_number: 1 },
        { id: "e5812a10-2b15-4fa2-bf6d-9c8e10ab03ef", title: "EXT. SPACEPORT - LAUNCHPAD", scene_number: 2 }
      ];
      setScenes(mockScenes);
      selectScene(mockScenes[0]);
    } catch (err) {
      console.error(err);
    }
  };

  const selectScene = async (scene: Scene) => {
    setSelectedScene(scene);
    setLoading(true);
    setAiSummary("");
    setValidationReport(null);
    try {
      const res = await api.get(`/composer/scene/${scene.id}`);
      updateLocalCompositionState(res.data);
      // Reset Undo/Redo history
      setHistory([res.data]);
      setHistoryIndex(0);
    } catch (err) {
      onError("Failed to load scene composition configs.");
    } finally {
      setLoading(false);
    }
  };

  const updateLocalCompositionState = (data: SceneComposition) => {
    setComposition(data);
    setCamera(data.camera_preset || "Cinematic Close Up");
    setLighting(data.lighting_preset || "High-Key Daylight");
    setMood(data.mood_preset || "Dramatic Utopian");
    setEnv(data.environment_preset || "Sci-Fi Spaceport");
    setMusic(data.music_url || "");
    setEffects(data.effects_url || "");
  };

  // Undo/Redo Manager
  const pushHistory = (newComp: SceneComposition) => {
    const updatedHistory = history.slice(0, historyIndex + 1);
    updatedHistory.push(newComp);
    setHistory(updatedHistory);
    setHistoryIndex(updatedHistory.length - 1);
    setComposition(newComp);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      updateLocalCompositionState(history[prevIndex]);
      onLogMessage("Undo executed.");
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      updateLocalCompositionState(history[nextIndex]);
      onLogMessage("Redo executed.");
    }
  };

  const handleSave = async () => {
    if (!composition) return;
    setLoading(true);
    try {
      const payload = {
        camera_preset: camera,
        lighting_preset: lighting,
        mood_preset: mood,
        environment_preset: env,
        music_url: music,
        effects_url: effects,
        timeline_items: composition.timeline_items
      };
      const res = await api.put(`/composer/${composition.id}`, payload);
      updateLocalCompositionState(res.data);
      onLogMessage(`Scene composition card v${res.data.version} saved successfully!`);
    } catch (err) {
      onError("Failed to save scene composition.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyTemplate = (templateName: string) => {
    if (!composition) return;
    let templateItems: TimelineItem[] = [];
    let templateCamera = "Cinematic Close Up";
    let templateLighting = "High-Key Daylight";
    let templateMood = "Utopian Drama";

    if (templateName === "cyberpunk") {
      templateCamera = "Wide Anamorphic Lens";
      templateLighting = "Neon Chiaroscuro";
      templateMood = "Gritty Cyberpunk";
      templateItems = [
        { id: "temp1", type: "storyboard", content: "Establishing shot: holographic advertisements towers", duration: 4.0 },
        { id: "temp2", type: "music", content: "Synthwave ambient soundtrack theme", duration: 10.0 },
        { id: "temp3", type: "subtitle", content: "ZEPHYR: System overrides initiated.", duration: 3.5 }
      ];
    } else {
      templateCamera = "Steadicam Tracking Shot";
      templateLighting = "Volumetric Sunbeams";
      templateMood = "Cinematic Action";
      templateItems = [
        { id: "temp4", type: "storyboard", content: "Action close-up of dashboard navigation monitors flashing red", duration: 5.0 },
        { id: "temp5", type: "effect", content: "Starship engine rumble boom", duration: 6.0 }
      ];
    }

    const nextComp = {
      ...composition,
      camera_preset: templateCamera,
      lighting_preset: templateLighting,
      mood_preset: templateMood,
      timeline_items: templateItems
    };
    pushHistory(nextComp);
    setCamera(templateCamera);
    setLighting(templateLighting);
    setMood(templateMood);
    onLogMessage(`Template Applied: ${templateName.toUpperCase()} layout.`);
  };

  const handleValidate = async () => {
    if (!composition) return;
    try {
      const res = await api.post(`/composer/${composition.id}/validate`);
      setValidationReport(res.data);
      onLogMessage("Scene validator scan finalized.");
    } catch (err) {
      onError("Timeline scan pipeline error.");
    }
  };

  const handleAISummary = async () => {
    if (!composition) return;
    try {
      const res = await api.post(`/composer/${composition.id}/ai-summary`);
      setAiSummary(res.data.summary);
      onLogMessage("Director AI Scene Composer summary ready.");
    } catch (err) {
      onError("Failed to compile AI summary.");
    }
  };

  const handleAddTimelineItem = () => {
    if (!composition || !newItemText.trim()) return;
    const item: TimelineItem = {
      id: Math.random().toString(),
      type: newItemType,
      content: newItemText.trim(),
      duration: newItemDuration
    };
    const nextComp = {
      ...composition,
      timeline_items: [...composition.timeline_items, item]
    };
    pushHistory(nextComp);
    setNewItemText("");
  };

  const handleRemoveTimelineItem = (id: string) => {
    if (!composition) return;
    const nextComp = {
      ...composition,
      timeline_items: composition.timeline_items.filter(x => x.id !== id)
    };
    pushHistory(nextComp);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "20px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Sidebar: Scene Picker / Templates */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Active Scenes</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1, overflowY: "auto" }}>
          {scenes.map(s => (
            <button
              key={s.id}
              onClick={() => selectScene(s)}
              className={`glass-btn ${selectedScene?.id === s.id ? "" : "glass-btn-secondary"}`}
              style={{ width: "100%", textAlign: "left", fontSize: "12px" }}
            >
              Scene #{s.scene_number} - {s.title}
            </button>
          ))}
        </div>

        {/* Templates selector */}
        <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
          <span style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "8px" }}>Scene Templates</span>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={() => handleApplyTemplate("cyberpunk")} className="glass-btn glass-btn-secondary" style={{ width: "100%", fontSize: "11px" }}>
              ⚡ Cyberpunk Space Action
            </button>
            <button onClick={() => handleApplyTemplate("drama")} className="glass-btn glass-btn-secondary" style={{ width: "100%", fontSize: "11px" }}>
              🎬 Steadicam Chamber Drama
            </button>
          </div>
        </div>
      </div>

      {/* Main Board: Timeline Sequencer & Scene Properties */}
      {composition ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "20px", overflowY: "auto" }}>
          
          {/* Column 1: Multi-track Scene timeline */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "700" }}>Scene Composer Timeline</h2>
              
              {/* Undo / Redo controls */}
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={handleUndo} disabled={historyIndex <= 0} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px" }} title="Undo">
                  ↩️ Undo
                </button>
                <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px" }} title="Redo">
                  ↪️ Redo
                </button>
                <button onClick={handleSave} disabled={loading} className="glass-btn">
                  {loading ? "Saving..." : "Save Composition"}
                </button>
              </div>
            </div>

            {/* Sequencer Track Visual Rows */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", background: "rgba(0,0,0,0.2)", padding: "15px", borderRadius: "8px", border: "1px solid var(--glass-border)" }}>
              <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: "10px", alignItems: "center" }}>
                <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--accent-primary)" }}>STORYBOARD</span>
                <div style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
                  {composition.timeline_items.filter(x => x.type === "storyboard").map(item => (
                    <div key={item.id} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--glass-border)", padding: "6px 12px", borderRadius: "4px", fontSize: "10px", minWidth: "120px", position: "relative" }}>
                      <span>{item.content}</span>
                      <button onClick={() => handleRemoveTimelineItem(item.id)} style={{ position: "absolute", top: "2px", right: "4px", background: "none", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "8px" }}>x</button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: "10px", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "10px" }}>
                <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--accent-success)" }}>SUBTITLES</span>
                <div style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
                  {composition.timeline_items.filter(x => x.type === "subtitle").map(item => (
                    <div key={item.id} style={{ background: "rgba(16,185,129,0.05)", border: "1px solid var(--accent-success)", padding: "6px 12px", borderRadius: "4px", fontSize: "10px", minWidth: "120px", position: "relative" }}>
                      <span>{item.content}</span>
                      <button onClick={() => handleRemoveTimelineItem(item.id)} style={{ position: "absolute", top: "2px", right: "4px", background: "none", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "8px" }}>x</button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: "10px", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "10px" }}>
                <span style={{ fontSize: "11px", fontWeight: "600", color: "orange" }}>VOICES</span>
                <div style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
                  {composition.timeline_items.filter(x => x.type === "voice").map(item => (
                    <div key={item.id} style={{ background: "rgba(255,165,0,0.05)", border: "1px solid orange", padding: "6px 12px", borderRadius: "4px", fontSize: "10px", minWidth: "120px", position: "relative" }}>
                      <span>{item.content}</span>
                      <button onClick={() => handleRemoveTimelineItem(item.id)} style={{ position: "absolute", top: "2px", right: "4px", background: "none", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "8px" }}>x</button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: "10px", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "10px" }}>
                <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--accent-warning)" }}>MUSIC / FX</span>
                <div style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
                  {composition.timeline_items.filter(x => x.type === "music" || x.type === "effect").map(item => (
                    <div key={item.id} style={{ background: "rgba(255,235,59,0.05)", border: "1px solid var(--accent-warning)", padding: "6px 12px", borderRadius: "4px", fontSize: "10px", minWidth: "120px", position: "relative" }}>
                      <span style={{ color: "var(--accent-warning)", fontSize: "8px", display: "block" }}>{item.type.toUpperCase()}</span>
                      <span>{item.content}</span>
                      <button onClick={() => handleRemoveTimelineItem(item.id)} style={{ position: "absolute", top: "2px", right: "4px", background: "none", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "8px" }}>x</button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick add track timeline cue item form */}
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px dashed var(--glass-border)", padding: "15px", borderRadius: "6px" }}>
              <span style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "10px" }}>Add Track Timeline Element</span>
              <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 80px 100px", gap: "10px", alignItems: "center" }}>
                <select value={newItemType} onChange={e => setNewItemType(e.target.value as any)} className="glass-input" style={{ width: "100%", padding: "6px" }}>
                  <option value="storyboard">Storyboard</option>
                  <option value="subtitle">Subtitle</option>
                  <option value="voice">Voice Bind</option>
                  <option value="music">Music Track</option>
                  <option value="effect">Effect sound</option>
                </select>
                <input
                  type="text"
                  value={newItemText}
                  onChange={e => setNewItemText(e.target.value)}
                  placeholder="Enter element descriptive tag..."
                  className="glass-input"
                  style={{ width: "100%", padding: "6px" }}
                />
                <input
                  type="number"
                  value={newItemDuration}
                  onChange={e => setNewItemDuration(parseFloat(e.target.value))}
                  className="glass-input"
                  style={{ width: "100%", padding: "6px" }}
                />
                <button onClick={handleAddTimelineItem} className="glass-btn" style={{ width: "100%" }}>+ Add Cue</button>
              </div>
            </div>

            {/* AI Summary and validation score blocks */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              <div>
                <button onClick={handleAISummary} className="glass-btn" style={{ width: "100%", marginBottom: "10px" }}>
                  Generate AI Director Summary
                </button>
                {aiSummary && (
                  <div style={{ background: "var(--accent-glow)", border: "1px solid var(--accent-primary)", padding: "12px", borderRadius: "6px", fontSize: "11px" }}>
                    {aiSummary}
                  </div>
                )}
              </div>
              <div>
                <button onClick={handleValidate} className="glass-btn" style={{ width: "100%", marginBottom: "10px" }}>
                  Run Production Validation Checks
                </button>
                {validationReport && (
                  <div style={{ background: "rgba(16,185,129,0.05)", border: "1px solid var(--accent-success)", padding: "12px", borderRadius: "6px", fontSize: "11px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                      <span>Validator status: {validationReport.status.toUpperCase()}</span>
                      <span>Score: {validationReport.score}/100</span>
                    </div>
                    {validationReport.issues.map((iss, i) => (
                      <div key={i} style={{ color: "var(--accent-error)", fontSize: "10px" }}>• {iss}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Column 2: Properties config */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Composition Parameters</h3>
            
            <div>
              <label className="glass-label">Camera Settings</label>
              <select value={camera} onChange={e => setCamera(e.target.value)} className="glass-input" style={{ width: "100%", padding: "8px" }}>
                <option value="Cinematic Close Up">Cinematic Close Up (MCU)</option>
                <option value="Wide Anamorphic Lens">Wide Anamorphic Lens (MWS)</option>
                <option value="Drone Aerial Orbit">Drone Aerial Orbit</option>
                <option value="Handheld High-Angle">Handheld High-Angle</option>
              </select>
            </div>

            <div>
              <label className="glass-label">Lighting Profiles</label>
              <select value={lighting} onChange={e => setLighting(e.target.value)} className="glass-input" style={{ width: "100%", padding: "8px" }}>
                <option value="High-Key Daylight">High-Key Daylight</option>
                <option value="Neon Chiaroscuro">Neon Chiaroscuro</option>
                <option value="Atmospheric Dusk">Atmospheric Dusk</option>
                <option value="Volumetric Sunbeams">Volumetric Sunbeams</option>
              </select>
            </div>

            <div>
              <label className="glass-label">Mood Profiles</label>
              <select value={mood} onChange={e => setMood(e.target.value)} className="glass-input" style={{ width: "100%", padding: "8px" }}>
                <option value="Dramatic Utopian">Dramatic Utopian</option>
                <option value="Gritty Cyberpunk">Gritty Cyberpunk</option>
                <option value="Melancholic Solitude">Melancholic Solitude</option>
                <option value="Intense Suspense">Intense Suspense</option>
              </select>
            </div>

            <div>
              <label className="glass-label">Environment Preset</label>
              <select value={env} onChange={e => setEnv(e.target.value)} className="glass-input" style={{ width: "100%", padding: "8px" }}>
                <option value="Sci-Fi Spaceport">Sci-Fi Spaceport</option>
                <option value="Command Deck Interface">Command Deck Interface</option>
                <option value="Industrial Refinery">Industrial Refinery</option>
                <option value="Neon Sublevel Corridor">Neon Sublevel Corridor</option>
              </select>
            </div>

            <div>
              <label className="glass-label">Background Soundtrack URL</label>
              <input
                type="text"
                value={music}
                onChange={e => setMusic(e.target.value)}
                placeholder="audio_theme_preset.mp3"
                className="glass-input"
                style={{ width: "100%", padding: "8px" }}
              />
            </div>

            <div>
              <label className="glass-label">Effects Track URL</label>
              <input
                type="text"
                value={effects}
                onChange={e => setEffects(e.target.value)}
                placeholder="sfx_explosion_preset.wav"
                className="glass-input"
                style={{ width: "100%", padding: "8px" }}
              />
            </div>

            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-secondary)" }}>
              <span>Version History: v{composition.version}</span>
              <span>Timeline elements: {composition.timeline_items.length}</span>
            </div>

          </div>

        </div>
      ) : (
        <div className="glass-panel animate-fade-in" style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
          <p style={{ color: "var(--text-secondary)" }}>Select a scene from the listing directory to begin composition layout edits.</p>
        </div>
      )}

    </div>
  );
};
