import { useState } from "react";
import { FolderInput, ImagePlus, Trash2, X } from "lucide-react";

import { formatNumber, useT } from "../../../lib/i18n";
import { ShopAPI, artName, collectionItems, giftNeeds, useShop } from "../../../lib/shop";
import { PICTURE_FILTERS, PICTURE_SORTS, findPictures, type PictureFilter, type PictureSort } from "../../../lib/shopAdmin";
import { useArtLibrary } from "../../../assets/svg";
import { ShopItemPicture, useCollectionName } from "../../shop/ShopPage";
import { UIButton, UIInput, UIRadio, UIToggle } from "../../ui";
import { PictureUploader } from "../../imageStudio/PictureUploader";
import { bulkArtImages } from "../../../lib/artImagesApi";
import { listSvgAssets, moveSvgAsset } from "../../../lib/svgAssetsApi";
import { runLimited } from "../../../lib/pictureUpload";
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
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkPrice, setBulkPrice] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [working, setWorking] = useState("");

  const col = shop.collections.find((c) => c.id === id);
  if (!col) {
    return (
      <div className="space-y-4">
        <ShopPageTop title={k("collectionGone")} onBack={onBack} />
      </div>
    );
  }
  const items = collectionItems(col, library);
  // Pictures named in the collection (a starter set, or names typed ahead) whose file is not uploaded yet.
  const have = new Set(items.map((it) => it.value));
  const waitingFor = Object.keys(col.pictures ?? {}).filter((id) => !have.has(id) && !library.some((a) => a.id === id));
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
  const isImage = (artId: string) => Boolean(library.find((a) => a.id === artId)?.image);
  const chosen = [...picked].filter((id) => items.some((it) => it.value === id));
  const toggle = (artId: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(artId)) next.delete(artId);
      else next.add(artId);
      return next;
    });
  const allShownPicked = found.length > 0 && found.every((it) => picked.has(it.value));
  const pickAll = () => setPicked(allShownPicked ? new Set() : new Set(found.map((it) => it.value)));
  const moveChosen = async () => {
    const target = moveTo.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(target) || target === col.category) return;
    setWorking(k("bulk.moving"));
    const images = chosen.filter(isImage);
    const svgs = chosen.filter((id) => !isImage(id));
    try {
      if (images.length) await bulkArtImages(images, "move", target);
      await runLimited(svgs, 3, async (id) => {
        await moveSvgAsset(id, { category: target });
      });
      if (svgs.length) await listSvgAssets();
      setPicked(new Set());
      setMoveTo("");
    } finally {
      setWorking("");
    }
  };
  const deleteChosen = async () => {
    const images = chosen.filter(isImage);
    if (!images.length || !window.confirm(k("bulk.deleteConfirm", { count: formatNumber(images.length) }))) return;
    setWorking(k("bulk.deleting"));
    try {
      await bulkArtImages(images, "delete");
      setPicked(new Set());
    } finally {
      setWorking("");
    }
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
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">{k("gift")}</p>
              <p className="text-xs text-muted">{k("giftHelp")}</p>
            </div>
            <UIToggle
              checked={!!col.gift}
              onChange={() => ShopAPI.updateCollection(col.id, { gift: col.gift ? undefined : { coins: 50 } })}
              label={k("gift")}
              tone="emerald"
            />
          </div>
          {col.gift ? (
            <>
              <div className="w-40">
                <NumberField label={k("giftCoins")} value={col.gift.coins} min={1} max={1000} onCommit={(v) => v && ShopAPI.updateCollection(col.id, { gift: { ...col.gift!, coins: v } })} />
              </div>
              <div className="w-40">
                <NumberField
                  label={k("giftPercent")}
                  value={col.gift.percent ?? 100}
                  min={50}
                  max={100}
                  onCommit={(v) => {
                    if (!v) return;
                    const percent = Math.max(50, Math.min(100, Math.round(v)));
                    const { percent: _old, ...rest } = col.gift!;
                    ShopAPI.updateCollection(col.id, { gift: percent < 100 ? { ...rest, percent } : rest });
                  }}
                />
              </div>
              <p className="w-full text-xs text-muted" data-testid="collection-gift-at">
                {k("giftAt", { need: formatNumber(giftNeeds(col, items.length - hidden)), total: formatNumber(items.length - hidden) })}
              </p>
            </>
          ) : null}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-ink">{k("picturesTitle", { count: formatNumber(items.length) })}</h4>
          <UIButton size="sm" icon={<ImagePlus aria-hidden />} variant={adding ? "secondary" : "primary"} onClick={() => setAdding((a) => !a)} data-testid="collection-add-pictures">
            {adding ? k("doneAdding") : k("addPictures")}
          </UIButton>
        </div>
        {waitingFor.length ? (
          <div className="space-y-1.5 rounded-2xl border border-dashed border-violet-300 bg-surface p-3" data-testid="collection-waiting">
            <p className="text-xs font-bold text-ink">{k("waitingFor", { count: formatNumber(waitingFor.length) })}</p>
            <p className="text-[11px] text-muted">{k("waitingHelp")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {waitingFor.map((id) => (
                <li key={id} className="rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-ink">
                  {id}.webp
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {adding ? <PictureUploader category={col.category} existingIds={new Set(library.map((a) => a.id))} /> : null}
        {items.length === 0 ? (
          adding ? null : <ShopEmpty text={k("emptyCollection", { category: col.category })} />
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
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-2 font-semibold text-ink">
                <UIRadio type="checkbox" checked={allShownPicked} onChange={pickAll} aria-label={k("bulk.selectAll", { count: formatNumber(found.length) })} />
                {k("bulk.selectAll", { count: formatNumber(found.length) })}
              </label>
            </div>
            {chosen.length ? (
              <div className="sticky top-2 z-20 space-y-2 rounded-2xl border border-violet-300 bg-surface p-3 shadow-lg" data-testid="picture-bulk-bar">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{k("bulk.selected", { count: formatNumber(chosen.length) })}</p>
                  <UIButton size="sm" variant="ghost" icon={<X aria-hidden />} onClick={() => setPicked(new Set())} aria-label={k("bulk.clear")} />
                </div>
                {working ? <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">{working}</p> : null}
                <div className="flex flex-wrap gap-2">
                  <UIButton size="sm" variant="secondary" disabled={Boolean(working)} onClick={() => ShopAPI.setPictures(col.id, chosen, { hidden: true })}>
                    {k("hide")}
                  </UIButton>
                  <UIButton size="sm" variant="secondary" disabled={Boolean(working)} onClick={() => ShopAPI.setPictures(col.id, chosen, { hidden: undefined })}>
                    {k("show")}
                  </UIButton>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <UIInput type="number" min={1} max={5000} value={bulkPrice} placeholder={String(col.price)} onChange={(e) => setBulkPrice(e.currentTarget.value)} aria-label={k("bulk.price")} className="!w-28 !py-1.5 text-xs" />
                  <UIButton
                    size="sm"
                    variant="secondary"
                    disabled={Boolean(working)}
                    onClick={() => {
                      const n = Math.round(Number(bulkPrice));
                      ShopAPI.setPictures(col.id, chosen, { price: bulkPrice.trim() && n >= 1 ? Math.min(5000, n) : undefined });
                      setBulkPrice("");
                    }}
                  >
                    {bulkPrice.trim() ? k("bulk.setPrice") : k("bulk.usePrice")}
                  </UIButton>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <UIInput value={moveTo} placeholder={k("bulk.moveTo")} aria-label={k("bulk.moveTo")} onChange={(e) => setMoveTo(e.currentTarget.value)} className="!w-44 !py-1.5 font-mono text-xs" />
                  <UIButton size="sm" variant="secondary" icon={<FolderInput aria-hidden />} disabled={Boolean(working) || !moveTo.trim()} onClick={() => void moveChosen()}>
                    {k("bulk.move")}
                  </UIButton>
                  <UIButton size="sm" variant="ghost" icon={<Trash2 aria-hidden />} disabled={Boolean(working) || !chosen.some(isImage)} onClick={() => void deleteChosen()}>
                    {k("bulk.delete")}
                  </UIButton>
                </div>
                {chosen.some((id) => !isImage(id)) ? <p className="text-[11px] text-muted">{k("bulk.svgNote")}</p> : null}
              </div>
            ) : null}
            {found.length === 0 ? (
              <ShopEmpty text={k("noMatch")} />
            ) : (
              <ul className={`grid gap-2 ${col.kind === "banner" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-3 sm:grid-cols-5"}`} key={`p${ShopAPI.version()}`}>
                {found.slice(0, shown).map((item) => {
                  const own = col.pictures?.[item.value] ?? {};
                  const label = artName(item.value, col.category);
                  return (
                    <li key={item.id} className={`relative space-y-1.5 rounded-xl border p-1.5 ${picked.has(item.value) ? "border-violet-500 ring-2 ring-violet-200 dark:ring-violet-500/30" : own.hidden ? "border-dashed border-line" : own.price ? "border-violet-300" : "border-line"}`} data-testid={`admin-picture-${item.value}`}>
                      <label className="absolute left-2 top-2 z-10 flex rounded-md bg-surface/90 p-1">
                        <UIRadio type="checkbox" checked={picked.has(item.value)} onChange={() => toggle(item.value)} aria-label={k("bulk.select", { name: label })} />
                      </label>
                      <div className={own.hidden ? "opacity-40" : ""}>
                        <ShopItemPicture item={item} name={label} />
                      </div>
                      <p className="truncate text-[11px] font-semibold text-ink" title={item.value}>
                        {label}
                        {isImage(item.value) ? <span className="ml-1 font-normal text-muted">WebP</span> : null}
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
