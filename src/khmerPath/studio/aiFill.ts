/**
 * What AI can fill in a stop, and how it lands in the draft.
 *
 * Voices: every text, sound and help meaning a stop shows with no recording.
 * Text and sounds are read in the course's language, a meaning in its own help
 * language. Pictures: every word the stop shows with no picture, made from the
 * word and its meaning. Anything AI makes turns that item's OK off: a reader
 * listens to it or looks at it before it goes live.
 */

import { cropToShape, generateBookImage } from "../../library/imageGenerationApi";
import { uploadAiPicture } from "../../library/photos";
import { defaultSteps, type HelpText, type PathWord, type StepKind, type StopDraft } from "../content";

/** One word or sentence in a stop. */
export type ItemRef = { list: "words" | "build" | "sentences" | "meetMore"; i: number } | { list: "meet" };
/** The meeting's key words: its main one, then its others. */
export const isMeetRef = (ref: ItemRef) => ref.list === "meet" || ref.list === "meetMore";
/** Where a recording goes: an item's text, an item's meaning in one help language, or a sound. */
export type VoiceSpot = { kind: "text"; ref: ItemRef } | { kind: "help"; ref: ItemRef; lang: string } | { kind: "sound"; s: string };

export const isCheck = (id: string) => id.startsWith("check-");
export const stepsOf = (draft: StopDraft, stopId: string): StepKind[] => (draft.steps?.length ? draft.steps : defaultSteps(isCheck(stopId)));

type Item = { text: string; help: PathWord["help"]; audio?: string | null; picture?: string | null };

/** The items the Studio shows for this stop's steps, in the order it shows them. */
function shownItems(draft: StopDraft, stopId: string): { ref: ItemRef; item: Item }[] {
  const steps = stepsOf(draft, stopId);
  const has = (s: StepKind) => steps.includes(s);
  const check = isCheck(stopId);
  return [
    ...(has("meet") && draft.meet?.word ? [{ ref: { list: "meet" } as ItemRef, item: draft.meet.word }] : []),
    ...(has("meet") ? (draft.meet?.more ?? []).map((item, i) => ({ ref: { list: "meetMore", i } as ItemRef, item })) : []),
    ...(!check && (has("find") || has("read") || has("spell")) ? draft.words.map((item, i) => ({ ref: { list: "words", i } as ItemRef, item })) : []),
    ...(has("sentence") ? draft.sentences.map((item, i) => ({ ref: { list: "sentences", i } as ItemRef, item })) : []),
    ...(check && has("spell") ? draft.build.map((item, i) => ({ ref: { list: "build", i } as ItemRef, item })) : []),
  ];
}

export interface MissingVoice {
  spot: VoiceSpot;
  text: string;
  language: string;
}

/** Everything in the stop that has words to read and no recording yet. */
export function missingVoices(draft: StopDraft, stopId: string, language: string, helpLangs: readonly string[]): MissingVoice[] {
  const steps = stepsOf(draft, stopId);
  const sounds: MissingVoice[] =
    steps.includes("read") && !isCheck(stopId) ? draft.sounds.filter((s) => !draft.soundAudio?.[s]).map((s) => ({ spot: { kind: "sound", s }, text: s, language })) : [];
  const voicesOf = ({ ref, item }: { ref: ItemRef; item: Item }): MissingVoice[] => [
    ...(item.text && !item.audio ? [{ spot: { kind: "text", ref } as VoiceSpot, text: item.text, language }] : []),
    ...helpLangs.flatMap((lang) => {
      const h = item.help?.[lang];
      return h?.meaning && !h.audio ? [{ spot: { kind: "help", ref, lang } as VoiceSpot, text: h.meaning, language: lang }] : [];
    }),
  ];
  // The meeting's word first, then the sounds, then the rest: the order the Studio shows them.
  const shown = shownItems(draft, stopId);
  return [...shown.filter((x) => isMeetRef(x.ref)).flatMap(voicesOf), ...sounds, ...shown.filter((x) => !isMeetRef(x.ref)).flatMap(voicesOf)];
}

