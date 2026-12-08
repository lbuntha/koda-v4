import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { CoinsAPI, useCoins } from "../../lib/coins";
import { BANNER_THEMES, FRAME_COLOURS, ShopAPI, artName, collectionItems, priceOf, useShop, type ShopCollection, type ShopItem, type ShopKind } from "../../lib/shop";
import { useArtCategory, useArtLibrary } from "../../assets/svg";
import { ShopItemPicture, useCollectionName, useItemName } from "../shop/ShopPage";
import { UIButton, UIInput, UISelect, UIToggle, UIToggleRow } from "../ui";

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

function NumberField({ label, value, min, max, onCommit, disabled }: { label: string; value?: number; min: number; max: number; onCommit: (v: number | undefined) => void; disabled?: boolean }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <UIInput
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        disabled={disabled}
        defaultValue={value ?? ""}
        onBlur={(e) => {
          const raw = e.currentTarget.value.trim();
          const n = Math.round(Number(raw));
          onCommit(raw === "" || !Number.isFinite(n) ? undefined : Math.min(max, Math.max(min, n)));
        }}
      />
    </label>
  );
}

function TextField({ label, value, onCommit, lang }: { label: string; value?: string; onCommit: (v: string) => void; lang?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <UIInput lang={lang} maxLength={40} defaultValue={value ?? ""} onBlur={(e) => onCommit(e.currentTarget.value.trim())} />
    </label>
  );
}

function ItemRow({ item, first, last }: { item: ShopItem; first: boolean; last: boolean }) {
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
        <UIButton size="sm" variant="ghost" icon={<ArrowUp aria-hidden />} disabled={first} onClick={() => ShopAPI.move(item.id, -1)}>
          {k("up")}
        </UIButton>
        <UIButton size="sm" variant="ghost" icon={<ArrowDown aria-hidden />} disabled={last} onClick={() => ShopAPI.move(item.id, 1)}>
          {k("down")}
        </UIButton>
        {item.custom ? (
          <UIButton size="sm" variant="ghost" icon={<Trash2 aria-hidden />} className="ml-auto" onClick={() => window.confirm(k("deleteConfirm", { name: name(item) })) && ShopAPI.removeItem(item.id)}>
            {k("delete")}
          </UIButton>
        ) : null}
      </div>
    </li>
  );
}

function AddItem() {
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
    setNameEn("");
    setNameKm("");
  };

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface-muted p-3" data-testid="admin-shop-add">
      <h4 className="text-sm font-bold text-ink">{k("addTitle")}</h4>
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

/** One Art collection on sale: its settings, then each picture with its own price or hidden. */
function CollectionCard({ col }: { col: ShopCollection }) {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const library = useArtLibrary();
  const name = useCollectionName();
  const items = collectionItems(col, library);
  // A collection may hold hundreds of pictures: folded until asked for, then 30 at a time.
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(30);
  const setNames = (lang: "en" | "km", v: string) => ShopAPI.updateCollection(col.id, { names: { ...col.names, [lang]: v || undefined } });
  const setAge = (end: 0 | 1, v: number | undefined) => {
    const lo = end === 0 ? v : col.ages?.[0];
    const hi = end === 1 ? v : col.ages?.[1];
    ShopAPI.updateCollection(col.id, { ages: lo !== undefined && hi !== undefined ? [Math.min(lo, hi), Math.max(lo, hi)] : undefined });
  };
  return (
    <li className={`space-y-3 rounded-2xl border bg-surface p-3 ${col.hidden ? "border-dashed border-line opacity-70" : "border-line"}`} data-testid={`admin-collection-${col.id}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{name(col)}</p>
          <p className="truncate text-xs text-muted">
            {k("fromArt", { category: col.category, count: formatNumber(items.length) })} · {t(`shop.kinds.${col.kind}`)}
          </p>
        </div>
        <UIToggle checked={!col.hidden} onChange={() => ShopAPI.updateCollection(col.id, { hidden: !col.hidden })} label={k("forSale", { name: name(col) })} tone="emerald" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <NumberField label={k("pricePerPicture")} value={col.price} min={1} max={5000} onCommit={(v) => v && ShopAPI.updateCollection(col.id, { price: v })} />
        <NumberField label={k("ageFrom")} value={col.ages?.[0]} min={3} max={99} onCommit={(v) => setAge(0, v)} />
        <NumberField label={k("ageTo")} value={col.ages?.[1]} min={3} max={99} onCommit={(v) => setAge(1, v)} />
        <TextField label={k("nameEn")} value={col.names?.en} onCommit={(v) => setNames("en", v)} />
        <TextField label={k("nameKm")} value={col.names?.km} lang="km" onCommit={(v) => setNames("km", v)} />
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-muted">{k("emptyCollection", { category: col.category })}</p>
      ) : !open ? (
        <UIButton size="sm" variant="secondary" onClick={() => setOpen(true)} data-testid={`admin-collection-${col.id}-pictures`}>
          {k("editPictures", { count: formatNumber(items.length) })}
        </UIButton>
      ) : (
        <>
        <ul className={`grid gap-2 ${col.kind === "banner" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-3 sm:grid-cols-5"}`}>
          {items.slice(0, shown).map((item) => {
            const own = col.pictures?.[item.value] ?? {};
            return (
              <li key={item.id} className={`space-y-1.5 rounded-xl border border-line p-1.5 ${own.hidden ? "opacity-50" : ""}`} data-testid={`admin-picture-${item.value}`}>
                <ShopItemPicture item={item} name={artName(item.value, col.category)} />
                <p className="truncate text-[11px] font-semibold text-ink">{artName(item.value, col.category)}</p>
                <UIInput
                  type="number"
                  min={1}
                  max={5000}
                  aria-label={k("pictureOwnPrice", { name: artName(item.value, col.category) })}
                  placeholder={String(col.price)}
                  defaultValue={own.price ?? ""}
                  className="!py-1 text-xs"
                  onBlur={(e) => {
                    const n = Math.round(Number(e.currentTarget.value));
                    ShopAPI.setPicture(col.id, item.value, { price: e.currentTarget.value.trim() && Number.isFinite(n) && n >= 1 ? Math.min(5000, n) : undefined });
                  }}
                />
                <UIButton size="sm" variant="ghost" fullWidth onClick={() => ShopAPI.setPicture(col.id, item.value, { hidden: !own.hidden })}>
                  {own.hidden ? k("show") : k("hide")}
                </UIButton>
              </li>
            );
          })}
        </ul>
        {items.length > shown ? (
          <UIButton size="sm" variant="secondary" onClick={() => setShown((n) => n + 30)}>
            {t("shop.seeMore", { count: formatNumber(items.length - shown) })}
          </UIButton>
        ) : null}
        </>
      )}
      <UIButton size="sm" variant="ghost" icon={<Trash2 aria-hidden />} onClick={() => window.confirm(k("removeCollectionConfirm", { name: name(col) })) && ShopAPI.removeCollection(col.id)}>
        {k("removeCollection")}
      </UIButton>
    </li>
  );
}

