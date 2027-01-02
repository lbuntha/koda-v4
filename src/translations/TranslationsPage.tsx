import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft } from "lucide-react";

import { availableLanguages, BASE_LANGUAGE, currentLanguage, overrideMessages, useT, type CatalogMessage } from "../lib/i18n";
import { saveMany, type Change } from "../lib/i18n/edit";
import { studioLinkFor, studioLinkUsed } from "../lib/studioLink";
import { usePermissions, type ApiError } from "../lib/sync";
import { themeSystem } from "../lib/themeSystem";
import { SKILLS } from "../skills/registry";
import { NoAccess } from "../components/account/NoAccess";
import { UIButton, UIPagination, UIProgressBar, UISearchInput, UISelect, UITabs, UIUndoToast } from "../components/ui";
import { skillName, wordsChanged } from "../voiceStudio/shared";
import { AREAS, type Reader } from "./areas";
import { TextEditor, TextRow } from "./TextRow";
import { allTexts, isMissing, loadDrafts, loadSkillTexts, searchable, spokenTexts, TEXT_KINDS, type Text } from "./texts";

/**
 * Correct any text in Koda, one language at a time.
 *
 * A save goes to the server and reaches every device on its next launch, with
 * no new release. The built-in text is never lost: "Use built-in text" brings
 * it back. Words children hear are corrected here too, or in Voice Studio beside
 * their recording; both save the same thing.
 *
 * Fifty thousand texts, so nobody is shown a list of them: the app's own text by
 * screen, a skill's by skill, and the gaps on a page of their own. The app's
 * text is there at once and the skills are read behind it.
 */

type Tab = "app" | "skills" | "need" | "changed";
const PAGE = 20;
const READERS: readonly Reader[] = ["children", "parents", "team"];
const NONE: readonly Text[] = [];

export function TranslationsPage() {
  const { can } = usePermissions();
  const { t } = useT();
  if (!can("wording:write")) {
    return <NoAccess title={t("nav.translations")} permission="wording:write" what={t("admin.translations.who")} />;
  }
  return <Translations />;
}

