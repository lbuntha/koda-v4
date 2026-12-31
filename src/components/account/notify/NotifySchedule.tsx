import { useCallback, useEffect, useState } from "react";
import { Pencil } from "lucide-react";

import { formatDate, useT } from "../../../lib/i18n";
import {
  cancelNews, notifyGroups, sentLately, setNotifyGroup, waitingNews,
  type NewsItem, type NotifyGroup, type SentMessage,
} from "../../../lib/push";
import { hourLabel } from "../../../lib/sessionTime";
import { UIArtIcon, UIButton, UILinkButton, UISpinner, UIToggle } from "../../ui";
import { GROUP_ART, HourSelect, weekday } from "./parts";

export const PANEL = "overflow-hidden rounded-3xl border border-line bg-surface";
const HEAD = "px-4 py-4 text-lg font-black text-ink sm:px-5";
const ROW = "border-t border-line px-4 py-4 sm:px-5";

/** The first look at the owner's page: what goes out, what is waiting, what went. */
export function NotifySchedule({ onWrite }: { onWrite(group: NotifyGroup | undefined): void }) {
  const { t, language } = useT();
  const [groups, setGroups] = useState<NotifyGroup[] | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [sent, setSent] = useState<SentMessage[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    setProblem(null);
    const [rows, waiting, done] = await Promise.allSettled([notifyGroups(), waitingNews(), sentLately()]);
    if (rows.status === "fulfilled") setGroups(rows.value);
    else setProblem(t("notifyAdmin.notLoaded"));
    if (waiting.status === "fulfilled") setNews(waiting.value);
    if (done.status === "fulfilled") setSent(done.value);
  }, [t]);
  useEffect(() => { void load(); }, [load]);

  const change = async (row: NotifyGroup, patch: Partial<NotifyGroup>) => {
    const before = groups;
    setProblem(null);
    setGroups((rows) => rows?.map((other) => (other.id === row.id ? { ...other, ...patch } : other)) ?? null);
    try {
      setGroups(await setNotifyGroup(row.id, patch));
    } catch {
      setGroups(before);
      setProblem(t("notify.notSaved"));
    }
  };

  const cancel = async (item: NewsItem) => {
    try {
      await cancelNews(item.id);
      setNews((rows) => rows.filter((row) => row.id !== item.id));
    } catch {
      void load();
    }
  };

  const at = (iso: string) => formatDate(iso, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }, language);
  const when = (row: NotifyGroup): string => {
    if (row.id === "reminder") return t("notifyAdmin.when.reminder");
    if (row.id === "needs") return t("notifyAdmin.when.needs");
    const weekly = t("notifyAdmin.when.weekly", { day: weekday(t, row.weekday ?? 0), time: hourLabel(row.hour ?? 18) });
    return row.id === "report" ? t("notifyAdmin.when.report", { weekly, time: hourLabel(row.dailyHour ?? 19) }) : weekly;
  };

  if (!groups) {
    return problem
      ? <div className={`${PANEL} space-y-3 p-5`}><p className="font-bold text-ink">{problem}</p><UIButton size="sm" variant="secondary" onClick={() => void load()}>{t("notifyAdmin.retry")}</UIButton></div>
      : <div className="grid min-h-40 place-items-center"><UISpinner /></div>;
  }

  return (
    <div className="space-y-5">
      <UIButton onClick={() => onWrite(groups.find((row) => row.id === "news"))} icon={<Pencil className="h-5 w-5" />} className="w-full sm:w-auto">
        {t("notifyAdmin.write")}
      </UIButton>
      {problem && <p role="status" className="text-sm font-bold text-rose-700 dark:text-rose-300">{problem}</p>}

      <section className={PANEL}>
        <h2 className={HEAD}>{t("notifyAdmin.schedule")}</h2>
        {groups.map((row) => (
          <div key={row.id} className={ROW}>
            <div className="flex items-center gap-3 sm:gap-4">
              <UIArtIcon id={GROUP_ART[row.id]} className="h-11 w-11 shrink-0" />
              <div className="min-w-0 flex-1 sm:grid sm:grid-cols-2 sm:items-center sm:gap-4">
                <div>
                  <h3 className="font-black leading-snug text-ink">{t(`notifyAdmin.group.${row.id}`)}</h3>
                  <p className="text-sm text-body">{t(`notifyAdmin.who.${row.id}`)}</p>
                </div>
                <p className="mt-1 text-sm text-ink sm:mt-0">
                  {row.on ? when(row) : t("notify.off")}
                  {row.on && <span className="block text-body">{t(row.phone && row.email ? "notifyAdmin.both" : row.phone ? "notify.phone" : "notify.email")}</span>}
                </p>
              </div>
              <UIToggle checked={row.on} onChange={() => void change(row, { on: !row.on })} label={t(`notifyAdmin.group.${row.id}`)} />
            </div>
            {row.on && row.id !== "reminder" && (
              <UILinkButton className="ml-14 min-h-11 !px-0 sm:ml-15" aria-expanded={editing === row.id} onClick={() => setEditing(editing === row.id ? null : row.id)}>
                {t(editing === row.id ? "notify.done" : "notify.change")}
              </UILinkButton>
            )}
            {row.on && editing === row.id && (
              <div className="mt-2 flex flex-wrap gap-3">
                {row.weekday !== null && (
                  <Pick label={t("notifyAdmin.day")} value={row.weekday} onChange={(day) => void change(row, { weekday: day })}
                    options={[0, 1, 2, 3, 4, 5, 6].map((day) => [day, weekday(t, day)])} />
                )}
                {row.hour !== null && <HourSelect label={t("notifyAdmin.time")} value={row.hour} onChange={(hour) => void change(row, { hour })} />}
                {row.dailyHour !== null && <HourSelect label={t("notifyAdmin.dailyTime")} value={row.dailyHour} onChange={(dailyHour) => void change(row, { dailyHour })} />}
                {row.days !== null && (
                  <Pick label={t("notifyAdmin.away")} value={row.days} onChange={(days) => void change(row, { days })}
                    options={[...new Set([3, 5, 7, 10, 14, 30, row.days])].sort((a, b) => a - b).map((days) => [days, t("notifyAdmin.days", { count: days })])} />
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      {news.length > 0 && (
        <section className={PANEL}>
          <h2 className={HEAD}>{t("notifyAdmin.waiting")}</h2>
          {news.map((item) => (
            <div key={item.id} className={`${ROW} flex items-center gap-3`}>
              <div className="min-w-0 flex-1">
                <h3 className="font-black text-ink">{item.title}</h3>
                <p className="text-sm text-body">{item.status === "sending" ? t("notifyAdmin.sending") : at(item.sendAt)}</p>
              </div>
              {item.status === "scheduled" && <UIButton size="sm" variant="secondary" onClick={() => void cancel(item)}>{t("common.cancel")}</UIButton>}
            </div>
          ))}
        </section>
      )}

      <section className={PANEL}>
        <h2 className={HEAD}>{t("notifyAdmin.sent")}</h2>
        {sent?.length === 0 && <p className={`${ROW} text-sm text-body`}>{t("notifyAdmin.nothingSent")}</p>}
        {!sent && <p className={`${ROW} text-sm text-body`}>{t("notifyAdmin.notLoaded")}</p>}
        {sent?.map((row) => (
          <div key={`${row.group}${row.at}`} className={`${ROW} flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm`}>
            <span className="w-full text-body sm:w-40">{at(row.at)}</span>
            <b className="min-w-0 flex-1 text-base text-ink">{row.title || t(`notifyAdmin.group.${row.group}`)}</b>
            <span className="tabular-nums text-ink">{t("notifyAdmin.counts", { people: row.people, opened: row.opened })}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function Pick({ label, value, options, onChange }: { label: string; value: number; options: [number, string][]; onChange(value: number): void }) {
  return (
    <label className="block min-w-32 flex-1 space-y-1 text-sm font-bold text-ink">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-12 w-full rounded-2xl border-2 border-line bg-surface px-3 text-base font-bold text-ink focus:border-indigo-500 focus:outline-none">
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}
