import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { formatDate, translate as t } from "../../../lib/i18n";
import { textFor, useContentLanguages } from "../../../lib/contentLanguages";
import { accessToken, request, usePermissions } from "../../../lib/sync";
import { cacheSystemSetting } from "../../../lib/sync/system";
import { needsDate, spanIn, type CityEvent } from "../../../skills/kit/world3d/time/events";
import { UIBadge, UIBanner, UIButton, UIDataTable, UIFlashMessage, UISpinner, UITabs, UIToggle, type UIDataTableColumn } from "../../../components/ui";
import { NoAccess } from "../../../components/account/NoAccess";
import { CityEventForm } from "./CityEventForm";
import { blankEvent, eventId, EVENTS_SETTING, loadEvents, serialiseEvents } from "./cityEventsAdmin";

type Filter = "any" | "KH" | "GB" | "US" | "all";
const FILTERS: readonly Filter[] = ["any", "KH", "GB", "US", "all"];

const show = (day: string) => formatDate(`${day}T12:00:00`, { day: "numeric", month: "short", year: "numeric" });

/** "14 Apr 2027 · 3 days", "Needs a date", "4th Thursday of November" … for the table. */
function dateText(e: CityEvent, year: number): { text: string; missing?: boolean } {
  const span = spanIn(e, year) ?? (e.date.kind === "once" ? null : spanIn(e, year + 1));
  if (e.date.kind === "once") return { text: e.date.start && e.date.end ? `${show(e.date.start)} – ${show(e.date.end)}` : t("admin.cityEvents.noDate") };
  if (e.date.kind === "yearly" && !e.date.starts[String(year)]) return { text: t("admin.cityEvents.noDateFor", { year: String(year) }), missing: true };
  if (!span) return { text: t("admin.cityEvents.noDate") };
  return { text: t("admin.cityEvents.dateDays", { date: show(span.start), count: e.days }) };
}

/**
 * SC10-05 · The admin Events page: Koda City's holidays and one-time events,
 * by country. The list is the `world.events` setting; phones keep a copy, so
 * the City decorates offline. Nothing saved yet = the list the app ships with.
 */
