import React, { useSyncExternalStore } from "react";
import { Gift, RotateCcw, Star } from "lucide-react";
import { UIRewardIcon } from "../ui/UIRewardIcon";

import { usePermissions } from "../../lib/sync";
import { ScoringAPI, type ScoringConfig } from "../../lib/scoring";
import { StreakAPI, type StreakConfig } from "../../lib/streak";
import { CoinsAPI, type CoinsConfig } from "../../lib/coins";
import { themeSystem } from "../../lib/themeSystem";
import { playSound } from "../../utils/audio";
import { UISectionHeader, UIToggle } from "../ui";
import { NoAccess } from "./NoAccess";
import { ScoringSimulator } from "./ScoringSimulator";

import { translate } from "../../lib/i18n";

const k = (key: string) => translate(`admin.scoringPage.${key}`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number) => `${v}`;

/** One numeric scoring control: a slider and the value it is set to. */
const ScoringSlider: React.FC<{
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format(value: number): string;
  onChange(value: number): void;
}> = ({ label, description, value, min, max, step, format, onChange }) => (
  <div className="bg-surface-muted border border-line rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
    <div className="min-w-0">
      <h4 className="text-sm font-bold text-ink font-mono">{label}</h4>
      <p className="text-xs text-muted">{description}</p>
    </div>
    <div className="flex items-center gap-3 sm:shrink-0">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="min-w-0 flex-1 sm:w-36 sm:flex-none accent-indigo-600"
        aria-label={label}
      />
      <span className="w-14 text-right text-sm font-mono font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
        {format(value)}
      </span>
    </div>
  </div>
);

/** An on/off rule with its explanation, in the same box as the sliders. */
const ScoringSwitch: React.FC<{ label: string; description: string; checked: boolean; onChange(): void }> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <div className="bg-surface-muted border border-line rounded-2xl p-4 flex items-center justify-between gap-4">
    <div className="min-w-0">
      <h4 className="text-sm font-bold text-ink font-mono">{label}</h4>
      <p className="text-xs text-muted">{description}</p>
    </div>
    <UIToggle
      checked={checked}
      onChange={() => {
        playSound("pop");
        onChange();
      }}
      label={label}
    />
  </div>
);

