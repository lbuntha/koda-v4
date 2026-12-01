/**
 * Khmer Path Studio: where the path's reading content is checked and published.
 *
 * One stop at a time (ក, ខ, … and each group's check). Every item — the sounds,
 * each word, each sentence — has its own "OK" switch for the Khmer reader, and
 * changing an item's text turns its OK off again, so nothing goes live that was
 * not checked as it stands. Publishing is the owner's, and only once every item
 * in the stop is OK; children keep the published copy until the next publish.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ListChecks, Plus, Save, Send, Trash2, Undo2, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISectionHeader, UITextarea, UIToggle } from "../../components/ui";
import { say } from "../../library/voice";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { PicturePicker } from "./PicturePicker";
import { pathStops, type Stop } from "../path";
import { checkedCount, emptyDraft, parseTiles, tilesText, type PathMeet, type PathSentence, type PathWord, type StopDraft } from "../content";
import { KhmerPathStudioAPI, type StudioList, type StudioStop } from "./studioApi";

type Word = PathWord & { ok: boolean };
type Sentence = PathSentence & { ok: boolean };
type Meet = PathMeet & { ok: boolean };

/** A new Khmer text means a new reading: a recording of the old one no longer fits. */
const dropStaleAudio = <T extends { km: string; audio?: string | null }>(item: T, patch: Partial<T>): Partial<T> =>
  "km" in patch && patch.km !== item.km ? { ...patch, audio: null } : patch;

const label = (stop: Stop) => (stop.kind === "letter" ? stop.letter.letter : stop.letters.map((l) => l.letter).join(" "));

/** The badge for a stop in the list: where it stands, in words (never colour alone). */
function statusOf(row: StudioStop | undefined, problems: string[] | undefined): { key: string; values?: Record<string, string>; variant: "neutral" | "primary" | "success" | "info" } {
  if (!row) return { key: "khmerPathStudio.status.empty", variant: "neutral" };
  if (row.publishedRev && !row.changed) return { key: "khmerPathStudio.status.live", values: { rev: String(row.publishedRev) }, variant: "success" };
  if (row.publishedRev && row.changed) return { key: "khmerPathStudio.status.changed", variant: "info" };
  if (problems && problems.length === 0) return { key: "khmerPathStudio.status.ready", variant: "primary" };
  const { ok, total } = checkedCount(row.draft);
  return { key: "khmerPathStudio.status.checked", values: { ok: String(ok), total: String(total) }, variant: "neutral" };
}

