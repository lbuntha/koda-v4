/**
 * Play together: every game friends can play together, in one place.
 *
 * One door in (a code joins any room — Rebus Rush or a lesson race; the room
 * itself says which), then a tile per game that can open a room, then playing
 * side by side on one phone. Which games appear is not decided here: App passes
 * the skills whose "Play together" switch is on (`group/raceable.ts`), so a
 * skill joins this page the day it is switched on.
 */

import React from "react";
import { ChevronRight, LogIn, Smartphone } from "lucide-react";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { playSound } from "../utils/audio";
import { UIArtIcon, UISkillThumbnail } from "../components/ui";
import { DiscoveryPlaceHeader } from "../components/learn/DiscoveryPlaceHeader";
import { useSkillCatalog } from "../lib/useSkillCatalog";

export interface PlayTogetherPageProps {
  /** Rooms over the internet are allowed: signed in, and the grown-up left "Play with others" on. */
  online: boolean;
  /** Rebus Rush is switched on (rooms and one-phone turns). */
  rebus: boolean;
  /** Skills whose lessons can be raced, in the order to show them. */
  skillIds: readonly string[];
  onJoin(): void;
  onHostRebus(): void;
  onHostSkill(skillId: string): void;
  onOnePhone(): void;
}

const NO_LEVELS: Record<number, number> = {};

export const PlayTogetherPage: React.FC<PlayTogetherPageProps> = ({ online, rebus, skillIds, onJoin, onHostRebus, onHostSkill, onOnePhone }) => {
  const { t } = useT();
  const { skills } = useSkillCatalog(NO_LEVELS);
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const games = skillIds.flatMap((id) => {
    const skill = byId.get(id);
    return skill ? [skill] : [];
  });
  const tap = (go: () => void) => () => {
    playSound("pop");
    go();
  };
  const tile = themeSystem.card("interactive", "flex min-h-11 w-full items-center gap-3 p-3 text-left");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-24 animate-fadeIn">
      <DiscoveryPlaceHeader title={t("together.title")} subtitle={t("together.subtitle")} />

      {online ? (
        <>
          {/* The one door: any code, any game. */}
          <button
            type="button"
            onClick={tap(onJoin)}
            className="flex w-full items-center gap-4 rounded-3xl bg-violet-600 p-4 text-left text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 motion-reduce:transition-none dark:bg-violet-500"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
              <LogIn className="size-7" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{t("together.join")}</span>
              <span className="block text-sm text-white/85">{t("together.joinNote")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </button>

          {(rebus || games.length > 0) && (
            <section className="space-y-2.5" aria-labelledby="together-start">
              <div>
                <h2 id="together-start" className="text-lg font-bold leading-tight text-ink">{t("together.start")}</h2>
                <p className="text-sm text-muted">{t("together.startNote")}</p>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {rebus && (
                  <li>
                    <button type="button" onClick={tap(onHostRebus)} className={tile}>
                      <UIArtIcon id="discovery-rebus-rush" className="size-14 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{t("rebus.entryTitle")}</span>
                        <span className="block truncate text-sm text-muted">{t("together.rebusNote")}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
                    </button>
                  </li>
                )}
                {games.map((skill) => (
                  <li key={skill.id}>
                    <button type="button" onClick={tap(() => onHostSkill(skill.id))} className={tile}>
                      <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
                        <UISkillThumbnail thumbnail={skill.thumbnail} fallbackIconName={skill.iconName} category={skill.category} fill cover />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{skill.name}</span>
                        <span className="block truncate text-sm text-muted">{t("together.raceNote")}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <p className={themeSystem.flash("info")}>{t("together.offFor")}</p>
      )}

      {rebus && (
        <section className="space-y-2.5" aria-labelledby="together-phone">
          <h2 id="together-phone" className="text-lg font-bold leading-tight text-ink">{t("together.onePhone")}</h2>
          <button type="button" onClick={tap(onOnePhone)} className={tile}>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Smartphone className="size-7" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{t("rebus.entryTitle")}</span>
              <span className="block text-sm text-muted">{t("together.onePhoneNote")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </section>
      )}
    </div>
  );
};
