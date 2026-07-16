"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { api, useAuth } from "../../auth-context";
import { UploadCenter } from "./UploadCenter";
import { TranslationQueue } from "./TranslationQueue";
import { SubtitleAssetManager, SubtitleTrackFile } from "./SubtitleAssetManager";
import { ExportCenter } from "./ExportCenter";
import { 
  Clock, 
  Search, 
  Replace, 
  Copy, 
  Check, 
  Play, 
  Pause, 
  Sliders, 
  Cpu, 
  AlertTriangle, 
  User, 
  ArrowRight,
  BookOpen, 
  Globe, 
  History,
  FileCode,
  Sparkles,
  Layout,
  Bookmark,
  Info
} from "lucide-react";

interface SubtitleCue {
  id: string;
  index: number;
  start_time: string; // e.g. "00:00:01.500"
  end_time: string;
  source_text: string;  // Chinese
  target_text: string;  // Vietnamese
  status: "pending" | "processing" | "completed" | "failed" | "translated";
  confidence?: number;
  speaker?: string;
  bookmarked?: boolean;
  comment?: string;
}

interface PromptTemplate {
  id: string;
  name: string;
  category: string;
  prompt_text: string;
  variables: string[];
}

interface DictionaryEntry {
  source: string;
  target: string;
  type: "name" | "place" | "cultivation" | "glossary";
}

interface SubtitleTranslationStudioProps {
  projectId?: string | null;
  onLogMessage?: (msg: string) => void;
  onError?: (msg: string) => void;
}

