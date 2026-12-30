import React from "react";
import { Check, Play } from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { UIBadge, UIButton } from "./ThemeUI";
import { UIProgressBar } from "./UIProgressBar";
import { UISkillThumbnail, useHasSkillArtwork } from "./UISkillThumbnail";
import { useT } from "../../lib/i18n";

/**
 * How much room a skill is given.
 *
 *   sm  a row in a list of subjects — art, name, progress, chevron
 *   md  a poster in a grid — 16:9 art above name, tagline, progress, action
 *   lg  the top of one skill's page — the whole picture beside its name and one big action
 *
 * The same three words the button scale uses, and for the same reason: a skill
 * appears on four surfaces in this app and each one had built its own. Home had
 * a row, the catalog had a poster *and* a hand-built "Continue learning"
 * banner, and the skill page had a second hand-built banner — four layouts,
 * four progress bars at four different heights, four type scales, and any fix
 * to one of them silently not applied to the other three.
 */
export type SkillCardSize = "sm" | "md" | "lg";

export interface UISkillCardProps {
  size?: SkillCardSize;
  title: string;
  tagline?: string;
  thumbnail?: string;
  fallbackIconName?: string;
  category: string;
  subjectName?: string;
  ages?: [number, number];
  lessonCount: number;
  completedLessons?: number;
  /** Derived from the lesson counts when omitted. */
  progressPercent?: number;
  status?: "draft" | "published";
  registered?: boolean;
  registering?: boolean;
  /** `lg`: the line above the title: whose grade it is, the ages, a draft marker. */
  badges?: React.ReactNode;
  /** `lg`: a line above the button, for a path that is finished or not open yet. */
  footnote?: React.ReactNode;
  /** `lg`: quieter ways in, after the main button. */
  actions?: React.ReactNode;
  /** `sm`: how many lessons are open to this learner right now. */
  readyCount?: number;
  /** Overrides the label the card would pick from its own progress. */
  actionLabel?: string;
  onOpen(): void;
  onRegister?(): void;
  className?: string;
}

/**
 * Shared skill card — the one place a skill is drawn.
 *
 * Artwork owns the full card width at the 16:9 a store listing is drawn to, so
 * conforming art fills the window exactly with nothing trimmed. Art drawn to
 * another shape is cropped from the centre rather than letterboxed — a card
 * whose picture floats in a band of background reads as broken, and the middle
 * of a canvas is where its title sits.
 */
