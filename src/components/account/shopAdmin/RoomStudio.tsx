import { useState, type ReactNode } from "react";

import { useT } from "../../../lib/i18n";
import { ShopAPI, useShop, type ShopItem } from "../../../lib/shop";
import { FURNITURE_SETS } from "../../../world/home/homeStyles";
import { RoomIcon } from "../../../world/house/HouseIcon";
import type { HouseRoomId } from "../../../lib/houseParts";
import { PieceThumb } from "../../../world/home/PieceThumb";
import { useItemName } from "../../shop/itemName";
import { UIButton, UIInput, UITabs, UIToggle } from "../../ui";
import { NumberField } from "./fields";

const MAX_PRICE = 5000;
const clampPrice = (n: number) => Math.min(MAX_PRICE, Math.max(1, Math.round(n)));

/**
 * Room Studio: the owner prices the furniture children buy for Koda's room.
 *
 * One set at a time (Khmer house, Space...), each piece with its picture, price
 * and on/off. "Use for every piece" prices a whole set at once, which is also the
 * quick way to test a purchase (price everything at 1 coin, then put it back).
 * Saves like every other shop change: the deployment rule, read by /shop/buy.
 */
export function RoomStudio() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.room.${key}`, vars);
  const shop = useShop();
  const [set, setSet] = useState<(typeof FURNITURE_SETS)[number]>(FURNITURE_SETS[0]);
  const [bulk, setBulk] = useState("");

  const furniture = shop.items.filter((it) => it.kind === "furniture");
  const inSet = (it: ShopItem) => it.value?.split(":")[1] === set;
  const pieces = furniture.filter(inSet);
  const bulkPrice = Number(bulk);
  const bulkOk = bulk.trim() !== "" && Number.isFinite(bulkPrice) && bulkPrice >= 1;

  const priceAll = () => {
    if (!bulkOk) return;
    const price = clampPrice(bulkPrice);
    ShopAPI.update({ items: shop.items.map((it) => (it.kind === "furniture" && inSet(it) ? { ...it, price } : it)) });
    setBulk("");
  };

  return (
    <section className="space-y-3" data-testid="admin-room-studio">
      <p className="text-sm text-muted">{k("help")}</p>
      <UITabs
        items={FURNITURE_SETS.map((id) => ({
          id,
          label: t(`world.home.sets.${id}`),
          count: furniture.filter((it) => it.value?.split(":")[1] === id && !it.hidden).length || undefined,
        }))}
        value={set}
        onChange={setSet}
        label={k("sets")}
      />

      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-surface p-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
          {k("setPrice", { set: t(`world.home.sets.${set}`) })}
          <UIInput
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_PRICE}
            value={bulk}
            onChange={(e) => setBulk(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Enter" && priceAll()}
            data-testid="admin-room-bulk-price"
          />
        </label>
        <UIButton size="sm" onClick={priceAll} disabled={!bulkOk} data-testid="admin-room-bulk-apply">
          {k("useForAll")}
        </UIButton>
        <p className="w-full text-xs text-muted">{k("testHint")}</p>
      </div>

      {/* Re-keyed on each save so the price boxes show what was kept. */}
      <ul className="space-y-2" key={`${set}-${ShopAPI.version()}`}>
        {pieces.map((it) => (
          <PricedRow key={it.id} item={it} picture={<PieceThumb id={it.value ?? ""} size={56} />} canHide />
        ))}
      </ul>

      <h3 className="pt-2 text-base font-black text-ink">{k("house")}</h3>
      <p className="text-sm text-muted">{k("houseHelp")}</p>
      <ul className="space-y-2" key={`house-${ShopAPI.version()}`}>
        {shop.items.filter((it) => it.kind === "house").map((it) => (
          <PricedRow key={it.id} item={it} picture={<span className="grid size-14 place-items-center [&>svg]:size-8"><RoomIcon id={it.value as HouseRoomId} /></span>} />
        ))}
      </ul>
    </section>
  );
}

/** One thing with its picture, its price to edit and, unless children must always be able to buy it, on or off. */
function PricedRow({ item: it, picture, canHide = false }: { item: ShopItem; picture: ReactNode; canHide?: boolean }) {
  const { t } = useT();
  const name = useItemName()(it);
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.room.${key}`, vars);
  return (
    <li className={`flex items-center gap-3 rounded-2xl border bg-surface p-2.5 ${it.hidden ? "border-dashed border-line opacity-70" : "border-line"}`} data-testid={`admin-room-${it.id}`}>
      <span className="shrink-0 overflow-hidden rounded-xl bg-surface-muted">{picture}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="truncate text-sm font-bold text-ink">{name}</p>
        <div className="w-28">
          <NumberField label={k("price")} value={it.price} min={1} max={MAX_PRICE} ariaLabel={k("priceOf", { name })}
            onCommit={(v) => v && v !== it.price && ShopAPI.updateItem(it.id, { price: v })} />
        </div>
      </div>
      {canHide && <UIToggle checked={!it.hidden} onChange={() => ShopAPI.updateItem(it.id, { hidden: !it.hidden })} label={k("forSale", { name })} tone="emerald" />}
    </li>
  );
}