const Card: React.FC<{ title: string; subtitle: string; icon: React.ReactNode; children: React.ReactNode }> = ({
  title,
  subtitle,
  icon,
  children,
}) => (
  <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`)}>
    <UISectionHeader title={title} subtitle={subtitle} icon={icon} />
    <div className="space-y-3">{children}</div>
  </section>
);

/**
 * XP, the streak and coins, on one page.
 *
 * Three stores, one economy: XP is the learning score and is never spent; the
 * streak is the habit; coins are earned beside XP from the same stars and are
 * the one thing a child spends (docs/superpowers/specs/2026-12-07-gamification-
 * design.md). The stars card is shared on purpose — a round pays
 * `xpPerLevel × share` in XP and `perRound × share` in coins — so there is one
 * star rule rather than two that drift.
 *
 * Every value is the deployment's: one operator sets it, every family inherits
 * it (`deploymentRules.ts`), and the server checks `system:write` on the way in.
 */
export const ScoringPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  useSyncExternalStore(ScoringAPI.subscribe, ScoringAPI.version);
  useSyncExternalStore(StreakAPI.subscribe, StreakAPI.version);
  useSyncExternalStore(CoinsAPI.subscribe, CoinsAPI.version);
  const { can } = usePermissions();

  if (!can("system:write")) {
    return (
      <NoAccess
        title={translate("admin.scoringPage.scoringXp")}
        permission="system:write"
        what={translate("admin.scoringPage.whatAFinishedLevelPaysIs")}
      />
    );
  }

  const xp = ScoringAPI.current();
  const streak = StreakAPI.current();
  const coins = CoinsAPI.current();
  const setXp = (patch: Partial<ScoringConfig>) => ScoringAPI.update(patch);
  const setStreak = (patch: Partial<StreakConfig>) => StreakAPI.update(patch);
  const setCoins = (patch: Partial<CoinsConfig>) => CoinsAPI.update(patch);
  // Coins only: resetting must never re-price XP or the streak the owner has set.
  const edited = CoinsAPI.isEdited();
  const coinsOn = coins.enabled;

  return (
    <div className={embedded ? "space-y-6" : "max-w-3xl mx-auto space-y-6"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {!embedded && <h2 className={themeSystem.typography("h2")}>{k("pageTitle")}</h2>}
          <p className={themeSystem.typography("body-sm", embedded ? "" : "mt-1")}>{k("pageIntro")}</p>
        </div>
        {edited && (
          <button
            type="button"
            onClick={() => {
              CoinsAPI.reset();
              playSound("pop");
            }}
            className={themeSystem.button("secondary", "sm")}
          >
            <RotateCcw />
            {k("resetCoins")}
          </button>
        )}
      </div>

      <Card title={k("stars")} subtitle={k("starsSub")} icon={<Star className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />}>
        <ScoringSlider label={k("threeStarsAt")} description={k("firstTryAccuracyNeededForA")} value={xp.threeStarAt} min={0.5} max={1} step={0.05} format={pct} onChange={(v) => setXp({ threeStarAt: v })} />
        <ScoringSlider label={k("twoStarsAt")} description={k("belowThisARoundEarnsOne")} value={xp.twoStarAt} min={0} max={0.95} step={0.05} format={pct} onChange={(v) => setXp({ twoStarAt: v })} />
        <ScoringSlider label={k("twoStarShare")} description={k("twoStarShareHelp")} value={xp.twoStarShare} min={0} max={1} step={0.05} format={pct} onChange={(v) => setXp({ twoStarShare: v })} />
        <ScoringSlider label={k("oneStarShare")} description={k("sameForARoundBelowThe")} value={xp.oneStarShare} min={0} max={1} step={0.05} format={pct} onChange={(v) => setXp({ oneStarShare: v })} />
      </Card>

      <Card title={k("roundPays")} subtitle={k("roundPaysSub")} icon={<UIRewardIcon kind="coins" size={20} />}>
        <ScoringSlider label={k("xpPerLevel")} description={k("whatOneFinishedLevelIsWorth")} value={xp.xpPerLevel} min={0} max={200} step={5} format={(v) => `${v} XP`} onChange={(v) => setXp({ xpPerLevel: v })} />
        <ScoringSwitch label={k("countCoins")} description={k("countCoinsHelp")} checked={coinsOn} onChange={() => setCoins({ enabled: !coinsOn })} />
        {coinsOn && (
          <>
            <ScoringSlider label={k("coinsPerRound")} description={k("coinsPerRoundHelp")} value={coins.perRound} min={0} max={50} step={1} format={num} onChange={(v) => setCoins({ perRound: v })} />
            <ScoringSlider label={k("belowGrade")} description={k("belowGradeHelp")} value={coins.belowGradeShare} min={0} max={1} step={0.05} format={pct} onChange={(v) => setCoins({ belowGradeShare: v })} />
            <ScoringSlider label={k("aboveGrade")} description={k("aboveGradeHelp")} value={coins.aboveGradeShare} min={1} max={3} step={0.1} format={pct} onChange={(v) => setCoins({ aboveGradeShare: v })} />
            <ScoringSlider label={k("pagesPerCoin")} description={k("pagesPerCoinHelp")} value={coins.pagesPerCoin} min={1} max={10} step={1} format={num} onChange={(v) => setCoins({ pagesPerCoin: v })} />
            <ScoringSlider label={k("bookMin")} description={k("bookMinHelp")} value={coins.bookMin} min={0} max={50} step={1} format={num} onChange={(v) => setCoins({ bookMin: v })} />
            <ScoringSlider label={k("bookMax")} description={k("bookMaxHelp")} value={coins.bookMax} min={0} max={100} step={1} format={num} onChange={(v) => setCoins({ bookMax: v })} />
            <ScoringSlider label={k("dailyCap")} description={k("dailyCapHelp")} value={coins.dailyCap} min={10} max={500} step={10} format={num} onChange={(v) => setCoins({ dailyCap: v })} />
          </>
        )}
      </Card>

      <Card title={k("learningStreak")} subtitle={k("oneDayOfPracticeInAny")} icon={<UIRewardIcon kind="streak" size={20} />}>
        <ScoringSwitch label={k("countStreaks")} description={k("offHidesTheFlameEverywhereAnd")} checked={streak.enabled} onChange={() => setStreak({ enabled: !streak.enabled })} />
        {streak.enabled && (
          <>
            <ScoringSlider label={k("roundsPerDay")} description={k("howManyFinishedRoundsMakeA")} value={streak.roundsPerDay} min={1} max={10} step={1} format={num} onChange={(v) => setStreak({ roundsPerDay: v })} />
            <ScoringSlider label={k("daysForgiven")} description={k("missedDaysARunSurvivesZero")} value={streak.graceDays} min={0} max={6} step={1} format={num} onChange={(v) => setStreak({ graceDays: v })} />
            <ScoringSlider
              label={k("dayStartsAt")}
              description={k("whenANewDayBeginsOn")}
              value={streak.dayStartHour}
              min={0}
              max={23}
              step={1}
              format={(v) => (v === 0 ? "12am" : v < 12 ? `${v}am` : v === 12 ? "12pm" : `${v - 12}pm`)}
              onChange={(v) => setStreak({ dayStartHour: v })}
            />
            {coinsOn && (
              <>
                <ScoringSlider label={k("freezePrice")} description={k("freezePriceHelp")} value={coins.freezePrice} min={5} max={300} step={5} format={num} onChange={(v) => setCoins({ freezePrice: v })} />
                <ScoringSlider label={k("freezeHold")} description={k("freezeHoldHelp")} value={coins.freezeHold} min={0} max={5} step={1} format={num} onChange={(v) => setCoins({ freezeHold: v })} />
                <ScoringSlider label={k("streak3")} description={k("streakPrizeHelp")} value={coins.streak3} min={0} max={200} step={5} format={num} onChange={(v) => setCoins({ streak3: v })} />
                <ScoringSlider label={k("streak7")} description={k("streakPrizeHelp")} value={coins.streak7} min={0} max={500} step={5} format={num} onChange={(v) => setCoins({ streak7: v })} />
                <ScoringSlider label={k("streak30")} description={k("streakPrizeHelp")} value={coins.streak30} min={0} max={1000} step={10} format={num} onChange={(v) => setCoins({ streak30: v })} />
              </>
            )}
          </>
        )}
      </Card>

      {coinsOn && (
        <Card title={k("bonusCoins")} subtitle={k("bonusCoinsSub")} icon={<Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}>
          <ScoringSlider label={k("welcomeGift")} description={k("welcomeGiftHelp")} value={coins.welcomeGift} min={0} max={1000} step={10} format={num} onChange={(v) => setCoins({ welcomeGift: v })} />
          <ScoringSlider label={k("planDone")} description={k("planDoneHelp")} value={coins.planDone} min={0} max={100} step={5} format={num} onChange={(v) => setCoins({ planDone: v })} />
          <ScoringSlider label={k("firstRound")} description={k("firstRoundHelp")} value={coins.firstRound} min={0} max={50} step={1} format={num} onChange={(v) => setCoins({ firstRound: v })} />
          <ScoringSlider label={k("newBadge")} description={k("newBadgeHelp")} value={coins.newBadge} min={0} max={200} step={5} format={num} onChange={(v) => setCoins({ newBadge: v })} />
          <ScoringSlider label={k("groupCorrect")} description={k("groupCorrectHelp")} value={coins.groupCorrect} min={0} max={10} step={1} format={num} onChange={(v) => setCoins({ groupCorrect: v })} />
          <ScoringSlider label={k("groupFinish")} description={k("groupFinishHelp")} value={coins.groupFinish} min={0} max={50} step={1} format={num} onChange={(v) => setCoins({ groupFinish: v })} />
        </Card>
      )}

      <ScoringSimulator />

      {coinsOn && <p className="text-xs text-muted">{k("coinsLiveNow")}</p>}
    </div>
  );
};
