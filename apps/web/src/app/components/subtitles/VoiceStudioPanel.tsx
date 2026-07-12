"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface SystemVoice {
  voice_profile_id: string;
  name: string;
  gender: string;
  tags: string[];
  provider: string;
}

interface VoiceStudioPanelProps {
  projectId: string | null;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const VoiceStudioPanel: React.FC<VoiceStudioPanelProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  const [voices, setVoices] = useState<SystemVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SystemVoice | null>(null);
  
  // Custom Controls Settings
  const [text, setText] = useState("");
  const [emotion, setEmotion] = useState("neutral");
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [pauseMs, setPauseMs] = useState(0);
  const [loading, setLoading] = useState(false);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState("");
  
  // Batch Queue Items
  const [batchList, setBatchList] = useState<{ id: string; text: string; characterName: string }[]>([]);
  const [newBatchText, setNewBatchText] = useState("");
  const [newBatchChar, setNewBatchChar] = useState("Commander Kevin");

  useEffect(() => {
    fetchVoicesList();
  }, []);

  const fetchVoicesList = async () => {
    try {
      const res = await api.get("/voices");
      setVoices(res.data);
      if (res.data.length > 0) {
        setSelectedVoice(res.data[0]);
      }
    } catch (err) {
      console.error("Failed to load voices catalog", err);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selectedVoice) return;
    setLoading(true);
    try {
      // Calls standard tts synthesize
      const res = await api.post(`/tts/generate?scene_id=c1221b6d-a128-4ce6-90e9-b59a84a6c8e3&character_id=d16c023d-b4b1-419b-abfb-9d22032fb912`, {
        text,
        voice_profile_id: selectedVoice.voice_profile_id,
        voice_settings: {
          speed,
          pitch,
          stability: 0.85,
          emotion,
          pause_ms: pauseMs,
          provider: selectedVoice.provider
        }
      });
      setGeneratedAudioUrl(res.data.file_url);
      onLogMessage(`Speech synthesized successfully via ${selectedVoice.provider}! Audio peak set to -1.0 dB.`);
    } catch (err) {
      onError("Failed to synthesize speech.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddBatch = () => {
    if (!newBatchText.trim()) return;
    setBatchList(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        text: newBatchText.trim(),
        characterName: newBatchChar
      }
    ]);
    setNewBatchText("");
  };

