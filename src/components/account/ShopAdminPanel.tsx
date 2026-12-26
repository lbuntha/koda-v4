import { DressUpSettings } from "./shopAdmin/DressUpSettings";
import { WardrobeCoinSettings } from "./shopAdmin/WardrobeCoins";
import { WardrobeStudio } from "./shopAdmin/WardrobeStudio";
import { StoreStudio } from "./shopAdmin/StoreStudio";
import { RoomStudio } from "./shopAdmin/RoomStudio";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { CoinsAPI, useCoins } from "../../lib/coins";
import { FRAME_COLOURS, ShopAPI, isSingleItem, priceOf, useShop, type ShopItem, type ShopKind } from "../../lib/shop";
import { ShopItemPicture } from "../shop/ShopPage";
import { useItemName } from "../shop/itemName";
import { UIButton, UIDialog, UIInput, UISelect, UITabs, UIToggle, UIToggleRow } from "../ui";
import { ITEM_SORTS, findItems, type ItemSort } from "../../lib/shopAdmin";
import { RewardsCard } from "./shopAdmin/RewardsCard";
import { NumberField, ShopEmpty, ShopPageTop, ShopToolbar, TextField } from "./shopAdmin/fields";

/**
 * Admin → Shop: the whole catalogue, owner-edited.
 *
 * Every item: show or hide, price, names (en + km), ages, order. The owner adds
 * frames and freezes and deletes their own; a shipped
 * item can only be hidden. A freeze's price and hold live with the streak rule
 * (Scoring → Streak), so they are shown here, not edited twice.
 */

const KIND_ORDER: ShopKind[] = ["frame", "freeze"];
const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

