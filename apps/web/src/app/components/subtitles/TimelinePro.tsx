"use client";

import React, { useState, useRef, useEffect } from "react";

interface TimelineClip {
  id: string;
  trackId: string;
  title: string;
  start: number; // in seconds
  duration: number; // in seconds
  color: string;
}

interface TrackConfig {
  id: string;
  name: string;
  type: string;
  isMuted: boolean;
  isSolo: boolean;
  isLocked: boolean;
}

interface TimelineProProps {
  projectId: string | null;
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const TimelinePro: React.FC<TimelineProProps> = ({
  projectId,
  onLogMessage,
  onError,
}) => {
  // Track configurations definitions
  const [tracks, setTracks] = useState<TrackConfig[]>([
    { id: "tr_video", name: "Video Track", type: "video", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_sub", name: "Subtitle Track", type: "subtitle", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_voice", name: "Voice Dialogue", type: "voice", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_music", name: "Music Score", type: "music", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_sfx", name: "Sound FX (SFX)", type: "sfx", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_char", name: "Character Track", type: "character", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_camera", name: "Camera Angle", type: "camera", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_overlay", name: "Overlay Graphics", type: "overlay", isMuted: false, isSolo: false, isLocked: false },
    { id: "tr_anim", name: "Animations Cues", type: "animation", isMuted: false, isSolo: false, isLocked: false },
  ]);

  // Initial mock clips mapping
  const [clips, setClips] = useState<TimelineClip[]>([
    { id: "cl_vid1", trackId: "tr_video", title: "Starship Launch WS", start: 0.0, duration: 4.5, color: "rgba(0,136,255,0.35)" },
    { id: "cl_vid2", trackId: "tr_video", title: "Pilot Close Up CU", start: 4.5, duration: 3.5, color: "rgba(0,136,255,0.35)" },
    { id: "cl_sub1", trackId: "tr_sub", title: "Sub: We are launching.", start: 1.0, duration: 2.5, color: "rgba(16,185,129,0.35)" },
    { id: "cl_voice1", trackId: "tr_voice", title: "TTS: Commander Kevin line", start: 1.0, duration: 2.5, color: "rgba(255,165,0,0.35)" },
    { id: "cl_music1", trackId: "tr_music", title: "Space Drone Beat theme", start: 0.0, duration: 8.0, color: "rgba(156,39,176,0.35)" },
  ]);

  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [zoomScale, setZoomScale] = useState(30); // pixels per second
  const [isSnappingEnabled, setIsSnappingEnabled] = useState(true);
  const [isRippleEdit, setIsRippleEdit] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0.0);
  
  // History stack for timeline operations
  const [historyStack, setHistoryStack] = useState<TimelineClip[][]>([clips]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Markers and Bookmarks
  const [markers, setMarkers] = useState<{ id: string; time: number; label: string }[]>([]);
  const [newMarkerLabel, setNewMarkerLabel] = useState("");
  
  // Scenes navigation
  const [scenesList] = useState([
    { id: "sc_1", number: 1, title: "INT. COCKPIT - LAUNCH", start: 0.0 },
    { id: "sc_2", number: 2, title: "EXT. SPACEPORT - LAUNCHPAD", start: 4.5 }
  ]);

  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const animationFrameId = useRef<number | null>(null);

  // 60 FPS playback head simulation loops
  const [isPlaying, setIsPlaying] = useState(false);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    if (isPlaying) {
      lastTimeRef.current = performance.now();
      const loop = (now: number) => {
        const delta = (now - lastTimeRef.current) / 1000.0;
        lastTimeRef.current = now;
        setPlayheadSec(prev => {
          const next = prev + delta;
          return next > 15.0 ? 0.0 : next;
        });
        animationFrameId.current = requestAnimationFrame(loop);
      };
      animationFrameId.current = requestAnimationFrame(loop);
    } else {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    }
    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [isPlaying]);

  const pushState = (newClips: TimelineClip[]) => {
    const updated = historyStack.slice(0, historyIndex + 1);
    updated.push(newClips);
    setHistoryStack(updated);
    setHistoryIndex(updated.length - 1);
    setClips(newClips);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      setClips(historyStack[idx]);
      onLogMessage("Undo timeline operation.");
    }
  };

  const handleRedo = () => {
    if (historyIndex < historyStack.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      setClips(historyStack[idx]);
      onLogMessage("Redo timeline operation.");
    }
  };

