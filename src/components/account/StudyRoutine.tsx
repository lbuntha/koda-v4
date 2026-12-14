import type { StudyDay, AllowedHours, ChildSettings } from "../../lib/childSettings";
import { playSound } from "../../utils/audio";
import { themeSystem } from "../../lib/themeSystem";
import { UIToggle, UIToggleRow, UIArtIcon } from "../ui";
import { translate, useT } from "../../lib/i18n";
import { LearningPreferences } from "./LearningPreferences";
import { Row, Choices } from "./SettingControls";
import { useFreePlanMinutes, hourLabel, hourAllowed } from "../../lib/sessionTime";

/** The caps a parent actually picks. The store still accepts anything sane. */
const CAP_CHOICES: (number | null)[] = [null, 5, 10, 15, 20, 30, 45, 60];

/** The window a parent starts from when they first switch hours on. */
const DEFAULT_HOURS: AllowedHours = { from: 7, to: 20 };

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/**
 * Every hour but one.
 *
 * The one is the other end of the window. `clampHours` refuses `from === to` and
 * returns `null` for it, so a parent who picked "7 AM until 7 AM" would not get
 * a zero-length window — they would get the whole setting switched back off on
 * save, with nothing saying why. Cheaper to make it unpickable.
 */
const hoursExcept = (taken: number): number[] => HOURS.filter((hour) => hour !== taken);

/**
 * What the window a parent has picked will actually mean, in a sentence.
 *
 * Two independent dropdowns can express a window that wraps midnight, and a
 * parent who set "8 PM" and "7 AM" meaning bedtime has in fact opened the night.
 * Rather than forbid it — some households do play in the evening — the screen
 * reads the setting back, so a wrapped window is something a parent sees here
 * instead of something a child discovers.
 */
const hoursSummary = (hours: AllowedHours, who: string): string => {
  const from = hourLabel(hours.from);
  const to = hourLabel(hours.to);
  return translate(hours.from < hours.to ? "childSettings.hours.window" : "childSettings.hours.overnight", {
    who,
    from,
    to,
  });
};

type RoutineProps = {
  value: ChildSettings;
  onChange(patch: Partial<ChildSettings>): void;
  who: string;
};

export function LearningSetup({ showGrade, ...props }: RoutineProps & { showGrade?: boolean }) {
  const { t } = useT();
  return (
    <details className={themeSystem.card("default") + " mt-4 p-4"}>
      <summary className="cursor-pointer font-semibold text-ink">{t("routine.setup")}</summary>
      <div className="mt-4 space-y-4">
        <LearningPreferences showGrade={showGrade} value={props.value} onChange={props.onChange} />
        <StudyRoutine {...props} />
      </div>
    </details>
  );
}

export function StudyRoutine({ value, onChange, who }: RoutineProps) {
  const { t } = useT();
  const { sessionMinutes, allowedHours, reminderHour, weekend } = value;
  return (
    <div className="space-y-3">
      <UIToggleRow
        title={t("routine.appTime")}
        description={t("routine.appHint")}
        checked={Boolean(value.countAppTime)}
        onChange={() => onChange({ countAppTime: !value.countAppTime })}
      />
      <DayFields
        title={t(weekend ? "routine.weekdays" : "routine.everyDay")}
        who={who}
        value={value}
        onChange={onChange}
      />
      <UIToggleRow
        title={t("routine.custom")}
        checked={Boolean(weekend)}
        onChange={() => onChange({ weekend: weekend ? undefined : { sessionMinutes, allowedHours, reminderHour } })}
      />
      {weekend && (
        <DayFields
          title={t("routine.weekend")}
          who={who}
          value={weekend}
          onChange={(patch) => onChange({ weekend: { ...weekend, ...patch } })}
        />
      )}
    </div>
  );
}

