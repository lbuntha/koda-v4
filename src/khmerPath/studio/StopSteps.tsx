/**
 * One stop in the Language Studio, as steps — the Library Studio's flow:
 *
 *   ① Content → ② Help → ③ Pictures → ④ Voice → ⑤ Preview → ⑥ Publish
 *
 * Content is what the course's language says (words, sentences, tiles, the
 * stop's title and symbol), checked item by item with its OK switch. Help is
 * the same items for learners of each help language. Pictures and Voice can be
 * made by hand or with AI; anything AI made turns its item's OK off. Preview
 * shows the stop as a child sees it, without recording any progress. Publish
 * lists what still stands in the way, and only the owner publishes.
 */

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ImagePlus, Plus, Save, Send, Sparkles, Trash2, Undo2, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UIStepper, UITextarea, UIToggle } from "../../components/ui";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { PicturePicker } from "./PicturePicker";
import { ClipControls, geminiClip, speak, useCourseSettings } from "./ClipControls";
import { languageName } from "../languages";
import { letterById } from "../letters";
import { STEPS, checkedCount, emptyDraft, parseTiles, tilesText, type Help, type HelpText, type PathMeet, type PathSentence, type PathWord, type StepKind, type StopDraft } from "../content";
import { normalizeDraft, splitTiles } from "../items";
import { isCheck, makePicture, missingPictures, missingVoices, picturePrompt, stepsOf, withAudio, withPicture, type ItemRef, type VoiceSpot } from "./aiFill";
import { PathStudioAPI, type StudioStop } from "./studioApi";
import { DraftPath, type DraftPool } from "./draftCourse";
import { StudioCache, cacheKeys } from "./studioCache";
import { PracticeCheck } from "./PracticeCheck";
import { lookalikeGroups } from "../course";
import { publishWarnings } from "./publishWarnings";
import { suggest } from "./aiSuggest";
import { canSpeakAny } from "../../library/voice";

type Word = PathWord & { ok: boolean };
type Sentence = PathSentence & { ok: boolean };
type Meet = PathMeet & { ok: boolean };

export const FIELD = "block text-xs font-bold text-muted";

/** A new text means a new reading: a recording of the old one no longer fits. */
/** Other key words a meeting may have besides its main one (the server allows as many). */
const MAX_MEET_MORE = 4;

const dropStaleAudio = <T extends { text: string; audio?: string | null }>(item: T, patch: Partial<T>): Partial<T> => ("text" in patch && patch.text !== item.text ? { ...patch, audio: null } : patch);

const FLOW = ["content", "help", "pictures", "voice", "preview", "publish"] as const;
type Flow = (typeof FLOW)[number];