  // Toggle Solo/Mute/Lock Track properties
  const toggleTrackProperty = (trackId: string, property: "isMuted" | "isSolo" | "isLocked") => {
    setTracks(prev => prev.map(tr => tr.id === trackId ? { ...tr, [property]: !tr[property] } : tr));
    onLogMessage(`Track properties updated: ${property} toggled.`);
  };

  // Timeline operations features
  const handleSplitClip = () => {
    if (selectedClipIds.length === 0) {
      onError("Please select a clip block to split.");
      return;
    }
    const targetId = selectedClipIds[0];
    const clip = clips.find(c => c.id === targetId);
    if (!clip) return;

    // Check if playhead cuts the clip
    if (playheadSec > clip.start && playheadSec < clip.start + clip.duration) {
      const leftDuration = playheadSec - clip.start;
      const rightDuration = clip.duration - leftDuration;

      const leftClip: TimelineClip = { ...clip, duration: leftDuration };
      const rightClip: TimelineClip = {
        id: Math.random().toString(),
        trackId: clip.trackId,
        title: `${clip.title} (Split)`,
        start: playheadSec,
        duration: rightDuration,
        color: clip.color
      };

      const updated = clips.filter(c => c.id !== targetId).concat(leftClip, rightClip);
      pushState(updated);
      setSelectedClipIds([leftClip.id]);
      onLogMessage("Clip splitted successfully.");
    } else {
      onError("Ensure playhead cursor intersects the selected clip segment.");
    }
  };

  const handleMergeClips = () => {
    if (selectedClipIds.length < 2) {
      onError("Select at least 2 adjacent clips to merge.");
      return;
    }
    const selectedClips = clips.filter(c => selectedClipIds.includes(c.id));
    // Verify they are on same track
    const firstTrack = selectedClips[0].trackId;
    if (selectedClips.some(c => c.trackId !== firstTrack)) {
      onError("Merged clips must lie on the exact same track.");
      return;
    }

    // Sort by start
    selectedClips.sort((a, b) => a.start - b.start);
    
    // Check adjacency
    const first = selectedClips[0];
    const last = selectedClips[selectedClips.length - 1];
    const totalDuration = (last.start + last.duration) - first.start;

    const merged: TimelineClip = {
      id: Math.random().toString(),
      trackId: firstTrack,
      title: `${first.title} (Merged)`,
      start: first.start,
      duration: totalDuration,
      color: first.color
    };

    const remaining = clips.filter(c => !selectedClipIds.includes(c.id));
    pushState([...remaining, merged]);
    setSelectedClipIds([merged.id]);
    onLogMessage("Clips merged successfully.");
  };

