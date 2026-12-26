import React, { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Sliders } from "lucide-react";

import { useT } from "../../lib/i18n";
import { usePermissions } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { RebusAdminPanel } from "../../rebus/admin/RebusAdminPanel";
import { DiscoveryAdminPanel } from "../learn/DiscoveryAdminPanel";
import { UISearchInput, UISectionHeader, UITabs } from "../ui";
import { ApiKeysPanel } from "./ApiKeysPanel";
import { BillingPage } from "./BillingPage";
import { ContentOwnersPanel } from "./ContentOwnersPanel";
import { NoAccess } from "./NoAccess";
import { ScoringPage } from "./ScoringPage";
import { ChangeHistory } from "./admin/ChangeHistory";
import { FoldedSection, SectionHeading } from "./admin/FoldedSection";
import { SettingRows, SettingsList } from "./admin/SettingsList";
import { isRow, useSystemSettings, type AdminTab } from "./admin/systemSettings";

const TeachingLibrary = React.lazy(() => import("./TeachingLibrary").then((m) => ({ default: m.TeachingLibrary })));

const TABS: readonly AdminTab[] = ["learning", "rewards", "plans", "world", "system"];

/** Pages of their own that a tab leads to. */
type AdminLink = "shop-studio" | "city-events" | "notification-settings";

interface AdminSection {
  id: string;
  tab: AdminTab;
  title: string;
  note?: string;
  /** A panel drawn here… */
  body?: React.ReactNode;
  /** …always open, because it is what the tab is for. */
  open?: boolean;
  /** …or another page. */
  link?: AdminLink;
}

/** Where a door from before the five tabs leads: a sidebar row, a saved page. */
const FROM_OLD: Record<string, { tab: AdminTab; section?: string }> = {
  scoring: { tab: "rewards" },
  billing: { tab: "plans" },
  keys: { tab: "system", section: "keys" },
  system: { tab: "system" },
};

/**
 * What runs Koda, rather than what one family uses it with: five tabs, one per
 * job. The server says which tab a setting belongs to (`admin_layout.py`), so a
 * new setting needs no change here; bigger editors are the sections below.
 */
