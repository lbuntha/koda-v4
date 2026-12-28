import { gradeName } from "../../lib/gradeName";
import { suggestedLearningGrade, type LearningGrade } from "../../curriculum";
import { readLearningGrade, saveLearningGrade } from "../../lib/learningGrade";
import { LearningGradeField } from "../learn/LearningGradeField";
import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";

import { ApiError, accessToken, request, usePermissions, useSession } from "../../lib/sync";
import { DAILY_GOAL_DEFAULT, DailyGoalAPI } from "../../lib/dailyGoal";
import { CHILD_SETTINGS_DEFAULTS, ChildSettingsAPI, type ChildSettings } from "../../lib/childSettings";
import { familyChanged, subscribeFamilyChanged } from "../../lib/childrenOverview";
import { Billing } from "../../lib/billing";
import { childLimitText, useBilling } from "../../lib/useBilling";
import { DailyGoalField } from "./DailyGoalField";
import { ChildCard, scheduleLines } from "./ChildCard";
import { ChildSettingsFields, type ChildSettingsPart } from "./ChildSettingsFields";
import { FamilyPinCard } from "./FamilyPinCard";
import { ageFromBirthYear } from "../../skills/viewer";
import { themeSystem } from "../../lib/themeSystem";
import { UIBadge, UIButton, UIDialog, UIModal, UIPageHeader, UIQrCode, UIArtIcon, UITabs } from "../ui";
import { ChildReportPage } from "./ChildReportPage";
import { NoAccess } from "./NoAccess";
import { useFreePlanMinutes } from "../../lib/sessionTime";
import { formatDate as formatInLanguage, useT } from "../../lib/i18n";

interface Learner {
  id: string;
  displayName: string;
  avatarSeed: string;
  birthYear: number | null;
  createdAt: string;
  hasActiveCode: boolean;
}

interface JoinCodeResult {
  learner: Learner;
  code: string;
  expiresAt: string;
}

const field =
  themeSystem.field("lg", "w-full");

/**
 * Whether the draft is actually different from what is stored.
 *
 * Per key and by *value*. The reference comparison this replaced was correct
 * only while every setting was a primitive: `allowedHours` is an object, and two
 * reads of one stored window are two different objects, so `!==` on it was
 * always true — every Save would write and re-sync a document nobody had
 * touched, which is exactly what this guard exists to prevent.
 */
const settingsDiffer = (draft: ChildSettings, saved: ChildSettings): boolean =>
  (Object.keys(draft) as (keyof ChildSettings)[]).some((key) => {
    const mine = draft[key];
    const theirs = saved[key];
    // Only the object-valued fields need the deeper look; `null` against an
    // object still falls to the cheap comparison and reads as a change.
    return mine && theirs && typeof mine === "object" && typeof theirs === "object"
      ? JSON.stringify(mine) !== JSON.stringify(theirs)
      : mine !== theirs;
  });

/** The settings form, one short page at a time: who the child is, then how Koda treats them. */
type SettingsTab = "profile" | ChildSettingsPart;
const SETTINGS_TABS: readonly SettingsTab[] = ["profile", "learning", "time", "more"];

/** Something to open for one child as the page arrives. */
export interface ChildTask {
  kind: "settings" | "device";
  learnerId: string;
}

export interface LearnersPageProps {
  /**
   * Which child's record to show instead of the list, if any.
   *
   * Controlled from outside rather than held here, because two screens open it
   * — this page's own cards, and a child on the Profile page — and two sources
   * of truth for "which child am I looking at" is how the back button starts
   * lying about where it goes.
   */
  reportFor?: string | null;
  /** Open a child's record, or close it with `null`. */
  onOpenReport?: (learnerId: string | null) => void;
  onAddChild?: () => void;
  task?: ChildTask | null;
  onTaskOpened?: () => void;
}