export const StopEditor: React.FC<{
  course: string;
  stopId: string;
  title: string;
  row: StudioStop | undefined;
  problems: string[] | undefined;
  canPublish: boolean;
  onBack(): void;
  onChanged(): Promise<void>;
  /** The symbols taught before this stop (earlier units and stops), for AI suggestions. */
  taughtBefore?(): Promise<string[]>;
}> = ({ course, stopId, title, row, problems, canPublish, onBack, onChanged, taughtBefore }) => {
  const { t, language: uiLang } = useT();
  const { language, help: helpLangs, tiles: tileRule, classes, lookalikes, teams } = useCourseSettings();
  const [draft, setDraft] = useState<StopDraft>(() => normalizeDraft({ ...emptyDraft(), ...(row?.draft ?? {}) }));
  const [step, setStep] = useState(0);
  const [previewed, setPreviewed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [voicing, setVoicing] = useState<{ done: number; total: number } | null>(null);
  const [picturing, setPicturing] = useState<{ done: number; total: number } | null>(null);
  const [soundsText, setSoundsText] = useState(() => (row?.draft.sounds ?? []).join(" "));
  const [suggesting, setSuggesting] = useState<"words" | "sentences" | null>(null);

  const change = (next: StopDraft) => {
    setDraft(next);
    setDirty(true);
    setMessage(null);
  };
  /** Editing an item means it has to be checked again. */
  const editWord = (list: "words" | "build", i: number, patch: Partial<Word>) =>
    change({ ...draft, [list]: draft[list].map((w, j) => (j === i ? { ...w, ...dropStaleAudio(w, patch), ok: "ok" in patch ? Boolean(patch.ok) : false } : w)) });
  const editSentence = (i: number, patch: Partial<Sentence>) =>
    change({ ...draft, sentences: draft.sentences.map((s, j) => (j === i ? { ...s, ...dropStaleAudio(s, patch), ok: "ok" in patch ? Boolean(patch.ok) : false } : s)) });
  /** Meeting the letter is one item: any change turns its OK off. */
  const meet: Meet = draft.meet ?? { help: {}, word: null, ok: false };
  const editMeet = (patch: Partial<Meet>) => change({ ...draft, meet: { ...meet, ...patch, ok: "ok" in patch ? Boolean(patch.ok) : false } });
  const editMeetWord = (patch: Partial<PathWord>) => {
    const word: PathWord = meet.word ?? { text: "", help: {}, picture: null, tiles: [] };
    editMeet({ word: { ...word, ...dropStaleAudio(word, patch) } });
  };
  /** The meeting's other key words: a child is shown one of all of them. */
  const more = meet.more ?? [];
  const editMeetMore = (i: number, patch: Partial<PathWord>) => editMeet({ more: more.map((w, j) => (j === i ? { ...w, ...dropStaleAudio(w, patch) } : w)) });
  /** The stop's own name, symbol and kind: not items a reader marks OK. */
  const editHead = (patch: Pick<StopDraft, "title" | "symbol" | "kind">) => change({ ...draft, ...patch });
  const titleLangs = [...new Set([language, ...helpLangs])];
  /** The name learners read for an item: the first help language's meaning, else its text. */
  const meaningOf = (item: { text: string; help: Help }) => (helpLangs[0] && item.help[helpLangs[0]]?.meaning) || item.text;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      setDirty(false);
      await onChanged();
      setMessage({ tone: "success", text: done });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  /** AI drafts words or sentences that use the letters taught so far; each arrives with its OK off for a reader to check. */
  const suggestInto = async (list: "words" | "build" | "sentences") => {
    const kind = list === "sentences" ? "sentences" : "words";
    setSuggesting(kind);
    setMessage(null);
    try {
      const before = (await taughtBefore?.()) ?? [];
      const taught = [...before, draft.symbol ?? "", letterById(stopId)?.letter ?? ""].filter(Boolean);
      const have = (list === "sentences" ? draft.sentences : draft[list]).map((x) => x.text);
      const input = { language, help: helpLangs, taught, have, count: kind === "words" ? 6 : 4 };
      if (kind === "words") {
        const words = await suggest("words", input);
        const l = list as "words" | "build";
        change({ ...draft, [l]: [...draft[l], ...words.map((w) => ({ ...w, tiles: splitTiles(w.text, tileRule, teams) }))] });
      } else {
        const sentences = await suggest("sentences", input);
        change({ ...draft, sentences: [...draft.sentences, ...sentences.map((x) => ({ ...x, pictures: [] }))] });
      }
    } catch (e) {
      // AI's own reason (no key, switched off, no words with these letters), not a blanket "try again".
      setMessage({ tone: "error", text: e instanceof Error && e.message ? e.message : messageOf(e) });
    } finally {
      setSuggesting(null);
    }
  };

  // An extra key word left empty is not kept.
  const save = () =>
    act(() => PathStudioAPI.saveStop(course, stopId, draft.meet?.more ? { ...draft, meet: { ...draft.meet, more: draft.meet.more.filter((w) => w.text.trim()) } } : draft), t("khmerPathStudio.saved"));
  const publish = () => act(() => PathStudioAPI.publishStop(course, stopId), t("khmerPathStudio.published"));
  const unpublish = () => act(() => PathStudioAPI.unpublishStop(course, stopId), t("khmerPathStudio.unpublished"));

  // The steps chosen here, else the stop's default; what the editor shows follows them.
  const steps = stepsOf(draft, stopId);
  const has = (s: StepKind) => steps.includes(s);
  const check = isCheck(stopId);
  const showMeet = has("meet");
  const showSounds = !check && has("read");
  const showWords = !check && (has("find") || has("read") || has("spell"));
  const showSentences = has("sentence");
  const showBuild = check && has("spell");
  const toggleStep = (s: StepKind) => change({ ...draft, steps: STEPS.filter((x) => (x === s ? !has(x) : has(x))) });

  /** A recording someone made keeps the item's OK (the text is what was checked); one Gemini made turns it off. */
  const setAudio = (spot: VoiceSpot, audio: string | null, ai = false) => {
    setDraft((d) => withAudio(d, spot, audio, ai));
    setDirty(true);
    setMessage(null);
  };
  const unvoiced = missingVoices(draft, stopId, language, helpLangs);
  const unpictured = missingPictures(draft, stopId, helpLangs);
  const voiceMissing = async () => {
    const todo = unvoiced;
    setVoicing({ done: 0, total: todo.length });
    try {
      for (const [n, item] of todo.entries()) {
        setAudio(item.spot, await geminiClip(item.text, item.language), true);
        setVoicing({ done: n + 1, total: todo.length });
      }
      setMessage({ tone: "success", text: t("khmerPathStudio.voice.madeAll", { n: String(todo.length) }) });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setVoicing(null);
    }
  };
  const picturesMissing = async () => {
    const todo = unpictured;
    setPicturing({ done: 0, total: todo.length });
    try {
      for (const [n, item] of todo.entries()) {
        const picture = await makePicture(item.prompt);
        setDraft((d) => withPicture(d, item.ref, picture));
        setDirty(true);
        setPicturing({ done: n + 1, total: todo.length });
      }
      setMessage({ tone: "success", text: t("khmerPathStudio.aiPicture.madeAll", { n: String(todo.length) }) });
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setPicturing(null);
    }
  };

  const { ok, total } = checkedCount(draft);
  /** After reading the whole stop: every item OK at once (then Save). */
  const markAllOk = () =>
    change({
      ...draft,
      soundsOk: draft.sounds.length > 0 || draft.soundsOk,
      words: draft.words.map((w) => ({ ...w, ok: true })),
      build: draft.build.map((w) => ({ ...w, ok: true })),
      sentences: draft.sentences.map((x) => ({ ...x, ok: true })),
      meet: draft.meet ? { ...draft.meet, ok: true } : draft.meet,
    });
  const blockers = dirty ? [t("khmerPathStudio.saveFirst")] : (problems ?? (row ? [] : [t("khmerPathStudio.status.empty")]));
  // The letters taught up to this stop, once, for the Publish step's "check" list.
  const [taught, setTaught] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    void taughtBefore?.()
      .then((before) => live && setTaught([...before, draft.symbol ?? "", letterById(stopId)?.letter ?? ""].filter(Boolean)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // Once per stop: the letters before it do not change while it is open.
  }, [stopId]);
  const warnings = publishWarnings(draft, taught, language === "km" ? (helpLangs[0] ?? null) : null);

  /** Every word or sentence the stop shows, with where it lives, in the order the Studio shows them. */
  const items: { ref: ItemRef; item: PathWord | PathSentence }[] = [
    ...(showMeet && meet.word ? [{ ref: { list: "meet" } as ItemRef, item: meet.word }] : []),
    ...(showMeet ? more.map((item, i) => ({ ref: { list: "meetMore", i } as ItemRef, item })) : []),
    ...(showWords ? draft.words.map((item, i) => ({ ref: { list: "words", i } as ItemRef, item })) : []),
    ...(showSentences ? draft.sentences.map((item, i) => ({ ref: { list: "sentences", i } as ItemRef, item })) : []),
    ...(showBuild ? draft.build.map((item, i) => ({ ref: { list: "build", i } as ItemRef, item })) : []),
  ];
  const editHelp = (ref: ItemRef, help: Help) =>
    ref.list === "meet" ? editMeetWord({ help }) : ref.list === "meetMore" ? editMeetMore(ref.i, { help }) : ref.list === "sentences" ? editSentence(ref.i, { help }) : editWord(ref.list, ref.i, { help });
  const editPicture = (ref: ItemRef, picture: string | null) =>
    ref.list === "meet" ? editMeetWord({ picture }) : ref.list === "meetMore" ? editMeetMore(ref.i, { picture }) : ref.list === "sentences" ? undefined : editWord(ref.list, ref.i, { picture });

  const hearButton = (text: string, audio: string | null | undefined, lang = language) => (
    <button
      type="button"
      aria-label={t("khmerPathStudio.hear", { text })}
      onClick={() => void speak(text, lang, audio ?? undefined)}
      disabled={!text}
      className={`${themeSystem.button("ghost", "icon")} ${audio ? "text-emerald-600" : ""}`}
    >
      <Volume2 className="h-5 w-5" aria-hidden />
    </button>
  );
  const itemText = (text: string) => (
    <span lang={language} className="min-w-16 text-2xl font-bold text-ink">
      {text || "…"}
    </span>
  );

  /* ---------------------------------------------------------------- ① content */

  const wordRows = (list: "words" | "build") => (
    <div className="space-y-3">
      {draft[list].map((w, i) => (
        <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{languageName(language)}</span>
              <UIInput lang={language} value={w.text} onChange={(e) => editWord(list, i, { text: e.target.value })} className="text-xl" />
            </label>
            {hearButton(w.text, w.audio)}
            <label className="min-w-32 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.tiles")}</span>
              <UIInput
                key={w.tiles.join("|")}
                lang={language}
                defaultValue={tilesText(w.tiles)}
                onBlur={(e) => {
                  const tiles = parseTiles(e.target.value);
                  if (tiles.join("|") !== w.tiles.join("|")) editWord(list, i, { tiles });
                }}
              />
            </label>
            {tileRule !== "typed" ? (
              <UIButton size="sm" variant="ghost" aria-label={t("khmerPathStudio.splitFor", { text: w.text })} disabled={!w.text} onClick={() => editWord(list, i, { tiles: splitTiles(w.text, tileRule, teams) })}>
                {t("khmerPathStudio.split")}
              </UIButton>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <OkSwitch ok={w.ok} onChange={() => editWord(list, i, { ok: !w.ok })} what={w.text} />
            <UIButton size="sm" variant="ghost" icon={<Trash2 />} onClick={() => change({ ...draft, [list]: draft[list].filter((_, j) => j !== i) })}>
              {t("khmerPathStudio.remove")}
            </UIButton>
          </div>
          {w.tiles.length > 0 && w.tiles.join("") !== w.text ? <p className="text-sm font-bold text-rose-600">{t("khmerPathStudio.tilesWrong")}</p> : null}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <UIButton size="sm" variant="secondary" icon={<Plus />} onClick={() => change({ ...draft, [list]: [...draft[list], { text: "", help: {}, picture: null, tiles: [], ok: false }] })}>
          {t("khmerPathStudio.addWord")}
        </UIButton>
        <UIButton size="sm" variant="ghost" icon={<Sparkles />} disabled={busy || suggesting !== null} onClick={() => void suggestInto(list)}>
          {suggesting === "words" ? t("khmerPathStudio.suggest.working") : t("khmerPathStudio.suggest.words")}
        </UIButton>
      </div>
    </div>
  );

  const content = (
    <>
      <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.stop.title")}>
        <div className="flex flex-wrap items-end gap-3">
          {titleLangs.map((code) => (
            <label key={code} className="min-w-40 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.course.titleIn", { language: languageName(code) })}</span>
              <UIInput
                lang={code}
                value={draft.title?.[code] ?? ""}
                onChange={(e) => {
                  const next = { ...(draft.title ?? {}), [code]: e.target.value };
                  if (!e.target.value) delete next[code];
                  editHead({ title: next });
                }}
              />
            </label>
          ))}
          {check ? null : (
            <label className="w-32">
              <span className={FIELD}>{t("khmerPathStudio.meet.symbol")}</span>
              <UIInput lang={language} value={draft.symbol ?? ""} placeholder={letterById(stopId)?.letter} onChange={(e) => editHead({ symbol: e.target.value })} className="text-xl" />
            </label>
          )}
          {check || classes.length === 0 ? null : (
            <label className="w-44">
              <span className={FIELD}>{t("khmerPathStudio.stop.kind")}</span>
              <select value={draft.kind ?? ""} onChange={(e) => editHead({ kind: e.target.value })} className="block h-11 w-full rounded-xl border-2 border-line bg-surface px-3 text-ink">
                <option value="">—</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name[uiLang] || (helpLangs[0] && c.name[helpLangs[0]]) || Object.values(c.name).find(Boolean) || c.id}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {check ? null : <p className="text-sm text-muted">{t("khmerPathStudio.stop.symbolHelp")}</p>}
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.steps.title")}>
        <h4 className="font-black text-ink">{t("khmerPathStudio.steps.title")}</h4>
        <p className="text-sm text-muted">{t("khmerPathStudio.steps.help")}</p>
        <div className="flex flex-wrap gap-2">
          {STEPS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={has(s)}
              onClick={() => toggleStep(s)}
              className={`rounded-xl border-2 px-3 py-1.5 text-sm font-black ${has(s) ? "border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "border-line text-muted"}`}
            >
              {t(`khmerPathStudio.steps.${s}`)}
            </button>
          ))}
        </div>
      </section>

      {showMeet ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.meet.title")}>
          <h4 className="font-black text-ink">{t("khmerPathStudio.meet.title")}</h4>
          <p className="text-sm text-muted">{t("khmerPathStudio.meet.help")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.word")}</span>
              <UIInput lang={language} value={meet.word?.text ?? ""} onChange={(e) => editMeetWord({ text: e.target.value })} className="text-xl" />
            </label>
            {hearButton(meet.word?.text ?? "", meet.word?.audio)}
            <OkSwitch ok={meet.ok} onChange={() => editMeet({ ok: !meet.ok })} what={t("khmerPathStudio.meet.title")} />
          </div>
          {more.map((w, i) => (
            <div key={i} className="flex flex-wrap items-end gap-3">
              <label className="min-w-24 flex-1">
                <span className={FIELD}>{t("khmerPathStudio.meet.moreWord", { n: String(i + 2) })}</span>
                <UIInput lang={language} value={w.text} onChange={(e) => editMeetMore(i, { text: e.target.value })} className="text-xl" />
              </label>
              {hearButton(w.text, w.audio)}
              <UIButton size="sm" variant="ghost" icon={<Trash2 />} onClick={() => editMeet({ more: more.filter((_, j) => j !== i) })}>
                {t("khmerPathStudio.remove")}
              </UIButton>
            </div>
          ))}
          {meet.word?.text && more.length < MAX_MEET_MORE ? (
            <div className="space-y-1">
              <UIButton size="sm" variant="secondary" icon={<Plus />} onClick={() => editMeet({ more: [...more, { text: "", help: {}, picture: null, tiles: [] }] })}>
                {t("khmerPathStudio.meet.addMore")}
              </UIButton>
              <p className="text-xs text-muted">{t("khmerPathStudio.meet.moreHelp")}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      {showSounds ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")}>
          <h4 className="font-black text-ink">{t("khmerPathStudio.sounds")}</h4>
          <p className="text-sm text-muted">{t("khmerPathStudio.soundsHelp")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.sounds")}</span>
              <UIInput
                lang={language}
                value={soundsText}
                onChange={(e) => {
                  setSoundsText(e.target.value);
                  change({ ...draft, sounds: parseTiles(e.target.value), soundsOk: false });
                }}
                className="text-xl"
              />
            </label>
            <OkSwitch ok={draft.soundsOk} onChange={() => change({ ...draft, soundsOk: !draft.soundsOk })} what={t("khmerPathStudio.sounds")} />
          </div>
        </section>
      ) : null}

      {showWords ? (
        <section className="space-y-3">
          <h4 className="font-black text-ink">{t("khmerPathStudio.words")}</h4>
          {wordRows("words")}
        </section>
      ) : null}

      {showSentences ? (
        <section className="space-y-3">
          <h4 className="font-black text-ink">{t("khmerPathStudio.sentences")}</h4>
          {draft.sentences.map((s, i) => (
            <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-48 flex-[2]">
                  <span className={FIELD}>{languageName(language)}</span>
                  <UIInput lang={language} value={s.text} onChange={(e) => editSentence(i, { text: e.target.value })} className="text-xl" />
                </label>
                {hearButton(s.text, s.audio)}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-48 flex-[2]">
                  <span className={FIELD}>{t("khmerPathStudio.question")}</span>
                  <UIInput value={s.question} onChange={(e) => editSentence(i, { question: e.target.value })} />
                </label>
                <label className="min-w-32 flex-1">
                  <span className={FIELD}>{t("khmerPathStudio.choices")}</span>
                  <UIInput
                    lang={language}
                    defaultValue={s.choices.join(" · ")}
                    onBlur={(e) => {
                      const choices = parseTiles(e.target.value);
                      if (choices.join("|") !== s.choices.join("|")) editSentence(i, { choices, answer: choices.includes(s.answer) ? s.answer : "" });
                    }}
                  />
                </label>
                <label className="min-w-24">
                  <span className={FIELD}>{t("khmerPathStudio.answer")}</span>
                  <select lang={language} value={s.answer} onChange={(e) => editSentence(i, { answer: e.target.value })} className="block h-11 rounded-xl border-2 border-line bg-surface px-3 text-lg text-ink">
                    <option value="">—</option>
                    {s.choices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <OkSwitch ok={s.ok} onChange={() => editSentence(i, { ok: !s.ok })} what={s.text} />
                <UIButton size="sm" variant="ghost" icon={<Trash2 />} onClick={() => change({ ...draft, sentences: draft.sentences.filter((_, j) => j !== i) })}>
                  {t("khmerPathStudio.remove")}
                </UIButton>
              </div>
            </div>
          ))}
          <UIButton
            size="sm"
            variant="secondary"
            icon={<Plus />}
            onClick={() => change({ ...draft, sentences: [...draft.sentences, { text: "", help: {}, question: "", choices: [], answer: "", pictures: [], ok: false }] })}
          >
            {t("khmerPathStudio.addSentence")}
          </UIButton>
          <UIButton size="sm" variant="ghost" icon={<Sparkles />} disabled={busy || suggesting !== null} onClick={() => void suggestInto("sentences")}>
            {suggesting === "sentences" ? t("khmerPathStudio.suggest.working") : t("khmerPathStudio.suggest.sentences")}
          </UIButton>
        </section>
      ) : null}

      {showBuild ? (
        <section className="space-y-3">
          <h4 className="font-black text-ink">{t("khmerPathStudio.build")}</h4>
          {wordRows("build")}
        </section>
      ) : null}

      <section className={themeSystem.card("default", "space-y-2 p-4")}>
        <label className="block">
          <span className="font-black text-ink">{t("khmerPathStudio.note")}</span>
          <span className="mb-2 block text-sm text-muted">{t("khmerPathStudio.noteHelp")}</span>
          <UITextarea value={draft.note} rows={3} onChange={(e) => change({ ...draft, note: e.target.value })} />
        </label>
      </section>
    </>
  );

  /* ---------------------------------------------------------------- ② help */

  const help = !helpLangs.length ? (
    <p className="text-sm text-muted">{t("khmerPathStudio.flow.noHelp")}</p>
  ) : (
    <>
      {showMeet ? (
        <div className={themeSystem.card("default", "space-y-2 p-3")}>
          <p className="font-black text-ink">{t("khmerPathStudio.meet.title")}</p>
          <HelpFields help={meet.help} fields={["sayAs", "hint"]} onChange={(h) => editMeet({ help: h })} />
        </div>
      ) : null}
      {items.map(({ ref, item }) => (
        <div key={`${ref.list}-${"i" in ref ? ref.i : 0}`} className={themeSystem.card("default", "space-y-2 p-3")}>
          {itemText(item.text)}
          <HelpFields help={item.help} fields={ref.list === "sentences" ? ["meaning"] : ["meaning", "sayAs"]} onChange={(h) => editHelp(ref, h)} />
        </div>
      ))}
    </>
  );

  /* ---------------------------------------------------------------- ③ pictures */

  const pictured = items.filter(({ ref }) => ref.list !== "sentences") as { ref: ItemRef; item: PathWord }[];
  const pictures = (
    <>
      {unpictured.length || picturing ? (
        <UIButton variant="secondary" icon={<ImagePlus />} onClick={() => void picturesMissing()} disabled={busy || picturing !== null}>
          {picturing
            ? t("khmerPathStudio.aiPicture.making", { done: String(picturing.done), total: String(picturing.total) })
            : t("khmerPathStudio.aiPicture.makeMissing", { n: String(unpictured.length) })}
        </UIButton>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {pictured.map(({ ref, item }) => (
          <div key={`${ref.list}-${"i" in ref ? ref.i : 0}`} className={themeSystem.card("default", "flex items-center gap-3 p-3")}>
            <PicturePicker value={item.picture} label={meaningOf(item)} prompt={picturePrompt(item, helpLangs)} onChange={(picture) => editPicture(ref, picture)} />
            <span className="min-w-0">
              {itemText(item.text)}
              <span className="block truncate text-sm text-muted">{meaningOf(item) !== item.text ? meaningOf(item) : ""}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );

  /* ---------------------------------------------------------------- ④ voice */

  const voice = (
    <>
      {unvoiced.length || voicing ? (
        <UIButton variant="secondary" icon={<Sparkles />} onClick={() => void voiceMissing()} disabled={busy || voicing !== null}>
          {voicing ? t("khmerPathStudio.voice.making", { done: String(voicing.done), total: String(voicing.total) }) : t("khmerPathStudio.voice.makeMissing", { n: String(unvoiced.length) })}
        </UIButton>
      ) : null}
      {showSounds && draft.sounds.length ? (
        <div className={themeSystem.card("default", "space-y-2 p-3")}>
          <p className="font-black text-ink">{t("khmerPathStudio.sounds")}</p>
          <div className="flex flex-wrap gap-2">
            {draft.sounds.map((s) => (
              <span key={s} className="inline-flex items-center rounded-xl border-2 border-line pr-1">
                <button
                  type="button"
                  lang={language}
                  onClick={() => void speak(s, language, draft.soundAudio?.[s])}
                  className={`px-3 py-1 text-2xl font-bold ${draft.soundAudio?.[s] ? "text-emerald-700 dark:text-emerald-300" : "text-ink"}`}
                >
                  {s}
                </button>
                <ClipControls compact text={s} audio={draft.soundAudio?.[s]} onAudio={(a, byAi) => setAudio({ kind: "sound", s }, a, byAi)} />
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {items.map(({ ref, item }) => (
        <div key={`${ref.list}-${"i" in ref ? ref.i : 0}`} className={themeSystem.card("default", "space-y-2 p-3")}>
          <div className="flex flex-wrap items-center gap-2">
            {itemText(item.text)}
            {hearButton(item.text, item.audio)}
            <ClipControls text={item.text} audio={item.audio} onAudio={(a, byAi) => setAudio({ kind: "text", ref }, a, byAi)} />
          </div>
          {helpLangs.map((lang) =>
            item.help[lang]?.meaning ? (
              <div key={lang} className="flex flex-wrap items-center gap-2 pl-2">
                <span lang={lang} className="text-sm text-body">
                  {languageName(lang)}: {item.help[lang]?.meaning}
                </span>
                {hearButton(item.help[lang]?.meaning ?? "", item.help[lang]?.audio, lang)}
                <ClipControls language={lang} text={item.help[lang]?.meaning ?? ""} audio={item.help[lang]?.audio} onAudio={(a, byAi) => setAudio({ kind: "help", ref, lang }, a, byAi)} />
              </div>
            ) : null,
          )}
        </div>
      ))}
    </>
  );

  /* ---------------------------------------------------------------- ⑤ preview */

  // The child's real screens, playing this draft: nothing is recorded, nothing downloaded.
  const previewInfo = { id: course, language, help: helpLangs, tiles: tileRule, classes, title: {}, lookalikes, teams };
  // The course's other stops, so a preview's practice has wrong answers to offer.
  // Loaded when the stop opens (one request, kept for the visit), so it is in before Preview.
  const [pool, setPool] = useState<DraftPool | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const use = (stops: readonly StudioStop[]) => {
      const others = stops.filter((s) => s.id !== stopId);
      if (live && others.length) setPool({ units: [{ id: "pool", order: 0, title: {}, stops: others.map((s) => s.id), tags: [] }], drafts: Object.fromEntries(others.map((s) => [s.id, normalizeDraft(s.draft as StopDraft)])) });
    };
    const kept = StudioCache.get<StudioStop[]>(cacheKeys.courseStops(course));
    if (kept) use(kept);
    else
      void PathStudioAPI.courseStops(course).then(
        (r) => (StudioCache.set(cacheKeys.courseStops(course), r.stops, false), use(r.stops)),
        () => {},
      );
    return () => {
      live = false;
    };
  }, [course, stopId]);
  const preview = (
    <section aria-label={t("khmerPathStudio.flow.previewLabel")} className="space-y-4 rounded-3xl border-2 border-line bg-surface p-3 sm:p-5">
      <p className="text-sm text-muted">{t("khmerPathStudio.flow.previewHelp")}</p>
      <DraftPath
        key={JSON.stringify(draft)}
        info={previewInfo}
        units={[{ id: "preview", order: 1, title: {}, stops: [stopId], tags: [] }]}
        drafts={{ [stopId]: draft }}
        startAt={stopId}
        pool={pool}
        onExit={() => go(FLOW.indexOf("voice"))}
      />
    </section>
  );

  /* ---------------------------------------------------------------- ⑥ publish */

  const publishStep = (
    <section className={themeSystem.card("default", "space-y-3 p-4")}>
      {unvoiced.length && !canSpeakAny(language) ? (
        <p role="note" className={themeSystem.flash("warning", "text-sm font-semibold")}>
          {t("khmerPathStudio.flow.silentWarn", { language: languageName(language), n: String(unvoiced.length) })}
        </p>
      ) : null}
      <PracticeCheck course={course} stopId={stopId} draft={draft} language={language} help={helpLangs[0] ?? null} lookalikes={lookalikeGroups({ language, lookalikes })} />
      <span className={themeSystem.badge(ok === total && total > 0 ? "success" : "neutral")}>{t("khmerPathStudio.status.checked", { ok: String(ok), total: String(total) })}</span>
      {blockers.length ? (
        <div>
          <p className="font-black text-ink">{t("khmerPathStudio.notYet")}</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-body">
            {blockers.slice(0, 8).map((b) => (
              <li key={b} lang={language}>
                {b}
              </li>
            ))}
            {blockers.length > 8 ? <li>{t("khmerPathStudio.checks.more", { n: String(blockers.length - 8) })}</li> : null}
          </ul>
        </div>
      ) : (
        <p className="flex items-center gap-2 font-black text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("khmerPathStudio.readyText")}
        </p>
      )}
      {warnings.length ? (
        <div className={themeSystem.flash("info", "text-sm")}>
          <p className="font-black">{t("khmerPathStudio.checks.title")}</p>
          <ul className="mt-1 list-disc pl-5">
            {warnings.slice(0, 8).map((w) => (
              <li key={w.kind + w.text}>
                {t(`khmerPathStudio.checks.${w.kind}`, { text: w.text })}
              </li>
            ))}
            {warnings.length > 8 ? <li>{t("khmerPathStudio.checks.more", { n: String(warnings.length - 8) })}</li> : null}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {ok < total ? (
          <UIButton variant="ghost" icon={<CheckCircle2 />} onClick={markAllOk} disabled={busy}>
            {t("khmerPathStudio.markAllOk")}
          </UIButton>
        ) : null}
        {canPublish ? (
          <UIButton variant="secondary" icon={<Send />} onClick={() => void publish()} disabled={busy || blockers.length > 0}>
            {row?.publishedRev ? t("khmerPathStudio.publishAgain") : t("khmerPathStudio.publish")}
          </UIButton>
        ) : (
          <p className="self-center text-sm text-muted">{t("khmerPathStudio.ownerPublishes")}</p>
        )}
        {canPublish && row?.publishedRev ? (
          <UIButton variant="ghost" onClick={() => void unpublish()} disabled={busy}>
            {t("khmerPathStudio.unpublish")}
          </UIButton>
        ) : null}
      </div>
    </section>
  );

  /* ---------------------------------------------------------------- the flow */

  const helpDone = helpLangs.length > 0 && items.every(({ item }) => helpLangs.every((l) => item.help[l]?.meaning));
  const complete: Record<Flow, boolean> = {
    content: total > 0 && items.every(({ item }) => item.text),
    help: helpDone,
    pictures: pictured.length > 0 && unpictured.length === 0,
    voice: items.length > 0 && unvoiced.length === 0,
    preview: previewed,
    publish: Boolean(row?.publishedRev && !row.changed && !dirty),
  };
  const go = (i: number) => {
    setStep(i);
    if (FLOW[i] === "preview") setPreviewed(true);
    window.scrollTo?.({ top: 0 });
  };
  const body: Record<Flow, React.ReactNode> = { content, help, pictures, voice, preview, publish: publishStep };
  const here = FLOW[step];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <UIButton variant="ghost" icon={<Undo2 />} onClick={onBack}>
          {t("khmerPathStudio.backToUnit")}
        </UIButton>
        <h2 lang={language} className="text-xl font-black text-ink">
          {title}
        </h2>
        <span className={themeSystem.badge(ok === total && total > 0 ? "success" : "neutral")}>{t("khmerPathStudio.status.checked", { ok: String(ok), total: String(total) })}</span>
        {row?.publishedRev ? (
          <span className={themeSystem.badge(row.changed ? "info" : "success")}>
            {row.changed ? t("khmerPathStudio.status.changed") : t("khmerPathStudio.status.live", { rev: String(row.publishedRev) })}
          </span>
        ) : null}
      </div>

      <UIStepper label={t("khmerPathStudio.flow.label")} current={step} onSelect={go} steps={FLOW.map((f) => ({ id: f, label: t(`khmerPathStudio.flow.${f}`), complete: complete[f] }))} />

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={themeSystem.flash(message.tone)}>
          {message.text}
        </p>
      )}

      <h3 className="text-lg font-black text-ink">{t(`khmerPathStudio.flow.${here}`)}</h3>
      <div className="space-y-4">{body[here]}</div>

      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-line bg-surface/95 py-3 backdrop-blur">
        <UIButton icon={<Save />} onClick={() => void save()} disabled={busy || !dirty}>
          {t("khmerPathStudio.save")}
        </UIButton>
        {step < FLOW.length - 1 ? (
          <UIButton variant="ghost" icon={<ArrowRight />} onClick={() => go(step + 1)}>
            {t("khmerPathStudio.flow.next")}
          </UIButton>
        ) : null}
      </div>
    </div>
  );
};

type HelpField = Exclude<keyof HelpText, "audio">;
const HELP_LABEL: Record<HelpField, string> = { meaning: "khmerPathStudio.help.meaning", sayAs: "khmerPathStudio.help.sayAs", hint: "khmerPathStudio.help.hint" };

/**
 * An item's help for each of the course's help languages (none: nothing shown).
 * An emptied field is dropped, and a language left with nothing is dropped too,
 * so a saved item carries only the help someone wrote.
 */
const HelpFields: React.FC<{ help: Help; fields: HelpField[]; onChange(help: Help): void }> = ({ help, fields, onChange }) => {
  const { t } = useT();
  const { help: langs } = useCourseSettings();
  if (!langs.length) return null;
  const set = (lang: string, field: HelpField, value: string) => {
    const one: HelpText = { ...(help[lang] ?? {}), [field]: value };
    if (!value) delete one[field];
    const next: Help = { ...help, [lang]: one };
    if (!Object.keys(one).length) delete next[lang];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {langs.map((lang) => (
        <div key={lang} className="flex flex-wrap items-end gap-3 rounded-xl bg-surface-muted p-2">
          {fields.map((field) => (
            <label key={field} className={field === "hint" ? "min-w-48 flex-[3]" : "min-w-32 flex-1"}>
              <span className={FIELD}>{t(HELP_LABEL[field], { language: languageName(lang) })}</span>
              <UIInput lang={lang} value={help[lang]?.[field] ?? ""} onChange={(e) => set(lang, field, e.target.value)} />
            </label>
          ))}
        </div>
      ))}
    </div>
  );
};

const OkSwitch: React.FC<{ ok: boolean; onChange(): void; what: string }> = ({ ok, onChange, what }) => {
  const { t } = useT();
  return (
    <span className="flex items-center gap-2 pb-2">
      <UIToggle checked={ok} onChange={onChange} label={t("khmerPathStudio.okFor", { what })} tone="emerald" />
      <span className={`text-sm font-black ${ok ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>{ok ? t("khmerPathStudio.ok") : t("khmerPathStudio.notChecked")}</span>
    </span>
  );
};
