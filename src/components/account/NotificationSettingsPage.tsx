import React, { useState } from "react";

import { useT } from "../../lib/i18n";
import { usePermissions } from "../../lib/sync";
import { UIArtIcon, UISectionHeader, UITabs } from "../ui";
import { EmailPanel } from "./EmailPanel";
import { NotifyEventsPanel } from "./NotifyEventsPanel";
import { PushAnnounce } from "./PushAnnounce";
import { PushAudiencePanel } from "./PushAudiencePanel";
import { PushDiagnostics } from "./PushDiagnostics";
import { PushJobs } from "./PushJobs";
import { PushLogPanel } from "./PushLogPanel";
import { PushTemplates } from "./PushTemplates";
import { PushTokensPanel } from "./PushTokensPanel";
import { FoldedSection } from "./admin/FoldedSection";
import { NotifySchedule } from "./notify/NotifySchedule";
import { WriteNews } from "./notify/WriteNews";
import type { NotifyGroup } from "../../lib/push";

const TABS = ["messages", "send", "history"] as const;
type NotificationTab = (typeof TABS)[number];

/**
 * What Koda sends to parents: four messages on a schedule, news the owner
 * writes, and what was sent lately. The finer switches, the wording and the
 * tests are under Advanced.
 */
export const NotificationSettingsPage: React.FC = () => {
  const { t } = useT();
  const { can } = usePermissions();
  const [tab, setTab] = useState<NotificationTab>("messages");
  const [writing, setWriting] = useState<{ group: NotifyGroup | undefined } | null>(null);
  const words = (id: string) => ({ title: t(`admin.notifications.${id}.title`), note: t(`admin.notifications.${id}.note`) });

  if (writing) {
    return <div className="mx-auto max-w-5xl"><WriteNews group={writing.group} onBack={() => setWriting(null)} /></div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <UISectionHeader
        title={t("nav.notification-settings")}
        subtitle={t("admin.notifications.subtitle")}
        icon={<UIArtIcon id="menu-notifications" className="h-6 w-6" />}
      />
      <NotifySchedule onWrite={(group) => setWriting({ group })} />
      <FoldedSection {...words("advanced")}>
      <UITabs
        items={TABS.map((id) => ({ id, label: t(`admin.notifications.tabs.${id}`) }))}
        value={tab}
        onChange={setTab}
        label={t("admin.notificationSettingsPage.notificationSections")}
      />
      <div key={tab} className="mt-3 space-y-3">
        {tab === "messages" && (
          <>
            <NotifyEventsPanel />
            <FoldedSection {...words("wording")}><PushTemplates /></FoldedSection>
          </>
        )}
        {tab === "send" && (
          <>
            <PushAnnounce />
            <FoldedSection {...words("jobs")}><PushJobs /></FoldedSection>
            <FoldedSection {...words("testPhone")}><PushDiagnostics /></FoldedSection>
            <FoldedSection {...words("testEmail")}><EmailPanel /></FoldedSection>
          </>
        )}
        {tab === "history" && (
          <>
            <PushLogPanel />
            <FoldedSection {...words("audience")}><PushAudiencePanel /></FoldedSection>
            {/* A token is the means to ring a browser: only whoever manages users. */}
            {can("user:manage") && <FoldedSection {...words("tokens")}><PushTokensPanel /></FoldedSection>}
          </>
        )}
      </div>
      </FoldedSection>
    </div>
  );
};
