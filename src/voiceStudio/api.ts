import { accessToken, request } from '../lib/sync';
import { tutorHeaders } from '../lib/tutorApi';
import { pcmToWav, uploadClip } from '../library/clips';
import { asStandardAudio } from '../library/studio/UnitNamesPanel';
import { loadSkillVoice } from '../lib/skillVoice';
import { translate } from '../lib/i18n';
import type { SavedLine } from './lines';

/** Voice Studio's calls. Recordings go to the Library's audio store. */

const path = (skillId: string, lang: string, tail = '') =>
  `/skill-voice/${encodeURIComponent(skillId)}/${encodeURIComponent(lang)}${tail}`;

export async function savedLines(
  skillId: string,
  lang: string,
): Promise<SavedLine[]> {
  const body = await request<{ rows: SavedLine[] }>(
    path(skillId, lang, '/rows'),
    { token: await accessToken() },
  );
  return body.rows;
}

/** Every skill's saved lines in one language and its newest run — Voice Studio's overview, in one read. */
export interface VoiceSummary {
  lang: string;
  skills: Record<
    string,
    { rows: [string, 'draft' | 'approved'][]; job: VoiceJob | null }
  >;
}

export async function voiceSummary(lang: string): Promise<VoiceSummary> {
  return request<VoiceSummary>(
    `/skill-voice/_summary/${encodeURIComponent(lang)}`,
    { token: await accessToken() },
  );
}

export async function saveLine(
  skillId: string,
  lang: string,
  line: SavedLine,
): Promise<SavedLine> {
  const saved = await request<SavedLine>(path(skillId, lang), {
    method: 'PUT',
    body: {
      text: line.text,
      base: line.base,
      clipId: line.clipId,
      status: line.status,
      group: line.group ?? null,
    },
    token: await accessToken(),
  });
  refreshDevice(skillId, lang);
  return saved;
}

export async function removeLine(
  skillId: string,
  lang: string,
  text: string,
): Promise<void> {
  await request(path(skillId, lang, '/remove'), {
    method: 'POST',
    body: { text },
    token: await accessToken(),
  });
  refreshDevice(skillId, lang);
}

/** Keep a recording (any browser format) and return its clip id. */
export async function uploadRecording(blob: Blob): Promise<string> {
  return (await uploadClip(asStandardAudio(blob))).id;
}

/** Gemini voices Studio offers — the Library's four characters. */
export const GEMINI_VOICES = ['lila', 'milo', 'zara', 'ari'] as const;
export type GeminiVoice = (typeof GEMINI_VOICES)[number];

/** One line spoken by Gemini, as a WAV blob. Billed per call. */
export async function geminiLine(
  text: string,
  lang: string,
  voice: GeminiVoice,
): Promise<Blob> {
  const res = await fetch('/api/library/voice', {
    method: 'POST',
    headers: await tutorHeaders(),
    body: JSON.stringify({
      text,
      words: [text],
      language: lang,
      character: voice,
    }),
  });
  const body = (await res.json().catch(() => null)) as {
    audio?: string;
    error?: { message?: string };
  } | null;
  if (!res.ok || !body?.audio)
    throw new Error(
      body?.error?.message ?? translate('voiceStudio.geminiFailed'),
    );
  return pcmToWav(body.audio);
}

/**
 * A server-side "make all" run (see server/app/services/skill_voice_jobs.py).
 * Started with one request that answers at once; progress is read after. The
 * run goes on with this page closed.
 */
export type VoiceJobStatus =
  'running' | 'done' | 'cancelled' | 'failed' | 'interrupted';

export interface VoiceJob {
  id: string;
  skill: string;
  lang: string;
  voice: GeminiVoice;
  autoApprove: boolean;
  status: VoiceJobStatus;
  message: string;
  total: number;
  made: number;
  skipped: number;
  failed: number;
  errors: { text: string; message: string }[];
  cancelRequested: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  finishedAt: string | null;
}

export interface VoiceJobLine {
  text: string;
  base: string;
  group?: string | null;
}

export async function startVoiceJob(job: {
  skill: string;
  lang: string;
  voice: GeminiVoice;
  autoApprove: boolean;
  lines: VoiceJobLine[];
}): Promise<VoiceJob> {
  return request<VoiceJob>('/skill-voice-jobs', {
    method: 'POST',
    body: job,
    token: await accessToken(),
  });
}

/** The newest run for this skill and language, or null when there has been none. */
export async function latestVoiceJob(
  skillId: string,
  lang: string,
): Promise<VoiceJob | null> {
  const query = new URLSearchParams({ skill: skillId, lang });
  try {
    return await request<VoiceJob>(`/skill-voice-jobs/latest?${query}`, {
      token: await accessToken(),
    });
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

export async function voiceJob(id: string): Promise<VoiceJob> {
  return request<VoiceJob>(`/skill-voice-jobs/${encodeURIComponent(id)}`, {
    token: await accessToken(),
  });
}

export async function cancelVoiceJob(id: string): Promise<VoiceJob> {
  return request<VoiceJob>(
    `/skill-voice-jobs/${encodeURIComponent(id)}/cancel`,
    { method: 'POST', token: await accessToken() },
  );
}

export async function resumeVoiceJob(id: string): Promise<VoiceJob> {
  return request<VoiceJob>(
    `/skill-voice-jobs/${encodeURIComponent(id)}/resume`,
    { method: 'POST', token: await accessToken() },
  );
}

/** So this device hears a change in its next round rather than next visit. */
export function refreshDevice(skillId: string, lang: string) {
  try {
    localStorage.removeItem(`koda_skill_voice_v1:${skillId}:${lang}`);
  } catch {
    /* ignore */
  }
  void loadSkillVoice(skillId, lang);
}
