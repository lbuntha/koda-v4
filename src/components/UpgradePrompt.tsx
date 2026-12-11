import React, { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";

import { FeatureGate } from "../lib/featureGate";
import { usePermissions } from "../lib/sync";
import { UIButton, UIModal } from "./ui";

import { translate } from "../lib/i18n";
/**
 * What a family is told when they reach for something their plan does not cover.
 *
 * Mounted once, by the app, and shown by `requireFeature` from anywhere. One
 * dialog rather than one per button, because the wording is the product
 * decision here — a child should get a plain sentence and a way to tell their
 * grown-up, and every surface should give them the same one.
 *
 * Two audiences reach the same gate, and they are told different things. An
 * adult who may change the plan is shown the way to it; a child is told to ask
 * their grown-up, because a seven-year-old cannot act on a price and offering
 * them one is how a tablet ends up ordering a subscription.
 */

/**
 * What each sellable feature is, in words a seven-year-old can read.
 *
 * Three short sentences: what is behind the plan, what the child still has, and
 * who to ask. The reassurance is the half that has to be true — "everything
 * else is still yours, every lesson" reads as kindness under the Koda gate and
 * as a lie under the lessons one — so each feature says it in its own words.
 *
 * What this no longer says: which plan the family is on. "That part is on a
 * paid plan, and yours is Family" is a contradiction on the screen of a family
 * whose plan *includes* it, and naming the plan answers a question a child did
 * not ask. Nor does it print a price: the plan screen says that, beside the
 * sentence about no card being taken.
 */
const FEATURE_COPY: Record<
  string,
  { title: string; blurb: string; kept: string; ask: string }
> = {
  "ai.koda": {
    get title() { return translate("app.upgradePrompt.askKoda"); },
    get blurb() { return translate("app.upgradePrompt.kodaCanTalkYouThroughA"); },
    get kept() { return translate("app.upgradePrompt.keptLessons"); },
    get ask() { return translate("app.upgradePrompt.askGrownUpKoda"); },
  },
  "course.premium": {
    get title() { return translate("app.upgradePrompt.moreLessonsAhead"); },
    get blurb() { return translate("app.upgradePrompt.youVeFinishedTheFreeLessons"); },
    get kept() { return translate("app.upgradePrompt.keptLessons"); },
    get ask() { return translate("app.upgradePrompt.askGrownUpLessons"); },
  },
};

export interface UpgradePromptProps {
  /**
   * The way to the plan card, for an adult who can act on this.
   *
   * Optional: without it the dialog still tells the truth, it just cannot
   * offer the shortcut — which is what a shell with no tab of its own wants.
   */
  onOpenPlan?: () => void;
}

export const UpgradePrompt: React.FC<UpgradePromptProps> = ({ onOpenPlan }) => {
  useSyncExternalStore(FeatureGate.subscribe, FeatureGate.version, FeatureGate.version);
  const { can } = usePermissions();
  // The same right the upgrade route checks, so this never offers a button
  // whose press comes back refused.
  const mayBuy = can("family:update");
  const feature = FeatureGate.pending();
  const withheld = FeatureGate.withheld();

  /*
   * A grown-up in this family switched it off, which is not a plan problem and
   * must not be answered with a price. The child is told who to ask instead.
   */
  if (withheld) {
    const copy = FEATURE_COPY[withheld];
    return (
      <UIModal
        isOpen
        onClose={() => FeatureGate.dismiss()}
        title={copy?.title ?? translate("app.upgradePrompt.switchedOff")}
        footer={
          <UIButton variant="primary" onClick={() => FeatureGate.dismiss()}>
            {translate("app.upgradePrompt.okay")}
          </UIButton>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-950/40">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
            <p className="text-sm text-indigo-900 dark:text-indigo-200">
              {translate("app.upgradePrompt.kodaRsquoSHelpIsSwitched")}
            </p>
          </div>
          <p className="text-sm text-muted">
            {translate("app.upgradePrompt.everythingElseStillWorksEveryLesson")}
          </p>
        </div>
      </UIModal>
    );
  }

  if (!feature) return null;
  const copy = FEATURE_COPY[feature] ?? {
    title: translate("app.upgradePrompt.onAPaidPlan"),
    blurb: translate("app.upgradePrompt.thisPartOfKodaComesWith"),
    kept: translate("app.upgradePrompt.keptLessons"),
    ask: translate("app.upgradePrompt.askGrownUpAboutIt"),
  };

  return (
    <UIModal
      isOpen
      onClose={() => FeatureGate.dismiss()}
      title={copy.title}
      footer={
        mayBuy && onOpenPlan ? (
          <>
            <UIButton variant="secondary" onClick={() => FeatureGate.dismiss()}>
              {translate("app.upgradePrompt.notNow")}
            </UIButton>
            <UIButton
              variant="primary"
              onClick={() => {
                FeatureGate.dismiss();
                onOpenPlan();
              }}
            >
              {translate("app.upgradePrompt.seePlans")}
            </UIButton>
          </>
        ) : (
          <UIButton variant="primary" onClick={() => FeatureGate.dismiss()}>
            {translate("app.upgradePrompt.gotIt")}
          </UIButton>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-950/40">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
          <p className="text-sm text-indigo-900 dark:text-indigo-200">{copy.blurb}</p>
        </div>

        {/*
          * The child is told who to ask; the adult has the button instead, so
          * repeating "see plans" in a sentence would be the same offer twice.
          * Still no checkout and no price here: "See plans" goes to the plan
          * card, which names the price beside the line saying no card is taken.
          */}
        <p className="text-sm text-muted">{mayBuy ? copy.kept : `${copy.kept} ${copy.ask}`}</p>
      </div>
    </UIModal>
  );
};
