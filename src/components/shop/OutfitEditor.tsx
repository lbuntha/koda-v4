import { useState } from "react";
import { useT } from "../../lib/i18n";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { SAMPLE_OUTFIT, WEARABLES, type Outfit } from "../../lib/wardrobe";
import { KodaAvatarChoices } from "../KodaAvatarChoices";
import { OutfitPreview } from "./OutfitPreview";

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
  </div>;
}
