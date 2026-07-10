// Session/auth context — token + profil user dipersist ke SecureStore.
// Token juga di-set ke api.ts (in-memory) supaya setiap request otomatis
// membawa Authorization header.
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import { setAuthToken } from "./api";

const TOKEN_KEY = "nabunk.token";
const USER_KEY = "nabunk.user";

export type SessionUser = {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: string;
};

type SessionState = {
  user: SessionUser | null;
  token: string | null;
  /** true selama restore token dari SecureStore saat cold start. */
  loading: boolean;
  signIn: (token: string, user: SessionUser) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (patch: Partial<SessionUser>) => Promise<void>;
};

const SessionContext = createContext<SessionState | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore sesi saat cold start.
  useEffect(() => {
    (async () => {
      try {
        const [t, u] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);
        if (t) {
          setAuthToken(t);
          setToken(t);
          if (u) setUser(JSON.parse(u) as SessionUser);
        }
      } catch {
        // abaikan; anggap belum login.
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async (t: string, u: SessionUser) => {
    setAuthToken(t);
    setToken(t);
    setUser(u);
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, t),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(u)),
    ]);
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
  }, []);

  const updateUser = useCallback(
    async (patch: Partial<SessionUser>) => {
      setUser((prev) => {
        const next = prev ? { ...prev, ...patch } : prev;
        if (next) SecureStore.setItemAsync(USER_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  return (
    <SessionContext.Provider value={{ user, token, loading, signIn, signOut, updateUser }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession harus dipakai di dalam <SessionProvider>");
  return ctx;
}
