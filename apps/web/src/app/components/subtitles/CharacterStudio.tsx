"use client";

import React, { useState, useEffect } from "react";
import { api } from "../../auth-context";

interface Character {
  id: string;
  project_id: string;
  name: string;
  gender?: string;
  voice_profile_id?: string;
  description?: string;
  voice_settings?: any;
  character_metadata?: {
    reference_images: string[];
    pose_library: string[];
    expression_library: string[];
    outfit_library: string[];
    consistency_score: number;
    relationships: string[];
    tags: string[];
    memory: string;
  };
}

interface CharacterStudioProps {
  projectId: string;
}

export const CharacterStudio: React.FC<CharacterStudioProps> = ({ projectId }) => {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedChar, setSelectedChar] = useState<Character | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [gender, setGender] = useState("male");
  const [description, setDescription] = useState("");
  const [newTag, setNewTag] = useState("");
  const [newPose, setNewPose] = useState("");
  const [newExpression, setNewExpression] = useState("");
  const [newOutfit, setNewOutfit] = useState("");
  const [newRelationship, setNewRelationship] = useState("");

  // Prompt Generator Settings
  const [selectedPose, setSelectedPose] = useState("standing");
  const [selectedExpr, setSelectedExpr] = useState("neutral");
  const [selectedOutfit, setSelectedOutfit] = useState("default outfit");
  const [compiledPrompt, setCompiledPrompt] = useState("");

  useEffect(() => {
    fetchCharacters();
  }, [projectId]);

  const fetchCharacters = async () => {
    try {
      const res = await api.get(`/characters/project/${projectId}`);
      setCharacters(res.data);
      if (res.data.length > 0 && !selectedChar) {
        selectCharacter(res.data[0]);
      }
    } catch (err) {
      console.error("Failed to load characters", err);
    }
  };

  const selectCharacter = (char: Character) => {
    setSelectedChar(char);
    setName(char.name);
    setGender(char.gender || "male");
    setDescription(char.description || "");
    
    const meta = char.character_metadata || {
      reference_images: [],
      pose_library: [],
      expression_library: [],
      outfit_library: [],
      consistency_score: 95,
      relationships: [],
      tags: [],
      memory: ""
    };

    if (meta.pose_library.length > 0) setSelectedPose(meta.pose_library[0]);
    if (meta.expression_library.length > 0) setSelectedExpr(meta.expression_library[0]);
    if (meta.outfit_library.length > 0) setSelectedOutfit(meta.outfit_library[0]);
    setCompiledPrompt("");
  };

  const handleSave = async () => {
    if (!selectedChar) return;
    setIsSaving(true);
    try {
      const updatedMeta = {
        ...selectedChar.character_metadata,
        tags: selectedChar.character_metadata?.tags || ["primary"],
        pose_library: selectedChar.character_metadata?.pose_library || ["standing", "sitting"],
        expression_library: selectedChar.character_metadata?.expression_library || ["neutral", "happy"],
        outfit_library: selectedChar.character_metadata?.outfit_library || ["default outfit"],
        relationships: selectedChar.character_metadata?.relationships || [],
        reference_images: selectedChar.character_metadata?.reference_images || []
      };

      const payload = {
        project_id: projectId,
        name,
        gender,
        description,
        voice_profile_id: selectedChar.voice_profile_id || null,
        voice_settings: selectedChar.voice_settings || null,
        character_metadata: updatedMeta
      };

      const res = await api.put(`/characters/${selectedChar.id}`, payload);
      setSelectedChar(res.data);
      
      // Update characters list
      setCharacters(prev => prev.map(c => c.id === res.data.id ? res.data : c));
      alert("Character card saved successfully!");
    } catch (err) {
      console.error("Failed to save character card", err);
    } finally {
      setIsSaving(false);
    }
  };

  const createNewCharacter = async () => {
    try {
      const payload = {
        project_id: projectId,
        name: "New Character",
        gender: "female",
        description: "A mysterious newcomer to Zephyr City.",
        character_metadata: {
          reference_images: ["/ref_placeholder.png"],
          pose_library: ["standing", "sitting", "walking"],
          expression_library: ["neutral", "happy", "serious"],
          outfit_library: ["standard attire", "adventurer jacket"],
          consistency_score: 98,
          relationships: ["Zephyr (Friend)"],
          tags: ["support", "secondary"],
          memory: "Grew up in the outskirts, holds a mysterious key."
        }
      };
      const res = await api.post("/characters", payload);
      setCharacters(prev => [...prev, res.data]);
      selectCharacter(res.data);
    } catch (err) {
      console.error("Failed to create character", err);
    }
  };

  const handleGeneratePrompt = async () => {
    if (!selectedChar) return;
    try {
      const res = await api.post(`/characters/${selectedChar.id}/generate-prompt`, {
        pose: selectedPose,
        expression: selectedExpr,
        outfit: selectedOutfit,
        lighting: "cinematic sunset lighting"
      });
      setCompiledPrompt(res.data.compiled_prompt);
    } catch (err) {
      console.error("Failed to build prompt", err);
    }
  };

  const handleAddTag = () => {
    if (!selectedChar || !newTag.trim()) return;
    const meta = selectedChar.character_metadata || {
      reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
    };
    const tags = [...(meta.tags || []), newTag.trim()];
    setSelectedChar({
      ...selectedChar,
      character_metadata: { ...meta, tags }
    });
    setNewTag("");
  };

  const handleAddPose = () => {
    if (!selectedChar || !newPose.trim()) return;
    const meta = selectedChar.character_metadata || {
      reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
    };
    const pose_library = [...(meta.pose_library || []), newPose.trim()];
    setSelectedChar({
      ...selectedChar,
      character_metadata: { ...meta, pose_library }
    });
    setNewPose("");
  };

  const handleAddExpression = () => {
    if (!selectedChar || !newExpression.trim()) return;
    const meta = selectedChar.character_metadata || {
      reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
    };
    const expression_library = [...(meta.expression_library || []), newExpression.trim()];
    setSelectedChar({
      ...selectedChar,
      character_metadata: { ...meta, expression_library }
    });
    setNewExpression("");
  };

  const handleAddOutfit = () => {
    if (!selectedChar || !newOutfit.trim()) return;
    const meta = selectedChar.character_metadata || {
      reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
    };
    const outfit_library = [...(meta.outfit_library || []), newOutfit.trim()];
    setSelectedChar({
      ...selectedChar,
      character_metadata: { ...meta, outfit_library }
    });
    setNewOutfit("");
  };

  const handleAddRelationship = () => {
    if (!selectedChar || !newRelationship.trim()) return;
    const meta = selectedChar.character_metadata || {
      reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
    };
    const relationships = [...(meta.relationships || []), newRelationship.trim()];
    setSelectedChar({
      ...selectedChar,
      character_metadata: { ...meta, relationships }
    });
    setNewRelationship("");
  };

  const filteredChars = characters.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.character_metadata?.tags || []).some(t => t.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "20px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Sidebar: Character Database List */}
      <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Character Database</h3>
        <input
          type="text"
          placeholder="Search by name or tag..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="glass-input"
          style={{ width: "100%", padding: "8px 12px" }}
        />
        
        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
          {filteredChars.map(char => (
            <div
              key={char.id}
              onClick={() => selectCharacter(char)}
              className={`glass-btn ${selectedChar?.id === char.id ? "" : "glass-btn-secondary"}`}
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
                <span style={{ fontWeight: "600" }}>{char.name}</span>
                <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>{char.gender}</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                {(char.character_metadata?.tags || []).map((t, idx) => (
                  <span key={idx} style={{ fontSize: "9px", background: "var(--accent-glow)", padding: "2px 6px", borderRadius: "10px" }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button onClick={createNewCharacter} className="glass-btn" style={{ width: "100%" }}>
          + Add New Character
        </button>
      </div>

      {/* Main Console: Character Customization Canvas */}
      {selectedChar ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "20px", overflowY: "auto" }}>
          
          {/* Column 1: Card Properties and Custom Libraries */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "700" }}>Character Profile Card</h2>
              <button onClick={handleSave} disabled={isSaving} className="glass-btn">
                {isSaving ? "Saving..." : "Save Character Card"}
              </button>
            </div>

            {/* General Profile fields */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: "15px" }}>
              <div>
                <label className="glass-label">Character Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                />
              </div>
              <div>
                <label className="glass-label">Gender</label>
                <select
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="non-binary">Non-binary</option>
                </select>
              </div>
            </div>

            <div>
              <label className="glass-label">Visual & Character Description</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="glass-input"
                rows={3}
                style={{ width: "100%", padding: "8px", resize: "none" }}
              />
            </div>

            {/* Poses, Expressions & Outfits Custom Libraries */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              
              {/* Pose Library */}
              <div style={{ border: "1px solid var(--glass-border)", padding: "12px", borderRadius: "8px" }}>
                <span style={{ fontWeight: "600", fontSize: "12px" }}>Pose Library</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "8px 0" }}>
                  {(selectedChar.character_metadata?.pose_library || []).map((p, idx) => (
                    <span key={idx} style={{ fontSize: "10px", background: "var(--bg-card)", padding: "4px 8px", borderRadius: "4px" }}>
                      {p}
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "5px" }}>
                  <input
                    type="text"
                    placeholder="Add pose..."
                    value={newPose}
                    onChange={e => setNewPose(e.target.value)}
                    className="glass-input"
                    style={{ flex: 1, padding: "4px", fontSize: "11px" }}
                  />
                  <button onClick={handleAddPose} className="glass-btn" style={{ padding: "4px 8px" }}>+</button>
                </div>
              </div>

              {/* Expression Library */}
              <div style={{ border: "1px solid var(--glass-border)", padding: "12px", borderRadius: "8px" }}>
                <span style={{ fontWeight: "600", fontSize: "12px" }}>Expression Library</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "8px 0" }}>
                  {(selectedChar.character_metadata?.expression_library || []).map((ex, idx) => (
                    <span key={idx} style={{ fontSize: "10px", background: "var(--bg-card)", padding: "4px 8px", borderRadius: "4px" }}>
                      {ex}
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "5px" }}>
                  <input
                    type="text"
                    placeholder="Add expression..."
                    value={newExpression}
                    onChange={e => setNewExpression(e.target.value)}
                    className="glass-input"
                    style={{ flex: 1, padding: "4px", fontSize: "11px" }}
                  />
                  <button onClick={handleAddExpression} className="glass-btn" style={{ padding: "4px 8px" }}>+</button>
                </div>
              </div>

            </div>

            {/* Outfits and Relationships catalog */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              
              {/* Outfit catalog */}
              <div style={{ border: "1px solid var(--glass-border)", padding: "12px", borderRadius: "8px" }}>
                <span style={{ fontWeight: "600", fontSize: "12px" }}>Outfit Catalog</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "8px 0" }}>
                  {(selectedChar.character_metadata?.outfit_library || []).map((o, idx) => (
                    <span key={idx} style={{ fontSize: "10px", background: "var(--bg-card)", padding: "4px 8px", borderRadius: "4px" }}>
                      {o}
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "5px" }}>
                  <input
                    type="text"
                    placeholder="Add outfit..."
                    value={newOutfit}
                    onChange={e => setNewOutfit(e.target.value)}
                    className="glass-input"
                    style={{ flex: 1, padding: "4px", fontSize: "11px" }}
                  />
                  <button onClick={handleAddOutfit} className="glass-btn" style={{ padding: "4px 8px" }}>+</button>
                </div>
              </div>

              {/* Relationships catalog */}
              <div style={{ border: "1px solid var(--glass-border)", padding: "12px", borderRadius: "8px" }}>
                <span style={{ fontWeight: "600", fontSize: "12px" }}>Relationships</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "8px 0" }}>
                  {(selectedChar.character_metadata?.relationships || []).map((r, idx) => (
                    <span key={idx} style={{ fontSize: "10px", background: "var(--bg-card)", padding: "4px 8px", borderRadius: "4px" }}>
                      {r}
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "5px" }}>
                  <input
                    type="text"
                    placeholder="Link character..."
                    value={newRelationship}
                    onChange={e => setNewRelationship(e.target.value)}
                    className="glass-input"
                    style={{ flex: 1, padding: "4px", fontSize: "11px" }}
                  />
                  <button onClick={handleAddRelationship} className="glass-btn" style={{ padding: "4px 8px" }}>+</button>
                </div>
              </div>

            </div>

            {/* Reference Images library */}
            <div>
              <span style={{ fontWeight: "600", fontSize: "12px", display: "block", marginBottom: "8px" }}>Reference Image Library</span>
              <div style={{ display: "flex", gap: "10px" }}>
                <div style={{ width: "80px", height: "80px", border: "1px dashed var(--glass-border)", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "rgba(255,255,255,0.03)" }}>
                  <span style={{ fontSize: "20px", color: "var(--text-secondary)" }}>+</span>
                </div>
                <div style={{ width: "80px", height: "80px", background: "rgba(255, 255, 255, 0.05)", border: "1px solid var(--glass-border)", borderRadius: "4px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
                  <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>default_v1</span>
                </div>
              </div>
            </div>

          </div>

          {/* Column 2: Prompt Generator, Consistency Lock & Live Previews */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Consistency & Prompt Compiler</h3>

            {/* Consistency Engine seed parameters lock */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "12px", fontWeight: "600" }}>Face Seed Consistency Lock</span>
                <span style={{ fontSize: "11px", color: "var(--accent-primary)", fontWeight: "600" }}>
                  {selectedChar.character_metadata?.consistency_score || 95}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                value={selectedChar.character_metadata?.consistency_score || 95}
                onChange={e => {
                  const val = parseInt(e.target.value);
                  const meta = selectedChar.character_metadata || {
                    reference_images: [], pose_library: [], expression_library: [], outfit_library: [], consistency_score: 95, relationships: [], tags: [], memory: ""
                  };
                  setSelectedChar({
                    ...selectedChar,
                    character_metadata: { ...meta, consistency_score: val }
                  });
                }}
                style={{ width: "100%" }}
              />
            </div>

            {/* Prompt Generator configurations */}
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label className="glass-label">Select Pose</label>
                <select
                  value={selectedPose}
                  onChange={e => setSelectedPose(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  {(selectedChar.character_metadata?.pose_library || []).map((p, idx) => (
                    <option key={idx} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="glass-label">Select Expression</label>
                <select
                  value={selectedExpr}
                  onChange={e => setSelectedExpr(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  {(selectedChar.character_metadata?.expression_library || []).map((ex, idx) => (
                    <option key={idx} value={ex}>{ex}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="glass-label">Select Outfit</label>
                <select
                  value={selectedOutfit}
                  onChange={e => setSelectedOutfit(e.target.value)}
                  className="glass-input"
                  style={{ width: "100%", padding: "8px" }}
                >
                  {(selectedChar.character_metadata?.outfit_library || []).map((o, idx) => (
                    <option key={idx} value={o}>{o}</option>
                  ))}
                </select>
              </div>

              <button onClick={handleGeneratePrompt} className="glass-btn" style={{ marginTop: "10px" }}>
                Compile Image Prompt
              </button>
            </div>

            {/* Compiled prompt output */}
            {compiledPrompt && (
              <div style={{ border: "1px solid var(--accent-primary)", padding: "12px", borderRadius: "6px", background: "var(--accent-glow)" }}>
                <span style={{ fontSize: "11px", fontWeight: "600", display: "block", marginBottom: "4px", color: "var(--accent-primary)" }}>
                  Compiled Flux/SDXL Prompt
                </span>
                <p style={{ fontSize: "11px", margin: 0, color: "var(--text-primary)", wordBreak: "break-word" }}>
                  {compiledPrompt}
                </p>
              </div>
            )}

            {/* Simulated Live preview frame */}
            <div style={{ flex: 1, border: "1px solid var(--glass-border)", borderRadius: "8px", background: "#0a0a0a", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", minHeight: "180px" }}>
              <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Live Preview Rendering Frame</span>
              <span style={{ fontSize: "10px", color: "#555", marginTop: "5px" }}>seed lock: 840192318</span>
            </div>

          </div>

        </div>
      ) : (
        <div className="glass-panel animate-fade-in" style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
          <p style={{ color: "var(--text-secondary)" }}>Select a character from the database list to start customizing.</p>
        </div>
      )}

    </div>
  );
};
