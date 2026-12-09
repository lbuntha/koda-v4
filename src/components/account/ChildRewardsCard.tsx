import { useCallback, useEffect, useState } from "react";
import { Gift, Plus, Trash2 } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { MAX_OWN_REWARDS, MAX_PRICE, MIN_PRICE, Rewards, rewardName, type RewardAsk, type RewardSettings, type RewardSettingsView } from "../../lib/rewards";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISectionHeader, UIToggle } from "../ui";

/**
 * A parent's rewards for one child: answer what the child asked for, and keep
 * Koda's rewards as they are or change them — hide one, set a price, add your own.
 */
export function ChildRewardsCard({ learnerId, learnerName }: { learnerId: string; learnerName: string }) {
  const { t, language } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`parentRewards.${key}`, vars);
  const [s, setS] = useState<RewardSettingsView | "offline" | null>(null);
  const [asks, setAsks] = useState<RewardAsk[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ownName, setOwnName] = useState("");
  const [ownPrice, setOwnPrice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [got, view] = await Promise.all([Rewards.settings(learnerId), Rewards.load(learnerId)]);
    setS(got);
    if (view !== "offline") {
      setAsks(view.asks.filter((a) => a.status === "waiting"));
      setEnabled(view.enabled);
    }
  }, [learnerId]);
  useEffect(() => {
    void reload();
  }, [reload]);

  if (s === null) return null;
  const card = themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`);
  if (s === "offline")
    return (
      <section className={card} data-testid="child-rewards">
        <UISectionHeader title={k("title")} icon={<Gift className="h-6 w-6 text-pink-500" aria-hidden="true" />} />
        <p className="text-sm text-muted">{k("offline")}</p>
      </section>
    );

  const save = async (next: RewardSettings) => {
    setS({ ...s, ...next });
    setFailed(false);
    const why = await Rewards.saveSettings(learnerId, next);
    if (why) setFailed(true);
    else if (next.off !== s.off) void reload();
  };
  const base: RewardSettings = { off: s.off, hidden: s.hidden, prices: s.prices, own: s.own };
  const answer = async (id: string, what: "give" | "notNow") => {
    setBusy(id);
    const why = await Rewards.answer(learnerId, id, what);
    setBusy(null);
    if (why && why !== "answered") setFailed(true);
    void reload();
  };
  const addOwn = () => {
    const name = ownName.trim().slice(0, 40);
    const price = Math.round(Number(ownPrice));
    if (!name || !Number.isFinite(price) || price < MIN_PRICE || price > MAX_PRICE) return;
    void save({ ...base, own: [...s.own, { id: `own-${Date.now().toString(36)}`, name, price }] });
    setAdding(false);
    setOwnName("");
    setOwnPrice("");
  };
  const on = s.koda.filter((r) => !s.hidden.includes(r.id)).length;

  return (
    <section className={card} data-testid="child-rewards">
      <UISectionHeader
        title={k("title")}
        subtitle={k("subtitle", { name: learnerName })}
        icon={<Gift className="h-6 w-6 text-pink-500" aria-hidden="true" />}
      />
      <p className="text-sm font-semibold text-muted">{k("week", { earned: formatNumber(s.week.earned), given: formatNumber(s.week.given) })}</p>
      {!enabled && !s.off ? <p className="rounded-xl bg-surface-muted p-3 text-sm text-muted">{k("planOff")}</p> : null}

      {asks.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{k("asking")}</h3>
          {asks.map((a) => (
            <div key={a.id} className="space-y-3 rounded-2xl border-2 border-indigo-200 p-3 dark:border-indigo-500/30" data-testid={`child-ask-${a.id}`}>
              <div>
                <p className="font-bold text-ink">{rewardName(a.name, language)}</p>
                <p className="text-sm text-muted">{k("held", { coins: formatNumber(a.price) })}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <UIButton variant="secondary" disabled={busy !== null} onClick={() => void answer(a.id, "notNow")}>
                  {k("notNow")}
                </UIButton>
                <UIButton isLoading={busy === a.id} disabled={busy !== null} onClick={() => void answer(a.id, "give")}>
                  {k("give")}
                </UIButton>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {!s.off ? (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{k("canAsk", { name: learnerName })}</h3>
            <span className="text-xs text-muted">{k("nOn", { n: on + s.own.length, total: s.koda.length + s.own.length })}</span>
          </div>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {s.koda.map((r) => {
              const name = rewardName(r.name, language);
              const hidden = s.hidden.includes(r.id);
              const own = s.prices[r.id];
              return (
                <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className={`line-clamp-2 break-words font-semibold ${hidden ? "text-muted" : "text-ink"}`}>{name}</p>
                    {own && own !== r.price ? <p className="text-xs text-violet-700 dark:text-violet-300">{k("kodaSays", { coins: formatNumber(r.price) })}</p> : null}
                  </div>
                  <span className="w-24 shrink-0">
                  <UIInput
                    key={`${r.id}-${own ?? r.price}`}
                    type="number"
                    inputMode="numeric"
                    aria-label={k("price", { name })}
                    min={MIN_PRICE}
                    max={MAX_PRICE}
                    disabled={hidden}
                    defaultValue={own ?? r.price}
                    onBlur={(e) => {
                      const n = Math.round(Number(e.currentTarget.value));
                      if (!Number.isFinite(n) || n === (own ?? r.price)) return;
                      const price = Math.min(MAX_PRICE, Math.max(MIN_PRICE, n));
                      const prices = { ...s.prices };
                      if (price === r.price) delete prices[r.id];
                      else prices[r.id] = price;
                      void save({ ...base, prices });
                    }}
                  />
                  </span>
                  <UIToggle
                    label={name}
                    checked={!hidden}
                    onChange={() => void save({ ...base, hidden: hidden ? s.hidden.filter((x) => x !== r.id) : [...s.hidden, r.id] })}
                  />
                </li>
              );
            })}
            {s.own.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                <p className="min-w-0 flex-1 truncate font-semibold text-ink">{r.name}</p>
                <span className="text-sm font-bold text-muted">{formatNumber(r.price)}</span>
                <UIButton size="sm" variant="ghost" aria-label={k("remove", { name: r.name })} icon={<Trash2 aria-hidden="true" />} onClick={() => void save({ ...base, own: s.own.filter((x) => x.id !== r.id) })} />
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">{k("note")}</p>
          {adding ? (
            <div className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
              <UIInput aria-label={k("ownName")} placeholder={k("ownName")} maxLength={40} value={ownName} onChange={(e) => setOwnName(e.currentTarget.value)} />
              <UIInput aria-label={k("ownPrice")} placeholder={k("ownPrice")} type="number" inputMode="numeric" min={MIN_PRICE} max={MAX_PRICE} value={ownPrice} onChange={(e) => setOwnPrice(e.currentTarget.value)} />
              <UIButton onClick={addOwn}>{k("add")}</UIButton>
            </div>
          ) : s.own.length < MAX_OWN_REWARDS ? (
            <UIButton variant="secondary" fullWidth icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
              {k("addOwn")}
            </UIButton>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{k("childSwitch", { name: learnerName })}</p>
          <p className="text-xs text-muted">{k("childSwitchHelp")}</p>
        </div>
        <UIToggle label={k("childSwitch", { name: learnerName })} checked={!s.off} onChange={() => void save({ ...base, off: !s.off })} />
      </div>
      {failed ? (
        <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-300">
          {k("failed")}
        </p>
      ) : null}
    </section>
  );
}
