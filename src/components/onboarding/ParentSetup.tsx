/**
 * Parent setup: from a new account to a child playing.
 *
 *   1  Who is learning?   name and grade; the grade picks the lessons
 *   2  A parent PIN       once, on big keys (skippable; not asked when the family has one)
 *   ✓  It's their turn    hand this device over, or connect the child's own with a code
 *
 * Goals, time limits and study hours start at sensible values and live in the
 * child's settings; alerts are offered on the parent's own Home. Opens by
 * itself the first time a parent with no children arrives, and again from
 * every "Add a child" button.
 *
 * The network is needed here (a child is a server record, and so is their
 * code), so a failed call says "you're offline" in words rather than spinning.
 */

import React, { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, Share2, X } from "lucide-react";
import { ApiError, accessToken, request, SessionAPI, useSession } from "../../lib/sync";
import { familyChanged } from "../../lib/childrenOverview";
import { Billing } from "../../lib/billing";
import { childLimitText, useBilling } from "../../lib/useBilling";
import { FamilyPin, isWellFormed } from "../../lib/familyPin";
import { isLearningGrade } from "../../curriculum";
import { saveLearningGrade } from "../../lib/learningGrade";
import { CHILD_SETTINGS_DEFAULTS, ChildSettingsAPI } from "../../lib/childSettings";
import { GRADE_CHIPS } from "../../lib/ages";
import { gradeName } from "../../lib/grades";
import { themeSystem } from "../../lib/themeSystem";
import { formatDate, useT } from "../../lib/i18n";
import { playSound } from "../../utils/audio";
import { PinPad } from "../PinPad";
import { UIButton, UIGradeIcon, UIQrCode } from "../ui";
import { CityStage } from "./CityStage";

interface CreatedChild {
  id: string;
  name: string;
}

interface JoinCode {
  code: string;
  expiresAt: string;
}

type Step = "child" | "pin" | "ready" | "code";

/** Grade → age, by the rule the Studio uses: Grade 1 is six, Kindergarten five, Pre-K four. */
const ageForGrade = (grade: number) => grade + 5;

/** Most of Koda's children are in these; the older grades open on asking. */
const FIRST_GRADES_TO = 6;

/** The flag that stops the wizard opening by itself a second time. */
export const setupSeenKey = (userId: string) => `koda.parentSetup.seen.${userId}`;

export const markSetupSeen = (userId: string | null | undefined) => {
  if (!userId) return;
  try {
    localStorage.setItem(setupSeenKey(userId), "1");
  } catch {
    /* a convenience: without storage the wizard may offer itself again */
  }
};

