import React, { useEffect, useState, useSyncExternalStore } from "react";

import { translate } from "../../lib/i18n";
import { accessToken, request, System } from "../../lib/sync";
import { UISectionHeader } from "../ui";

/**
 * Koda talk and writing over the last 30 days, per plan, with a cost estimate.
 *
 * For the owner setting the plans' daily limits: what each plan's children
 * actually used, and roughly what it cost at the token prices typed into
 * Settings → Ask Koda. With no prices typed in, cost is "—", never "$0.00".
 */
export interface KodaUsageRow {
  planId: string;
  learners: number;
  talkMinutes: number;
  writing: number;
  talkTokensIn: number;
  talkTokensOut: number;
  writingTokensIn: number;
  writingTokensOut: number;
}

/** US dollars per million tokens. */
export interface KodaPrices {
  talkIn: number;
  talkOut: number;
  writingIn: number;
  writingOut: number;
}

export function estimateCost(row: KodaUsageRow, prices: KodaPrices): number | null {
  if (!prices.talkIn && !prices.talkOut && !prices.writingIn && !prices.writingOut) return null;
  return (
    (row.talkTokensIn * prices.talkIn +
      row.talkTokensOut * prices.talkOut +
      row.writingTokensIn * prices.writingIn +
      row.writingTokensOut * prices.writingOut) /
    1e6
  );
}

const t = (key: string) => translate(`admin.kodaUsage.${key}`);
const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

export const KodaUsageTable: React.FC<{
  rows: KodaUsageRow[];
  planNames: Record<string, string>;
  prices: KodaPrices;
}> = ({ rows, planNames, prices }) => (
  <div className="overflow-x-auto rounded-2xl border border-line">
    <table className="w-full text-sm">
      <thead className="bg-surface-muted text-left text-xs text-muted">
        <tr>
          <th className="px-3 py-2 font-semibold">{t("plan")}</th>
          <th className="px-3 py-2 text-right font-semibold">{t("children")}</th>
          <th className="px-3 py-2 text-right font-semibold">{t("talkMinutes")}</th>
          <th className="px-3 py-2 text-right font-semibold">{t("questions")}</th>
          <th className="px-3 py-2 text-right font-semibold">{t("tokens")}</th>
          <th className="px-3 py-2 text-right font-semibold">{t("cost")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const cost = estimateCost(row, prices);
          const all = row.talkTokensIn + row.talkTokensOut + row.writingTokensIn + row.writingTokensOut;
          return (
            <tr key={row.planId} className="border-t border-line text-ink">
              <td className="px-3 py-2 font-semibold">{planNames[row.planId] ?? row.planId}</td>
              <td className="px-3 py-2 text-right tabular-nums">{row.learners}</td>
              <td className="px-3 py-2 text-right tabular-nums">{row.talkMinutes}</td>
              <td className="px-3 py-2 text-right tabular-nums">{row.writing}</td>
              <td className="px-3 py-2 text-right tabular-nums">{tokens(all)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{cost === null ? "—" : `$${cost.toFixed(2)}`}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const price = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const KodaUsagePanel: React.FC<{ planNames: Record<string, string> }> = ({ planNames }) => {
  const settings = useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot);
  const [rows, setRows] = useState<KodaUsageRow[] | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const answer = await request<{ plans: KodaUsageRow[] }>("/koda/usage/summary?days=30", {
          token: await accessToken(),
        });
        if (live) setRows(answer.plans);
      } catch {
        if (live) setRows([]);
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  const prices: KodaPrices = {
    talkIn: price(settings["ai.cost.talkInPerM"]),
    talkOut: price(settings["ai.cost.talkOutPerM"]),
    writingIn: price(settings["ai.cost.writingInPerM"]),
    writingOut: price(settings["ai.cost.writingOutPerM"]),
  };
  return (
    <section className="space-y-3">
      <UISectionHeader title={t("title")} subtitle={t("subtitle")} />
      {rows === null ? null : rows.length === 0 ? (
        <p className="rounded-xl bg-surface-muted p-3 text-sm text-muted">{t("none")}</p>
      ) : (
        <KodaUsageTable rows={rows} planNames={planNames} prices={prices} />
      )}
      {!Object.values(prices).some(Boolean) && <p className="text-xs text-muted">{t("noPrices")}</p>}
    </section>
  );
};
