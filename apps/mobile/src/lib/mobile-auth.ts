import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const COOKIE_KEY = "synora_mart_session_cookie";
export type MobileUser = { id: string; name: string; email: string };

function origin() {
  if (!API_URL) throw new Error("L'adresse de l'API n'est pas configurée.");
  return new URL(API_URL).origin;
}

function splitCookies(value: string) {
  return value.split(/,(?=\s*[^;,]+=)/g).map((part) => part.split(";")[0].trim()).filter(Boolean);
}

async function saveResponseCookies(response: Response) {
  const raw = response.headers.get("set-cookie") || response.headers.get("Set-Cookie");
  if (!raw) return;
  const cookies = splitCookies(raw);
  if (cookies.length) await SecureStore.setItemAsync(COOKIE_KEY, cookies.join("; "));
}

export async function apiRequest(path: string, init: RequestInit = {}) {
  if (!API_URL) throw new Error("L'adresse de l'API n'est pas configurée.");
  const cookie = await SecureStore.getItemAsync(COOKIE_KEY);
  const headers = new Headers(init.headers);
  headers.set("Origin", origin());
  if (cookie) headers.set("Cookie", cookie);
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  await saveResponseCookies(response);
  return response;
}

export async function signIn(email: string, password: string) {
  const response = await apiRequest("/mobile/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Connexion impossible.");
  return body.user as MobileUser;
}

export async function signUp(name: string, email: string, password: string, phone: string, city: string) {
  const response = await apiRequest("/mobile/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password, phone, city }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Création du compte impossible.");
  return body.user as MobileUser;
}

export async function getMobileSession(): Promise<MobileUser | null> {
  const response = await apiRequest("/mobile/auth/session");
  if (!response.ok) throw new Error("Impossible de vérifier la session.");
  const body = await response.json();
  return (body.user as MobileUser | null) ?? null;
}

export async function signOut() {
  try { await apiRequest("/mobile/auth/logout", { method: "POST" }); } finally {
    await SecureStore.deleteItemAsync(COOKIE_KEY);
  }
}
