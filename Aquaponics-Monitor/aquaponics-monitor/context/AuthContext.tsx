import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

// Default password for local development
const DEFAULT_PASSWORD = "aqua1234";

// For local development without API server, we use local authentication
const USE_LOCAL_AUTH = true;

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is already authenticated via localStorage
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem("auth_token");
        setIsAuthenticated(!!token);
      } catch {
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };
    checkAuth();
  }, []);

  const login = async (password: string) => {
    if (USE_LOCAL_AUTH) {
      // Local authentication mode - no API server required
      if (!password || password.trim() === "") {
        return { success: false, error: "Password cannot be empty" };
      }
      
      // Check against the default password or environment variable
      const expectedPassword = process.env.EXPO_PUBLIC_PASSWORD || DEFAULT_PASSWORD;
      
      if (password === expectedPassword) {
        const token = "local-auth-token-" + Date.now();
        try {
          await AsyncStorage.setItem("auth_token", token);
        } catch {
          // Ignore storage errors
        }
        setIsAuthenticated(true);
        return { success: true };
      } else {
        return { success: false, error: "Invalid password" };
      }
    }

    // Remote authentication mode (when API server is available)
    const BASE_URL =
      process.env.EXPO_PUBLIC_API_URL ||
      (process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api` : "http://10.197.160.63:3000/api");

    try {
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json() as { success: boolean; token?: string; message?: string; error?: string };
      if (data.success && data.token) {
        await AsyncStorage.setItem("auth_token", data.token);
        setIsAuthenticated(true);
        return { success: true };
      }
      return { success: false, error: data.message || "Invalid password" };
    } catch {
      return { success: false, error: "Connection failed" };
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem("auth_token");
    } catch {
      // Ignore storage errors
    }
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}