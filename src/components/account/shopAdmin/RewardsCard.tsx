import { Plus, Trash2 } from "lucide-react";
import { useT } from "../../../lib/i18n";
import { ShopAPI, useShop } from "../../../lib/shop";
import { MAX_KODA_REWARDS, MAX_PRICE, MIN_PRICE, type KodaReward } from "../../../lib/rewards";
import { themeSystem } from "../../../lib/themeSystem";
import { UIButton, UIToggleRow } from "../../ui";
import { NumberField, TextField } from "./fields";

/**
 * Admin → Shop Studio: parent rewards. Koda's list (English, Khmer, coins) is on
 * for every family on the plans switched on here; parents may hide one, change a
 * price or add their own for their child.
 */
export function RewardsCard() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.rewards.${key}`, vars);
  const { rewards } = useShop();
  const save = (next: Partial<typeof rewards>) => ShopAPI.update({ rewards: { ...rewards, ...next } });
  const change = (id: string, patch: Partial<KodaReward>) => save({ list: rewards.list.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const add = () => save({ list: [...rewards.list, { id: `r-${Date.now().toString(36)}`, name: { en: k("newName"), km: "" }, price: 100 }] });

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-3`)} data-testid="admin-rewards">
      <div>
        <h2 className="text-base font-bold text-ink">{k("title")}</h2>
        <p className="text-sm text-muted">{k("help")}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <UIToggleRow title={k("free")} checked={rewards.free} onChange={() => save({ free: !rewards.free })} />
        <UIToggleRow title={k("paid")} checked={rewards.paid} onChange={() => save({ paid: !rewards.paid })} />
      </div>
      <ul className="space-y-2">
        {rewards.list.map((r) => (
          <li key={r.id} className="grid grid-cols-[1fr_1fr_6rem_auto] items-end gap-2 rounded-2xl border border-line p-2" data-testid={`admin-reward-${r.id}`}>
            <TextField label={k("english")} value={r.name.en} onCommit={(en) => en && change(r.id, { name: { ...r.name, en } })} />
            <TextField label={k("khmer")} lang="km" value={r.name.km} onCommit={(km) => change(r.id, { name: { ...r.name, km } })} />
            <NumberField label={k("coins")} ariaLabel={k("coinsFor", { name: r.name.en })} value={r.price} min={MIN_PRICE} max={MAX_PRICE} onCommit={(v) => v && change(r.id, { price: v })} />
            <UIButton size="sm" variant="ghost" aria-label={k("remove", { name: r.name.en })} icon={<Trash2 aria-hidden="true" />} onClick={() => save({ list: rewards.list.filter((x) => x.id !== r.id) })} />
          </li>
        ))}
      </ul>
      {rewards.list.length < MAX_KODA_REWARDS ? (
        <UIButton size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={add}>
          {k("add")}
        </UIButton>
      ) : null}
    </section>
  );
}
