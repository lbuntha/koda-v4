import type { ReactNode } from "react";
import { useT } from "../../lib/i18n";
import type { ShareActivity } from "../../lib/shopShares";
import { UIButton } from "../ui";

/**
 * What this child shared and was offered in the last 30 days, and what
 * happened: waiting, taken, or stopped. "For you" first: those can be taken.
 */
export function SharingTab({
  activity,
  picture,
  name,
  has,
  onTake,
}: {
  activity: ShareActivity[] | "offline" | null;
  /** The item's picture, drawn as the Shop draws it; null when it is not for sale any more. */
  picture: (itemId: string) => ReactNode;
  name: (itemId: string) => string;
  /** Whether the child owns this item already (then an offer cannot be taken). */
  has: (itemId: string) => boolean;
  onTake: (itemId: string) => void;
}) {
  const { t } = useT();
  if (activity === null) return <p className="p-6 text-center text-sm text-muted">{t("shop.sharing.loading")}</p>;
  if (activity === "offline") return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("shop.sharing.offline")}</p>;
  if (!activity.length) return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted" data-testid="sharing-empty">{t("shop.sharing.nothing")}</p>;

  const who = (a: ShareActivity) => a.who ?? t("shop.share.aBuddy");
  const deal = (a: ShareActivity) => (a.discount === 100 ? t("shop.sharing.gift") : t("shop.sharing.off", { n: a.discount }));
  const chip = (text: string, tone: "violet" | "emerald" | "muted") => (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
        tone === "violet"
          ? "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
          : tone === "emerald"
            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            : "bg-surface-muted text-muted"
      }`}
    >
      {text}
    </span>
  );
  const row = (a: ShareActivity, end: ReactNode) => (
    <li key={a.id} className="flex items-center gap-3 px-3 py-2.5" data-testid={`sharing-${a.id}`}>
      <span className="w-12 shrink-0">{picture(a.itemId)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-ink">{name(a.itemId)}</p>
        <p className="truncate text-sm text-muted">
          {a.direction === "in" ? t("shop.sharing.from", { name: who(a) }) : t("shop.sharing.to", { name: who(a) })} · {deal(a)}
        </p>
      </div>
      {end}
    </li>
  );
  const incoming = activity.filter((a) => a.direction === "in");
  const outgoing = activity.filter((a) => a.direction === "out");

  return (
    <div className="space-y-4" data-testid="sharing-tab">
      {incoming.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{t("shop.sharing.forYou")}</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {incoming.map((a) =>
              row(
                a,
                a.state === "taken" ? (
                  chip(t("shop.sharing.youTook"), "emerald")
                ) : a.state === "theyHave" || has(a.itemId) ? (
                  chip(t("shop.sharing.youHave"), "muted")
                ) : (
                  <UIButton size="sm" onClick={() => onTake(a.itemId)}>
                    {t("shop.sharing.take")}
                  </UIButton>
                ),
              ),
            )}
          </ul>
        </section>
      ) : null}
      {outgoing.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{t("shop.sharing.youShared")}</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {outgoing.map((a) =>
              row(
                a,
                a.state === "taken"
                  ? chip(t("shop.sharing.took", { name: who(a) }), "emerald")
                  : a.state === "stopped"
                    ? chip(t("shop.sharing.stopped"), "muted")
                    : a.state === "theyHave"
                      ? chip(t("shop.sharing.hasIt", { name: who(a) }), "muted")
                    : chip(t("shop.sharing.waiting"), "violet"),
              ),
            )}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** The small mark on a picture in My things: who gave it, or how often it was shared. */
export function sharingMark(activity: ShareActivity[] | "offline" | null, itemId: string, t: (k: string, v?: Record<string, string | number>) => string): string | null {
  if (!Array.isArray(activity)) return null;
  const gift = activity.find((a) => a.itemId === itemId && a.direction === "in" && a.state === "taken" && a.discount === 100);
  if (gift) return t("shop.sharing.markGift", { name: gift.who ?? t("shop.share.aBuddy") });
  const taken = activity.filter((a) => a.itemId === itemId && a.direction === "out" && a.state === "taken").length;
  if (taken) return t("shop.sharing.markShared", { n: taken });
  return activity.some((a) => a.itemId === itemId && a.direction === "out" && a.state === "waiting") ? t("shop.sharing.waiting") : null;
}
