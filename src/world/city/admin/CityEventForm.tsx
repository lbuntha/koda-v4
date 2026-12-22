import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { translate as t } from "../../../lib/i18n";
import { DECORATIONS } from "../../../skills/kit/world3d/time/decorations";
import type { CityEvent } from "../../../skills/kit/world3d/time/events";
import { UIButton, UIDialog, UIFlashMessage, UIInput, UILanguageTabs, UISelect, UITextarea, UIToggleRow } from "../../../components/ui";
import { missingIn, neededCodes, textFor, useContentLanguages } from "../../../lib/contentLanguages";
import { cleanEvent, dateFor, EVENT_COUNTRIES, modeOf, problemWith, type DateMode } from "./cityEventsAdmin";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const monthName = (m: number) => new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(2024, m - 1, 1));
const weekdayName = (w: number) => new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date(2024, 0, 7 + w));

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="koda-admin-label font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** SC10-05 · Edit one holiday or event. Saving hands a checked, cleaned row back. */
export function CityEventForm({ initial, isNew, saving, onSave, onCancel, onRemove }: {
  initial: CityEvent;
  isNew: boolean;
  saving: boolean;
  onSave(row: CityEvent): void;
  onCancel(): void;
  onRemove?(): void;
}) {
  const year = new Date().getFullYear();
  const [e, setE] = useState<CityEvent>(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const set = (patch: Partial<CityEvent>) => setE((old) => ({ ...old, ...patch }));
  const mode = modeOf(e.date);
  const d = e.date;
  const fact = e.fact ?? {};
  const languages = useContentLanguages();
  const [lang, setLang] = useState(languages[0]?.code ?? "en");
  const current = languages.find((l) => l.code === lang) ?? languages[0];
  const writes = (code: string) => !missingIn(e.name, [code]).length && (!e.fact || Object.values(e.fact).every((v) => !v.trim()) || !missingIn(e.fact, [code]).length);
  const title = textFor(e.name, languages[0]?.code ?? "en", languages);

  const save = () => {
    const row = cleanEvent(e);
    const wrong = problemWith(row, neededCodes(languages));
    setProblem(wrong);
    if (!wrong) onSave(row);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <button type="button" onClick={onCancel} className="koda-admin-label font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
          ← {t("admin.cityEvents.title")}
        </button>
        <h1 className="koda-admin-page-title mt-1">{isNew ? t("admin.cityEvents.newEvent") : title || t("admin.cityEvents.newEvent")}</h1>
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
        <UILanguageTabs languages={languages} value={lang} onChange={setLang} filled={writes} />
        <Field label={t("admin.cityEvents.nameIn", { language: current?.name ?? lang })}>
          <UIInput value={e.name[lang] ?? ""} lang={lang} onChange={(x) => set({ name: { ...e.name, [lang]: x.target.value } })} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("admin.cityEvents.country")}>
            <UISelect value={e.country} onChange={(x) => set({ country: x.target.value })}>
              {EVENT_COUNTRIES.map((c) => <option key={c} value={c}>{t(`admin.cityEvents.countries.${c}`)}</option>)}
            </UISelect>
          </Field>
          <Field label={t("admin.cityEvents.dateMode")} hint={mode === "yearly" ? t("admin.cityEvents.yearlyHint") : undefined}>
            <UISelect value={mode} onChange={(x) => set({ date: dateFor(x.target.value as DateMode, year) })}>
              {(["fixed", "rule", "yearly", "once"] as const).map((m) => <option key={m} value={m}>{t(`admin.cityEvents.modes.${m}`)}</option>)}
            </UISelect>
          </Field>
        </div>

        {d.kind === "fixed" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("admin.cityEvents.month")}>
              <UISelect value={d.month} onChange={(x) => set({ date: { ...d, month: Number(x.target.value) } })}>
                {MONTHS.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
              </UISelect>
            </Field>
            <Field label={t("admin.cityEvents.day")}><UIInput type="number" min={1} max={31} value={d.day} onChange={(x) => set({ date: { ...d, day: Number(x.target.value) } })} /></Field>
          </div>
        )}

        {(d.kind === "nthWeekday" || d.kind === "easter") && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("admin.cityEvents.which")}>
              <UISelect value={d.kind === "easter" ? "easter" : d.n} onChange={(x) => set({ date: x.target.value === "easter" ? { kind: "easter" } : { kind: "nthWeekday", month: d.kind === "nthWeekday" ? d.month : 11, weekday: d.kind === "nthWeekday" ? d.weekday : 4, n: Number(x.target.value) } })}>
                {[1, 2, 3, 4, 5, -1].map((n) => <option key={n} value={n}>{t(`admin.cityEvents.nth.${n === -1 ? "last" : n}`)}</option>)}
                <option value="easter">{t("admin.cityEvents.easter")}</option>
              </UISelect>
            </Field>
            {d.kind === "nthWeekday" && <>
              <Field label={t("admin.cityEvents.weekday")}>
                <UISelect value={d.weekday} onChange={(x) => set({ date: { ...d, weekday: Number(x.target.value) } })}>
                  {WEEKDAYS.map((w) => <option key={w} value={w}>{weekdayName(w)}</option>)}
                </UISelect>
              </Field>
              <Field label={t("admin.cityEvents.month")}>
                <UISelect value={d.month} onChange={(x) => set({ date: { ...d, month: Number(x.target.value) } })}>
                  {MONTHS.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
                </UISelect>
              </Field>
            </>}
          </div>
        )}

        {d.kind === "yearly" && (
          <div className="space-y-2 rounded-xl bg-surface-muted p-3" data-testid="event-years">
            {Object.entries(d.starts).sort(([a], [b]) => a.localeCompare(b)).map(([y, day]) => (
              <div key={y} className="flex flex-wrap items-center gap-3">
                <span className="w-14 font-semibold text-ink">{y}</span>
                <UIInput type="date" aria-label={t("admin.cityEvents.firstDay", { year: y })} value={day} className="max-w-[12rem]"
                  onChange={(x) => set({ date: { kind: "yearly", starts: { ...d.starts, [y]: x.target.value } } })} />
                {!day && Number(y) >= year && <span className="text-sm font-semibold text-rose-700">{t("admin.cityEvents.needed")}</span>}
              </div>
            ))}
            <UIButton size="sm" variant="secondary" icon={<Plus />}
              onClick={() => {
                const years = Object.keys(d.starts).map(Number);
                const next = String(years.length ? Math.max(...years) + 1 : year);
                set({ date: { kind: "yearly", starts: { ...d.starts, [next]: "" } } });
              }}>
              {t("admin.cityEvents.addYear")}
            </UIButton>
          </div>
        )}

        {d.kind === "once" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("admin.cityEvents.start")}><UIInput type="date" value={d.start} onChange={(x) => set({ date: { ...d, start: x.target.value } })} /></Field>
            <Field label={t("admin.cityEvents.end")}><UIInput type="date" value={d.end} onChange={(x) => set({ date: { ...d, end: x.target.value } })} /></Field>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {d.kind !== "once" && (
            <Field label={t("admin.cityEvents.days")}><UIInput type="number" min={1} max={31} value={e.days} onChange={(x) => set({ days: Number(x.target.value) })} /></Field>
          )}
          <Field label={t("admin.cityEvents.look")}>
            <UISelect value={e.look} onChange={(x) => set({ look: x.target.value })}>
              {Object.keys(DECORATIONS).map((k) => <option key={k} value={k}>{t(`admin.cityEvents.looks.${k}`)}</option>)}
            </UISelect>
          </Field>
        </div>

        <Field label={t("admin.cityEvents.factIn", { language: current?.name ?? lang })} hint={t("admin.cityEvents.factHint")}>
          <UITextarea rows={3} lang={lang} value={fact[lang] ?? ""} onChange={(x) => set({ fact: { ...fact, [lang]: x.target.value } })} />
        </Field>

        <UIToggleRow title={t("admin.cityEvents.on")} description={t("admin.cityEvents.onHint")} checked={e.on} onChange={() => set({ on: !e.on })} />
      </div>

      {problem && <UIFlashMessage type="error" message={t(`admin.cityEvents.problem.${problem}`)} onClose={() => setProblem(null)} />}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onRemove && (
          <UIButton variant="ghost" icon={<Trash2 />} className="mr-auto" onClick={() => setConfirmRemove(true)}>{t("admin.cityEvents.remove")}</UIButton>
        )}
        <UIButton variant="secondary" onClick={onCancel}>{t("admin.cityEvents.cancel")}</UIButton>
        <UIButton isLoading={saving} onClick={save}>{t("admin.cityEvents.save")}</UIButton>
      </div>

      {onRemove && (
        <UIDialog isOpen={confirmRemove} onClose={() => setConfirmRemove(false)} variant="danger"
          title={t("admin.cityEvents.removeTitle", { name: title })} description={t("admin.cityEvents.removeText")}
          confirmText={t("admin.cityEvents.remove")} cancelText={t("admin.cityEvents.cancel")}
          onConfirm={() => { setConfirmRemove(false); onRemove(); }} />
      )}
    </div>
  );
}
