import { useEffect, useState } from "react";

import { useT, type CatalogMessage } from "../lib/i18n";
import { messageTexts, tokensOf } from "../lib/i18n/edit";
import { usePermissions } from "../lib/sync";
import { COMMON_VOICE } from "../lib/voiceClips";
import { openStudio } from "../lib/studioLink";
import { themeSystem } from "../lib/themeSystem";
import { BADGE } from "../voiceStudio/badges";
import { UIButton, UITextarea } from "../components/ui";
import { currentOf, isMissing, spokenTexts, type Text } from "./texts";

const SKY = "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300";
const ROSE = "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300";
const INDIGO = "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300";

/** The words a message shows, with what Koda fills in standing out. */
function Words({ message }: { message: CatalogMessage | undefined }) {
  return (
    <>
      {messageTexts(message).map((text, i) => (
        <span key={i} className="block">
          {text.split(/(\{\w+\})/).map((part, n) =>
            /^\{\w+\}$/.test(part) ? (
              <span key={n} className={`rounded px-1 font-bold ${SKY}`}>{part}</span>
            ) : (
              part
            ),
          )}
        </span>
      ))}
    </>
  );
}

export function TextRow({ text, lang, dir, where, spoken, onOpen }: {
  text: Text;
  lang: string;
  dir: "ltr" | "rtl";
  /** Its screen or skill, when rows from many places are listed together. */
  where?: string;
  spoken: boolean;
  onOpen: () => void;
}) {
  const { t } = useT();
  const shown = currentOf(text) ?? text.draft;
  const missing = isMissing(text);
  return (
    <button
      type="button"
      // A skill that teaches English has nothing to put in another language.
      disabled={text.stays}
      onClick={onOpen}
      className="grid w-full cursor-pointer items-center gap-x-5 gap-y-1 px-4 py-3 text-left transition enabled:hover:bg-surface-muted disabled:cursor-default @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_7.5rem]"
    >
      <span lang="en" className="min-w-0 break-words text-sm text-ink">
        <Words message={text.english} />
        {where && <span className="text-xs text-muted">{where}</span>}
      </span>
      <span lang={shown === undefined ? undefined : lang} dir={shown === undefined ? undefined : dir} className="min-w-0 break-words text-base font-bold leading-relaxed text-ink">
        {shown === undefined ? (
          <span className="text-sm font-normal text-muted">{t(text.stays ? "admin.translations.stays" : "admin.translations.noWords")}</span>
        ) : (
          <Words message={shown} />
        )}
      </span>
      <span className="flex flex-wrap gap-1 @2xl:justify-end">
        {missing && (
          <span className={`${BADGE} ${text.draft ? INDIGO : ROSE}`}>{t(text.draft ? "admin.translations.draft" : "admin.translations.missing")}</span>
        )}
        {text.override !== undefined && <span className={`${BADGE} ${INDIGO}`}>{t("admin.translations.edited")}</span>}
        {spoken && <span className={`${BADGE} ${SKY}`}>{t("admin.translations.hasVoice")}</span>}
      </span>
    </button>
  );
}

/** The plural forms a language actually uses — Khmer has one, English two. */
const pluralForms = (lang: string): string[] => {
  try {
    return new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
  } catch {
    return ["other"];
  }
};

const draftOf = (message: CatalogMessage | undefined, forms: string[] | null): Record<string, string> => {
  if (!forms) return { text: messageTexts(message)[0] ?? "" };
  const set = (message && typeof message === "object" ? message : { other: message ?? "" }) as Record<string, string>;
  return Object.fromEntries(forms.map((form) => [form, set[form] ?? set.other ?? ""]));
};

