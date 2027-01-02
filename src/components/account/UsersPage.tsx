import React, { useCallback, useEffect, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { usePermissions, type ApiError } from "../../lib/sync";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIBadge, UIButton, UIFloatingBar, UIInput, UIModal, UIPagination, UISearchInput, UISelect, UITabs, UIUndoToast } from "../ui";
import { NoAccess } from "./NoAccess";
import { Labelled, PlanForm, SuspendForm } from "./users/UserForms";
import { UserHistory } from "./users/UserHistory";
import { UserPanel } from "./users/UserPanel";
import {
  ageOf, call, daysAgo, daysLeft, ENDS_SOON_DAYS, isStaff, matchOf, nameOf, statusOf,
  type BulkReply, type Group, type Need, type Overview, type PeoplePage, type Person, type Plan, type Role, type Sort,
} from "./users/usersApi";

/**
 * Everyone who signs in to Koda: find a person by themselves, their child or
 * their family, open them to see and do everything, or tick several at once.
 */

type Tab = Group | "history";
const NEEDS: Need[] = ["unconfirmed", "quiet", "ending", "suspended"];
const SORTS: Sort[] = ["newest", "active", "quiet", "name"];
const PAGE_SIZE = 20;
const COLS = "grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 px-3 lg:grid-cols-[2.75rem_minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_9rem] lg:px-4";

interface Filter { query: string; need: Need | null; plan: string; sort: Sort }
const START: Filter = { query: "", need: null, plan: "", sort: "newest" };

