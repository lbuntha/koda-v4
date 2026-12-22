import { ProgramEditor } from "./ProgramEditor";
import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { translate as t } from "../../../lib/i18n";
import { usePermissions } from "../../../lib/sync";
import { textFor, useContentLanguages, type ContentLanguage } from "../../../lib/contentLanguages";
import { UIBadge, UIBanner, UIButton, UIDataTable, UIFlashMessage, UISelect, UISpinner, UITabs, type UIDataTableColumn } from "../../../components/ui";
import { NoAccess } from "../../../components/account/NoAccess";
import { WordPicture } from "../../../puzzles/ui/WordPicture";
import { blankCard, CARD_KINDS, CARD_PLACES, type CardKind, type CardPlace, type CardStatus, type StudioCard } from "./cityCards";
import { CityStudioAPI } from "./cityStudioApi";
import { CityCardForm } from "./CityCardForm";
import { LanguagesPanel } from "./LanguagesPanel";

type StatusFilter = "all" | CardStatus;
const STATUS_FILTERS: readonly StatusFilter[] = ["all", "published", "draft", "off"];
const STATUS_TONE = { published: "success", draft: "neutral", off: "danger" } as const;
const KIND_TONE = { fact: "info", question: "primary", try: "success" } as const;

export const placeName = (place: CardPlace) => (place === "signs" ? t("admin.cityStudio.signs") : t(`world.city.place.${place}`));
const ageText = (ages: StudioCard["ages"]) => (ages ? t("admin.cityStudio.agesRange", { min: ages[0], max: ages[1] }) : "—");

/**
 * SC12a · City Studio: facts, questions and small tasks for each City place,
 * in every content language. Children see the published ones for their age,
 * interests first, in the one language they chose. Never coins: these are for
 * curiosity. Built like the Puzzle Studio: creators draft, the owner publishes.
 */
