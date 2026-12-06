/** Open a race in three steps: which lesson, a look, a name. Needs a signed-in Koda user. */

import React, { useState } from "react";
import { DoorOpen } from "lucide-react";
import { useT } from "../../lib/i18n";
import { LookPicker, NamePicker, PlayerPreview } from "../../rebus/group/NicknamePicker";
import { RoomSteps } from "../../rebus/group/RoomSteps";
import { raceErrorKey } from "./raceErrors";
import { SkillRoomsAPI } from "../skillRoomsApi";
import type { Seat, SkillRoomView } from "../types";

export interface RaceLessonChoice {
  id: string;
  title: string;
  /** Questions in one round. */
  count?: number;
}

export interface RaceHostFormProps {
  userToken: string;
  skillId: string;
  lessons: readonly RaceLessonChoice[];
  /** Picked to start with: the child's own next lesson, which friends of the same age can usually play too. */
  suggested?: string;
  onOpened(seat: Seat<SkillRoomView>): void;
}

export const RaceHostForm: React.FC<RaceHostFormProps> = ({ userToken, skillId, lessons, suggested, onOpened }) => {
  const { t, language } = useT();
  const [lesson, setLesson] = useState(suggested && lessons.some((l) => l.id === suggested) ? suggested : lessons[0]?.id ?? "");
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  /** Tapping a look is the whole answer: show it lit, then move on to the name. */
  const pickLook = (look: string, at: number) => {
    setAvatar(look);
    window.setTimeout(() => setStep((now) => (now === at ? at + 1 : now)), 280);
  };
  const [error, setError] = useState("");

  const open = async () => {
    setBusy(true);
    setError("");
    try {
      onOpened(await SkillRoomsAPI.open({ skill: skillId, lesson, name, avatar, language: language === "km" ? "km" : "en" }, userToken));
    } catch (e) {
      setError(t(raceErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <RoomSteps
      step={step}
      onStep={(n) => {
        setError("");
        setStep(n);
      }}
      error={error}
      finish={{ label: t("rebus.group.openRoom"), icon: <DoorOpen />, busy, onClick: () => void open() }}
      steps={[
        {
          id: "lesson",
          label: t("rebus.group.step.game"),
          title: t("race.pickLesson"),
          ready: Boolean(lesson),
          content: (
            <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1" role="group" aria-label={t("race.pickLesson")}>
              {lessons.map((l, i) => (
                <li key={l.id}>
                  <button
                    type="button"
                    aria-pressed={lesson === l.id}
                    onClick={() => setLesson(l.id)}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${lesson === l.id ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40" : "border-line bg-surface hover:border-violet-300"}`}
                  >
                    <span className="w-7 shrink-0 text-center text-sm font-black text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-black text-ink">{l.title}</span>
                    {l.id === suggested && <span className="shrink-0 text-xs font-bold text-indigo-600 dark:text-indigo-400">{t("race.yourNext")}</span>}
                  </button>
                </li>
              ))}
            </ul>
          ),
        },
        {
          id: "look",
          label: t("rebus.group.step.look"),
          title: t("rebus.group.pickLook"),
          ready: avatar !== "",
          content: <LookPicker avatar={avatar} onAvatar={(a) => pickLook(a, 1)} />,
        },
        {
          id: "name",
          label: t("rebus.group.step.name"),
          title: t("rebus.group.pickName"),
          ready: name !== "" && avatar !== "" && Boolean(lesson),
          content: (
            <div className="space-y-3">
              <PlayerPreview avatar={avatar} name={name} />
              <NamePicker name={name} onName={setName} />
            </div>
          ),
        },
      ]}
    />
  );
};