export const ParentSetup: React.FC<{ onClose(): void; onOpenPlan?: () => void }> = ({ onClose, onOpenPlan }) => {
  const { t } = useT();
  const session = useSession();
  const [step, setStep] = useState<Step>("child");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<number | null>(null);
  const [allGrades, setAllGrades] = useState(false);
  const [child, setChild] = useState<CreatedChild | null>(null);
  const [code, setCode] = useState<JoinCode | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /*
   * Whether the plan has room for another child. The server is what refuses;
   * this only stops the wizard offering a step that would end in that refusal.
   */
  const plan = useBilling();
  const atLimit = plan.learnersUsed >= plan.learnerLimit;

  /* A plan bought, given or freed up since this device last asked. */
  useEffect(() => void Billing.refresh(), []);
  useEffect(() => markSetupSeen(session?.userId), [session?.userId]);

  // Escape closes, as every other sheet in the app does.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /** One thing at a time, with the button busy and any failure in words. */
  const attempt = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(
        typeof navigator !== "undefined" && navigator.onLine === false
          ? t("setup.offline")
          : (err as ApiError)?.message || t("setup.somethingWrong"),
      );
    } finally {
      setBusy(false);
    }
  };

  const createChild = () => {
    if (!name.trim() || grade === null) return;
    void attempt(async () => {
      const created = await request<{ id: string; displayName: string }>("/learners", {
        method: "POST",
        token: await accessToken(),
        body: { displayName: name.trim(), birthYear: new Date().getFullYear() - ageForGrade(grade) },
      });
      ChildSettingsAPI.set(created.id, { ...CHILD_SETTINGS_DEFAULTS, ...(grade >= 1 ? { schoolGrade: grade } : {}) });
      if (isLearningGrade(grade)) saveLearningGrade(created.id, grade);
      setChild({ id: created.id, name: created.displayName });
      familyChanged();
      const [hasPin] = await Promise.all([
        FamilyPin.isSet().catch(() => false),
        Billing.refresh().catch(() => undefined),
      ]);
      playSound("pop");
      setStep(hasPin ? "ready" : "pin");
    });
  };

  const savePin = () => attempt(async () => {
    await FamilyPin.set(pin);
    playSound("pop");
    setStep("ready");
  });

  const startHere = (who: CreatedChild) => attempt(async () => {
    await SessionAPI.switchToChild(who.id, who.name);
    onClose();
  });

  const connectOwnDevice = (who: CreatedChild) => attempt(async () => {
    setCode(await request<JoinCode>(`/learners/${who.id}/join-code`, { method: "POST", token: await accessToken() }));
    setStep("code");
  });

  const addAnother = () => {
    setName("");
    setGrade(null);
    setChild(null);
    setCode(null);
    setPin("");
    setError(null);
    setStep("child");
  };

  const afterwards = (
    <>
      {!atLimit && (
        <UIButton variant="ghost" className="w-full" onClick={addAnother}>
          {t("setup.done.another")}
        </UIButton>
      )}
      <UIButton variant="ghost" className="w-full" onClick={onClose}>
        {t("setup.done.dashboard")}
      </UIButton>
    </>
  );
  const problem = error && (
    <p role="alert" className={`mt-4 ${themeSystem.flash("error", "text-sm")}`}>
      {error}
    </p>
  );
  const dialog = {
    role: "dialog",
    "aria-modal": true,
    "aria-label": t("setup.title"),
    className: "fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-canvas animate-fadeIn",
  } as const;

  /* The hand-over is a moment, not a form: Koda is waiting in the city. */
  if (step === "ready" && child) return (
    <div {...dialog}>
      <CityStage panel className="!fixed" />
      <div className="relative mx-auto mt-auto w-full max-w-6xl p-3 sm:p-6 beside:my-auto short:py-2">
        <div className="koda-glass-strong mx-auto max-w-md rounded-[2rem] p-5 text-center beside:mx-0 beside:max-w-[42%] lg:beside:max-w-md lg:beside:p-8 short:!p-4">
          <h1 className="text-3xl font-black leading-tight !text-slate-900 short:text-2xl">{t("setup.ready.title", { name: child.name })}</h1>
          <p className="mt-1 text-base font-semibold text-slate-700">{t("setup.ready.body", { name: child.name })}</p>
          <div className="mt-4 flex flex-col gap-2 short:mt-2 short:gap-1">
            <UIButton variant="primary" size="lg" className="w-full" isLoading={busy} onClick={() => void startHere(child)}>
              {t("setup.ready.start")}
            </UIButton>
            <UIButton variant="secondary" className="w-full" disabled={busy} onClick={() => void connectOwnDevice(child)}>
              {t("setup.ready.own", { name: child.name })}
            </UIButton>
            {afterwards}
          </div>
          {problem}
        </div>
      </div>
    </div>
  );

  return (
    <div {...dialog}>
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 py-3 sm:px-6 sm:py-4 squat:py-1 short:py-0">
        {step === "code" ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep("ready");
            }}
            aria-label={t("setup.back")}
            className={cornerButton}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : <span />}
        <button type="button" onClick={onClose} aria-label={t("setup.later")} title={t("setup.later")} className={cornerButton}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-6 sm:px-6 sm:pb-10">
        {step === "child" && atLimit && (
          <Screen
            title={t("children.limitTitle")}
            body={childLimitText(plan)}
            action={
              plan.planId === "free" && onOpenPlan ? (
                <>
                  <UIButton variant="primary" size="lg" className="w-full" onClick={() => { onClose(); onOpenPlan(); }}>
                    {t("app.upgradePrompt.seePlans")}
                  </UIButton>
                  <UIButton variant="ghost" className="w-full" onClick={onClose}>
                    {t("app.upgradePrompt.notNow")}
                  </UIButton>
                </>
              ) : (
                <UIButton variant="primary" size="lg" className="w-full" onClick={onClose}>
                  {t("setup.done.dashboard")}
                </UIButton>
              )
            }
          />
        )}

        {step === "child" && !atLimit && (
          <Screen
            title={t("setup.child.title")}
            action={
              <UIButton
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={busy}
                disabled={!name.trim() || grade === null}
                onClick={createChild}
              >
                {t("setup.continue")}
              </UIButton>
            }
          >
            <label className="block">
              <span className="text-base font-bold text-ink">{t("setup.child.name")}</span>
              <input
                className={`${themeSystem.field("lg", "w-full")} mt-1.5`}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- the step starts with this field
                autoFocus
                value={name}
                maxLength={40}
                autoComplete="off"
                aria-describedby="setup-privacy"
                placeholder={t("setup.child.namePlaceholder")}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && createChild()}
              />
            </label>
            <p id="setup-privacy" className="mt-1.5 text-sm text-muted">{t("setup.child.privacy")}</p>

            <fieldset className="mt-6">
              <legend className="text-base font-bold text-ink">
                {name.trim() ? t("setup.child.gradeFor", { name: name.trim() }) : t("setup.child.grade")}
              </legend>
              <div className="mt-2 grid grid-cols-4 gap-2.5">
                {GRADE_CHIPS.filter((chip) => allGrades || chip.grade <= FIRST_GRADES_TO).map((chip) => (
                  <button
                    key={chip.grade}
                    type="button"
                    aria-pressed={grade === chip.grade}
                    aria-label={gradeName(t, chip.grade)}
                    onClick={() => {
                      setGrade(chip.grade);
                      playSound("pop");
                    }}
                    className={`flex h-20 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-xs font-bold transition ${
                      grade === chip.grade
                        ? "border-violet-600 bg-violet-600 text-white shadow-sm"
                        : "border-line bg-surface text-ink hover:border-violet-300"
                    }`}
                  >
                    <UIGradeIcon grade={chip.grade} className="size-11" />
                    {gradeName(t, chip.grade)}
                  </button>
                ))}
                {!allGrades && (
                  <button
                    type="button"
                    onClick={() => setAllGrades(true)}
                    className="h-20 cursor-pointer rounded-2xl text-sm font-bold text-violet-700 hover:bg-surface-muted dark:text-violet-300"
                  >
                    {t("setup.child.older")}
                  </button>
                )}
              </div>
            </fieldset>
          </Screen>
        )}

        {step === "pin" && child && (
          <Screen
            title={t("setup.pin.title")}
            body={t("setup.pin.body", { name: child.name })}
            action={
              <>
                <UIButton variant="primary" size="lg" className="w-full" isLoading={busy} disabled={!isWellFormed(pin)} onClick={() => void savePin()}>
                  {t("setup.pin.save")}
                </UIButton>
                <UIButton variant="ghost" className="w-full" disabled={busy} onClick={() => setStep("ready")}>
                  {t("setup.notNow")}
                </UIButton>
              </>
            }
          >
            <PinPad value={pin} onChange={setPin} disabled={busy} />
          </Screen>
        )}

        {step === "code" && code && child && <CodeScreen code={code} name={child.name} action={afterwards} />}

        {problem}
      </div>
    </div>
  );
};

