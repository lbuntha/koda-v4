/**
 * A course's settings in the Language Studio: which language it teaches, which
 * language its meanings are written in, its title in both, how its words split
 * into tiles, and the kinds of letter it teaches apart. A new course starts
 * not live; only the owner puts a course live.
 */

import React, { useState } from "react";
import { Plus, Save, Send, Trash2, Undo2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UISelect } from "../../components/ui";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { LANGUAGES, languageName } from "../languages";
import { PathStudioAPI, type CourseIn, type StudioCourse, type TileRule } from "./studioApi";

const FIELD = "block text-xs font-bold text-muted";
const TILE_RULES: TileRule[] = ["letters", "khmer", "typed"];

const blank = (): CourseIn => ({ language: "", helper: "en", title: {}, tiles: "letters", classes: [], order: 0 });

export const CourseEditor: React.FC<{
  course: StudioCourse | null;
  canPublish: boolean;
  onBack(): void;
  onSaved(course: StudioCourse): Promise<void>;
}> = ({ course, canPublish, onBack, onSaved }) => {
  const { t } = useT();
  const [form, setForm] = useState<CourseIn>(() =>
    course ? { language: course.language, helper: course.helper, title: course.title, tiles: course.tiles, classes: course.classes, order: course.order } : blank(),
  );
  const [live, setLive] = useState(course?.published ?? false);
  const [dirty, setDirty] = useState(!course);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const change = (patch: Partial<CourseIn>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
    setMessage(null);
  };
  const act = async (fn: () => Promise<StudioCourse>, done: string) => {
    setBusy(true);
    try {
      const saved = await fn();
      setLive(saved.published);
      setDirty(false);
      setMessage({ tone: "success", text: done });
      await onSaved(saved);
    } catch (e) {
      setMessage({ tone: "error", text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  const save = () => act(() => (course ? PathStudioAPI.saveCourse(course.id, form) : PathStudioAPI.createCourse(form)), t("khmerPathStudio.saved"));
  const nextClassId = () => {
    const taken = new Set(form.classes.map((c) => c.id));
    let n = form.classes.length + 1;
    while (taken.has(`c${n}`)) n++;
    return `c${n}`;
  };
  const titleLanguages = [...new Set([form.language, form.helper].filter(Boolean))];

  return (
    <section className="space-y-4" aria-label={course ? t("khmerPathStudio.course.settings") : t("khmerPathStudio.course.new")}>
      <div className="flex flex-wrap items-center gap-2">
        <UIButton variant="ghost" icon={<Undo2 />} onClick={onBack}>
          {t("khmerPathStudio.course.back")}
        </UIButton>
        <h2 className="min-w-0 flex-1 truncate text-xl font-black text-ink">{course ? t("khmerPathStudio.course.settings") : t("khmerPathStudio.course.new")}</h2>
        {course ? <span className={themeSystem.badge(live ? "success" : "neutral")}>{live ? t("khmerPathStudio.unit.live") : t("khmerPathStudio.unit.notLive")}</span> : null}
      </div>

      <div className={themeSystem.card("default", "grid gap-3 p-4 sm:grid-cols-2")}>
        <div>
          <label className="block">
            <span className={FIELD}>{t("khmerPathStudio.course.language")}</span>
            <UISelect value={form.language} disabled={Boolean(course)} onChange={(e) => change({ language: e.target.value, tiles: e.target.value === "km" ? "khmer" : form.tiles })}>
              <option value="">{t("khmerPathStudio.course.choose")}</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {languageName(l.code)}
                </option>
              ))}
            </UISelect>
          </label>
          {course ? <p className="mt-1 text-xs text-muted">{t("khmerPathStudio.course.languageFixed")}</p> : null}
        </div>
        <div>
          <label className="block">
            <span className={FIELD}>{t("khmerPathStudio.course.helper")}</span>
            <UISelect value={form.helper} onChange={(e) => change({ helper: e.target.value })}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {languageName(l.code)}
                </option>
              ))}
            </UISelect>
          </label>
          <p className="mt-1 text-xs text-muted">{t("khmerPathStudio.course.helperHelp")}</p>
        </div>
        {titleLanguages.map((code) => (
          <label key={code} className="block">
            <span className={FIELD}>{t("khmerPathStudio.course.titleIn", { language: languageName(code) })}</span>
            <UIInput lang={code} value={form.title[code] ?? ""} onChange={(e) => change({ title: { ...form.title, [code]: e.target.value } })} />
          </label>
        ))}
        <label className="block sm:col-span-2">
          <span className={FIELD}>{t("khmerPathStudio.course.tiles")}</span>
          <UISelect value={form.tiles} onChange={(e) => change({ tiles: e.target.value as TileRule })}>
            {TILE_RULES.map((r) => (
              <option key={r} value={r}>
                {t(`khmerPathStudio.course.tileRule.${r}`)}
              </option>
            ))}
          </UISelect>
        </label>
      </div>

      <div className={themeSystem.card("default", "space-y-3 p-4")}>
        <h3 className="font-black text-ink">{t("khmerPathStudio.course.classes")}</h3>
        <p className="text-sm text-muted">{t("khmerPathStudio.course.classesHelp")}</p>
        {form.classes.map((c, i) => (
          <div key={c.id} className="flex items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className={FIELD}>{t("khmerPathStudio.course.className", { language: languageName(form.helper) })}</span>
              <UIInput
                lang={form.helper}
                value={c.name[form.helper] ?? Object.values(c.name)[0] ?? ""}
                onChange={(e) => change({ classes: form.classes.map((x, j) => (j === i ? { ...x, name: { ...x.name, [form.helper]: e.target.value } } : x)) })}
              />
            </label>
            <button type="button" aria-label={t("khmerPathStudio.remove")} onClick={() => change({ classes: form.classes.filter((_, j) => j !== i) })} className={themeSystem.button("ghost", "icon")}>
              <Trash2 className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ))}
        <UIButton variant="ghost" icon={<Plus />} onClick={() => change({ classes: [...form.classes, { id: nextClassId(), name: {} }] })} disabled={form.classes.length >= 8}>
          {t("khmerPathStudio.course.addClass")}
        </UIButton>
      </div>

      {message ? (
        <p role={message.tone === "error" ? "alert" : "status"} className={themeSystem.flash(message.tone)}>
          {message.text}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <UIButton icon={<Save />} onClick={() => void save()} disabled={busy || !dirty || !form.language}>
          {course ? t("khmerPathStudio.save") : t("khmerPathStudio.course.create")}
        </UIButton>
        {course && canPublish ? (
          live ? (
            <UIButton variant="ghost" onClick={() => void act(() => PathStudioAPI.unpublishCourse(course.id), t("khmerPathStudio.unit.unpublished"))} disabled={busy}>
              {t("khmerPathStudio.course.takeOff")}
            </UIButton>
          ) : (
            <UIButton variant="secondary" icon={<Send />} onClick={() => void act(() => PathStudioAPI.publishCourse(course.id), t("khmerPathStudio.unit.published"))} disabled={busy || dirty}>
              {t("khmerPathStudio.course.putLive")}
            </UIButton>
          )
        ) : null}
      </div>
    </section>
  );
};
