import React from "react";
import { useT } from "../lib/i18n";
import { useTimeAlert } from "../lib/sessionTime";
import { UITimeAlert } from "./ui";

/**
 * Once a day, when a child has used 80% of the minutes their grown-up set, a
 * short flash says how many are left, then goes (sessionTime `useTimeAlert`).
 * Nothing when no daily limit is set.
 */
export const TimeLowAlert: React.FC = () => {
  const { t } = useT();
  const left = useTimeAlert();
  if (left === null) return null;
  return (
    <UITimeAlert
      title={left === 1 ? t("rest.timeLow.one") : t("rest.timeLow.many", { minutes: String(left) })}
      message={t("rest.timeLow.body")}
    />
  );
};
