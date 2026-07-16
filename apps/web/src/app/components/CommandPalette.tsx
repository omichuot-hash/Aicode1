"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  Search, 
  Terminal, 
  Folder, 
  FileText, 
  Settings, 
  User, 
  BookOpen, 
  Globe, 
  Activity, 
  Database,
  ArrowRight,
  Sparkles,
  Command
} from "lucide-react";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspaceName?: string;
  activeTab?: string;
  setActiveTab?: (tab: any) => void;
}

interface SearchItem {
  id: string;
  title: string;
  description: string;
  category: "Actions" | "Workspaces" | "Modules" | "Glossary & Dictionaries" | "Recent Files";
  shortcut?: string;
  icon: React.ComponentType<any>;
  action: () => void;
}

export function CommandPalette({ 
  isOpen, 
  onClose, 
  activeWorkspaceName = "Studio", 
  activeTab, 
  setActiveTab 
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent searches from localStorage on init
  useEffect(() => {
    const saved = localStorage.getItem("cmd_recent_searches");
    if (saved) {
      setRecentSearches(JSON.parse(saved));
    }
  }, []);

  // Sync focus trap and initial focus
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Pinned/Quick Commands registry
  const items: SearchItem[] = useMemo(() => [
    {
      id: "create_proj",
      title: "Create New Project",
      description: "Initialize a new cinematic screenplay project",
      category: "Actions",
      shortcut: "N",
      icon: Sparkles,
      action: () => {
        alert("Initializing Project Wizard...");
        onClose();
      }
    },
    {
      id: "clear_cache",
      title: "Clear Ingest Memory Cache",
      description: "Purge local translation memories and fuzzy matching cache",
      category: "Actions",
      icon: Database,
      action: () => {
        alert("Translation memory cache successfully cleared.");
        onClose();
      }
    },
    {
      id: "view_settings",
      title: "Open General Settings",
      description: "Manage billing, workspaces, API providers and user roles",
      category: "Actions",
      shortcut: ",",
      icon: Settings,
      action: () => {
        if (setActiveTab) setActiveTab("admin");
        onClose();
      }
    },
    {
      id: "ws_switcher",
      title: `Switch Workspace (Current: ${activeWorkspaceName})`,
      description: "Jump to a different collaborative team workspace",
      category: "Workspaces",
      icon: Folder,
      action: () => {
        if (setActiveTab) setActiveTab("workspace");
        onClose();
      }
    },
    {
      id: "nav_editor",
      title: "Subtitle Studio Editor",
      description: "Manage visual subtitle waveforms and synchronization",
      category: "Modules",
      icon: FileText,
      action: () => {
        if (setActiveTab) setActiveTab("editor");
        onClose();
      }
    },
    {
      id: "nav_trans",
      title: "Translation Queue",
      description: "Manage translation batch status and provider logs",
      category: "Modules",
      icon: Globe,
      action: () => {
        if (setActiveTab) setActiveTab("translation");
        onClose();
      }
    },
    {
      id: "nav_dic",
      title: "Xianxia Dictionary & Glossary",
      description: "Edit terms and specific naming profiles translation memory",
      category: "Glossary & Dictionaries",
      icon: BookOpen,
      action: () => {
        if (setActiveTab) setActiveTab("characters");
        onClose();
      }
    },
    {
      id: "recent_1",
      title: "subtitles_intro_scene.srt",
      description: "Last modified 10 mins ago • 140 Cues",
      category: "Recent Files",
      icon: FileText,
      action: () => {
        if (setActiveTab) setActiveTab("editor");
        onClose();
      }
    }
  ], [activeWorkspaceName, setActiveTab, onClose]);

  // Fuzzy match filters
  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const lowerQuery = query.toLowerCase();
    return items.filter(item => 
      item.title.toLowerCase().includes(lowerQuery) || 
      item.description.toLowerCase().includes(lowerQuery) ||
      item.category.toLowerCase().includes(lowerQuery)
    );
  }, [query, items]);

  // Reset selected index when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation & triggers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % filteredItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          // Add to recent searches
          const newRecent = [query, ...recentSearches.filter(q => q !== query && q !== "")].slice(0, 5);
          setRecentSearches(newRecent);
          localStorage.setItem("cmd_recent_searches", JSON.stringify(newRecent));

          filteredItems[selectedIndex].action();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, selectedIndex, filteredItems, query, recentSearches, onClose]);

  if (!isOpen) return null;

  // Render text highlighting logic for matching queries
  const renderHighlight = (text: string, highlight: string) => {
    if (!highlight.trim()) return <span>{text}</span>;
    const regex = new RegExp(`(${highlight.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, "gi");
    const parts = text.split(regex);
    return (
      <span>
        {parts.map((part, i) => 
          regex.test(part) ? 
            <strong key={i} style={{ color: "var(--accent-primary)", fontWeight: 700 }}>{part}</strong> : 
            <span key={i}>{part}</span>
        )}
      </span>
    );
  };

  return (
    <div 
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.75)",
        backdropFilter: "blur(8px)",
        zIndex: 999,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "120px"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        style={{
          width: "100%",
          maxWidth: "600px",
          background: "rgba(12, 13, 18, 0.95)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 24px 48px -12px rgba(0, 0, 0, 0.8)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column"
        }}
      >
        {/* Input Bar */}
        <div style={{ display: "flex", alignItems: "center", padding: "16px", borderBottom: "1px solid var(--border-default)" }}>
          <Search size={18} style={{ color: "var(--text-muted)", marginRight: "12px" }} />
          <input 
            ref={inputRef}
            type="text" 
            placeholder="Type a command or search assets..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              background: "none",
              border: "none",
              color: "#fff",
              fontSize: "14px",
              outline: "none"
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "rgba(255,255,255,0.04)", padding: "3px 6px", borderRadius: "4px", border: "1px solid var(--border-default)" }}>
            <Command size={10} style={{ color: "var(--text-muted)" }} />
            <span style={{ fontSize: "9px", fontWeight: 600, color: "var(--text-secondary)" }}>K</span>
          </div>
        </div>

        {/* Results scroll area */}
        <div style={{ maxHeight: "360px", overflowY: "auto", padding: "8px" }}>
          {filteredItems.length === 0 ? (
            <div style={{ padding: "32px 16px", textAlign: "center", color: "var(--text-muted)" }}>
              No results found for <strong style={{ color: "#fff" }}>"{query}"</strong>
            </div>
          ) : (
            <div>
              {/* Group items by category */}
              {Array.from(new Set(filteredItems.map(i => i.category))).map(cat => {
                const categoryItems = filteredItems.filter(i => i.category === cat);
                return (
                  <div key={cat} style={{ marginBottom: "12px" }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", padding: "6px 12px" }}>
                      {cat}
                    </div>
                    <div>
                      {categoryItems.map(item => {
                        const globalIndex = filteredItems.indexOf(item);
                        const isSelected = globalIndex === selectedIndex;
                        const Icon = item.icon;
                        
                        return (
                          <div 
                            key={item.id}
                            onClick={() => {
                              item.action();
                            }}
                            onMouseEnter={() => setSelectedIndex(globalIndex)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              padding: "10px 12px",
                              borderRadius: "var(--radius-sm)",
                              background: isSelected ? "rgba(0, 136, 255, 0.08)" : "transparent",
                              cursor: "pointer",
                              transition: "all 0.15s"
                            }}
                          >
                            <Icon size={16} style={{ color: isSelected ? "var(--accent-primary)" : "var(--text-secondary)", marginRight: "12px" }} />
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: "13px", fontWeight: 500, color: isSelected ? "#fff" : "var(--text-secondary)" }}>
                                {renderHighlight(item.title, query)}
                              </div>
                              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                                {item.description}
                              </div>
                            </div>
                            {item.shortcut && (
                              <kbd style={{ fontSize: "9px", background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-default)", padding: "2px 4px", borderRadius: "3px", color: "var(--text-muted)" }}>
                                {item.shortcut}
                              </kbd>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer controls instruction */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", borderTop: "1px solid var(--border-default)", background: "rgba(255,255,255,0.01)" }}>
          <div style={{ display: "flex", gap: "16px", fontSize: "10px", color: "var(--text-muted)" }}>
            <span>↑↓ Navigation</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <span style={{ fontSize: "10px", color: "var(--accent-primary)", fontWeight: 500 }}>Raycast Commander v2</span>
        </div>
      </div>
    </div>
  );
}
