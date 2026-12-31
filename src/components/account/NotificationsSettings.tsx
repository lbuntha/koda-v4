import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { ChildSettingsAPI, studyDay } from "../../lib/childSettings";
import { useT } from "../../lib/i18n";
import {
  disableNotifications,
  enableNotifications,
  notificationsAreOn,
  notifyChoices,
  pushSupport,
  savedChoices,
  setNotificationSchedule,
  setNotifyChoices,
  testMyOwnDevices,
  type NotifyChoices,
  type NotifyChoicesPatch,
  type ReportEvery,
} from "../../lib/push";
import { hourAllowed, hourLabel } from "../../lib/sessionTime";
import { themeSystem } from "../../lib/themeSystem";
import { useFamilyLearners, type FamilyLearner } from "../../lib/useFamilyLearners";
import { UIArtIcon, UILinkButton, UIToggle } from "../ui";
import { Chips, GROUP_ART, HourSelect, HourStepper, MessageCard, weekday } from "./notify/parts";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Notifications, from a parent's side: where they arrive, and four messages.
 *
 * The browser asks for permission once and a refusal is permanent, so this is
 * the only place in Koda that raises that question, on a tap on "Phone", and
 * never in a child's session. The last answer from the server is kept on the
 * device, so the page draws at once and without internet.
 */