export function CityEventsPage() {
  const { can } = usePermissions();
  const year = new Date().getFullYear();
  const [rows, setRows] = useState<CityEvent[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("any");
  const [editing, setEditing] = useState<{ row: CityEvent; isNew: boolean } | null>(null);
  const allowed = can("system:write");
  const languages = useContentLanguages();
  /** The admin reads names in the first content language (English by default). */
  const nameOf = (e: CityEvent) => textFor(e.name, languages[0]?.code ?? "en", languages) || e.id;

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    void (async () => {
      try {
        const values = await request<Record<string, unknown>>("/system", { token: await accessToken() });
        if (!live) return;
        const loaded = loadEvents(values[EVENTS_SETTING]);
        setRows(loaded.rows);
        setSaved(loaded.saved);
      } catch {
        if (live) setError(t("admin.cityEvents.loadFailed"));
      }
    })();
    return () => { live = false; };
  }, [allowed]);

  const store = async (next: CityEvent[], done: string): Promise<boolean> => {
    setSaving(true);
    setError("");
    try {
      const result = await request<{ value: string }>(`/system/settings/${EVENTS_SETTING}`, {
        method: "PATCH", token: await accessToken(), body: { value: serialiseEvents(next) },
      });
      cacheSystemSetting(EVENTS_SETTING, result.value);
      setRows(next);
      setSaved(true);
      setNotice(done);
      return true;
    } catch {
      setError(t("admin.cityEvents.saveFailed"));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const shown = useMemo(() => (rows ?? []).filter((e) => filter === "any" || e.country === filter), [rows, filter]);
  const missing = useMemo(() => needsDate(rows ?? [], year), [rows, year]);

  if (!allowed) return <NoAccess title={t("admin.cityEvents.title")} permission="system:write" what={t("admin.cityEvents.who")} />;

  if (editing && rows) {
    const { row, isNew } = editing;
    return (
      <CityEventForm
        initial={row}
        isNew={isNew}
        saving={saving}
        onCancel={() => setEditing(null)}
        onSave={async (changed) => {
          const withId = isNew ? { ...changed, id: eventId(textFor(changed.name, "en", languages), rows.map((r) => r.id)) } : changed;
          const next = isNew ? [...rows, withId] : rows.map((r) => (r.id === row.id ? withId : r));
          if (await store(next, t("admin.cityEvents.saved", { name: nameOf(withId) }))) setEditing(null);
        }}
        onRemove={isNew ? undefined : async () => {
          if (await store(rows.filter((r) => r.id !== row.id), t("admin.cityEvents.removed", { name: nameOf(row) }))) setEditing(null);
        }}
      />
    );
  }

  const columns: UIDataTableColumn<CityEvent>[] = [
    { key: "name", header: t("admin.cityEvents.colName"), sortValue: (e) => nameOf(e),
      render: (e) => (
        <div>
          <div className="font-semibold text-ink">{nameOf(e)}</div>
          <div className="text-sm text-muted">{languages.slice(1).map((l) => e.name[l.code]).filter(Boolean).join(" · ")}</div>
        </div>
      ) },
    { key: "country", header: t("admin.cityEvents.country"), nowrap: true, sortValue: (e) => e.country,
      render: (e) => <UIBadge variant={e.country === "all" ? "success" : "info"}>{e.country === "all" ? t("admin.cityEvents.countries.all") : e.country}</UIBadge> },
    { key: "repeats", header: t("admin.cityEvents.colRepeats"), nowrap: true,
      render: (e) => <UIBadge variant={e.date.kind === "once" ? "primary" : "neutral"}>{t(e.date.kind === "once" ? "admin.cityEvents.once" : "admin.cityEvents.everyYear")}</UIBadge> },
    { key: "date", header: t("admin.cityEvents.colDate"),
      render: (e) => {
        const d = dateText(e, year);
        return d.missing ? <span className="flex flex-wrap items-center gap-2"><UIBadge variant="danger">{t("admin.cityEvents.needsDate")}</UIBadge><span className="text-sm text-muted">{d.text}</span></span> : d.text;
      } },
    { key: "look", header: t("admin.cityEvents.look"), muted: true, render: (e) => t(`admin.cityEvents.looks.${e.look}`) },
    { key: "on", header: t("admin.cityEvents.colOn"), nowrap: true,
      render: (e) => (
        <span onClick={(x) => x.stopPropagation()}>
          <UIToggle checked={e.on} label={t("admin.cityEvents.onFor", { name: nameOf(e) })} disabled={saving}
            onChange={() => void store((rows ?? []).map((r) => (r.id === e.id ? { ...r, on: !r.on } : r)), t(e.on ? "admin.cityEvents.turnedOff" : "admin.cityEvents.turnedOn", { name: nameOf(e) }))} />
        </span>
      ) },
    { key: "edit", header: "", nowrap: true, align: "right",
      render: (e) => <UIButton size="sm" variant="secondary" onClick={() => setEditing({ row: e, isNew: false })}>{t("admin.cityEvents.edit")}</UIButton> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-testid="city-events">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="koda-admin-page-title">{t("admin.cityEvents.title")}</h1>
          <p className="koda-admin-label mt-1 text-muted">{t("admin.cityEvents.intro")}</p>
        </div>
        <UIButton icon={<Plus />} disabled={!rows} onClick={() => setEditing({ row: blankEvent(), isNew: true })}>{t("admin.cityEvents.newEvent")}</UIButton>
      </div>

      {error && <UIFlashMessage type="error" message={error} onClose={() => setError("")} />}
      {notice && <UIFlashMessage type="success" message={notice} onClose={() => setNotice("")} />}

      {!rows && !error && <div className="flex justify-center p-10"><UISpinner /></div>}

      {rows && <>
        {missing.length > 0 && (
          <UIBanner tone="danger" icon={<CalendarDays />} role="status">
            {t("admin.cityEvents.missing", { count: missing.length, year: String(year), names: missing.map(nameOf).join(", ") })}
          </UIBanner>
        )}
        {!saved && <p className="text-sm text-muted">{t("admin.cityEvents.startingList")}</p>}
        <UITabs items={FILTERS.map((f) => ({ id: f, label: t(`admin.cityEvents.filters.${f}`), count: f === "any" ? rows.length : rows.filter((e) => e.country === f).length }))}
          value={filter} onChange={setFilter} label={t("admin.cityEvents.country")} />
        <UIDataTable columns={columns} rows={shown} rowKey={(e) => e.id} emptyMessage={t("admin.cityEvents.empty")} />
      </>}
    </div>
  );
}