export const LearnersPage: React.FC<LearnersPageProps> = ({ reportFor = null, onOpenReport, onAddChild, task, onTaskOpened }) => {
  useSyncExternalStore(DailyGoalAPI.subscribe, DailyGoalAPI.version);
  const plan = useBilling();
  const { t, tNodes } = useT();
  useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  const planMinutes = useFreePlanMinutes();
  const { can } = usePermissions();
  const session = useSession();
  const canRead = can("learner:read");
  const canCreate = can("learner:create");
  const canUpdate = can("learner:update");
  const canDelete = can("learner:delete");
  const canReadRecord = can("learner_data:read");
  const canSwitch = canRead && !session?.learnerId;
  const [learners, setLearners] = useState<Learner[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Learner | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
  const [gradeDraft, setGradeDraft] = useState<LearningGrade | null>(null);
  const [gradeEdited, setGradeEdited] = useState(false);
  // Held as a draft rather than saved on each tap: this control sits in a form
  // with a Cancel button, and a goal that had already been written would make
  // that button a lie.
  const [goalDraft, setGoalDraft] = useState(DAILY_GOAL_DEFAULT);
  // Held as a draft for the same reason, and written in the same gesture: these
  // are rules about a child, and half-applying them on Cancel would leave a
  // parent believing they had set something they had not.
  const [settingsDraft, setSettingsDraft] = useState<ChildSettings>(CHILD_SETTINGS_DEFAULTS);
  const [codeResult, setCodeResult] = useState<JoinCodeResult | null>(null);
  const [deleting, setDeleting] = useState<Learner | null>(null);
  const [copied, setCopied] = useState(false);
  // Two conditions that mean different things: the right to add a child, and
  // whether the plan has room for another. The server checks both — this only
  // decides what the button says.
  const atLimit = learners.length >= plan.learnerLimit;

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    setError(null);
    try {
      const token = await accessToken();
      const response = await request<{ learners: Learner[] }>("/learners", { token });
      setLearners(response.learners);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
    return subscribeFamilyChanged(() => void load());
  }, [load]);

  const issueCode = async (learner: Learner) => {
    setBusy(`code:${learner.id}`);
    setError(null);
    try {
      const token = await accessToken();
      const code = await request<JoinCodeResult>(`/learners/${learner.id}/join-code`, {
        method: "POST",
        token,
      });
      setLearners((current) => current.map((item) => item.id === learner.id ? code.learner : item));
      setCodeResult(code);
      setCopied(false);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const saveLearner = async () => {
    if (!editing || !editing.displayName.trim()) return;
    setBusy(`edit:${editing.id}`);
    try {
      const token = await accessToken();
      const updated = await request<Learner>(`/learners/${editing.id}`, {
        method: "PATCH",
        token,
        body: { displayName: editing.displayName.trim(), birthYear: editing.birthYear },
      });
      // The name is the server's record; the goal and the rules are synced
      // documents of their own, so they are written here rather than in the
      // same request.
      if (gradeEdited) saveLearningGrade(editing.id, gradeDraft);
      if (goalDraft !== DailyGoalAPI.for(editing.id)) DailyGoalAPI.set(editing.id, goalDraft);
      const saved = ChildSettingsAPI.for(editing.id);
      if (settingsDiffer(settingsDraft, saved)) ChildSettingsAPI.set(editing.id, settingsDraft);
      setLearners((current) => current.map((item) => item.id === updated.id ? updated : item));
      setEditing(null);
      setNotice(t("children.notice.updated"));
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const deleteLearner = async (learner: Learner) => {
    setBusy(`delete:${learner.id}`);
    setError(null);
    setNotice(null);
    try {
      const token = await accessToken();
      await request(`/learners/${learner.id}`, { method: "DELETE", token });
      setLearners((current) => current.filter((item) => item.id !== learner.id));
      setNotice(t("children.notice.removed", { name: learner.displayName }));
      /* Home's cards, and the room on the plan, which adding a child asks about. */
      familyChanged();
      await Billing.refresh();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  const edit = (learner: Learner) => {
    setGoalDraft(DailyGoalAPI.for(learner.id));
    setSettingsDraft(ChildSettingsAPI.for(learner.id));
    setGradeDraft(readLearningGrade(learner.id));
    setGradeEdited(false);
    setSettingsTab("profile");
    setEditing({ ...learner });
  };

  /* Tapped on Home: open it here as soon as the child is on the list, once. */
  useEffect(() => {
    const learner = task && learners.find((item) => item.id === task.learnerId);
    if (!learner) return;
    onTaskOpened?.();
    if (task.kind === "device") void issueCode(learner);
    else if (canUpdate) edit(learner);
  }, [task, learners]);

  const copyCode = async () => {
    if (!codeResult) return;
    await navigator.clipboard?.writeText(codeResult.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  /** "Grade 2 · Born 2019", from whatever the parent has told us. */
  const about = (learner: Learner): string => {
    const grade = readLearningGrade(learner.id) ?? ChildSettingsAPI.for(learner.id).schoolGrade;
    return [
      grade === undefined ? "" : gradeName(t, grade),
      learner.birthYear ? t("children.born", { year: String(learner.birthYear) }) : "",
    ].filter(Boolean).join(" · ");
  };
  const withLearner = (action: (learner: Learner) => void) => (id: string) => {
    const learner = learners.find((item) => item.id === id);
    if (learner) action(learner);
  };

  if (!canRead) {
    return <NoAccess title={t("profile.children.title")} permission="learner:read" what={t("children.noAccess")} />;
  }

  const showing = reportFor ? learners.find((item) => item.id === reportFor) : undefined;
  if (showing) {
    return (
      <ChildReportPage
        learnerId={showing.id}
        key={showing.id}
        learnerName={showing.displayName}
        birthYear={showing.birthYear}
        avatarSeed={showing.avatarSeed}
        onBack={() => onOpenReport?.(null)}
      />
    );
  }

  return (
    <div className="min-h-full bg-white dark:bg-canvas">
      <div className="mx-auto max-w-5xl space-y-4">
        <UIPageHeader title={t("profile.children.title")} subtitle={t("children.subtitle")} />

        {error && <p className={themeSystem.flash("error")}>{error}</p>}
        {notice && <p className={themeSystem.flash("success")}>{notice}</p>}

        {loading ? <div className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-muted dark:bg-surface">{t("profile.children.loading")}</div> : learners.length === 0 ? <section className={themeSystem.card("default", "p-6 text-center")}><UIArtIcon id="menu-children" className="mx-auto block h-14 w-14" /><h2 className="mt-3 text-lg font-semibold text-ink">{t("profile.children.none")}</h2><p className="mx-auto mt-1 max-w-md text-sm text-muted">{t("children.noneNote")}</p>{canCreate && <UIButton className="mt-4" icon={<Plus />} onClick={onAddChild}>{t("children.add")}</UIButton>}</section> : (
          <ul className="grid gap-4 md:grid-cols-2">
            {learners.map((learner) => (
              <ChildCard
                key={learner.id}
                child={learner}
                note={about(learner)}
                tag={learner.hasActiveCode && <UIBadge variant="info">{t("children.codeActive")}</UIBadge>}
                canPlay={canSwitch}
                busy={busy === `code:${learner.id}`}
                onReport={canReadRecord ? (id) => onOpenReport?.(id) : undefined}
                onSettings={canUpdate ? withLearner(edit) : undefined}
                onDevice={withLearner((item) => void issueCode(item))}
              >
                <p>{t("children.goalRounds", { count: DailyGoalAPI.for(learner.id) })}</p>
                {scheduleLines(ChildSettingsAPI.for(learner.id), planMinutes).map((line) => <p key={line} className="text-balance text-xs text-muted">{line}</p>)}
              </ChildCard>
            ))}
            {canCreate && (
              <li className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-5 text-center">
                <UIButton variant="secondary" icon={<Plus />} onClick={onAddChild}>{t("children.add")}</UIButton>
                {/* Why "Add child" will show the plans instead. */}
                {atLimit && <p className="max-w-xs text-balance text-xs text-muted">{childLimitText(plan)}</p>}
              </li>
            )}
          </ul>
        )}

        <FamilyPinCard />
      </div>

      <UIModal isOpen={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.displayName || t("children.edit")} footer={<><UIButton variant="secondary" onClick={() => setEditing(null)}>{t("common.cancel")}</UIButton><UIButton variant="primary" isLoading={Boolean(editing && busy === `edit:${editing.id}`)} onClick={() => void saveLearner()}>{t("children.save")}</UIButton></>}>
        {editing && (
          <div className="space-y-4">
            <UITabs
              label={t("children.edit")}
              items={SETTINGS_TABS.map((id) => ({ id, label: t(`children.tabs.${id}`) }))}
              value={settingsTab}
              onChange={setSettingsTab}
            />
            {settingsTab === "profile" ? (
              <>
                <label className="block space-y-1.5">
                  <span className="koda-admin-label text-ink">{t("children.name")}</span>
                  <input className={field} value={editing.displayName} onChange={(event) => setEditing({ ...editing, displayName: event.target.value })} />
                </label>
                <LearningGradeField
                  grade={gradeDraft}
                  labelClassName="koda-admin-label text-ink"
                  suggestedGrade={suggestedLearningGrade(editing.birthYear)}
                  onChange={(grade) => {
                    setGradeDraft(grade);
                    setGradeEdited(true);
                  }}
                />
                <label className="block space-y-1.5">
                  <span className="koda-admin-label text-ink">{t("children.birthYear")} <span className="font-normal text-muted">({t("common.optional").toLocaleLowerCase()})</span></span>
                  <input className={field} type="number" value={editing.birthYear ?? ""} onChange={(event) => setEditing({ ...editing, birthYear: event.target.value ? Number(event.target.value) : null })} />
                </label>
                {/* Last, away from everyday choices: it is rare, and it is asked about again. */}
                {canDelete && (
                  <div className="border-t border-line pt-4">
                    <UIButton
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 />}
                      className="text-rose-700 dark:text-rose-300"
                      onClick={() => { setDeleting(editing); setEditing(null); }}
                    >
                      {t("children.remove")}
                    </UIButton>
                  </div>
                )}
              </>
            ) : (
              <>
                {settingsTab === "learning" && (
                  <DailyGoalField
                    label={t("home.dailyGoal")}
                    hint={t("children.goalHint", { name: editing.displayName || t("children.thisChild") })}
                    value={goalDraft}
                    onChange={setGoalDraft}
                  />
                )}
                <ChildSettingsFields
                  part={settingsTab}
                  value={settingsDraft}
                  onChange={(patch) => setSettingsDraft((current) => ({ ...current, ...patch }))}
                  childName={editing.displayName}
                  /* From the draft, so a birth year just typed already moves the starting lesson. */
                  childAge={editing.birthYear ? ageFromBirthYear(editing.birthYear) : null}
                />
              </>
            )}
          </div>
        )}
      </UIModal>

      <UIModal isOpen={Boolean(codeResult)} onClose={() => setCodeResult(null)} title={t("profile.device.modalTitle", { name: codeResult?.learner.displayName ?? t("account.role.child") })} tone="plain" footer={<UIButton variant="primary" onClick={() => setCodeResult(null)}>{t("skillCard.done")}</UIButton>}>
        {codeResult && <div className="flex flex-col items-center gap-5 text-center"><p className="text-sm text-muted">{tNodes("profile.device.howTo", { childCode: <strong>{t("account.childCode")}</strong> })}</p><UIQrCode value={`${window.location.origin}/?join=${codeResult.code}`} size={180} label={t("setup.code.qrLabel", { name: codeResult.learner.displayName })} /><div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50 px-4 py-5 dark:border-indigo-800 dark:bg-indigo-950/40"><div className="font-mono text-3xl font-bold tracking-[0.3em] text-indigo-800 dark:text-indigo-200">{codeResult.code}</div><p className="mt-2 text-xs text-indigo-700 dark:text-indigo-300">{t("profile.device.expires", { time: formatInLanguage(codeResult.expiresAt, { hour: "numeric", minute: "2-digit" }) })}</p></div><UIButton variant="secondary" icon={copied ? <Check /> : <Copy />} onClick={() => void copyCode()}>{copied ? t("profile.device.copied") : t("profile.device.copy")}</UIButton><p className="text-xs text-muted">{t("profile.device.private")}</p></div>}
      </UIModal>

      {/* Removing a child takes their profile and their devices with it, so it is confirmed. */}
      <UIDialog isOpen={Boolean(deleting)} onClose={() => setDeleting(null)} title={t("children.removeTitle")} description={t("children.removeBody", { name: deleting?.displayName ?? t("children.thisChildCap") })} confirmText={t("children.remove")} variant="danger" onConfirm={() => { if (deleting) void deleteLearner(deleting); }} />
    </div>
  );
};
