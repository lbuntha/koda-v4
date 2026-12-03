import { createContext, useContext, useRef, useState } from "react";
import { Mic, Sparkles, Square, Trash2, Upload } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { tutorHeaders } from "../../lib/tutorApi";
import { asStandardAudio, pcmToWav, uploadClip } from "../../library/clips";
import { useRecorder } from "../../library/studio/recorder";
import { say } from "../../library/voice";
import type { LetterClass, TileRule } from "./studioApi";

/**
 * A recording for one item of a stop: record it here, upload a file, or ask
 * Gemini. The clip is kept with the Library's clips (content-addressed, cached
 * on phones for offline use) and the item stores only its id.
 */

/** The settings of the course being edited: its language (what is typed, read aloud and recorded), its help languages, tile rule and letter kinds. */
export interface CourseSettings {
  language: string;
  help: string[];
  tiles: TileRule;
  classes: LetterClass[];
  lookalikes?: string[][];
  teams?: string[];
}
export const CourseSettingsContext = createContext<CourseSettings>({ language: "km", help: ["en"], tiles: "khmer", classes: [] });
export const useCourseSettings = () => useContext(CourseSettingsContext);
export const useCourseLanguage = () => useContext(CourseSettingsContext).language;

/**
 * Hear an item: its recording first, else the device's voice for the course's
 * language (Khmer and English through the app's own voice).
 */
export async function speak(text: string, language: string, clip?: string | null): Promise<boolean> {
  if (language === "km" || language === "en") return say(text, language, clip ?? undefined);
  if (clip && (await say(text, "en", clip))) return true;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = language;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/** Gemini reads one line through the Library's voice route (billed: only when the owner presses a button). */
/** `sound`: a Sound names piece, said as a teacher names it rather than read as a sentence. */
export async function geminiClip(text: string, language: string, sound?: { piece: string; written: boolean }): Promise<string> {
  const res = await fetch("/api/library/voice", { method: "POST", headers: await tutorHeaders(), body: JSON.stringify({ text, words: [text], language, character: "lila", sound }) });
  const body = (await res.json().catch(() => null)) as { audio?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.audio) throw new Error(body?.error?.message ?? "Gemini could not read it.");
  return (await uploadClip(pcmToWav(body.audio))).id;
}

export function ClipControls({
  text,
  audio,
  onAudio,
  compact = false,
  language: own,
}: {
  text: string;
  audio: string | null | undefined;
  /** `ai`: Gemini made it, so the item is checked again. */
  onAudio(id: string | null, ai?: boolean): void;
  compact?: boolean;
  /** What the text is in, when not the course's language (a meaning in a help language). */
  language?: string;
}) {
  const { t } = useT();
  const courseLanguage = useCourseLanguage();
  const language = own ?? courseLanguage;
  const recorder = useRecorder();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const recording = recorder.recording !== null;
  const run = async (job: () => Promise<string>, ai = false) => {
    setBusy(true);
    setErr("");
    try {
      onAudio(await job(), ai);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("khmerPathStudio.voice.failed"));
    } finally {
      setBusy(false);
    }
  };
  const upload = (blob: Blob) => run(async () => (await uploadClip(asStandardAudio(blob))).id);
  const icon = compact ? "h-4 w-4" : "h-5 w-5";
  const button = themeSystem.button("ghost", "icon");
  return (
    <span className="inline-flex items-center gap-0.5" title={err || undefined}>
      <button
        type="button"
        aria-label={recording ? t("khmerPathStudio.voice.stop") : t("khmerPathStudio.voice.record", { text })}
        disabled={!text || busy}
        onClick={() => (recording ? recorder.stop() : void recorder.start(text, (blob) => void upload(blob)).catch((e) => setErr(e instanceof Error ? e.message : String(e))))}
        className={`${button} ${recording ? "text-rose-600" : ""}`}
      >
        {recording ? <Square className={icon} aria-hidden /> : <Mic className={icon} aria-hidden />}
      </button>
      {compact ? null : (
        <>
          <button type="button" aria-label={t("khmerPathStudio.voice.upload", { text })} disabled={!text || busy || recording} onClick={() => file.current?.click()} className={button}>
            <Upload className={icon} aria-hidden />
          </button>
          <input
            ref={file}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void upload(f);
            }}
          />
          <button type="button" aria-label={t("khmerPathStudio.voice.gemini", { text })} disabled={!text || busy || recording} onClick={() => void run(() => geminiClip(text, language), true)} className={button}>
            <Sparkles className={icon} aria-hidden />
          </button>
        </>
      )}
      {audio ? (
        <button type="button" aria-label={t("khmerPathStudio.voice.remove", { text })} disabled={busy || recording} onClick={() => onAudio(null)} className={button}>
          <Trash2 className={icon} aria-hidden />
        </button>
      ) : null}
      {busy ? <span className="text-xs font-bold text-muted">…</span> : null}
      {err ? <span role="alert" className="text-xs font-bold text-rose-600">{err}</span> : null}
    </span>
  );
}