export const KhmerPathStudio: React.FC = () => {
  const { t } = useT();
  const stops = useMemo(() => pathStops(), []);
  const [list, setList] = useState<StudioList | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await KhmerPathStudioAPI.list());
      setError("");
    } catch (e) {
      setError(messageOf(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = useMemo(() => new Map((list?.stops ?? []).map((s) => [s.id, s])), [list]);
  const open = stops.find((s) => s.id === openId) ?? null;
  const groups = useMemo(() => {
    const out: Stop[][] = [];
    for (const s of stops) {
      const last = out[out.length - 1];
      if (!last || last[last.length - 1].kind === "check") out.push([s]);
      else last.push(s);
    }
    return out;
  }, [stops]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <UISectionHeader title={t("khmerPathStudio.title")} subtitle={t("khmerPathStudio.subtitle")} icon={<ListChecks className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />} />
      {error && (
        <p role="alert" className={themeSystem.flash("error")}>
          {error}
        </p>
      )}

      {open ? (
        <StopEditor
          key={open.id}
          stop={open}
          row={rows.get(open.id)}
          problems={list?.problems[open.id]}
          canPublish={list?.canPublish ?? false}
          onBack={() => setOpenId(null)}
          onChanged={refresh}
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group, gi) => (
            <section key={gi} aria-label={t("khmerPathStudio.group", { n: String(gi + 1) })} className="space-y-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{t("khmerPathStudio.group", { n: String(gi + 1) })}</h2>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {group.map((s) => {
                  const status = statusOf(rows.get(s.id), list?.problems[s.id]);
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(s.id)}
                        className={themeSystem.card("interactive", "flex w-full items-center gap-3 p-3 text-left")}
                      >
                        <span lang="km" className="grid h-12 min-w-12 shrink-0 place-items-center rounded-xl bg-indigo-50 px-2 text-2xl font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                          {s.kind === "check" ? <ListChecks className="h-6 w-6" aria-hidden /> : s.letter.letter}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-black text-ink">
                            {s.kind === "check" ? t("khmerPathStudio.check", { letters: label(s) }) : t("khmerPathStudio.letter", { letter: label(s) })}
                          </span>
                          <span className={themeSystem.badge(status.variant, "mt-1")}>{t(status.key, status.values)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ editor */

const FIELD = "block text-xs font-bold text-muted";

const StopEditor: React.FC<{
  stop: Stop;
  row: StudioStop | undefined;
  problems: string[] | undefined;
  canPublish: boolean;
  onBack(): void;
  onChanged(): Promise<void>;
}> = ({ stop, row, problems, canPublish, onBack, onChanged }) => {
  const { t } = useT();
  const [draft, setDraft] = useState<StopDraft>(() => ({ ...emptyDraft(), ...(row?.draft ?? {}) }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [soundsText, setSoundsText] = useState(() => (row?.draft.sounds ?? []).join(" "));

  const change = (next: StopDraft) => {
    setDraft(next);
    setDirty(true);
    setMessage(null);
  };
  /** Editing an item's text means it has to be checked again. */
  const editWord = (list: "words" | "build", i: number, patch: Partial<Word>) =>
    change({ ...draft, [list]: draft[list].map((w, j) => (j === i ? { ...w, ...dropStaleAudio(w, patch), ok: "ok" in patch ? Boolean(patch.ok) : false } : w)) });
  const editSentence = (i: number, patch: Partial<Sentence>) =>
    change({ ...draft, sentences: draft.sentences.map((s, j) => (j === i ? { ...s, ...dropStaleAudio(s, patch), ok: "ok" in patch ? Boolean(patch.ok) : false } : s)) });
  /** Meeting the letter is one item: any change turns its OK off. */
  const meet: Meet = draft.meet ?? { name: "", hint: "", word: null, ok: false };
  const editMeet = (patch: Partial<Meet>) => change({ ...draft, meet: { ...meet, ...patch, ok: "ok" in patch ? Boolean(patch.ok) : false } });
  const editMeetWord = (patch: Partial<PathWord>) => {
    const word: PathWord = meet.word ?? { km: "", say: "", en: "", picture: null, tiles: [] };
    editMeet({ word: { ...word, ...dropStaleAudio(word, patch) } });
  };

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
  const save = () => act(() => KhmerPathStudioAPI.save(stop.id, draft), t("khmerPathStudio.saved"));
  const publish = () => act(() => KhmerPathStudioAPI.publish(stop.id), t("khmerPathStudio.published"));
  const unpublish = () => act(() => KhmerPathStudioAPI.unpublish(stop.id), t("khmerPathStudio.unpublished"));

  const { ok, total } = checkedCount(draft);
  const blockers = dirty ? [t("khmerPathStudio.saveFirst")] : (problems ?? (row ? [] : [t("khmerPathStudio.status.empty")]));
  const title = stop.kind === "check" ? t("khmerPathStudio.check", { letters: label(stop) }) : t("khmerPathStudio.letter", { letter: label(stop) });

  const wordRows = (list: "words" | "build") => (
    <div className="space-y-3">
      {draft[list].map((w, i) => (
        <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
          <div className="flex flex-wrap items-end gap-3">
            <PicturePicker value={w.picture} label={w.en || w.km} onChange={(picture) => editWord(list, i, { picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.khmer")}</span>
              <UIInput lang="km" value={w.km} onChange={(e) => editWord(list, i, { km: e.target.value })} className="text-xl" />
            </label>
            <button type="button" aria-label={t("khmerPathStudio.hear", { text: w.km })} onClick={() => void say(w.km, "km", w.audio ?? undefined)} disabled={!w.km} className={themeSystem.button("ghost", "icon")}>
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.say")}</span>
              <UIInput value={w.say} onChange={(e) => editWord(list, i, { say: e.target.value })} />
            </label>
            <label className="min-w-32 flex-[2]">
              <span className={FIELD}>{t("khmerPathStudio.english")}</span>
              <UIInput value={w.en} onChange={(e) => editWord(list, i, { en: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-32 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.tiles")}</span>
              <UIInput lang="km" defaultValue={tilesText(w.tiles)} onBlur={(e) => {
                  const tiles = parseTiles(e.target.value);
                  if (tiles.join("|") !== w.tiles.join("|")) editWord(list, i, { tiles });
                }} />
            </label>
            <OkSwitch ok={w.ok} onChange={() => editWord(list, i, { ok: !w.ok })} what={w.km} />
            <UIButton size="sm" variant="ghost" icon={<Trash2 />} onClick={() => change({ ...draft, [list]: draft[list].filter((_, j) => j !== i) })}>
              {t("khmerPathStudio.remove")}
            </UIButton>
          </div>
          {w.tiles.length > 0 && w.tiles.join("") !== w.km ? <p className="text-sm font-bold text-rose-600">{t("khmerPathStudio.tilesWrong")}</p> : null}
        </div>
      ))}
      <UIButton size="sm" variant="secondary" icon={<Plus />} onClick={() => change({ ...draft, [list]: [...draft[list], { km: "", say: "", en: "", picture: null, tiles: [], ok: false }] })}>
        {t("khmerPathStudio.addWord")}
      </UIButton>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <UIButton variant="ghost" icon={<Undo2 />} onClick={onBack}>
          {t("khmerPathStudio.allStops")}
        </UIButton>
        <h2 className="text-xl font-black text-ink">{title}</h2>
        <span className={themeSystem.badge(ok === total && total > 0 ? "success" : "neutral")}>{t("khmerPathStudio.status.checked", { ok: String(ok), total: String(total) })}</span>
        {row?.publishedRev ? (
          <span className={themeSystem.badge(row.changed ? "info" : "success")}>
            {row.changed ? t("khmerPathStudio.status.changed") : t("khmerPathStudio.status.live", { rev: String(row.publishedRev) })}
          </span>
        ) : null}
      </div>

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={themeSystem.flash(message.tone)}>
          {message.text}
        </p>
      )}

      {stop.kind === "letter" ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")} aria-label={t("khmerPathStudio.meet.title")}>
          <h3 className="font-black text-ink">{t("khmerPathStudio.meet.title")}</h3>
          <p className="text-sm text-muted">{t("khmerPathStudio.meet.help")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.name")}</span>
              <UIInput value={meet.name} placeholder="kaw" onChange={(e) => editMeet({ name: e.target.value })} />
            </label>
            <label className="min-w-48 flex-[3]">
              <span className={FIELD}>{t("khmerPathStudio.meet.hint")}</span>
              <UIInput value={meet.hint} onChange={(e) => editMeet({ hint: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <PicturePicker value={meet.word?.picture} label={meet.word?.en || meet.word?.km || ""} onChange={(picture) => editMeetWord({ picture })} />
            <label className="min-w-24 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.meet.word")}</span>
              <UIInput lang="km" value={meet.word?.km ?? ""} onChange={(e) => editMeetWord({ km: e.target.value })} className="text-xl" />
            </label>
            <button
              type="button"
              aria-label={t("khmerPathStudio.hear", { text: meet.word?.km ?? "" })}
              onClick={() => meet.word && void say(meet.word.km, "km", meet.word.audio ?? undefined)}
              disabled={!meet.word?.km}
              className={themeSystem.button("ghost", "icon")}
            >
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
            <label className="min-w-32 flex-[2]">
              <span className={FIELD}>{t("khmerPathStudio.english")}</span>
              <UIInput value={meet.word?.en ?? ""} onChange={(e) => editMeetWord({ en: e.target.value })} />
            </label>
            <OkSwitch ok={meet.ok} onChange={() => editMeet({ ok: !meet.ok })} what={t("khmerPathStudio.meet.title")} />
          </div>
        </section>
      ) : null}

      {stop.kind === "letter" ? (
        <section className={themeSystem.card("default", "space-y-3 p-4")}>
          <h3 className="font-black text-ink">{t("khmerPathStudio.sounds")}</h3>
          <p className="text-sm text-muted">{t("khmerPathStudio.soundsHelp")}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.sounds")}</span>
              <UIInput
                lang="km"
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
          <div className="flex flex-wrap gap-2">
            {draft.sounds.map((s) => (
              <button key={s} type="button" lang="km" onClick={() => void say(s, "km", draft.soundAudio?.[s])} className="rounded-xl border-2 border-line px-3 py-1 text-2xl font-bold text-ink hover:border-indigo-300">
                {s}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {stop.kind === "letter" ? (
        <section className="space-y-3">
          <h3 className="font-black text-ink">{t("khmerPathStudio.words")}</h3>
          {wordRows("words")}
        </section>
      ) : (
        <>
          <section className="space-y-3">
            <h3 className="font-black text-ink">{t("khmerPathStudio.sentences")}</h3>
            {draft.sentences.map((s, i) => (
              <div key={i} className={themeSystem.card("default", "space-y-3 p-3")}>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-48 flex-[2]">
                    <span className={FIELD}>{t("khmerPathStudio.khmer")}</span>
                    <UIInput lang="km" value={s.km} onChange={(e) => editSentence(i, { km: e.target.value })} className="text-xl" />
                  </label>
                  <button type="button" aria-label={t("khmerPathStudio.hear", { text: s.km })} onClick={() => void say(s.km, "km", s.audio ?? undefined)} disabled={!s.km} className={themeSystem.button("ghost", "icon")}>
              <Volume2 className="h-5 w-5" aria-hidden />
            </button>
                  <label className="min-w-48 flex-[2]">
                    <span className={FIELD}>{t("khmerPathStudio.english")}</span>
                    <UIInput value={s.en} onChange={(e) => editSentence(i, { en: e.target.value })} />
                  </label>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-48 flex-[2]">
                    <span className={FIELD}>{t("khmerPathStudio.question")}</span>
                    <UIInput value={s.question} onChange={(e) => editSentence(i, { question: e.target.value })} />
                  </label>
                  <label className="min-w-32 flex-1">
                    <span className={FIELD}>{t("khmerPathStudio.choices")}</span>
                    <UIInput lang="km" defaultValue={s.choices.join(" · ")} onBlur={(e) => {
                        const choices = parseTiles(e.target.value);
                        if (choices.join("|") !== s.choices.join("|")) editSentence(i, { choices, answer: choices.includes(s.answer) ? s.answer : "" });
                      }} />
                  </label>
                  <label className="min-w-24">
                    <span className={FIELD}>{t("khmerPathStudio.answer")}</span>
                    <select
                      lang="km"
                      value={s.answer}
                      onChange={(e) => editSentence(i, { answer: e.target.value })}
                      className="block h-11 rounded-xl border-2 border-line bg-surface px-3 text-lg text-ink"
                    >
                      <option value="">—</option>
                      {s.choices.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <OkSwitch ok={s.ok} onChange={() => editSentence(i, { ok: !s.ok })} what={s.km} />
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
              onClick={() => change({ ...draft, sentences: [...draft.sentences, { km: "", en: "", question: "", choices: [], answer: "", pictures: [], ok: false }] })}
            >
              {t("khmerPathStudio.addSentence")}
            </UIButton>
          </section>
          <section className="space-y-3">
            <h3 className="font-black text-ink">{t("khmerPathStudio.build")}</h3>
            {wordRows("build")}
          </section>
        </>
      )}

      <section className={themeSystem.card("default", "space-y-2 p-4")}>
        <label className="block">
          <span className="font-black text-ink">{t("khmerPathStudio.note")}</span>
          <span className="mb-2 block text-sm text-muted">{t("khmerPathStudio.noteHelp")}</span>
          <UITextarea value={draft.note} rows={3} onChange={(e) => change({ ...draft, note: e.target.value })} />
        </label>
      </section>

      <section className={themeSystem.card("default", "space-y-3 p-4")}>
        {blockers.length ? (
          <div>
            <p className="font-black text-ink">{t("khmerPathStudio.notYet")}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-body">
              {blockers.slice(0, 6).map((b) => (
                <li key={b} lang="km">
                  {b}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-2 font-black text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" aria-hidden /> {t("khmerPathStudio.readyText")}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <UIButton icon={<Save />} onClick={() => void save()} disabled={busy || !dirty}>
            {t("khmerPathStudio.save")}
          </UIButton>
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
