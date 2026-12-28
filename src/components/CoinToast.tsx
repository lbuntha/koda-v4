import React, { useEffect, useState } from "react";
import { UIRewardIcon } from "./ui/UIRewardIcon";
import { useT } from "../lib/i18n";
import { onCoinAward, type CoinAward } from "../lib/coinEarner";

const SHOW_MS = 2600;

/**
 * "+12 coins" when any activity pays, shown once at the top of the screen.
 *
 * Mounted once for the app, so every skill, book, Trace or Rebus round gets it
 * without a line of its own: they all pay through `coinEarner`, which tells
 * this. A round the daily cap stopped says so instead of showing "+0".
 */
export const CoinToast: React.FC = () => {
  const { t } = useT();
  const [award, setAward] = useState<(CoinAward & { n: number }) | null>(null);

  useEffect(() => {
    let n = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Paid since the message came up: a second payment adds to it (the lesson, then the plan). */
    let sum = 0;
    const off = onCoinAward((a) => {
      n += 1;
      sum += a.coins;
      setAward({ ...a, coins: sum, n });
      clearTimeout(timer);
      timer = setTimeout(() => {
        sum = 0;
        setAward(null);
      }, SHOW_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  if (!award) return null;
  const text = award.coins > 0 ? t("coins.earned", { count: award.coins }) : t("coins.capReached");
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-[60] flex justify-center px-4" role="status" aria-live="polite">
      <div
        key={award.n}
        data-testid="coin-toast"
        className="ui-float-up flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-black text-white shadow-lg"
      >
        <span className="flex rounded-full bg-white/90 p-0.5"><UIRewardIcon kind="coins" size={18} /></span>
        <span>{text}</span>
      </div>
    </div>
  );
};
