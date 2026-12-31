import { useState } from "react";
import { ArrowLeft } from "lucide-react";

import { gradeName } from "../../../lib/grades";
import { formatDate, useT } from "../../../lib/i18n";
import { newsReach, testNews, writeNews, type NewsDraft, type NewsItem, type NotifyGroup } from "../../../lib/push";
import { ApiError } from "../../../lib/sync";
import { hourLabel } from "../../../lib/sessionTime";
import { SKILLS } from "../../../skills/registry";
import { UIArtIcon, UIButton, UIInput, UILinkButton, UITextarea } from "../../ui";
import { PANEL } from "./NotifySchedule";
import { Chips, weekday } from "./parts";

const GRADES = [-1, 0, 1, 2, 3, 4, 5, 6];
const LIMIT = { title: 60, message: 160 };

/** The next time the week's news goes, on this device's clock. */
export function nextNews(day: number, hour: number, now = new Date()): Date {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
  next.setDate(next.getDate() + ((day - ((now.getDay() + 6) % 7) + 7) % 7));
  if (next <= now) next.setDate(next.getDate() + 7);
  return next;
}

/** What `<input type="datetime-local">` reads: this device's own clock, without a zone. */
const localValue = (date: Date): string => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** The covers that are real pictures; an email can show nothing else. */
const COVERS = SKILLS.map((skill) => skill.manifest).filter((skill) => /^\/[\w\-/]+\.(webp|png|jpg)$/.test(skill.thumbnail ?? ""));

/** The two languages families read Koda in. */
const LANGUAGES = [{ id: "en", label: "English" }, { id: "km", label: "ខ្មែរ" }] as const;

type When = "week" | "now" | "pick";

