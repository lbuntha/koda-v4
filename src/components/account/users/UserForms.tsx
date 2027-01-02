import React, { useState } from "react";
import { useT } from "../../../lib/i18n";
import { UIButton, UIInput, UISelect } from "../../ui";
import type { Plan, Role } from "./usersApi";

/** The short forms of the Users page: the same ones for one person and for many. */

const Box: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="space-y-3 rounded-2xl bg-surface-muted p-4">{children}</div>
);

export const Labelled: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block space-y-1.5"><span className="text-sm font-bold text-ink">{label}</span>{children}</label>
);

interface Common { busy: boolean; onCancel: () => void }

export const PlanForm: React.FC<Common & { plans: Plan[]; onGive: (planId: string, months: number) => void }> = ({ plans, busy, onCancel, onGive }) => {
  const { t } = useT();
  const [plan, setPlan] = useState((plans.find((one) => one.priceCents > 0) ?? plans[0])?.planId ?? "");
  const [months, setMonths] = useState(3);
  const free = plans.find((one) => one.planId === plan)?.priceCents === 0;
  return (
    <Box>
      <Labelled label={t("admin.users.plan")}>
        <UISelect value={plan} onChange={(e) => setPlan(e.target.value)}>{plans.map((one) => <option key={one.planId} value={one.planId}>{one.name}</option>)}</UISelect>
      </Labelled>
      {!free && (
        <Labelled label={t("admin.users.howLong")}>
          <UISelect value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[1, 3, 12].map((count) => <option key={count} value={count}>{t("admin.users.months", { count })}</option>)}
            <option value={0}>{t("admin.users.noEnd")}</option>
          </UISelect>
        </Labelled>
      )}
      <p className="text-sm text-muted">{t("admin.users.noPayment")}</p>
      <div className="flex flex-wrap gap-2">
        <UIButton size="sm" isLoading={busy} disabled={!plan} onClick={() => onGive(plan, free ? 0 : months)}>{t("admin.users.givePlan")}</UIButton>
        <UIButton size="sm" variant="secondary" onClick={onCancel}>{t("common.cancel")}</UIButton>
      </div>
    </Box>
  );
};

export const SuspendForm: React.FC<Common & { onSuspend: (reason: string) => void }> = ({ busy, onCancel, onSuspend }) => {
  const { t } = useT();
  const [reason, setReason] = useState("");
  return (
    <Box>
      <p className="text-sm text-body">{t("admin.users.suspendHelp")}</p>
      <Labelled label={t("admin.users.reason")}>
        <UIInput value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </Labelled>
      <div className="flex flex-wrap gap-2">
        <UIButton size="sm" variant="danger" isLoading={busy} onClick={() => onSuspend(reason)}>{t("admin.users.suspend")}</UIButton>
        <UIButton size="sm" variant="secondary" onClick={onCancel}>{t("common.cancel")}</UIButton>
      </div>
    </Box>
  );
};

export const RoleForm: React.FC<Common & { roles: Role[]; value: string; canBeNone: boolean; onSave: (role: string) => void }> = ({ roles, value, canBeNone, busy, onCancel, onSave }) => {
  const { t } = useT();
  const [role, setRole] = useState(value);
  const chosen = roles.find((one) => one.id === role);
  return (
    <Box>
      <Labelled label={t("admin.users.role")}>
        <UISelect value={role} onChange={(e) => setRole(e.target.value)}>
          {canBeNone && <option value="none">{t("admin.users.noRole")}</option>}
          {roles.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
        </UISelect>
      </Labelled>
      {chosen?.description && <p className="text-sm text-body">{chosen.description}</p>}
      <p className="text-sm text-muted">{t("admin.users.roleHelp")}</p>
      <div className="flex flex-wrap gap-2">
        <UIButton size="sm" isLoading={busy} disabled={role === value} onClick={() => onSave(role)}>{t("admin.users.saveRole")}</UIButton>
        <UIButton size="sm" variant="secondary" onClick={onCancel}>{t("common.cancel")}</UIButton>
      </div>
    </Box>
  );
};
