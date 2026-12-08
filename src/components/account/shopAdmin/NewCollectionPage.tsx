import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";

import { formatNumber, useT } from "../../../lib/i18n";
import { ShopAPI, artName, collectionItems, useShop, type ShopCollection } from "../../../lib/shop";
import { SvgAsset, useArtLibrary } from "../../../assets/svg";
import { ShopItemPicture } from "../../shop/ShopPage";
import { UIButton, UIInput, UISearchInput } from "../../ui";
import { ShopEmpty, ShopPageTop } from "./fields";

type Kind = ShopCollection["kind"];

/**
 * Admin → Shop → New collection, on its own page: pick an Art category by its
 * pictures, say what they are and what they cost, and see the shop section a
 * child will see before selling it.
 */
export function NewCollectionPage({ onBack, onCreated }: { onBack: () => void; onCreated: (id: string) => void }) {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.${key}`, vars);
  const shop = useShop();
  const library = useArtLibrary();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [kind, setKind] = useState<Kind>("avatar");
  const [price, setPrice] = useState(200);
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [error, setError] = useState("");

  const categories = useMemo(() => {
    const by = new Map<string, string[]>();
    for (const a of library) {
      if (!a.category || a.category === "avatars") continue;
      by.set(a.category, [...(by.get(a.category) ?? []), a.id]);
    }
    return [...by.entries()].map(([name, ids]) => ({ name, ids })).sort((a, b) => a.name.localeCompare(b.name));
  }, [library]);
  const sold = new Map(shop.collections.map((c) => [c.category, c]));
  const q = query.trim().toLowerCase();
  const shown = categories.filter((c) => !q || c.name.includes(q));
  const chosen = categories.find((c) => c.name === category);

  const preview: ShopCollection | null = chosen ? { id: "preview", category: chosen.name, kind, price, names: { en: nameEn || undefined, km: nameKm || undefined } } : null;
  const previewItems = preview ? collectionItems(preview, library) : [];
  const previewName = nameEn || nameKm || (chosen ? artName(chosen.name) : "");

  const create = () => {
    if (!chosen) return;
    const id = `col-${chosen.name}`.replace(/[^a-z0-9-]+/g, "-").slice(0, 40);
    if (!ShopAPI.addCollection({ id, category: chosen.name, kind, price, names: { en: nameEn || undefined, km: nameKm || undefined } })) {
      setError(k("addFailed"));
      return;
    }
    onCreated(id);
  };

  return (
    <div className="space-y-5" data-testid="admin-collection-new">
      <ShopPageTop title={k("addCollectionTitle")} subtitle={k("addCollectionHelp")} onBack={onBack} />

      <section className="space-y-2">
        <h4 className="text-sm font-bold text-ink">{k("step1")}</h4>
        <UISearchInput size="sm" label={k("searchCategories")} value={query} onChange={(e) => setQuery(e.currentTarget.value)} />
        {shown.length === 0 ? (
          <ShopEmpty text={categories.length ? k("noMatch") : k("noArtCategories")} />
        ) : (
          <ul className="grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4" role="listbox" aria-label={k("artCategory")}>
            {shown.map((c) => {
              const onSale = sold.get(c.name);
              const picked = c.name === category;
              return (
                <li key={c.name}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={picked}
                    disabled={Boolean(onSale)}
                    onClick={() => {
                      setCategory(c.name);
                      setError("");
                    }}
                    className={`w-full space-y-1.5 rounded-xl border-2 bg-surface p-2 text-left transition ${picked ? "border-violet-500 ring-2 ring-violet-200 dark:ring-violet-500/30" : "border-line hover:border-violet-300"} disabled:cursor-not-allowed disabled:opacity-50`}
                    data-testid={`admin-category-${c.name}`}
                  >
                    <span className="flex gap-1">
                      {c.ids.slice(0, 3).map((id) => (
                        <span key={id} className="aspect-square w-1/3 overflow-hidden rounded-lg bg-surface-muted">
                          <SvgAsset id={id} size="100%" untitled />
                        </span>
                      ))}
                    </span>
                    <span className="flex items-center gap-1 text-xs font-bold text-ink">
                      {picked ? <Check className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden /> : null}
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="block text-[11px] text-muted">{onSale ? k("alreadyOnSale") : k("pictureCount", { count: formatNumber(c.ids.length) })}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-bold text-ink">{k("step2")}</h4>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={k("sellAs")}>
          {(["avatar", "banner"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={kind === id}
              onClick={() => setKind(id)}
              className={`rounded-xl border-2 bg-surface p-3 text-left ${kind === id ? "border-violet-500" : "border-line hover:border-violet-300"}`}
            >
              <span className="block text-sm font-bold text-ink">{t(`shop.kinds.${id}`)}</span>
              <span className="block text-xs text-muted">{t(`shop.kindNotes.${id}`)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-bold text-ink">{k("step3")}</h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            {k("pricePerPicture")}
            <UIInput type="number" inputMode="numeric" min={1} max={5000} value={price} onChange={(e) => setPrice(Math.max(1, Math.min(5000, Math.round(Number(e.currentTarget.value)) || 1)))} />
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
      </section>

      {preview ? (
        <section className="space-y-2" data-testid="admin-collection-preview">
          <h4 className="text-sm font-bold text-ink">{k("previewTitle")}</h4>
          <div className="space-y-2 rounded-2xl border border-line bg-surface-muted p-3">
            <div className="flex items-end justify-between gap-3">
              <p className="truncate text-base font-bold text-ink">{previewName}</p>
              <span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                {t("shop.collected", { count: formatNumber(0), total: formatNumber(previewItems.length) })}
              </span>
            </div>
            <ul className={`grid gap-2 ${kind === "banner" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-4"}`}>
              {previewItems.slice(0, kind === "banner" ? 2 : 4).map((it) => (
                <li key={it.id} className="space-y-1 rounded-xl border border-line bg-surface p-1.5">
                  <ShopItemPicture item={it} name={previewName} />
                  <p className="text-center text-xs font-bold tabular-nums text-violet-700 dark:text-violet-300">{formatNumber(price)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {error ? <p className="text-xs font-bold text-rose-600">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <UIButton icon={<Plus aria-hidden />} onClick={create} disabled={!chosen} data-testid="admin-collection-create">
          {chosen ? k("createWith", { count: formatNumber(chosen.ids.length) }) : k("pickCategoryFirst")}
        </UIButton>
        <UIButton variant="ghost" onClick={onBack}>
          {k("cancel")}
        </UIButton>
      </div>
    </div>
  );
}
