import { useEffect, useRef, useState } from "react";
import { Download, Mic, Play, Sparkles, Square, Trash2 } from "lucide-react";
import type { Language, Question, WordCue } from "../data/passage";
import { tokenizeSentence } from "../data/text";
import { useRecorder } from "./recorder";
import { WordVoicePanel } from "./WordVoicePanel";
import { KHMER, type Draft } from "./questions/shared";
import { OPENAI_VOICES, openaiVoice } from "../openaiVoice";
import { SOURCE_NAME, useVoxReader, type VoiceSource } from "../../voiceStudio/useVoxReader";
import { voxVoice } from "../voxApi";
import { asStandardAudio, clipSizes, clipUrl, pcmToWav, uploadClip } from "../clips";
import { paginate } from "../bookLayout";
import { playBookRecording, stop } from "../voice";
import { tutorHeaders } from "../../lib/tutorApi";
import { UIBadge, UIButton } from "../../components/ui";
import { translate, useT } from "../../lib/i18n";
import { oppositeBoards, questionVoiceReady, spokenQuestion, voiceKey, type VoiceSection } from "./voiceLines";

/** Every recording of a book on one page, with the AI voices. `RecordBook` is the quick way to read it yourself. */

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45";
const quiet = `${btn} border border-line bg-surface text-ink hover:border-indigo-400`;
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "book";

type VoiceCharacterId = "lila" | "milo" | "zara" | "ari";

const VOICE_CHARACTER_KEY = "koda_library_voice_character_v1";
const VOICE_CHARACTERS: ReadonlyArray<{ id: VoiceCharacterId; name: string; tone: string; initial: string }> = [
  { id: "lila", name: "Lila", tone: "Youthful & gentle", initial: "L" },
  { id: "milo", name: "Milo", tone: "Playful & upbeat", initial: "M" },
  { id: "zara", name: "Zara", tone: "Bright & curious", initial: "Z" },
  { id: "ari", name: "Ari", tone: "Warm & friendly", initial: "A" },
];
/* Names are names; the tone is a label, worded under `studio.voice.tone.<id>`. */

const OPENAI_VOICE_KEY = "koda_library_openai_voice_v1";
const VOICE_SOURCE_KEY = "koda_library_voice_source_v1";
const VOX_VOICE_KEY = "koda_library_voxcpm_hosted_voice_v1";
const remembered = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* an authoring preference is optional */
  }
};

function rememberedVoiceCharacter(): VoiceCharacterId {
  try {
    const saved = localStorage.getItem(VOICE_CHARACTER_KEY);
    return VOICE_CHARACTERS.some((character) => character.id === saved) ? saved as VoiceCharacterId : "lila";
  } catch {
    return "lila";
  }
}

/** Ask the library's voice route to read a line. Throws the server's own reason when it will not. */
async function geminiVoice(text: string, words: string[], language: Language, character: VoiceCharacterId): Promise<{ blob: Blob; cues: WordCue[] }> {
  const res = await fetch("/api/library/voice", { method: "POST", headers: await tutorHeaders(), body: JSON.stringify({ text, words, language, character }) });
  const body = (await res.json().catch(() => null)) as { audio?: string; cues?: WordCue[]; error?: { message?: string } } | null;
  if (!res.ok || !body?.audio) throw new Error(body?.error?.message ?? translate("studio.voice.geminiUnreachable"));
  return { blob: pcmToWav(body.audio), cues: body.cues ?? [] };
}
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}


function RecordingTime() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span role="timer" className="koda-admin-label tabular-nums text-ink">
    {translate("studio.voice.liveTake")} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
  </span>;
}

