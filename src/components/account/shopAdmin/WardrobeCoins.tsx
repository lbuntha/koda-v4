import { useState } from "react";
import { Coins } from "lucide-react";
import { formatNumber, useT } from "../../../lib/i18n";
import { ShopAPI, useShop } from "../../../lib/shop";
import { WearableIcon } from "../../shop/WearableIcon";
import { isWearable, type WearableStyle, WEARABLES, validCoins, type WardrobeCoins } from "../../../lib/wardrobe";
import { UIButton, UIInput } from "../../ui";

interface CoinRow {
  id: string;
  label: string;
  amount: number;
  color?: string;
  kind?: string;
  style?: WearableStyle;
}

export function CoinFields({ rows, changes, onChange, defaults = false }: {
  rows: CoinRow[];
  changes: Record<string, string>;
  onChange: (changes: Record<string, string>) => void;
  defaults?: boolean;
}) {
  const { t } = useT();
  const total = rows.reduce((sum, row) => sum + Number(changes[row.id] ?? row.amount), 0);
  return <div className="space-y-2">
    <div className={defaults ? "grid grid-cols-2 gap-3 sm:grid-cols-5" : "space-y-2"}>
      {rows.map(({ id, label, amount, color, kind, style }) => {
        const value = changes[id] ?? String(amount);
        return <label key={id} className={defaults ? "grid gap-1" : "flex items-center gap-2"}>
          {color && kind && isWearable(kind) && <span className="w-12 shrink-0"><WearableIcon kind={kind} color={color} style={style} /></span>}
          <span className="koda-admin-label min-w-0 flex-1 break-words">{label}</span>
          <span className={defaults ? "" : "w-28"}>
            <UIInput type="number" inputMode="numeric" min={1} max={5000} step={1}
              aria-label={t("shop.wardrobe.coinsFor", { name: label })}
              aria-invalid={!validCoins(Number(value))} value={value}
              onChange={e => onChange({ ...changes, [id]: e.target.value })} />
          </span>
        </label>;
      })}
    </div>
    {!validRows(rows, changes) ? <p role="alert" className="koda-admin-label">{t("shop.wardrobe.range")}</p>
      : !defaults && rows.length > 0 && <p className="koda-admin-card-title flex items-center gap-2 border-t border-line pt-3">
        <Coins className="size-5 koda-admin-icon-warning" aria-hidden />
        {t("shop.wardrobe.total", { count: formatNumber(total) })}
      </p>}
  </div>;
}

export const validRows = (rows: CoinRow[], changes: Record<string, string>) =>
  rows.every(row => validCoins(Number(changes[row.id] ?? row.amount)));

export function WardrobeCoinSettings() {
  const { t } = useT();
  const { items, wardrobeCoins } = useShop();
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const rows = WEARABLES.map(id => ({ id, label: t(`shop.kinds.${id}`), amount: wardrobeCoins[id] }));
  const dirty = rows.some(row => Number(changes[row.id] ?? row.amount) !== row.amount);
  async function save() {
    setStatus("saving");
    const next: WardrobeCoins = { ...wardrobeCoins };
    for (const slot of WEARABLES) next[slot] = Number(changes[slot] ?? next[slot]);
    try {
      await ShopAPI.saveWardrobe(items, next);
      setChanges({});
      setStatus("coinsSaved");
    } catch {
      setStatus("error");
    }
  }
  return <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
    <h3 className="koda-admin-section-title">{t("shop.wardrobe.defaults")}</h3>
    <p className="koda-admin-label">{t("shop.wardrobe.defaultsHelp")}</p>
    <fieldset disabled={status === "saving"}>
      <CoinFields defaults rows={rows} changes={changes} onChange={next => { setChanges(next); setStatus(""); }} />
    </fieldset>
    <UIButton size="sm" isLoading={status === "saving"} disabled={!dirty || !validRows(rows, changes)} onClick={save}>
      {t("shop.wardrobe.saveDefaults")}
    </UIButton>
    {status && status !== "saving" && <p role="status">{t(`shop.wardrobe.${status}`)}</p>}
  </section>;
}
