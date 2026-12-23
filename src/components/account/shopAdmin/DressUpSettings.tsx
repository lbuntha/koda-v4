import { useState } from "react";
import { useT } from "../../../lib/i18n";
import { dressDefaults, ShopAPI, testerKey, useShop, type DressControls } from "../../../lib/shop";
import { UIButton, UIInput, UIToggleRow } from "../../ui";

const switches = ["enabled", "purchases", "characters", "testOnly", "maintenance"] as const;

export function DressUpSettings() {
  const { t } = useT();
  const shop = useShop();
  const [draft, setDraft] = useState<DressControls>();
  const [ids, setIds] = useState("");
  const [state, setState] = useState("");
  const flags = draft ?? shop.dressUp ?? dressDefaults;
  const added = (flags.testOnly ? ids : "").trim().split(/[\s,]+/).filter(Boolean);
  const invalid = added.some(id => !/^l_[a-f0-9]{20}$/.test(id)) || added.length + flags.testers.length > 100;
  const label = (key: string) => t(`shop.rollout.${key}`);
  async function publish() {
    setState("saving");
    try {
      const testers = [...new Set([...flags.testers, ...await Promise.all(added.map(testerKey))])];
      if (shop !== ShopAPI.current()) throw new Error("Shop changed");
      await ShopAPI.saveWardrobe(shop.items, shop.wardrobeCoins, { dressUp: { ...flags, testers } });
      setIds("");
      setDraft(undefined);
      setState("saved");
    } catch {
      setState("error");
    }
  }
  return <fieldset className="min-w-0 space-y-3 rounded-2xl border border-line bg-surface p-4" disabled={state === "saving"}>
    <h3 className="koda-admin-section-title">{label("title")}</h3>
    {switches.map(key => <UIToggleRow key={key} title={label(key)} description={label(key + "Help")}
      checked={flags[key]} onChange={() => { setDraft({ ...flags, [key]: !flags[key] }); setState(""); }} />)}
    {flags.testOnly && <>
      <label className="koda-admin-label block">{label("ids")}
        <UIInput value={ids} placeholder="l_…" onChange={e => { setIds(e.target.value); setState(""); }} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <span className="koda-admin-label">{t("shop.rollout.count", { count: flags.testers.length })}</span>
        <UIButton variant="secondary" size="sm" onClick={() => { setDraft({ ...flags, testers: [] }); setIds(""); setState(""); }}>
          {label("clear")}
        </UIButton>
      </div>
      {invalid && <p role="alert">{label("invalid")}</p>}
    </>}
    <UIButton isLoading={state === "saving"} disabled={(flags.testOnly && invalid) || (!draft && !added.length)}
      onClick={publish}>{label("save")}</UIButton>
    {state === "error" && <p role="alert">{t("shop.wardrobe.error")}</p>}
    {state === "saved" && <p role="status">{t("shop.studio.published")}</p>}
  </fieldset>;
}