export const UISkillCard: React.FC<UISkillCardProps> = ({
  size = "md",
  title,
  tagline,
  thumbnail,
  fallbackIconName,
  category,
  subjectName,
  ages,
  lessonCount,
  completedLessons = 0,
  progressPercent,
  status = "published",
  registered = true,
  registering = false,
  badges,
  footnote,
  actions,
  readyCount = 0,
  actionLabel,
  onOpen,
  onRegister,
  className = "",
}) => {
  const hasArtwork = useHasSkillArtwork(thumbnail);
  const { t } = useT();
  const percent =
    progressPercent ?? (lessonCount ? Math.round((completedLessons / lessonCount) * 100) : 0);
  const complete = percent === 100;
  const label =
    actionLabel ??
    t(!registered ? "skillCard.add" : complete ? "skillCard.review" : completedLessons > 0 ? "skillCard.continue" : "skillCard.open");
  const act = registered ? onOpen : onRegister;

  /*
   * A row. The whole card is the control, because at this height there is no
   * room for an action beside the name and nothing else on the row is a target.
   */
  if (size === "sm") {
    return (
      <button
        type="button"
        /* `act`, not `onOpen`: in a catalogue this row may be a skill the
           learner has not added yet, and pressing it there means "add it" — the
           same thing pressing the poster means. */
        onClick={act}
        aria-label={`${label} ${title}`}
        className={`${themeSystem.card("interactive")} flex w-full items-center gap-3 p-3 text-left ${className}`}
      >
        {/* One frame for every row: square art and 16:9 art used to come out at
            different widths, so the titles beside them did not line up. */}
        <span className="relative block h-14 w-20 shrink-0 overflow-hidden rounded-xl">
          <UISkillThumbnail
            thumbnail={thumbnail}
            fallbackIconName={fallbackIconName}
            category={category}
            size="sm"
            fill
            cover
          />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 flex-1 truncate text-sm font-black text-ink">{title}</h3>
            {readyCount > 0 && (
              <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                {t("skillCard.ready", { count: readyCount })}
              </span>
            )}
          </div>

          {/* Only where one is passed: Home's subject rows are a list of things
              the learner already has, and a tagline there is a sentence they
              have read every day. A catalogue row is a skill they are deciding
              about, so it needs the line. */}
          {subjectName && <p className="mt-1 text-xs text-muted">{subjectName}</p>}
          {tagline && (
            <p className="mt-0.5 truncate text-[13px] leading-snug text-muted">{tagline}</p>
          )}

          {/* A skill the learner has added always shows how far they are, from
              0 — "which of my skills have I finished?" has to be answerable
              from the list. One they have not added counts its lessons instead,
              because an empty bar there would read as a score. */}
          {registered ? (
            <div className="mt-1.5 flex items-center gap-2">
              <UIProgressBar value={percent} max={100} size="sm" className="flex-1" />
              <span className="shrink-0 text-[11px] font-bold text-muted tabular-nums">
                {completedLessons}/{lessonCount}
              </span>
            </div>
          ) : (
            <p className="mt-1 text-[11px] font-bold text-muted">{t("skillCard.lessons", { count: lessonCount })}</p>
          )}
        </div>

        {registered ? (
          /* A play mark, as the Today rows have: the row is the control. */
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-indigo-600 px-3 py-1.5 text-xs font-black text-white">
            {registering ? t("skillCard.adding") : label}
          </span>
        )}
      </button>
    );
  }

  /*
   * The top of a skill's page: the whole picture, the name, and one button that
   * says what it opens. Nothing is laid over the picture, and progress appears
   * only once there is some — an empty bar told a new child nothing.
   */
  if (size === "lg") {
    return (
      <section
        className={`grid overflow-hidden rounded-4xl border-2 border-line bg-surface md:min-h-88 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] ${className}`}
        aria-label={title}
      >
        <span aria-hidden="true" className={`relative order-first block md:order-last ${hasArtwork ? "aspect-[2/1] md:aspect-auto" : "h-36 md:h-auto"}`}>
          <span className="absolute inset-0">
            <UISkillThumbnail thumbnail={thumbnail} fallbackIconName={fallbackIconName} category={category} size="lg" fill cover />
          </span>
        </span>
        <div className="flex min-w-0 flex-col justify-center gap-3 p-5 sm:p-8 lg:p-10">
          {badges && <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-base font-bold text-body">{badges}</div>}
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-ink lg:text-5xl">{title}</h1>
          {tagline && <p className="line-clamp-2 text-lg font-semibold text-body lg:text-xl">{tagline}</p>}
          {completedLessons > 0 && (
            <UIProgressBar
              className="w-full max-w-md"
              size="lg"
              value={percent}
              max={100}
              label={t("skillCard.progress", { title })}
              caption={t("skillCard.lessonsComplete", { done: completedLessons, total: lessonCount })}
            />
          )}
          {footnote && <p className="text-base font-semibold text-body">{footnote}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <UIButton
              size="lg"
              className="h-auto min-h-14 w-full whitespace-normal text-left sm:w-auto"
              icon={<Play className="fill-current" aria-hidden="true" />}
              onClick={act}
              disabled={registering}
            >
              {registering ? t("skillCard.adding") : label}
            </UIButton>
            {actions}
          </div>
        </div>
      </section>
    );
  }

  /*
   * A poster in a grid, as the Library shows a book and Trace a collection: the
   * artwork edge to edge with small labels on it, then the name, how far the
   * learner is, and one round way in.
   */
  return (
    <article
      className={`group grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-2xl border-2 border-line bg-surface text-left transition hover:border-indigo-300 ${className}`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("subjectCard.open", { subject: title })}
        /* Drawn artwork earns 16:9. A fallback glyph on a gradient does not —
           full-bleed on a phone that is a third of the screen carrying one
           symbol, which is what every skill looks like before it has art. */
        className={`relative block w-full overflow-hidden ${
          hasArtwork ? "aspect-[16/9]" : "aspect-[3/1]"
        } focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500`}
      >
        <UISkillThumbnail
          thumbnail={thumbnail}
          fallbackIconName={fallbackIconName}
          category={category}
          size="lg"
          fill
          cover
          className="transition-transform duration-200 group-hover:scale-[1.03]"
        />
        {/* Bottom, not top: a skill's drawn artwork carries its own name in the top corner. */}
        {/* The subject only — the same word as the chip that filters to it. An
            unfiled skill has none, and the art's own label ("Operations",
            "Skill") matched no chip, so it shows nothing rather than a third
            vocabulary. */}
        {subjectName && (
          <span className="absolute bottom-3 left-3 max-w-[70%] truncate rounded-full bg-white/95 px-3 py-1 text-[11px] font-black text-slate-900">
            {subjectName}
          </span>
        )}
        {status === "draft" ? (
          <UIBadge variant="warning" className="absolute right-3 top-3">
            {t("skillCard.draft")}
          </UIBadge>
        ) : (
          complete && (
            <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
          )
        )}
      </button>

      <div className="flex flex-col gap-2 p-3">
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          {/*
            * Sized for a phone, where this poster is the full width of the
            * screen and its tagline is the only sentence describing the skill.
            */}
          <h3 className="line-clamp-2 text-lg font-extrabold leading-tight text-ink">{title}</h3>
          {tagline && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{tagline}</p>}
        </button>

        {/* Every added skill carries its bar, from 0, so a learner can see at a
            glance where each of their skills stands. Not on one they have not added. */}
        {registered && <UIProgressBar value={percent} max={100} size="sm" label={t("skillCard.progress", { title })} />}

        <div className="mt-auto flex min-h-10 items-center justify-between gap-3">
          {/* Progress on an added skill; the lesson count and ages on one still to add. */}
          <span
            className={`min-w-0 truncate text-sm font-semibold tabular-nums ${complete ? "text-emerald-700 dark:text-emerald-400" : "text-muted"}`}
          >
            {registered
              ? complete
                ? t("skillCard.done")
                : t("skillCard.xOfYDone", { done: completedLessons, total: lessonCount })
              : `${t("skillCard.lessons", { count: lessonCount })}${ages ? ` · ${t("skillCard.ages", { from: ages[0], to: ages[1] })}` : ""}`}
          </span>
          {registered ? (
            /* Words, not an arrow: "Play" or "Continue" says what the tap does,
               and the button is big enough to hit first time. */
            <UIButton
              type="button"
              variant={completedLessons > 0 && !complete ? "primary" : "light"}
              size="sm"
              className="h-[42px] shrink-0 pointer-coarse:h-11"
              icon={<Play className="fill-current" aria-hidden="true" />}
              onClick={act}
              aria-label={`${label} ${title}`}
            >
              {label}
            </UIButton>
          ) : (
            <UIButton
              type="button"
              variant="light"
              /* The arrow's height: the icon size is 42px (44px under a finger), so
                 a card reads the same whether its skill is added or not. */
              className="h-[42px] shrink-0 !py-0 pointer-coarse:h-11"
              onClick={act} isLoading={registering} aria-label={`${label} ${title}`}>
              {label}
            </UIButton>
          )}
        </div>
      </div>
    </article>
  );
};
