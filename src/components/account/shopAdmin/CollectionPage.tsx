import { useState } from "react";
import { Trash2 } from "lucide-react";

import { formatNumber, useT } from "../../../lib/i18n";
import { ShopAPI, artName, collectionItems, useShop } from "../../../lib/shop";
import { PICTURE_FILTERS, PICTURE_SORTS, findPictures, type PictureFilter, type PictureSort } from "../../../lib/shopAdmin";
import { useArtLibrary } from "../../../assets/svg";
import { ShopItemPicture, useCollectionName } from "../../shop/ShopPage";
import { UIButton, UIInput, UIToggle } from "../../ui";
import { NumberField, ShopEmpty, ShopPageTop, ShopToolbar, TextField } from "./fields";

const STEP = 30;

/**
 * One Art collection on sale, on its own page: its settings, then every picture
 * with its own price or hidden. Hundreds of pictures are searched, filtered and
 * shown 30 at a time.
 */
export function CollectionPage({ id, onBack }: { id: string; onBack: () => void }) {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const shop = useShop();
  const library = useArtLibrary();
  const name = useCollectionName();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PictureFilter>("all");
  const [sort, setSort] = useState<PictureSort>("name");
  const [shown, setShown] = useState(STEP);

  const col = shop.collections.find((c) => c.id === id);
  if (!col) {
    return (
      <div className="space-y-4">
        <ShopPageTop title={k("collectionGone")} onBack={onBack} />
      </div>
    );
  }
  const items = collectionItems(col, library);
  const found = findPictures(items, col, query, filter, sort);
  const hidden = items.filter((it) => col.pictures?.[it.value]?.hidden).length;
  const setNames = (lang: "en" | "km", v: string) => ShopAPI.updateCollection(col.id, { names: { ...col.names, [lang]: v || undefined } });
  const setAge = (end: 0 | 1, v: number | undefined) => {
    const lo = end === 0 ? v : col.ages?.[0];
    const hi = end === 1 ? v : col.ages?.[1];
    ShopAPI.updateCollection(col.id, { ages: lo !== undefined && hi !== undefined ? [Math.min(lo, hi), Math.max(lo, hi)] : undefined });
  };
  const search = (fn: () => void) => {
    fn();
    setShown(STEP);
  };

  return (
    <div className="space-y-5" data-testid={`admin-collection-page-${col.id}`}>
      <ShopPageTop
        title={name(col)}
        subtitle={`${k("fromArt", { category: col.category, count: formatNumber(items.length) })} · ${t(`shop.kinds.${col.kind}`)}${hidden ? ` · ${k("hiddenCount", { count: formatNumber(hidden) })}` : ""}`}
        onBack={onBack}
        action={<UIToggle checked={!col.hidden} onChange={() => ShopAPI.updateCollection(col.id, { hidden: !col.hidden })} label={k("forSale", { name: name(col) })} tone="emerald" />}
      />

      <section className="space-y-2 rounded-2xl border border-line bg-surface p-3" key={`s${ShopAPI.version()}`}>
        <h4 className="text-sm font-bold text-ink">{k("settings")}</h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <NumberField label={k("pricePerPicture")} value={col.price} min={1} max={5000} onCommit={(v) => v && ShopAPI.updateCollection(col.id, { price: v })} />
          <NumberField label={k("ageFrom")} value={col.ages?.[0]} min={3} max={99} onCommit={(v) => setAge(0, v)} />
          <NumberField label={k("ageTo")} value={col.ages?.[1]} min={3} max={99} onCommit={(v) => setAge(1, v)} />
          <TextField label={k("collectionNameEn")} value={col.names?.en} onCommit={(v) => setNames("en", v)} />
          <TextField label={k("collectionNameKm")} value={col.names?.km} lang="km" onCommit={(v) => setNames("km", v)} />
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-bold text-ink">{k("picturesTitle", { count: formatNumber(items.length) })}</h4>
        {items.length === 0 ? (
          <ShopEmpty text={k("emptyCollection", { category: col.category })} />
        ) : (
          <>
            <ShopToolbar
              search={query}
              onSearch={(v) => search(() => setQuery(v))}
              searchLabel={k("searchPictures")}
              sort={sort}
              sorts={PICTURE_SORTS}
              onSort={(v) => search(() => setSort(v))}
              sortLabel={(v) => k(`sort.${v}`)}
              filter={filter}
              filters={PICTURE_FILTERS}
              onFilter={(v) => search(() => setFilter(v))}
              filterLabel={(v) => k(`filter.${v}`)}
            />
            {found.length === 0 ? (
              <ShopEmpty text={k("noMatch")} />
            ) : (
              <ul className={`grid gap-2 ${col.kind === "banner" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-3 sm:grid-cols-5"}`} key={`p${ShopAPI.version()}`}>
                {found.slice(0, shown).map((item) => {
                  const own = col.pictures?.[item.value] ?? {};
                  const label = artName(item.value, col.category);
                  return (
                    <li key={item.id} className={`space-y-1.5 rounded-xl border p-1.5 ${own.hidden ? "border-dashed border-line opacity-50" : own.price ? "border-violet-300" : "border-line"}`} data-testid={`admin-picture-${item.value}`}>
                      <ShopItemPicture item={item} name={label} />
                      <p className="truncate text-[11px] font-semibold text-ink" title={item.value}>
                        {label}
                      </p>
                      <UIInput
                        type="number"
                        min={1}
                        max={5000}
                        aria-label={k("pictureOwnPrice", { name: label })}
                        placeholder={String(col.price)}
                        defaultValue={own.price ?? ""}
                        className="!py-1 text-xs"
                        onBlur={(e) => {
                          const raw = e.currentTarget.value.trim();
                          const n = Math.round(Number(raw));
                          const next = raw && Number.isFinite(n) && n >= 1 ? Math.min(5000, n) : undefined;
                          if (next !== own.price) ShopAPI.setPicture(col.id, item.value, { price: next });
                        }}
                      />
                      <UIButton size="sm" variant="ghost" fullWidth onClick={() => ShopAPI.setPicture(col.id, item.value, { hidden: !own.hidden })}>
                        {own.hidden ? k("show") : k("hide")}
                      </UIButton>
                    </li>
                  );
                })}
              </ul>
            )}
            {found.length > shown ? (
              <UIButton size="sm" variant="secondary" fullWidth onClick={() => setShown((n) => n + STEP)}>
                {t("shop.seeMore", { count: formatNumber(found.length - shown) })}
              </UIButton>
            ) : null}
          </>
        )}
      </section>

      <UIButton
        size="sm"
        variant="ghost"
        icon={<Trash2 aria-hidden />}
        onClick={() => {
          if (!window.confirm(k("removeCollectionConfirm", { name: name(col) }))) return;
          ShopAPI.removeCollection(col.id);
          onBack();
        }}
      >
        {k("removeCollection")}
      </UIButton>
    </div>
  );
}
