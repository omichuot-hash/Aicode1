"use client";

import React, { useState } from "react";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        await register(email, password, name);
      } else {
        await login(email, password);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || "Authentication validation failure.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
      <div className="glass-card animate-fade-in" style={{ width: "100%", maxWidth: "420px" }}>
        <h2 style={{ fontSize: "22px", fontWeight: "700", marginBottom: "8px", textAlign: "center" }}>
          {isRegister ? "Create Workspace Account" : "Access FilmAI Studio"}
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginBottom: "24px", textAlign: "center" }}>
          {isRegister ? "Start your creative video production team" : "Enter credentials to access the workspace"}
        </p>

        {error && (
          <div className="glass-card" style={{ borderLeft: "4px solid var(--accent-error)", marginBottom: "20px", color: "var(--accent-error)", padding: "12px" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {isRegister && (
            <input 
              type="text" 
              placeholder="Full Name" 
              className="glass-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <input 
            type="email" 
            placeholder="Email Address" 
            className="glass-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input 
            type="password" 
            placeholder="Password" 
            className="glass-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" className="glass-btn" disabled={loading} style={{ marginTop: "10px" }}>
            {loading ? "Authenticating..." : isRegister ? "Sign Up" : "Log In"}
          </button>
        </form>

        <div style={{ marginTop: "24px", textAlign: "center", fontSize: "13px", color: "var(--text-secondary)" }}>
          {isRegister ? "Already have an account?" : "Don't have an account yet?"}{" "}
          <button 
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }} 
            style={{ background: "none", border: "none", color: "var(--accent-primary)", fontWeight: "600", cursor: "pointer", outline: "none" }}
          >
            {isRegister ? "Log In" : "Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
};
