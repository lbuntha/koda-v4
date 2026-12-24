import { avatarName } from "../../../lib/avatars";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useT, formatNumber } from "../../../lib/i18n";
import { KODA_AVATAR_IDS, kodaAvatarId } from "../../../lib/kodaAvatarIds";
import { builtin, listed, MAX_ITEMS, ROOM_THEMES, ShopAPI, useShop, type ShopConfig, type ShopItem, type WardrobeCollection } from "../../../lib/shop";
import { isWearable, outfitFromItems, STYLE_OPTIONS, WEARABLES, wearableStyle } from "../../../lib/wardrobe";
import { OutfitPreview, WearableIcon } from "../../shop/OutfitPreview";
import { UIButton, UIDataTable, UIInput } from "../../ui";

const slots = ["companion", ...WEARABLES] as const;
const statuses = ["live", "hidden", "archived"];
const access = ["paid", "free"];
const uid = () => "look-" + crypto.randomUUID().replaceAll("-", "");
const statusOf = (it: ShopItem) => it.archived ? "archived" : it.hidden ? "hidden" : "live";
const initial = { companion: "starter-companion", top: "starter-top", pants: "starter-pants", shoes: "starter-shoes" };
type Starter = NonNullable<ShopConfig["starter"]>;

function Choice({ label, value, options, onChange, title, disabled }: {
  label: string; value: string; options: readonly string[]; onChange(value: string): void;
  title(value: string): string; disabled?: boolean;
}) {
  return <label className="koda-admin-label grid min-w-0 gap-1">{label}
    <select className="h-11 w-full rounded-xl border border-line bg-surface px-2" aria-label={label}
      disabled={disabled} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(id => <option key={id} value={id}>{title(id)}</option>)}
    </select>
  </label>;
}