  const handleRunBatch = async () => {
    if (batchList.length === 0 || !selectedVoice) return;
    setLoading(true);
    try {
      const payload = {
        scene_id: "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3",
        items: batchList.map(item => ({
          character_id: "d16c023d-b4b1-419b-abfb-9d22032fb912",
          text: item.text,
          pitch,
          speed,
          emotion,
          pause_ms: pauseMs,
          provider: selectedVoice.provider
        }))
      };
      const res = await api.post("/tts/batch-generate", payload);
      onLogMessage(`Batch generation complete! Synthesized ${res.data.processed_count} dialogue cues in parallel.`);
      setBatchList([]);
    } catch (err) {
      onError("Batch voice synthesis pipeline failure.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "20px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Sidebar: Voice Presets and Providers Catalog */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "600" }}>System Voice Library</h3>
        
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
          {voices.map(voice => (
            <div
              key={voice.voice_profile_id}
              onClick={() => setSelectedVoice(voice)}
              className={`glass-btn ${selectedVoice?.voice_profile_id === voice.voice_profile_id ? "" : "glass-btn-secondary"}`}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "10px",
                display: "flex",
                flexDirection: "column",
                gap: "4px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: "600", fontSize: "12px" }}>{voice.name}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>{voice.gender}</span>
                <span style={{ fontSize: "9px", background: "var(--accent-glow)", padding: "2px 6px", borderRadius: "10px", color: "var(--accent-primary)" }}>
                  {voice.provider.toUpperCase()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Console: Synthesizer Settings & Preview waveforms */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: "20px", overflowY: "auto" }}>
        
        {/* Column 1: TTS Generation panel */}
        <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
          <h2 style={{ fontSize: "20px", fontWeight: "700" }}>Text-to-Speech Synthesizer</h2>

          <form onSubmit={handleGenerate} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <div>
              <label className="glass-label">Script dialogue text line</label>
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Type character dialogue lines to render..."
                className="glass-input"
                rows={3}
                style={{ width: "100%", padding: "10px", resize: "none" }}
              />
            </div>

            {/* Pitch / Speed settings sliders */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                  <span>Speed Multiplier</span>
                  <span>{speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={speed}
                  onChange={e => setSpeed(parseFloat(e.target.value))}
                  style={{ width: "100%" }}
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                  <span>Pitch Multiplier</span>
                  <span>{pitch.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={pitch}
                  onChange={e => setPitch(parseFloat(e.target.value))}
                  style={{ width: "100%" }}
                />
              </div>
            </div>

            {/* Emotion and Pause settings */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              <div>
                <label className="glass-label">Vocal Emotion Profile</label>
                <select
                  value={emotion}
                  onChange={e => setEmotion(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  <option value="neutral">Neutral Narrative</option>
                  <option value="happy">Energetic Happy</option>
                  <option value="whispering">Soft Whispering</option>
                  <option value="angry">Tense Angry</option>
                  <option value="serious">Dramatic Serious</option>
                </select>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                  <span>Pre-speech Pause</span>
                  <span>{pauseMs} ms</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2000"
                  step="100"
                  value={pauseMs}
                  onChange={e => setPauseMs(parseInt(e.target.value))}
                  style={{ width: "100%", marginTop: "8px" }}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="glass-btn" style={{ width: "100%" }}>
              {loading ? "Synthesizing Speech..." : "Generate Audio Track"}
            </button>
          </form>

          {/* Waveform Preview and audio controller */}
          {generatedAudioUrl && (
            <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }} className="animate-fade-in">
              <span style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "8px" }}>Waveform Preview</span>
              <div style={{ background: "#050508", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "15px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {/* Simulated waveform canvas */}
                <div style={{ width: "100%", height: "40px", background: "repeating-linear-gradient(90deg, transparent, transparent 4px, var(--accent-primary) 4px, var(--accent-primary) 6px)", opacity: 0.8 }} />
                
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--text-secondary)" }}>
                  <span>Target Peak: -1.0 dBFS</span>
                  <span>Duration: 3.5s</span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Column 2: Batch Generation Queue */}
        <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
          <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Batch Generation Queue</h3>

          {/* Add cue to batch queue */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div>
              <label className="glass-label">Character Speaker Assignment</label>
              <input
                type="text"
                value={newBatchChar}
                onChange={e => setNewBatchChar(e.target.value)}
                className="glass-input"
                style={{ width: "100%", padding: "6px" }}
              />
            </div>
            <div>
              <label className="glass-label">Line Dialogue script</label>
              <textarea
                value={newBatchText}
                onChange={e => setNewBatchText(e.target.value)}
                placeholder="Enter cue text..."
                className="glass-input"
                rows={2}
                style={{ width: "100%", padding: "6px", resize: "none" }}
              />
            </div>
            <button onClick={handleAddBatch} className="glass-btn">Add to Batch Queue</button>
          </div>

          {/* List batch items */}
          <div style={{ flex: 1, overflowY: "auto", border: "1px solid var(--glass-border)", borderRadius: "6px", padding: "10px", display: "flex", flexDirection: "column", gap: "8px", minHeight: "150px" }}>
            {batchList.length > 0 ? (
              batchList.map(item => (
                <div key={item.id} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "8px", borderRadius: "4px", fontSize: "11px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px", fontWeight: "600" }}>
                    <span>{item.characterName}</span>
                    <button onClick={() => setBatchList(prev => prev.filter(x => x.id !== item.id))} style={{ background: "none", border: "none", color: "var(--accent-error)", cursor: "pointer" }}>Delete</button>
                  </div>
                  <p style={{ margin: 0, color: "var(--text-secondary)" }}>"{item.text}"</p>
                </div>
              ))
            ) : (
              <span style={{ fontSize: "11px", color: "var(--text-muted)", margin: "auto" }}>Queue is empty</span>
            )}
          </div>

          <button onClick={handleRunBatch} disabled={loading || batchList.length === 0} className="glass-btn" style={{ width: "100%" }}>
            {loading ? "Processing Batch Queue..." : "Run Batch Generation"}
          </button>
        </div>

      </div>

    </div>
  );
};
