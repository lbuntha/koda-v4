import { WardrobeCatalog } from "./WardrobeCatalog";
import { useState } from "react";
import { formatNumber, translate, useT } from "../../../lib/i18n";
import { MAX_ITEMS, ShopAPI, useShop, type ShopItem } from "../../../lib/shop";
import { WearableIcon } from "../../shop/WearableIcon";
import { OutfitEditor } from "../../shop/OutfitEditor";
import { outfitFromItems, outfitStyle, WEARABLES, isWearable, SAMPLE_OUTFIT, type Outfit } from "../../../lib/wardrobe";
import { UIButton, UIInput, UIModal } from "../../ui";
import { CoinFields, validRows } from "./WardrobeCoins";

const labels = {
  pet: ["Pet", "សត្វចិញ្ចឹម"],
  hat: ["Cap", "មួក"], glasses: ["Glasses", "វ៉ែនតា"], top: ["Jacket", "អាវក្រៅ"],
  hair: ["Hair", "ម៉ូដសក់"], bag: ["Bag", "កាបូប"],
  pants: ["Pants", "ខោ"], shoes: ["Shoes", "ស្បែកជើង"],
};

export function WardrobeStudio() {
  const { t, language } = useT();
  const w = (key: string, vars?: Record<string, string>) => t(`shop.wardrobe.${key}`, vars);
  const [pageName, setPageName] = useState("sets");
  const { items, wardrobeCoins } = useShop();
  const [name, setName] = useState("");
  const [colors, setColors] = useState<Outfit>({ ...SAMPLE_OUTFIT, pet: undefined });
  const slots = WEARABLES.filter(kind => colors[kind]);
  const [coins, setCoins] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const rows = slots.map(id => ({
    id, kind: id, style: outfitStyle(colors, id), label: t(`shop.kinds.${id}`), amount: wardrobeCoins[id], color: colors[id],
  }));
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState("");
  const busy = !!saving;
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState<ShopItem[]>([]);
  const sets = new Map<string, ShopItem[]>();
  for (const item of items) {
    if (!isWearable(item.kind) || item.archived || item.access === "free") continue;
    const id = item.id.endsWith("-" + item.kind) ? item.id.slice(0, -item.kind.length - 1) : item.id;
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id)!.push(item);
  }

  const pieceName = (p: ShopItem) => (language === "km" ? p.names?.km : p.names?.en) || p.id;
  const editRows = (editing ? sets.get(editing) ?? [] : []).map(p => ({
    id: p.id, label: pieceName(p), amount: p.price, color: p.value, kind: p.kind, style: p.style,
  }));
  const dirty = editRows.some(row => Number(edits[row.id] ?? row.amount) !== row.amount);

  async function save(next: ShopItem[], success: string) {
    setSaving(success);
    setStatus("");
    try {
      await ShopAPI.saveWardrobe(next);
      setStatus(success);
      if (success === "coinsSaved") setEditing(null);
      if (success === "saved") { setCoins({}); setName(""); setQuery(""); setPage(0); }
    } catch {
      setStatus("error");
    } finally {
      setSaving("");
    }
  }

  function draft() {
    const id = "wear-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20);
    const pieces = slots.map(kind => {
      const style = outfitStyle(colors, kind);
      const title = (lang: "en" | "km") => style
        ? translate(`shop.wardrobe.styles.${style}`, undefined, lang)
        : labels[kind][lang === "en" ? 0 : 1];
      return {
        id: id + "-" + kind, kind, style, value: colors[kind]!, hidden: true, price: Number(coins[kind] ?? wardrobeCoins[kind]),
        names: { en: name.trim() + " · " + title("en"), km: name.trim() + " · " + title("km") },
      };
    });
    void save([...items, ...pieces], "saved");
  }

  const full = items.length + slots.length > MAX_ITEMS;
  const valid = slots.length > 0 && name.trim() && validRows(rows, coins);
  const shown = [...sets.entries()].reverse().filter(([, pieces]) => pieces.some((p) =>
    [p.names?.km, p.names?.en, p.id].join(" ").toLowerCase().includes(query.trim().toLowerCase())));
  return <section className="space-y-4 rounded-2xl border border-line bg-surface p-4">
    <h2 className="koda-admin-section-title">{w("title")}</h2>
    <div className="flex flex-wrap gap-2">
      {["sets", "items", "defaults", "groups"].map(key => <UIButton key={key} size="sm" disabled={busy}
        aria-pressed={pageName === key} variant={pageName === key ? "primary" : "secondary"}
        onClick={() => { setPageName(key); setPreview([]); setStatus(""); }}>{t(`shop.studio.${key}`)}</UIButton>)}
    </div>
    {pageName !== "sets" ? <WardrobeCatalog key={pageName} page={pageName} /> : <>
    <p className="koda-admin-label">{w("help")}</p>
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <OutfitEditor colors={preview.length ? outfitFromItems(preview) : colors} onChange={setColors} readOnly={!!preview.length} />
      {preview.length ? <div className="space-y-3">
        {preview.map(piece => <p className="koda-admin-label" key={piece.id}>
          {pieceName(piece)} · {w("amount", { count: formatNumber(piece.price) })}
        </p>)}
        <UIButton variant="secondary" onClick={() => setPreview([])}>{w("back")}</UIButton>
      </div> : <fieldset disabled={busy} className="min-w-0 space-y-3">
        <label className="koda-admin-label block">{w("name")}
          <UIInput value={name} maxLength={26} onChange={e => setName(e.target.value)} />
        </label>
        <h3 className="koda-admin-card-title">{w("coins")}</h3>
        <CoinFields rows={rows} changes={coins} onChange={setCoins} />
        <UIButton isLoading={saving === "saved"} disabled={!valid || full} onClick={draft}>{w("draft")}</UIButton>
        {full && <p>{w("full")}</p>}
      </fieldset>}
    </div>
    {!editing && <p role="status">{status && w(status)}</p>}
    {editing && <UIModal isOpen title={w("editCoins")} onClose={() => { if (!busy) setEditing(null); }}
      footer={<>
        <UIButton variant="secondary" disabled={busy} onClick={() => setEditing(null)}>{t("common.cancel")}</UIButton>
        <UIButton isLoading={busy} disabled={!dirty || !validRows(editRows, edits)} onClick={() => {
          const amounts = new Map(editRows.map(row => [row.id, Number(edits[row.id] ?? row.amount)]));
          void save(items.map(p => amounts.has(p.id) ? { ...p, price: amounts.get(p.id)! } : p), "coinsSaved");
        }}>{w("saveCoins")}</UIButton>
      </>}>
      <fieldset disabled={busy}>
        <CoinFields rows={editRows} changes={edits} onChange={setEdits} />
      </fieldset>
      {status === "error" && <p role="alert">{w(status)}</p>}
    </UIModal>}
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
          {pieces.map(p => <p key={p.id} className="koda-admin-label flex items-center gap-2 break-words py-1">
            {isWearable(p.kind) && <span className="w-12 shrink-0"><WearableIcon kind={p.kind} color={p.value} style={p.style} /></span>}
            {pieceName(p)} · {w("amount", { count: formatNumber(p.price) })} · {w(p.hidden ? "hidden" : "live")}
          </p>)}
        </div>
        <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => {
          setStatus(""); setEdits({}); setEditing(id); setPreview([]);
        }}>{w("editCoins")}</UIButton>
        <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => setPreview(preview[0]?.id === pieces[0].id ? [] : pieces)}>{w(preview[0]?.id === pieces[0].id ? "back" : "preview")}</UIButton>
        <UIButton size="sm" disabled={busy} onClick={() => void save(items.map(p => selected.has(p.id) ? { ...p, hidden: live } : p), live ? "hidden" : "live")}>
          {w(live ? "hide" : "release")}
        </UIButton>
      </div>;
    })}
    </>}
  </section>;
}