export const UsersPage: React.FC = () => {
  const { t } = useT();
  const { can } = usePermissions();
  const allowed = can("user:manage");
  const mayOperate = can("system:write");
  const [tab, setTab] = useState<Tab>("families");
  const [filter, setFilter] = useState<Filter>(START);
  const [page, setPage] = useState(1);
  const [people, setPeople] = useState<PeoplePage | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [picked, setPicked] = useState<Map<string, Person>>(new Map());
  const [open, setOpen] = useState<string | null>(null);
  const [ask, setAsk] = useState<"plan" | "suspend" | "add" | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; undoIds?: string[] } | null>(null);
  /** Rises with every change, so each list on the page reads again. */
  const [version, setVersion] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    if (!allowed || tab === "history") return;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), sort: filter.sort });
    const query = filter.query.trim();
    if (query) params.set("q", query);
    // Words typed on the first tab look through everyone, staff too.
    if (!query || tab === "staff") params.set("group", tab);
    if (tab === "families") {
      if (filter.need) { params.set("need", filter.need); params.set("group", tab); }
      if (filter.plan) params.set("plan", filter.plan);
    }
    try {
      const found = await call<PeoplePage>(`/admin/users?${params}`, { signal });
      if (signal.aborted) return;
      setPeople(found);
      setError(null);
      // The last person on the last page may just have left the list.
      if (found.page > found.pages) setPage(found.pages);
    } catch (e) {
      if (!signal.aborted) setError((e as ApiError).message);
    }
    if (!signal.aborted) setLoading(false);
  }, [allowed, filter, page, tab]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void load(controller.signal), filter.query ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [load, filter.query, version]);

  useEffect(() => {
    if (allowed) call<Overview>("/admin/users/overview").then(setOverview, () => { /* the lists work without their totals */ });
  }, [allowed, version]);

  useEffect(() => {
    if (!allowed) return;
    call<{ roles: Role[] }>("/admin/roles").then((reply) => setRoles(reply.roles), () => { /* ids are shown instead of names */ });
    call<{ plans: Plan[] }>("/billing/plans").then((reply) => setPlans(reply.plans), () => { /* only giving a plan needs them */ });
  }, [allowed]);

  if (!allowed) return <NoAccess title={t("nav.users")} permission="user:manage" what={t("admin.users.onlyAdmins")} />;

  const change = (next: Partial<Filter>) => { setFilter((now) => ({ ...now, ...next })); setPage(1); setPicked(new Map()); };
  const showTab = (next: Tab) => { setTab(next); setPeople(null); change({ ...START, sort: filter.sort }); };
  const changed = (message: string, undoIds?: string[]) => { setToast({ message, undoIds }); setVersion((n) => n + 1); };

  const undo = async (ids: string[]) => {
    setBusy(true);
    try {
      const reply = await call<BulkReply>("/admin/users/history/undo", { method: "POST", body: { ids } });
      const refused = reply.results.filter((one) => !one.ok);
      changed(refused.length ? refused[0].error ?? "" : t("admin.users.done.undone"));
    } catch (e) {
      setToast({ message: (e as ApiError).message });
    }
    setBusy(false);
  };

  const bulk = async (action: "plan" | "suspend" | "confirm", extra: object = {}) => {
    setBusy(true);
    try {
      const reply = await call<BulkReply>("/admin/users/bulk", { method: "POST", body: { userIds: [...picked.keys()], action, ...extra } });
      const done = reply.results.filter((one) => one.ok).length;
      const refused = reply.results.find((one) => !one.ok);
      const said = done ? t(`admin.users.done.${action}`, { count: done }) : "";
      changed([said, refused && t("admin.users.done.refused", { count: reply.results.length - done, why: refused.error ?? "" })].filter(Boolean).join(" "), reply.undoIds);
      setPicked(new Map());
    } catch (e) {
      setToast({ message: (e as ApiError).message });
    }
    setAsk(null);
    setBusy(false);
  };

  const rows = people?.users ?? [];
  const choosable = rows.filter((one) => !one.isYou);
  const allPicked = choosable.length > 0 && choosable.every((one) => picked.has(one.id));
  const pick = (list: Person[], on: boolean) => setPicked((now) => {
    const next = new Map(now);
    for (const one of list) { if (on) next.set(one.id, one); else next.delete(one.id); }
    return next;
  });
  const filtered = Boolean(filter.query || filter.need || filter.plan);
  const roleName = (id: string) => roles.find((one) => one.id === id)?.name ?? id;
  const staffTab = tab === "staff";

  const row = (person: Person) => {
    const name = nameOf(person);
    const match = matchOf(person, filter.query);
    const status = statusOf(person);
    const family = person.memberships[0];
    const children = person.children.map((child) => [child.name, ageOf(child)].filter((part) => part !== null).join(" ")).join(", ");
    const about = staffTab ? roles.find((one) => one.id === person.platformRole)?.description ?? "" : children || t("admin.users.noChildren");
    const soon = family?.live && family.endsAt && daysLeft(family.endsAt) <= ENDS_SOON_DAYS;
    return (
      <li key={person.id} className={`${COLS} relative border-b border-line py-2 last:border-0 ${picked.has(person.id) ? "bg-indigo-50 dark:bg-indigo-950/40" : "hover:bg-surface-muted"}`}>
        <label className="relative z-10 flex h-11 w-11 items-center justify-center">
          <input type="checkbox" className="size-5 accent-indigo-600" checked={picked.has(person.id)} disabled={person.isYou} aria-label={t("admin.skillBoard.select", { name })} onChange={(e) => pick([person], e.target.checked)} />
        </label>
        <button type="button" onClick={() => setOpen(person.id)} className="flex min-h-12 min-w-0 items-center gap-3 text-left after:absolute after:inset-0 after:left-14 focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-indigo-500">
          <UIAvatar name={name} seed={person.avatarSeed} size="sm" decorative />
          <span className="min-w-0">
            <span className="block truncate font-bold text-ink">{name}{person.isYou && ` (${t("admin.users.you")})`}</span>
            <span className="block truncate text-sm text-muted">{person.email}</span>
            {match && <span className="block text-sm font-bold text-indigo-700 dark:text-indigo-300">{match === "other" ? t("admin.users.match.other") : t(`admin.users.match.${match.kind}`, { name: match.name })}</span>}
            {!match && <span className="block truncate text-sm text-body lg:hidden">{about}</span>}
            {status.key !== "active" && <UIBadge variant={status.tone} className="mt-1 lg:!hidden">{t(`admin.users.status.${status.key}`)}</UIBadge>}
          </span>
        </button>
        <span className="hidden min-w-0 text-sm text-body lg:block">{about}</span>
        <span className="hidden min-w-0 text-sm text-body lg:block">
          {staffTab || (isStaff(person) && !family) ? roleName(person.platformRole) : family?.planName ?? "–"}
          {!staffTab && family?.live && <span className={`block ${soon ? "font-bold text-rose-700 dark:text-rose-300" : "text-muted"}`}>{family.endsAt ? t("admin.users.endsIn", { count: daysLeft(family.endsAt) }) : t("admin.users.noEnd")}</span>}
        </span>
        <span className="hidden text-sm text-body first-letter:uppercase lg:block">{person.lastActiveAt ? daysAgo(t, person.lastActiveAt) : t("admin.users.never")}</span>
        <span className="hidden lg:block"><UIBadge variant={status.tone}>{t(`admin.users.status.${status.key}`)}</UIBadge></span>
      </li>
    );
  };

  const needCards = (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {NEEDS.map((need) => (
        <button key={need} type="button" aria-pressed={filter.need === need} onClick={() => change({ need: filter.need === need ? null : need })}
          className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${filter.need === need ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-line bg-surface hover:border-indigo-400"}`}>
          <span className="text-2xl font-extrabold tabular-nums text-ink">{overview?.needs[need] ?? "–"}</span>
          <span className="font-bold text-ink">{t(`admin.users.need.${need}`)}</span>
          <span className="text-sm text-muted">{t(`admin.users.needNote.${need}`)}</span>
        </button>
      ))}
    </div>
  );

  const list = (
    <>
      {tab === "families" && needCards}
      <div className="flex flex-wrap items-center gap-2">
        {tab === "families" && plans.length > 0 && (
          <UISelect aria-label={t("admin.users.plan")} value={filter.plan} onChange={(e) => change({ plan: e.target.value })} className="!w-auto max-w-full text-sm font-bold">
            <option value="">{t("admin.users.allPlans")}</option>
            {plans.map((plan) => <option key={plan.planId} value={plan.planId}>{plan.name}</option>)}
          </UISelect>
        )}
        <UISelect aria-label={t("admin.skillBoard.sortLabel")} value={filter.sort} onChange={(e) => change({ sort: e.target.value as Sort })} className="!w-auto max-w-full text-sm font-bold">
          {SORTS.map((sort) => <option key={sort} value={sort}>{t(`admin.users.sort.${sort}`)}</option>)}
        </UISelect>
        {filtered && <UIButton size="sm" variant="ghost" onClick={() => change({ ...START, sort: filter.sort })}>{t("admin.skillBoard.clear")}</UIButton>}
      </div>
      {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
      {!people && !error && <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("admin.users.loading")} />}
      {people && rows.length === 0 && (
        <div className={themeSystem.card("default", "space-y-3 p-10 text-center")}>
          <p className="font-bold text-ink">{t("admin.users.nobody")}</p>
          {filter.query && <p className="text-sm text-muted">{t("admin.users.nobodyHelp")}</p>}
        </div>
      )}
      {rows.length > 0 && (
        <div aria-busy={loading} className={themeSystem.card("default", `overflow-hidden transition-opacity ${loading ? "opacity-60" : ""}`)}>
          <div className={`${COLS} min-h-11 border-b border-line bg-surface-muted text-xs font-bold text-muted`}>
            <label className="flex h-11 w-11 items-center justify-center">
              <input type="checkbox" className="size-5 accent-indigo-600" checked={allPicked} aria-label={t("admin.users.selectPage")} onChange={(e) => pick(choosable, e.target.checked)} />
            </label>
            <span>{t("admin.users.person")}</span>
            <span className="hidden lg:block">{t(staffTab ? "admin.users.canDo" : "admin.users.children")}</span>
            <span className="hidden lg:block">{t(staffTab ? "admin.users.role" : "admin.users.plan")}</span>
            <span className="hidden lg:block">{t("admin.users.lastActive")}</span>
            <span className="hidden lg:block">{t("admin.users.statusLabel")}</span>
          </div>
          <ul>{rows.map(row)}</ul>
        </div>
      )}
      {people && people.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-muted">{t("admin.users.range", { from: (people.page - 1) * PAGE_SIZE + 1, to: Math.min(people.page * PAGE_SIZE, people.total), total: people.total })}</span>
          <UIPagination page={people.page} pages={people.pages} disabled={loading} onPage={(next) => { setPage(next); top.current?.scrollIntoView({ block: "start" }); }} />
        </div>
      )}
    </>
  );

  const pickedFamilies = [...picked.values()].some((one) => one.memberships.length > 0);
  const pickedUnconfirmed = [...picked.values()].some((one) => !one.emailConfirmed);

  return (
    <div className={`min-h-full bg-canvas p-4 md:p-8 ${picked.size ? "pb-40" : ""}`}>
      <div className="mx-auto max-w-[80rem] space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="koda-admin-page-title">{t("nav.users")}</h1>
            <p className="mt-1 min-h-5 text-sm text-muted">{overview && t("admin.users.totals", { parents: overview.parents, children: overview.children, staff: overview.staff })}</p>
          </div>
          <UIButton icon={<UserPlus />} onClick={() => setAsk("add")}>{t("admin.users.addStaff")}</UIButton>
        </header>
        <div ref={top} className="scroll-mt-24 space-y-3">
          {tab !== "history" && <UISearchInput label={t("admin.users.search")} value={filter.query} maxLength={100} onChange={(e) => change({ query: e.target.value })} />}
          <UITabs<Tab> label={t("nav.users")} value={tab} onChange={showTab} items={[
            { id: "families", label: t("admin.users.families"), count: overview?.parents },
            { id: "staff", label: t("admin.users.staff"), count: overview?.staff },
            { id: "history", label: t("admin.users.history") },
          ]} />
        </div>
        {tab === "history" ? <UserHistory roles={roles} busy={busy} version={version} onUndo={(one) => void undo([one.id])} /> : list}
      </div>

      {picked.size > 0 && !ask && !open && !toast && (
        <UIFloatingBar label={t("admin.users.withSelected")}>
          <span>{t("admin.skillBoard.selected", { count: picked.size })}</span>
          {mayOperate && pickedFamilies && plans.length > 0 && <UIButton size="sm" onClick={() => setAsk("plan")}>{t("admin.users.giveAPlan")}</UIButton>}
          {pickedUnconfirmed && <UIButton size="sm" variant="secondary" isLoading={busy} onClick={() => void bulk("confirm")}>{t("admin.users.sendConfirm")}</UIButton>}
          <UIButton size="sm" variant="secondary" onClick={() => setAsk("suspend")}>{t("admin.users.suspend")}</UIButton>
          <UIButton size="sm" variant="ghost" onClick={() => setPicked(new Map())}>{t("common.cancel")}</UIButton>
        </UIFloatingBar>
      )}

      {(ask === "plan" || ask === "suspend") && (
        <UIModal isOpen onClose={() => setAsk(null)} title={t("admin.skillBoard.selected", { count: picked.size })}>
          <p className="mb-4 max-h-28 overflow-y-auto text-sm font-bold text-ink">{[...picked.values()].map(nameOf).join(", ")}</p>
          {ask === "plan"
            ? <PlanForm plans={plans} busy={busy} onCancel={() => setAsk(null)} onGive={(planId, months) => void bulk("plan", { planId, months })} />
            : <SuspendForm busy={busy} onCancel={() => setAsk(null)} onSuspend={(reason) => void bulk("suspend", { reason })} />}
        </UIModal>
      )}
      {ask === "add" && <AddStaff roles={roles} onClose={() => setAsk(null)} onAdded={(message) => { setAsk(null); changed(message); showTab("staff"); }} />}
      {open && <UserPanel key={open} id={open} roles={roles} plans={plans} version={version} onClose={() => setOpen(null)} onOpen={setOpen} onChanged={changed} onUndo={undo} />}
      {toast && <UIUndoToast message={toast.message} actionLabel={t("admin.history.undo")} onDone={() => setToast(null)}
        onAction={toast.undoIds?.length ? () => { const ids = toast.undoIds!; setToast(null); void undo(ids); } : undefined} />}
    </div>
  );
};

