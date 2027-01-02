import React, { useCallback, useEffect, useState } from "react";
import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import type { ApiError } from "../../../lib/sync";
import { UIButton } from "../../ui";
import { call, type Change, type Role } from "./usersApi";

type T = ReturnType<typeof useT>["t"];

/** One change as a sentence, in the reader's language. */
export const changeText = (t: T, change: Change, roles: Role[]): string => {
  const role = (id: string | null) =>
    !id || id === "none" ? t("admin.users.noRole") : roles.find((one) => one.id === id)?.name ?? id;
  const person = change.person ?? t("admin.users.log.goneAccount");
  const family = change.family || change.person || t("admin.users.log.goneAccount");
  switch (change.action) {
    case "plan": {
      const said = t("admin.users.log.plan", { family, before: change.before ?? "", after: change.after ?? "" });
      const { months } = change.facts;
      return months === undefined ? said : `${said}, ${months ? t("admin.users.months", { count: months }) : t("admin.users.noEnd")}`;
    }
    case "role": return t("admin.users.log.role", { person, before: role(change.before), after: role(change.after) });
    case "movedToStaff": return t("admin.users.log.movedToStaff", { person, role: role(change.after) });
    case "invited": return t("admin.users.log.invited", { person, role: role(change.after) });
    case "status": return t(change.after === "suspended" ? "admin.users.log.suspended" : "admin.users.log.letBack", { person });
    case "deleted": return change.facts.children ? t("admin.users.log.deletedWithChildren", { count: change.facts.children }) : t("admin.users.log.deleted");
    case "details": case "familyRole": case "password": case "passwordLink": case "confirmLink": case "signedOut":
      return t(`admin.users.log.${change.action}`, { person });
    default: return change.action;
  }
};

export const ChangeRows: React.FC<{ changes: Change[]; roles: Role[]; busy: boolean; onUndo: (change: Change) => void }> = ({ changes, roles, busy, onUndo }) => {
  const { t, language } = useT();
  return (
    <div className={themeSystem.list.group}>
      {changes.map((change) => (
        <div key={change.id} className={themeSystem.list.row}>
          <div className="min-w-0 flex-1">
            {/* Said in full: a cut-off change is no record of it. */}
            <p className="break-words text-sm font-bold text-ink">{changeText(t, change, roles)}</p>
            {change.facts.reason && <p className="break-words text-sm text-body">{change.facts.reason}</p>}
            <p className={themeSystem.list.rowNote}>
              {change.by ?? t("admin.history.someone")} · {new Date(change.at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}
              {change.undone && ` · ${t("admin.users.log.undone")}`}
            </p>
          </div>
          {change.canUndo && (
            <UIButton variant="secondary" size="sm" className="shrink-0 whitespace-nowrap" disabled={busy} aria-label={t("admin.history.undoOne", { name: changeText(t, change, roles) })} onClick={() => onUndo(change)}>
              {t("admin.history.undo")}
            </UIButton>
          )}
        </div>
      ))}
    </div>
  );
};

/** Who changed which account, newest first, and the way back. */
export const UserHistory: React.FC<{ roles: Role[]; busy: boolean; version: number; onUndo: (change: Change) => void }> = ({ roles, busy, version, onUndo }) => {
  const { t } = useT();
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    setLoading(true);
    setError(null);
    try {
      const page = await call<{ changes: Change[]; next: string | null }>(`/admin/users/history${before ? `?before=${encodeURIComponent(before)}` : ""}`);
      setChanges((shown) => (before ? [...(shown ?? []), ...page.changes] : page.changes));
      setNext(page.next);
    } catch (e) {
      setError((e as ApiError).message);
    }
    setLoading(false);
  }, []);
  useEffect(() => void load(), [load, version]);

  return (
    <div className="space-y-3">
      {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
      {!changes && !error && <div className="h-24 animate-pulse rounded-2xl bg-surface-muted" role="status" aria-label={t("admin.history.loading")} />}
      {changes?.length === 0 && <p className={themeSystem.card("default", "p-10 text-center text-muted")}>{t("admin.history.none")}</p>}
      {!!changes?.length && <ChangeRows changes={changes} roles={roles} busy={busy || loading} onUndo={onUndo} />}
      {next && <UIButton variant="secondary" size="sm" disabled={loading} onClick={() => void load(next)}>{t("admin.history.older")}</UIButton>}
    </div>
  );
};