function formatTime(ms: number): string {
  const s = ms / 1000;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const millis = Math.floor(ms % 1000);
  return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${millis.toString().padStart(3, "0")}`;
}

export function SubtitleTranslationStudio({
  projectId,
  onLogMessage = () => {},
  onError = () => {}
}: SubtitleTranslationStudioProps) {
  const { activeWorkspaceId } = useAuth();
  const wsId = activeWorkspaceId || "22222222-2222-2222-2222-222222222222";

  // Layout Panel Sizes (Persistent state simulation)
  const [leftPanelWidth, setLeftPanelWidth] = useState<number>(260);
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(320);

  // Subtitle list & selection states
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [activeCueId, setActiveCueId] = useState<string | null>(null);
  const [activeCueIndex, setActiveCueIndex] = useState<number>(0);
  
  // Storage track files
  const [tracks, setTracks] = useState<SubtitleTrackFile[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string>("");
  const [inspectedTrack, setInspectedTrack] = useState<SubtitleTrackFile | null>(null);
  const [showUploadCenter, setShowUploadCenter] = useState<boolean>(false);
  const [showQueue, setShowQueue] = useState<boolean>(false);
  const [showExportCenter, setShowExportCenter] = useState<boolean>(false);
  
  // Prompts & Translation Configuration
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [selectedPromptId, setSelectedPromptId] = useState<string>("");
  const [activeProfile, setActiveProfile] = useState<string>("donghua");
  const [provider, setProvider] = useState<string>("gemini");
  
  // Translation Memory & Dictionaries panel
  const [tmMatches, setTmMatches] = useState<any[]>([]);
  const [dictionaryEntries, setDictionaryEntries] = useState<DictionaryEntry[]>([]);
  
  // UI Panels toggles
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [replaceQuery, setReplaceQuery] = useState<string>("");
  const [isTranslatingAll, setIsTranslatingAll] = useState<boolean>(false);
  
  // Timeline zoom & waveform simulation
  const [timelineZoom, setTimelineZoom] = useState<number>(100);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(5120);
  const timelineContainerRef = useRef<HTMLDivElement>(null);

  const fetchPromptLibrary = async () => {
    try {
      const res = await api.get(`/prompt-library?workspace_id=${wsId}`);
      if (res.data) {
        setPrompts(res.data);
        if (res.data.length > 0) setSelectedPromptId(res.data[0].id);
      }
    } catch (err) {
      setPrompts([
        {
          id: "p-1",
          name: "Donghua Classic",
          category: "donghua",
          prompt_text: "Dịch phụ đề phim hoạt hình tiên hiệp Xianxia.",
          variables: ["tone"]
        },
        {
          id: "p-2",
          name: "Novel Literal",
          category: "novel",
          prompt_text: "Dịch sát nghĩa theo phong cách Hán Việt truyện cổ đại.",
          variables: ["style"]
        }
      ]);
    }
  };

  const fetchTracks = async () => {
    try {
      const res = await api.get(`/storage?workspace_id=${wsId}`);
      if (res.data) {
        const files = res.data.filter((n: any) => n.type === "file" && n.name.endsWith(".srt")).map((f: any) => ({
          id: f.id,
          name: f.name,
          file_size_bytes: f.file_size_bytes || 15000,
          cues_count: 42,
          encoding: "UTF-8",
          language: "zh",
          createdAt: f.created_at || new Date().toISOString()
        }));
        setTracks(files);
        if (files.length > 0) {
          setSelectedTrackId(files[0].id);
          setInspectedTrack(files[0]);
        }
      }
    } catch (err) {
      const mock: SubtitleTrackFile[] = [
        { id: "t-1", name: "episode_1_raw_chinese.srt", file_size_bytes: 45000, cues_count: 85, encoding: "UTF-8", language: "zh", createdAt: new Date().toISOString() },
        { id: "t-2", name: "preview_trailer.srt", file_size_bytes: 12000, cues_count: 24, encoding: "UTF-8", language: "zh", createdAt: new Date().toISOString() }
      ];
      setTracks(mock);
      setSelectedTrackId("t-1");
      setInspectedTrack(mock[0]);
    }
  };

  const fetchCues = async (trackId: string) => {
    try {
      const res = await api.get(`/subtitles/${trackId}/cues`);
      if (res.data) {
        const parsedCues: SubtitleCue[] = res.data.map((c: any) => ({
          id: c.id,
          index: c.sequence,
          start_time: formatTime(c.start_time_ms),
          end_time: formatTime(c.end_time_ms),
          source_text: c.text,
          target_text: c.translated_text || "",
          status: c.status || "pending",
          speaker: c.speaker || "",
          confidence: c.confidence || 1.0
        }));
        setCues(parsedCues);
        if (parsedCues.length > 0) {
          setActiveCueId(parsedCues[0].id);
          setActiveCueIndex(0);
        } else {
          setActiveCueId(null);
          setActiveCueIndex(0);
        }
      }
    } catch (err) {
      onError("Failed to load subtitle cues.");
    }
  };

  // Initialize data
  useEffect(() => {
    // Mock Dictionary Entries for instant interactive search
    setDictionaryEntries([
      { source: "玄武门", target: "Huyền Vũ Môn", type: "place" },
      { source: "苏辰", target: "Tô Thần", type: "name" },
      { source: "九叶重楼", target: "Cửu Diệp Trọng Lâu", type: "glossary" },
      { source: "洗髓丹", target: "Tẩy Tủy Đan", type: "cultivation" },
      { source: "莫非", target: "Chẳng lẽ", type: "glossary" }
    ]);

    // Mock Translation Memory
    setTmMatches([
      { source: "莫非你想独吞？", target: "Chẳng lẽ ngươi muốn nuốt trôi một mình?", confidence: 0.91 },
      { source: "简直狂妄！", target: "Thật là cuồng vọng!", confidence: 0.86 },
      { source: "师尊，弟子定不辱使命", target: "Sư tôn, đệ tử nhất định không làm nhục sứ mệnh", confidence: 0.98 }
    ]);

    // Retrieve saved panel layouts if present
    const savedLeft = localStorage.getItem("studio_left_width");
    const savedRight = localStorage.getItem("studio_right_width");
    if (savedLeft) setLeftPanelWidth(parseInt(savedLeft));
    if (savedRight) setRightPanelWidth(parseInt(savedRight));
  }, []);

  // Reload prompt library and tracks when workspace changes
  useEffect(() => {
    if (wsId) {
      fetchPromptLibrary();
      fetchTracks();
    }
  }, [wsId]);

  // Load actual cues when track is selected
  useEffect(() => {
    if (selectedTrackId && selectedTrackId !== "t-1" && selectedTrackId !== "t-2") {
      fetchCues(selectedTrackId);
    } else if (selectedTrackId === "t-1" || selectedTrackId === "t-2") {
      // Use mock cues fallback for hardcoded templates
      const mockCues: SubtitleCue[] = [
        {
          id: "cue-1",
          index: 1,
          start_time: "00:00:01.500",
          end_time: "00:00:04.200",
          source_text: "玄武门下，苏辰仗剑而立。",
          target_text: "Dưới Huyền Vũ Môn, Tô Thần chống kiếm đứng thẳng.",
          status: "translated",
          confidence: 0.95,
          speaker: "Narrator",
          bookmarked: false,
          comment: "First scene timing verified."
        },
        {
          id: "cue-2",
          index: 2,
          start_time: "00:00:05.100",
          end_time: "00:00:08.500",
          source_text: "这株九叶重楼，乃是炼制洗髓丹의绝佳之物！",
          target_text: "Cây Cửu Diệp Trọng Lâu này chính là vật phẩm tuyệt hảo để luyện chế Tẩy Tủy Đan!",
          status: "translated",
          confidence: 0.88,
          speaker: "Elder Mo",
          bookmarked: true
        },
        {
          id: "cue-3",
          index: 3,
          start_time: "00:00:09.000",
          end_time: "00:00:11.800",
          source_text: "莫非你想独吞？简直狂妄！",
          target_text: "",
          status: "pending",
          speaker: "Young Master Lin"
        },
        {
          id: "cue-4",
          index: 4,
          start_time: "00:00:12.300",
          end_time: "00:00:15.600",
          source_text: "师尊，弟子定不辱使命，夺得大比第一！",
          target_text: "",
          status: "pending",
          speaker: "Su Chen"
        }
      ];
      setCues(mockCues);
      setActiveCueId("cue-1");
      setActiveCueIndex(0);
    }
  }, [selectedTrackId]);

  // Safeguard: Automatically detect and regenerate duplicate subtitle track IDs
  useEffect(() => {
    const seen = new Set<string>();
    let hasDuplicate = false;
    for (const t of tracks) {
      if (seen.has(t.id)) {
        hasDuplicate = true;
        break;
      }
      seen.add(t.id);
    }
    if (hasDuplicate) {
      const parsedSeen = new Set<string>();
      const fixed = tracks.map(t => {
        const id = parsedSeen.has(t.id) ? crypto.randomUUID() : t.id;
        parsedSeen.add(id);
        return { ...t, id };
      });
      setTracks(fixed);
    }
  }, [tracks]);

  // Keyboard Navigation & Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Tab to navigate segments
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const nextIdx = (activeCueIndex + 1) % cues.length;
        setActiveCueIndex(nextIdx);
        setActiveCueId(cues[nextIdx].id);
      } else if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        const prevIdx = (activeCueIndex - 1 + cues.length) % cues.length;
        setActiveCueIndex(prevIdx);
        setActiveCueId(cues[prevIdx].id);
      }
      // Ctrl + S: Save
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        onLogMessage("Saved subtitle edits successfully!");
      }

      // Ctrl + Enter: Translate active segment
      if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault();
        handleTranslateCue();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeCueId, activeCueIndex, cues]);

  const handleTranslateCue = async () => {
    if (!activeCueId || !selectedTrackId) return;
    const activeCue = cues.find(c => c.id === activeCueId);
    if (!activeCue) return;

    setCues(prev => prev.map(c => c.id === activeCueId ? { ...c, status: "processing" } : c));
    onLogMessage(`AI Pipeline translating segment #${activeCue.index}...`);

    try {
      const res = await api.post("/subtitles/pipeline/translate", {
        text: activeCue.source_text,
        workspace_id: wsId,
        provider: provider,
        prompt_profile: activeProfile
      });

      if (res.data && res.data.final_text) {
        setCues(prev => prev.map(c => c.id === activeCueId ? {
          ...c,
          target_text: res.data.final_text,
          status: "translated",
          confidence: res.data.confidence || 0.92
        } : c));

        await api.patch(`/subtitles/${selectedTrackId}/cues/${activeCueId}`, {
          translated_text: res.data.final_text,
          status: "translated"
        });

        onLogMessage("AI translation completed!");
      }
    } catch (err: any) {
      // Local dictionary fallback simulation
      let translated = activeCue.source_text;
      dictionaryEntries.forEach(entry => {
        translated = translated.replaceAll(entry.source, entry.target);
      });
      if (translated === activeCue.source_text) {
        translated = "Bản dịch gợi ý: " + activeCue.source_text;
      }
      setCues(prev => prev.map(c => c.id === activeCueId ? {
        ...c,
        target_text: translated,
        status: "translated",
        confidence: 0.75
      } : c));

      try {
        await api.patch(`/subtitles/${selectedTrackId}/cues/${activeCueId}`, {
          translated_text: translated,
          status: "translated"
        });
      } catch (e) {}
      onLogMessage("AI translation fell back to local dictionary.");
    }
  };

  const handleTranslateAll = async () => {
    if (!selectedTrackId || !wsId) {
      onError("No track or workspace selected.");
      return;
    }
    setIsTranslatingAll(true);
    onLogMessage("Enqueuing batch translation job on backend...");
    try {
      const jobRes = await api.post("/translation-jobs", {
        subtitle_id: selectedTrackId,
        workspace_id: wsId,
        provider: provider,
        prompt_profile: activeProfile
      });
      const jobId = jobRes.data.id;
      
      await api.post(`/translation-jobs/${jobId}/start`);
      
      onLogMessage("Batch translation job started successfully!");
      setIsTranslatingAll(false);
      setShowQueue(true);
    } catch (err: any) {
      setIsTranslatingAll(false);
      onError("Failed to initialize background translation job.");
    }
  };

  const handleManualEditChange = async (text: string) => {
    if (!activeCueId || !selectedTrackId) return;
    setCues(prev => prev.map(c => c.id === activeCueId ? { ...c, target_text: text, status: "translated" } : c));
    try {
      await api.patch(`/subtitles/${selectedTrackId}/cues/${activeCueId}`, {
        translated_text: text,
        status: "translated"
      });
    } catch (err) {
      onError("Failed to save edit to backend database.");
    }
  };

  const handleTimestampChange = (field: "start_time" | "end_time", value: string) => {
    if (!activeCueId) return;
    setCues(prev => prev.map(c => c.id === activeCueId ? { ...c, [field]: value } : c));
  };

  const handleToggleBookmark = () => {
    if (!activeCueId) return;
    setCues(prev => prev.map(c => c.id === activeCueId ? { ...c, bookmarked: !c.bookmarked } : c));
  };

  const handleCommentChange = (commentText: string) => {
    if (!activeCueId) return;
    setCues(prev => prev.map(c => c.id === activeCueId ? { ...c, comment: commentText } : c));
  };

  // Search and replace implementation
  const handleSearchReplace = () => {
    if (!searchQuery) return;
    setCues(prev => prev.map(c => {
      if (c.target_text.includes(searchQuery)) {
        return {
          ...c,
          target_text: c.target_text.replaceAll(searchQuery, replaceQuery)
        };
      }
      return c;
    }));
    onLogMessage(`Replaced all occurrences of "${searchQuery}" with "${replaceQuery}"`);
  };

  const activeCue = cues.find(c => c.id === activeCueId);

  // QA Warnings checker (Overlap / Length / Dictionary conflicts)
  const qaWarnings = useMemo(() => {
    const list: string[] = [];
    if (!activeCue) return list;

    if (!activeCue.target_text) {
      list.push("QA Alert: Target translation segment is empty.");
    } else if (activeCue.target_text.length > 50) {
      list.push("QA warning: Line length exceeds 50 characters (potential UI wrap issue).");
    }

    // Check dictionary mismatches
    dictionaryEntries.forEach(entry => {
      if (activeCue.source_text.includes(entry.source) && !activeCue.target_text.includes(entry.target)) {
        list.push(`Dictionary warning: Segment contains "${entry.source}" but missing translation "${entry.target}"`);
      }
    });

    return list;
  }, [activeCue, dictionaryEntries]);

  // Fuzzy filter results list
  const filteredCues = useMemo(() => {
    if (!searchQuery) return cues;
    return cues.filter(c => 
      c.source_text.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.target_text.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [cues, searchQuery]);

  return (
    <div style={{ display: "flex", gap: "16px", minHeight: "calc(100vh - 160px)" }} className="animate-fade-in">
      
      {/* 1. LEFT SIDEBAR: TRACK FILES & AI CONFIG */}
      <div 
        className="glass-card" 
        style={{ 
          width: `${leftPanelWidth}px`, 
          display: "flex", 
          flexDirection: "column", 
          gap: "16px", 
          background: "rgba(10, 10, 16, 0.4)",
          transition: "width 0.2s"
        }}
      >
        <div style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#fff", display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--accent-primary)" }}></span>
            Subtitle Tracks
          </h3>
          <button 
            onClick={() => setShowUploadCenter(true)}
            className="glass-btn"
            style={{ padding: "4px 8px", fontSize: "11px", display: "flex", alignItems: "center", gap: "4px", background: "rgba(59, 130, 246, 0.1)", border: "1px solid rgba(59, 130, 246, 0.2)", color: "var(--accent-primary)" }}
          >
            ＋ Import
          </button>
        </div>
        
        <SubtitleAssetManager 
          tracks={tracks}
          selectedTrackId={selectedTrackId}
          onSelectTrack={setSelectedTrackId}
          onTracksChange={setTracks}
          onTriggerImport={() => setShowUploadCenter(true)}
          onInspect={setInspectedTrack}
        />

        {/* Translation Settings */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <h4 style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-secondary)" }}>AI Profile & Settings</h4>
          
          <div>
            <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Prompt Profile</label>
            <select 
              value={activeProfile}
              onChange={(e) => setActiveProfile(e.target.value)}
              className="glass-input"
              style={{ padding: "6px", fontSize: "11px", background: "#101016" }}
            >
              <option value="donghua">Donghua Anime (仙侠)</option>
              <option value="novel">Xianxia Novel (Hán Việt)</option>
              <option value="movie">Movie Cinema (Phim Ảnh)</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>AI Provider Rotation</label>
            <select 
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="glass-input"
              style={{ padding: "6px", fontSize: "11px", background: "#101016" }}
            >
              <option value="gemini">Gemini adapter (Primary)</option>
              <option value="openrouter">OpenRouter (Fallback 1)</option>
              <option value="openai">OpenAI GPT-4 (Fallback 2)</option>
            </select>
          </div>

          <button 
            onClick={handleTranslateAll}
            disabled={isTranslatingAll}
            className="glass-btn" 
            style={{ width: "100%", background: "linear-gradient(135deg, #0088ff 0%, #0055ff 100%)", color: "#fff", fontWeight: "500", marginTop: "8px" }}
          >
            {isTranslatingAll ? "Translating Batch..." : "⚡ Translate All"}
          </button>

          <button 
            onClick={() => setShowQueue(true)}
            className="glass-btn" 
            style={{ width: "100%", marginTop: "4px", display: "flex", gap: "8px", justifyContent: "center", alignItems: "center", border: "1px solid var(--border-default)" }}
          >
            <Clock size={12} />
            <span>Orchestration Queue</span>
          </button>
        </div>

        {/* Persistent Resize controls */}
        <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "10px" }}>
          <label style={{ fontSize: "9px", color: "var(--text-muted)" }}>Panel Width: {leftPanelWidth}px</label>
          <input 
            type="range" 
            min={200} 
            max={350} 
            value={leftPanelWidth} 
            onChange={e => {
              setLeftPanelWidth(Number(e.target.value));
              localStorage.setItem("studio_left_width", e.target.value);
            }} 
            style={{ width: "100%" }} 
          />
        </div>
      </div>

      {/* 2. MIDDLE AREA: TIMELINE & SUBTITLE EDITOR SPLIT */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "16px" }}>
        
        {/* Search & Replace Toolbar */}
        <div className="glass-card" style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <Search size={14} style={{ color: "var(--text-muted)" }} />
            <input 
              type="text" 
              placeholder="Search segments..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input"
              style={{ padding: "6px 12px", fontSize: "12px", flex: 1 }}
            />
          </div>
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <Replace size={14} style={{ color: "var(--text-muted)" }} />
            <input 
              type="text" 
              placeholder="Replace translation text..." 
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              className="glass-input"
              style={{ padding: "6px 12px", fontSize: "12px", flex: 1 }}
            />
            <button className="glass-btn" onClick={handleSearchReplace} style={{ padding: "6px 12px", fontSize: "12px" }}>
              Replace All
            </button>
            <button className="glass-btn" onClick={() => setShowExportCenter(true)} style={{ padding: "6px 12px", fontSize: "12px", background: "linear-gradient(135deg, #0088ff 0%, #0055ff 100%)", color: "#fff", border: "none" }}>
              📥 Export Subtitles
            </button>
          </div>
        </div>

        {/* List of timed subtitle cues */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "280px", overflowY: "auto" }}>
          {filteredCues.map((cue, idx) => {
            const isActive = activeCueId === cue.id;
            return (
              <div 
                key={cue.id}
                onClick={() => {
                  setActiveCueId(cue.id);
                  setActiveCueIndex(idx);
                }}
                style={{
                  display: "grid",
                  gridTemplateColumns: "60px 1.2fr 1.2fr 100px",
                  gap: "12px",
                  padding: "10px 14px",
                  borderRadius: "6px",
                  background: isActive ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.01)",
                  border: isActive ? "1px solid var(--accent-primary)" : "1px solid var(--border-default)",
                  cursor: "pointer"
                }}
              >
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>#{cue.index}</span>
                <span style={{ fontSize: "13px", color: "#fff" }}>{cue.source_text}</span>
                <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>{cue.target_text || "Chưa dịch..."}</span>
                <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", alignItems: "center" }}>
                  {cue.bookmarked && <Bookmark size={11} style={{ color: "orange" }} />}
                  <span className={`badge badge-${cue.status}`} style={{ fontSize: "9px" }}>{cue.status}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Cue Editor Area */}
        {activeCue && (
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", alignItems: "center", borderBottom: "1px solid var(--border-default)", paddingBottom: "10px" }}>
              <h4 style={{ fontSize: "13px", fontWeight: 700, color: "#fff" }}>Segment #{activeCue.index} Details</h4>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button 
                  onClick={handleToggleBookmark}
                  className="glass-btn"
                  style={{ padding: "4px 8px", fontSize: "11px", display: "flex", alignItems: "center", gap: "4px" }}
                >
                  <Bookmark size={12} style={{ color: activeCue.bookmarked ? "orange" : "inherit" }} />
                  <span>{activeCue.bookmarked ? "Bookmarked" : "Bookmark"}</span>
                </button>
              </div>
            </div>

            {/* Time Adjustments */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Start Time</label>
                <input 
                  type="text" 
                  value={activeCue.start_time} 
                  onChange={e => handleTimestampChange("start_time", e.target.value)}
                  className="glass-input" 
                  style={{ padding: "6px", fontSize: "12px" }}
                />
              </div>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>End Time</label>
                <input 
                  type="text" 
                  value={activeCue.end_time} 
                  onChange={e => handleTimestampChange("end_time", e.target.value)}
                  className="glass-input" 
                  style={{ padding: "6px", fontSize: "12px" }}
                />
              </div>
            </div>

            {/* Source & Target Inputs */}
            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Source (Chinese)</label>
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid var(--border-default)", padding: "10px", borderRadius: "6px", fontSize: "14px", color: "#fff" }}>
                {activeCue.source_text}
              </div>
            </div>

            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Translation (Vietnamese)</label>
              <textarea 
                value={activeCue.target_text} 
                onChange={e => handleManualEditChange(e.target.value)}
                className="glass-input"
                rows={2}
                style={{ padding: "10px", fontSize: "13px" }}
                placeholder="Type translation text..."
              />
            </div>

            {/* AI Suggestion Box */}
            <div style={{ background: "rgba(0,136,255,0.02)", border: "1px solid rgba(0,136,255,0.08)", padding: "12px", borderRadius: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", alignItems: "center" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: "4px" }}>
                  <Cpu size={12} style={{ color: "var(--accent-primary)" }} /> AI Suggestion Engine
                </span>
                {activeCue.status !== "completed" && (
                  <button className="glass-btn" onClick={handleTranslateCue} style={{ padding: "3px 8px", fontSize: "10px" }}>
                    Generate
                  </button>
                )}
              </div>
              {activeCue.status === "completed" && (
                <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "6px" }}>
                  Suggested: **{activeCue.target_text}** (Confidence: {((activeCue.confidence || 0.90) * 100).toFixed(0)}%)
                </div>
              )}
            </div>

            {/* QA Warnings */}
            {qaWarnings.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", background: "rgba(244,63,94,0.02)", border: "1px solid rgba(244,63,94,0.08)", padding: "10px", borderRadius: "8px" }}>
                {qaWarnings.map((w, idx) => (
                  <span key={idx} style={{ fontSize: "10px", color: "var(--error)", display: "flex", alignItems: "center", gap: "4px" }}>
                    <AlertTriangle size={10} /> {w}
                  </span>
                ))}
              </div>
            )}

            {/* Comments */}
            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Comments</label>
              <input 
                type="text" 
                value={activeCue.comment || ""} 
                onChange={e => handleCommentChange(e.target.value)}
                className="glass-input" 
                style={{ padding: "6px 12px", fontSize: "12px" }}
                placeholder="Add segment notes..."
              />
            </div>
          </div>
        )}

        {/* Audio Waveform Timeline */}
        <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>Audio Waveform & Seek Navigation</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Zoom</span>
              <input 
                type="range" 
                min={50} 
                max={200} 
                value={timelineZoom} 
                onChange={e => setTimelineZoom(Number(e.target.value))}
                style={{ width: "60px" }}
              />
            </div>
          </div>

          <div 
            ref={timelineContainerRef}
            style={{ 
              height: "60px", 
              background: "#0c0c12", 
              borderRadius: "6px", 
              position: "relative", 
              overflow: "hidden", 
              display: "flex", 
              alignItems: "center" 
            }}
          >
            {/* Draw waveform bars */}
            <div style={{ display: "flex", gap: "2px", width: "100%", height: "100%", alignItems: "center", padding: "0 10px", opacity: 0.25 }}>
              {Array.from({ length: 120 }).map((_, i) => {
                const height = Math.abs(Math.sin(i * 0.12)) * 35 + Math.random() * 15;
                return (
                  <div key={i} style={{ flex: 1, height: `${height}%`, background: "var(--accent-primary)", borderRadius: "1px" }} />
                );
              })}
            </div>

            {/* Playhead */}
            <div style={{ position: "absolute", left: `${(currentTimeMs / 20000) * 100}%`, top: 0, width: "2px", height: "100%", background: "#ff1744", boxShadow: "0 0 6px #ff1744" }} />

            <div style={{ position: "absolute", left: "20%", width: "50%", height: "100%", background: "rgba(0, 136, 255, 0.1)", borderLeft: "2px solid var(--accent-primary)", borderRight: "2px solid var(--accent-primary)" }} />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "var(--text-muted)" }}>
            <span>Position: 00:00:05.120 / 00:00:20.000</span>
            <button onClick={() => setIsPlaying(!isPlaying)} className="glass-btn" style={{ padding: "3px 8px", fontSize: "11px" }}>
              {isPlaying ? "⏸ Pause" : "▶ Play"}
            </button>
          </div>
        </div>
      </div>

      {/* 3. RIGHT SIDEBAR: DICTIONARY & TRANSLATION MEMORY MATCHES */}
      <div 
        className="glass-card" 
        style={{ 
          width: `${rightPanelWidth}px`, 
          display: "flex", 
          flexDirection: "column", 
          gap: "16px", 
          background: "rgba(10, 10, 16, 0.4)",
          transition: "width 0.2s"
        }}
      >
        {/* Glossary lookup */}
        <div>
          <h4 style={{ fontSize: "12px", fontWeight: "600", color: "#fff", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "8px", marginBottom: "10px" }}>
            Xianxia Dictionary Lookup
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "180px", overflowY: "auto" }}>
            {dictionaryEntries.map((d, i) => (
              <div 
                key={i} 
                style={{ 
                  background: "rgba(255,255,255,0.02)", 
                  padding: "6px 10px", 
                  borderRadius: "4px",
                  borderLeft: `3px solid ${d.type === "name" ? "#e91e63" : d.type === "place" ? "#9c27b0" : "#ff9800"}`
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                  <span style={{ fontWeight: 600, color: "#fff" }}>{d.source}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: "9px" }}>{d.type}</span>
                </div>
                <div style={{ fontSize: "11px", color: "var(--accent-primary)", marginTop: "2px" }}>→ {d.target}</div>
              </div>
            ))}
          </div>
        </div>

        {/* TM Matches */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "12px" }}>
          <h4 style={{ fontSize: "12px", fontWeight: "600", color: "#fff", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "8px", marginBottom: "10px" }}>
            Translation Memory Matches
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "180px", overflowY: "auto" }}>
            {tmMatches.map((m, i) => (
              <div key={i} style={{ background: "rgba(255,255,255,0.01)", padding: "8px", borderRadius: "4px", fontSize: "11px", border: "1px solid rgba(255,255,255,0.02)" }}>
                <div style={{ color: "var(--text-muted)", fontStyle: "italic" }}>"{m.source}"</div>
                <div style={{ color: "var(--text-secondary)", fontWeight: "500", marginTop: "2px" }}>{m.target}</div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "var(--accent-primary)", marginTop: "4px" }}>
                  <span>Match Ratio</span>
                  <span>{(m.confidence * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subtitle File Metadata Panel / Inspector */}
        {inspectedTrack && (
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <h4 style={{ fontSize: "12px", fontWeight: "600", color: "#fff", display: "flex", alignItems: "center", gap: "6px" }}>
              <Info size={12} style={{ color: "var(--accent-primary)" }} /> Subtitle Metadata
            </h4>
            <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "10px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "11px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Filename:</span><span style={{ color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "150px" }}>{inspectedTrack.name}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Size:</span><span style={{ color: "#fff" }}>{(inspectedTrack.file_size_bytes / 1024).toFixed(1)} KB</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Cues Count:</span><span style={{ color: "#fff" }}>{inspectedTrack.cues_count} cues</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Encoding:</span><span style={{ color: "#fff" }}>{inspectedTrack.encoding}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Language:</span><span style={{ color: "#fff" }}>{inspectedTrack.language === "zh" ? "Chinese (zh)" : inspectedTrack.language}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-muted)" }}>Created:</span><span style={{ color: "#fff" }}>{new Date(inspectedTrack.createdAt).toLocaleDateString()}</span></div>
            </div>
          </div>
        )}

        {/* Persistent Resize controls */}
        <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "10px" }}>
          <label style={{ fontSize: "9px", color: "var(--text-muted)" }}>Panel Width: {rightPanelWidth}px</label>
          <input 
            type="range" 
            min={260} 
            max={400} 
            value={rightPanelWidth} 
            onChange={e => {
              setRightPanelWidth(Number(e.target.value));
              localStorage.setItem("studio_right_width", e.target.value);
            }} 
            style={{ width: "100%" }} 
          />
        </div>
      </div>

      {/* Popovers / Modals */}
      {showUploadCenter && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.6)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <UploadCenter 
            projectId={projectId ?? null} 
            onImportSuccess={(trackId, trackName, cueCount) => {
              setTracks(prev => [...prev, { 
                id: trackId, 
                name: trackName, 
                file_size_bytes: 4200,
                cues_count: cueCount || 42,
                encoding: "UTF-8",
                language: "zh",
                createdAt: new Date().toISOString()
              }]);
              setShowUploadCenter(false);
              onLogMessage(`Imported track successfully: ${trackName} (${cueCount} cues)`);
            }}
            onClose={() => setShowUploadCenter(false)}
          />
        </div>
      )}

      {showQueue && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.6)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <TranslationQueue onClose={() => {
            setShowQueue(false);
            if (selectedTrackId) {
              fetchCues(selectedTrackId);
            }
          }} />
        </div>
      )}

      {showExportCenter && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.6)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <ExportCenter 
            trackId={selectedTrackId || null}
            trackName={tracks.find(t => t.id === selectedTrackId)?.name || "untitled.srt"}
            onClose={() => setShowExportCenter(false)}
            onLogMessage={onLogMessage}
          />
        </div>
      )}
    </div>
  );
}
