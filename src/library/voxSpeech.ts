// Server-side only: how Koda Voice's own studio lists its styles and reads a line in one.

export interface VoxStyle {
  id: string;
  name: string;
  nameKm: string;
}

/** The style that changes nothing. A line without one goes the plain way. */
export const PLAIN_STYLE = "neutral";
export const STYLE_ID = /^[a-z][a-z0-9_-]{0,39}$/;

/** The styles the service offers today, in its order. None when it cannot say: a voice still reads without one. */
export async function voxStyles(url: string): Promise<VoxStyle[]> {
  try {
    const response = await fetch(url + "/api/catalog", { redirect: "error", signal: AbortSignal.timeout(6000) });
    if (!response.ok) return [];
    const { styles } = (await response.json()) as { styles?: Record<string, unknown>[] };
    return (Array.isArray(styles) ? styles : []).flatMap((s) => {
      const id = String(s?.id ?? "");
      if (!STYLE_ID.test(id)) return [];
      const name = String(s.name || id).slice(0, 40);
      return [{ id, name, nameKm: String(s.name_km || name).slice(0, 40) }];
    });
  } catch {
    return [];
  }
}

/** What Koda Voice itself said was wrong: shown to the author as it is. */
export class VoxRefused extends Error {}

interface Job {
  id: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  error?: string;
  result?: { id: string };
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, stop) => {
    const over = () => { clearTimeout(timer); stop(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", over); done(); }, ms);
    if (signal.aborted) over();
    else signal.addEventListener("abort", over, { once: true });
  });

/** One line in a chosen style. The service queues it, so it is asked for, waited for, then fetched. */
export async function styledSpeech(
  { url, key }: { url: string; key: string },
  { text, voiceId, style }: { text: string; voiceId: string; style: string },
  signal: AbortSignal,
  every = 800,
): Promise<Response> {
  const headers = { "X-API-Key": key };
  const ask = async (path: string, init: RequestInit = {}) => {
    const reply = await fetch(url + path, { redirect: "error", signal, ...init, headers: { ...headers, ...init.headers } });
    if (!reply.ok) throw new VoxRefused(`Koda Voice answered ${reply.status}. Try again.`);
    return reply;
  };
  const read = async (reply: Response) => (await reply.json()) as Job;
  let job = await read(await ask("/api/studio/speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: voiceId, style, instruction: "", quality: "balanced" }),
  }));
  const at = `/api/studio/jobs/${encodeURIComponent(job.id)}`;
  try {
    while (job.status === "queued" || job.status === "running") {
      await wait(every, signal);
      job = await read(await ask(at));
    }
  } catch (error) {
    // Nobody is waiting for it any more.
    void fetch(url + at, { method: "DELETE", redirect: "error", headers }).catch(() => undefined);
    throw error;
  }
  if (job.status !== "completed" || !job.result) throw new VoxRefused(job.error || "Koda Voice could not read this line. Try again.");
  return ask(`/api/studio/audio/${encodeURIComponent(job.result.id)}?format=wav`);
}
