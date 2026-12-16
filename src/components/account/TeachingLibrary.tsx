import { useEffect, useState } from "react";
import { BookOpen, Eye, Plus, Save, Send } from "lucide-react";
import { SKILLS } from "../../skills/registry";
import { isPracticeLesson } from "../../skills/kit/practice";
import { translate } from "../../lib/i18n";
import { localizeLesson } from "../../lib/lessonText";
import { ApiError } from "../../lib/sync/api";
import {
  guidanceFields, newEntry, readiness, teachingLibrary,
  type Guidance, type LibraryAction, type LibraryEntry, type Strategy, type TeachingLanguage,
} from "../../lib/teachingLibrary";
import { UIButton, UICard, UIInput, UISectionHeader, UISelect, UITabs, UITextarea } from "../ui";

const t = (key: string) => translate(`teachingLibrary.${key}`);
const groups = SKILLS.map(({ manifest, lessons }) => ({
  id: manifest.id, name: manifest.name,
  lessons: lessons.filter(lesson => !isPracticeLesson(lesson)),
})).filter(group => group.lessons.length);
const lessons = new Map(groups.flatMap(group => group.lessons.map(lesson =>
  [`${group.id}/${lesson.id}` as string, { owner: group.id, skill: group.name, lesson }] as const)));
const available = new Set<string>(lessons.keys());

function lessonInfo(ref: string, language?: TeachingLanguage) {
  const entry = lessons.get(ref);
  return {
    ref,
    title: entry ? localizeLesson(entry.owner, entry.lesson, language).title : ref,
    skill: entry?.skill,
  };
}