const cornerButton =
  "grid h-11 w-11 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-surface-muted hover:text-ink";

/**
 * One step: a title, a sentence, the content, and the
 * buttons pinned to the bottom of a phone where a thumb is.
 */
const Screen: React.FC<{
  title: string;
  body?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, body, action, children }) => (
  <div className="flex flex-1 flex-col">
    <div className="pt-2 sm:pt-6 squat:pt-0 short:pt-0">
      <h1 className="text-2xl font-black leading-tight text-ink sm:text-3xl">{title}</h1>
      {body && <p className="mt-2 text-base text-muted">{body}</p>}
    </div>
    {children && <div className="mt-6 squat:mt-4 short:mt-3">{children}</div>}
    {action && <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-canvas pb-1 pt-4 sm:mt-8 short:mt-2 short:flex-row-reverse short:pt-2">{action}</div>}
  </div>
);

/** Their own device: the code as a QR, as text, and as a message to send. */
const CodeScreen: React.FC<{ code: JoinCode; name: string; action: React.ReactNode }> = ({ code, name, action }) => {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/?join=${code.code}`;
  const message = t("setup.code.message", { name, link, code: code.code });
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the code is on screen to read out instead */
    }
  };

  return (
    <Screen title={t("setup.code.title", { name })} body={t("setup.code.body", { name })} action={action}>
      <div className={`${themeSystem.card("default")} flex flex-col items-center gap-4 p-5 sm:p-6`}>
        <UIQrCode value={link} size={196} label={t("setup.code.qrLabel", { name })} />
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">{t("setup.code.orType")}</p>
          <p className="mt-1 font-mono text-3xl font-black tracking-[0.25em] text-ink">{code.code}</p>
          <p className="mt-1 text-xs text-muted">
            {t("profile.device.expires", { time: formatDate(code.expiresAt, { hour: "numeric", minute: "2-digit" }) })}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          {canShare && (
            <UIButton
              variant="secondary"
              icon={<Share2 />}
              onClick={() => void navigator.share({ text: message }).catch(() => undefined)}
            >
              {t("setup.code.share")}
            </UIButton>
          )}
          <UIButton
            variant="secondary"
            className={canShare ? "" : "col-span-2"}
            icon={copied ? <Check /> : <Copy />}
            onClick={() => void copy()}
          >
            {copied ? t("profile.device.copied") : t("profile.device.copy")}
          </UIButton>
        </div>
      </div>
    </Screen>
  );
};
