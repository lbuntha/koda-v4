import React, { useState, useSyncExternalStore } from "react";
import { FlaskConical, Plus, RotateCcw, X } from "lucide-react";

import { ScoringAPI } from "../../lib/scoring";
import { CoinsAPI, roundCoins, simulateDay, starShare, type DayActivity, type GradeFit } from "../../lib/coins";
import { themeSystem } from "../../lib/themeSystem";
import { translate } from "../../lib/i18n";
import { UISectionHeader, UIToggle } from "../ui";

const k = (key: string, params?: Record<string, string | number>) => translate(`admin.scoringSim.${key}`, params);

/** A row of pill choices: small, tappable, and plain about which one is on. */
function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(value: T): void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-full border px-3 text-xs font-bold transition ${
              on
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-line bg-surface text-ink hover:border-indigo-400"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const EXAMPLE_DAY: DayActivity[] = [
  { kind: "round", stars: 3, fit: "at" },
  { kind: "round", stars: 2, fit: "at" },
  { kind: "round", stars: 3, fit: "below" },
  { kind: "round", stars: 1, fit: "above" },
  { kind: "book", pages: 12 },
  { kind: "group", correct: 6, finished: true },
];

/**
 * The rules above, tried on a pretend child before any child meets them.
 *
 * Reads the live stores, so moving a slider on this page changes the answer
 * here at once. Uses the same pure functions (`coins.ts`) the coin ledger will
 * pay with, so what an owner sees here is what a child would get.
 */
