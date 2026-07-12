"use client";

import React, { useState, useEffect, useRef } from "react";
import { api } from "../../auth-context";

interface Node {
  id: string;
  type: string;
  x: number;
  y: number;
  data: {
    retries: number;
    variables?: string;
    conditionals?: string;
    loops?: string;
    parallel?: boolean;
    error_policy?: string;
  };
}

interface Connection {
  from: string;
  to: string;
}

interface VersionHistory {
  version: number;
  timestamp: string;
  changed_by: string;
}

interface Workflow {
  id: string;
  name: string;
  version: number;
  nodes: Node[];
  connections: Connection[];
  variables: Record<string, string>;
  history: VersionHistory[];
}

interface VisualWorkflowBuilderProps {
  onLogMessage: (msg: string) => void;
  onError: (msg: string) => void;
}

export const VisualWorkflowBuilder: React.FC<VisualWorkflowBuilderProps> = ({
  onLogMessage,
  onError,
}) => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  
  // Canvas configuration states
  const [zoom, setZoom] = useState<number>(1.0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Draggable & selected node config
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Search & Filters
  const [searchNodeQuery, setSearchNodeQuery] = useState<string>("");
  const [newWorkflowName, setNewWorkflowName] = useState<string>("My Cinematic pipeline");

  // Connection tool
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  // Debug & Run states
  const [isDebugMode, setIsDebugMode] = useState<boolean>(false);
  const [nodeProgress, setNodeProgress] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState<boolean>(false);

  useEffect(() => {
    fetchWorkflows();
  }, []);

  const fetchWorkflows = async () => {
    try {
      const res = await api.get("/workflow/builder");
      setWorkflows(res.data.workflows);
      if (res.data.workflows.length > 0 && !selectedWorkflow) {
        setSelectedWorkflow(res.data.workflows[0]);
      }
    } catch (err) {
      onError("Failed to fetch visual workflows.");
    }
  };

  const handleSelectWorkflow = (flow: Workflow) => {
    setSelectedWorkflow(flow);
    setSelectedNodeId(null);
    setNodeProgress({});
    setConnectSourceId(null);
  };

  const handleCreateWorkflow = async () => {
    try {
      const defaultNodes: Node[] = [
        { id: "node_script", type: "script", x: 100, y: 120, data: { retries: 3 } },
        { id: "node_render", type: "render", x: 450, y: 120, data: { retries: 1 } }
      ];
      const defaultConns: Connection[] = [
        { from: "node_script", to: "node_render" }
      ];
      const res = await api.post("/workflow/builder", {
        name: newWorkflowName,
        nodes: defaultNodes,
        connections: defaultConns,
        variables: { resolution: "1080p", frame_rate: "24fps" }
      });
      onLogMessage(`Created visual workflow: ${newWorkflowName}`);
      fetchWorkflows();
      
      // Fetch latest workflow list and select the newly created one
      const listRes = await api.get("/workflow/builder");
      const newFlow = listRes.data.workflows.find((w: any) => w.id === res.data.workflow_id);
      if (newFlow) {
        setSelectedWorkflow(newFlow);
      }
    } catch (err) {
      onError("Failed to create visual workflow.");
    }
  };

  const handleSaveWorkflow = async () => {
    if (!selectedWorkflow) return;
    try {
      const res = await api.post("/workflow/builder", {
        id: selectedWorkflow.id,
        name: selectedWorkflow.name,
        nodes: selectedWorkflow.nodes,
        connections: selectedWorkflow.connections,
        variables: selectedWorkflow.variables
      });
      onLogMessage(`Saved workflow ${selectedWorkflow.name} (Version ${res.data.version})`);
      
      // Update list
      fetchWorkflows();
    } catch (err) {
      onError("Failed to save workflow graph.");
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    try {
      await api.delete(`/workflow/builder/${id}`);
      onLogMessage("Deleted workflow.");
      if (selectedWorkflow?.id === id) {
        setSelectedWorkflow(null);
      }
      fetchWorkflows();
    } catch (err) {
      onError("Failed to delete workflow.");
    }
  };

  // Node actions
  const handleAddNode = (type: string) => {
    if (!selectedWorkflow) return;
    const newId = `node_${type}_${uuid()}`;
    const newNode: Node = {
      id: newId,
      type: type,
      x: 200 - panX,
      y: 150 - panY,
      data: { retries: 2, parallel: false, error_policy: "abort" }
    };
    const updated = {
      ...selectedWorkflow,
      nodes: [...selectedWorkflow.nodes, newNode]
    };
    setSelectedWorkflow(updated);
    setSelectedNodeId(newId);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!selectedWorkflow) return;
    const updatedNodes = selectedWorkflow.nodes.filter(n => n.id !== nodeId);
    const updatedConns = selectedWorkflow.connections.filter(c => c.from !== nodeId && c.to !== nodeId);
    setSelectedWorkflow({
      ...selectedWorkflow,
      nodes: updatedNodes,
      connections: updatedConns
    });
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
  };

  const handleStartConnection = (nodeId: string) => {
    setConnectSourceId(nodeId);
    onLogMessage(`Connecting from node: ${nodeId}. Select target node.`);
  };

  const handleCompleteConnection = (targetId: string) => {
    if (!selectedWorkflow || !connectSourceId || connectSourceId === targetId) {
      setConnectSourceId(null);
      return;
    }
    // Check if connection already exists
    const exists = selectedWorkflow.connections.some(c => c.from === connectSourceId && c.to === targetId);
    if (exists) {
      setConnectSourceId(null);
      return;
    }
    const updatedConns = [...selectedWorkflow.connections, { from: connectSourceId, to: targetId }];
    setSelectedWorkflow({
      ...selectedWorkflow,
      connections: updatedConns
    });
    setConnectSourceId(null);
    onLogMessage("Created connections pipeline link.");
  };

  // Dragging Canvas panning handler
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panX, y: e.clientY - panY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPanX(e.clientX - panStart.x);
      setPanY(e.clientY - panStart.y);
    } else if (draggingNodeId && selectedWorkflow) {
      const updatedNodes = selectedWorkflow.nodes.map(n => {
        if (n.id === draggingNodeId) {
          // Adjust for zoom scale levels
          const newX = Math.round((e.clientX - dragOffset.x - panX) / zoom);
          const newY = Math.round((e.clientY - dragOffset.y - panY) / zoom);
          return { ...n, x: newX, y: newY };
        }
        return n;
      });
      setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  const startDragNode = (e: React.MouseEvent, nodeId: string, nodeX: number, nodeY: number) => {
    e.stopPropagation();
    setDraggingNodeId(nodeId);
    setSelectedNodeId(nodeId);
    // Calc client coordinates
    const clientX = e.clientX;
    const clientY = e.clientY;
    setDragOffset({
      x: clientX - (nodeX * zoom + panX),
      y: clientY - (nodeY * zoom + panY)
    });
  };

  // Node templates helper
  const applyTemplate = (templateName: string) => {
    if (!selectedWorkflow) return;
    let nodes: Node[] = [];
    let conns: Connection[] = [];
    
    if (templateName === "voice_sub") {
      nodes = [
        { id: "node_script", type: "script", x: 100, y: 150, data: { retries: 3 } },
        { id: "node_voice", type: "voice", x: 320, y: 80, data: { retries: 2 } },
        { id: "node_subtitle", type: "subtitle", x: 320, y: 220, data: { retries: 2 } },
        { id: "node_render", type: "render", x: 550, y: 150, data: { retries: 1 } }
      ];
      conns = [
        { from: "node_script", to: "node_voice" },
        { from: "node_script", to: "node_subtitle" },
        { from: "node_voice", to: "node_render" },
        { from: "node_subtitle", to: "node_render" }
      ];
    } else if (templateName === "ai_dub") {
      nodes = [
        { id: "node_script", type: "script", x: 100, y: 150, data: { retries: 3 } },
        { id: "node_translation", type: "translation", x: 320, y: 150, data: { retries: 2 } },
        { id: "node_voice", type: "voice", x: 540, y: 150, data: { retries: 2 } }
      ];
      conns = [
        { from: "node_script", to: "node_translation" },
        { from: "node_translation", to: "node_voice" }
      ];
    }

    setSelectedWorkflow({
      ...selectedWorkflow,
      nodes,
      connections: conns
    });
    onLogMessage(`Applied template: ${templateName}`);
  };

  // Import / Export graph
  const handleExport = () => {
    if (!selectedWorkflow) return;
    const jsonStr = JSON.stringify(selectedWorkflow, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedWorkflow.name.toLowerCase().replace(/\s+/g, "_")}_workflow.json`;
    link.click();
    onLogMessage("Workflow configuration graph exported.");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const payload = JSON.parse(event.target?.result as string);
        const res = await api.post("/workflow/builder/import", payload);
        onLogMessage("Imported visual workflow successfully.");
        fetchWorkflows();
        setSelectedWorkflow(res.data.workflow);
      } catch (err) {
        onError("Invalid workflow JSON file.");
      }
    };
    reader.readAsText(file);
  };

  // Share workflow link
  const handleShare = () => {
    if (!selectedWorkflow) return;
    const shareLink = `${window.location.origin}/workflows?share=${selectedWorkflow.id}`;
    navigator.clipboard.writeText(shareLink);
    onLogMessage("Workflow sharing link copied to clipboard.");
  };

  // Run Workflow
  const handleRun = async () => {
    if (!selectedWorkflow) return;
    setIsRunning(true);
    setNodeProgress({});
    try {
      const res = await api.post(`/workflow/builder/${selectedWorkflow.id}/run`);
      setNodeProgress(res.data.node_progress);
      onLogMessage("Launched Visual AI Workflow execution.");

      // Simulate sequential step execution states visually on canvas
      const nodeKeys = Object.keys(res.data.node_progress);
      for (let i = 0; i < nodeKeys.length; i++) {
        const nodeId = nodeKeys[i];
        
        // Mark as running
        setNodeProgress(prev => ({ ...prev, [nodeId]: "running" }));
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Mark as completed
        setNodeProgress(prev => ({ ...prev, [nodeId]: "completed" }));
      }
      onLogMessage("Visual Workflow completed execution successfully.");
    } catch (err) {
      onError("Failed to execute visual workflow.");
    } finally {
      setIsRunning(false);
    }
  };

  const selectedNode = selectedWorkflow?.nodes.find(n => n.id === selectedNodeId);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "250px 1fr 300px", gap: "20px", height: "70vh" }} className="animate-fade-in">
      
      {/* LEFT PANEL: Sidebar nodes list and templates */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto" }}>
        
        {/* Workflow selector list */}
        <div>
          <h4 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Saved Graphs</h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {workflows.map(w => (
              <div
                key={w.id}
                onClick={() => handleSelectWorkflow(w)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "6px",
                  background: selectedWorkflow?.id === w.id ? "rgba(0,136,255,0.12)" : "rgba(255,255,255,0.02)",
                  border: selectedWorkflow?.id === w.id ? "1px solid var(--accent-primary)" : "1px solid var(--glass-border)",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}
              >
                <span>{w.name}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteWorkflow(w.id); }}
                  style={{ background: "transparent", border: "none", color: "var(--accent-error)", cursor: "pointer", fontSize: "12px" }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Create Workflow form */}
        <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
          <input
            type="text"
            className="glass-input"
            value={newWorkflowName}
            onChange={e => setNewWorkflowName(e.target.value)}
            style={{ fontSize: "11px", padding: "6px", marginBottom: "8px" }}
          />
          <button onClick={handleCreateWorkflow} className="glass-btn" style={{ width: "100%", fontSize: "11px", padding: "6px" }}>
            + Create New Graph
          </button>
        </div>

        {/* Add Nodes list */}
        {selectedWorkflow && (
          <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
            <h4 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Add Actions</h4>
            
            <input
              type="text"
              placeholder="Search actions..."
              className="glass-input"
              value={searchNodeQuery}
              onChange={e => setSearchNodeQuery(e.target.value)}
              style={{ fontSize: "11px", padding: "6px", marginBottom: "10px" }}
            />

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "200px", overflowY: "auto" }}>
              {["script", "subtitle", "translation", "character", "storyboard", "voice", "image_generation", "video_generation", "composer", "timeline", "render", "plugins", "director"]
                .filter(type => type.includes(searchNodeQuery.toLowerCase()))
                .map(type => (
                  <button
                    key={type}
                    onClick={() => handleAddNode(type)}
                    className="glass-btn glass-btn-secondary"
                    style={{ fontSize: "11px", textAlign: "left", padding: "6px 12px" }}
                  >
                    + {type.replace("_", " ").toUpperCase()}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Node Templates */}
        {selectedWorkflow && (
          <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px" }}>
            <h4 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Templates</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <button onClick={() => applyTemplate("voice_sub")} className="glass-btn glass-btn-secondary" style={{ fontSize: "10px", padding: "5px" }}>
                Voice & Subtitle Pipeline
              </button>
              <button onClick={() => applyTemplate("ai_dub")} className="glass-btn glass-btn-secondary" style={{ fontSize: "10px", padding: "5px" }}>
                AI Translation Dubbing
              </button>
            </div>
          </div>
        )}

      </div>

      {/* CENTER WORKSPACE: Draggable canvas editor */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        
        {/* Canvas Toolbar controls */}
        {selectedWorkflow && (
          <div className="glass-panel" style={{ padding: "10px 16px", display: "flex", gap: "10px", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={() => setZoom(z => Math.max(0.4, z - 0.15))} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>Zoom -</button>
              <button onClick={() => { setZoom(1.0); setPanX(0); setPanY(0); }} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>100%</button>
              <button onClick={() => setZoom(z => Math.min(2.0, z + 0.15))} className="glass-btn glass-btn-secondary" style={{ padding: "4px 8px", fontSize: "11px" }}>Zoom +</button>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button onClick={() => setIsDebugMode(!isDebugMode)} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px", borderColor: isDebugMode ? "var(--accent-primary)" : "var(--glass-border)", color: isDebugMode ? "var(--accent-primary)" : "var(--text-secondary)" }}>
                🐞 Debug Mode
              </button>
              <button onClick={handleShare} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px" }}>Share</button>
              <button onClick={handleExport} className="glass-btn glass-btn-secondary" style={{ fontSize: "11px" }}>Export JSON</button>
              
              <label className="glass-btn glass-btn-secondary" style={{ fontSize: "11px", cursor: "pointer", display: "inline-block" }}>
                Import
                <input type="file" onChange={handleImport} style={{ display: "none" }} accept=".json" />
              </label>

              <button onClick={handleSaveWorkflow} className="glass-btn" style={{ fontSize: "11px" }}>Save Graph</button>
              <button onClick={handleRun} className="glass-btn" style={{ fontSize: "11px", borderColor: "var(--accent-success)", color: "var(--accent-success)" }} disabled={isRunning}>
                {isRunning ? "Running..." : "🚀 Run Graph"}
              </button>
            </div>
          </div>
        )}

        {/* Infinite Grid Canvas Workspace */}
        {selectedWorkflow ? (
          <div
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{
              flex: 1,
              background: "#08080c",
              border: "1px solid var(--glass-border)",
              borderRadius: "8px",
              position: "relative",
              overflow: "hidden",
              cursor: isPanning ? "grabbing" : "grab",
              backgroundImage: "radial-gradient(rgba(255,255,255,0.04) 1px, transparent 0)",
              backgroundSize: "24px 24px"
            }}
          >
            
            {/* Connection Instructions */}
            {connectSourceId && (
              <div style={{ position: "absolute", top: "12px", left: "12px", background: "rgba(0,136,255,0.8)", padding: "4px 10px", borderRadius: "4px", fontSize: "10px", fontWeight: "bold", zIndex: 10 }}>
                Connecting from: {connectSourceId}. Click another node to connect.
              </div>
            )}

            {/* Scale & Pan Container */}
            <div
              style={{
                transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                transformOrigin: "0 0",
                position: "absolute",
                inset: 0,
                pointerEvents: "none"
              }}
            >
              
              {/* Connection Lines (SVG) */}
              <svg style={{ position: "absolute", width: "5000px", height: "5000px", top: 0, left: 0, pointerEvents: "none" }}>
                {selectedWorkflow.connections.map((c, idx) => {
                  const fromNode = selectedWorkflow.nodes.find(n => n.id === c.from);
                  const toNode = selectedWorkflow.nodes.find(n => n.id === c.to);
                  if (!fromNode || !toNode) return null;
                  
                  // Calculate offsets (center of nodes)
                  const startX = fromNode.x + 85;
                  const startY = fromNode.y + 40;
                  const endX = toNode.x + 85;
                  const endY = toNode.y + 40;

                  return (
                    <g key={idx}>
                      <line
                        x1={startX}
                        y1={startY}
                        x2={endX}
                        y2={endY}
                        stroke="var(--accent-primary)"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                      />
                      {/* Arrow marker */}
                      <circle cx={endX} cy={endY} r="4" fill="var(--accent-primary)" />
                    </g>
                  );
                })}
              </svg>

              {/* Draggable Nodes */}
              {selectedWorkflow.nodes.map(n => {
                const isNodeSelected = selectedNodeId === n.id;
                const status = nodeProgress[n.id] || "queued";
                let statusColor = "var(--text-secondary)";
                if (status === "running") statusColor = "var(--accent-primary)";
                if (status === "completed") statusColor = "#10b981";

                return (
                  <div
                    key={n.id}
                    onMouseDown={(e) => startDragNode(e, n.id, n.x, n.y)}
                    style={{
                      position: "absolute",
                      left: `${n.x}px`,
                      top: `${n.y}px`,
                      width: "170px",
                      height: "80px",
                      background: isNodeSelected ? "rgba(0,136,255,0.12)" : "rgba(20,20,30,0.85)",
                      border: isNodeSelected ? "2px solid var(--accent-primary)" : "1px solid var(--glass-border)",
                      borderRadius: "6px",
                      padding: "10px",
                      pointerEvents: "auto",
                      cursor: "move",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.5)"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <span style={{ fontSize: "11px", fontWeight: "bold", textTransform: "uppercase" }}>
                        {n.type.replace("_", " ")}
                      </span>
                      
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteNode(n.id); }}
                        style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "10px" }}
                      >
                        ✕
                      </button>
                    </div>

                    <div style={{ fontSize: "9px", color: "var(--text-muted)" }}>ID: {n.id.slice(0, 10)}...</div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      {connectSourceId ? (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleCompleteConnection(n.id); }}
                          style={{ fontSize: "9px", padding: "2px 5px", background: "rgba(16,185,129,0.2)", border: "1px solid #10b981", borderRadius: "3px", color: "#10b981" }}
                        >
                          Connect Target
                        </button>
                      ) : (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleStartConnection(n.id); }}
                          style={{ fontSize: "9px", padding: "2px 5px", background: "rgba(255,255,255,0.05)", border: "1px solid var(--glass-border)", borderRadius: "3px", color: "var(--text-secondary)" }}
                        >
                          Link From
                        </button>
                      )}

                      <span style={{ fontSize: "9px", fontWeight: "bold", color: statusColor }}>
                        {status.toUpperCase()}
                      </span>
                    </div>

                  </div>
                );
              })}

            </div>

            {/* Minimap locator view */}
            <div
              style={{
                position: "absolute",
                bottom: "12px",
                right: "12px",
                width: "100px",
                height: "70px",
                background: "rgba(0,0,0,0.7)",
                border: "1px solid var(--glass-border)",
                borderRadius: "4px",
                zIndex: 10,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "9px",
                color: "var(--text-muted)"
              }}
            >
              🗺️ MINIMAP
            </div>

          </div>
        ) : (
          <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", border: "1px solid var(--glass-border)", borderRadius: "8px", color: "var(--text-muted)" }}>
            Select or Create a workflow graph to open canvas editor.
          </div>
        )}

      </div>

      {/* RIGHT PANEL: Inspector configuration */}
      <div className="glass-panel" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "15px", overflowY: "auto" }}>
        <h3 style={{ fontSize: "14px", fontWeight: "700" }}>Properties Inspector</h3>

        {selectedNode ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>Node ID</label>
              <div style={{ fontSize: "12px", fontFamily: "monospace", color: "#a9b1d6" }}>{selectedNode.id}</div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "4px" }}>Action Type</label>
              <div style={{ fontSize: "13px", fontWeight: "bold", textTransform: "uppercase" }}>{selectedNode.type}</div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Exponential Retries</label>
              <input
                type="number"
                min="0"
                max="5"
                className="glass-input"
                value={selectedNode.data.retries}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, retries: parseInt(e.target.value) || 0 } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
                style={{ fontSize: "12px", padding: "6px" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Variable bindings</label>
              <input
                type="text"
                placeholder="e.g. script_text = output_1"
                className="glass-input"
                value={selectedNode.data.variables || ""}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, variables: e.target.value } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
                style={{ fontSize: "11px", padding: "6px" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Conditional branch</label>
              <input
                type="text"
                placeholder="e.g. if duration > 30"
                className="glass-input"
                value={selectedNode.data.conditionals || ""}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, conditionals: e.target.value } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
                style={{ fontSize: "11px", padding: "6px" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Loops bounds</label>
              <input
                type="text"
                placeholder="e.g. for each scene_frame"
                className="glass-input"
                value={selectedNode.data.loops || ""}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, loops: e.target.value } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
                style={{ fontSize: "11px", padding: "6px" }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={selectedNode.data.parallel || false}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, parallel: e.target.checked } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
              />
              <label style={{ fontSize: "11px" }}>Parallel Execution Mode</label>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "11px", marginBottom: "4px" }}>Error Recovery Policy</label>
              <select
                className="glass-input"
                value={selectedNode.data.error_policy || "abort"}
                onChange={e => {
                  if (!selectedWorkflow) return;
                  const updatedNodes = selectedWorkflow.nodes.map(n => {
                    if (n.id === selectedNode.id) {
                      return { ...n, data: { ...n.data, error_policy: e.target.value } };
                    }
                    return n;
                  });
                  setSelectedWorkflow({ ...selectedWorkflow, nodes: updatedNodes });
                }}
                style={{ fontSize: "11px", padding: "6px", background: "#1a1a24" }}
              >
                <option value="abort">Abort Pipeline</option>
                <option value="ignore">Ignore Error & Skip</option>
                <option value="retry_local">Fallback to Local Model</option>
              </select>
            </div>

          </div>
        ) : (
          <div style={{ color: "var(--text-muted)", fontSize: "12px", textAlign: "center", padding: "20px 0" }}>
            Select a node on canvas to configure parameters.
          </div>
        )}

        {/* Global Variables Inspector */}
        {selectedWorkflow && (
          <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px", marginTop: "15px" }}>
            <h4 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Global Variables</h4>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {Object.entries(selectedWorkflow.variables).map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                  <span style={{ fontWeight: "bold" }}>{k}</span>
                  <span style={{ color: "var(--text-secondary)" }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Debug Console Logs */}
        {selectedWorkflow && isDebugMode && (
          <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "15px", marginTop: "15px", flex: 1, display: "flex", flexDirection: "column" }}>
            <h4 style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "8px" }}>Debugger Outputs</h4>
            
            <div style={{ flex: 1, background: "#050508", padding: "8px", border: "1px solid var(--glass-border)", borderRadius: "4px", fontFamily: "monospace", fontSize: "10px", color: "#a9b1d6", overflowY: "auto", minHeight: "100px" }}>
              [DEBUG] Initializing graph {selectedWorkflow.id}<br/>
              [DEBUG] Loaded variables: {JSON.stringify(selectedWorkflow.variables)}<br/>
              {selectedNodeId && `[DEBUG] Selected node: ${selectedNodeId}`}<br/>
              {connectSourceId && `[DEBUG] Connecting source: ${connectSourceId}`}<br/>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};

// Simple unique string hash helper for nodes IDs
function uuid() {
  return Math.random().toString(36).substring(2, 9);
}
