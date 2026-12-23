import { DressUpSettings } from "./shopAdmin/DressUpSettings";
import { WardrobeCoinSettings } from "./shopAdmin/WardrobeCoins";
import { WardrobeStudio } from "./shopAdmin/WardrobeStudio";
import { StoreStudio } from "./shopAdmin/StoreStudio";
import { RoomStudio } from "./shopAdmin/RoomStudio";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, RotateCcw, Trash2 } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { CoinsAPI, useCoins } from "../../lib/coins";
import { BANNER_THEMES, FRAME_COLOURS, ShopAPI, collectionItems, isSingleItem, priceOf, useShop, type ShopCollection, type ShopItem, type ShopKind } from "../../lib/shop";
import { SvgAsset, useArtCategory, useArtLibrary } from "../../assets/svg";
import { ShopItemPicture, useCollectionName } from "../shop/ShopPage";
import { useItemName } from "../shop/itemName";
import { UIButton, UIDialog, UIInput, UISelect, UITabs, UIToggle, UIToggleRow } from "../ui";
import { COLLECTION_SORTS, ITEM_SORTS, findCollections, findItems, type CollectionSort, type ItemSort } from "../../lib/shopAdmin";
import { CollectionPage } from "./shopAdmin/CollectionPage";
import { NewCollectionPage } from "./shopAdmin/NewCollectionPage";
import { RewardsCard } from "./shopAdmin/RewardsCard";
import { NumberField, ShopEmpty, ShopPageTop, ShopToolbar, TextField } from "./shopAdmin/fields";

/**
 * Admin → Shop: the whole catalogue, owner-edited.
 *
 * Every item: show or hide, price, names (en + km), ages, order. The owner adds
 * items of any kind (art from the library) and deletes their own; a shipped
 * item can only be hidden. A freeze's price and hold live with the streak rule
 * (Scoring → Streak), so they are shown here, not edited twice.
 */