function DayFields({
  title,
  who,
  value,
  onChange,
}: {
  title: string;
  who: string;
  value: StudyDay;
  onChange(patch: Partial<StudyDay>): void;
}) {
  const { t } = useT();
  /*
   * On the Free plan the daily minutes are Koda's, not the family's to raise:
   * the row shows them, locked, instead of the choices. A paid plan gets the
   * choices back at once.
   */
  const freeMinutes = useFreePlanMinutes();
  const reminderOutside =
    value.reminderHour != null && !hourAllowed(value.allowedHours, value.reminderHour);

  return (
    <fieldset className="space-y-3">
      <legend className="koda-admin-card-title text-ink">{title}</legend>
      <Row
        stacked
        icon={<UIArtIcon id="kit-timer" className="h-6 w-6" />}
        tint="text-indigo-500"
        title={t("childSettings.playTime.title")}
        hint={t("childSettings.playTime.hint")}
      >
        {freeMinutes !== null ? (
          <div className="rounded-2xl bg-surface-muted p-3" data-testid="free-plan-time">
            <p className="text-sm font-black text-ink">
              {t("childSettings.playTime.freeLocked", { count: freeMinutes })}
            </p>
            <p className="mt-1 text-xs text-muted">{t("childSettings.playTime.freeHint")}</p>
          </div>
        ) : (
          <Choices
            ariaLabel={t("childSettings.playTime.aria")}
            /* A cap that is not one of the presets — set on another device, or
             from an older document — joins the row rather than leaving nothing
             selected, so opening this screen cannot silently change it. */
            options={
              CAP_CHOICES.includes(value.sessionMinutes)
                ? CAP_CHOICES
                : [...CAP_CHOICES, value.sessionMinutes].sort((a, b) => (a ?? -1) - (b ?? -1))
            }
            value={value.sessionMinutes}
            keyOf={(minutes) => String(minutes)}
            labelOf={(minutes) =>
              minutes === null
                ? t("childSettings.playTime.noLimit")
                : t("childSettings.playTime.minutes", { count: minutes })
            }
            onSelect={(sessionMinutes) => onChange({ sessionMinutes })}
          />
        )}
        {freeMinutes === null && value.sessionMinutes !== null && (
          <p className="text-xs text-muted">{t("childSettings.playTime.finish")}</p>
        )}
      </Row>

      {/*
       * When, as against how long. Directly under the cap because a parent
       * reading one is usually deciding the other, and the two together are the
       * whole of "how much Koda".
       */}
      <Row
        stacked
        icon={<UIArtIcon id="kit-hours" className="h-6 w-6" />}
        tint="text-purple-500"
        title={t("childSettings.hours.title")}
        hint={t("childSettings.hours.hint")}
      >
        <div className="flex flex-wrap items-center gap-2">
          <UIToggle
            checked={value.allowedHours !== null}
            onChange={() => {
              playSound("pop");
              onChange({ allowedHours: value.allowedHours ? null : DEFAULT_HOURS });
            }}
            label={t("childSettings.hours.limit")}
          />
          {value.allowedHours && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-muted">
                {t("childSettings.hours.from")}
                <select
                  aria-label={t("childSettings.hours.opensAt")}
                  className={themeSystem.field("sm")}
                  value={value.allowedHours.from}
                  onChange={(event) =>
                    onChange({
                      allowedHours: {
                        ...(value.allowedHours ?? DEFAULT_HOURS),
                        from: Number(event.target.value),
                      },
                    })
                  }
                >
                  {hoursExcept(value.allowedHours.to).map((hour) => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-muted">
                {t("childSettings.hours.until")}
                <select
                  aria-label={t("childSettings.hours.shutsAt")}
                  className={themeSystem.field("sm")}
                  value={value.allowedHours.to}
                  onChange={(event) =>
                    onChange({
                      allowedHours: {
                        ...(value.allowedHours ?? DEFAULT_HOURS),
                        to: Number(event.target.value),
                      },
                    })
                  }
                >
                  {hoursExcept(value.allowedHours.from).map((hour) => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
        <p className="text-xs text-muted">
          {value.allowedHours ? hoursSummary(value.allowedHours, who) : t("childSettings.hours.allDay")}
        </p>
      </Row>

      <label className="block space-y-1">
        <span className="koda-admin-label text-ink">{t("routine.reminder")}</span>
        <select
          className={themeSystem.field("sm", "w-full")}
          value={value.reminderHour === null ? "off" : (value.reminderHour ?? "default")}
          onChange={(e) => {
            const hour = e.target.value;
            onChange({ reminderHour: hour === "default" ? undefined : hour === "off" ? null : Number(hour) });
          }}
        >
          <option value="default">{t("routine.account")}</option>
          <option value="off">{t("routine.off")}</option>
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {hourLabel(hour)}
            </option>
          ))}
        </select>
        <span className="block text-xs text-muted">{t("routine.reminderHint")}</span>
        {reminderOutside && (
          <span role="status" className="block text-sm text-rose-600">
            {t("routine.outside")}
          </span>
        )}
      </label>
    </fieldset>
  );
}
