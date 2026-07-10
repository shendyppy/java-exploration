// Thin fetch wrapper untuk React Native. Base URL ditentukan otomatis supaya
// "just work" di HP fisik lewat Expo Go — TANPA perlu set IP manual:
//
//   1. EXPO_PUBLIC_API_BASE_URL (env)                → override eksplisit
//   2. expo.extra.apiBaseUrl bila BUKAN localhost     → override via app.json
//   3. IP host Metro (mis 192.168.0.4) + port 8080    → auto (kasus normal)
//   4. http://localhost:8080                          → fallback (emulator/web)
//
// KENAPA auto: di HP fisik, "localhost" menunjuk ke HP itu sendiri, bukan mesin
// backend. HP mengakses Metro di IP LAN mesin (mis 192.168.0.4:8081), jadi
// backend hampir pasti ada di IP yang sama, port 8080. Kita turunkan dari
// Constants.expoConfig.hostUri.

import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra ?? {}) as { apiBaseUrl?: string; apiPort?: number };

const BACKEND_PORT = extra.apiPort ?? 8080;

function isLocalhost(url?: string): boolean {
  return !!url && /localhost|127\.0\.0\.1/.test(url);
}

/** IP/host tempat Metro berjalan (mis "192.168.0.4:8081") → ambil host-nya saja. */
function metroHost(): string | undefined {
  const anyC = Constants as any;
  const hostUri: string | undefined =
    Constants.expoConfig?.hostUri ||
    anyC.expoGoConfig?.debuggerHost ||
    anyC.manifest?.debuggerHost ||
    anyC.manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(":")[0];
  return host && host !== "localhost" && host !== "127.0.0.1" ? host : undefined;
}

function resolveBase(): string {
  const env = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (env) return env;
  if (extra.apiBaseUrl && !isLocalhost(extra.apiBaseUrl)) return extra.apiBaseUrl;
  const host = metroHost();
  if (host) return `http://${host}:${BACKEND_PORT}`;
  return extra.apiBaseUrl || `http://localhost:${BACKEND_PORT}`;
}

export const API_BASE = resolveBase();

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  timestamp?: string;
};

// Token disimpan di memori (persist ke SecureStore lewat session.ts).
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Kegagalan jaringan (backend mati / IP salah) → pesan yang membumi.
    throw new Error(
      `Tidak bisa terhubung ke server (${API_BASE}). Pastikan backend jalan & IP benar.`
    );
  }

  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new Error(`Respons tidak valid dari server (HTTP ${res.status}).`);
  }

  if (!res.ok || !json.success) {
    throw new Error(json.message || `HTTP ${res.status}`);
  }
  return json.data as T;
}