const KIND_ORDER: ShopKind[] = ["frame", "banner", "avatar", "freeze"];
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
        <span className={item.kind === "banner" ? "w-28 shrink-0" : "w-14 shrink-0"}>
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
  const avatars = useArtCategory("avatars");
  const banners = [...useArtCategory("banners"), ...useArtCategory("home")];
  const [kind, setKind] = useState<ShopKind>("frame");
  const [value, setValue] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [price, setPrice] = useState(250);
  const [error, setError] = useState("");

  const options: string[] = kind === "frame" ? [...FRAME_COLOURS] : kind === "banner" ? [...BANNER_THEMES, ...banners] : kind === "avatar" ? avatars : [];
  const chosen = value && options.includes(value) ? value : (options[0] ?? "");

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
            {kind === "frame" ? k("colour") : k("picture")}
            <UISelect value={chosen} onChange={(e) => setValue(e.currentTarget.value)} disabled={!options.length}>
              {options.map((id) => (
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
      {kind !== "freeze" && !options.length ? <p className="text-xs text-muted">{k(kind === "avatar" ? "noAvatarArt" : "noBannerArt")}</p> : null}
      {kind !== "freeze" && chosen ? (
        <div className={kind === "banner" ? "w-48" : "w-16"}>
          <ShopItemPicture item={{ id: "preview", kind, price, value: chosen }} name={nameEn || "Koda"} />
        </div>
      ) : null}
      {error ? <p className="text-xs font-bold text-rose-600">{error}</p> : null}
      <UIButton size="sm" icon={<Plus aria-hidden />} onClick={add} disabled={kind !== "freeze" && !chosen} data-testid="admin-shop-add-button">
        {k("add")}
      </UIButton>
    </div>
  );
}

type View = { page: "list" } | { page: "newCollection" } | { page: "collection"; id: string } | { page: "newItem" };
type ShopTab = "collections" | "wardrobe" | "store" | "room" | "items" | "settings";

/** One collection as a short row: three pictures, name, count and price, on/off, and the way into its page. */
function CollectionRow({ col, first, last, movable, onOpen }: { col: ShopCollection; first: boolean; last: boolean; movable: boolean; onOpen: () => void }) {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const library = useArtLibrary();
  const name = useCollectionName();
  const items = collectionItems(col, library);
  return (
    <li className={`flex items-center gap-3 rounded-2xl border bg-surface p-2.5 ${col.hidden ? "border-dashed border-line opacity-70" : "border-line"}`} data-testid={`admin-collection-${col.id}`}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={k("editCollection", { name: name(col) })}>
        <span className="flex w-[4.5rem] shrink-0 flex-wrap gap-0.5 sm:w-28 sm:flex-nowrap">
          {items.slice(0, 3).map((it) => (
            <span key={it.id} className="aspect-square w-[calc(50%-1px)] overflow-hidden rounded-md bg-surface-muted sm:w-1/3 [&:nth-child(3)]:hidden sm:[&:nth-child(3)]:block">
              <SvgAsset id={it.value} size="100%" untitled />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-ink">{name(col)}</span>
          <span className="block truncate text-xs text-muted">
            {k("pictureCount", { count: formatNumber(items.length) })} · {t(`shop.kinds.${col.kind}`)}
          </span>
          <span className="block truncate text-xs font-semibold tabular-nums text-violet-700 dark:text-violet-300">{k("priceEach", { price: formatNumber(col.price) })}</span>
        </span>
        <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted sm:block" aria-hidden />
      </button>
      {movable ? (
        <span className="-mx-1 flex shrink-0 flex-col">
          <UIButton size="sm" variant="ghost" icon={<ArrowUp aria-hidden />} disabled={first} onClick={() => ShopAPI.moveCollection(col.id, -1)} aria-label={k("moveUp", { name: name(col) })} />
          <UIButton size="sm" variant="ghost" icon={<ArrowDown aria-hidden />} disabled={last} onClick={() => ShopAPI.moveCollection(col.id, 1)} aria-label={k("moveDown", { name: name(col) })} />
        </span>
      ) : null}
      <UIToggle checked={!col.hidden} onChange={() => ShopAPI.updateCollection(col.id, { hidden: !col.hidden })} label={k("forSale", { name: name(col) })} tone="emerald" />
    </li>
  );
}

function ShopSettings() {
  const { t } = useT();
  const k = (key: string) => t(`admin.shop.${key}`);
  const shop = useShop();
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <section className="space-y-4" aria-label={k("settings")}>
      <UIToggleRow title={k("enabled")} description={k("enabledHelp")} checked={shop.enabled} onChange={() => ShopAPI.update({ enabled: !shop.enabled })} />
      <UIToggleRow
        title={k("sharing")}
        description={k("sharingHelp")}
        checked={shop.share.enabled}
        onChange={() => ShopAPI.update({ share: { enabled: !shop.share.enabled } })}
      />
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
  const library = useArtLibrary();
  const collectionName = useCollectionName();
  const itemName = useItemName();
  // Repaint when the freeze price changes on the Scoring tab.
  useCoins();
  const [view, setView] = useState<View>({ page: "list" });
  const [tab, setTab] = useState<ShopTab>("collections");
  const [colQuery, setColQuery] = useState("");
  const [colSort, setColSort] = useState<CollectionSort>("order");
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

  const toList = () => setView({ page: "list" });
  if (view.page === "newCollection") return <NewCollectionPage onBack={toList} onCreated={(id) => setView({ page: "collection", id })} />;
  if (view.page === "collection") return <CollectionPage id={view.id} onBack={toList} />;
  if (view.page === "newItem") return <NewItemPage onBack={toList} />;

  const pictures = (c: ShopCollection) => collectionItems(c, library).length;
  const cols = findCollections(shop.collections, colQuery, colSort, collectionName, pictures);
  const colsMovable = colSort === "order" && !colQuery.trim();
  const singleItems = shop.items.filter(isSingleItem);
  const items = findItems(singleItems, itemQuery, itemSort, itemName, priceOf, (it) => t(`shop.kinds.${it.kind}`));
  const itemsMovable = itemSort === "order" && !itemQuery.trim();
  const newCollection = (
    <UIButton size="sm" icon={<Plus aria-hidden />} onClick={() => setView({ page: "newCollection" })} data-testid="admin-collection-new-button">
      {k("newCollection")}
    </UIButton>
  );

  return (
    <div className="space-y-4" data-testid="admin-shop">
      <UITabs
        items={[
          { id: "collections", label: k("collectionsTitle"), count: shop.collections.length || undefined },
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
      {tab === "collections" && (
        <section className="space-y-3">
          <ShopToolbar
            search={colQuery}
            onSearch={setColQuery}
            searchLabel={k("searchCollections")}
            sort={colSort}
            sorts={COLLECTION_SORTS}
            onSort={setColSort}
            sortLabel={(v) => k(`sort.${v}`)}
            action={newCollection}
          />
          {shop.collections.length === 0 ? (
            <ShopEmpty text={k("noCollections")} action={newCollection} />
          ) : cols.length === 0 ? (
            <ShopEmpty text={k("noMatch")} />
          ) : (
            <ul className="space-y-2">
              {cols.map((col, i) => (
                <CollectionRow key={col.id} col={col} first={i === 0} last={i === cols.length - 1} movable={colsMovable} onOpen={() => setView({ page: "collection", id: col.id })} />
              ))}
            </ul>
          )}
          {colsMovable && cols.length > 1 ? <p className="text-xs text-muted">{k("orderHelp")}</p> : null}
        </section>
      )}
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
              <UIButton size="sm" icon={<Plus aria-hidden />} onClick={() => setView({ page: "newItem" })} data-testid="admin-shop-new-item">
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
