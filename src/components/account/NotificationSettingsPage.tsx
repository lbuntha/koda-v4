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

const TABS = ["messages", "send", "history"] as const;
type NotificationTab = (typeof TABS)[number];

/**
 * What Koda sends to parents, in three questions: what is sent and when, send
 * one now, and what became of it. An operator's own switches are in Settings.
 */
export const NotificationSettingsPage: React.FC = () => {
  const { t } = useT();
  const { can } = usePermissions();
  const [tab, setTab] = useState<NotificationTab>("messages");
  const words = (id: string) => ({ title: t(`admin.notifications.${id}.title`), note: t(`admin.notifications.${id}.note`) });

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <UISectionHeader
        title={t("nav.notification-settings")}
        subtitle={t("admin.notifications.subtitle")}
        icon={<UIArtIcon id="menu-notifications" className="h-6 w-6" />}
      />
      <UITabs
        items={TABS.map((id) => ({ id, label: t(`admin.notifications.tabs.${id}`) }))}
        value={tab}
        onChange={setTab}
        label={t("admin.notificationSettingsPage.notificationSections")}
      />
      <div key={tab} className="space-y-3">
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
    </div>
  );
};
