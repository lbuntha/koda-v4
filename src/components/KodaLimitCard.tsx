import React from "react";

import { translate } from "../lib/i18n";
import { UIBadge, UIButton, UIKidMessage } from "./ui";

/**
 * What a child is told when today's Koda runs out, or was never in the plan.
 *
 * Shown inside the Ask Koda and voice panels rather than over them, so the
 * child stays where they were. One plain sentence and one way forward: typing
 * when writing is still allowed, otherwise "Okay". Only a grown-up who may
 * change the plan gets "See plans", and no price is ever shown here.
 */
export type KodaLimitMoment =
  | "talk_used_up"
  | "talk_not_in_plan"
  | "talk_unavailable"
  | "writing_used_up"
  | "writing_not_in_plan"
  | "all_used_up"
  | "koda_not_in_plan";

export interface KodaLimitCardProps {
  moment: KodaLimitMoment;
  /** Questions asked today, for "You've asked Koda 10 questions today." */
  asked?: number;
  /** Given only when writing is still allowed today. */
  onTypeInstead?: () => void;
  /** Given only when talking is in the plan (the written panel's way out). */
  onTalkInstead?: () => void;
  /** Given only to a grown-up who may change the plan. */
  onSeePlans?: () => void;
  onClose?: () => void;
}

const t = (key: string, params?: Record<string, string | number>) => translate(`app.kodaLimits.${key}`, params);

function words(moment: KodaLimitMoment, asked: number, canType: boolean): { title: string; message: string } {
  const orType = (body: string) => (canType ? `${body} ${t("typeInsteadBody")}` : body);
  switch (moment) {
    case "talk_used_up":
      return { title: t("talkUsedUpTitle"), message: orType(t("talkUsedUpBody")) };
    case "talk_not_in_plan":
      return { title: t("talkNotInPlanTitle"), message: canType ? t("typeInsteadBody") : t("kodaNotInPlanBody") };
    case "talk_unavailable":
      return { title: t("talkUnavailableTitle"), message: t("talkUnavailableBody") };
    case "writing_not_in_plan":
      return { title: t("writingNotInPlanTitle"), message: t("talkInsteadBody") };
    case "writing_used_up":
      return { title: t("writingUsedUpTitle", { n: asked }), message: t("writingUsedUpBody") };
    case "all_used_up":
      return { title: t("allUsedUpTitle"), message: t("allUsedUpBody") };
    case "koda_not_in_plan":
      return { title: t("kodaNotInPlanTitle"), message: t("kodaNotInPlanBody") };
  }
}

export const KodaLimitCard: React.FC<KodaLimitCardProps> = ({
  moment,
  asked = 0,
  onTypeInstead,
  onTalkInstead,
  onSeePlans,
  onClose,
}) => {
  const { title, message } = words(moment, asked, Boolean(onTypeInstead));
  const action = onTypeInstead
    ? { label: t("typeInstead"), run: onTypeInstead }
    : onTalkInstead
      ? { label: t("talkInstead"), run: onTalkInstead }
      : onClose
      ? { label: t("okay"), run: onClose }
      : null;
  return (
    <div className="space-y-2">
      <UIKidMessage tone="hint" title={title} message={message} actionLabel={action?.label} onAction={action?.run} />
      {onSeePlans && (
        <UIButton variant="secondary" size="sm" className="w-full" onClick={onSeePlans}>
          {t("seePlans")}
        </UIButton>
      )}
    </div>
  );
};

/** "3 questions left today" — nothing at all when there is no limit. */
export const KodaLeftChip: React.FC<{ talkSecondsLeft?: number | null; writingLeft?: number | null }> = ({
  talkSecondsLeft,
  writingLeft,
}) => {
  const talk =
    typeof talkSecondsLeft === "number" && talkSecondsLeft > 0
      ? talkSecondsLeft < 60
        ? t("talkLeftUnderMinute")
        : t("talkLeft", { n: Math.ceil(talkSecondsLeft / 60) })
      : null;
  const writing = typeof writingLeft === "number" && writingLeft > 0 ? t("writingLeft", { n: writingLeft }) : null;
  if (!talk && !writing) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {talk && <UIBadge variant="info">{talk}</UIBadge>}
      {writing && <UIBadge variant="info">{writing}</UIBadge>}
    </span>
  );
};