export const ScoringSimulator: React.FC = () => {
  useSyncExternalStore(ScoringAPI.subscribe, ScoringAPI.version);
  useSyncExternalStore(CoinsAPI.subscribe, CoinsAPI.version);
  const xp = ScoringAPI.current();
  const coins = CoinsAPI.current();

  const [stars, setStars] = useState<1 | 2 | 3>(3);
  const [fit, setFit] = useState<GradeFit>("at");
  const [day, setDay] = useState<DayActivity[]>(EXAMPLE_DAY);
  const [planDone, setPlanDone] = useState(true);
  const [streakDays, setStreakDays] = useState(7);
  const [newBadges, setNewBadges] = useState(0);

  const starOptions = [1, 2, 3].map((n) => ({ value: n as 1 | 2 | 3, label: "★".repeat(n) }));
  const fitOptions: { value: GradeFit; label: string }[] = [
    { value: "below", label: k("below") },
    { value: "at", label: k("at") },
    { value: "above", label: k("above") },
  ];
  const roundXp = (s: 1 | 2 | 3) => Math.round(xp.xpPerLevel * starShare(s, xp));

  const result = simulateDay(day, { planDone, streakDays, newBadges }, coins, xp);
  const dayXp = day.reduce((sum, a) => sum + (a.kind === "round" ? roundXp(a.stars) : 0), 0);
  const patch = (i: number, next: DayActivity) => setDay((d) => d.map((a, j) => (j === i ? next : a)));
  const remove = (i: number) => setDay((d) => d.filter((_, j) => j !== i));

  const bonusRows = [
    { label: k("firstRound"), value: result.bonuses.firstRound },
    { label: k("planDone"), value: result.bonuses.planDone },
    { label: k("streakPrize", { days: streakDays }), value: result.bonuses.streak },
    { label: k("badges"), value: result.bonuses.badges },
    { label: k("groupFinish"), value: result.bonuses.groupFinish },
  ].filter((r) => r.value > 0);

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-5`)} data-testid="scoring-simulator">
      <UISectionHeader
        title={k("title")}
        subtitle={k("subtitle")}
        icon={<FlaskConical className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />}
      />

      {/* One round */}
      <div className="bg-surface-muted border border-line rounded-2xl p-4 space-y-3">
        <h4 className="text-sm font-bold text-ink">{k("oneRound")}</h4>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Choice<1 | 2 | 3> label={k("stars")} value={stars} options={starOptions} onChange={setStars} />
          <Choice<GradeFit> label={k("lesson")} value={fit} options={fitOptions} onChange={setFit} />
        </div>
        <p className="text-2xl font-black text-ink tabular-nums" data-testid="sim-round">
          +{roundXp(stars)} XP
          <span className="mx-2 text-muted">·</span>
          <span className="text-pink-600 dark:text-pink-400">{k("coinsN", { n: roundCoins(stars, fit, coins, xp) })}</span>
        </p>
        {!coins.enabled && <p className="text-xs text-muted">{k("coinsOff")}</p>}
      </div>

      {/* A day */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-ink">{k("aDay")}</h4>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={themeSystem.button("secondary", "sm")} onClick={() => setDay((d) => [...d, { kind: "round", stars: 3, fit: "at" }])}>
              <Plus />{k("addRound")}
            </button>
            <button type="button" className={themeSystem.button("secondary", "sm")} onClick={() => setDay((d) => [...d, { kind: "book", pages: 10 }])}>
              <Plus />{k("addBook")}
            </button>
            <button type="button" className={themeSystem.button("secondary", "sm")} onClick={() => setDay((d) => [...d, { kind: "group", correct: 5, finished: true }])}>
              <Plus />{k("addGroup")}
            </button>
            <button type="button" className={themeSystem.button("ghost", "sm")} onClick={() => setDay(EXAMPLE_DAY)}>
              <RotateCcw />{k("example")}
            </button>
          </div>
        </div>

        <ol className="space-y-2">
          {day.map((a, i) => {
            const line = result.lines[i];
            return (
              <li key={i} className="space-y-2 rounded-xl border border-line px-3 py-2">
                <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-muted">
                  {a.kind === "round" ? k("round") : a.kind === "book" ? k("book") : k("group")}
                </span>
                <span className="ml-auto text-sm font-black tabular-nums whitespace-nowrap">
                  {line.paid < line.coins ? (
                    <>
                      <s className="mr-1 text-muted">{line.coins}</s>
                      <span className="text-pink-600 dark:text-pink-400">{line.paid}</span>
                    </>
                  ) : (
                    <span className="text-pink-600 dark:text-pink-400">{line.paid}</span>
                  )}
                </span>
                <button type="button" onClick={() => remove(i)} aria-label={k("remove")} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-muted">
                  <X className="h-4 w-4" />
                </button>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {a.kind === "round" && (
                    <>
                      <Choice label={k("stars")} value={a.stars} options={starOptions} onChange={(s) => patch(i, { ...a, stars: s })} />
                      <Choice label={k("lesson")} value={a.fit} options={fitOptions} onChange={(f) => patch(i, { ...a, fit: f })} />
                    </>
                  )}
                  {a.kind === "book" && (
                    <label className="flex items-center gap-2 text-xs text-muted">
                      {k("pages")}
                      <input type="number" min={1} max={200} value={a.pages} onChange={(e) => patch(i, { ...a, pages: Number(e.target.value) || 0 })} className={themeSystem.field("sm", "w-20 text-base")} />
                    </label>
                  )}
                  {a.kind === "group" && (
                    <>
                      <label className="flex items-center gap-2 text-xs text-muted">
                        {k("correct")}
                        <input type="number" min={0} max={50} value={a.correct} onChange={(e) => patch(i, { ...a, correct: Number(e.target.value) || 0 })} className={themeSystem.field("sm", "w-20 text-base")} />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-muted">
                        <UIToggle checked={a.finished} onChange={() => patch(i, { ...a, finished: !a.finished })} label={k("finished")} />
                        {k("finished")}
                      </label>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm text-ink">
            {k("planDone")}
            <UIToggle checked={planDone} onChange={() => setPlanDone((v) => !v)} label={k("planDone")} />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm text-ink">
            {k("streakToday")}
            <input type="number" min={1} max={60} value={streakDays} onChange={(e) => setStreakDays(Number(e.target.value) || 1)} className={themeSystem.field("sm", "w-20 text-base")} />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm text-ink">
            {k("newBadges")}
            <input type="number" min={0} max={5} value={newBadges} onChange={(e) => setNewBadges(Number(e.target.value) || 0)} className={themeSystem.field("sm", "w-20 text-base")} />
          </label>
        </div>

        <div className="rounded-2xl bg-surface-muted p-4 text-sm" data-testid="sim-day">
          <div className="flex justify-between gap-3">
            <span>{k("learning", { cap: coins.dailyCap })}</span>
            <b className="tabular-nums">{result.capped}</b>
          </div>
          {result.hitCap && <p className="text-xs text-muted">{k("capHit")}</p>}
          {bonusRows.map((r) => (
            <div key={r.label} className="flex justify-between gap-3">
              <span>+ {r.label}</span>
              <b className="tabular-nums">{r.value}</b>
            </div>
          ))}
          <div className="mt-2 flex flex-wrap justify-between gap-3 border-t border-line pt-2 text-base">
            <b>{k("total")}</b>
            <b className="tabular-nums">
              {dayXp} XP <span className="mx-1 text-muted">·</span>
              <span className="text-pink-600 dark:text-pink-400">{k("coinsN", { n: result.total })}</span>
            </b>
          </div>
          <p className="mt-1 text-xs text-muted">{k("xpNote")}</p>
        </div>
      </div>
    </section>
  );
};
