import React, { useState } from "react";
import { LineChart, SlidersHorizontal, Smartphone } from "lucide-react";

import type { ChildSettings, StudyDay } from "../../lib/childSettings";
import { translate, useT } from "../../lib/i18n";
import { effectiveCap, hourLabel } from "../../lib/sessionTime";
import { SessionAPI } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIButton } from "../ui";

function scheduleLine(day: StudyDay, planMinutes: number | null, label: string) {
  const { cap } = effectiveCap(day.sessionMinutes, planMinutes);
  const parts = [label, cap === null
    ? translate("childSettings.playTime.noLimit")
    : translate("childSettings.playTime.minutes", { count: cap })];
  if (day.allowedHours) {
    parts.push(`${hourLabel(day.allowedHours.from)}–${hourLabel(day.allowedHours.to)}`);
  }
  if (day.reminderHour != null) {
    parts.push(translate("routine.reminderAt", { time: hourLabel(day.reminderHour) }));
  }
  // Keep a clock reading together, even when the schedule wraps on a phone.
  return parts.join(" · ").replace(/(\d) (AM|PM)\b/g, "$1\u00a0$2");
}

/** When and how long this child may play, one line per kind of day. Nothing when no rule is set. */
export function scheduleLines(rules: ChildSettings, planMinutes: number | null): string[] {
  const lines: string[] = [];
  if (rules.weekend || rules.allowedHours || rules.sessionMinutes || rules.reminderHour != null || planMinutes) {
    lines.push(scheduleLine(rules, planMinutes, translate(rules.weekend ? "routine.weekdays" : "routine.everyDay")));
  }
  if (rules.weekend) lines.push(scheduleLine(rules.weekend, planMinutes, translate("routine.weekend")));
  return lines;
}

export interface ChildCardProps {
  child: { id: string; displayName: string; avatarSeed: string };
  /** The quiet line under the name. */
  note?: React.ReactNode;
  /** A small mark on the right of the name. */
  tag?: React.ReactNode;
  /** What this page has to say about the child, between the name and the buttons. */
  children?: React.ReactNode;
  /** Offer to hand this device to the child. */
  canPlay?: boolean;
  onReport?: (learnerId: string) => void;
  onSettings?: (learnerId: string) => void;
  /** A code for the child's own phone or tablet. */
  onDevice?: (learnerId: string) => void;
  /** One of the three is on its way. */
  busy?: boolean;
}

/**
 * One child, as a parent sees them on Home and on Children: one big button that
 * hands this device over, and the report, the settings and the child's own
 * device a tap away. An action with no handler is not drawn.
 */
export const ChildCard: React.FC<ChildCardProps> = ({ child, note, tag, children, canPlay = true, onReport, onSettings, onDevice, busy = false }) => {
  const { t } = useT();
  const [handing, setHanding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handOver = async () => {
    setHanding(true);
    setError(null);
    try {
      await SessionAPI.switchToChild(child.id, child.displayName);
    } catch (failure) {
      setError(failure instanceof Error && failure.message ? failure.message : t("account.error.offlineShort"));
    }
    setHanding(false);
  };

  const manage = [
    { key: "report", icon: <LineChart />, label: t("overview.report"), open: onReport },
    { key: "settings", icon: <SlidersHorizontal />, label: t("overview.settings"), open: onSettings },
    { key: "device", icon: <Smartphone />, label: t("overview.device"), open: onDevice },
  ].filter((action) => action.open);

  return (
    <li aria-label={child.displayName} className={themeSystem.card("default", "flex flex-col gap-4 p-4 sm:p-5")}>
      <div className="flex items-center gap-3">
        <UIAvatar name={child.displayName} seed={child.avatarSeed} size="md" decorative />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-xl font-black leading-tight text-ink">{child.displayName}</h3>
          {note && <p className="text-sm text-muted">{note}</p>}
        </div>
        {tag}
      </div>

      {children && <div className="space-y-1 text-sm leading-relaxed text-body">{children}</div>}

      <div className="mt-auto space-y-2">
        {/* The device is in the parent's hand: one tap and it is the child's. */}
        {canPlay && (
          <UIButton variant="primary" size="lg" className="w-full" isLoading={handing} onClick={() => void handOver()}>
            {t("overview.play", { name: child.displayName })}
          </UIButton>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{error}</p>}
        {manage.length > 0 && (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${manage.length}, minmax(0, 1fr))` }}>
            {manage.map(({ key, icon, label, open }) => (
              <button
                key={key}
                type="button"
                disabled={busy}
                onClick={() => open?.(child.id)}
                aria-label={`${child.displayName}: ${label}`}
                className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl bg-surface-muted px-1 py-2 text-center text-xs font-bold leading-tight text-ink transition hover:bg-violet-100 disabled:cursor-wait disabled:opacity-60 dark:hover:bg-violet-950/60 [&_svg]:size-5 [&_svg]:text-violet-700 dark:[&_svg]:text-violet-300"
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
};