export const AdminPage: React.FC<{
  /** `scoring`, `billing`, `keys` or `system`: the names these doors had before. */
  initialTab?: string;
  onOpenTab?: (tab: AdminLink) => void;
}> = ({ initialTab, onOpenTab }) => {
  const { t } = useT();
  const { can } = usePermissions();
  const allowed = can("system:write");
  const seesOwners = can("content:all");
  const state = useSystemSettings(allowed);
  const start = FROM_OLD[initialTab ?? ""] ?? { tab: "learning" };
  const [tab, setTab] = useState<AdminTab>(start.tab);
  const [opened, setOpened] = useState<string | undefined>(start.section);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const next = FROM_OLD[initialTab ?? ""];
    if (next) { setTab(next.tab); setOpened(next.section); }
  }, [initialTab]);

  const sections: AdminSection[] = [
    { id: "discovery", tab: "learning", title: t("discovery.admin.title"), note: t("admin.settings.notes.discovery"), body: <DiscoveryAdminPanel /> },
    { id: "teaching", tab: "learning", title: t("teachingLibrary.title"), note: t("admin.settings.notes.teaching"), body: <React.Suspense fallback={null}><TeachingLibrary /></React.Suspense> },
    { id: "rebus", tab: "learning", title: t("admin.settings.rebusRules"), note: t("admin.settings.notes.rebus"), body: <RebusAdminPanel /> },
    { id: "scoring", tab: "rewards", title: t("admin.adminPage.scoring"), body: <ScoringPage embedded />, open: true },
    { id: "shop", tab: "rewards", title: t("admin.shop.tab"), note: t("admin.settings.notes.shop"), link: "shop-studio" },
    { id: "billing", tab: "plans", title: t("admin.adminPage.billing"), body: <BillingPage embedded />, open: true },
    { id: "events", tab: "world", title: t("admin.cityEvents.title"), note: t("admin.settings.notes.events"), link: "city-events" },
    { id: "notifications", tab: "system", title: t("nav.notification-settings"), note: t("admin.settings.notes.notifications"), link: "notification-settings" },
    { id: "keys", tab: "system", title: t("admin.apiKeysPanel.apiKeys"), note: t("admin.settings.notes.keys"), body: <ApiKeysPanel /> },
    { id: "history", tab: "system", title: t("admin.history.title"), note: t("admin.history.note"), body: <ChangeHistory onUndone={state.adopt} /> },
    // Who owns which Studio content: only for whoever sees everyone's.
    ...(seesOwners ? [{ id: "owners", tab: "system" as const, title: t("admin.contentOwners.title"), note: t("admin.settings.notes.owners"), body: <ContentOwnersPanel /> }] : []),
  ];

  if (!allowed) {
    return <NoAccess title={t("admin.adminPage.admin")} permission="system:write" what={t("admin.adminPage.rewardsPlansAndDeploymentControls")} />;
  }

  const goTo = (section: AdminSection) => {
    if (section.link) return onOpenTab?.(section.link);
    setTab(section.tab);
    setOpened(section.id);
    setQuery("");
  };
  const here = sections.filter((s) => s.tab === tab);
  const words = query.trim().toLowerCase();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <UISectionHeader
        title={t("admin.adminPage.admin")}
        subtitle={t("admin.settings.subtitle")}
        icon={<Sliders className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
      />
      <UISearchInput label={t("admin.settings.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      {state.error && <p role="alert" className={themeSystem.flash("warning")}>{state.error}</p>}
      {state.settings?.some((s) => s.id === "system.readOnly" && s.value === true) && (
        <p className={themeSystem.flash("warning")}>
          <AlertTriangle aria-hidden className="mr-1.5 inline h-4 w-4" />
          {t("admin.adminPage.maintenanceModeIsOnEveryDevice")}
        </p>
      )}
      {words ? (
        <SearchResults
          rows={(state.settings ?? []).filter((s) => isRow(s) && `${s.label} ${s.description}`.toLowerCase().includes(words))}
          sections={sections.filter((s) => `${s.title} ${s.note ?? ""}`.toLowerCase().includes(words))}
          state={state}
          onOpen={goTo}
        />
      ) : (
        <>
          <UITabs
            items={TABS.map((id) => ({ id, label: t(`admin.settings.tabs.${id}`) }))}
            value={tab}
            onChange={(id) => { setTab(id); setOpened(undefined); }}
            label={t("admin.adminPage.adminSections")}
          />
          <div key={tab} className="space-y-3">
            <SettingsList tab={tab} state={state} />
            {here.filter((s) => s.open).map((s) => <div key={s.id}>{s.body}</div>)}
            {here.filter((s) => !s.open).map((s) => s.link
              ? <LinkCard key={s.id} section={s} onOpen={() => goTo(s)} />
              : <FoldedSection key={s.id} title={s.title} note={s.note} opened={opened === s.id}>{s.body}</FoldedSection>)}
            <SettingsList tab={tab} state={state} more />
          </div>
        </>
      )}
    </div>
  );
};

function LinkCard({ section, onOpen }: { section: AdminSection; onOpen(): void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
      <span className="min-w-0 flex-1"><SectionHeading title={section.title} note={section.note} /></span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
    </button>
  );
}

function SearchResults({ rows, sections, state, onOpen }: {
  rows: Parameters<typeof SettingRows>[0]["rows"];
  sections: readonly AdminSection[];
  state: Parameters<typeof SettingRows>[0]["state"];
  onOpen(section: AdminSection): void;
}) {
  const { t } = useT();
  if (!rows.length && !sections.length) return <p role="status" className="py-8 text-center text-sm text-muted">{t("admin.settings.nothingFound")}</p>;
  return (
    <div className="space-y-3">
      {sections.map((s) => <LinkCard key={s.id} section={s} onOpen={() => onOpen(s)} />)}
      {rows.length > 0 && <SettingRows rows={rows} state={state} />}
    </div>
  );
}
