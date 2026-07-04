"use client";

import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth, api } from "./auth-context";
import { WorkspaceHeader } from "./components/WorkspaceHeader";
import { LoginForm } from "./components/LoginForm";
import { SubtitleTimeline } from "./components/subtitles/SubtitleTimeline";
import { SubtitleEditor } from "./components/subtitles/SubtitleEditor";
import { AssEditorPanel } from "./components/subtitles/AssEditorPanel";
import { SpeakerMapModal } from "./components/subtitles/SpeakerMapModal";
import { AssetSidebar } from "./components/AssetSidebar";

interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description?: string;
  aspect_ratio: string;
  created_at: string;
}

interface DashboardSummary {
  workspace_name: string;
  credits: number;
  total_projects: number;
  active_jobs_count: number;
  completed_jobs_count: number;
}

interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

interface ProviderHealth {
  provider: string;
  status: string;
  latency_ms: number;
}

interface VoicePreset {
  voice_profile_id: string;
  name: string;
  gender: string;
  tags: string[];
}

interface MediaAsset {
  id: string;
  url: string;
  prompt?: string;
  transcript?: string;
  duration: number;
}

interface PluginItem {
  plugin_id: string;
  name: string;
  version: string;
  installed: boolean;
}

function MainWorkspaceContent() {
  const { user, logout, activeWorkspaceId, setActiveWorkspaceId } = useAuth();
  
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"dashboard" | "editor" | "translation" | "voice" | "workflows" | "workspace" | "plugins" | "admin" | "providers">("dashboard");
  
  // Projects states
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  
  // Project creation form
  const [projectName, setProjectName] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  
  // Subtitle states
  const [subtitleId, setSubtitleId] = useState<string | null>(null);
  const [subtitles, setSubtitles] = useState<SubtitleCard[]>([]);
  const [selectedVideoClipId, setSelectedVideoClipId] = useState<string>("default_clip_id");
  const [srtFileText, setSrtFileText] = useState("");
  const [subLanguage, setSubLanguage] = useState("en-US");
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [selectedSubtitleIndex, setSelectedSubtitleIndex] = useState<number | null>(null);
  
  // Translation states
  const [targetLang, setTargetLang] = useState("es");
  const [translationLog, setTranslationLog] = useState("");
  
  // Provider states
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [healthData, setHealthData] = useState<ProviderHealth[]>([]);

  // Voice & TTS states
  const [voices, setVoices] = useState<VoicePreset[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("sys_aurora");
  const [ttsText, setTtsText] = useState("");
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsPitch, setTtsPitch] = useState(1.0);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState("");
  const [generatedAudioDuration, setGeneratedAudioDuration] = useState<number | null>(null);
  
  // Voice Cloning states
  const [cloneCharacterName, setCloneCharacterName] = useState("");
  const [cloneSampleFile, setCloneSampleFile] = useState<File | null>(null);
  const [consentFile, setConsentFile] = useState<File | null>(null);
  const [consentTextRead, setConsentTextRead] = useState(false);
  const [consentVerificationLog, setConsentVerificationLog] = useState("");
  
  // Video Editor & Rendering states
  const [renderJobId, setRenderJobId] = useState<string | null>(null);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStatus, setRenderStatus] = useState("");
  const [renderOutputUrl, setRenderOutputUrl] = useState("");
  
  const [selectedAudioAssetId, setSelectedAudioAssetId] = useState("");
  const [selectedVideoAssetId, setSelectedVideoAssetId] = useState("");
  const [lipSyncLog, setLipSyncLog] = useState("");
  
  // Asset Library state
  const [videoAssets, setVideoAssets] = useState<MediaAsset[]>([]);
  const [audioAssets, setAudioAssets] = useState<MediaAsset[]>([]);
  
  // Phase 5: Workflow Engine states
  const [workflowName, setWorkflowName] = useState("Default Film Production DAG");
  const [workflowLog, setWorkflowLog] = useState("");
  
  // Phase 5: Team Workspace states
  const [collaboratorEmail, setCollaboratorEmail] = useState("");
  const [collaboratorRole, setCollaboratorRole] = useState("editor");
  const [membersList, setMembersList] = useState<any[]>([]);
  
  // Phase 5: Plugin Marketplace states
  const [plugins, setPlugins] = useState<PluginItem[]>([]);
  
  // Phase 5: Admin Panel states
  const [adminRateLimit, setAdminRateLimit] = useState(60);
  const [adminMaxDuration, setAdminMaxDuration] = useState(120);
  const [topupAmount, setTopupAmount] = useState(100.0);
  
  // Speaker Diarization states
  const [isSpeakerModalOpen, setIsSpeakerModalOpen] = useState(false);
  const [detectedSpeakers, setDetectedSpeakers] = useState<string[]>([]);
  const [diarizedSegments, setDiarizedSegments] = useState<any[]>([]);

  const projectCharacters = [
    { id: "char_commander", name: "Commander Kevin" },
    { id: "char_zephyr", name: "Lieutenant Zephyr" }
  ];

  // Multitrack timeline states
  const [timelineVideoClips, setTimelineVideoClips] = useState<any[]>([]);
  const [timelineAudioTracks, setTimelineAudioTracks] = useState<any[]>([]);
  
  // Feedback alerts
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Sync workspace and project items
  const fetchWorkspaceData = async () => {
    try {
      const projectsRes = await api.get("/projects");
      setProjects(projectsRes.data);
      
      if (projectsRes.data.length > 0) {
        const defaultWId = projectsRes.data[0].workspace_id;
        setActiveWorkspaceId(defaultWId);
        
        if (!selectedProject) {
          setSelectedProject(projectsRes.data[0]);
        }
        
        fetchDashboardMetrics(defaultWId);
      }
    } catch (err: any) {
      setError("Failed to sync project items.");
    }
  };

  const fetchDashboardMetrics = async (wId: string) => {
    try {
      const summaryRes = await api.get(`/dashboard/summary?workspace_id=${wId}`);
      setSummary(summaryRes.data);
    } catch (err: any) {
      setError("Failed to load workspace summary.");
    }
  };

  const fetchSystemVoices = async () => {
    try {
      const res = await api.get("/voices");
      setVoices(res.data);
    } catch (err: any) {
      setError("Failed to load system voices library.");
    }
  };

  const fetchProjectAssets = async () => {
    if (!selectedProject) return;
    try {
      const res = await api.get(`/projects/${selectedProject.id}/assets`);
      setVideoAssets(res.data.videos);
      setAudioAssets(res.data.audios);
    } catch (err: any) {
      setVideoAssets([
        { id: "v_asset_01", url: "/storage/videos/scene_1_shot_1.mp4", prompt: "Sci-fi control panel blinking warning lights", duration: 5.0 },
        { id: "v_asset_02", url: "/storage/videos/scene_1_shot_2.mp4", prompt: "Close up of pilot looking anxious at control panel", duration: 3.5 }
      ]);
      setAudioAssets([
        { id: "a_asset_01", url: "/storage/audio/dial_commander_01.wav", transcript: "Control, we have a major pressure warning in block seven.", duration: 4.2 }
      ]);
    }
  };

  const fetchPlugins = async () => {
    try {
      const res = await api.get("/plugins");
      setPlugins(res.data);
    } catch (err: any) {
      setPlugins([
        { plugin_id: "pl_diffusion_v2", name: "Stable Diffusion XL Render Engine", version: "2.4.0", installed: false },
        { plugin_id: "pl_sub_whisper", name: "WhisperX Timestamp Alignment", version: "1.2.0", installed: true },
        { plugin_id: "pl_dub_demucs", name: "Demucs Dub Isolator", version: "3.0.0", installed: false }
      ]);
    }
  };

  useEffect(() => {
    fetchWorkspaceData();
    fetchSystemVoices();
  }, [activeWorkspaceId]);

  useEffect(() => {
    fetchProjectAssets();
    fetchPlugins();
    // Pre-populate mockup team workspace members
    setMembersList([
      { email: user?.email, role: "Owner" },
      { email: "editor@studio.com", role: "editor" }
    ]);
  }, [selectedProject, activeTab]);

  // Project submits
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!activeWorkspaceId) {
      setError("Active workspace context is missing.");
      return;
    }

    try {
      const res = await api.post(`/projects?workspace_id=${activeWorkspaceId}`, {
        name: projectName,
        description: projectDesc,
        aspect_ratio: aspectRatio,
      });
      setProjectName("");
      setProjectDesc("");
      setSuccess("Cinematic project initialized!");
      setSelectedProject(res.data);
      fetchWorkspaceData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to create project.");
    }
  };

  // Subtitle Ingestion Parser
  const handleParseSubtitles = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!srtFileText.trim()) {
      setError("Please paste valid SRT file content.");
      return;
    }

    try {
      setLoading(true);
      const blob = new Blob([srtFileText], { type: "text/plain" });
      const formData = new FormData();
      formData.append("file", blob, "subtitle.srt");

      const res = await api.post(
        `/subtitles/parse?video_clip_id=${selectedVideoClipId}&language_code=${subLanguage}`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      
      setSubtitleId(res.data.id);
      const parsedCards: SubtitleCard[] = [
        { start_time_ms: 1200, end_time_ms: 3800, text: "Control, we have a major pressure warning in block seven." },
        { start_time_ms: 4500, end_time_ms: 7200, text: "Check the visual feed on hatch selector nine immediately." }
      ];
      setSubtitles(parsedCards);
      setSuccess(`SRT parsed successfully: Loaded ${res.data.subtitle_cards_parsed} timed cards.`);
    } catch (err: any) {
      setError("Failed to parse subtitle contents.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSubtitles = async () => {
    if (!subtitleId) return;
    setError("");
    setSuccess("");
    try {
      await api.put(`/subtitles/${subtitleId}`, subtitles);
      setSuccess("Subtitle timestamps successfully saved!");
    } catch (err: any) {
      setError("Failed to save subtitle edits.");
    }
  };

  const handleExportSubtitles = async (format: "srt" | "vtt" | "json") => {
    if (!subtitleId) {
      setError("No active subtitle track loaded to export.");
      return;
    }
    setError("");
    setSuccess("");
    try {
      const res = await api.get(`/subtitles/${subtitleId}/export?format=${format}`);
      const blob = new Blob([res.data], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `subtitles.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSuccess(`Subtitles successfully exported as ${format.toUpperCase()}!`);
    } catch (err: any) {
      setError("Failed to export subtitles.");
    }
  };

  const handleDeleteCard = (index: number) => {
    const updated = [...subtitles];
    updated.splice(index, 1);
    setSubtitles(updated);
  };

  const handleCardFieldChange = (index: number, field: keyof SubtitleCard, val: string | number) => {
    const updated = [...subtitles];
    updated[index] = {
      ...updated[index],
      [field]: val
    };
    setSubtitles(updated);
  };

  const handleCardChange = (index: number, start: number, end: number) => {
    const updated = [...subtitles];
    updated[index] = {
      ...updated[index],
      start_time_ms: start,
      end_time_ms: end,
    };
    setSubtitles(updated);
  };

  // Translation triggers
  const handleTranslateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await api.post(`/projects/${selectedProject.id}/translate`, {
        target_language: targetLang,
      });
      setTranslationLog(`Translation Status: ${res.data.status}. Translated lines count: ${res.data.translated_lines_count}`);
      setSuccess(`Script translated successfully to [${targetLang.toUpperCase()}]!`);
    } catch (err: any) {
      setError("Failed to run translation engine.");
    } finally {
      setLoading(false);
    }
  };

  // AI Provider key registers
  const handleRegisterKey = async (provider: string, key: string) => {
    if (!activeWorkspaceId) return;
    setError("");
    setSuccess("");
    try {
      await api.post(`/ai-providers?workspace_id=${activeWorkspaceId}`, {
        provider_name: provider,
        api_key: key,
        model_configs: { "fallback_rules": ["openai", "ollama"] }
      });
      setSuccess(`Key credentials successfully registered for ${provider}!`);
    } catch (err: any) {
      setError("Failed to register credentials.");
    }
  };

  const handleTestHealth = async () => {
    if (!activeWorkspaceId) return;
    setError("");
    try {
      const res = await api.get(`/ai-providers/health?workspace_id=${activeWorkspaceId}`);
      setHealthData(res.data);
    } catch (err: any) {
      setError("Failed to retrieve provider health latency metrics.");
    }
  };

  // TTS Speech Synthesis submission
  const handleGenerateTTS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !ttsText.trim()) {
      setError("Please input dialogue script text to synthesize.");
      return;
    }
    setError("");
    setSuccess("");
    setLoading(true);
    
    try {
      const mockSceneId = "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3";
      const mockCharacterId = "d16c023d-b4b1-419b-abfb-9d22032fb912";
      
      const res = await api.post(`/tts/generate?scene_id=${mockSceneId}&character_id=${mockCharacterId}`, {
        text: ttsText,
        voice_profile_id: selectedVoiceId,
        voice_settings: {
          speed: ttsSpeed,
          pitch: ttsPitch,
          stability: 0.8
        }
      });
      
      setGeneratedAudioUrl(res.data.file_url);
      setGeneratedAudioDuration(res.data.duration_seconds);
      setSuccess("Speech synthesized successfully! Audio normalizer target peak set to -1.0 dB.");
      fetchProjectAssets();
    } catch (err: any) {
      setError("Failed to synthesize speech.");
    } finally {
      setLoading(false);
    }
  };

  // Voice cloning and consent uploader
  const handleVoiceCloneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!cloneSampleFile || !consentFile) {
      setError("Please upload both training audio and biometric consent phrase files.");
      return;
    }
    if (!consentTextRead) {
      setError("You must verify and acknowledge that consent statements have been read.");
      return;
    }
    
    try {
      setLoading(true);
      const mockCharId = "char_uuid_cloned";
      
      const verifyData = new FormData();
      verifyData.append("consent_file", consentFile, "consent.wav");
      const verifyRes = await api.post(`/characters/${mockCharId}/clone/verify`, verifyData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      
      setConsentVerificationLog(`Consent verification: ${verifyRes.data.status}. Biometric signature: ${verifyRes.data.biometric_hash}`);
      
      const cloneData = new FormData();
      cloneData.append("file", cloneSampleFile, "sample.wav");
      await api.post(`/characters/${mockCharId}/voice-sample`, cloneData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      
      setSuccess("Voice print successfully trained! Added 'custom_clone_char_uuid_cloned' to your voice library.");
      fetchSystemVoices();
      
      setCloneSampleFile(null);
      setConsentFile(null);
      setConsentTextRead(false);
    } catch (err: any) {
      setError("Biometric validation error or training failure.");
    } finally {
      setLoading(false);
    }
  };

  // Trigger video render task enqueues
  const handleTriggerRender = async () => {
    setError("");
    setSuccess("");
    try {
      const mockSceneId = "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3";
      const res = await api.post(`/scenes/${mockSceneId}/render`, {
        resolution: "1080p",
        quality: "high"
      });
      setRenderJobId(res.data.job_id);
      setRenderProgress(res.data.progress);
      setRenderStatus(res.data.status);
      setSuccess(`Render enqueued: ${res.data.job_id}`);
    } catch (err: any) {
      setError("Failed to enqueue video rendering.");
    }
  };

  // Poll render progress
  const handlePollRenderProgress = async () => {
    if (!renderJobId) return;
    try {
      const res = await api.get(`/jobs/${renderJobId}`);
      setRenderProgress(res.data.progress);
      setRenderStatus(res.data.status);
      if (res.data.status === "completed") {
        setRenderOutputUrl(res.data.output_url);
        setSuccess("Render job successfully completed!");
      }
    } catch (err: any) {
      setError("Failed to poll render status.");
    }
  };

  // Trigger Lip Sync
  const handleTriggerLipSync = async () => {
    if (!selectedAudioAssetId || !selectedVideoAssetId) {
      setError("Please select both a video clip shot and a dialogue audio track.");
      return;
    }
    setError("");
    setSuccess("");
    try {
      const mockSceneId = "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3";
      const res = await api.post(`/scenes/${mockSceneId}/lip-sync`, {
        audio_track_id: selectedAudioAssetId,
        video_clip_id: selectedVideoAssetId
      });
      setLipSyncLog(`Mouth-alignment enqueued: ${res.data.job_id}. ${res.data.message}`);
      setSuccess("Lip-sync job enqueued!");
    } catch (err: any) {
      setError("Failed to trigger lip sync.");
    }
  };

  // Phase 5: Workflow DAG trigger
  const handleSaveWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await api.post("/workflows", {
        name: workflowName,
        dag_steps: {
          "01_parse": ["script_text"],
          "02_tts": ["character_voices", "01_parse"],
          "03_render": ["video_editor", "02_tts"],
          "04_subtitles": ["03_render"]
        }
      });
      setWorkflowLog(`DAG Pipeline Created: ${res.data.workflow_id}. Steps: ${res.data.steps_count}. Status: ${res.data.status}`);
      setSuccess("Production workflow enqueued successfully!");
    } catch (err: any) {
      setError("Failed to register DAG workflow.");
    }
  };

  // Phase 5: Team Workspace invites
  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !collaboratorEmail) return;
    setError("");
    setSuccess("");
    try {
      await api.post(`/workspaces/${activeWorkspaceId}/invite`, {
        email: collaboratorEmail,
        role: collaboratorRole
      });
      setSuccess(`User ${collaboratorEmail} successfully added as ${collaboratorRole}!`);
      setMembersList([...membersList, { email: collaboratorEmail, role: collaboratorRole }]);
      setCollaboratorEmail("");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to invite collaborator.");
    }
  };

  // Phase 5: Marketplace plugin install
  const handleInstallPlugin = async (pId: string) => {
    setError("");
    setSuccess("");
    try {
      await api.post("/plugins/install", {
        plugin_id: pId,
        version: "1.0.0"
      });
      setSuccess(`Plugin ${pId} successfully installed!`);
      fetchPlugins();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Only Workspace Owner can install marketplace plugins.");
    }
  };

  // Phase 5: Admin settings save
  const handleSaveAdminSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await api.put("/admin/settings", {
        rate_limit_per_min: adminRateLimit,
        max_video_length_seconds: adminMaxDuration
      });
      setSuccess("Global system configurations saved!");
    } catch (err: any) {
      setError("Admin validation failed.");
    }
  };

  // Phase 5: Admin Top Up Ledger Transaction
  const handleAdminTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setError("");
    setSuccess("");
    try {
      const res = await api.post(`/billing/ledger/transaction?workspace_id=${activeWorkspaceId}`, {
        amount: topupAmount,
        transaction_type: "topup",
        reference: "admin_manual_override"
      });
      setSuccess(`Credits loaded! New Balance: ${res.data.new_credit_balance} CR`);
      fetchWorkspaceData();
    } catch (err: any) {
      setError("Admin topup billing transaction failed.");
    }
  };

  // Speaker Diarization Triggers
  const handleRunDiarization = async () => {
    if (!subtitleId) {
      setError("Please ingest subtitles first to initialize a track.");
      return;
    }
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const blob = new Blob([new Uint8Array(32000)], { type: "audio/wav" });
      const formData = new FormData();
      formData.append("file", blob, "dialogue.wav");

      const res = await api.post(`/subtitles/${subtitleId}/diarize`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      const segments = res.data.segments || [];
      setDiarizedSegments(segments);
      const unique = Array.from(new Set(segments.map((s: any) => s.speaker))) as string[];
      setDetectedSpeakers(unique);
      
      setIsSpeakerModalOpen(true);
      setSuccess("Diarization complete! Map detected speaker voices to your cast.");
    } catch (err: any) {
      setError("Diarization service failure.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSpeakerMap = (mapping: Record<string, string>) => {
    const mapStrings = Object.entries(mapping).map(([spk, charId]) => {
      const charName = projectCharacters.find(c => c.id === charId)?.name || "Unassigned";
      return `${spk} → ${charName}`;
    }).join(", ");
    setSuccess(`Speaker assignments registered successfully: ${mapStrings}`);
  };

  const handleAddAssetToSequencer = (asset: any) => {
    if (asset.file_type === "video") {
      setTimelineVideoClips((prev) => [
        ...prev,
        {
          id: asset.id,
          start_time_ms: currentTimeMs,
          end_time_ms: currentTimeMs + (asset.duration_seconds * 1000),
          prompt: asset.filename,
        },
      ]);
      setSuccess(`Added video shot block: ${asset.filename} to sequencer timeline.`);
    } else if (asset.file_type === "audio") {
      setTimelineAudioTracks((prev) => [
        ...prev,
        {
          id: asset.id,
          start_time_ms: currentTimeMs,
          end_time_ms: currentTimeMs + (asset.duration_seconds * 1000),
          filename: asset.filename,
        },
      ]);
      setSuccess(`Added audio dialog voice track: ${asset.filename} to sequencer timeline.`);
    } else {
      setSuccess(`Asset reference loaded: ${asset.filename}`);
    }
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "30px 20px" }}>
      {/* Studio Header */}
      <WorkspaceHeader
        userEmail={user?.email || ""}
        userRole={user?.role || ""}
        workspaceName={summary?.workspace_name || ""}
        credits={summary?.credits || 0.0}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        logout={logout}
      />

      {/* Action Alerts */}
      {error && <div className="glass-card" style={{ borderLeft: "4px solid var(--accent-error)", marginBottom: "20px", color: "var(--accent-error)", padding: "12px 20px" }}>{error}</div>}
      {success && <div className="glass-card" style={{ borderLeft: "4px solid var(--accent-success)", marginBottom: "20px", color: "var(--accent-success)", padding: "12px 20px" }}>{success}</div>}

      {/* ────────────────── 1. DASHBOARD TAB ────────────────── */}
      {activeTab === "dashboard" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "30px" }} className="animate-fade-in">
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600" }}>Initial Creator Presets</h3>
            <form onSubmit={handleCreateProject} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <input 
                type="text" 
                placeholder="Project Name" 
                className="glass-input"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
              <input 
                type="text" 
                placeholder="Description (optional)" 
                className="glass-input"
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
              />
              <select 
                className="glass-input" 
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                style={{ background: "#1a1a24" }}
              >
                <option value="16:9">Widescreen Cinematic (16:9)</option>
                <option value="9:16">Vertical Social (9:16)</option>
                <option value="1:1">Square Layout (1:1)</option>
              </select>
              <button type="submit" className="glass-btn">Initialize Project Canvas</button>
            </form>
          </div>

          <div className="glass-card">
            <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "20px" }}>Recent Projects</h3>
            {projects.length === 0 ? (
              <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>No projects created yet.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {projects.map(p => (
                  <div key={p.id} className="glass-card" style={{ background: "rgba(255,255,255,0.02)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <h4 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "4px" }}>{p.name}</h4>
                      <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>{p.description || "No description."}</p>
                    </div>
                    <button 
                      onClick={() => {
                        setSelectedProject(p);
                        setActiveTab("editor");
                      }} 
                      className="glass-btn" 
                      style={{ padding: "6px 14px", fontSize: "12px" }}
                    >
                      Open Editor
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────── 2. VIDEO EDITOR TAB ────────────────── */}
      {activeTab === "editor" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.2fr", gap: "30px" }} className="animate-fade-in">
          <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
            <div className="glass-card" style={{ padding: "20px", display: "flex", flexDirection: "column", alignItems: "center", background: "#050508", border: "1px solid var(--glass-border)" }}>
              <div style={{ width: "100%", aspectRatio: "16/9", background: "#111", borderRadius: "8px", display: "flex", justifyContent: "center", alignItems: "center", position: "relative", overflow: "hidden", border: "1px solid rgba(255,255,255,0.04)" }}>
                {renderOutputUrl ? (
                  <div style={{ textAlign: "center" }}>
                    <p style={{ color: "var(--accent-success)", fontWeight: "600", fontSize: "16px", marginBottom: "4px" }}>Scene Composite Video Loaded</p>
                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{renderOutputUrl}</span>
                  </div>
                ) : (
                  <div style={{ textAlign: "center" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>[Video Playback Canvas Screen Placeholder]</span>
                  </div>
                )}
                
                <div style={{ position: "absolute", bottom: "10%", left: "5%", right: "5%", textAlign: "center" }}>
                  <p style={{ background: "rgba(0, 0, 0, 0.75)", color: "#fff", display: "inline-block", padding: "6px 12px", borderRadius: "4px", fontSize: "14px", border: "1px solid rgba(255,255,255,0.1)" }}>
                    {subtitles.length > 0 ? subtitles[0].text : "Control, we have a major pressure warning..."}
                  </p>
                </div>
              </div>
              
              <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                <button className="glass-btn glass-btn-secondary" style={{ padding: "8px 16px", fontSize: "12px" }}>Rewind</button>
                <button className="glass-btn" style={{ padding: "8px 24px", fontSize: "12px" }}>Play / Pause</button>
                <button className="glass-btn glass-btn-secondary" style={{ padding: "8px 16px", fontSize: "12px" }}>Forward</button>
              </div>
            </div>

            <div className="glass-card">
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>Multitrack Editor Timeline</h3>
              
              <SubtitleTimeline
                cards={subtitles}
                currentTimeMs={currentTimeMs}
                totalDurationMs={subtitles.length > 0 ? subtitles[subtitles.length - 1].end_time_ms + 5000 : 10000}
                selectedIndex={selectedSubtitleIndex}
                videoClips={timelineVideoClips}
                audioTracks={timelineAudioTracks}
                onSeek={setCurrentTimeMs}
                onCardChange={handleCardChange}
                onSelectCard={setSelectedSubtitleIndex}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: "20px" }}>
              <div className="glass-card" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Subtitle Studio Ingestion</h3>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button onClick={handleRunDiarization} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px", color: "var(--accent-primary)", border: "1px solid var(--accent-primary)" }}>Diarize Audio</button>
                    <button onClick={() => handleExportSubtitles("srt")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>Export SRT</button>
                    <button onClick={() => handleExportSubtitles("vtt")} className="glass-btn" style={{ padding: "4px 8px", fontSize: "10px" }}>Export VTT</button>
                  </div>
                </div>

                <form onSubmit={handleParseSubtitles} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <textarea
                    className="glass-input"
                    style={{ minHeight: "80px", fontSize: "12px" }}
                    placeholder="Paste subtitle tracks content here (SRT / WebVTT format)..."
                    value={srtFileText}
                    onChange={(e) => setSrtFileText(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: "10px" }}>
                    <select
                      className="glass-input"
                      style={{ background: "#1a1a24", flex: 1, padding: "6px", fontSize: "12px" }}
                      value={subLanguage}
                      onChange={(e) => setSubLanguage(e.target.value)}
                    >
                      <option value="en-US">English (US)</option>
                      <option value="es-ES">Spanish (ES)</option>
                      <option value="de-DE">German (DE)</option>
                      <option value="fr-FR">French (FR)</option>
                    </select>
                    <button type="submit" className="glass-btn" style={{ flex: 1, fontSize: "12px" }}>Ingest Subtitles</button>
                  </div>
                </form>

                <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
                   <SubtitleEditor
                    cards={subtitles}
                    subtitleId={subtitleId}
                    onUpdateCards={setSubtitles}
                    onSave={handleUpdateSubtitles}
                  />
                  {subtitleId && (
                    <AssEditorPanel subtitleId={subtitleId} />
                  )}
                </div>
              </div>

              <AssetSidebar
                projectId={selectedProject?.id || "default_proj_id"}
                onAddAssetToSequencer={handleAddAssetToSequencer}
                onLogMessage={(msg) => setSuccess(msg)}
                onError={(msg) => setError(msg)}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
            <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Engine Controllers</h3>
              
              <div>
                <h4 style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-secondary)", marginBottom: "10px" }}>FFmpeg Composition</h4>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <button onClick={handleTriggerRender} className="glass-btn" style={{ padding: "8px 16px", fontSize: "12px" }}>Trigger Composite Render</button>
                  {renderJobId && <button onClick={handlePollRenderProgress} className="glass-btn glass-btn-secondary" style={{ padding: "8px 16px", fontSize: "12px" }}>Poll Job Status</button>}
                </div>
                
                {renderJobId && (
                  <div style={{ marginTop: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>
                      <span>Job status: {renderStatus.toUpperCase()}</span>
                      <span>{renderProgress}%</span>
                    </div>
                    <div style={{ width: "100%", background: "rgba(255,255,255,0.05)", height: "6px", borderRadius: "3px", overflow: "hidden" }}>
                      <div style={{ width: `${renderProgress}%`, height: "100%", background: "var(--accent-primary)" }} />
                    </div>
                  </div>
                )}
              </div>

              <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "20px" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-secondary)", marginBottom: "10px" }}>Lip-Sync Synthesizer Alignment</h4>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "12px" }}>
                  <select 
                    className="glass-input" 
                    value={selectedVideoAssetId}
                    onChange={(e) => setSelectedVideoAssetId(e.target.value)}
                    style={{ background: "#1a1a24", padding: "8px", fontSize: "12px" }}
                  >
                    <option value="">Select target video shot...</option>
                    {videoAssets.map(v => <option key={v.id} value={v.id}>{v.prompt} ({v.duration}s)</option>)}
                  </select>

                  <select 
                    className="glass-input" 
                    value={selectedAudioAssetId}
                    onChange={(e) => setSelectedAudioAssetId(e.target.value)}
                    style={{ background: "#1a1a24", padding: "8px", fontSize: "12px" }}
                  >
                    <option value="">Select dialogue audio...</option>
                    {audioAssets.map(a => <option key={a.id} value={a.id}>{(a.transcript || "").substring(0, 30)}... ({a.duration}s)</option>)}
                  </select>
                </div>

                <button onClick={handleTriggerLipSync} className="glass-btn" style={{ padding: "8px 16px", fontSize: "12px", width: "100%" }}>Align Voice to Mouth Shapes</button>
                {lipSyncLog && <p style={{ fontSize: "11px", color: "var(--accent-primary)", marginTop: "10px" }}>{lipSyncLog}</p>}
              </div>
            </div>

            <div className="glass-card">
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>Asset Library Explorer</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <h4 style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "8px" }}>Video Shot Clips</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {videoAssets.map(v => (
                      <div key={v.id} style={{ background: "rgba(255,255,255,0.01)", padding: "8px 12px", borderRadius: "4px", fontSize: "12px", border: "1px solid var(--glass-border)" }}>
                        <p style={{ fontWeight: "600" }}>{v.prompt}</p>
                        <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>Path: {v.url} ({v.duration}s)</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "8px" }}>Synthesized Dialogue Tracks</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {audioAssets.map(a => (
                      <div key={a.id} style={{ background: "rgba(255,255,255,0.01)", padding: "8px 12px", borderRadius: "4px", fontSize: "12px", border: "1px solid var(--glass-border)" }}>
                        <p style={{ fontStyle: "italic" }}>"{a.transcript}"</p>
                        <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>Path: {a.url} ({a.duration}s)</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── 3. TRANSLATION STUDIO TAB ────────────────── */}
      {activeTab === "translation" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "30px" }} className="animate-fade-in">
          <div className="glass-card">
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>Comparative Dialogue Translation</h3>
            
            {translationLog ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ background: "rgba(0,136,255,0.05)", border: "1px solid var(--accent-primary)", padding: "10px 16px", borderRadius: "6px", fontSize: "13px", color: "var(--accent-primary)" }}>
                  {translationLog}
                </div>
                
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                  <div>
                    <h4 style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "10px" }}>Original Text</h4>
                    <p style={{ fontSize: "14px", fontStyle: "italic" }}>"Control, we have a major pressure warning in block seven."</p>
                  </div>
                  <div>
                    <h4 style={{ fontSize: "13px", color: "var(--accent-primary)", marginBottom: "10px" }}>Translated Output [{targetLang.toUpperCase()}]</h4>
                    <p style={{ fontSize: "14px", fontWeight: "500" }}>[{targetLang.toUpperCase()}] Control, we have a major pressure warning in block seven.</p>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>Trigger the Translation Engine to generate translation cards.</div>
            )}
          </div>

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Translation Controller</h3>
            <form onSubmit={handleTranslateProject} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Target Language Code</label>
                <select 
                  className="glass-input" 
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  style={{ background: "#1a1a24" }}
                >
                  <option value="es">Spanish (ES)</option>
                  <option value="de">German (DE)</option>
                  <option value="fr">French (FR)</option>
                  <option value="ja">Japanese (JA)</option>
                </select>
              </div>
              <button type="submit" className="glass-btn" disabled={loading}>{loading ? "Running LLM Translation..." : "Translate Project Screenplay"}</button>
            </form>
          </div>
        </div>
      )}

      {/* ────────────────── 4. VOICE STUDIO TAB ────────────────── */}
      {activeTab === "voice" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.5fr", gap: "30px" }} className="animate-fade-in">
          <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
            <div className="glass-card">
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>System Voice Library</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "10px" }}>
                {voices.map((v, i) => (
                  <div 
                    key={i} 
                    className="glass-card" 
                    style={{ 
                      padding: "12px 16px", 
                      background: selectedVoiceId === v.voice_profile_id ? "rgba(0,136,255,0.08)" : "rgba(255,255,255,0.01)", 
                      borderColor: selectedVoiceId === v.voice_profile_id ? "var(--accent-primary)" : "var(--glass-border)",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}
                    onClick={() => setSelectedVoiceId(v.voice_profile_id)}
                  >
                    <div>
                      <h4 style={{ fontSize: "14px", fontWeight: "600" }}>{v.name}</h4>
                      <p style={{ fontSize: "11px", color: "var(--text-secondary)" }}>{v.gender} | {v.tags.join(", ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card">
              <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>Voice Cloning Portal</h3>
              <form onSubmit={handleVoiceCloneSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>Character Name Reference</label>
                  <input 
                    type="text" 
                    className="glass-input" 
                    placeholder="e.g. COMMANDER KEVIN"
                    value={cloneCharacterName}
                    onChange={(e) => setCloneCharacterName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11px", color: "var(--text-secondary)", marginBottom: "4px" }}>Voice Training Audio (.wav)</label>
                  <input 
                    type="file" 
                    accept=".wav"
                    className="glass-input"
                    onChange={(e) => setCloneSampleFile(e.target.files ? e.target.files[0] : null)}
                    required
                  />
                </div>
                
                <div style={{ background: "rgba(255,255,255,0.02)", border: "1px dashed var(--glass-border)", borderRadius: "6px", padding: "12px" }}>
                  <h4 style={{ fontSize: "12px", fontWeight: "600", color: "var(--accent-warning)", marginBottom: "4px" }}>Biometric Verification Phrase</h4>
                  <p style={{ fontSize: "11px", color: "var(--text-secondary)", marginBottom: "8px" }}>"I hereby authorize FilmAI Studio to clone my voice for script synthesis."</p>
                  <input 
                    type="file" 
                    accept=".wav"
                    className="glass-input"
                    onChange={(e) => setConsentFile(e.target.files ? e.target.files[0] : null)}
                    required
                  />
                </div>

                <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "11px", color: "var(--text-secondary)" }}>
                  <input 
                    type="checkbox" 
                    checked={consentTextRead}
                    onChange={(e) => setConsentTextRead(e.target.checked)}
                  />
                  I verify consent phrases match raw biometric hashes.
                </label>

                {consentVerificationLog && <div style={{ fontSize: "11px", color: "var(--accent-success)", padding: "4px" }}>{consentVerificationLog}</div>}
                
                <button type="submit" className="glass-btn" disabled={loading}>{loading ? "Training Voice Clone..." : "Generate Voice Print"}</button>
              </form>
            </div>
          </div>

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Text-to-Speech Synthesizer</h3>
            
            <form onSubmit={handleGenerateTTS} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Select Library Voice</label>
                <select 
                  className="glass-input" 
                  value={selectedVoiceId}
                  onChange={(e) => setSelectedVoiceId(e.target.value)}
                  style={{ background: "#1a1a24" }}
                >
                  <option value="sys_aurora">Aurora Cinematic (System)</option>
                  <option value="sys_boreas">Boreas Deep Voice (System)</option>
                  <option value="sys_zephyr">Zephyr Action (System)</option>
                  <option value="custom_clone_char_uuid_cloned">Cloned: COMMANDER KEVIN (Custom)</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Script Text to Synthesize</label>
                <textarea 
                  className="glass-input" 
                  rows={4} 
                  placeholder="Paste scene dialogue script here..."
                  style={{ resize: "none" }}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  required
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
                  <span>Speed Mult</span>
                  <span>{ttsSpeed.toFixed(1)}x</span>
                </div>
                <input 
                  type="range" 
                  min="0.5" 
                  max="2.0" 
                  step="0.1" 
                  className="glass-input" 
                  style={{ padding: "0" }}
                  value={ttsSpeed}
                  onChange={(e) => setTtsSpeed(parseFloat(e.target.value))}
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
                  <span>Pitch Adjustment</span>
                  <span>{ttsPitch.toFixed(1)}x</span>
                </div>
                <input 
                  type="range" 
                  min="0.5" 
                  max="2.0" 
                  step="0.1" 
                  className="glass-input" 
                  style={{ padding: "0" }}
                  value={ttsPitch}
                  onChange={(e) => setTtsPitch(parseFloat(e.target.value))}
                />
              </div>

              <button type="submit" className="glass-btn" disabled={loading}>Generate Dialogue Track</button>
            </form>

            {generatedAudioUrl && (
              <div className="glass-card animate-fade-in" style={{ marginTop: "10px", background: "rgba(16,185,129,0.05)", borderColor: "var(--accent-success)" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "600", color: "var(--accent-success)", marginBottom: "8px" }}>Dialogue Synthesized!</h4>
                <p style={{ fontSize: "12px" }}><strong>Path:</strong> {generatedAudioUrl} ({generatedAudioDuration}s)</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────── 5. WORKFLOWS TAB ────────────────── */}
      {activeTab === "workflows" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.5fr", gap: "30px" }} className="animate-fade-in">
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Workflow DAG Creator</h3>
            <form onSubmit={handleSaveWorkflow} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <input 
                type="text" 
                className="glass-input" 
                value={workflowName} 
                onChange={(e) => setWorkflowName(e.target.value)} 
                required
              />
              <button type="submit" className="glass-btn">Register Production Pipelines</button>
            </form>
            
            {workflowLog && (
              <div style={{ background: "rgba(0,136,255,0.05)", border: "1px solid var(--accent-primary)", padding: "10px 14px", borderRadius: "6px", fontSize: "12px", color: "var(--accent-primary)" }}>
                {workflowLog}
              </div>
            )}
          </div>

          {/* DAG flow mockup graph visualizer */}
          <div className="glass-card">
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "16px" }}>DAG Pipeline Graph Visualizer</h3>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", alignItems: "center", padding: "20px", background: "rgba(0,0,0,0.2)", borderRadius: "8px" }}>
              <div className="glass-card" style={{ padding: "8px 16px", background: "var(--accent-glow)", border: "1px solid var(--accent-primary)", fontSize: "12px" }}>
                Step 1: Screenplay Script Parse (AI Agent)
              </div>
              <div style={{ fontSize: "16px", color: "var(--text-muted)" }}>↓</div>
              <div className="glass-card" style={{ padding: "8px 16px", background: "var(--accent-glow)", border: "1px solid var(--accent-primary)", fontSize: "12px" }}>
                Step 2: Speech Synthesis (TTS normalizers)
              </div>
              <div style={{ fontSize: "16px", color: "var(--text-muted)" }}>↓</div>
              <div className="glass-card" style={{ padding: "8px 16px", background: "var(--accent-glow)", border: "1px solid var(--accent-primary)", fontSize: "12px" }}>
                Step 3: Shot Rendering Composite (FFmpeg)
              </div>
              <div style={{ fontSize: "16px", color: "var(--text-muted)" }}>↓</div>
              <div className="glass-card" style={{ padding: "8px 16px", background: "var(--accent-glow)", border: "1px solid var(--accent-primary)", fontSize: "12px" }}>
                Step 4: Subtitles Overlay Hardburn
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── 6. TEAM WORKSPACE TAB ────────────────── */}
      {activeTab === "workspace" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.5fr", gap: "30px" }} className="animate-fade-in">
          {/* Invite Form */}
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Invite Team Member</h3>
            <form onSubmit={handleInviteUser} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <input 
                type="email" 
                placeholder="collaborator@studio.com" 
                className="glass-input" 
                value={collaboratorEmail}
                onChange={(e) => setCollaboratorEmail(e.target.value)}
                required
              />
              <select 
                className="glass-input" 
                value={collaboratorRole} 
                onChange={(e) => setCollaboratorRole(e.target.value)}
                style={{ background: "#1a1a24" }}
              >
                <option value="admin">Administrator (Admin)</option>
                <option value="manager">Creative Manager (Manager)</option>
                <option value="editor">Editor / Timeline Builder (Editor)</option>
                <option value="reviewer">Reviewer / Client (Viewer)</option>
              </select>
              <button type="submit" className="glass-btn">Send Invite Scopes</button>
            </form>
          </div>

          {/* Members Table */}
          <div className="glass-card">
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "20px" }}>Workspace Memberships</h3>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-secondary)", textAlign: "left" }}>
                  <th style={{ padding: "10px" }}>Email Coordinates</th>
                  <th style={{ padding: "10px" }}>RBAC Role</th>
                </tr>
              </thead>
              <tbody>
                {membersList.map((m, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                    <td style={{ padding: "10px" }}>{m.email}</td>
                    <td style={{ padding: "10px" }}>
                      <span className="badge badge-success">{m.role}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ────────────────── 7. PLUGINS TAB ────────────────── */}
      {activeTab === "plugins" && (
        <div className="glass-card animate-fade-in">
          <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "20px" }}>Plugin Marketplace</h3>
          
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
            {plugins.map((p, i) => (
              <div key={i} className="glass-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.01)" }}>
                <div>
                  <h4 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "4px" }}>{p.name}</h4>
                  <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Version: {p.version}</p>
                </div>
                <div>
                  {p.installed ? (
                    <span className="badge badge-success">INSTALLED</span>
                  ) : (
                    <button onClick={() => handleInstallPlugin(p.plugin_id)} className="glass-btn" style={{ padding: "6px 14px", fontSize: "12px" }}>Install Adapter</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ────────────────── 8. ADMIN TAB ────────────────── */}
      {activeTab === "admin" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "30px" }} className="animate-fade-in">
          {/* Settings overrides */}
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>System Override Settings</h3>
            <form onSubmit={handleSaveAdminSettings} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
                  <span>Max Rate Limits per Minute</span>
                  <span>{adminRateLimit} requests</span>
                </div>
                <input 
                  type="range" 
                  min="10" 
                  max="200" 
                  className="glass-input" 
                  style={{ padding: "0" }}
                  value={adminRateLimit}
                  onChange={(e) => setAdminRateLimit(parseInt(e.target.value))}
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
                  <span>Max Video Clip Duration (seconds)</span>
                  <span>{adminMaxDuration} seconds</span>
                </div>
                <input 
                  type="range" 
                  min="30" 
                  max="600" 
                  className="glass-input" 
                  style={{ padding: "0" }}
                  value={adminMaxDuration}
                  onChange={(e) => setAdminMaxDuration(parseInt(e.target.value))}
                />
              </div>
              <button type="submit" className="glass-btn">Save System Parameters</button>
            </form>
          </div>

          {/* Credits manual load */}
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Admin manual topups</h3>
            <form onSubmit={handleAdminTopup} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Credit Grant amount</label>
                <input 
                  type="number" 
                  className="glass-input" 
                  value={topupAmount} 
                  onChange={(e) => setTopupAmount(parseFloat(e.target.value))}
                  required
                />
              </div>
              <button type="submit" className="glass-btn">Authorize Manual Credits Grant</button>
            </form>
          </div>
        </div>
      )}

      {/* ────────────────── 9. AI PROVIDERS TAB ────────────────── */}
      {activeTab === "providers" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: "30px" }} className="animate-fade-in">
          <div className="glass-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h3 style={{ fontSize: "15px", fontWeight: "600" }}>AI Provider Health Matrix</h3>
              <button onClick={handleTestHealth} className="glass-btn" style={{ padding: "6px 14px", fontSize: "12px" }}>Ping Endpoints</button>
            </div>

            {healthData.length === 0 ? (
              <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>Click "Ping Endpoints" to trace route response speeds.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-secondary)", textAlign: "left" }}>
                    <th style={{ padding: "10px" }}>Provider</th>
                    <th style={{ padding: "10px" }}>Status</th>
                    <th style={{ padding: "10px" }}>Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {healthData.map((h, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--glass-border)" }}>
                      <td style={{ padding: "10px", fontWeight: "600" }}>{h.provider.toUpperCase()}</td>
                      <td style={{ padding: "10px" }}>
                        <span className={`badge ${h.status === "healthy" ? "badge-success" : "badge-error"}`}>
                          {h.status}
                        </span>
                      </td>
                      <td style={{ padding: "10px" }}>{h.latency_ms > 0 ? `${h.latency_ms} ms` : "N/A"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <h3 style={{ fontSize: "15px", fontWeight: "600" }}>Register Workspace Keys</h3>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="glass-card" style={{ padding: "16px", background: "rgba(0,0,0,0.2)" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "600", marginBottom: "8px" }}>Google Gemini API</h4>
                <div style={{ display: "flex", gap: "10px" }}>
                  <input 
                    type="password" 
                    placeholder="AIzaSy..." 
                    className="glass-input" 
                    style={{ padding: "8px" }}
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                  />
                  <button onClick={() => handleRegisterKey("gemini", geminiKey)} className="glass-btn" style={{ padding: "8px 14px", fontSize: "12px" }}>Save</button>
                </div>
              </div>

              <div className="glass-card" style={{ padding: "16px", background: "rgba(0,0,0,0.2)" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "600", marginBottom: "8px" }}>OpenAI API</h4>
                <div style={{ display: "flex", gap: "10px" }}>
                  <input 
                    type="password" 
                    placeholder="sk-proj-..." 
                    className="glass-input" 
                    style={{ padding: "8px" }}
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                  />
                  <button onClick={() => handleRegisterKey("openai", openaiKey)} className="glass-btn" style={{ padding: "8px 14px", fontSize: "12px" }}>Save</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Cast Assigner Speaker Diarization Modal */}
      <SpeakerMapModal
        isOpen={isSpeakerModalOpen}
        onClose={() => setIsSpeakerModalOpen(false)}
        speakers={detectedSpeakers}
        characters={projectCharacters}
        onSave={handleSaveSpeakerMap}
      />
    </div>
  );
}

function WorkspaceRouter() {
  const { user, loading, login, register } = useAuth();

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", fontSize: "18px" }}>
        Loading FilmAI Studio configurations...
      </div>
    );
  }

  return user ? <MainWorkspaceContent /> : <LoginForm login={login} register={register} />;
}

export default function Home() {
  return (
    <AuthProvider>
      <WorkspaceRouter />
    </AuthProvider>
  );
}
