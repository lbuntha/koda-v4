import React, { useCallback, useEffect, useState } from "react";
import { usePermissions, type ApiError } from "../../../lib/sync";
import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import { UIAvatar, UIBadge, UIButton, UIInput, UISelect, UISheet } from "../../ui";
import { Labelled, PlanForm, RoleForm, SuspendForm } from "./UserForms";
import { ChangeRows } from "./UserHistory";
import {
  ageOf, call, daysAgo, daysLeft, ENDS_SOON_DAYS, isStaff, nameOf, statusOf,
  type BulkReply, type Change, type Membership, type Person, type PersonDetail, type Plan, type Role,
} from "./usersApi";

type Form = "details" | "plan" | "role" | "suspend" | "delete" | null;
interface Impact { ownedFamilies: { familyName: string; learners: number; otherMembers: string[] }[] }

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className={themeSystem.card("default", "space-y-3 p-4")}>
    <h3 className="font-bold text-ink">{title}</h3>
    {children}
  </section>
);

const Line: React.FC<{ title: string; note?: React.ReactNode; alert?: boolean; children?: React.ReactNode }> = ({ title, note, alert, children }) => (
  <div className="flex min-h-11 items-center justify-between gap-3">
    <div className="min-w-0">
      <div className="break-words text-sm font-bold text-ink">{title}</div>
      {note && <div className={`text-sm ${alert ? "font-bold text-rose-700 dark:text-rose-300" : "text-muted"}`}>{note}</div>}
    </div>
    {children && <div className="shrink-0">{children}</div>}
  </div>
);

export interface UserPanelProps {
  id: string;
  roles: Role[];
  plans: Plan[];
  onClose: () => void;
  onOpen: (id: string) => void;
  /** Something changed: refresh the page, say so, and offer these rows back. */
  onChanged: (message: string, undoIds?: string[]) => void;
  onUndo: (ids: string[]) => Promise<void>;
  /** Rises when something outside the panel changed this person. */
  version: number;
}

