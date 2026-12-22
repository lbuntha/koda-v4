import React from "react";
import type { ContentLanguage } from "../../lib/contentLanguages";
import { useT } from "../../lib/i18n";
import { UITabs } from "./UITabs";

export interface UILanguageTabsProps {
  /** The content languages, from `useContentLanguages()`. */
  languages: readonly ContentLanguage[];
  /** The language being written now. */
  value: string;
  onChange(code: string): void;
  /** Whether everything on the form is written in this language. */
  filled(code: string): boolean;
  className?: string;
}

/**
 * Write content one language at a time (SC12a).
 *
 * One tab per content language, so a form never hard-codes English and Khmer
 * and a new language appears without a code change. Each tab says what is
 * left: "needed" for a language that must be written before publishing,
 * "optional" for one that may stay empty. A finished one shows only its name.
 */
export const UILanguageTabs: React.FC<UILanguageTabsProps> = ({ languages, value, onChange, filled, className = "" }) => {
  const { t } = useT();
  const items = languages.map((l) => ({
    id: l.code,
    label: l.name,
    count: filled(l.code) ? undefined : l.required ? t("common.languages.needed") : t("common.languages.optional"),
  }));
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <UITabs items={items} value={value} onChange={onChange} label={t("common.languages.label")} />
      <p className="text-xs text-muted">{t("common.languages.hint")}</p>
    </div>
  );
};