function ItemRow({ item, first, last, movable }: { item: ShopItem; first: boolean; last: boolean; movable: boolean }) {
  const { t } = useT();
  const name = useItemName();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const freeze = item.kind === "freeze";
  const setNames = (lang: "en" | "km", v: string) => ShopAPI.updateItem(item.id, { names: { ...item.names, [lang]: v || undefined } });
  const setAge = (end: 0 | 1, v: number | undefined) => {
    const lo = end === 0 ? v : item.ages?.[0];
    const hi = end === 1 ? v : item.ages?.[1];
    ShopAPI.updateItem(item.id, { ages: lo !== undefined && hi !== undefined ? [Math.min(lo, hi), Math.max(lo, hi)] : undefined });
  };
  return (
    <li className={`space-y-3 rounded-2xl border bg-surface p-3 ${item.hidden ? "border-dashed border-line opacity-70" : "border-line"}`} data-testid={`admin-shop-${item.id}`}>
      <div className="flex items-center gap-3">
        <span className="w-14 shrink-0">
          <ShopItemPicture item={item} name={name(item)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{name(item)}</p>
          <p className="truncate text-xs text-muted">
            {t(`shop.kinds.${item.kind}`)} · {item.id}
            {item.custom ? ` · ${k("yours")}` : ""}
          </p>
        </div>
        <UIToggle checked={!item.hidden} onChange={() => ShopAPI.updateItem(item.id, { hidden: !item.hidden })} label={k("forSale", { name: name(item) })} tone="emerald" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {freeze ? (
          <p className="col-span-2 text-xs text-muted sm:col-span-4">
            {k("freezeFromStreak", { price: formatNumber(priceOf(item)) })} {k("freezeHold", { hold: formatNumber(CoinsAPI.current().freezeHold) })}
          </p>
        ) : (
          <NumberField label={k("price")} value={item.price} min={1} max={5000} onCommit={(v) => v && ShopAPI.updateItem(item.id, { price: v })} />
        )}
        <NumberField label={k("ageFrom")} value={item.ages?.[0]} min={3} max={99} onCommit={(v) => setAge(0, v)} />
        <NumberField label={k("ageTo")} value={item.ages?.[1]} min={3} max={99} onCommit={(v) => setAge(1, v)} />
        <TextField label={k("nameEn")} value={item.names?.en} onCommit={(v) => setNames("en", v)} />
        <TextField label={k("nameKm")} value={item.names?.km} lang="km" onCommit={(v) => setNames("km", v)} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {movable ? (
          <>
            <UIButton size="sm" variant="ghost" icon={<ArrowUp aria-hidden />} disabled={first} onClick={() => ShopAPI.move(item.id, -1)}>
              {k("up")}
            </UIButton>
            <UIButton size="sm" variant="ghost" icon={<ArrowDown aria-hidden />} disabled={last} onClick={() => ShopAPI.move(item.id, 1)}>
              {k("down")}
            </UIButton>
          </>
        ) : null}
        {item.custom ? (
          <UIButton size="sm" variant="ghost" icon={<Trash2 aria-hidden />} className="ml-auto" onClick={() => window.confirm(k("deleteConfirm", { name: name(item) })) && ShopAPI.removeItem(item.id)}>
            {k("delete")}
          </UIButton>
        ) : null}
      </div>
    </li>
  );
}

function NewItemPage({ onBack }: { onBack: () => void }) {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const [kind, setKind] = useState<ShopKind>("frame");
  const [value, setValue] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [price, setPrice] = useState(250);
  const [error, setError] = useState("");

  const chosen = kind === "frame" ? value || FRAME_COLOURS[0] : "";

  const add = () => {
    const id = slug(`${kind}-${nameEn || chosen || "item"}`);
    const ok = ShopAPI.addItem({ id, kind, price, value: chosen, names: { en: nameEn || undefined, km: nameKm || undefined } });
    if (!ok) {
      setError(k("addFailed"));
      return;
    }
    setError("");
    onBack();
  };

  return (
    <div className="space-y-4" data-testid="admin-shop-add">
      <ShopPageTop title={k("addTitle")} onBack={onBack} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("kind")}
          <UISelect value={kind} onChange={(e) => { setKind(e.currentTarget.value as ShopKind); setValue(""); }}>
            {KIND_ORDER.map((id) => (
              <option key={id} value={id}>
                {t(`shop.kinds.${id}`)}
              </option>
            ))}
          </UISelect>
        </label>
        {kind !== "freeze" ? (
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            {k("colour")}
            <UISelect value={chosen} onChange={(e) => setValue(e.currentTarget.value)}>
              {FRAME_COLOURS.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </UISelect>
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("price")}
          <UIInput type="number" min={1} max={5000} value={price} onChange={(e) => setPrice(Math.max(1, Math.min(5000, Math.round(Number(e.currentTarget.value)) || 1)))} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("nameEn")}
          <UIInput maxLength={40} value={nameEn} onChange={(e) => setNameEn(e.currentTarget.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("nameKm")}
          <UIInput lang="km" maxLength={40} value={nameKm} onChange={(e) => setNameKm(e.currentTarget.value)} />
        </label>
      </div>
      {kind !== "freeze" && chosen ? (
        <div className="w-16">
          <ShopItemPicture item={{ id: "preview", kind, price, value: chosen }} name={nameEn || "Koda"} />
        </div>
      ) : null}
      {error ? <p className="text-xs font-bold text-rose-600">{error}</p> : null}
      <UIButton size="sm" icon={<Plus aria-hidden />} onClick={add} data-testid="admin-shop-add-button">
        {k("add")}
      </UIButton>
    </div>
  );
}

type ShopTab = "wardrobe" | "store" | "room" | "items" | "settings";

function ShopSettings() {
  const { t } = useT();
  const k = (key: string) => t(`admin.shop.${key}`);
  const shop = useShop();
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <section className="space-y-4" aria-label={k("settings")}>
      <UIToggleRow title={k("enabled")} description={k("enabledHelp")} checked={shop.enabled} onChange={() => ShopAPI.update({ enabled: !shop.enabled })} />
      <DressUpSettings />
      <WardrobeCoinSettings />
      <RewardsCard />
      <details className="rounded-2xl border border-red-200 p-4 dark:border-red-900">
        <summary className="koda-admin-label cursor-pointer text-red-700 dark:text-red-300">{k("dangerZone")}</summary>
        <UIButton className="mt-3" size="sm" variant="danger" icon={<RotateCcw aria-hidden />} disabled={!ShopAPI.isEdited()} onClick={() => setResetOpen(true)}>
          {k("reset")}
        </UIButton>
      </details>
      <UIDialog
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        title={k("reset")}
        description={k("resetConfirm")}
        confirmText={k("resetAction")}
        variant="danger"
        onConfirm={() => ShopAPI.reset()}
      />
    </section>
  );
}

export function ShopAdminPanel() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const shop = useShop();
  const itemName = useItemName();
  // Repaint when the freeze price changes on the Scoring tab.
  useCoins();
  const [view, setView] = useState<"list" | "newItem">("list");
  const [tab, setTab] = useState<ShopTab>("wardrobe");
  const [itemQuery, setItemQuery] = useState("");
  const [itemSort, setItemSort] = useState<ItemSort>("order");

  // A new page starts at its top, as a page would.
  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      try {
        window.scrollTo({ top: 0 });
      } catch {
        /* jsdom */
      }
    }
  }, [view]);

  if (view === "newItem") return <NewItemPage onBack={() => setView("list")} />;

  const singleItems = shop.items.filter(isSingleItem);
  const items = findItems(singleItems, itemQuery, itemSort, itemName, priceOf, (it) => t(`shop.kinds.${it.kind}`));
  const itemsMovable = itemSort === "order" && !itemQuery.trim();

  return (
    <div className="space-y-4" data-testid="admin-shop">
      <UITabs
        items={[
          { id: "wardrobe", label: k("wardrobeTitle") },
          { id: "store", label: k("store.title") },
          { id: "room", label: k("room.title") },
          { id: "items", label: k("itemsTitle"), count: singleItems.length || undefined },
          { id: "settings", label: k("settings") },
        ]}
        value={tab}
        onChange={setTab}
        label={k("tab")}
      />

      {tab === "settings" && <ShopSettings />}
      {tab === "wardrobe" && <WardrobeStudio />}
      {tab === "store" && <StoreStudio />}
      {tab === "room" && <RoomStudio />}
      {tab === "items" && (
        <section className="space-y-3">
          <ShopToolbar
            search={itemQuery}
            onSearch={setItemQuery}
            searchLabel={k("searchItems")}
            sort={itemSort}
            sorts={ITEM_SORTS}
            onSort={setItemSort}
            sortLabel={(v) => k(`sort.${v}`)}
            action={
              <UIButton size="sm" icon={<Plus aria-hidden />} onClick={() => setView("newItem")} data-testid="admin-shop-new-item">
                {k("newItem")}
              </UIButton>
            }
          />
          {items.length === 0 ? (
            <ShopEmpty text={k("noMatch")} />
          ) : (
            /* Re-keyed on each save so the inputs show what was kept, not what was typed. */
            <ul className="space-y-2" key={ShopAPI.version()}>
              {items.map((item, i) => (
                <ItemRow key={item.id} item={item} first={i === 0} last={i === items.length - 1} movable={itemsMovable} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
