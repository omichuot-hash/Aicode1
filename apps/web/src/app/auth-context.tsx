"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";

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

const API_BASE_URL = "http://localhost:8000/api/v1";

// Create configured axios instance
export const api = axios.create({
  baseURL: API_BASE_URL,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Setup Axios Interceptors
  useEffect(() => {
    const requestInterceptor = api.interceptors.request.use((config) => {
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
      return config;
    });

    const responseInterceptor = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          const storedRefreshToken = localStorage.getItem("refresh_token");
          if (storedRefreshToken) {
            try {
              const res = await axios.post(`${API_BASE_URL}/auth/refresh?refresh_token=${storedRefreshToken}`);
              const { access_token, refresh_token } = res.data;
              
              setAccessToken(access_token);
              localStorage.setItem("refresh_token", refresh_token);
              
              originalRequest.headers.Authorization = `Bearer ${access_token}`;
              return axios(originalRequest);
            } catch (refreshError) {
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
  }, [accessToken]);

  // Load user from stored token on mount
  useEffect(() => {
    const fetchUser = async () => {
      const storedRefreshToken = localStorage.getItem("refresh_token");
      if (storedRefreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/refresh?refresh_token=${storedRefreshToken}`);
          const { access_token, refresh_token } = res.data;
          setAccessToken(access_token);
          localStorage.setItem("refresh_token", refresh_token);
          
          // Get user details
          const meRes = await axios.get(`${API_BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${access_token}` }
          });
          setUser(meRes.data);
        } catch (err) {
          logout();
        }
      }
      setLoading(false);
    };
    fetchUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await axios.post(`${API_BASE_URL}/auth/login`, { email, password });
    const { access_token, refresh_token } = res.data;
    setAccessToken(access_token);
    localStorage.setItem("refresh_token", refresh_token);

    const meRes = await axios.get(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${access_token}` }
    });
    setUser(meRes.data);
  };

  const register = async (email: string, password: string, name: string) => {
    await axios.post(`${API_BASE_URL}/auth/register`, { email, password, name });
    await login(email, password);
  };

  const logout = () => {
    setUser(null);
    setAccessToken(null);
    setActiveWorkspaceId(null);
    localStorage.removeItem("refresh_token");
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      accessToken,
      login,
      register,
      logout,
      activeWorkspaceId,
      setActiveWorkspaceId
    }}>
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
