import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { translate as t } from "../../../lib/i18n";
import { languageFor, missingIn, neededCodes, textFor, type ContentLanguage } from "../../../lib/contentLanguages";
import { UIAgePicker, UIButton, UIDialog, UIFlashMessage, UIInput, UILanguageTabs, UISelect, UITabs, UITextarea, UITopicPicker } from "../../../components/ui";
import { PicturePicker } from "../../../puzzles/studio/PicturePicker";
import { WordPicture } from "../../../puzzles/ui/WordPicture";
import { GlassPlaceCard } from "../../../skills/kit/world3d/ui/GlassPlaceCard";
import { CARD_KINDS, CARD_PLACES, issuesOf, type CardKind, type CardPlace, type CityCard, type StudioCard } from "./cityCards";
import { CityStudioAPI } from "./cityStudioApi";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5">
        <span className="koda-admin-label font-semibold text-ink">{label}</span>
        {children}
      </label>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

const placeName = (place: CardPlace) => (place === "signs" ? t("admin.cityStudio.signs") : t(`world.city.place.${place}`));
const failure = (e: unknown) => (e instanceof Error && e.message ? e.message : t("admin.cityStudio.saveFailed"));

/** The labels a child's card uses, in the preview's language. */
export const placeCardLabels = (lang?: string) => ({
  tryAgain: t("world.city.card.tryAgain", undefined, lang),
  right: t("world.city.card.right", undefined, lang),
  answerIs: (choice: string) => t("world.city.card.answerIs", { choice }, lang),
});
export const placeCardBadge = (card: Pick<CityCard, "kind" | "place">, lang?: string) =>
  t(`world.city.card.badge.${card.kind}`, undefined, lang);

/**
 * SC12a · One card: kind, place, who it is for, its words one language at a
 * time, the picture, and a phone preview in any content language. Saving keeps
 * a draft even with problems; Publish needs every needed language. Preview
 * never writes anything to a child's record.
 */