/** One text, corrected in its place in the list. */
export function TextEditor({ text, lang, dir, where, busy, error, onSave, onReset, onClose }: {
  text: Text;
  lang: string;
  dir: "ltr" | "rtl";
  where: string;
  busy: boolean;
  error: string;
  onSave: (message: CatalogMessage, next: boolean) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const { can } = usePermissions();
  const forms = typeof text.english === "object" ? pluralForms(lang) : null;
  const saved = draftOf(currentOf(text), forms);
  const [draft, setDraft] = useState(() => (isMissing(text) ? draftOf(text.draft, forms) : saved));
  /** The sentence to open in Voice Studio, when children hear this text. */
  const [line, setLine] = useState<string>();
  useEffect(() => {
    let alive = true;
    void spokenTexts(text.skill ?? COMMON_VOICE, lang).then(
      (found) => alive && setLine(found.get(text.key)),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [text.key, text.skill, lang]);

  const values = Object.values(draft);
  const tokens = tokensOf(messageTexts(text.english));
  const named = tokens.split(",").filter(Boolean).map((x) => `{${x}}`).join(" ");
  const filled = values.every((value) => value.trim());
  const tokensOk = tokensOf(values) === tokens;
  const dirty = Object.keys(draft).some((form) => draft[form].trim() !== saved[form]);
  const ready = dirty && filled && tokensOk && !busy;
  const save = (next: boolean) => {
    const clean = Object.fromEntries(Object.entries(draft).map(([form, value]) => [form, value.trim()]));
    onSave(forms ? ({ ...clean, other: clean.other ?? "" } as CatalogMessage) : clean.text, next);
  };

  return (
    <div className="grid gap-x-5 gap-y-3 bg-indigo-50 p-4 dark:bg-indigo-950/50 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="min-w-0 space-y-2">
        <p lang="en" className="break-words text-base font-bold text-ink"><Words message={text.english} /></p>
        <p className="text-sm text-muted">{where}</p>
        {named && <p className="text-sm text-muted">{t("admin.translations.fillsIn", { tokens: named })}</p>}
      </div>
      <div className="min-w-0 space-y-2">
        {isMissing(text) && text.draft && <p className={themeSystem.flash("info", "text-sm")}>{t("admin.translations.draftNote")}</p>}
        {Object.keys(draft).map((form, i) => (
          <label key={form} className="block">
            {forms && forms.length > 1 && <span className="mb-1 block text-xs font-bold text-muted">{form}</span>}
            <UITextarea
              autoFocus={i === 0}
              lang={lang}
              dir={dir}
              rows={Math.min(6, Math.max(2, Math.ceil(draft[form].length / 42)))}
              value={draft[form]}
              disabled={busy}
              aria-label={forms && forms.length > 1 ? `${t("voiceStudio.words")} (${form})` : t("voiceStudio.words")}
              onChange={(event) => setDraft({ ...draft, [form]: event.target.value })}
              className="text-base font-bold leading-relaxed"
            />
          </label>
        ))}
        {dirty && filled && !tokensOk && <p className={themeSystem.flash("error", "text-sm")}>{t("admin.translations.keepTokens", { tokens: named })}</p>}
        {error && <p role="alert" className={themeSystem.flash("error", "text-sm")}>{error}</p>}
        {line && (
          <div className={themeSystem.flash("info", "flex-wrap items-center justify-between text-sm")}>
            <span className="min-w-48 flex-1">{t("admin.translations.heard")}</span>
            {can("content:write") && (
              <UIButton size="sm" variant="secondary" onClick={() => openStudio({ tab: "voice-studio", skill: text.skill ?? COMMON_VOICE, line })}>
                {t("admin.translations.openVoice")}
              </UIButton>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <UIButton size="sm" isLoading={busy} disabled={!ready} onClick={() => save(false)}>
            {t(isMissing(text) && text.draft ? "admin.translations.looksRight" : "admin.translations.save")}
          </UIButton>
          <UIButton size="sm" variant="secondary" disabled={!ready} onClick={() => save(true)}>{t("admin.translations.saveNext")}</UIButton>
          <UIButton size="sm" variant="ghost" disabled={busy} onClick={onClose}>{t("admin.translations.close")}</UIButton>
          {text.override !== undefined && (
            <UIButton size="sm" variant="ghost" disabled={busy} onClick={onReset}>
              {t(text.bundled === undefined ? "admin.translations.remove" : "admin.translations.reset")}
            </UIButton>
          )}
        </div>
      </div>
    </div>
  );
}