/** Sell a whole Art category: every picture in it, now and later. */
function AddCollection() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const shop = useShop();
  const library = useArtLibrary();
  const counts = new Map<string, number>();
  for (const a of library) counts.set(a.category, (counts.get(a.category) ?? 0) + 1);
  const sold = new Set(shop.collections.map((c) => c.category));
  const categories = [...counts.keys()].filter((c) => c && c !== "avatars" && !sold.has(c)).sort();
  const [category, setCategory] = useState("");
  const [kind, setKind] = useState<"avatar" | "banner">("avatar");
  const [price, setPrice] = useState(200);
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [error, setError] = useState("");
  const chosen = categories.includes(category) ? category : (categories[0] ?? "");
  const add = () => {
    if (!ShopAPI.addCollection({ category: chosen, kind, price, names: { en: nameEn || undefined, km: nameKm || undefined } })) {
      setError(k("addFailed"));
      return;
    }
    setError("");
    setNameEn("");
    setNameKm("");
  };
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface-muted p-3" data-testid="admin-collection-add">
      <div>
        <h4 className="text-sm font-bold text-ink">{k("addCollectionTitle")}</h4>
        <p className="text-xs text-muted">{k("addCollectionHelp")}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("artCategory")}
          <UISelect value={chosen} onChange={(e) => setCategory(e.currentTarget.value)} disabled={!categories.length}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c} ({formatNumber(counts.get(c) ?? 0)})
              </option>
            ))}
          </UISelect>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("sellAs")}
          <UISelect value={kind} onChange={(e) => setKind(e.currentTarget.value as "avatar" | "banner")}>
            <option value="avatar">{t("shop.kinds.avatar")}</option>
            <option value="banner">{t("shop.kinds.banner")}</option>
          </UISelect>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("pricePerPicture")}
          <UIInput type="number" min={1} max={5000} value={price} onChange={(e) => setPrice(Math.max(1, Math.min(5000, Math.round(Number(e.currentTarget.value)) || 1)))} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("collectionNameEn")}
          <UIInput maxLength={40} value={nameEn} onChange={(e) => setNameEn(e.currentTarget.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {k("collectionNameKm")}
          <UIInput lang="km" maxLength={40} value={nameKm} onChange={(e) => setNameKm(e.currentTarget.value)} />
        </label>
      </div>
      {error ? <p className="text-xs font-bold text-rose-600">{error}</p> : null}
      <UIButton size="sm" icon={<Plus aria-hidden />} onClick={add} disabled={!chosen} data-testid="admin-collection-add-button">
        {k("addCollection")}
      </UIButton>
    </div>
  );
}

export function ShopAdminPanel() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const shop = useShop();
  // Repaint when the freeze price changes on the Scoring tab.
  useCoins();
  return (
    <div className="space-y-4" data-testid="admin-shop">
      <UIToggleRow title={k("enabled")} description={k("enabledHelp")} checked={shop.enabled} onChange={() => ShopAPI.update({ enabled: !shop.enabled })} />
      <section className="space-y-2">
        <h3 className="text-base font-bold text-ink">{k("collectionsTitle")}</h3>
        <ul className="space-y-2" key={`c${ShopAPI.version()}`}>
          {shop.collections.map((col) => (
            <CollectionCard key={col.id} col={col} />
          ))}
        </ul>
        <AddCollection />
      </section>
      <h3 className="text-base font-bold text-ink">{k("itemsTitle")}</h3>
      {/* Re-keyed on each save so the inputs show what was kept, not what was typed. */}
      <ul className="space-y-2" key={ShopAPI.version()}>
        {shop.items.map((item, i) => (
          <ItemRow key={item.id} item={item} first={i === 0} last={i === shop.items.length - 1} />
        ))}
      </ul>
      <AddItem />
      <UIButton size="sm" variant="secondary" icon={<RotateCcw aria-hidden />} disabled={!ShopAPI.isEdited()} onClick={() => window.confirm(k("resetConfirm")) && ShopAPI.reset()}>
        {k("reset")}
      </UIButton>
    </div>
  );
}
