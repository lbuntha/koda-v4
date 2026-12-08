import React, { useState } from "react";
import { formatNumber, useT } from "../../lib/i18n";
import { badgeShelf, useBadges, type BadgeRule } from "../../lib/badges";
import { useBadgeFigures } from "../../lib/badgeFigures";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UIButton, UIModal, UIRewardProgress } from "../ui";
import { BadgeCategoryTabs, BadgeCharacterLabel, BadgeIcon, type BadgeCategory } from "../account/BadgeVisuals";
import { ChildPageTitle } from "../learn/ChildLearning";

/**
 * Collections — every badge the family set up, as things to collect.
 *
 * The pictures are the Art library's (a badge rule names `art:<id>`), so the
 * owner adds a collectible by drawing it and making a rule in Admin → Badges.
 * Collected ones come first in full colour; the rest wait as soft shapes with
 * how far along the learner is, because a goal nobody can see is not a goal.
 */
export const CollectionsPage: React.FC = () => {
  const { t } = useT();
  const rules = useBadges();
  const figures = useBadgeFigures();
  const [category, setCategory] = useState<BadgeCategory>("all");
  const shelf = badgeShelf(category === "all" ? rules : rules.filter((rule) => rule.metric === category), figures);
  const earned = shelf.filter((entry) => entry.earned).length;
  const [open, setOpen] = useState<BadgeRule | null>(null);
  const definition = (rule: BadgeRule) => rule.description || t(`stats.amount.${rule.metric}`, { count: rule.threshold });

  return (
    <div className="w-full animate-fadeIn pb-6">
      <header className="space-y-2">
        <ChildPageTitle inBar>{t("collections.title")}</ChildPageTitle>
        <BadgeCategoryTabs value={category} onChange={setCategory} />
        <p className="text-sm text-muted sm:text-base">
          {t("collections.count", { earned: formatNumber(earned), total: formatNumber(shelf.length) })}
        </p>
      </header>

      {shelf.length === 0 && <p className="mt-4 text-sm text-muted">{t("collections.emptyCategory")}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {shelf.map(({ rule, earned: have, standing }) => {
          const art = (
            <span className={`grid size-20 place-items-center sm:size-24 ${have ? "" : "opacity-40 grayscale"}`}>
              <BadgeIcon icon={rule.icon} size={88} className="size-12 text-muted" />
            </span>
          );
          const words = (
            <>
              <span className={`mt-2 block text-center font-semibold leading-tight ${have ? "text-ink" : "text-muted"}`}>{rule.label}</span>
              <BadgeCharacterLabel icon={rule.icon} className="mt-1 block text-center text-xs font-medium text-ink" />
              <span className="mt-1 block text-center text-xs leading-snug text-muted">{definition(rule)}</span>
            </>
          );
          return (
            <li key={rule.id} aria-label={rule.label}>
              {have ? (
                <button
                  type="button"
                  onClick={() => {
                    playSound("pop");
                    setOpen(rule);
                  }}
                  className={`${themeSystem.card("default", "p-3 sm:p-4")} flex h-full w-full flex-col items-center transition hover:-translate-y-0.5 hover:border-violet-300 motion-reduce:transition-none`}
                >
                  {art}
                  {words}
                </button>
              ) : (
                <div className={`${themeSystem.card("default", "p-3 sm:p-4")} flex h-full flex-col items-center bg-surface-muted`}>
                  {art}
                  {words}
                  <UIRewardProgress className="mt-3 w-full" value={standing} max={rule.threshold} label={rule.label} reward={null} tone="primary" />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <UIModal
        isOpen={open !== null}
        onClose={() => setOpen(null)}
        title={open?.label ?? ""}
        maxWidth="max-w-sm"
        tone="plain"
        footer={
          <UIButton variant="primary" onClick={() => setOpen(null)}>
            {t("common.close")}
          </UIButton>
        }
      >
        {open && (
          <div className="flex flex-col items-center text-center">
            <span className="collection-pop grid size-40 place-items-center">
              <BadgeIcon icon={open.icon} size={160} className="size-24 text-violet-500" />
            </span>
            <p className="mt-3 text-sm font-semibold text-violet-700 dark:text-violet-300">{t("collections.collected")}</p>
            <BadgeCharacterLabel icon={open.icon} className="mt-1 text-sm font-medium text-ink" />
            <p className="mt-1 text-body">{definition(open)}</p>
          </div>
        )}
      </UIModal>
    </div>
  );
};
