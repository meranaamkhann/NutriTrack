import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, setAccessToken, refreshSession, setSessionExpiredHandler } from "./api";

interface AuthState {
  status: "loading" | "authed" | "guest";
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<{ devOnlyVerifyToken?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const queryClient = useQueryClient();

  useEffect(() => {
    refreshSession().then((ok) => setStatus(ok ? "authed" : "guest"));
  }, []);

  // Cached diary, profile and weight data belongs to whoever was signed in.
  // Wipe it whenever the session ends so the next person on this browser can
  // never be shown it, and when a session dies mid-use, return to login.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      queryClient.clear();
      setStatus("guest");
    });
    return () => setSessionExpiredHandler(null);
  }, [queryClient]);

  async function login(email: string, password: string) {
    const res = await api.post<{ accessToken: string }>("/auth/login", { email, password });
    queryClient.clear();
    setAccessToken(res.accessToken);
    setStatus("authed");
  }

  async function register(email: string, password: string) {
    return api.post<{ devOnlyVerifyToken?: string }>("/auth/register", { email, password });
  }

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    setAccessToken(null);
    queryClient.clear();
    setStatus("guest");
  }

  return <AuthContext.Provider value={{ status, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
