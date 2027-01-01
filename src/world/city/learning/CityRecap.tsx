import type { PlanLessonLabel } from "../../../components/learn/TodayPlanCard";
import { LevelSteps, type Level } from "../../../components/learn/LevelSteps";
import { UIUnitPicture } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import type { PlanStep } from "../../../lib/todayPlan";
import { GlassNextCard } from "../../../skills/kit/world3d/ui/GlassNextCard";
import { GlassRecap, GlassRecapLine, GlassRecapSection } from "../../../skills/kit/world3d/ui/GlassRecap";
import type { CityPlaceId } from "../places";
import type { Growth } from "./growth";

/** At most this many lines in each part, so the card stays short on a phone. */
const MAX_LINES = 3;

/**
 * SC9-02 · "How did it go?" when Koda is back at the door after studying.
 *
 * Draws today's growth (SC9-00) on the shared glass recap: what the child
 * practised, what got easier — fixed and remembered kept apart — and the
 * plan's next step with its reason (SC9-01). When nothing got easier yet it
 * says how long they worked instead; it never makes progress up. No coins,
 * no ranking, nothing about other children.
 */
export function CityRecap({ growth, place, steps, lessonLabel, next, onNext, onDone, onHome }: {
  /** growthFor(…, days: 1): today only. */
  growth: Growth;
  place?: CityPlaceId;
  /** Today's plan steps, for book titles. */
  steps: readonly PlanStep[];
  lessonLabel(ref: string): PlanLessonLabel | null;
  /** The next unfinished step's title and reason; none when the day is done. */
  next: { title: string; reason: string; level?: Level } | null;
  onNext(): void;
  onDone(): void;
  /** Walk home: the main choice once the whole day is done. */
  onHome?(): void;
}) {
  const { t } = useT();
  const titleOf = (ref: string) => lessonLabel(ref)?.title;

  const practised = [
    ...growth.practised.lessons.flatMap((l) => {
      const text = titleOf(`${l.skillId}/${l.lessonId}`);
      if (!text) return [];
      const rounds = t("world.city.recap.rounds", { count: l.rounds });
      return [{ text, value: l.minutes > 0 ? `${rounds} · ${t("world.city.recap.minutes", { count: l.minutes })}` : rounds }];
    }),
    ...growth.practised.books.flatMap((b) => {
      const text = steps.find((s) => s.kind === "read" && s.bookId === b.bookId)?.title;
      return text && b.pages > 0 ? [{ text, value: t("world.city.recap.pages", { count: b.pages }) }] : [];
    }),
  ].slice(0, MAX_LINES);

  const seen = new Set<string>();
  const once = (text: string | undefined) => (text && !seen.has(text) ? (seen.add(text), true) : false);
  const easier = [
    ...growth.fixed.flatMap((f) => {
      const text = titleOf(f.key);
      return once(text) ? [{ text: text!, tag: { label: t("world.city.recap.fixed"), tone: "emerald" as const } }] : [];
    }),
    ...growth.remembered.flatMap((r) => {
      const text = titleOf(`${r.skillId}/${r.lessonId}`);
      return once(text) ? [{ text: text!, tag: { label: t("world.city.recap.remembered"), tone: "violet" as const } }] : [];
    }),
  ].slice(0, MAX_LINES);

  const minutes = growth.practised.minutes;
  return (
    <GlassRecap
      title={t("world.city.recap.title")}
      subtitle={place ? t("world.city.recap.from", { place: t(`world.city.place.${place}`) }) : undefined}
      primary={next ? { label: t("world.city.recap.nextStep"), onClick: onNext }
        : onHome ? { label: t("world.city.travel.home"), onClick: onHome }
        : { label: t("world.city.recap.done"), onClick: onDone }}
      secondary={next || onHome ? { label: t("world.city.recap.done"), onClick: onDone } : undefined}>
      {practised.length > 0 && (
        <GlassRecapSection label={t("world.city.recap.practised")}>
          {practised.map((line) => <GlassRecapLine key={line.text} {...line} />)}
        </GlassRecapSection>
      )}
      {easier.length > 0 ? (
        <GlassRecapSection label={t("world.city.recap.easier")} tone="emerald">
          {easier.map((line) => <GlassRecapLine key={`${line.tag.label}-${line.text}`} {...line} />)}
        </GlassRecapSection>
      ) : (
        <GlassRecapSection label={t("world.city.recap.today")} tone="emerald">
          <p className="text-[15px] leading-snug">
            {minutes > 0 ? t("world.city.recap.effort", { count: minutes }) : t("world.city.return.done")}
          </p>
        </GlassRecapSection>
      )}
      <GlassRecapSection label={t("world.city.recap.next")} tone="sky">
        {next ? <>
          <GlassNextCard title={next.title}
            picture={next.level && <UIUnitPicture unitId={next.level.unitId} icons={next.level.icons} className="size-14" />}>
            {next.level && <LevelSteps glass level={next.level} />}
          </GlassNextCard>
          <p className="text-sm leading-relaxed text-slate-600">{next.reason}</p>
        </> : <p className="text-[15px] leading-snug">{t("world.city.return.allDone")}</p>}
      </GlassRecapSection>
    </GlassRecap>
  );
}