function LessonPicker({ refs, onChange }: { refs: string[]; onChange: (refs: string[]) => void }) {
  const [skill, setSkill] = useState(refs[0]?.split("/")[0] ?? groups[0]?.id);
  const [search, setSearch] = useState("");
  const [assigned, setAssigned] = useState(false);
  const toggle = (ref: string) => onChange(refs.includes(ref) ? refs.filter(r => r !== ref) : [...refs, ref]);
  const rows = assigned ? refs : groups.find(group => group.id === skill)?.lessons.map(l => `${skill}/${l.id}`) ?? [];
  const visible = rows.map(ref => lessonInfo(ref)).filter(row => row.title.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="min-w-0 space-y-3">
    <h3 className="koda-admin-card-title">{t("lessons")}</h3>
    <UITabs items={[{ id: "browse", label: t("browse") }, { id: "assigned", label: t("assigned"), count: refs.length }]}
      value={assigned ? "assigned" : "browse"} onChange={id => { setAssigned(id === "assigned"); setSearch(""); }} />
    {!assigned && <UISelect aria-label={t("skill")} value={skill} onChange={e => { setSkill(e.target.value); setSearch(""); }}>
      {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
    </UISelect>}
    <UIInput type="search" aria-label={t("search")} placeholder={t("search")} value={search} onChange={e => setSearch(e.target.value)} />
    <div className="max-h-72 overflow-y-auto divide-y divide-line">
      {visible.map(row => <label key={row.ref} className="flex cursor-pointer items-start gap-2 py-2 koda-admin-label">
        <input type="checkbox" className="mt-1 shrink-0" checked={refs.includes(row.ref)} onChange={() => toggle(row.ref)} />
        <span className="break-words">{row.title}{assigned && <small className="block text-muted">{row.skill}</small>}</span>
      </label>)}
      {!visible.length && <p className="koda-admin-label py-2">{t("empty")}</p>}
    </div>
  </div>;
}

function Preview({ copy, language }: { copy: Guidance; language: TeachingLanguage }) {
  return <div className="space-y-4" lang={language}>
    {guidanceFields.filter(key => copy[key].trim()).map(key => <section key={key} className="space-y-1">
      <h4 className="koda-admin-chip text-muted">{t(key)}</h4>
      {key === "demonstration"
        ? <ol className="list-decimal ps-5 space-y-1">{copy[key].split("\n").filter(line => line.trim()).map((line, i) =>
          <li key={i} className="break-words">{line}</li>)}</ol>
        : <p className="rounded-2xl bg-surface-muted p-3 whitespace-pre-wrap break-words">{copy[key]}</p>}
    </section>)}
  </div>;
}

export function TeachingLibrary() {
  const [rows, setRows] = useState<LibraryEntry[]>([]);
  const [entry, setEntry] = useState(newEntry);
  const [language, setLanguage] = useState<TeachingLanguage>("en");
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState<LibraryAction | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const { strategy } = entry;
  const issue = readiness(strategy, available);
  const status = (row: LibraryEntry) => t(!row.published ? "draft" : row.hasDraft ? "changes" : "published");

  useEffect(() => {
    let live = true;
    teachingLibrary.list().then(list => {
      if (!live) return;
      setRows(list);
      setEntry(list[0] ?? newEntry());
      setLoading(false);
    }).catch(() => { if (live) setNotice("loadError"); });
    return () => { live = false; };
  }, [retry]);

  const select = (next: LibraryEntry) => {
    if (dirty && !window.confirm(t("discard"))) return;
    setEntry(next);
    setPreview(false);
    setDirty(false);
    setNotice("");
  };
  const change = (patch: Partial<Strategy>) => {
    setDirty(true);
    setNotice("");
    setEntry({ ...entry, strategy: { ...strategy, ...patch } });
  };
  async function save(action: LibraryAction) {
    if (saving || (action === "publish" && (issue || !preview))) return;
    if (action === "withdraw" && !window.confirm(t("confirmWithdraw"))) return;
    setSaving(action);
    setNotice("");
    try {
      const saved = await teachingLibrary.save(entry, action);
      setRows(current => [saved, ...current.filter(row => row.id !== saved.id)]);
      setEntry(saved);
      setDirty(false);
      setPreview(false);
      setNotice(action === "publish" ? "published" : action === "withdraw" ? "withdrawn" : "saved");
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 409 ? "conflict" : "saveError");
    } finally {
      setSaving(null);
    }
  }

  if (loading) return notice ? <div role="alert" className="space-y-2">
    <p>{t(notice)}</p><UIButton onClick={() => { setNotice(""); setRetry(n => n + 1); }}>{t("retry")}</UIButton>
  </div> : <div aria-busy="true" aria-label={t("loading")} className="h-40 animate-pulse rounded-2xl bg-surface-muted" />;

  return <div className="space-y-4">
    <UISectionHeader icon={<BookOpen />} title={t("title")} subtitle={t("subtitle")}
      action={<UIButton size="sm" icon={<Plus />} disabled={!!saving} onClick={() => select(newEntry())}>{t("new")}</UIButton>} />
    <fieldset disabled={!!saving} className="min-w-0 space-y-4">
      <label className="block koda-admin-label">{t("strategy")}
        <UISelect value={entry.id} onChange={e => select(rows.find(row => row.id === e.target.value)!)}>
          {!entry.revision && <option value={entry.id}>{t("new")}</option>}
          {rows.map(row => <option key={row.id} value={row.id}>{row.strategy.name.trim() || t("untitled")} · {status(row)}</option>)}
        </UISelect>
      </label>
      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start">
        <UICard className="min-w-0 space-y-5 p-4">
          <label className="block koda-admin-label">{t("name")}
            <UIInput readOnly={preview} maxLength={100} value={strategy.name} onChange={e => change({ name: e.target.value })} />
          </label>
          {preview ? <div>
            <h3 className="koda-admin-card-title mb-2">{t("assigned")} · {strategy.lessonRefs.length}</h3>
            <ul className="space-y-2 max-h-72 overflow-y-auto koda-admin-label">
              {strategy.lessonRefs.map(ref => lessonInfo(ref, language)).map(row =>
                <li className="break-words" key={row.ref}>{row.title}<small className="block text-muted">{row.skill}</small></li>)}
            </ul>
          </div> : <LessonPicker key={entry.id} refs={strategy.lessonRefs} onChange={lessonRefs => change({ lessonRefs })} />}
        </UICard>
        <UICard className="min-w-0 space-y-4 p-4">
          <UITabs<TeachingLanguage> items={[{ id: "en", label: "English" }, { id: "km", label: "ខ្មែរ" }]}
            value={language} onChange={setLanguage} label={t("language")} />
          {preview ? <Preview copy={strategy[language]} language={language} /> :
            guidanceFields.map(key => <label key={key} className="block koda-admin-label">{t(key)}
              <UITextarea lang={language} maxLength={1200} value={strategy[language][key]} rows={key === "demonstration" ? 3 : 2}
                onChange={e => change({ [language]: { ...strategy[language], [key]: e.target.value } })} />
            </label>)}
        </UICard>
      </div>
    </fieldset>
    <UICard className="sticky bottom-2 z-10 space-y-2 p-3">
      <p role="status" className="koda-admin-label">{notice ? t(notice) : issue ? t(issue) : dirty ? t("unsaved") : status(entry)}</p>
      <div className="flex flex-wrap gap-2">
        <UIButton size="sm" variant="secondary" icon={<Save />} isLoading={saving === "draft"}
          disabled={!!saving || !dirty} onClick={() => save("draft")}>{t(saving === "draft" ? "saving" : "save")}</UIButton>
        <UIButton size="sm" variant="outline" icon={<Eye />} disabled={!!saving || !!issue}
          onClick={() => setPreview(!preview)}>{t(preview ? "edit" : "preview")}</UIButton>
        {preview && <UIButton size="sm" icon={<Send />} isLoading={saving === "publish"}
          disabled={!!saving || (!dirty && !entry.hasDraft)} onClick={() => save("publish")}>{t(saving === "publish" ? "saving" : "publish")}</UIButton>}
        {entry.published && <UIButton size="sm" variant="ghost" disabled={!!saving || dirty} isLoading={saving === "withdraw"}
          onClick={() => save("withdraw")}>{t("withdraw")}</UIButton>}
      </div>
    </UICard>
  </div>;
}