export const NotificationsSettings: React.FC = () => {
  const { t } = useT();
  const [support, setSupport] = useState(() => pushSupport());
  /* Separate from permission: a browser keeps that for good, and only this
     says whether Koda still uses it. */
  const [phone, setPhone] = useState(() => notificationsAreOn());
  const [choices, setChoices] = useState<NotifyChoices | null>(() => savedChoices());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [quietOpen, setQuietOpen] = useState(false);
  const { learners } = useFamilyLearners();

  const load = useCallback(async () => {
    try {
      setChoices(await notifyChoices());
    } catch {
      // The saved answer stays on screen.
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!choices) return null;

  const save = async (patch: NotifyChoicesPatch) => {
    // Moved first, then confirmed: a switch that waits for the internet feels broken.
    const before = choices;
    setChoices({ ...choices, ...patch });
    setNote(null);
    try {
      setChoices(await setNotifyChoices(patch));
      return true;
    } catch {
      setChoices(before);
      setNote(t("notify.notSaved"));
      return false;
    }
  };

  const saveQuiet = async (patch: { quietFrom?: number; quietTo?: number }) => {
    const before = choices;
    setChoices({ ...choices, ...patch });
    setNote(null);
    try {
      await setNotificationSchedule(patch);
      await load();
    } catch {
      setChoices(before);
      setNote(t("notify.notSaved"));
    }
  };

  const flipPhone = async () => {
    setBusy(true);
    setNote(null);
    if (phone) {
      await disableNotifications();
    } else {
      const result = await enableNotifications();
      if (result.state === "unavailable") {
        setNote(result.detail ? `${t("notify.phoneFailed")} (${result.detail})` : t("notify.phoneFailed"));
      }
    }
    setSupport(pushSupport());
    setPhone(notificationsAreOn());
    setBusy(false);
  };

  const test = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { sent } = await testMyOwnDevices();
      setNote(t(sent > 0 ? "notify.testSent" : "notify.testNone"));
    } catch {
      setNote(t("notify.testNone"));
    }
    setBusy(false);
  };

  const canPhone = choices.pushEnabled && (support.state === "askable" || support.state === "granted");
  const phoneNote = !choices.pushEnabled || canPhone ? null
    : support.state === "needs-install" ? t("notify.needsInstall")
    : support.state === "denied" ? t("notify.blocked")
    : null;
  const canEmail = choices.emailEnabled && choices.emailVerified;
  const emailOn = canEmail && choices.email;
  const places = [
    ...(canPhone ? [{ id: "phone" as const, label: t("notify.phone") }] : []),
    ...(canEmail ? [{ id: "email" as const, label: t("notify.email") }] : []),
  ];
  if (!places.length && !phoneNote && !choices.emailEnabled) return null;
  const nowhere = !(phone && canPhone) && !emailOn;

  const only = learners.length === 1 ? learners[0].displayName : null;
  const reportNote =
    choices.report === "day" ? t("notify.reportDay", { time: hourLabel(choices.dailyHour) })
    : choices.report === "week" ? t("notify.reportWeek", { day: weekday(t, choices.reportDay), time: hourLabel(choices.reportHour) })
    : t("notify.off");

  return (
    <section aria-labelledby="notify-title">
      <h2 id="notify-title" className={themeSystem.list.groupLabel}>{t("notify.title")}</h2>
      <div className="space-y-3">
        {places.length > 0 && (
          <Chips
            many
            label={t("notify.where")}
            disabled={busy}
            options={places}
            value={[...(phone && canPhone ? ["phone" as const] : []), ...(emailOn ? ["email" as const] : [])]}
            onPick={(place) => void (place === "phone" ? flipPhone() : save({ email: !choices.email }))}
          />
        )}
        {phoneNote && <p className="px-1 text-sm text-body">{phoneNote}</p>}
        {choices.emailEnabled && !choices.emailVerified && (
          <p className="px-1 text-sm text-body">{t("notify.verify", { email: choices.emailAddress ?? "" })}</p>
        )}
        {nowhere && places.length > 0 && <p className="px-1 text-sm font-bold text-ink">{t("notify.nowhere")}</p>}
        {note && <p role="status" className="px-1 text-sm font-bold text-ink">{note}</p>}

        {choices.reminder !== null && learners.length > 0 && (
          <ReminderCard choices={choices} learners={learners} onAccount={(reminder) => save({ reminder })} />
        )}

        {choices.report !== null && (
          <MessageCard art={GROUP_ART.report} title={t("notify.report")} note={reportNote}>
            <Chips<ReportEvery>
              label={t("notify.howOften")}
              options={(["day", "week", "off"] as const).map((id) => ({ id, label: t(`notify.every.${id}`) }))}
              value={[choices.report]}
              onPick={(report) => void save({ report })}
            />
          </MessageCard>
        )}

        {choices.needs !== null && learners.length > 0 && (
          <MessageCard
            art={GROUP_ART.needs}
            title={only ? t("notify.needsOne", { name: only }) : t("notify.needs")}
            note={t("notify.needsNote")}
            control={<UIToggle checked={choices.needs} onChange={() => void save({ needs: !choices.needs })} label={only ? t("notify.needsOne", { name: only }) : t("notify.needs")} />}
          />
        )}

        {choices.news !== null && (
          <MessageCard
            art={GROUP_ART.news}
            title={t("notify.news")}
            note={t("notify.newsNote")}
            control={<UIToggle checked={choices.news} onChange={() => void save({ news: !choices.news })} label={t("notify.news")} />}
          />
        )}

        <div className="flex items-center gap-3 px-1">
          <UIArtIcon id="kit-shield" className="h-8 w-8 shrink-0" />
          <div className="min-w-0 flex-1 text-sm leading-snug">
            <p className="font-bold text-ink">
              {choices.quietFrom === choices.quietTo
                ? t("notify.noQuiet")
                : t("notify.quiet", { from: hourLabel(choices.quietFrom), to: hourLabel(choices.quietTo) })}
            </p>
            <p className="text-body">{t("notify.safety")}</p>
          </div>
          <UILinkButton className="min-h-12 px-2" aria-expanded={quietOpen} onClick={() => setQuietOpen(!quietOpen)}>
            {t(quietOpen ? "notify.done" : "notify.change")}
          </UILinkButton>
        </div>
        {quietOpen && (
          <div className="flex gap-3 rounded-3xl border border-line bg-surface p-4">
            <HourSelect label={t("notify.quietFrom")} value={choices.quietFrom} onChange={(quietFrom) => void saveQuiet({ quietFrom })} />
            <HourSelect label={t("notify.quietTo")} value={choices.quietTo} onChange={(quietTo) => void saveQuiet({ quietTo })} />
          </div>
        )}
        {phone && canPhone && (
          <UILinkButton className="min-h-12 px-1" disabled={busy} onClick={() => void test()}>{t("notify.test")}</UILinkButton>
        )}
      </div>
    </section>
  );
};