function patchItem(draft: StopDraft, ref: ItemRef, fn: <T extends Item>(item: T) => T, ai: boolean): StopDraft {
  const ok = (was: boolean) => (ai ? false : was);
  if (ref.list === "meet") return draft.meet?.word ? { ...draft, meet: { ...draft.meet, word: fn(draft.meet.word), ok: ok(draft.meet.ok) } } : draft;
  if (ref.list === "meetMore") return draft.meet ? { ...draft, meet: { ...draft.meet, more: (draft.meet.more ?? []).map((w, j) => (j === ref.i ? fn(w) : w)), ok: ok(draft.meet.ok) } } : draft;
  if (ref.list === "sentences") return { ...draft, sentences: draft.sentences.map((x, j) => (j === ref.i ? { ...fn(x), ok: ok(x.ok) } : x)) };
  const list = ref.list;
  return { ...draft, [list]: draft[list].map((w, j) => (j === ref.i ? { ...fn(w), ok: ok(w.ok) } : w)) };
}

/** Put a recording in its spot. A recording someone made keeps the item's OK (the text is what was checked); one AI made does not. */
export function withAudio(draft: StopDraft, spot: VoiceSpot, audio: string | null, ai = false): StopDraft {
  if (spot.kind === "sound") {
    const soundAudio = { ...(draft.soundAudio ?? {}) };
    if (audio) soundAudio[spot.s] = audio;
    else delete soundAudio[spot.s];
    return { ...draft, soundAudio, soundsOk: ai ? false : draft.soundsOk };
  }
  if (spot.kind === "text") return patchItem(draft, spot.ref, (item) => ({ ...item, audio }), ai);
  const lang = spot.lang;
  return patchItem(
    draft,
    spot.ref,
    (item) => {
      const one: HelpText = { ...(item.help?.[lang] ?? {}), audio };
      if (!audio) delete one.audio;
      return { ...item, help: { ...item.help, [lang]: one } };
    },
    ai,
  );
}

/** Words the stop shows with text and no picture. */
export const missingPictures = (draft: StopDraft, stopId: string, helpLangs: readonly string[]): { ref: ItemRef; prompt: string }[] =>
  shownItems(draft, stopId)
    .filter(({ ref, item }) => ref.list !== "sentences" && item.text && !item.picture)
    .map(({ ref, item }) => ({ ref, prompt: picturePrompt(item, helpLangs) }));

/** What to ask AI to draw: the word, with its meaning in the first help language when it has one. */
export const picturePrompt = (item: { text: string; help: PathWord["help"] }, helpLangs: readonly string[]): string => {
  const meaning = helpLangs.map((l) => item.help?.[l]?.meaning).find(Boolean);
  return meaning ? `${item.text} (${meaning})` : item.text;
};

export const withPicture = (draft: StopDraft, ref: ItemRef, picture: string): StopDraft => patchItem(draft, ref, (item) => ({ ...item, picture }), true);

export type PictureProvider = "gemini" | "openai";
export type PictureLook = "flat" | "painted" | "3d";

/** A simple picture for a child's word card, made and cropped to shape: a preview, not kept yet. */
export async function previewPicture(prompt: string, provider: PictureProvider = "gemini", look: PictureLook = "flat"): Promise<Blob> {
  const ask = `${prompt}. One clear object on a plain light background, for a young child's word card. No text or letters.`;
  return cropToShape(await generateBookImage(ask, "portrait", provider, look), "portrait");
}

/** Keep a made picture in the library, labelled with what was asked. Returns its photo key. */
export const keepPicture = (picture: Blob, prompt: string): Promise<string> => uploadAiPicture(picture, prompt);

/** Make and keep in one go (filling a stop's missing pictures). */
export const makePicture = async (prompt: string): Promise<string> => keepPicture(await previewPicture(prompt), prompt);