/** Everything about one person, and everything an admin can do for them. */
export const UserPanel: React.FC<UserPanelProps> = ({ id, roles, plans, onClose, onOpen, onChanged, onUndo, version }) => {
  const { t } = useT();
  const { can } = usePermissions();
  const mayOperate = can("system:write");
  const [detail, setDetail] = useState<PersonDetail | null>(null);
  const [form, setForm] = useState<Form>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState({ displayName: "", email: "" });
  const [impact, setImpact] = useState<Impact | null>(null);
  const [typed, setTyped] = useState("");

  const load = useCallback(async () => {
    try {
      setDetail(await call<PersonDetail>(`/admin/users/${id}`));
    } catch (e) {
      setError((e as ApiError).message);
    }
  }, [id]);
  useEffect(() => void load(), [load, version]);

  const show = (next: Form) => { setForm(next); setError(null); setTyped(""); setImpact(null); };

  const run = async (work: () => Promise<{ message: string; undoIds?: string[] }>) => {
    setBusy(true);
    setError(null);
    try {
      const { message, undoIds } = await work();
      setForm(null);
      onChanged(message, undoIds);
    } catch (e) {
      setError((e as ApiError).message);
    }
    setBusy(false);
  };

  const person = detail?.user;
  const title = person ? nameOf(person) : t("admin.users.loading");

  const patch = (body: Partial<Person> & { reason?: string }, message: string) =>
    run(async () => ({ message, undoIds: (await call<Person>(`/admin/users/${id}`, { method: "PATCH", body })).undoIds }));
  const email = (path: string, message: string) =>
    run(async () => {
      if (!(await call<{ sent: boolean }>(`/admin/users/${id}/${path}`, { method: "POST" })).sent) throw new Error(t("admin.users.notSent"));
      return { message };
    });
  const givePlan = (planId: string, months: number) =>
    run(async () => {
      const reply = await call<BulkReply>("/admin/users/bulk", { method: "POST", body: { userIds: [id], action: "plan", planId, months } });
      const refused = reply.results.find((one) => !one.ok);
      if (refused) throw new Error(refused.error ?? "");
      return { message: t("admin.users.done.plan", { count: 1 }), undoIds: reply.undoIds };
    });
  const askDelete = async () => {
    show("delete");
    try {
      const reply = await call<{ users: Impact[] }>("/admin/cleanup/users/preview", { method: "POST", body: { userIds: [id] } });
      setImpact(reply.users[0] ?? { ownedFamilies: [] });
    } catch (e) {
      setError((e as ApiError).message);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const reply = await call<BulkReply & { results: { deleted: boolean; error: string | null }[] }>("/admin/cleanup/users/delete", { method: "POST", body: { userIds: [id] } });
      if (!reply.results[0]?.deleted) throw new Error(reply.results[0]?.error ?? "");
      onClose();
      onChanged(t("admin.users.done.deleted", { name: title }));
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };

  const planNote = (family: Membership) =>
    !family.live ? t("admin.users.freePlan") : family.endsAt ? t("admin.users.endsIn", { count: daysLeft(family.endsAt) }) : t("admin.users.noEnd");

  const body = (user: Person, { children, otherParents, history }: PersonDetail) => {
    const active = user.status === "active";
    const family = user.memberships[0];
    return (
      <div className="space-y-4">
        {user.memberships.map((one) => (
          <Section key={one.familyId} title={one.familyName || t("admin.users.family")}>
            {!children.some((child) => child.familyId === one.familyId) && <p className="text-sm text-muted">{t("admin.users.noChildren")}</p>}
            {children.filter((child) => child.familyId === one.familyId).map((child) => {
              const age = ageOf(child);
              return (
                <Line key={child.id} title={child.name} note={age === null ? undefined : t("admin.users.age", { age })}>
                  <span className="text-sm text-muted">{child.lastPlayedAt ? t("admin.users.played", { when: daysAgo(t, child.lastPlayedAt) }) : t("admin.users.neverPlayed")}</span>
                </Line>
              );
            })}
            {otherParents.filter((other) => other.familyId === one.familyId).map((other) => (
              <Line key={other.id} title={other.name} note={t(`admin.users.familyRole.${other.role}`)}>
                <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => onOpen(other.id)}>{t("admin.users.open")}</UIButton>
              </Line>
            ))}
            {one.role === "parent" || one.role === "caregiver" ? (
              <Labelled label={t("admin.users.theirPlace")}>
                <UISelect value={one.role} disabled={busy} onChange={(e) => {
                  const role = e.target.value;
                  void run(async () => {
                    await call(`/admin/users/${id}/memberships/${one.familyId}`, { method: "PATCH", body: { role } });
                    return { message: t("admin.users.done.saved") };
                  });
                }}>
                  {(["parent", "caregiver"] as const).map((role) => <option key={role} value={role}>{t(`admin.users.familyRole.${role}`)}</option>)}
                </UISelect>
              </Labelled>
            ) : null}
          </Section>
        ))}

        {family && (
          <Section title={t("admin.users.plan")}>
            <Line title={family.planName} note={planNote(family)} alert={Boolean(family.endsAt && daysLeft(family.endsAt) <= ENDS_SOON_DAYS)}>
              {mayOperate && form !== "plan" && plans.length > 0 && <UIButton size="sm" variant="secondary" onClick={() => show("plan")}>{t("admin.users.changePlan")}</UIButton>}
            </Line>
            {form === "plan" && <PlanForm plans={plans} busy={busy} onCancel={() => show(null)} onGive={(planId, months) => void givePlan(planId, months)} />}
          </Section>
        )}

        <Section title={t("admin.users.signIn")}>
          <Line title={user.email} note={t("admin.users.nameAndEmail")}>
            {form !== "details" && <UIButton size="sm" variant="secondary" onClick={() => { setDraft({ displayName: user.displayName ?? "", email: user.email }); show("details"); }}>{t("admin.users.edit")}</UIButton>}
          </Line>
          {form === "details" && (
            <form className="space-y-3 rounded-2xl bg-surface-muted p-4" onSubmit={(e) => { e.preventDefault(); void patch(draft, t("admin.users.done.saved")); }}>
              <Labelled label={t("admin.users.name")}><UIInput maxLength={80} value={draft.displayName} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} /></Labelled>
              <Labelled label={t("admin.users.email")}><UIInput type="email" required value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Labelled>
              <div className="flex flex-wrap gap-2">
                <UIButton size="sm" type="submit" isLoading={busy}>{t("admin.users.save")}</UIButton>
                <UIButton size="sm" type="button" variant="secondary" onClick={() => show(null)}>{t("common.cancel")}</UIButton>
              </div>
            </form>
          )}
          <Line title={t(user.emailConfirmed ? "admin.users.confirmed" : "admin.users.status.unconfirmed")} note={t(user.emailConfirmed ? "admin.users.confirmedNote" : "admin.users.unconfirmedNote")}>
            {!user.emailConfirmed && active && <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => void email("confirm-link", t("admin.users.done.confirm", { count: 1 }))}>{t("admin.users.sendAgain")}</UIButton>}
          </Line>
          <Line title={t("admin.users.forgot")} note={t("admin.users.forgotNote")}>
            {active && <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => void email("password-link", t("admin.users.done.password", { email: user.email }))}>{t("admin.users.sendLink")}</UIButton>}
          </Line>
          <Line title={user.activeSessionCount ? t("admin.users.devices", { count: user.activeSessionCount }) : t("admin.users.noDevices")} note={t(user.notifiedBrowserCount ? "admin.users.notifyOn" : "admin.users.notifyOff")}>
            {user.activeSessionCount > 0 && !user.isYou && (
              <UIButton size="sm" variant="secondary" disabled={busy} onClick={() => void run(async () => {
                await call(`/admin/users/${id}/sign-out`, { method: "POST" });
                return { message: t("admin.users.done.signedOut") };
              })}>{t("admin.users.signOut")}</UIButton>
            )}
          </Line>
        </Section>

        <Section title={t("admin.users.staffRole")}>
          <Line title={isStaff(user) ? roles.find((one) => one.id === user.platformRole)?.name ?? user.platformRole : t("admin.users.noRole")} note={family ? t("admin.users.staffRoleNote") : undefined}>
            {form !== "role" && active && <UIButton size="sm" variant="secondary" onClick={() => show("role")}>{t(isStaff(user) ? "admin.users.change" : "admin.users.giveRole")}</UIButton>}
          </Line>
          {form === "role" && <RoleForm roles={roles} value={user.platformRole} canBeNone={Boolean(family)} busy={busy} onCancel={() => show(null)} onSave={(platformRole) => void patch({ platformRole }, t("admin.users.done.role"))} />}
        </Section>

        {user.isYou ? <p className="px-1 text-sm text-muted">{t("admin.users.yourself")}</p> : (
          <Section title={t("admin.users.stop")}>
            <Line title={t(active ? "admin.users.suspend" : "admin.users.status.suspended")} note={t(active ? "admin.users.suspendNote" : "admin.users.suspendedNote")}>
              {active
                ? form !== "suspend" && <UIButton size="sm" variant="secondary" onClick={() => show("suspend")}>{t("admin.users.suspend")}</UIButton>
                : <UIButton size="sm" isLoading={busy} onClick={() => void patch({ status: "active" }, t("admin.users.done.letBack"))}>{t("admin.users.letBack")}</UIButton>}
            </Line>
            {form === "suspend" && <SuspendForm busy={busy} onCancel={() => show(null)} onSuspend={(reason) => void patch({ status: "suspended", reason }, t("admin.users.done.suspend", { count: 1 }))} />}
            {mayOperate && (
              <Line title={t("admin.users.delete")} note={t("admin.users.deleteNote")}>
                {form !== "delete" && <UIButton size="sm" variant="danger" onClick={() => void askDelete()}>{t("admin.users.delete")}</UIButton>}
              </Line>
            )}
            {form === "delete" && (
              <div className="space-y-3 rounded-2xl bg-surface-muted p-4">
                {!impact ? !error && <p className="text-sm text-muted">{t("admin.users.loading")}</p> : (
                  <>
                    <p className="text-sm font-bold text-ink">{t("admin.users.cannotUndo")}</p>
                    {impact.ownedFamilies.map((owned) => (
                      <div key={owned.familyName} className="space-y-1 text-sm text-body">
                        <p>{t("admin.users.deletesFamily", { family: owned.familyName, count: owned.learners })}</p>
                        {owned.otherMembers.length > 0 && <p>{t("admin.users.deletesOthers", { people: owned.otherMembers.join(", ") })}</p>}
                      </div>
                    ))}
                    <Labelled label={t("admin.users.typeDelete", { word: "DELETE" })}><UIInput value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} /></Labelled>
                  </>
                )}
                <div className="flex flex-wrap gap-2">
                  <UIButton size="sm" variant="danger" isLoading={busy} disabled={!impact || typed.trim() !== "DELETE"} onClick={() => void remove()}>{t("admin.users.deleteForGood")}</UIButton>
                  <UIButton size="sm" variant="secondary" onClick={() => show(null)}>{t("common.cancel")}</UIButton>
                </div>
              </div>
            )}
          </Section>
        )}

        <section className="space-y-2">
          <h3 className="px-1 font-bold text-ink">{t("admin.users.history")}</h3>
          {history.length ? <ChangeRows changes={history} roles={roles} busy={busy} onUndo={(change: Change) => void onUndo([change.id])} /> : <p className="px-1 text-sm text-muted">{t("admin.history.none")}</p>}
        </section>
      </div>
    );
  };

  const status = person && statusOf(person);
  return (
    <UISheet label={title} onClose={onClose} header={
      <div className="flex items-center gap-3">
        {person && <UIAvatar name={title} seed={person.avatarSeed} size="md" decorative />}
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-bold text-ink">{title}</h2>
          {person && (
            <p className="text-sm text-muted">
              {person.createdAt && t("admin.users.joined", { when: daysAgo(t, person.createdAt) })}
              {" · "}{person.lastActiveAt ? t("admin.users.active", { when: daysAgo(t, person.lastActiveAt) }) : t("admin.users.neverActive")}
            </p>
          )}
        </div>
        {status && <UIBadge variant={status.tone}>{t(`admin.users.status.${status.key}`)}</UIBadge>}
      </div>
    }>
      {error && <p role="alert" className={themeSystem.flash("error", "mb-4")}>{error}</p>}
      {person && detail ? body(person, detail) : !error && <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("admin.users.loading")} />}
    </UISheet>
  );
};
