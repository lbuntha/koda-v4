import { useState } from "react";
import { useT } from "../../../lib/i18n";
import { MAX_ITEMS, ShopAPI, useShop, type ShopItem } from "../../../lib/shop";
import { OutfitEditor } from "../../shop/OutfitEditor";
import { WEARABLES, isWearable, SAMPLE_OUTFIT, type Outfit } from "../../../lib/wardrobe";
import { UIButton } from "../../ui";

const labels = {
  hat: ["Cap", "មួក"], glasses: ["Glasses", "វ៉ែនតា"], top: ["Jacket", "អាវក្រៅ"],
  pants: ["Pants", "ខោ"], shoes: ["Shoes", "ស្បែកជើង"],
};

export function WardrobeStudio() {
  const { t, language } = useT();
  const w = (key: string) => t(`shop.wardrobe.${key}`);
  const { items } = useShop();
  const [name, setName] = useState("");
  const [colors, setColors] = useState<Outfit>(SAMPLE_OUTFIT);
  const slots = WEARABLES.filter(kind => colors[kind]);
  const [price, setPrice] = useState("30");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState<ShopItem[]>([]);
  const sets = new Map<string, ShopItem[]>();
  for (const item of items) {
    if (!isWearable(item.kind)) continue;
    const id = item.id.endsWith("-" + item.kind) ? item.id.slice(0, -item.kind.length - 1) : item.id;
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id)!.push(item);
  }

  async function save(next: ShopItem[], success: string) {
    setBusy(true);
    setStatus("");
    try {
      await ShopAPI.saveWardrobe(next);
      setStatus(success);
      if (success === "saved") { setName(""); setQuery(""); setPage(0); }
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  function draft() {
    const id = "wear-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20);
    const pieces = slots.map((kind) => ({
      id: id + "-" + kind, kind, value: colors[kind]!, hidden: true, price: Number(price),
      names: { en: name.trim() + " · " + labels[kind][0],
        km: name.trim() + " · " + labels[kind][1] },
    }));
    void save([...items, ...pieces], "saved");
  }

  const full = items.length + slots.length > MAX_ITEMS;
  const valid = slots.length > 0 && name.trim() && Number.isInteger(+price) && +price >= 1 && +price <= 5000;
  const shown = [...sets.entries()].reverse().filter(([, pieces]) => pieces.some((p) =>
    [p.names?.km, p.names?.en, p.id].join(" ").toLowerCase().includes(query.trim().toLowerCase())));
  return <section className="space-y-4 rounded-2xl border border-line bg-surface p-4">
    <h2 className="koda-admin-section-title">{w("title")}</h2>
    <p className="koda-admin-label">{w("help")}</p>
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <OutfitEditor colors={preview.length ? Object.fromEntries(preview.map(p => [p.kind, p.value])) : colors} onChange={setColors} readOnly={!!preview.length} />
      <div className="space-y-3">
        <label className="koda-admin-label block">{w("name")}
          <input className="block w-full rounded-xl border border-line bg-surface p-2" value={name} maxLength={26} onChange={e => { setName(e.target.value); setPreview([]); }} />
        </label>
        <div className="flex flex-wrap gap-3">
          <label className="koda-admin-label">{w("price")}
            <input className="block w-24 rounded-xl border border-line bg-surface p-2" type="number" min={1} max={5000} value={price} onChange={e => setPrice(e.target.value)} />
          </label>
        </div>
        <UIButton disabled={busy || !valid || full || !!preview.length} onClick={draft}>{w("draft")}</UIButton>
        {full && <p>{w("full")}</p>}
      </div>
    </div>
    <p role="status">{status && w(status)}</p>
    <input type="search" aria-label={w("search")} placeholder={w("search")} className="w-full rounded-xl border border-line bg-surface p-2" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
    {shown.length > 12 && <div className="flex items-center justify-between">
      <UIButton size="sm" disabled={!page} onClick={() => setPage(page - 1)}>{w("previous")}</UIButton>
      <span>{page + 1} / {Math.ceil(shown.length / 12)}</span>
      <UIButton size="sm" disabled={(page + 1) * 12 >= shown.length} onClick={() => setPage(page + 1)}>{w("next")}</UIButton>
    </div>}
    {shown.slice(page * 12, page * 12 + 12).map(([id, pieces]) => {
      const live = pieces.every(p => !p.hidden);
      const selected = new Set(pieces.map(p => p.id));
      return <div key={id} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        <div className="min-w-0 flex-1">
          {pieces.map(p => <p key={p.id} className="koda-admin-label break-words">
            <span className="mr-2 inline-block size-3 rounded-full" style={{backgroundColor:p.value}} />
            {(language === "km" ? p.names?.km : p.names?.en) || p.id} · {p.price} · {w(p.hidden ? "hidden" : "live")}
          </p>)}
        </div>
        <UIButton size="sm" variant="secondary" onClick={() => setPreview(preview[0]?.id === pieces[0].id ? [] : pieces)}>{w(preview[0]?.id === pieces[0].id ? "back" : "preview")}</UIButton>
        <UIButton size="sm" disabled={busy} onClick={() => void save(items.map(p => selected.has(p.id) ? { ...p, hidden: live } : p), live ? "hidden" : "live")}>
          {w(live ? "hide" : "release")}
        </UIButton>
      </div>;
    })}
  </section>;
}