function TakePreview({ blob, label }: { blob: Blob; label: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  return <audio aria-label={label} controls src={url} className="h-10 w-full max-w-sm" onPlay={stop} />;
}

export function VoiceStep({ draft, onEdit, onQuestionAudio, target }: {
  draft: Draft;
  onEdit(d: Draft): void;
  onQuestionAudio(question: Question, section: VoiceSection, sourceDraft: Draft, audio: string | undefined): void;
  target: string | null;
}) {
  const { t } = useT();
  const km = draft.language === "km";
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [batch, setBatch] = useState<{ section: VoiceSection; pending: string[]; total: number } | null>(null);
  const [aiBatch, setAiBatch] = useState<{ section: VoiceSection; done: number; total: number; error?: string } | null>(null);
  const active = useRef(true);
  const batchQuestion = batch?.pending[0];
  const focusQuestion = batch ? batchQuestion : target;
  useEffect(() => {
    if (focusQuestion) document.getElementById(`studio-voice-${focusQuestion}`)?.focus();
  }, [focusQuestion]);
  const recorder = useRecorder();
  const [take, setTake] = useState<{ id: string; blob: Blob; vox?: boolean } | null>(null);
  const [wordBusy, setWordBusy] = useState(false);
  const locked = busy !== null || recorder.recording !== null || !!take || wordBusy;
  const pages = paginate(draft);
  const readyPages = pages.filter((page) => page.length && page.every((line) => line.audio)).length;
  const missingLine = draft.sentences.find((line) => !line.audio);
  const focusLine = (id: string) => document.getElementById(`studio-sentence-${id}`)?.focus();

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; stop(); };
  }, []);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [voiceCharacter, setVoiceCharacter] = useState<VoiceCharacterId>(rememberedVoiceCharacter);
  const [source, setSourceState] = useState<VoiceSource>(() => {
    const saved = remembered(VOICE_SOURCE_KEY);
    return saved === "vox" || saved === "openai" ? saved : "gemini";
  });
  const [openaiVoiceId, setOpenaiVoiceIdState] = useState(() => {
    const saved = remembered(OPENAI_VOICE_KEY);
    return OPENAI_VOICES.some((v) => v.id === saved) ? (saved as string) : OPENAI_VOICES[0].id;
  });
  const [voxVoiceId, setVoxVoiceIdState] = useState(() => remembered(VOX_VOICE_KEY) ?? "");
  const canRecord = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const recorded = draft.sentences.filter((s) => s.audio).length;
  const voiceSections: { section: VoiceSection; questions: Question[] }[] = [
    { section: "understand", questions: draft.questions.filter((q) => q.kind === "comprehension") },
    { section: "match", questions: draft.questions.filter((q) => q.kind === "match") },
    { section: "words", questions: draft.questions.filter((q) => q.kind === "vocab") },
    { section: "opposite", questions: oppositeBoards(draft) },
    { section: "spell", questions: draft.questions.filter((q) => q.kind === "spell") },
  ];
  const clipIds = [...new Set(draft.sentences.flatMap((s) => s.audio ? [s.audio] : []))];
  const clipKey = clipIds.join(",");
  const totalBytes = clipIds.reduce((total, id) => total + (sizes[id] ?? 0), 0);
  const sizesReady = clipIds.every((id) => sizes[id] !== undefined);
  const selectedVoiceCharacter = VOICE_CHARACTERS.find((character) => character.id === voiceCharacter) ?? VOICE_CHARACTERS[0];

  const setSource = (next: VoiceSource) => {
    setSourceState(next);
    remember(VOICE_SOURCE_KEY, next);
  };
  const chooseOpenaiVoice = (id: string) => {
    setOpenaiVoiceIdState(id);
    remember(OPENAI_VOICE_KEY, id);
  };
  const chooseVoxVoice = (id: string) => {
    setVoxVoiceIdState(id);
    remember(VOX_VOICE_KEY, id);
  };
  const { sources, fields, notes, style: voxStyle, selected: chosenVox, enabled: usingVox, error: voxProblem } = useVoxReader(draft.language, {
    source, onSource: setSource, voiceId: voxVoiceId, onVoice: chooseVoxVoice, disabled: locked,
  });
  const usingOpenai = source === "openai";
  /** The name on the buttons: whoever is going to read. */
  const needsVoice = usingVox && !chosenVox;
  const readerName = usingVox ? (chosenVox?.name ?? SOURCE_NAME.vox) : usingOpenai ? openaiVoiceId : selectedVoiceCharacter.name;
  /**
   * One line read aloud, by whichever source is chosen. The rest of the step asks
   * this and does not care who answers. Koda Voice and ChatGPT give no word cues, so a line they read
   * highlights by word length as a hand-made recording does; Gemini's carry timings.
   */
  const generateLine = async (text: string, words: string[]): Promise<{ blob: Blob; cues: WordCue[] }> => {
    if (usingOpenai) return { blob: await openaiVoice(text, openaiVoiceId, draft.language), cues: [] };
    if (!usingVox) return geminiVoice(text, words, draft.language, voiceCharacter);
    if (!chosenVox) throw voxProblem ?? new Error(t("studio.voice.chooseVoxFirst"));
    return { blob: await voxVoice(text, chosenVox.id, voxStyle), cues: [] };
  };

  const chooseVoiceCharacter = (character: VoiceCharacterId) => {
    setVoiceCharacter(character);
    try {
      localStorage.setItem(VOICE_CHARACTER_KEY, character);
    } catch {
      /* Remembering an authoring preference is optional. */
    }
  };

  useEffect(() => {
    let live = true;
    void clipSizes(clipIds).then((got) => {
      if (live) setSizes((current) => ({ ...current, ...got }));
    });
    return () => { live = false; };
  }, [clipKey]);

  const attach = async (sid: string, blob: Blob, cues?: WordCue[]) => {
    const clip = await uploadClip(asStandardAudio(blob));
    if (!active.current) return;
    setSizes((current) => ({ ...current, [clip.id]: clip.bytes }));
    onEdit({
      ...draft,
      sentences: draft.sentences.map((s) =>
        s.id === sid ? { ...s, audio: clip.id, audioCues: cues?.length === s.words.length ? cues : undefined } : s,
      ),
    });
    return clip.id;
  };
  const run = async (key: string, job: () => Promise<unknown>) => {
    setBusy(key);
    setErr("");
    try {
      await job();
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("studio.error.generic"));
    } finally {
      setBusy(null);
    }
  };
  const recordSentence = (id: string) => run(`mic:${id}`, async () => {
    stop();
    await recorder.start(id, (blob) => {
      if (blob.size) setTake({ id, blob });
      else setErr(t("studio.voice.emptyTake"));
    });
    setTake(null);
  });
  const acceptTake = (id: string, blob: Blob) => run(`save:${id}`, async () => {
    await attach(id, blob);
    setTake(null);
    const next = draft.sentences.find((line) => !line.audio && line.id !== id);
    if (next) focusLine(next.id);
  });
  const attachQuestion = async (q: Question, section: VoiceSection, blob: Blob) => {
    const clip = await uploadClip(blob);
    if (active.current) onQuestionAudio(q, section, draft, clip.id);
  };
  const generateQuestion = async (q: Question, section: VoiceSection) => {
    const script = spokenQuestion(q, section, draft).join("\n").trim();
    if (script.length > 400) throw new Error(t("studio.voice.quizScriptTooLong"));
    const { blob } = await generateLine(script, tokenizeSentence(script, draft.language));
    if (active.current) await attachQuestion(q, section, blob);
  };
  const generateQuestionBatch = (section: VoiceSection, questions: Question[]) => {
    void run(`generate:${section}`, async () => {
      stop();
      const total = questions.length;
      let done = 0;
      setAiBatch({ section, done, total });
      for (const q of questions) {
        if (!active.current) return;
        try {
          await generateQuestion(q, section);
        } catch (error) {
          if (active.current) setAiBatch({ section, done, total, error: error instanceof Error ? error.message : t("studio.error.generic") });
          return;
        }
        if (active.current) setAiBatch({ section, done: ++done, total });
      }
    });
  };
  const allByAi = () =>
    run("all", async () => {
      let next = draft;
      for (const s of draft.sentences) {
        if (s.audio) continue;
        const generated = await generateLine(s.text, s.words);
        const clip = await uploadClip(generated.blob);
        setSizes((current) => ({ ...current, [clip.id]: clip.bytes }));
        next = {
          ...next,
          sentences: next.sentences.map((x) =>
            x.id === s.id
              ? { ...x, audio: clip.id, audioCues: generated.cues.length === x.words.length ? generated.cues : undefined }
              : x,
          ),
        };
        onEdit(next);
      }
    });

  const downloadRecording = (sentence: Draft["sentences"][number]) =>
    run(`download:${sentence.id}`, async () => {
      if (!sentence.audio) return;
      const url = await clipUrl(sentence.audio);
      if (!url) throw new Error(t("studio.voice.noDownload"));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug(draft.title || draft.id)}-${sentence.id}.m4a`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    });

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">
        {t("studio.voice.intro")}
      </p>
      {sources}
      {usingVox && (
        <fieldset className="min-w-0 space-y-3 rounded-2xl border border-line bg-surface p-3" disabled={locked}>
          <legend className="koda-admin-card-title px-1">{t("studio.voice.chooseNamed", { name: SOURCE_NAME.vox })}</legend>
          {fields && <div className="grid gap-3 sm:grid-cols-2">{fields}</div>}
          {notes}
        </fieldset>
      )}
      {usingOpenai && (
        <fieldset className="rounded-2xl border border-line bg-surface p-3">
          <legend className="koda-admin-card-title px-1">{t("studio.voice.chooseNamed", { name: "ChatGPT" })}</legend>
          <label className="grid gap-1.5">
            <span className="koda-admin-label px-1">{t("studio.voice.voice")}</span>
            <select value={openaiVoiceId} disabled={busy !== null} onChange={(e) => chooseOpenaiVoice(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink">
              {OPENAI_VOICES.map((v) => (
                <option key={v.id} value={v.id}>{v.id} — {t(`studio.voice.openaiTone.${v.id}`)}</option>
              ))}
            </select>
          </label>
          {draft.language === "km" && (
            <p className="mt-2 px-1 text-xs text-muted">{t("studio.voice.chatgptKhmer")}</p>
          )}
        </fieldset>
      )}
      <fieldset className={`rounded-2xl border border-line bg-surface p-3 ${usingVox || usingOpenai ? "hidden" : ""}`}>
        <legend className="koda-admin-card-title px-1">{t("studio.voice.chooseGemini")}</legend>
        <p className="koda-admin-label mb-3 px-1">{t("studio.voice.geminiNote")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {VOICE_CHARACTERS.map((character) => {
            const selected = character.id === voiceCharacter;
            return (
              <label
                key={character.id}
                className={`flex min-h-16 cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 transition-colors ${selected ? "border-[#534AB7] bg-[#F1EFFF] text-[#0E0B55]" : "border-line bg-surface text-ink hover:border-[#7C6DD8]"} ${busy !== null ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <input
                  type="radio"
                  name="gemini-reader"
                  value={character.id}
                  checked={selected}
                  disabled={busy !== null}
                  onChange={() => chooseVoiceCharacter(character.id)}
                  className="sr-only"
                />
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${selected ? "bg-[#534AB7] text-white" : "bg-surface-muted text-muted"}`} aria-hidden="true">
                  {character.initial}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{character.name}</span>
                  <span className="koda-admin-chip block text-muted">{t(`studio.voice.tone.${character.id}`)}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-surface-muted px-3 py-1 text-sm font-black text-ink">{t("studio.voice.recordedOf", { done: recorded, total: draft.sentences.length })}</span>
        {recorded > 0 && sizesReady && <span className="text-sm font-bold text-muted">{t("studio.voice.stored", { size: formatBytes(totalBytes) })}</span>}
        <span className="koda-admin-label text-muted" aria-live="polite">{t("studio.voice.pagesReady", { ready: readyPages, total: pages.length })}</span>
        {missingLine && <UIButton type="button" size="sm" variant="outline" disabled={locked} onClick={() => focusLine(missingLine.id)}>
          {t("studio.voice.nextMissing")}
        </UIButton>}
        <button type="button" className={quiet} disabled={locked || needsVoice || recorded === draft.sentences.length} onClick={() => void allByAi()}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {busy === "all" ? t("studio.voice.generating") : t("studio.voice.forTheRest", { name: readerName })}
        </button>
      </div>
      {err && <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">{err}</p>}
      <ol className="grid gap-2">
        {draft.sentences.map((s) => (
          <li key={s.id} id={`studio-sentence-${s.id}`} tabIndex={-1} className="flex focus:ring-2 focus:ring-current flex-wrap items-center gap-2 rounded-2xl border border-line px-3 py-2">
            <b className="w-8 font-mono text-xs text-muted">{s.id}</b>
            <span className={`min-w-40 flex-1 text-ink ${km ? `${KHMER} text-lg` : ""}`}>{s.text}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-black ${s.audio ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-surface-muted text-muted"}`}>{s.audio ? `${t("studio.voice.recorded")}${sizes[s.audio] !== undefined ? ` · ${formatBytes(sizes[s.audio])}` : ""}` : t("studio.voice.notRecorded")}</span>
            {s.audio && (
              <button type="button" className={quiet} aria-label={t("studio.voice.play", { line: s.id })} disabled={locked} onClick={() => void run(`play:${s.id}`, async () => {
                if (!await playBookRecording(s.audio!)) throw new Error(t("studio.voice.playFailed"));
              })}>
                <Play className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {s.audio && (
              <button type="button" className={quiet} disabled={locked} aria-label={t("studio.voice.download", { line: s.id })} title={t("studio.voice.downloadM4a")} onClick={() => void downloadRecording(s)}>
                <Download className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {canRecord && (recorder.recording === s.id ? (
              <>
                <RecordingTime />
                <button type="button" className={`${btn} bg-rose-600 text-white`} onClick={recorder.stop}>
                  <Square className="h-4 w-4" aria-hidden="true" />{t("studio.voice.stop")}
                </button>
              </>
            ) : (
              <button type="button" className={quiet} disabled={locked} aria-label={t("studio.voice.recordLine", { line: s.id })}
                onClick={() => void recordSentence(s.id)}>
                <Mic className="h-4 w-4" aria-hidden="true" />{s.audio ? t("studio.voice.reRecord") : t("studio.voice.record")}
              </button>
            ))}
            <button type="button" className={quiet} disabled={locked || needsVoice} aria-label={t("studio.voice.generateLine", { name: SOURCE_NAME[source], line: s.id })} onClick={() => void run(s.id, async () => {
              const generated = await generateLine(s.text, s.words);
              if (usingVox) setTake({ id: s.id, blob: generated.blob, vox: true });
              else await attach(s.id, generated.blob, generated.cues);
            })}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />{busy === s.id ? "…" : readerName}
            </button>
            {s.audio && (
              <button type="button" className={quiet} disabled={locked} aria-label={t("studio.voice.remove", { line: s.id })} onClick={() => onEdit({ ...draft, sentences: draft.sentences.map((x) => (x.id === s.id ? { ...x, audio: undefined, audioCues: undefined } : x)) })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {take?.id === s.id && (
              <div className="grid w-full gap-2 rounded-2xl bg-surface-muted p-3">
                <p className="koda-admin-label">{t("studio.voice.reviewTake", { line: s.id })}</p>
                <TakePreview blob={take.blob} label={s.text} />
                <div className="flex flex-wrap gap-2">
                  <UIButton type="button" size="sm" isLoading={busy === `save:${s.id}`} disabled={busy !== null} onClick={() => void acceptTake(s.id, take.blob)}>{t("studio.voice.useTake")}</UIButton>
                  {!take.vox && <UIButton type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => void recordSentence(s.id)}>{t("studio.voice.retryTake")}</UIButton>}
                  <UIButton type="button" size="sm" variant="ghost" disabled={busy !== null} onClick={() => { setTake(null); setErr(""); }}>{t("studio.voice.discardTake")}</UIButton>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!canRecord && <p className="text-xs text-muted">{t("studio.voice.cannotRecord")}</p>}
      {voiceSections.filter(({ questions }) => questions.length).map(({ section, questions }) => {
        const missing = questions.filter((q) => !q.audio);
        const queued = missing.length ? missing : questions;
        const sectionBusy = busy === `generate:${section}`;
        const blocked = locked || !!batchQuestion;
        const ready = questions.every((q) => questionVoiceReady(q, section, draft));
        return (
          <section key={section} aria-labelledby={`studio-voice-section-${section}`} className="grid gap-2 rounded-2xl border border-line bg-surface p-3">
            <h3 id={`studio-voice-section-${section}`} className="koda-admin-card-title text-ink">{t(`studio.voice.${section}Title`)}</h3>
            <p className="text-sm text-muted">{t(`studio.voice.${section}Intro`)}</p>
            <div className="flex flex-wrap items-center gap-2">
              <UIButton type="button" size="sm" variant="secondary" icon={<Sparkles aria-hidden="true" />} isLoading={sectionBusy}
                disabled={blocked || needsVoice || !ready} onClick={() => generateQuestionBatch(section, queued)}>
                {sectionBusy && aiBatch?.section === section
                  ? t("studio.voice.aiQuestionProgress", { done: aiBatch.done, total: aiBatch.total })
                  : t(missing.length ? "studio.voice.generateMissingQuestions" : "studio.voice.regenerateQuestions", { name: readerName })}
              </UIButton>
              {canRecord && (batchQuestion && batch?.section === section ? (
                <UIButton type="button" size="sm" variant="outline" disabled={locked}
                  onClick={() => setBatch(null)}>{t("studio.voice.endQuestionBatch")}</UIButton>
              ) : (
                <UIButton type="button" size="sm" variant="outline" icon={<Mic aria-hidden="true" />}
                  disabled={blocked || !ready}
                  onClick={() => setBatch({ section, pending: questions.map((q) => voiceKey(section, q.id)), total: questions.length })}>
                  {t("studio.voice.recordQuestionsWithMic")}
                </UIButton>
              ))}
              {batch?.section === section && (
                <p role="status" className="text-sm text-muted">
                  {batchQuestion
                    ? t("studio.voice.questionBatchProgress", { n: batch.total - batch.pending.length + 1, total: batch.total })
                    : t("studio.voice.questionBatchDone")}
                </p>
              )}
            </div>
            {!ready && <p className="text-sm text-muted">{t("studio.voice.finishQuestions")}</p>}
            {aiBatch?.section === section && aiBatch.error && (
              <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
                {t("studio.voice.aiQuestionError", { done: aiBatch.done, total: aiBatch.total, reason: aiBatch.error })}
              </p>
            )}
            {aiBatch?.section === section && aiBatch.done === aiBatch.total && (
              <p role="status" className="text-sm text-muted">{t("studio.voice.questionBatchDone")}</p>
            )}
            <ol className="grid gap-2">
              {questions.map((q, i) => {
                const id = voiceKey(section, q.id);
                const key = `question:${id}`;
                const line = String(i + 1);
                const unavailable = !questionVoiceReady(q, section, draft) || locked || (!!batchQuestion && batchQuestion !== id);
                const [prompt, ...lines] = spokenQuestion(q, section, draft);
                return (
                  <li key={id} id={`studio-voice-${id}`} tabIndex={-1}
                    className={`grid gap-2 rounded-2xl border p-3 focus-visible:outline-2 focus-visible:outline-indigo-600 ${focusQuestion === id ? "border-indigo-400" : "border-line"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p lang={draft.language} className={`min-w-0 flex-1 text-ink ${km ? KHMER : ""}`}>{prompt || t("studio.voice.finishQuestion")}</p>
                      <UIBadge variant={q.audio ? "success" : "neutral"}>{t(q.audio ? "studio.voice.recorded" : "studio.voice.notRecorded")}</UIBadge>
                    </div>
                    {lines.length > 0 && <p lang={draft.language} className={`whitespace-pre-line text-sm text-muted ${km ? KHMER : ""}`}>{lines.join("\n")}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                      {q.audio && (
                        <UIButton type="button" size="sm" variant="outline" icon={<Play aria-hidden="true" />} aria-label={t("studio.voice.playQuestion", { line })} disabled={locked}
                          onClick={() => void run(key, async () => {
                            if (!await playBookRecording(q.audio!)) throw new Error(t("reader.cannotPlay"));
                          })}>
                          {t("studio.voice.playQuestion", { line })}
                        </UIButton>
                      )}
                      {canRecord && (recorder.recording === key ? (
                        <UIButton type="button" size="sm" icon={<Square aria-hidden="true" />} onClick={recorder.stop}>{t("studio.voice.stop")}</UIButton>
                      ) : (
                        <UIButton type="button" size="sm" variant="outline" icon={<Mic aria-hidden="true" />} aria-label={t("studio.voice.recordQuestion", { line })} disabled={unavailable}
                          onClick={() => void run(key, () => {
                            stop();
                            return recorder.start(key, (blob) => void run(key, async () => {
                              await attachQuestion(q, section, blob);
                              setBatch((current) => current?.pending[0] === id
                                ? { ...current, pending: current.pending.slice(1) }
                                : current);
                            }));
                          })}>
                          {t(q.audio ? "studio.voice.reRecord" : "studio.voice.record")}
                        </UIButton>
                      ))}
                      <UIButton type="button" size="sm" variant="outline" icon={<Sparkles aria-hidden="true" />} aria-label={t("studio.voice.generateQuestion", { name: SOURCE_NAME[source], line })} disabled={unavailable || needsVoice || !!batchQuestion}
                        onClick={() => void run(key, () => generateQuestion(q, section))}>
                        {readerName}
                      </UIButton>
                      {q.audio && (
                        <UIButton type="button" size="icon" variant="ghost" icon={<Trash2 aria-hidden="true" />} aria-label={t("studio.voice.removeQuestion", { line })} disabled={unavailable || !!batchQuestion}
                          onClick={() => { stop(); onQuestionAudio(q, section, draft, undefined); }} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      {/* Sentences are for reading the story aloud; these are for a child who
          stops at one word. Both, not either — see WordVoicePanel. */}
      <WordVoicePanel
        disabled={busy !== null || recorder.recording !== null || !!take}
        onBusy={setWordBusy}
        draft={draft}
        onEdit={onEdit}
        generatorName={readerName}
        generate={needsVoice ? undefined : async (word) => (await generateLine(word, [word])).blob}
      />
    </div>
  );
}