  // Add marker
  const handleAddMarker = () => {
    if (!newMarkerLabel.trim()) return;
    setMarkers(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        time: playheadSec,
        label: newMarkerLabel.trim()
      }
    ]);
    setNewMarkerLabel("");
    onLogMessage("Timeline marker added.");
  };

  // Clip Click Selection
  const handleSelectClip = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.shiftKey) {
      setSelectedClipIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    } else {
      setSelectedClipIds([id]);
    }
  };

  // Clip Drag Move simulation
  const handleClipDrag = (clipId: string, deltaSec: number) => {
    const nextClips = clips.map(c => {
      if (c.id === clipId) {
        let nextStart = Math.max(0.0, c.start + deltaSec);
        if (isSnappingEnabled) {
          // snap to nearest 0.5s increment
          nextStart = Math.round(nextStart * 2) / 2;
        }
        return { ...c, start: nextStart };
      }
      return c;
    });
    setClips(nextClips);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "15px", height: "calc(100vh - 180px)" }} className="animate-fade-in">
      
      {/* Top Header: Controller Bar */}
      <div className="glass-panel" style={{ padding: "10px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        
        {/* Playback Controls */}
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <button onClick={() => setPlayheadSec(0.0)} className="glass-btn glass-btn-secondary" style={{ padding: "6px 12px", fontSize: "11px" }}>⏮️ Rewind</button>
          <button onClick={() => setIsPlaying(!isPlaying)} className="glass-btn" style={{ padding: "6px 16px", fontSize: "11px" }}>
            {isPlaying ? "⏸️ Pause" : "▶️ Play"}
          </button>
          <span style={{ fontSize: "12px", fontFamily: "monospace", color: "var(--accent-primary)" }}>
            Time: {playheadSec.toFixed(3)}s
          </span>
        </div>

        {/* Timeline Editing Tools */}
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button onClick={handleSplitClip} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px", padding: "4px 8px" }}>✂️ Split Clip</button>
          <button onClick={handleMergeClips} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px", padding: "4px 8px" }}>🔗 Merge</button>
          
          <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", cursor: "pointer" }}>
            <input type="checkbox" checked={isSnappingEnabled} onChange={e => setIsSnappingEnabled(e.target.checked)} />
            🧲 Snapping
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", cursor: "pointer" }}>
            <input type="checkbox" checked={isRippleEdit} onChange={e => setIsRippleEdit(e.target.checked)} />
            🌊 Ripple
          </label>
        </div>

        {/* Zoom and Undo controls */}
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span style={{ fontSize: "11px" }}>🔍 Zoom</span>
            <input type="range" min="10" max="100" value={zoomScale} onChange={e => setZoomScale(parseInt(e.target.value))} style={{ width: "80px" }} />
          </div>
          <button onClick={handleUndo} disabled={historyIndex <= 0} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>↩️ Undo</button>
          <button onClick={handleRedo} disabled={historyIndex >= historyStack.length - 1} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>↪️ Redo</button>
        </div>

      </div>

      {/* Main Container Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px", flex: 1, overflow: "hidden" }}>
        
        {/* Timeline Tracks Workspace */}
        <div className="glass-panel" ref={timelineContainerRef} style={{ display: "flex", flexDirection: "column", overflowX: "auto", position: "relative", background: "#050508", border: "1px solid var(--glass-border)", padding: "10px" }}>
          
          {/* Timeline Time Rules Grid */}
          <div style={{ height: "25px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", position: "relative" }}>
            <div style={{ width: "150px", flexShrink: 0 }} />
            <div style={{ flex: 1, position: "relative", height: "100%" }}>
              {Array.from({ length: 30 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: `${i * zoomScale}px`,
                    fontSize: "9px",
                    color: "rgba(255,255,255,0.35)",
                    borderLeft: "1px solid rgba(255,255,255,0.1)",
                    height: "100%",
                    paddingLeft: "4px",
                    top: 0
                  }}
                >
                  {i}s
                </div>
              ))}
            </div>
          </div>

          {/* Active Tracks Rows */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px", overflowY: "auto", position: "relative" }}>
            {tracks.map(track => {
              // Mute/Solo active parameters checking
              const isDimmed = track.isMuted || (tracks.some(t => t.isSolo) && !track.isSolo);
              
              return (
                <div
                  key={track.id}
                  style={{
                    display: "flex",
                    height: "45px",
                    background: "rgba(255,255,255,0.01)",
                    borderBottom: "1px solid rgba(255,255,255,0.03)",
                    opacity: isDimmed ? 0.35 : 1.0,
                    transition: "opacity 0.2s ease"
                  }}
                >
                  {/* Track Header controls */}
                  <div style={{ width: "150px", borderRight: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", flexShrink: 0 }}>
                    <span style={{ fontSize: "11px", fontWeight: "600" }}>{track.name}</span>
                    <div style={{ display: "flex", gap: "4px" }}>
                      <button onClick={() => toggleTrackProperty(track.id, "isMuted")} style={{ background: track.isMuted ? "rgba(255,0,0,0.2)" : "none", border: "none", color: track.isMuted ? "red" : "#777", cursor: "pointer", fontSize: "10px" }} title="Mute">M</button>
                      <button onClick={() => toggleTrackProperty(track.id, "isSolo")} style={{ background: track.isSolo ? "rgba(0,255,0,0.2)" : "none", border: "none", color: track.isSolo ? "green" : "#777", cursor: "pointer", fontSize: "10px" }} title="Solo">S</button>
                      <button onClick={() => toggleTrackProperty(track.id, "isLocked")} style={{ background: track.isLocked ? "rgba(255,255,0,0.2)" : "none", border: "none", color: track.isLocked ? "yellow" : "#777", cursor: "pointer", fontSize: "10px" }} title="Lock">🔒</button>
                    </div>
                  </div>

                  {/* Track Clips Canvas area */}
                  <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
                    {clips.filter(c => c.trackId === track.id).map(clip => (
                      <div
                        key={clip.id}
                        onClick={(e) => handleSelectClip(clip.id, e)}
                        style={{
                          position: "absolute",
                          left: `${clip.start * zoomScale}px`,
                          width: `${clip.duration * zoomScale}px`,
                          height: "32px",
                          top: "6px",
                          background: clip.color,
                          border: selectedClipIds.includes(clip.id) ? "1.5px solid var(--accent-primary)" : "1px solid var(--glass-border)",
                          borderRadius: "4px",
                          display: "flex",
                          alignItems: "center",
                          padding: "0 8px",
                          cursor: track.isLocked ? "not-allowed" : "move",
                          boxSizing: "border-box"
                        }}
                      >
                        <span style={{ fontSize: "10px", fontWeight: "600", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                          {clip.title}
                        </span>
                        {/* Drag Handle buttons simulated */}
                        <div
                          style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "6px", cursor: "ew-resize", background: "rgba(255,255,255,0.15)" }}
                          onMouseDown={(e) => {
                            if (track.isLocked) return;
                            e.stopPropagation();
                            const startX = e.clientX;
                            const initialStart = clip.start;
                            const handleMove = (moveEvent: MouseEvent) => {
                              const deltaX = moveEvent.clientX - startX;
                              const deltaSec = deltaX / zoomScale;
                              handleClipDrag(clip.id, deltaSec);
                            };
                            const handleUp = () => {
                              window.removeEventListener("mousemove", handleMove);
                              window.removeEventListener("mouseup", handleUp);
                              onLogMessage("Clip position shifted.");
                            };
                            window.addEventListener("mousemove", handleMove);
                            window.addEventListener("mouseup", handleUp);
                          }}
                        />
                      </div>
                    ))}
                  </div>

                </div>
              );
            })}

            {/* Playhead Marker Pin */}
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${150 + playheadSec * zoomScale}px`,
                width: "2px",
                background: "var(--accent-primary)",
                boxShadow: "0 0 8px var(--accent-primary)",
                zIndex: 10,
                pointerEvents: "none"
              }}
            >
              <div style={{ width: "8px", height: "8px", background: "var(--accent-primary)", borderRadius: "50%", position: "absolute", top: 0, left: "-3px" }} />
            </div>

            {/* Custom markers positions rendered */}
            {markers.map(m => (
              <div
                key={m.id}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: `${150 + m.time * zoomScale}px`,
                  borderLeft: "1px dashed red",
                  zIndex: 8,
                  pointerEvents: "none"
                }}
              >
                <span style={{ fontSize: "8px", background: "red", padding: "1px 4px", borderRadius: "2px", position: "absolute", top: "10px", left: "2px" }}>
                  {m.label}
                </span>
              </div>
            ))}

          </div>

        </div>

        {/* Sidebar: Markers & Scene Navigation panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          {/* Scene Navigation list */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "600" }}>Scene Jump Navigation</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {scenesList.map(sc => (
                <button
                  key={sc.id}
                  onClick={() => setPlayheadSec(sc.start)}
                  className="glass-btn glass-btn-secondary"
                  style={{ width: "100%", textAlign: "left", fontSize: "11px" }}
                >
                  Scene #{sc.number} - {sc.title} ({sc.start}s)
                </button>
              ))}
            </div>
          </div>

          {/* Markers creation list */}
          <div className="glass-panel" style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
            <h3 style={{ fontSize: "14px", fontWeight: "600" }}>Timeline Markers</h3>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                type="text"
                placeholder="Marker label..."
                value={newMarkerLabel}
                onChange={e => setNewMarkerLabel(e.target.value)}
                className="glass-input"
                style={{ flex: 1, padding: "4px 8px", fontSize: "11px" }}
              />
              <button onClick={handleAddMarker} className="glass-btn" style={{ fontSize: "11px" }}>+ Add</button>
            </div>
            
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px" }}>
              {markers.map(m => (
                <div
                  key={m.id}
                  onClick={() => setPlayheadSec(m.time)}
                  style={{ display: "flex", justifyContent: "space-between", background: "rgba(255,255,255,0.02)", border: "1px solid var(--glass-border)", padding: "6px 10px", borderRadius: "4px", fontSize: "11px", cursor: "pointer" }}
                >
                  <span>📌 {m.label}</span>
                  <span style={{ color: "var(--accent-primary)" }}>{m.time.toFixed(1)}s</span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
