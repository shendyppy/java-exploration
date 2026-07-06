// Session helpers — token disimpan lewat api.ts, profil user di key terpisah.
import { setToken, clearToken } from "./api";

const TOKEN_KEY = "smbc.access_token";
const USER_KEY = "smbc.user";

export type SessionUser = {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: string;
};

export function saveSession(accessToken: string, user: SessionUser) {
  setToken(accessToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  try {
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function isAuthed(): boolean {
  return typeof window !== "undefined" && !!localStorage.getItem(TOKEN_KEY);
}

export function logout() {
  clearToken();
  if (typeof window !== "undefined") localStorage.removeItem(USER_KEY);
}

export function initials(name?: string): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
