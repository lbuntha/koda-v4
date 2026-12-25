import { UIRewardIcon } from "../../../../components/ui";
import { formatNumber } from "../../../../lib/i18n";

/** A number of coins with the coin beside it. `chip`: on its own piece of glass, for a page's header. */
export function GlassCoins({ n, chip = false, label, testId }: { n: number; chip?: boolean; label?: string; testId?: string }) {
  return (
    <span data-testid={testId} aria-label={label} role={label ? "img" : undefined}
      className={`inline-flex items-center gap-1 font-black tabular-nums text-ink ${chip ? "koda-glass min-h-10 rounded-full px-3 text-sm" : ""}`}>
      <UIRewardIcon kind="coins" size={chip ? 18 : 14} />{formatNumber(n)}
    </span>
  );
}
