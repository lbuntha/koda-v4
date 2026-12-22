import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { translate as t } from "../../../lib/i18n";
import type { ContentLanguage } from "../../../lib/contentLanguages";
import { UIBadge, UIButton, UIInput, UIToggle } from "../../../components/ui";

/**
 * SC12a · The content language list: add a language, say whether it is needed
 * to publish, or take an optional one away. English and Khmer start needed.
 * A language added here needs no release: cards gain a tab for it.
 */
export function LanguagesPanel({ languages, canEdit, saving, onSave }: {
  languages: readonly ContentLanguage[];
  canEdit: boolean;
  saving: boolean;
  onSave(next: ContentLanguage[]): void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const cleanCode = code.trim().toLowerCase();
  const canAdd = /^[a-z]{2,3}$/.test(cleanCode) && name.trim() !== "" && !languages.some((l) => l.code === cleanCode);
  const needed = languages.filter((l) => l.required).length;

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4" aria-labelledby="city-languages">
      <div>
        <h2 id="city-languages" className="koda-admin-section-title">{t("admin.cityStudio.languages.title")}</h2>
        <p className="text-sm text-muted">{t("admin.cityStudio.languages.intro")}</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {languages.map((l) => (
          <li key={l.code} className="flex items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-1.5">
            <span className="font-semibold text-ink">{l.name}</span>
            <span className="font-mono text-xs text-muted">{l.code}</span>
            {canEdit ? (
              <UIToggle checked={l.required} label={t("admin.cityStudio.languages.neededFor", { name: l.name })}
                disabled={saving || (l.required && needed === 1)}
                onChange={() => onSave(languages.map((x) => (x.code === l.code ? { ...x, required: !x.required } : x)))} />
            ) : (
              <UIBadge variant={l.required ? "primary" : "neutral"}>{t(l.required ? "common.languages.needed" : "common.languages.optional")}</UIBadge>
            )}
            {canEdit && !l.required && (
              <button type="button" disabled={saving} aria-label={t("admin.cityStudio.languages.remove", { name: l.name })}
                onClick={() => onSave(languages.filter((x) => x.code !== l.code))} className="rounded-lg p-1 text-muted hover:text-ink">
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!canAdd) return; onSave([...languages, { code: cleanCode, name: name.trim(), required: false }]); setCode(""); setName(""); }}>
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {t("admin.cityStudio.languages.code")}
            <UIInput value={code} maxLength={3} className="w-24" onChange={(e) => setCode(e.target.value)} placeholder="th" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {t("admin.cityStudio.languages.name")}
            <UIInput value={name} maxLength={40} className="w-48" onChange={(e) => setName(e.target.value)} placeholder="Thai" />
          </label>
          <UIButton type="submit" variant="secondary" icon={<Plus />} disabled={!canAdd || saving}>{t("admin.cityStudio.languages.add")}</UIButton>
        </form>
      )}
      <p className="text-xs text-muted">{t("admin.cityStudio.languages.note")}</p>
    </section>
  );
}