function Translations() {
  const { t } = useT();
  const languages = availableLanguages();
  const [lang, setLang] = useState(() => languages.find((l) => l.code !== BASE_LANGUAGE)?.code ?? BASE_LANGUAGE);
  const dir = languages.find((l) => l.code === lang)?.dir ?? "ltr";
  const link = studioLinkFor("translations");
  const [tab, setTab] = useState<Tab>(link ? "skills" : "app");
  const [area, setArea] = useState(AREAS[0].id);
  const [skill, setSkill] = useState(link?.skill ?? SKILLS[0].manifest.id);
  /** The skill whose gaps are open, on the gaps page. */
  const [gaps, setGaps] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [voiced, setVoiced] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; undo?: () => Promise<void> } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(studioLinkUsed, []);

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoadError(false);
    loadSkillTexts().then(
      () => alive && setReady(true),
      () => alive && setLoadError(true),
    );
    return () => {
      alive = false;
    };
  }, [tries]);
  const [drafts, setDrafts] = useState<Record<string, CatalogMessage>>({});
  useEffect(() => {
    let alive = true;
    setDrafts({});
    loadDrafts(lang).then((found) => alive && setDrafts(found), () => undefined);
    return () => {
      alive = false;
    };
  }, [lang]);

  const overrides = overrideMessages(lang);
  const texts = useMemo(() => allTexts(lang, drafts), [lang, drafts, overrides, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const filed = useMemo(() => {
    const areas = new Map<string, Text[]>();
    const skills = new Map<string, Text[]>();
    const missing = new Map<string, Text[]>();
    let app = 0;
    let need = 0;
    const into = (map: Map<string, Text[]>, id: string, text: Text) => {
      const list = map.get(id);
      if (list) list.push(text);
      else map.set(id, [text]);
    };
    for (const text of texts) {
      if (text.skill) into(skills, text.skill, text);
      else {
        into(areas, text.area!, text);
        app += 1;
      }
      if (isMissing(text)) {
        into(missing, text.skill ?? "", text);
        need += 1;
      }
    }
    // What a child reads first comes first.
    for (const list of missing.values()) list.sort((a, b) => TEXT_KINDS.indexOf(a.kind ?? "lesson") - TEXT_KINDS.indexOf(b.kind ?? "lesson"));
    return { areas, skills, missing, app, skillTexts: texts.length - app, need };
  }, [texts]);
  const changed = useMemo(() => {
    const byKey = new Map(texts.map((text) => [text.key, text]));
    return [...overrides.keys()].flatMap((key) => byKey.get(key) ?? []);
  }, [texts, overrides]);

  const needle = useDeferredValue(query.trim().toLowerCase());
  const words = useMemo(() => (needle ? texts.map(searchable) : []), [texts, needle !== ""]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = useMemo(() => (needle ? texts.filter((_, i) => words[i]?.includes(needle)) : null), [texts, words, needle]);

  const chosen = tab === "skills" ? skill : tab === "need" ? gaps : null;
  const pool: readonly Text[] =
    found ??
    (tab === "app"
      ? filed.areas.get(area)
      : tab === "skills"
        ? filed.skills.get(skill)
        : tab === "need"
          ? gaps !== null
            ? filed.missing.get(gaps)
            : NONE
          : changed) ??
    NONE;

  const [spoken, setSpoken] = useState<{ skill: string; keys: ReadonlyMap<string, string> } | null>(null);
  useEffect(() => {
    if (!chosen || !ready) return;
    let alive = true;
    spokenTexts(chosen, lang).then((keys) => alive && setSpoken({ skill: chosen, keys }), () => undefined);
    return () => {
      alive = false;
    };
  }, [chosen, lang, ready, overrides]);
  const voices = !found && spoken && spoken.skill === chosen ? spoken.keys : null;

  const kinds = TEXT_KINDS.filter((k) => pool.some((text) => text.kind === k));
  const visible = pool.filter((text) => (kind === "all" || text.kind === kind) && (!voiced || !voices || voices.has(text.key)));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const at = Math.min(page, pages);
  const shown = visible.slice((at - 1) * PAGE, at * PAGE);
  const toCheck = shown.filter((text) => text.draft !== undefined);

  /** Somewhere else: a fresh list, from its first page. */
  const go = (move: () => void) => {
    move();
    setPage(1);
    setKind("all");
    setVoiced(false);
    setEditing(null);
    setError("");
  };

  const where = (text: Text, full = false) =>
    [
      text.skill ? skillName(text.skill) : t(`admin.translations.area.${text.area}`),
      text.skill && full && text.kind ? t(`admin.translations.kind.${text.kind}`) : "",
    ]
      .filter(Boolean)
      .join(" · ");

  const save = async (changes: readonly Change[], message: string, then?: string | null) => {
    setBusy(true);
    setError("");
    try {
      const undo = await saveMany(lang, changes);
      wordsChanged();
      setEditing(then ?? null);
      setToast({ message, undo });
    } catch (err) {
      const problem = err as ApiError;
      setError(problem?.isOffline ? t("admin.translations.offline") : (problem?.message ?? String(err)));
    } finally {
      setBusy(false);
    }
  };
  const saveText = (text: Text, message: CatalogMessage, next: boolean) => {
    const after = next ? visible[visible.indexOf(text) + 1]?.key : null;
    return save([[text.key, message]], t("admin.translations.saved"), after);
  };
  // "Save and next" may walk off this page: follow it.
  useEffect(() => {
    if (!editing) return;
    const place = visible.findIndex((text) => text.key === editing);
    if (place >= 0) setPage(Math.floor(place / PAGE) + 1);
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const num = (n: number) => n.toLocaleString();
  const navButton = (id: string, label: string, count: string, current: boolean, open: () => void, loud = false) => (
    <button
      key={id}
      type="button"
      aria-current={current || undefined}
      onClick={open}
      className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-sm transition ${current ? "bg-indigo-50 font-extrabold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" : "font-bold text-ink hover:bg-surface-muted"}`}
    >
      <span className="min-w-0">{label}</span>
      <span className={`shrink-0 text-xs ${loud ? "font-extrabold text-rose-600 dark:text-rose-300" : "text-muted"}`}>{count}</span>
    </button>
  );
  const skillRows = SKILLS.map(({ manifest: { id } }) => {
    const all = filed.skills.get(id) ?? [];
    return { id, name: skillName(id), all: all.length, need: filed.missing.get(id)?.length ?? 0, stays: Boolean(all[0]?.stays) };
  })
    // A skill that keeps its text in its own lesson tables has none here.
    .filter((r) => !ready || r.all > 0)
    .sort((a, b) => a.name.localeCompare(b.name));

  const list = (title: string, note: React.ReactNode) => (
    <section aria-label={title} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-48 flex-1">
          <h2 className="text-lg font-extrabold text-ink">{title}</h2>
          <p className="text-sm text-muted">{note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kinds.length > 1 && (
            <div className="w-52">
              <UISelect
                aria-label={t("admin.translations.kindOf")}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setPage(1);
                  setEditing(null);
                }}
              >
                <option value="all">{t("admin.translations.allText")}</option>
                {kinds.map((k) => (
                  <option key={k} value={k}>{t(`admin.translations.kind.${k}`)}</option>
                ))}
              </UISelect>
            </div>
          )}
          {Boolean(voices?.size) && (
            <UIButton
              size="sm"
              variant={voiced ? "primary" : "secondary"}
              aria-pressed={voiced}
              onClick={() => {
                setVoiced(!voiced);
                setPage(1);
                setEditing(null);
              }}
            >
              {t("admin.translations.hasVoice")}
            </UIButton>
          )}
          {toCheck.length > 1 && (
            <UIButton
              size="sm"
              variant="secondary"
              icon={<Check />}
              disabled={busy}
              onClick={() => void save(toCheck.map((text) => [text.key, text.draft!]), t("admin.translations.savedMany", { count: toCheck.length }))}
            >
              {t("admin.translations.pageRight", { count: toCheck.length })}
            </UIButton>
          )}
        </div>
      </div>
      {error && !editing && <p role="alert" className={themeSystem.flash("error", "text-sm")}>{error}</p>}
      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          {t(!found && tab === "changed" ? "admin.translations.noChanges" : !ready && tab !== "app" ? "admin.translations.loading" : "admin.translations.nothing")}
        </p>
      ) : (
        <ul className={themeSystem.card("default", "@container divide-y divide-line overflow-hidden")}>
          {shown.map((text) => (
            <li key={text.key}>
              {editing === text.key ? (
                <TextEditor
                  text={text}
                  lang={lang}
                  dir={dir}
                  where={where(text, true)}
                  busy={busy}
                  error={error}
                  onSave={(message, next) => void saveText(text, message, next)}
                  onReset={() => void save([[text.key, null]], t("admin.translations.back"))}
                  onClose={() => {
                    setEditing(null);
                    setError("");
                  }}
                />
              ) : (
                <TextRow
                  text={text}
                  lang={lang}
                  dir={dir}
                  where={found || tab === "changed" ? where(text) : undefined}
                  spoken={voices?.has(text.key) ?? false}
                  onOpen={() => {
                    setError("");
                    setEditing(text.key);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {visible.length > PAGE && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">
            {t("voiceStudio.range", { from: (at - 1) * PAGE + 1, to: Math.min(at * PAGE, visible.length), total: visible.length })}
          </span>
          <UIPagination
            page={at}
            pages={pages}
            onPage={(next) => {
              setPage(next);
              setEditing(null);
              top.current?.scrollIntoView?.({ block: "start" });
            }}
          />
        </div>
      )}
    </section>
  );

  const split = (nav: React.ReactNode, select: React.ReactNode, body: React.ReactNode) => (
    <div className="grid items-start gap-5 @4xl:grid-cols-[17rem_minmax(0,1fr)]">
      <nav aria-label={t(tab === "app" ? "admin.translations.screens" : "admin.translations.skills")} className={themeSystem.card("default", "hidden max-h-[calc(100dvh-3rem)] overflow-y-auto p-2 @4xl:sticky @4xl:top-4 @4xl:block")}>
        {nav}
      </nav>
      <div className="@4xl:hidden">{select}</div>
      {body}
    </div>
  );

  const readers = READERS.map((reader) => ({
    reader,
    areas: AREAS.filter((a) => a.reader === reader && filed.areas.get(a.id)?.length),
  }));
  const now = AREAS.find((a) => a.id === area)!;
  const areaName = (id: string) => t(`admin.translations.area.${id}`);
  const count = (id: string) => num(filed.areas.get(id)?.length ?? 0);
  const row = skillRows.find((r) => r.id === skill);
  const waiting = skillRows.filter((r) => r.need).sort((a, b) => b.need - a.need);
  const english = skillRows.filter((r) => r.stays);
  const meta = languages.find((l) => l.code === lang);
  // "Khmer" in an English sentence, "ខ្មែរ" in a Khmer one.
  const language = (currentLanguage() === lang ? meta?.name : meta?.englishName) ?? lang;

  return (
    <div ref={top} className="@container mx-auto max-w-6xl scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-56 flex-1">
          <h1 className="koda-admin-page-title">{t("nav.translations")}</h1>
          <p className="koda-admin-label mt-1 text-muted">{t("admin.translations.intro")}</p>
        </div>
        <div className="w-44">
          <UISelect
            aria-label={t("admin.translations.language")}
            value={lang}
            onChange={(e) =>
              go(() => {
                setLang(e.target.value);
                setGaps(null);
                if (e.target.value === BASE_LANGUAGE && tab === "need") setTab("app");
              })
            }
          >
            {languages.map((item) => (
              <option key={item.code} value={item.code} lang={item.code}>
                {item.name === item.englishName ? item.name : `${item.name} · ${item.englishName}`}
              </option>
            ))}
          </UISelect>
        </div>
      </div>
      <UISearchInput label={t("admin.translations.search")} value={query} onChange={(e) => go(() => setQuery(e.target.value))} />
      <UITabs
        items={[
          { id: "app", label: t("admin.translations.tabApp"), count: num(filed.app) },
          { id: "skills", label: t("admin.translations.skills"), count: ready ? num(filed.skillTexts) : undefined },
          ...(lang === BASE_LANGUAGE ? [] : [{ id: "need" as const, label: t("admin.translations.tabNeed", { language }), count: ready ? num(filed.need) : undefined }]),
          { id: "changed", label: t("admin.translations.tabChanged"), count: num(ready ? changed.length : overrides.size) },
        ]}
        // While searching, every place is searched: no tab is the one shown.
        value={found ? ("" as Tab) : tab}
        onChange={(next) =>
          go(() => {
            setTab(next);
            setQuery("");
            setGaps(null);
          })
        }
        label={t("nav.translations")}
      />
      {lang === BASE_LANGUAGE && <p className={themeSystem.flash("info", "text-sm")}>{t("admin.translations.englishNote")}</p>}
      {loadError && (
        <div role="alert" className={themeSystem.flash("error", "flex-wrap items-center text-sm")}>
          <span className="min-w-52 flex-1">{t("admin.translations.loadFailed")}</span>
          <UIButton size="sm" variant="secondary" onClick={() => setTries(tries + 1)}>{t("admin.translations.tryAgain")}</UIButton>
        </div>
      )}

      {found
        ? list(t("admin.translations.found"), `${t("admin.translations.texts", { count: visible.length })}${ready ? "" : ` ${t("admin.translations.stillLoading")}`}`)
        : tab === "app"
          ? split(
              readers.map(({ reader, areas }) => (
                <div key={reader}>
                  <h3 className="px-3 pb-1 pt-3 text-xs font-bold text-muted">{t(`admin.translations.reader.${reader}`)}</h3>
                  {areas.map((a) => navButton(a.id, areaName(a.id), count(a.id), a.id === area, () => go(() => setArea(a.id))))}
                </div>
              )),
              <UISelect aria-label={t("admin.translations.screens")} value={area} onChange={(e) => go(() => setArea(e.target.value))}>
                {readers.map(({ reader, areas }) => (
                  <optgroup key={reader} label={t(`admin.translations.reader.${reader}`)}>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>{`${areaName(a.id)} (${count(a.id)})`}</option>
                    ))}
                  </optgroup>
                ))}
              </UISelect>,
              list(areaName(area), `${t("admin.translations.texts", { count: pool.length })} · ${t(`admin.translations.reader.${now.reader}`)}`),
            )
          : tab === "skills"
            ? split(
                skillRows.map((r) =>
                  navButton(
                    r.id,
                    r.name,
                    !ready ? "…" : r.need ? t("admin.translations.left", { count: r.need }) : r.stays ? t("voiceStudio.english") : num(r.all),
                    r.id === skill,
                    () => go(() => setSkill(r.id)),
                    r.need > 0,
                  ),
                ),
                <UISelect aria-label={t("admin.translations.skills")} value={skill} onChange={(e) => go(() => setSkill(e.target.value))}>
                  {skillRows.map((r) => (
                    <option key={r.id} value={r.id}>{r.need ? `${r.name} (${t("admin.translations.left", { count: r.need })})` : r.name}</option>
                  ))}
                </UISelect>,
                list(
                  skillName(skill),
                  !ready
                    ? t("admin.translations.loading")
                    : row?.stays
                      ? t("admin.translations.staysNote")
                      : `${t("admin.translations.texts", { count: pool.length })}${row?.need ? ` · ${t("admin.translations.left", { count: row.need })}` : ""}`,
                ),
              )
            : tab === "changed"
              ? list(t("admin.translations.tabChanged"), t("admin.translations.changedNote"))
              : gaps !== null
                ? (
                    <div className="space-y-3">
                      <UIButton size="sm" variant="ghost" icon={<ChevronLeft />} onClick={() => go(() => setGaps(null))}>{t("voiceStudio.overview.allSkills")}</UIButton>
                      {list(gaps ? skillName(gaps) : t("admin.translations.tabApp"), t("admin.translations.gapNote", { count: pool.length }))}
                    </div>
                  )
                : !ready
                  ? !loadError && <p className="py-10 text-center text-sm text-muted">{t("admin.translations.loading")}</p>
                  : (
                      <div className="space-y-4">
                        <p className="text-sm text-body">{t(filed.need ? "admin.translations.needNote" : "admin.translations.needNone", { count: filed.need, language })}</p>
                        <ul className="grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
                          {[
                            ...(filed.missing.get("")?.length ? [{ id: "", name: t("admin.translations.tabApp"), all: filed.app, need: filed.missing.get("")!.length }] : []),
                            ...waiting,
                          ].map((r) => {
                            const check = filed.missing.get(r.id)!.filter((text) => text.draft !== undefined).length;
                            return (
                              <li key={r.id}>
                                <button type="button" onClick={() => go(() => setGaps(r.id))} className={themeSystem.card("default", "h-full w-full cursor-pointer space-y-2 p-4 text-left transition hover:border-indigo-400")}>
                                  <span className="block text-base font-extrabold text-ink">{r.name}</span>
                                  <span className="block text-2xl font-black text-ink">{num(r.need)}</span>
                                  <UIProgressBar
                                    value={r.all - r.need}
                                    max={r.all}
                                    size="sm"
                                    tone="emerald"
                                    label={r.name}
                                    caption={t("admin.translations.doneIn", { percent: Math.floor(((r.all - r.need) / r.all) * 100), language })}
                                  />
                                  {check > 0 && <span className="block text-sm font-bold text-indigo-700 dark:text-indigo-300">{t("admin.translations.toCheck", { count: check })}</span>}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                        {english.length > 0 && <p className="text-sm text-muted">{t("admin.translations.notCounted", { skills: english.map((r) => r.name).join(", ") })}</p>}
                      </div>
                    )}
      {toast && (
        <UIUndoToast
          message={toast.message}
          actionLabel={t("voiceStudio.undo")}
          onAction={
            toast.undo &&
            (() => {
              const { undo } = toast;
              setToast(null);
              void undo!().then(wordsChanged, () => setToast({ message: t("voiceStudio.undoFailed") }));
            })
          }
          onDone={() => setToast(null)}
        />
      )}
    </div>
  );
}
