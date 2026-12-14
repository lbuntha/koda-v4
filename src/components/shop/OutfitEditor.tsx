import { useState } from "react";
import { useT } from "../../lib/i18n";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { STYLE_OPTIONS, outfitStyle, SAMPLE_OUTFIT, WEARABLES, type Outfit } from "../../lib/wardrobe";
import { KodaAvatarChoices } from "../KodaAvatarChoices";
import { OutfitPreview, WearableIcon } from "./OutfitPreview";

export function OutfitEditor({ colors, onChange, readOnly = false }: {
  colors: Outfit; onChange: (colors: Outfit) => void; readOnly?: boolean;
}) {
  const { t } = useT();
  const selected = useKodaAvatar();
  const [avatar, setAvatar] = useState(selected);
  return <div className="space-y-3">
    <OutfitPreview isolated label={t("shop.wardrobe.title")} avatar={avatar} outfit={colors} />
    <KodaAvatarChoices value={avatar} onChange={setAvatar} />
    {!readOnly && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {WEARABLES.map(kind => {
        const label = t(`shop.kinds.${kind}`);
        return <div key={kind} className="flex items-center justify-between gap-1 rounded-xl border border-line p-2">
          <label className="koda-admin-label flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-violet-600" checked={!!colors[kind]} onChange={e => {
              const next = { ...colors };
              if (e.target.checked) next[kind] = SAMPLE_OUTFIT[kind];
              else delete next[kind];
              onChange(next);
            }} />
            {label}
          </label>
          <input type="color" aria-label={label} className="size-8 cursor-pointer rounded-lg disabled:opacity-20" disabled={!colors[kind]}
            value={colors[kind] ?? SAMPLE_OUTFIT[kind]} onChange={e => onChange({ ...colors, [kind]: e.target.value })} />
        </div>;
      })}
    </div>}
    {!readOnly && (["hat", "pants", "shoes"] as const).map(kind => {
      const color = colors[kind];
      if (!color) return null;
      const styles = STYLE_OPTIONS[kind];
      const current = outfitStyle(colors, kind);
      return <fieldset key={kind} className="space-y-2">
        <legend className="koda-admin-card-title">{t(`shop.wardrobe.${kind}Styles`)}</legend>
        <div className="grid grid-cols-3 gap-2">
          {styles.map(style => <button type="button" key={style} aria-pressed={current === style}
            className="koda-admin-label flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 border-line p-2 hover:bg-surface-muted aria-pressed:border-violet-500 aria-pressed:bg-violet-50 dark:aria-pressed:bg-violet-950"
            onClick={() => onChange({ ...colors, [kind + "Style"]: style })}>
            <span className="w-16 max-w-full"><WearableIcon kind={kind} color={color} style={style} /></span>
            {t(`shop.wardrobe.styles.${style}`)}
          </button>)}
        </div>
      </fieldset>;
    })}
  </div>;
}
