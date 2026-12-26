import { BILLING_MONTHS, formatPrice, periodLabel, savingPercent, type BillingMonths, type Plan } from "../../lib/billing";
import { translate } from "../../lib/i18n";
import { UIBadge } from "../ui";

/** How long to pay for: one card for each length the plan is sold in, with what it saves. */
export function PeriodPicker({ plan, value, disabled, onChange }: {
  plan: Plan;
  value: BillingMonths;
  disabled?: boolean;
  onChange(months: BillingMonths): void;
}) {
  return (
    <fieldset>
      <legend className="koda-admin-section-title mb-2">{translate("admin.billingPeriods.choose")}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {BILLING_MONTHS.map((months) => {
          const cents = plan.periodPrices[months];
          if (!cents) return null;
          const saving = savingPercent(plan, months);
          return (
            <label
              key={months}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 transition focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 sm:flex-col sm:items-start ${
                months === value
                  ? "border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/40"
                  : "border-line bg-surface hover:border-indigo-300"
              }`}
            >
              <input
                className="sr-only"
                type="radio"
                name="billing-period"
                checked={months === value}
                disabled={disabled}
                onChange={() => onChange(months)}
              />
              <span className="koda-admin-card-title">{periodLabel(months)}</span>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-ink">{formatPrice(cents, plan.currency)}</span>
                {saving > 0 && <UIBadge variant="success">{translate("admin.billingPeriods.save", { percent: saving })}</UIBadge>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Every length the plan is sold in, and its price, as badges. */
export function PeriodPrices({ prices, currency }: { prices: Plan["periodPrices"]; currency: string }) {
  return BILLING_MONTHS.map((months) => {
    const cents = prices[months];
    return cents ? <UIBadge key={months} variant="primary">{periodLabel(months)} · {formatPrice(cents, currency)}</UIBadge> : null;
  });
}

/** A number, or `null` when the box is empty. */
export function NumberInput({ className, value, step = 1, max, onChange }: {
  className: string;
  value: number | null;
  step?: number;
  max: number;
  onChange(value: number | null): void;
}) {
  return (
    <input
      className={className}
      type="number"
      inputMode="decimal"
      min={0}
      max={max}
      step={step}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Math.min(max, Math.max(0, Number(e.target.value))))}
    />
  );
}