/** The study reminder: each child's own days and hour, kept with that child's settings. */
function ReminderCard({ choices, learners, onAccount }: {
  choices: NotifyChoices;
  learners: FamilyLearner[];
  onAccount(on: boolean): Promise<boolean>;
}) {
  const { t } = useT();
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version, ChildSettingsAPI.version);
  const [chosen, setChosen] = useState("");
  const child = learners.find((row) => row.id === chosen) ?? learners[0];
  const settings = ChildSettingsAPI.for(child.id);
  const isOn = (id: string) => Boolean(choices.reminder) && ChildSettingsAPI.for(id).reminderHour !== null;
  const on = isOn(child.id);
  const hour = settings.reminderHour ?? choices.reminderHour;
  const days = settings.reminderDays ?? ALL_DAYS;

  /* A family with its own weekend rules keeps them; only the reminder is the same all week. */
  const set = (id: string, reminderHour: number | null) => {
    const { weekend } = ChildSettingsAPI.for(id);
    ChildSettingsAPI.set(id, { reminderHour, ...(weekend ? { weekend: { ...weekend, reminderHour } } : {}) });
  };

  const flip = async () => {
    const others = learners.filter((row) => row.id !== child.id && isOn(row.id));
    if (on) {
      if (others.length > 0 || (await onAccount(false))) set(child.id, null);
      return;
    }
    if (!choices.reminder && !(await onAccount(true))) return;
    // The first reminder is for this child only: the others keep theirs off.
    if (!choices.reminder) learners.filter((row) => row.id !== child.id).forEach((row) => set(row.id, null));
    set(child.id, hour);
  };

  const flipDay = (day: number) => {
    const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
    if (next.length > 0) ChildSettingsAPI.set(child.id, { reminderDays: next });
  };

  const daysNote =
    days.length === 7 ? t("notify.everyDay")
    : days.length === 5 && !days.includes(5) && !days.includes(6) ? t("notify.schoolDays")
    : t("notify.daysAWeek", { count: days.length });
  // Checked for the days it comes on: a weekend can have its own hours.
  const outside = days.some((day) => !hourAllowed(studyDay(settings, new Date(2024, 0, 1 + day)).allowedHours, hour));

  return (
    <MessageCard
      art={GROUP_ART.reminder}
      title={t("notify.reminder")}
      note={on ? t("notify.reminderNote", { days: daysNote, time: hourLabel(hour) }) : t("notify.off")}
      control={<UIToggle checked={on} onChange={() => void flip()} label={t("notify.reminder")} />}
    >
      {learners.length > 1 && (
        <Chips<string>
          label={t("notify.whichChild")}
          className="flex-wrap [&>button]:basis-24"
          options={learners.map((row) => ({ id: row.id, label: row.displayName }))}
          value={[child.id]}
          onPick={setChosen}
        />
      )}
      {on && (
        <>
          <Chips
            many
            label={t("notify.studyDays")}
            className="!gap-1 [&>button]:px-0"
            options={ALL_DAYS.map((day) => ({ id: day, label: t(`notify.dayShort.${day}`), name: weekday(t, day) }))}
            value={days}
            onPick={flipDay}
          />
          <HourStepper hour={hour} onChange={(next) => set(child.id, next)} />
          <p role={outside ? "status" : undefined} className={`text-sm ${outside ? "font-bold text-rose-700 dark:text-rose-300" : "text-body"}`}>
            {outside ? t("notify.outside", { name: child.displayName }) : t("notify.skipped", { name: child.displayName })}
          </p>
        </>
      )}
    </MessageCard>
  );
}