/** Tell families what is new: write it once, see it as they will, choose who and when. */
export function WriteNews({ group, onBack }: { group: NotifyGroup | undefined; onBack(): void }) {
  const { t, language } = useT();
  const [lang, setLang] = useState<"en" | "km">("en");
  const [words, setWords] = useState({ en: { title: "", message: "" }, km: { title: "", message: "" } });
  const [everyone, setEveryone] = useState(true);
  const [grades, setGrades] = useState<number[]>([]);
  const [image, setImage] = useState<string | null>(null);
  const [when, setWhen] = useState<When>("week");
  const [picked, setPicked] = useState(() => localValue(new Date(Date.now() + 3_600_000)));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [reach, setReach] = useState<{ families: number; people: number } | null>(null);
  const [sent, setSent] = useState<NewsItem | null>(null);

  const day = group?.weekday ?? 2;
  const hour = group?.hour ?? 18;
  const weekly = t("notifyAdmin.when.weekly", { day: weekday(t, day), time: hourLabel(hour) });
  /* Any change withdraws the count: it no longer describes what would go. */
  const edit = (apply: () => void) => { apply(); setReach(null); setNote(null); };

  const draft = (): NewsDraft => ({
    title: words.en.title.trim(),
    message: words.en.message.trim(),
    km: words.km.title.trim() || words.km.message.trim() ? words.km : null,
    grades: everyone ? null : grades,
    image,
    sendAt: when === "now" ? null : (when === "week" ? nextNews(day, hour) : new Date(picked)).toISOString(),
  });
  const ready = Boolean(words.en.title.trim() && words.en.message.trim() && (everyone || grades.length) && (when !== "pick" || picked));

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setNote(null);
    try {
      await work();
    } catch (error) {
      setNote(error instanceof ApiError && error.status >= 400 && error.status < 500 ? error.message : t("notifyAdmin.unsure"));
    }
    setBusy(false);
  };

  const check = () => run(async () => {
    const found = await newsReach(draft());
    if (found.people) setReach(found);
    else setNote(t("notifyAdmin.nobody"));
  });
  const send = () => run(async () => setSent(await writeNews(draft())));
  const test = () => run(async () => {
    const { rang, mailed } = await testNews(draft(), lang);
    setNote(t(rang || mailed ? "notifyAdmin.testSent" : "notify.testNone"));
  });

  if (sent) {
    return (
      <div className={`${PANEL} grid justify-items-center gap-3 p-8 text-center`} role="status">
        <UIArtIcon id="kit-sparkle" className="h-16 w-16" />
        <h2 className="text-xl font-black text-ink">
          {sent.status === "scheduled"
            ? t("notifyAdmin.planned", { time: formatDate(sent.sendAt, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }, language) })
            : t("notifyAdmin.done", { count: sent.people })}
        </h2>
        <UIButton onClick={onBack}>{t("notify.done")}</UIButton>
      </div>
    );
  }

  const shown = words[lang].title || words[lang].message ? words[lang] : words.en;
  const title = shown.title || t("notifyAdmin.whatNew");
  const message = shown.message || t("notifyAdmin.whyHelps");
  const label = "block space-y-2 text-base font-black text-ink";

  return (
    <div className="space-y-4">
      <UILinkButton className="min-h-11" onClick={onBack}><ArrowLeft className="mr-1 h-5 w-5" />{t("notifyAdmin.back")}</UILinkButton>
      <h2 className="text-2xl font-black text-ink">{t("notifyAdmin.write")}</h2>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <Chips<"en" | "km"> label={t("notifyAdmin.language")} options={LANGUAGES} value={[lang]} onPick={setLang} />
          <label className={label}>
            <span>{t("notifyAdmin.whatNew")}</span>
            <UIInput value={words[lang].title} maxLength={LIMIT.title} lang={lang} onChange={(event) => edit(() => setWords({ ...words, [lang]: { ...words[lang], title: event.target.value } }))} />
          </label>
          <label className={label}>
            <span>{t("notifyAdmin.whyHelps")}</span>
            <UITextarea rows={3} value={words[lang].message} maxLength={LIMIT.message} lang={lang} onChange={(event) => edit(() => setWords({ ...words, [lang]: { ...words[lang], message: event.target.value } }))} />
          </label>
          {lang === "km" && <p className="text-sm text-body">{t("notifyAdmin.kmHint")}</p>}

          <div className="space-y-2">
            <h3 className="font-black text-ink">{t("notifyAdmin.whoFor")}</h3>
            <Chips label={t("notifyAdmin.whoFor")} value={[everyone ? "all" : "some"]} onPick={(id) => edit(() => setEveryone(id === "all"))}
              options={[{ id: "all", label: t("notifyAdmin.everyFamily") }, { id: "some", label: t("notifyAdmin.pickGrades") }]} />
            {!everyone && (
              <Chips many label={t("notifyAdmin.pickGrades")} className="flex-wrap [&>button]:flex-none [&>button]:px-4" value={grades}
                onPick={(id) => edit(() => setGrades(grades.includes(id) ? grades.filter((g) => g !== id) : [...grades, id]))}
                options={GRADES.map((id) => ({ id, label: gradeName(t, id) }))} />
            )}
          </div>

          <label className={label}>
            <span>{t("notifyAdmin.picture")}</span>
            <select value={image ?? ""} onChange={(event) => edit(() => setImage(event.target.value || null))} className="h-12 w-full rounded-2xl border-2 border-line bg-surface px-3 text-base font-bold text-ink focus:border-indigo-500 focus:outline-none">
              <option value="">{t("notifyAdmin.noPicture")}</option>
              {COVERS.map((skill) => <option key={skill.id} value={skill.thumbnail}>{skill.name}{skill.grade === undefined ? "" : ` · ${gradeName(t, skill.grade)}`}</option>)}
            </select>
          </label>

          <div className="space-y-2">
            <h3 className="font-black text-ink">{t("notifyAdmin.when.title")}</h3>
            <Chips<When> label={t("notifyAdmin.when.title")} value={[when]} onPick={(id) => edit(() => setWhen(id))}
              options={[{ id: "week", label: weekly }, { id: "now", label: t("notifyAdmin.now") }, { id: "pick", label: t("notifyAdmin.pickTime") }]} />
            {when === "pick" && <UIInput type="datetime-local" className="dark:[color-scheme:dark]" aria-label={t("notifyAdmin.pickTime")} value={picked} min={localValue(new Date())} onChange={(event) => edit(() => setPicked(event.target.value))} />}
          </div>

          {note && <p role="status" className="text-sm font-bold text-ink">{note}</p>}
          {reach ? (
            <div className="space-y-3 rounded-3xl border-2 border-indigo-500 bg-indigo-50 p-4 dark:bg-indigo-500/15">
              <p className="font-black text-ink">{t("notifyAdmin.reach", { families: reach.families, people: reach.people })}</p>
              <div className="flex flex-wrap gap-2">
                <UIButton isLoading={busy} onClick={() => void send()}>{t(when === "now" ? "notifyAdmin.sendNow" : "notifyAdmin.plan")}</UIButton>
                <UIButton variant="secondary" disabled={busy} onClick={() => setReach(null)}>{t("common.cancel")}</UIButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <UIButton className="flex-1" disabled={!ready} isLoading={busy} onClick={() => void check()}>{t("notifyAdmin.next")}</UIButton>
              <UIButton variant="secondary" disabled={!ready || busy} onClick={() => void test()}>{t("notifyAdmin.test")}</UIButton>
            </div>
          )}
        </div>

        <aside aria-label={t("notifyAdmin.preview")} className="space-y-3 rounded-3xl bg-violet-950 p-5 text-white">
          <h3 className="font-black text-white">{t("notifyAdmin.onPhone")}</h3>
          <div className="flex gap-3 rounded-2xl bg-white p-3 text-slate-900" lang={lang}>
            <img src="/icons/icon-64.png" alt="" className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0"><p className="font-black leading-snug">{title}</p><p className="text-sm text-slate-700">{message}</p></div>
          </div>
          <h3 className="pt-2 font-black text-white">{t("notifyAdmin.inEmail")}</h3>
          <div className="overflow-hidden rounded-2xl bg-white p-4 text-slate-900" lang={lang}>
            {image && <img src={image} alt="" className="mb-3 aspect-video w-full rounded-xl object-cover" />}
            <p className="text-lg font-black leading-snug">{title}</p>
            <p className="mt-1 text-slate-700">{message}</p>
            <span className="mt-3 inline-block rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white">{t("notifyAdmin.openKoda")}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
