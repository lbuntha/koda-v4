import { useEffect, useState, useSyncExternalStore } from "react";
import {
  markNotificationsRead,
  notificationHistory,
  type NotificationRecord,
} from "../../lib/push";
import { openNotification } from "../../lib/push/landing";
import { translate } from "../../lib/i18n";
import { GLASS_NOTE } from "../../skills/kit/world3d/ui/glass";

/**
 * What Koda has told you, as parts any place can use: the store (`useNotifications`,
 * one copy for the whole app, so a bell's dot and an open list agree), and the
 * list (`NotificationsPanel`), drawn plain (the bell's drop-down) or as glass
 * (a pop-up in Koda's room).
 *
 * A push notification is gone the moment somebody swipes it away. For a
 * courtesy that costs nothing that is fine, but "a new device signed in" is a
 * security notice, and one nobody can check afterwards is not much of one. So
 * the record is written whether or not a notification was ever delivered, and
 * this is where it is read — also for somebody who never turned notifications
 * on, or is on an iPhone in a Safari tab where web push does not exist.
 */

let rows: NotificationRecord[] = [];
let unread = 0;
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version += 1;
  listeners.forEach((fn) => fn());
};

/** Fetch the list. Offline, it keeps what it last knew. */
export async function loadNotifications(): Promise<void> {
  try {
    const history = await notificationHistory();
    rows = history.notifications;
    unread = history.unread;
    changed();
  } catch {
    // Offline: better the last list than an error over a feature nobody opened Koda for.
  }
}

let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  void loadNotifications();
  // The worker tells the page when a push arrives, so one that lands while
  // Koda is open updates the dot rather than waiting for a reload.
  navigator.serviceWorker?.addEventListener("message", (event: MessageEvent) => {
    if ((event.data as { type?: string } | null)?.type === "KODA_PUSH") void loadNotifications();
  });
}

const subscribe = (fn: () => void) => {
  watch();
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export function useNotifications(): { rows: NotificationRecord[]; unread: number } {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return { rows, unread };
}

/** Test seam: forget everything (the store is one copy per page). */
export function resetNotificationsForTest(): void {
  rows = [];
  unread = 0;
  watching = false;
  changed();
}

/**
 * Which day a notification belongs to, as a person would say it. Thirty rows
 * each stamped "3 h ago" is a wall; a heading per day gives the list a shape.
 */
function dayOf(iso: string): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "Earlier";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date()) - midnight(then)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return then.toLocaleDateString(undefined, { weekday: "long" });
  return then.toLocaleDateString(undefined, { day: "numeric", month: "long" });
}

function byDay(list: NotificationRecord[]): { day: string; rows: NotificationRecord[] }[] {
  const groups: { day: string; rows: NotificationRecord[] }[] = [];
  for (const row of list) {
    const day = dayOf(row.createdAt);
    if (groups.at(-1)?.day === day) groups.at(-1)!.rows.push(row);
    else groups.push({ day, rows: [row] });
  }
  return groups;
}

function whenSent(iso: string): string {
  if (!iso) return "";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const LOOK = {
  plain: {
    head: "flex items-center justify-between gap-3 border-b border-line px-4 py-3",
    title: "font-mono text-xs font-black uppercase tracking-wider text-muted",
    seeAll: "font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:underline dark:text-indigo-400",
    empty: "px-4 py-6 text-center text-sm text-muted",
    scroll: "max-h-96 overflow-y-auto",
    day: "sticky top-0 z-10 bg-surface-muted/95 px-4 py-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-muted backdrop-blur",
    list: "divide-y divide-line",
    row: "w-full px-4 py-3 text-left transition hover:bg-surface-muted focus:outline-none focus-visible:bg-surface-muted",
    rowTitle: "text-ink",
    time: "text-muted",
    body: "text-body",
  },
  glass: {
    head: "flex items-center justify-end px-1 pb-2",
    title: "sr-only",
    seeAll: "koda-press rounded-full px-2.5 py-1 text-xs font-black text-violet-800 hover:bg-white/60",
    empty: `${GLASS_NOTE} text-center`,
    scroll: "space-y-2",
    day: "px-1 pb-1 text-[11px] font-black uppercase tracking-wide text-slate-600",
    list: "divide-y divide-white/70 overflow-hidden rounded-[1.25rem] bg-white/55",
    row: "koda-press w-full px-3 py-2.5 text-left transition active:bg-white/80 focus:outline-none focus-visible:bg-white/80",
    rowTitle: "text-slate-900",
    time: "text-slate-600",
    body: "text-slate-700",
  },
} as const;

/**
 * The list, open. Opening it is reading it: the dot clears at once. But the
 * rows that were new stay marked for as long as it is open — marking
 * everything read must not erase the one thing the reader came for.
 * `onClose` runs before following a row or "See all" (both leave this place).
 */
export function NotificationsPanel({ look = "plain", onClose }: { look?: "plain" | "glass"; onClose(): void }) {
  const s = LOOK[look];
  const { rows: list } = useNotifications();
  const [wasNew, setWasNew] = useState<Set<string>>(new Set());

  useEffect(() => {
    let live = true;
    void (async () => {
      await loadNotifications();
      if (!live || !unread) return;
      const fresh = new Set(rows.filter((row) => !row.read).map((row) => row.id));
      try {
        const history = await markNotificationsRead();
        rows = history.notifications;
        unread = 0;
        changed();
      } catch {
        // Offline: the dot stays, and the next open tries again.
      }
      if (live) setWasNew(fresh);
    })();
    return () => {
      live = false;
    };
  }, []);

  const follow = (path: string, kind?: string) => {
    onClose();
    openNotification(path, kind);
  };

  return (
    <div data-testid="notifications-list">
      <div className={s.head}>
        <h3 className={s.title}>{translate("admin.notificationsBell.notifications")}</h3>
        {/* The list is a glance and the page is a search: it says where the right one is rather than growing into it. */}
        <button type="button" onClick={() => follow("/notifications")} className={s.seeAll}>
          {translate("admin.notificationsBell.seeAll")}
        </button>
      </div>
      {list.length === 0 ? (
        <p className={s.empty}>{translate("admin.notificationsBell.nothingYetKodaWillTellYou")}</p>
      ) : (
        <div className={s.scroll}>
          {byDay(list).map(({ day, rows: group }) => (
            <section key={day}>
              <h4 className={s.day}>{day}</h4>
              <ul className={s.list}>
                {group.map((row) => (
                  <li key={row.id}>
                    {/* A button: every one of these is about something (a child's record, a device, a plan). */}
                    <button type="button" onClick={() => follow(row.path, row.kind)} className={s.row}>
                      <div className="flex items-baseline gap-2">
                        <span aria-hidden className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${wasNew.has(row.id) ? "bg-indigo-500" : "bg-transparent"}`} />
                        <p className={`min-w-0 flex-1 truncate text-sm font-bold ${s.rowTitle}`}>{row.title}</p>
                        <span className={`shrink-0 font-mono text-[10px] ${s.time}`}>{whenSent(row.createdAt)}</span>
                      </div>
                      <p className={`mt-0.5 pl-3.5 text-xs ${s.body}`}>{row.body}</p>
                      {wasNew.has(row.id) && <span className="sr-only">{translate("admin.notificationsBell.new")}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
