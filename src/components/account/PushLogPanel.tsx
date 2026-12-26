import React, { useCallback, useEffect, useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIDataTable, UISectionHeader } from "../ui";
import { notificationLog, type PushLog, type SendRecord } from "../../lib/push";

import { translate } from "../../lib/i18n";
/**
 * What was sent, and what became of it.
 *
 * The screen for the question this feature could not answer. Preflight says
 * whether a notification *would* work; the job report says what one run did and
 * then scrolls away. Nothing said whether last Sunday's summary actually
 * reached anybody — the delivery outcome lived in a return value and a log line.
 *
 * Two readings, and the order matters. The **summary** is what an operator
 * scans: a kind that has sent forty notifications and delivered none is exactly
 * this feature's failure mode, and it is invisible in forty rows that each look
 * individually fine. The **list** underneath is for the question that arrives
 * as a support message — "did this parent get it?" — which is asked of one
 * notification, not of a total.
 */

const PAGE = 50;

/** Why one did not arrive, in words; anything rarer keeps the sender's own. */
const reasonOf = (outcome: string): string =>
  outcome === "unverified" ? translate("admin.pushLogPanel.reasonUnverified")
    : outcome === "dead" ? translate("admin.pushLogPanel.reasonDead")
      : outcome;

/** Delivered out of attempted, with the reason when the two differ. */
const Result: React.FC<{ send: SendRecord }> = ({ send }) => {
  if (send.driver === "console") {
    // Not a failure, and it is every developer's normal state. Saying "0
    // delivered" without saying why reads as a fault on every dev machine.
    return <span className="font-mono text-[10px] text-muted">{translate("admin.pushLogPanel.loggedOnlyConsoleDriver")}</span>;
  }
  const email = send.channel === "email";
  if (send.devices === 0) {
    return (
      <span className="font-mono text-[10px] text-muted">
        {email ? translate("admin.pushLogPanel.noVerifiedAddressToWriteTo") : translate("admin.pushLogPanel.noBrowserRegisteredToRing")}
      </span>
    );
  }
  const failed = Object.entries(send.outcomes).filter(([name]) => name !== "ok" && name !== "sent");
  return (
    <span
      className={`font-mono text-[10px] ${
        send.delivered > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-400"
      }`}
    >
      {send.delivered}/{send.devices} {email ? translate("admin.pushLogPanel.emailed") : translate("admin.pushLogPanel.delivered")}
      {failed.length > 0 && ` · ${failed.map(([name, n]) => `${n} ${reasonOf(name)}`).join(", ")}`}
    </span>
  );
};

export const PushLogPanel: React.FC = () => {
  const [log, setLog] = useState<PushLog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const first = await notificationLog(PAGE);
      setLog(first);
      setMore(first.sends.length === PAGE);
    } catch {
      setError(translate("admin.pushLogPanel.couldNotReadTheSendLog"));
    }
    setBusy(false);
  }, []);

  const older = async () => {
    const last = log?.sends.at(-1);
    if (!log || !last) return;
    setBusy(true);
    setError(null);
    try {
      const next = await notificationLog(PAGE, last.at);
      setLog({ ...log, sends: [...log.sends, ...next.sends] });
      setMore(next.sends.length === PAGE);
    } catch {
      setError(translate("admin.pushLogPanel.couldNotReadTheSendLog"));
    }
    setBusy(false);
  };

  // An operator opening this page is already asking the question, and reading
  // the log delivers nothing to anybody.
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`)}>
      <UISectionHeader
        title={translate("admin.pushLogPanel.whatWasSent")}
        subtitle={translate("admin.pushLogPanel.everyNotificationThisDeploymentSentAnd")}
        icon={<History className="w-5 h-5 text-sky-600 dark:text-sky-400" />}
      />

      {log && log.summary.length > 0 && (
        <UIDataTable
          caption={translate("admin.pushLogPanel.notificationSummary")}
          rows={log.summary}
          rowKey={(row) => `${row.kind}:${row.channel ?? "push"}`}
          pageSize={8}
          defaultSort={{ key: "last", direction: "desc" }}
          columns={[
            {
              key: "kind",
              header: "Kind",
              render: (row) => <span className="font-semibold text-ink">{row.label ?? row.kind}</span>,
              sortValue: (row) => row.label ?? row.kind,
            },
            {
              key: "channel",
              header: "Channel",
              render: (row) => (row.channel === "email" ? "Email" : "Push"),
              sortValue: (row) => row.channel ?? "push",
              muted: true,
              nowrap: true,
            },
            {
              key: "last",
              header: "Last sent",
              render: (row) => new Date(row.last).toLocaleString(),
              sortValue: (row) => row.last,
              nowrap: true,
              muted: true,
            },
            {
              key: "delivery",
              header: "Delivery",
              render: (row) => (
                <span className={row.delivered > 0 || row.devices === 0 ? "text-muted" : "text-rose-600 dark:text-rose-400"}>
                  {translate("admin.pushLogPanel.sendsSentDeliveredDevices", { sends: row.sends, delivered: row.delivered, devices: row.devices })}
                </span>
              ),
              sortValue: (row) => row.delivered,
              align: "right",
              nowrap: true,
            },
          ]}
        />
      )}

      <div>
        {log && log.sends.length > 0 && (
          <UIDataTable
            caption={translate("admin.pushLogPanel.notificationSends")}
            rows={log.sends}
            rowKey={(send) => send.id}
            pageSize={10}
            defaultSort={{ key: "at", direction: "desc" }}
            columns={[
              {
                key: "notification",
                header: "Notification",
                render: (send) => (
                  <div className="min-w-44">
                    <p className="font-semibold text-ink truncate">{send.title}</p>
                    <p className="text-[11px] text-muted break-words">{send.body}</p>
                  </div>
                ),
              },
              {
                key: "kind",
                header: "Kind",
                render: (send) => send.label ?? send.kind,
                sortValue: (send) => send.label ?? send.kind,
                muted: true,
                nowrap: true,
              },
              {
                key: "channel",
                header: "Channel",
                render: (send) => (send.channel === "email" ? "Email" : "Push"),
                sortValue: (send) => send.channel ?? "push",
                muted: true,
                nowrap: true,
              },
              {
                key: "at",
                header: "Sent",
                render: (send) => new Date(send.at).toLocaleString(),
                sortValue: (send) => send.at,
                muted: true,
                nowrap: true,
              },
              {
                key: "result",
                header: "Result",
                render: (send) => <Result send={send} />,
                align: "right",
                nowrap: true,
              },
            ]}
          />
        )}
        {log && log.sends.length === 0 && !error && (
          <p className="text-xs text-muted">
            {translate("admin.pushLogPanel.nothingHasBeenSentYetA")}
          </p>
        )}
        {!log && !error && <p className="text-xs text-muted">{translate("admin.pushLogPanel.reading")}</p>}
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <UIButton variant="secondary" size="sm" icon={<RefreshCw />} disabled={busy} onClick={() => void load()}>
          {translate("admin.pushLogPanel.refresh")}
        </UIButton>
        {more && (
          <UIButton variant="secondary" size="sm" disabled={busy} onClick={() => void older()}>
            {translate("admin.pushLogPanel.showOlder")}
          </UIButton>
        )}
      </div>
    </section>
  );
};
