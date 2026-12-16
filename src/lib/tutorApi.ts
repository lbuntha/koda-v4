/** Shared JSON headers for authenticated studio and media requests. */
import { accessToken } from "./sync";

export async function tutorHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const token = await accessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Offline, or the refresh failed. The call still goes; it just falls back.
  }
  return headers;
}
