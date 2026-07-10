// Biometrik (Face ID di iOS / sidik jari di Android) via expo-local-authentication.
// Kredensial demo disimpan terenkripsi di SecureStore setelah login password
// pertama, lalu bisa dipakai ulang untuk "Masuk dengan Biometrik".
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";

type IoniconName = ComponentProps<typeof Ionicons>["name"];
const CRED_KEY = "nabunk.biometricCred";

export type BiometricKind = "face" | "fingerprint" | "iris" | "generic";
export type SavedCred = { email: string; password: string };

/** Jenis biometrik yang didukung perangkat (untuk label/ikon yang tepat). */
export async function biometricKind(): Promise<BiometricKind> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return "face";
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return "fingerprint";
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return "iris";
  } catch {
    /* fallback per platform di bawah */
  }
  return Platform.OS === "ios" ? "face" : "fingerprint";
}

export function biometricLabel(kind: BiometricKind): string {
  return kind === "face" ? "Face ID" : kind === "fingerprint" ? "Sidik Jari" : kind === "iris" ? "Iris" : "Biometrik";
}

export function biometricIcon(kind: BiometricKind): IoniconName {
  return kind === "fingerprint" ? "finger-print" : kind === "iris" ? "eye-outline" : "scan-outline";
}

/** Perangkat punya hardware biometrik DAN sudah terdaftar sidik jari/wajah. */
export async function biometricAvailable(): Promise<boolean> {
  try {
    const [hw, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hw && enrolled;
  } catch {
    return false;
  }
}

/** Prompt biometrik OS. true = terverifikasi. */
export async function authenticate(prompt: string): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: prompt,
      cancelLabel: "Batal",
      disableDeviceFallback: false,
    });
    return res.success;
  } catch {
    return false;
  }
}

export async function saveCredential(cred: SavedCred): Promise<void> {
  try { await SecureStore.setItemAsync(CRED_KEY, JSON.stringify(cred)); } catch { /* abaikan */ }
}

export async function getCredential(): Promise<SavedCred | null> {
  try {
    const raw = await SecureStore.getItemAsync(CRED_KEY);
    return raw ? (JSON.parse(raw) as SavedCred) : null;
  } catch {
    return null;
  }
}

export async function hasCredential(): Promise<boolean> {
  return !!(await getCredential());
}

export async function clearCredential(): Promise<void> {
  try { await SecureStore.deleteItemAsync(CRED_KEY); } catch { /* abaikan */ }
}
