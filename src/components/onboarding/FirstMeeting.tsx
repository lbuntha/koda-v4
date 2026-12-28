import { useState } from "react";
import { avatarGroups, avatarName } from "../../lib/avatars";
import { guessCountry } from "../../lib/countries";
import { useT } from "../../lib/i18n";
import { saveCompanion } from "../../lib/companionProfile";
import { availableCharacters, useShopTick } from "../../lib/shop";
import { useSession } from "../../lib/sync";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { learningGradeForAge } from "../../curriculum";
import { levelCheckFor } from "../../lib/learning/levelCheck";
import { useLearningGrade } from "../../lib/learningGrade";
import { registerSkillForCurrentUser } from "../../lib/skillRegistrationApi";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { playSound } from "../../utils/audio";
import { KodaStanding } from "../KodaStanding";
import { KodaVoiceAvatar } from "../KodaVoiceAvatar";
import { InterestPicker, readInterest } from "../learn/InterestPicker";
import { useInterests } from "../../lib/interests";
import { PlacementCheck } from "../learn/PlacementCheck";
import { useStarterSkills } from "../learn/useStarterSkills";
import { UIButton } from "../ui";
import { CityStage } from "./CityStage";

interface Props {
  learner: string;
  name?: string;
  canStudy: boolean;
  onStartLesson(levelNumber: number): void;
}

/** A child meeting Koda has finished nothing yet. */
const NOTHING_DONE: Record<number, number> = {};

/**
 * A child's introduction, in Koda City: Koda says hello, the child picks
 * who comes along, and the first lesson opens. One line and one big button at
 * a time; no tour, the first lesson shows how Koda works.
 *
 * From Grade 2 the buddy asks a few questions in between, so the first lesson
 * is neither too easy nor too hard. A younger child starts at the beginning.
 */
export function FirstMeeting({ learner, name, canStudy, onStartLesson }: Props) {
  const { t, language } = useT();
  const country = useSession()?.country ?? guessCountry();
  const current = useKodaAvatar();
  useShopTick();
  const available = availableCharacters(learner);
  const choices = avatarGroups(available, country).flatMap((group) => group.avatars);
  const [picked, choose] = useState<typeof current>();
  const choice = picked && available.includes(picked) ? picked : current;
  const interests = useInterests(learner);
  const [page, show] = useState<"hello" | "choose" | "interests" | "check">("hello");
  const { skills, viewer } = useSkillCatalog(NOTHING_DONE);
  const { picks: [first], start } = useStarterSkills({
    skills, viewer, learnerAge: viewer.age, completedLevels: NOTHING_DONE, onStartLesson,
  });

  const grade = useLearningGrade(learner) ?? learningGradeForAge(viewer.age);
  const check = levelCheckFor(grade, viewer);

  if (page === "check" && check) return (
    <PlacementCheck
      {...check}
      picture={<KodaVoiceAvatar avatar={choice} state="waving" size="clamp(8rem, 26dvh, 14rem)" />}
      onClose={() => saveCompanion(learner, choice, "completed")}
      onStart={(level) => {
        saveCompanion(learner, choice, "completed");
        void registerSkillForCurrentUser(check.skillId).then(() => onStartLesson(level)).catch(() => undefined);
      }}
    />
  );

  const next = () => {
    playSound("pop");
    if (page === "hello") return show("choose");
    if (page === "choose" && interests === null) {
      readInterest(t("routine.interests"), language);
      return show("interests");
    }
    if (canStudy && check) return show("check");
    saveCompanion(learner, choice, "completed");
    // Refused or offline: Home is open behind this, with the same lessons to start.
    if (canStudy && first) void start(first).catch(() => undefined);
  };
  if (page === "interests") return (
    <div role="dialog" aria-modal="true" aria-label={t("routine.editInterests")} className="fixed inset-0 z-[60] overflow-y-auto bg-[#bde4fb]">
      <CityStage empty className="!fixed" />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-2 px-3 py-6">
        <KodaVoiceAvatar avatar={choice} state="waving" size="clamp(5rem, 18dvh, 11rem)" />
        <InterestPicker learner={learner} young={viewer.age <= 7} onContinue={next} />
      </div>
    </div>
  );
  const heading = page === "choose" ? t("meeting.choose")
    : name?.trim() ? t("meeting.named", { name: name.trim() }) : t("meeting.hello");

  return (
    <div role="dialog" aria-modal="true" aria-label={heading} className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-[#bde4fb]">
      <CityStage empty className="!fixed" />
      <div className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col items-center short:grid short:max-w-5xl short:grid-cols-2 short:grid-rows-[auto_1fr] short:content-center short:gap-x-6 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => saveCompanion(learner, current, "skipped")}
          className="koda-glass koda-press min-h-11 cursor-pointer self-end rounded-2xl short:absolute short:right-3 short:top-3 short:z-10 px-4 text-sm font-bold text-slate-800"
        >
          {t("meeting.skip")}
        </button>

        <div className="koda-glass-strong mt-3 rounded-3xl px-6 py-4 text-center squat:mt-1 squat:py-2.5 short:col-start-1 short:mt-0 short:py-2" aria-live="polite">
          <h1 className="text-2xl font-black leading-tight !text-slate-900 sm:text-3xl">{heading}</h1>
          <p className="mt-1 text-lg font-bold text-slate-700">
            {page === "hello" ? t("meeting.welcome") : avatarName(choice, language)}
          </p>
        </div>

        <div className="grid min-h-40 flex-1 place-items-end pb-2 squat:min-h-32 short:col-start-1 short:min-h-0 short:place-items-center">
          <KodaVoiceAvatar avatar={choice} state={page === "hello" ? "waving" : "celebrating"} size="clamp(8.5rem, 34dvh, 22rem)" />
        </div>

        <div className={`w-full max-w-lg short:col-start-2 short:row-span-2 short:row-start-1 short:mt-10 short:self-center ${page === "choose" ? "koda-glass-strong rounded-[2rem] p-3 sm:p-4" : ""}`}>
          {page === "choose" && (
            <fieldset className="mb-3 grid max-h-[11.5rem] grid-cols-4 gap-2 overflow-y-auto p-1 squat:max-h-[9.5rem] sm:max-h-[16.5rem] sm:grid-cols-6 short:max-h-[9rem]">
              <legend className="sr-only">{heading}</legend>
              {choices.map((avatar) => (
                <label key={avatar} className="cursor-pointer">
                  <input
                    type="radio"
                    name="first-buddy"
                    className="peer sr-only"
                    aria-label={avatarName(avatar, language)}
                    checked={choice === avatar}
                    onChange={() => {
                      playSound("pop");
                      choose(avatar);
                    }}
                  />
                  <span className="grid aspect-square place-items-center overflow-hidden rounded-2xl border-[3px] border-transparent bg-white transition peer-checked:border-violet-600 peer-focus-visible:ring-4 peer-focus-visible:ring-violet-400">
                    <KodaStanding avatar={avatar} size={80} className="h-auto w-[88%]" />
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <UIButton variant="primary" size="lg" className="min-h-16 w-full !text-xl" onClick={next}>
            {t("meeting.go")}
          </UIButton>
        </div>
      </div>
    </div>
  );
}