export function CityCardForm({ initial, languages, canPublish, onClose, onSaved, onRemoved }: {
  initial: StudioCard;
  languages: readonly ContentLanguage[];
  canPublish: boolean;
  onClose(): void;
  onSaved(row: StudioCard, message: string): void;
  onRemoved(id: string, message: string): void;
}) {
  const [card, setCard] = useState<CityCard>(initial);
  const [lang, setLang] = useState(languages[0]?.code ?? "en");
  const [view, setView] = useState(languages[0]?.code ?? "en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isNew = !initial.id;
  const status = initial.status;
  const set = (patch: Partial<CityCard>) => setCard((old) => ({ ...old, ...patch }));
  const needed = neededCodes(languages);
  const issues = issuesOf(card, needed);
  const current = languages.find((l) => l.code === lang) ?? languages[0];
  const question = card.kind === "question";

  const filled = (code: string) =>
    !missingIn(card.text, [code]).length && (!question || card.choices.every((c) => !missingIn(c.text, [code]).length));
  const setChoice = (i: number, value: string) =>
    set({ choices: card.choices.map((c, j) => (j === i ? { text: { ...c.text, [lang]: value } } : c)) });
  const dropChoice = (i: number) =>
    set({ choices: card.choices.filter((_, j) => j !== i), answer: card.answer === i ? null : card.answer != null && card.answer > i ? card.answer - 1 : card.answer });

  const save = async (publish: boolean) => {
    setBusy(true);
    setError("");
    try {
      let row = isNew ? await CityStudioAPI.create(card) : await CityStudioAPI.save(card);
      if (publish && row.status !== "published") row = await CityStudioAPI.status(row.id, "published");
      onSaved(row, t(publish ? "admin.cityStudio.published" : "admin.cityStudio.saved"));
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  };
  const move = async (next: "off" | "published" | "draft") => {
    setBusy(true);
    setError("");
    try {
      onSaved(await CityStudioAPI.status(initial.id, next), t(`admin.cityStudio.moved.${next}`));
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await CityStudioAPI.remove(initial.id);
      onRemoved(initial.id, t("admin.cityStudio.removed"));
    } catch (e) {
      setError(failure(e));
      setBusy(false);
    }
  };

  const shownLang = languageFor(card.text, view, languages);
  const deletable = !isNew && status === "draft" && !initial.publishedAt && !initial.seeded;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <button type="button" onClick={onClose} className="koda-admin-label font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
          ← {t("admin.cityStudio.title")}
        </button>
        <h1 className="koda-admin-page-title mt-1">{isNew ? t("admin.cityStudio.newCard") : t("admin.cityStudio.editCard")}</h1>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-col gap-1.5">
            <span className="koda-admin-label font-semibold text-ink">{t("admin.cityStudio.colKind")}</span>
            <UITabs items={CARD_KINDS.map((k) => ({ id: k, label: t(`admin.cityStudio.kinds.${k}`) }))} value={card.kind}
              onChange={(k: CardKind) => set({ kind: k, choices: k === "question" && card.choices.length < 2 ? [{ text: {} }, { text: {} }] : card.choices })}
              label={t("admin.cityStudio.colKind")} />
            <span className="text-xs text-muted">{t(`admin.cityStudio.kindHint.${card.kind}`)}</span>
          </div>

          <Field label={t("admin.cityStudio.colPlace")}>
            <UISelect value={card.place} onChange={(e) => set({ place: e.target.value as CardPlace })}>
              {CARD_PLACES.map((p) => <option key={p} value={p}>{placeName(p)}</option>)}
            </UISelect>
          </Field>
          <UIAgePicker value={card.ages} onChange={(ages) => set({ ages })} />
          <UITopicPicker value={card.topics} onChange={(topics) => set({ topics: topics.slice(0, 4) })} />

          <div className="space-y-4 rounded-xl border border-line bg-surface-muted p-4">
            <UILanguageTabs languages={languages} value={lang} onChange={setLang} filled={filled} />
            <Field label={t("admin.cityStudio.cardIn", { language: current?.name ?? lang })}
              hint={lang !== languages[0]?.code && card.text[languages[0]?.code] ? t("admin.cityStudio.forReference", { text: card.text[languages[0].code] }) : undefined}>
              <UITextarea rows={2} lang={lang} maxLength={300} value={card.text[lang] ?? ""} onChange={(e) => set({ text: { ...card.text, [lang]: e.target.value } })} />
            </Field>

            {question && (
              <fieldset className="space-y-2">
                <legend className="koda-admin-label mb-1 font-semibold text-ink">{t("admin.cityStudio.choicesIn", { language: current?.name ?? lang })}</legend>
                {card.choices.map((c, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="radio" name="answer" checked={card.answer === i} onChange={() => set({ answer: i })}
                      aria-label={t("admin.cityStudio.rightAnswer", { n: i + 1 })} className="size-5 accent-emerald-600" />
                    <UIInput lang={lang} maxLength={80} value={c.text[lang] ?? ""} aria-label={t("admin.cityStudio.choiceN", { n: i + 1 })} onChange={(e) => setChoice(i, e.target.value)} />
                    {card.choices.length > 2 && (
                      <button type="button" onClick={() => dropChoice(i)} aria-label={t("admin.cityStudio.removeChoice", { n: i + 1 })} className="rounded-lg p-1.5 text-muted hover:text-ink">
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
                {card.choices.length < 4 && (
                  <UIButton size="sm" variant="secondary" icon={<Plus />} onClick={() => set({ choices: [...card.choices, { text: {} }] })}>{t("admin.cityStudio.addChoice")}</UIButton>
                )}
                <p className="text-xs text-muted">{t("admin.cityStudio.choicesHint")}</p>
              </fieldset>
            )}

            {question && (
              <Field label={t("admin.cityStudio.afterIn", { language: current?.name ?? lang })} hint={t("admin.cityStudio.afterHint")}>
                <UIInput lang={lang} maxLength={300} value={card.after[lang] ?? ""} onChange={(e) => set({ after: { ...card.after, [lang]: e.target.value } })} />
              </Field>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="koda-admin-label font-semibold text-ink">{t("admin.cityStudio.picture")}</span>
            <PicturePicker value={card.picture} onChange={(picture) => set({ picture })} />
          </div>
        </div>

        <aside className="space-y-3 rounded-2xl bg-gradient-to-b from-violet-200 to-emerald-100 p-5 lg:sticky lg:top-4" aria-label={t("admin.cityStudio.preview")}>
          <p className="text-sm font-bold text-ink">{t("admin.cityStudio.preview")}</p>
          <UITabs items={languages.map((l) => ({ id: l.code, label: l.name }))} value={view} onChange={setView} label={t("admin.cityStudio.preview")} />
          <div className="koda-glass mx-auto w-full max-w-xs rounded-[2rem] px-4 py-3" data-testid="card-preview">
            <h2 className="text-center text-lg font-black text-ink">{t("world.city.goInto", { place: t(card.place === "signs" ? "admin.cityStudio.signs" : `world.city.place.${card.place}`, undefined, view) }, view)}</h2>
            {textFor(card.text, view, languages) ? (
              <GlassPlaceCard key={`${view}-${card.kind}-${card.answer}`} lang={shownLang}
                picture={card.picture ? <WordPicture id={card.picture} label="" size={56} /> : undefined}
                badge={placeCardBadge(card, view)} text={textFor(card.text, view, languages)}
                choices={question ? card.choices.map((c) => textFor(c.text, view, languages)) : undefined}
                answer={question ? card.answer : null} after={question ? textFor(card.after, view, languages) : undefined}
                labels={placeCardLabels(view)} />
            ) : (
              <p className="mt-2 text-sm text-muted">{t("admin.cityStudio.previewEmpty")}</p>
            )}
          </div>
          <p className="text-center text-xs text-slate-700">{t("admin.cityStudio.previewNote")}</p>
        </aside>
      </div>

      {issues.length > 0 && <p className="text-sm font-semibold text-rose-700" role="status">{issues.map((i) => t(`admin.cityStudio.problem.${i}`)).join(" ")}</p>}
      {error && <UIFlashMessage type="error" message={error} onClose={() => setError("")} />}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {deletable && <UIButton variant="ghost" icon={<Trash2 />} className="mr-auto" disabled={busy} onClick={() => setConfirmRemove(true)}>{t("admin.cityStudio.remove")}</UIButton>}
        {canPublish && status === "published" && <UIButton variant="ghost" disabled={busy} onClick={() => void move("off")}>{t("admin.cityStudio.turnOff")}</UIButton>}
        {canPublish && status === "off" && <UIButton variant="ghost" disabled={busy} onClick={() => void move("draft")}>{t("admin.cityStudio.backToDraft")}</UIButton>}
        <UIButton variant="secondary" onClick={onClose}>{t("admin.cityStudio.cancel")}</UIButton>
        {status !== "off" && <UIButton variant={status === "published" ? "primary" : "secondary"} isLoading={busy} onClick={() => void save(false)}>{t(status === "published" ? "admin.cityStudio.save" : "admin.cityStudio.saveDraft")}</UIButton>}
        {canPublish && status !== "published" && <UIButton disabled={busy || issues.length > 0} onClick={() => void save(true)}>{t("admin.cityStudio.publish")}</UIButton>}
      </div>

      <UIDialog isOpen={confirmRemove} onClose={() => setConfirmRemove(false)} variant="danger"
        title={t("admin.cityStudio.removeTitle")} description={t("admin.cityStudio.removeText")}
        confirmText={t("admin.cityStudio.remove")} cancelText={t("admin.cityStudio.cancel")}
        onConfirm={() => { setConfirmRemove(false); void remove(); }} />
    </div>
  );
}
