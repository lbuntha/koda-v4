import React from "react";
import { BookOpen, ChevronRight, Lightbulb, Puzzle, Sparkles, X } from "lucide-react";
import { useT } from "../lib/i18n";
import { itemKey } from "../lib/whatsNew";
import { Picture } from "../library/Picture";
import { UIArtIcon, UIButton, UISkillThumbnail } from "./ui";
import { NewsCover, useNews, type NewsFor } from "./useNews";

const ICON = { skill: Lightbulb, book: BookOpen, rebus: Puzzle } as const;

/** Rows under the lead item; more than this and the card stops being news. */
const MORE_SHOWN = 3;

interface WhatsNewProps extends NewsFor {
  /** A learner's Home: every new thing as a cover in one swipe row, instead of one lead and rows. */
  layout?: "card" | "row";
}

/**
 * "New on Koda" — a card on Home for a skill, a book or a Rebus release an
 * admin published in the last few days.
 *
 * Drawn as a plain surface card, like the rest of Home, so it reads as part of
 * the page rather than an advert over it: the newest item leads with its art,
 * name, one line about it and a single button; anything else new is a short
 * list of rows underneath.
 *
 * It stays up for those days whether or not the learner has opened the new
 * thing. The close button hides what is on it for this learner; anything
 * published after that brings the card back.
 */
export const WhatsNew: React.FC<WhatsNewProps> = ({ layout = "card", ...source }) => {
  const { t } = useT();
  const { fresh, name, when, about, open, close } = useNews(source);
  const { who, skills } = source;

  if (!who || fresh.length === 0) return null;

  const [lead, ...others] = fresh;
  const entry = lead.kind === "skill" ? skills.get(lead.id) : undefined;

  if (layout === "row") {
    const tint = { skill: "bg-purple-50 dark:bg-purple-500/10", book: "bg-pink-50 dark:bg-pink-500/10", rebus: "bg-cyan-50 dark:bg-cyan-500/10" } as const;
    return (
      <section aria-label={t("whatsNew.title")} className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold leading-tight text-ink">
            <UIArtIcon id="kit-sparkle" className="h-6 w-6" />
            {t("whatsNew.title")}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={t("whatsNew.dismiss")}
            className="-mr-1.5 grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {/* A swipe row, edge to edge on a phone: the next cover peeks in, so there is clearly more. */}
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {fresh.slice(0, 8).map((item) => (
            <li key={itemKey(item)} className="w-44 shrink-0 snap-start">
              <button
                type="button"
                onClick={() => open(item)}
                aria-label={t(`whatsNew.open.${item.kind}`, { name: name(item) })}
                className="flex h-full w-full flex-col overflow-hidden rounded-2xl border-2 border-line bg-surface text-left transition hover:border-indigo-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span aria-hidden="true" className={`relative grid h-28 shrink-0 place-items-center overflow-hidden ${tint[item.kind]}`}>
                  <NewsCover item={item} skill={item.kind === "skill" ? skills.get(item.id) : undefined} />
                  <span className="absolute left-2 top-2 rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow">
                    {t("whatsNew.newTag")}
                  </span>
                </span>
                <span className="block p-2.5">
                  {/* The NEW tag already says what this row is, so under the name there is only the day. */}
                  <span className="line-clamp-2 text-sm font-bold leading-snug text-ink">{name(item)}</span>
                  <span className="block text-xs text-muted">{when(item)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const LeadIcon = ICON[lead.kind];
  const glyph = <LeadIcon className="h-8 w-8 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />;
  const art = entry ? (
    <UISkillThumbnail thumbnail={entry.thumbnail} fallbackIconName={entry.iconName} category={entry.category} size="lg" fill cover />
  ) : lead.kind === "book" && lead.picture ? (
    <Picture key={lead.picture} name={lead.picture} whole />
  ) : (
    <span className="grid h-full w-full place-items-center">{glyph}</span>
  );

  return (
    <section aria-label={t("whatsNew.title")} className="overflow-hidden rounded-2xl border-2 border-line bg-surface">
      <header className="flex items-center justify-between gap-3 px-4 pt-3 sm:px-5">
        <h2 className="inline-flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {t("whatsNew.title")}
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label={t("whatsNew.dismiss")}
          className="-mr-1.5 grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <div className="flex flex-col gap-4 px-4 pb-4 pt-2 sm:flex-row sm:items-center sm:px-5 sm:pb-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span
            aria-hidden="true"
            className="block h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-line bg-indigo-50 dark:bg-indigo-500/10 sm:h-24 sm:w-24"
          >
            {art}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-muted">
              <span className="text-indigo-600 dark:text-indigo-300">{t(`whatsNew.kind.${lead.kind}`)}</span>
              <span aria-hidden="true"> · </span>
              {when(lead)}
            </p>
            <h3 className="mt-0.5 line-clamp-2 text-lg font-extrabold leading-snug text-ink sm:text-xl">{name(lead)}</h3>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted">{about(lead)}</p>
          </div>
        </div>
        <UIButton variant="primary" className="w-full shrink-0 sm:w-auto" onClick={() => open(lead)}>
          {t(`whatsNew.action.${lead.kind}`)}
        </UIButton>
      </div>

      {others.length > 0 && (
        <ul className="border-t-2 border-line" aria-label={t("whatsNew.alsoNew")}>
          {others.slice(0, MORE_SHOWN).map((item) => {
            const Icon = ICON[item.kind];
            return (
              <li key={itemKey(item)} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => open(item)}
                  aria-label={t(`whatsNew.open.${item.kind}`, { name: name(item) })}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-surface-muted focus:outline-none focus-visible:bg-surface-muted sm:px-5"
                >
                  {item.kind === "book" && item.picture ? (
                    <span aria-hidden="true" className="block h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-muted">
                      <Picture key={item.picture} name={item.picture} whole />
                    </span>
                  ) : (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">{name(item)}</span>
                    <span className="block text-xs text-muted">
                      {t(`whatsNew.kind.${item.kind}`)} · {when(item)}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
