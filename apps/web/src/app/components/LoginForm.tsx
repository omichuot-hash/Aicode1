"use client";

import React, { useState } from "react";
import { 
  Film, 
  Zap, 
  FileText, 
  Mic, 
  Cpu, 
  Terminal, 
  Search, 
  Lock, 
  User, 
  Mail, 
  ArrowRight,
  ShieldCheck,
  Activity
} from "lucide-react";

interface LoginFormProps {
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
}

export const LoginForm: React.FC<LoginFormProps> = ({ login, register }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Extract a human-readable message from FastAPI error responses.
  // FastAPI can return detail as a string OR as an array of Pydantic validation errors.
  const extractErrorMessage = (err: any): string => {
    const detail = err?.response?.data?.detail;
    if (!detail) return "Authentication failed. Please verify credentials.";
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      // Pydantic v2 validation errors: [{loc, msg, type}]
      return detail.map((d: any) => {
        const field = Array.isArray(d.loc) ? d.loc.slice(1).join(" → ") : d.loc;
        return field ? `${field}: ${d.msg}` : d.msg;
      }).join("; ");
    }
    return "Authentication failed. Please verify credentials.";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Client-side validation
    if (isRegister && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (isRegister && name.trim().length === 0) {
      setError("Full name is required.");
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await register(email, password, name);
      } else {
        await login(email, password);
      }
    } catch (err: any) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleScrollToAuth = () => {
    document.getElementById("auth-section")?.scrollIntoView({ behavior: "smooth" });
  };

  const ALL_FEATURES = [
    {
      icon: <FileText size={28} style={{ color: "var(--accent-primary)" }} />,
      title: "Fountain Screenplay Ingestion",
      description: "Write scripts collaboratively using standard Fountain syntax. Seamless auto-saving outlines, scene locking, and intelligent AI-powered rewrite helpers."
    },
    {
      icon: <Mic size={28} style={{ color: "var(--accent-orange)" }} />,
      title: "Voice Synthesis & Cloning",
      description: "Synthesize high-fidelity voice profiles. Protect voice actors with cryptographically validated biometric consent statements before cloning."
    },
    {
      icon: <Cpu size={28} style={{ color: "var(--accent-secondary)" }} />,
      title: "Isolated gRPC Sidecars",
      description: "Scale rendering transitions, multi-tenant databases, and pipeline handlers dynamically using isolated sidecar containers communicating via gRPC."
    }
  ];

  const filteredFeatures = ALL_FEATURES.filter(f => 
    f.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    f.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div style={{ minHeight: "100vh", background: "transparent", color: "var(--text-primary)" }}>
      {/* 1. Header Section */}
      <header style={{ 
        position: "sticky", 
        top: 0, 
        zIndex: 100, 
        background: "rgba(2, 2, 4, 0.7)", 
        backdropFilter: "blur(12px)", 
        borderBottom: "1px solid var(--border-default)",
        padding: "16px 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Film size={20} style={{ color: "var(--accent-primary)" }} />
          <span style={{ 
            fontFamily: "var(--font-display)", 
            fontWeight: 700, 
            fontSize: "20px", 
            letterSpacing: "-0.04em",
            background: "linear-gradient(90deg, #f8fafc 0%, #94a3b8 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent"
          }}>
            FilmAI Studio
          </span>
        </div>

        <nav style={{ display: "flex", gap: "24px", alignItems: "center" }}>
          <a href="#features-section" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "14px", fontWeight: 500, transition: "color 0.2s" }} className="hover-link">Features</a>
          <a href="#pipeline-section" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "14px", fontWeight: 500, transition: "color 0.2s" }} className="hover-link">Pipeline</a>
          <button 
            onClick={handleScrollToAuth}
            style={{ 
              background: "rgba(255, 255, 255, 0.03)", 
              border: "1px solid var(--border-default)", 
              borderRadius: "var(--radius-sm)", 
              color: "var(--text-primary)", 
              padding: "6px 16px", 
              fontSize: "13px", 
              fontWeight: 500,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
            className="header-btn"
          >
            Enter Studio <ArrowRight size={14} />
          </button>
        </nav>
      </header>

      {/* 2. Hero Section */}
      <section style={{ 
        padding: "120px 40px 80px 40px", 
        textAlign: "center", 
        position: "relative",
        overflow: "hidden"
      }}>
        <div style={{ 
          position: "absolute", 
          top: "-20%", 
          left: "50%", 
          transform: "translateX(-50%)", 
          width: "600px", 
          height: "400px", 
          background: "radial-gradient(circle, rgba(59, 130, 246, 0.15) 0%, transparent 70%)",
          zIndex: -1,
          pointerEvents: "none"
        }} />

        <div style={{ maxWidth: "800px", margin: "0 auto" }}>
          <div style={{ 
            display: "inline-flex", 
            alignItems: "center", 
            gap: "8px", 
            background: "rgba(59, 130, 246, 0.06)", 
            border: "1px solid rgba(59, 130, 246, 0.2)", 
            padding: "6px 14px", 
            borderRadius: "var(--radius-full)", 
            marginBottom: "24px",
            fontSize: "12px",
            fontWeight: 600,
            color: "var(--accent-primary)",
            letterSpacing: "0.05em",
            textTransform: "uppercase"
          }}>
            <Zap size={13} /> Monorepo migrated to Bun Runtime
          </div>

          <h1 style={{ 
            fontSize: "64px", 
            lineHeight: 1.05, 
            fontWeight: 700, 
            marginBottom: "24px", 
            letterSpacing: "-0.05em",
            fontFamily: "var(--font-display)"
          }}>
            Create cinematic stories <br />
            <span style={{ 
              background: "linear-gradient(90deg, #3b82f6 0%, #8b5cf6 50%, #f97316 100%)", 
              WebkitBackgroundClip: "text", 
              WebkitTextFillColor: "transparent" 
            }}>
              powered by agentic AI.
            </span>
          </h1>

          <p style={{ 
            color: "var(--text-secondary)", 
            fontSize: "18px", 
            lineHeight: "1.6", 
            maxWidth: "600px", 
            margin: "0 auto 40px auto" 
          }}>
            Integrate scriptwriting, storyboarding, multi-character voice synthesis, and video rendering into a unified, high-performance web environment.
          </p>

          <div style={{ display: "flex", gap: "16px", justifyContent: "center" }}>
            <button onClick={handleScrollToAuth} className="glass-btn" style={{ padding: "12px 28px", fontSize: "14px", gap: "8px" }}>
              Start Production <Film size={16} />
            </button>
            <a href="#features-section" className="glass-btn glass-btn-secondary" style={{ padding: "12px 28px", fontSize: "14px", textDecoration: "none" }}>
              Explore Platform
            </a>
          </div>
        </div>
      </section>

      {/* 3. Features Section */}
      <section id="features-section" style={{ padding: "100px 40px", borderTop: "1px solid var(--border-subtle)" }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "40px" }}>
            <h2 style={{ fontSize: "36px", marginBottom: "16px", letterSpacing: "-0.03em" }}>Designed for Creative Pipelines</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "16px", maxWidth: "600px", margin: "0 auto 24px auto" }}>
              Each feature matches high-speed server orchestrators for lightning-fast workflows.
            </p>

            {/* Interactive Search Bar */}
            <div style={{ position: "relative", maxWidth: "480px", margin: "0 auto" }}>
              <Search size={18} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input 
                type="text" 
                placeholder="Search studio features (e.g., screenplay, voice, sidecar)..." 
                className="glass-input" 
                style={{ paddingLeft: "42px", height: "46px", borderRadius: "var(--radius-md)" }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div style={{ 
            display: "grid", 
            gridTemplateColumns: filteredFeatures.length > 0 ? "repeat(auto-fit, minmax(320px, 1fr))" : "1fr", 
            gap: "24px" 
          }}>
            {filteredFeatures.length > 0 ? (
              filteredFeatures.map((feat, index) => (
                <div key={index} className="glass-card flex-feature-card" style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>{feat.icon}</div>
                  <h3 style={{ fontSize: "20px", fontWeight: 600 }}>{feat.title}</h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: "14px", lineHeight: "1.6" }}>
                    {feat.description}
                  </p>
                </div>
              ))
            ) : (
              <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                No features found matching "{searchTerm}"
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Interactive Tech Pipeline Mockup & Auth Section */}
      <section id="pipeline-section" style={{ 
        padding: "100px 40px", 
        borderTop: "1px solid var(--border-subtle)", 
        background: "radial-gradient(circle at 80% 50%, rgba(249, 115, 22, 0.04) 0%, transparent 60%)"
      }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "60px", alignItems: "center" }} id="interactive-grid">
            
            {/* Left: Cyber Console Mockup */}
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }} className="animate-fade-in">
              <div>
                <div style={{ 
                  display: "inline-flex", 
                  alignItems: "center", 
                  gap: "6px", 
                  background: "rgba(249, 115, 22, 0.08)", 
                  border: "1px solid rgba(249, 115, 22, 0.2)", 
                  padding: "4px 10px", 
                  borderRadius: "var(--radius-sm)", 
                  fontSize: "11px", 
                  fontWeight: 600, 
                  color: "var(--accent-orange)", 
                  marginBottom: "16px",
                  textTransform: "uppercase"
                }}>
                  <Activity size={12} /> Interactive Orchestrator
                </div>
                <h2 style={{ fontSize: "36px", marginBottom: "16px", letterSpacing: "-0.03em" }}>Integrated DAG Workflows</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: "15px", lineHeight: "1.6", marginBottom: "20px" }}>
                  Orchestrate Fountain texts into storyboard generation, voice clone synthesis, and final video stitching dynamically.
                </p>
              </div>

              {/* Console window */}
              <div style={{ 
                background: "#050508", 
                border: "1px solid var(--border-default)", 
                borderRadius: "var(--radius-md)", 
                padding: "20px", 
                fontFamily: "var(--font-mono, monospace)", 
                fontSize: "12px",
                color: "#94a3b8",
                boxShadow: "0 20px 40px rgba(0,0,0,0.4)"
              }}>
                <div style={{ display: "flex", gap: "6px", marginBottom: "16px", borderBottom: "1px solid rgba(255,255,255,0.04)", paddingBottom: "10px", alignItems: "center" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#f43f5e" }} />
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#eab308" }} />
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#10b981" }} />
                  <Terminal size={12} style={{ marginLeft: "10px", color: "var(--text-muted)" }} />
                  <span style={{ marginLeft: "4px", color: "var(--text-muted)", fontSize: "11px" }}>filmai-daemon --verbose</span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ color: "#3b82f6" }}>[info] Starting FilmAI daemon on port 8000 (Bun/FastAPI hybrid)</div>
                  <div style={{ color: "#10b981" }}>[db] Connected to local SQLite DB: filmai_studio_dev.db</div>
                  <div style={{ color: "#a855f7" }}>[grpc] Sidecar connection established to VoiceSynthesisEngine</div>
                  <div>[dag] Enqueuing workflow: [Fountain Ingest] --&gt; [TTS Generation] --&gt; [Render Farm]</div>
                  <div style={{ color: "#f97316" }}>[process] Rendering scene 1 frame buffer target: 1080p high quality</div>
                  <div style={{ color: "#eab308" }}>[telemetry] Latency check: OpenAI 120ms | Gemini 45ms</div>
                </div>
              </div>
            </div>

            {/* Right: Authentication Card Portal */}
            <div id="auth-section" style={{ position: "relative" }}>
              <div style={{ 
                position: "absolute", 
                top: "-10%", 
                right: "-10%", 
                width: "250px", 
                height: "250px", 
                background: "radial-gradient(circle, rgba(99, 102, 241, 0.1) 0%, transparent 60%)",
                zIndex: -1,
                pointerEvents: "none"
              }} />

              <div className="glass-card animate-fade-in" style={{ 
                padding: "40px 32px", 
                backdropFilter: "blur(20px)",
                background: "rgba(10, 10, 14, 0.8)", 
                border: "1px solid var(--border-default)",
                boxShadow: "0 30px 60px rgba(0,0,0,0.5)"
              }}>
                <div style={{ display: "flex", gap: "20px", marginBottom: "28px", borderBottom: "1px solid var(--border-default)", paddingBottom: "12px" }}>
                  <button 
                    onClick={() => { setIsRegister(false); setError(""); setName(""); setEmail(""); setPassword(""); }}
                    style={{ 
                      background: "none", 
                      border: "none", 
                      color: !isRegister ? "var(--text-primary)" : "var(--text-muted)", 
                      fontWeight: 600, 
                      fontSize: "16px",
                      fontFamily: "var(--font-display)",
                      cursor: "pointer",
                      paddingBottom: "8px",
                      borderBottom: !isRegister ? "2px solid var(--accent-primary)" : "2px solid transparent"
                    }}
                  >
                    Sign In
                  </button>
                  <button 
                    onClick={() => { setIsRegister(true); setError(""); setName(""); setEmail(""); setPassword(""); }}
                    style={{ 
                      background: "none", 
                      border: "none", 
                      color: isRegister ? "var(--text-primary)" : "var(--text-muted)", 
                      fontWeight: 600, 
                      fontSize: "16px",
                      fontFamily: "var(--font-display)",
                      cursor: "pointer",
                      paddingBottom: "8px",
                      borderBottom: isRegister ? "2px solid var(--accent-primary)" : "2px solid transparent"
                    }}
                  >
                    Create Account
                  </button>
                </div>

                {error && (
                  <div style={{ 
                    background: "var(--error-glow)", 
                    borderLeft: "3px solid var(--error)", 
                    marginBottom: "20px", 
                    color: "var(--error)", 
                    padding: "12px",
                    borderRadius: "var(--radius-xs)",
                    fontSize: "13px",
                    fontWeight: 500
                  }}>
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} id="auth-form" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  {isRegister && (
                    <div>
                      <label htmlFor="auth-name" style={{ display: "block", fontSize: "11px", color: "var(--text-muted)", fontWeight: 600, marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><User size={12} /> Full Name</span>
                      </label>
                      <input 
                        id="auth-name"
                        name="name"
                        type="text" 
                        placeholder="Jane Doe" 
                        className="glass-input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        autoComplete="name"
                        style={{ background: "rgba(0,0,0,0.2)" }}
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-email" style={{ display: "block", fontSize: "11px", color: "var(--text-muted)", fontWeight: 600, marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><Mail size={12} /> Email Address</span>
                    </label>
                    <input 
                      id="auth-email"
                      name="email"
                      type="email" 
                      placeholder="jane.doe@example.com" 
                      className="glass-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete={isRegister ? "email" : "username"}
                      style={{ background: "rgba(0,0,0,0.2)" }}
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" style={{ display: "block", fontSize: "11px", color: "var(--text-muted)", fontWeight: 600, marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><Lock size={12} /> Password</span>
                    </label>
                    <input 
                      id="auth-password"
                      name="password"
                      type="password" 
                      placeholder="••••••••" 
                      className="glass-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={isRegister ? 6 : undefined}
                      autoComplete={isRegister ? "new-password" : "current-password"}
                      style={{ background: "rgba(0,0,0,0.2)" }}
                    />
                    {isRegister && (
                      <p style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                        Minimum 6 characters
                      </p>
                    )}
                  </div>

                  <button type="submit" id="auth-submit-btn" className="glass-btn" disabled={loading} aria-label={isRegister ? "Create account" : "Sign in"} style={{ marginTop: "10px", width: "100%", height: "44px" }}>
                    {loading ? "Authenticating..." : isRegister ? "Create Account" : "Access Workspace"}
                  </button>
                </form>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 5. Footer Section */}
      <footer style={{ 
        borderTop: "1px solid var(--border-subtle)", 
        padding: "40px", 
        textAlign: "center",
        background: "rgba(2, 2, 4, 0.4)"
      }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
          <Film size={16} style={{ color: "var(--text-muted)" }} />
          <span style={{ fontWeight: 600, fontSize: "14px", letterSpacing: "-0.02em" }}>FilmAI Studio</span>
        </div>
        <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          © 2026 FilmAI Studio, Inc. Built using Bun Runtime & Next.js.
        </p>
      </footer>

      {/* Embedded CSS overrides for interactive elements */}
      <style jsx global>{`
        .hover-link:hover {
          color: var(--text-primary) !important;
        }
        .flex-feature-card {
          transition: border-color 0.3s, transform 0.3s;
        }
        .flex-feature-card:hover {
          transform: translateY(-4px);
          border-color: rgba(59, 130, 246, 0.25) !important;
          box-shadow: 0 12px 30px rgba(59, 130, 246, 0.04) !important;
        }
        @media (max-width: 960px) {
          #interactive-grid {
            grid-template-columns: 1fr !important;
            gap: 40px !important;
          }
        }
      `}</style>
    </div>
  );
};