export function WardrobeCatalog({ page }: { page: string }) {
  const { t, language } = useT();
  const w = (key: string) => t(`shop.studio.${key}`);
  const kindName = (kind: string) => t(`shop.kinds.${kind}`);
  const modelName = (model: string) => avatarName(kodaAvatarId(model), language);
  const name = (it: Pick<ShopItem, "id" | "names">) => it.names?.[language === "km" ? "km" : "en"] || it.names?.en || it.id;
  const shop = useShop();
  const { items, wardrobeCollections: groups = [] } = shop;
  const [draft, setDraft] = useState<ShopItem>();
  const [group, setGroup] = useState<WardrobeCollection>();
  const [model, setModel] = useState("bear");
  const [selection, setSelection] = useState<Starter["slots"]>(shop.starter?.slots ?? initial);
  const [theme, setTheme] = useState(shop.roomTheme ?? "cozy");
  const [filters, setFilters] = useState({ slot: "", access: "", status: "", query: "" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const starterIds = Object.values(shop.starter?.slots ?? initial);
  const choices = [...builtin, ...items.filter(it => it.access === "free" && listed(it, groups) && !it.ages)];
  const pieces = choices.filter(it => Object.values(selection).includes(it.id));
  const protectedItem = draft && starterIds.includes(draft.id);
  const protectedGroup = group && items.some(it => it.wardrobeCollection === group.id && starterIds.includes(it.id));

  async function save(next: ShopItem[], settings?: Parameters<typeof ShopAPI.saveWardrobe>[2]) {
    setSaving(true);
    setMessage("");
    try {
      await ShopAPI.saveWardrobe(next, shop.wardrobeCoins, settings);
      setDraft(undefined);
      setGroup(undefined);
      setMessage("published");
    } catch {
      setMessage("error");
    } finally {
      setSaving(false);
    }
  }

  const actions = (valid: boolean, publish: () => void) => <div className="flex flex-wrap gap-2">
    <UIButton disabled={!valid} isLoading={saving} onClick={publish}>{w("publish")}</UIButton>
    {(draft || group) && <UIButton variant="secondary" onClick={() => {
      setGroup(undefined); setDraft(undefined); setMessage("");
    }}>{t("common.cancel")}</UIButton>}
  </div>;
  function names(en: string, km: string, change: (names: { en: string; km: string }) => void) {
    return (["en", "km"] as const).map(lang => <label key={lang} className="koda-admin-label">{w(lang)}
      <UIInput maxLength={40} value={lang === "en" ? en : km} onChange={e => change({ en, km, [lang]: e.target.value })} />
    </label>);
  }
  const grid = "grid gap-4 md:grid-cols-2";
  const rows = items.filter(it => (isWearable(it.kind) || it.kind === "companion") &&
    (!filters.slot || filters.slot === it.kind) && (!filters.access || filters.access === (it.access ?? "paid")) &&
    (!filters.status || filters.status === statusOf(it)) &&
    [it.id, it.names?.en, it.names?.km].join(" ").toLowerCase().includes(filters.query.trim().toLowerCase()));

  function reorder<T extends { id: string }>(all: T[], shown: T[], row: T, publish: (next: T[]) => void) {
    return <div className="flex gap-1">{[-1, 1].map(step => {
      const target = shown[shown.indexOf(row) + step];
      const Icon = step === 1 ? ArrowDown : ArrowUp;
      return <UIButton key={step} size="sm" variant="secondary" aria-label={w(step === 1 ? "down" : "up")}
        disabled={!target} onClick={() => {
          const next = all.map(it => it === target ? row : it === row ? target : it);
          publish(next);
        }}><Icon size={16} /></UIButton>;
    })}</div>;
  }

  function editor(item: ShopItem) {
    const existing = items.some(it => it.id === item.id);
    const models = KODA_AVATAR_IDS.filter(id => !items.some(it => it.id !== item.id && it.kind === "companion" && it.value === id));
    const styles = isWearable(item.kind) ? STYLE_OPTIONS[item.kind] : undefined;
    const patch = (changes: Partial<ShopItem>) => setDraft({ ...item, ...changes });
    const companion = item.kind === "companion";
    const valid = !!item.names?.en?.trim() && !!item.names.km?.trim() &&
      (item.access === "free" || (Number.isInteger(item.price) && item.price > 0 && item.price <= 5000)) &&
      (!protectedItem || listed(item, groups)) && (!companion || models.some(id => id === item.value));
    return <div className={grid}>
      <div className="space-y-3">
        <OutfitPreview isolated label={name(item)} avatar={kodaAvatarId(companion ? item.value : model)} outfit={outfitFromItems([item])} />
        <Choice label={w("model")} value={companion ? item.value : model} options={companion ? models : KODA_AVATAR_IDS}
          disabled={companion && existing} title={modelName} onChange={value => companion ? patch({ value }) : setModel(value)} />
        {protectedItem && <p className="koda-admin-label">{w("replace")}</p>}
      </div>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {names(item.names?.en ?? "", item.names?.km ?? "", names => patch({ names }))}
          <Choice label={w("slot")} value={item.kind} disabled={existing} options={slots.filter(s => s !== "companion" || models.length)}
            title={kindName} onChange={value => {
              const kind = slots.find(s => s === value)!;
              patch({ kind, style: undefined, value: kind === "companion" ? models[0] : companion ? "#7755bb" : item.value });
            }} />
          {!companion && <label className="koda-admin-label">{w("color")}
            <input type="color" className="block h-11 w-full" value={item.value} onChange={e => patch({ value: e.target.value })} />
          </label>}
          {styles && <Choice label={w("style")} value={item.style ?? styles[0]} options={styles}
            title={id => t(`shop.wardrobe.styles.${id}`)} onChange={id => patch({ style: wearableStyle(item.kind, id) })} />}
          <Choice label={w("group")} value={item.wardrobeCollection ?? ""} options={["", ...groups.map(c => c.id)]}
            title={id => id ? name(groups.find(c => c.id === id)!) : w("none")} onChange={id => patch({ wardrobeCollection: id || undefined })} />
          <Choice label={w("access")} value={item.access ?? "paid"} options={access} disabled={protectedItem}
            title={w} onChange={id => patch(id === "free" ? { access: "free", price: 0 } : { access: "paid", price: 150 })} />
          {item.access !== "free" && <label className="koda-admin-label">{w("price")}
            <UIInput type="number" min={1} max={5000} value={item.price || ""} onChange={e => patch({ price: Number(e.target.value) })} />
          </label>}
          <Choice label={w("status")} value={statusOf(item)} options={statuses} disabled={protectedItem} title={w}
            onChange={id => patch({ hidden: id !== "live", archived: id === "archived" })} />
        </div>
        {item.archived && <p className="koda-admin-label">{w("retain")}</p>}
        {groups.some(c => c.hidden && item.wardrobeCollection === c.id) && <p className="koda-admin-label">{w("paused")}</p>}
        {actions(valid, () => void save(existing ? items.map(it => it.id === item.id ? item : it) : [...items, item]))}
      </div>
    </div>;
  }

  return <fieldset disabled={saving} className="min-w-0 space-y-4">
    {page === "defaults" ? <div className={grid}>
      <div className="space-y-3">
        <OutfitPreview isolated theme={theme} label={w("defaults")} avatar={kodaAvatarId(pieces.find(it => it.kind === "companion")?.value)} outfit={outfitFromItems(pieces)} />
        <Choice label={w("room")} options={ROOM_THEMES} title={w} value={theme} onChange={id => setTheme(ROOM_THEMES.find(r => r === id)!)} />
      </div>
      <div className="space-y-4">
        <p className="koda-admin-label">{w("starterHelp")}</p>
        <div className="grid gap-3 sm:grid-cols-2">{slots.map(slot => {
          const options = choices.filter(it => it.kind === slot).map(it => it.id);
          if (slot === "hat" || slot === "glasses") options.unshift("");
          return <Choice key={slot} label={kindName(slot)} value={selection[slot] ?? ""} options={options}
            title={id => id ? name(choices.find(it => it.id === id)!) : w("none")} onChange={id => {
              const next = { ...selection, [slot]: id };
              if (!id && (slot === "hat" || slot === "glasses")) delete next[slot];
              setSelection(next);
            }} />;
        })}</div>
        {actions(true, () => void save(items, { roomTheme: theme,
          starter: { version: (shop.starter?.version ?? 1) + 1, slots: selection } }))}
      </div>
    </div> : page === "groups" ? group ? <>
      <div className={grid}>{names(group.names.en, group.names.km, names => setGroup({ ...group, names }))}</div>
      <Choice label={w("status")} value={group.hidden ? "hidden" : "live"} options={["live", "hidden"]} title={w}
        disabled={protectedGroup} onChange={id => setGroup({ ...group, hidden: id === "hidden" })} />
      {protectedGroup && <p>{w("replace")}</p>}
      {actions(!!group.names.en.trim() && !!group.names.km.trim(), () => void save(items, {
        wardrobeCollections: groups.some(c => c.id === group.id) ? groups.map(c => c.id === group.id ? group : c) : [...groups, group],
      }))}
    </> : <>
      <p className="koda-admin-label">{w("groupHelp")}</p>
      <UIButton disabled={groups.length >= 50} onClick={() => { setMessage(""); setGroup({ id: uid(), names: { en: "", km: "" } }); }}>{w("newGroup")}</UIButton>
      <UIDataTable<WardrobeCollection> rows={groups} rowKey={c => c.id} columns={[
        { key: "group", header: w("group"), render: name },
        { key: "count", header: w("items"), render: c => formatNumber(items.filter(it => it.wardrobeCollection === c.id).length) },
        { key: "status", header: w("status"), render: c => w(c.hidden ? "hidden" : "live") },
        { key: "order", header: w("order"), render: c => reorder(groups, groups, c, next => void save(items, { wardrobeCollections: next })) },
        { key: "edit", header: "", render: c => <UIButton variant="secondary" size="sm" onClick={() => { setMessage(""); setGroup(c); }}>{w("edit")}</UIButton> },
      ]} />
    </> : draft ? editor(draft) : <>
      <div className="flex flex-wrap items-end gap-3">
        <label className="koda-admin-label grow">{w("search")}<UIInput type="search" value={filters.query}
          onChange={e => setFilters({ ...filters, query: e.target.value })} /></label>
        {(["slot", "access", "status"] as const).map(key => <Choice key={key} label={w(key)} value={filters[key]}
          options={["", ...({ slot: slots, access, status: statuses })[key]]} title={id => id ? key === "slot" ? kindName(id) : w(id) : w("all")}
          onChange={id => setFilters({ ...filters, [key]: id })} />)}
        <UIButton disabled={items.length >= MAX_ITEMS} onClick={() => { setMessage(""); setDraft({ id: uid(), kind: "hat", value: "#6255cb", price: 150 }); }}>{w("add")}</UIButton>
      </div>
      <UIDataTable<ShopItem> rows={rows} rowKey={it => it.id} pageSize={12} columns={[
        { key: "name", header: w("items"), render: it => <div className="flex items-center gap-2">
          {isWearable(it.kind) && <span className="w-10 shrink-0"><WearableIcon kind={it.kind} style={it.style} color={it.value} /></span>}
          <span>{name(it)}<small className="block">{kindName(it.kind)}{starterIds.includes(it.id) && " · " + w("defaults")}</small></span>
        </div> },
        { key: "price", header: w("access"), render: it => it.access === "free" ? w("free") : t("shop.wardrobe.amount", { count: formatNumber(it.price) }) },
        { key: "status", header: w("status"), render: it => groups.some(c => c.id === it.wardrobeCollection && c.hidden) && !it.hidden ? w("paused") : w(statusOf(it)) },
        { key: "order", header: w("order"), render: it => reorder(items, rows, it, next => void save(next)) },
        { key: "actions", header: "", render: it => <div className="flex flex-wrap gap-2">
          <UIButton size="sm" variant="secondary" onClick={() => { setMessage(""); setDraft(it); }}>{w("edit")}</UIButton>
          {it.kind !== "companion" && <UIButton size="sm" variant="secondary" disabled={items.length >= MAX_ITEMS}
            onClick={() => { setMessage(""); setDraft({ ...it, id: uid(), hidden: true, archived: false }); }}>{w("copy")}</UIButton>}
        </div> },
      ]} />
    </>}
    {message && <p role={message === "error" ? "alert" : "status"}>{message === "error" ? t("shop.wardrobe.error") : w(message)}</p>}
  </fieldset>;
}