/** Parents make their own account, so this is only for the team. They choose their own password. */
const AddStaff: React.FC<{ roles: Role[]; onClose: () => void; onAdded: (message: string) => void }> = ({ roles, onClose, onAdded }) => {
  const { t } = useT();
  const [form, setForm] = useState({ displayName: "", email: "", platformRole: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = roles.find((one) => one.id === form.platformRole);
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const made = await call<Person>("/admin/users", { method: "POST", body: form });
      onAdded(t(made.inviteSent ? "admin.users.done.invited" : "admin.users.done.inviteNotSent", { email: form.email }));
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };
  return (
    <UIModal isOpen onClose={onClose} title={t("admin.users.addStaff")} footer={<>
      <UIButton size="sm" variant="secondary" onClick={onClose}>{t("common.cancel")}</UIButton>
      <UIButton size="sm" type="submit" form="add-staff" isLoading={busy}>{t("admin.users.invite")}</UIButton>
    </>}>
      <form id="add-staff" className="space-y-4" onSubmit={(e) => void send(e)}>
        <p className="text-sm text-body">{t("admin.users.addStaffHelp")}</p>
        {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
        <Labelled label={t("admin.users.name")}><UIInput required maxLength={80} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></Labelled>
        <Labelled label={t("admin.users.email")}><UIInput required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Labelled>
        <Labelled label={t("admin.users.role")}>
          <UISelect required value={form.platformRole} onChange={(e) => setForm({ ...form, platformRole: e.target.value })}>
            <option value="">{t("admin.users.chooseRole")}</option>
            {roles.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
          </UISelect>
        </Labelled>
        {chosen?.description && <p className="text-sm text-muted">{chosen.description}</p>}
      </form>
    </UIModal>
  );
};
