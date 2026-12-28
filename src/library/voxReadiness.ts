// Server-side only. Older compatible voice hosts may only expose /v1.
export async function voxReadinessError(url: string): Promise<string | null> {
  try {
    const response = await fetch(url + "/ready", { signal: AbortSignal.timeout(5000) });
    if (response.status === 404 || response.status === 405) return null;
    if (!response.ok) return "Koda Voice is not ready. Check the speech service and try again.";
    const status = await response.json();
    if (status?.mock === true || [status?.provider, status?.model].some((v) => /^mock/i.test(String(v)))) {
      return "Koda Voice is running in mock mode. Start the real speech model before recording.";
    }
    return status?.ready === true ? null : "Koda Voice is still loading the speech model. Try again shortly.";
  } catch {
    return "Could not verify Koda Voice readiness. Check the service address and connection from the web server.";
  }
}
