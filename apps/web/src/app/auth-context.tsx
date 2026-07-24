"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios, { AxiosError } from "axios";

interface User {
  id: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

// ── Axios instance with defaults ──────────────────────────────────────────

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,         // 30 s default timeout
  headers: {
    "Content-Type": "application/json",
  },
});

// Generate a UUID v4 for request correlation
function generateRequestId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ── AuthProvider ──────────────────────────────────────────────────────────

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setActiveWorkspaceId(null);
    localStorage.removeItem("refresh_token");
  }, []);

  // Setup Axios Interceptors
  useEffect(() => {
    const requestInterceptor = api.interceptors.request.use((config) => {
      // Inject Bearer token
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
      // Inject correlation ID for server-side log tracing
      config.headers["X-Request-ID"] = generateRequestId();
      return config;
    });

    const responseInterceptor = api.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as typeof error.config & {
          _retry?: boolean;
        };
        // Token refresh on 401
        if (error.response?.status === 401 && !originalRequest?._retry) {
          originalRequest._retry = true;
          const storedRefreshToken = localStorage.getItem("refresh_token");
          if (storedRefreshToken) {
            try {
              const res = await axios.post(
                `${API_BASE_URL}/auth/refresh`,
                { refresh_token: storedRefreshToken }
              );
              const { access_token, refresh_token } = res.data;
              setAccessToken(access_token);
              localStorage.setItem("refresh_token", refresh_token);
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${access_token}`;
              }
              return axios(originalRequest);
            } catch {
              logout();
            }
          } else {
            logout();
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      api.interceptors.request.eject(requestInterceptor);
      api.interceptors.response.eject(responseInterceptor);
    };
  }, [accessToken, logout]);

  // Load user from stored token on mount
  useEffect(() => {
    const fetchUser = async () => {
      const storedRefreshToken = localStorage.getItem("refresh_token");
      if (storedRefreshToken) {
        try {
          const res = await axios.post(
            `${API_BASE_URL}/auth/refresh`,
            { refresh_token: storedRefreshToken }
          );
          const { access_token, refresh_token } = res.data;
          setAccessToken(access_token);
          localStorage.setItem("refresh_token", refresh_token);

          // Get user details
          const meRes = await axios.get(`${API_BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${access_token}` },
          });
          setUser(meRes.data);
        } catch {
          logout();
        }
      }
      setLoading(false);
    };
    fetchUser();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = async (email: string, password: string) => {
    const res = await axios.post(`${API_BASE_URL}/auth/login`, {
      email,
      password,
    });
    const { access_token, refresh_token } = res.data;
    setAccessToken(access_token);
    localStorage.setItem("refresh_token", refresh_token);

    const meRes = await axios.get(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    setUser(meRes.data);
  };

  const register = async (
    email: string,
    password: string,
    name: string
  ) => {
    await axios.post(`${API_BASE_URL}/auth/register`, {
      email,
      password,
      name,
    });
    await login(email, password);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        accessToken,
        login,
        register,
        logout,
        activeWorkspaceId,
        setActiveWorkspaceId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
