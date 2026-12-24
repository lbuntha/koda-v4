import { useState, useSyncExternalStore } from "react";
import { BookOpen, Gamepad2, Sparkles } from "lucide-react";
import { useT } from "../../lib/i18n";
import { saveCompanion } from "../../lib/companionProfile";
import { availableCharacters, useShopTick } from "../../lib/shop";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { localDayOf } from "../../lib/learning/learningLog";
import { storedPlanFor, TodayPlanStore, type PlanStep } from "../../lib/todayPlan";
import { KodaAvatarChoices, KODA_AVATAR_TINTS } from "../KodaAvatarChoices";
import { KodaVoiceAvatar } from "../KodaVoiceAvatar";
import { AvatarPickerModal } from "../account/AvatarPickerModal";
import { UIButton, UIModal } from "../ui";

interface Props {
  learner: string;
  name?: string;
  seed?: string;
  room: boolean;
  canStudy: boolean;
  onSavePicture(seed: string): Promise<void>;
  lessonTitle(ref: string): string | undefined;
  onStart(step: PlanStep): void;
}

export function FirstMeeting({ learner, name, seed, room, canStudy, onSavePicture, lessonTitle, onStart }: Props) {
  const { t } = useT();
  const current = useKodaAvatar();
  useShopTick();
  const choices = availableCharacters(learner);
  const [picked, choose] = useState<typeof current>();
  const choice = picked && choices.includes(picked) ? picked : current;
  const [page, show] = useState<"hello" | "picture" | "choose" | "tour">("hello");
  useSyncExternalStore(TodayPlanStore.subscribe, TodayPlanStore.version);
  const plan = page === "tour" && canStudy ? storedPlanFor(learner, localDayOf(new Date())) : null;
  const first = plan?.steps.find(step => step.kind === "new" && step.ref && lessonTitle(step.ref));
  const title = first?.ref && lessonTitle(first.ref);
  const skip = () => saveCompanion(learner, page === "tour" ? choice : current, "skipped");
  const next = () => {
    if (page === "hello") return show("choose");
    if (page === "choose") return show("tour");
    saveCompanion(learner, choice, "completed");
    if (first && title) onStart(first);
  };

  if (page === "picture") return (
    <AvatarPickerModal isOpen currentSeed={seed} onClose={() => show("hello")} onSave={onSavePicture} />
  );
  const heading = page === "hello"
    ? name?.trim() ? t("meeting.named", { name: name.trim() }) : t("meeting.hello")
    : t(page === "choose" ? "meeting.choose" : "meeting.tour");
  return (
    <UIModal isOpen title={heading} tone="plain" onClose={skip} footer={
      <>
        <UIButton variant="ghost" onClick={skip}>{t("meeting.skip")}</UIButton>
        <UIButton variant="primary" onClick={next}>
          {page === "hello" ? t("meeting.meet") : page === "choose" ? t("meeting.next")
            : title ? t("meeting.start") : t("meeting.explore")}
        </UIButton>
      </>
    }>
      <div className="space-y-4 text-center text-body">
        <div className={`grid place-items-center rounded-3xl py-2 ${KODA_AVATAR_TINTS[choice]}`}>
          <KodaVoiceAvatar avatar={choice} state={page === "hello" ? "waving" : page === "choose" ? "listening" : "celebrating"}
            size={page === "hello" ? 168 : 108} />
        </div>
        {page === "hello" && <>
          <p className="text-lg font-semibold text-ink">{t("meeting.welcome")}</p>
          <UIButton variant="secondary" size="sm" onClick={() => show("picture")}>{t("meeting.picture")}</UIButton>
        </>}
        {page === "choose" && <KodaAvatarChoices choices={choices} childName={name} value={choice} onChange={choose} />}
        {page === "tour" && <div className="space-y-3 text-left" aria-live="polite">
          <p className="flex items-center gap-3"><BookOpen className="size-6 shrink-0" aria-hidden />
            {t(room ? "meeting.desk" : "meeting.plan")}</p>
          <p className="flex items-center gap-3"><Gamepad2 className="size-6 shrink-0" aria-hidden />
            {t(room ? "meeting.mat" : "meeting.play")}</p>
          {title && <p className="flex items-center gap-3 rounded-2xl bg-surface p-3 font-bold text-ink">
            <Sparkles className="size-6 shrink-0" aria-hidden />{t("meeting.first", { title })}</p>}
        </div>}
      </div>
    </UIModal>
  );
}