export function CityStudioPage() {
  const { can } = usePermissions();
  const allowed = can("content:write");
  const languages = useContentLanguages();
  const [cards, setCards] = useState<StudioCard[] | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [place, setPlace] = useState<"any" | CardPlace>("any");
  const [kind, setKind] = useState<"any" | CardKind>("any");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [editing, setEditing] = useState<{ card: StudioCard | null; place: CardPlace } | null>(null);
  const first = languages[0]?.code ?? "en";

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    CityStudioAPI.list()
      .then((r) => { if (live) { setCards(r.cards); setCanPublish(r.canPublish); } })
      .catch(() => { if (live) setError(t("admin.cityStudio.loadFailed")); });
    return () => { live = false; };
  }, [allowed]);

  const shown = useMemo(() => (cards ?? []).filter((c) => (place === "any" || c.place === place) && (kind === "any" || c.kind === kind) && (status === "all" || c.status === status)), [cards, place, kind, status]);

  if (!allowed) return <NoAccess title={t("admin.cityStudio.title")} permission="content:write" what={t("admin.cityStudio.who")} />;

  const keep = (row: StudioCard) => setCards((old) => (old?.some((c) => c.id === row.id) ? old.map((c) => (c.id === row.id ? row : c)) : [...(old ?? []), row]));

  const saveLanguages = async (next: ContentLanguage[]) => {
    setSaving(true);
    setError("");
    try {
      await CityStudioAPI.saveLanguages(next);
      setNotice(t("admin.cityStudio.languages.saved"));
      setCards((await CityStudioAPI.list()).cards);
    } catch {
      setError(t("admin.cityStudio.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <CityCardForm
        initial={editing.card ?? { ...blankCard(editing.place), status: "draft", issues: [] }}
        languages={languages}
        canPublish={canPublish}
        onClose={() => setEditing(null)}
        onSaved={(row, message) => { keep(row); setNotice(message); setEditing(null); }}
        onRemoved={(id, message) => { setCards((old) => old?.filter((c) => c.id !== id) ?? null); setNotice(message); setEditing(null); }}
      />
    );
  }

  const coverage = (c: StudioCard) => (
    <span className="flex flex-wrap gap-1">
      {languages.map((l) => {
        const written = Boolean(c.text[l.code]?.trim());
        return <UIBadge key={l.code} variant={written ? "success" : l.required ? "danger" : "neutral"} title={l.name}>{l.code.toUpperCase()}</UIBadge>;
      })}
    </span>
  );

  const columns: UIDataTableColumn<StudioCard>[] = [
    { key: "picture", header: t("admin.cityStudio.colPicture"), nowrap: true,
      render: (c) => (c.picture ? <WordPicture id={c.picture} label="" size={44} /> : <span className="text-muted">—</span>) },
    { key: "card", header: t("admin.cityStudio.colCard"), sortValue: (c) => textFor(c.text, first, languages),
      render: (c) => (
        <div className="min-w-[14rem]">
          <div className="font-semibold text-ink">{textFor(c.text, first, languages)}</div>
          <div className="text-sm text-muted">{languages.slice(1).map((l) => c.text[l.code]).filter(Boolean).join(" · ")}</div>
        </div>
      ) },
    { key: "kind", header: t("admin.cityStudio.colKind"), nowrap: true, sortValue: (c) => c.kind,
      render: (c) => <UIBadge variant={KIND_TONE[c.kind]}>{t(`admin.cityStudio.kinds.${c.kind}`)}</UIBadge> },
    { key: "place", header: t("admin.cityStudio.colPlace"), nowrap: true, sortValue: (c) => c.place, render: (c) => placeName(c.place) },
    { key: "ages", header: t("admin.cityStudio.colAges"), nowrap: true, render: (c) => ageText(c.ages) },
    { key: "languages", header: t("admin.cityStudio.colLanguages"), render: coverage },
    { key: "status", header: t("admin.cityStudio.colStatus"), nowrap: true, sortValue: (c) => c.status,
      render: (c) => (
        <span className="flex flex-wrap items-center gap-1">
          <UIBadge variant={STATUS_TONE[c.status]}>{t(`admin.cityStudio.status.${c.status}`)}</UIBadge>
          {c.status === "draft" && c.issues.length > 0 && <span className="text-xs text-muted">{t("admin.cityStudio.notReady")}</span>}
        </span>
      ) },
    { key: "edit", header: "", nowrap: true, align: "right",
      render: (c) => <UIButton size="sm" variant="secondary" onClick={() => setEditing({ card: c, place: c.place })}>{t("admin.cityStudio.edit")}</UIButton> },
  ];

  const signs = (cards ?? []).filter((c) => c.place === "signs").length;

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-testid="city-studio">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="koda-admin-page-title">{t("admin.cityStudio.title")}</h1>
          <p className="koda-admin-label mt-1 max-w-3xl text-muted">{t("admin.cityStudio.intro")}</p>
        </div>
        <UIButton icon={<Plus />} disabled={!cards} onClick={() => setEditing({ card: null, place: place === "any" ? "school" : place })}>{t("admin.cityStudio.newCard")}</UIButton>
      </div>

      {error && <UIFlashMessage type="error" message={error} onClose={() => setError("")} />}
      {notice && <UIFlashMessage type="success" message={notice} onClose={() => setNotice("")} />}

      {!cards && !error && <div className="flex justify-center p-10"><UISpinner /></div>}

      {cards && <>
        {signs > 0 && <UIBanner tone="primary" role="status">{t("admin.cityStudio.signsMoved", { count: signs })}</UIBanner>}
        <LanguagesPanel languages={languages} canEdit={canPublish} saving={saving} onSave={(next) => void saveLanguages(next)} />
        <ProgramEditor canPublish={canPublish} />
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
            {t("admin.cityStudio.colPlace")}
            <UISelect value={place} onChange={(e) => setPlace(e.target.value as "any" | CardPlace)}>
              <option value="any">{t("admin.cityStudio.allPlaces", { count: cards.length })}</option>
              {CARD_PLACES.map((p) => {
                const n = cards.filter((c) => c.place === p).length;
                return <option key={p} value={p}>{`${placeName(p)} · ${n}`}</option>;
              })}
            </UISelect>
          </label>
          <UITabs items={[{ id: "any" as const, label: t("admin.cityStudio.allKinds") }, ...CARD_KINDS.map((k) => ({ id: k, label: t(`admin.cityStudio.kinds.${k}`) }))]}
            value={kind} onChange={setKind} label={t("admin.cityStudio.colKind")} />
          <UITabs items={STATUS_FILTERS.map((s) => ({ id: s, label: t(s === "all" ? "admin.cityStudio.allStatus" : `admin.cityStudio.status.${s}`), count: s === "all" ? cards.length : cards.filter((c) => c.status === s).length }))}
            value={status} onChange={setStatus} label={t("admin.cityStudio.colStatus")} />
        </div>
        <UIDataTable columns={columns} rows={shown} rowKey={(c) => c.id} emptyMessage={t("admin.cityStudio.empty")} />
      </>}
    </div>
  );
}
