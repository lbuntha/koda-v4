/** Open a room in three steps: the game (topic, how many, how hard), a look, a name. Needs a signed-in Koda user. */

import React, { useState } from "react";
import { DoorOpen } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UITabs } from "../../components/ui";
import { categoryLabel } from "../categoryNames";
import { useRebusCategories } from "../bank";
import { useAudienceViewer } from "../../skills/viewer";
import type { RebusSettings } from "../settings";
import { roomErrorKey } from "./errors";
import { GroupAPI } from "./groupApi";
import { LookPicker, NamePicker, PlayerPreview } from "./NicknamePicker";
import { RoomSteps } from "./RoomSteps";
import type { Seat } from "./types";

export interface HostFormProps {
  userToken: string;
  settings: RebusSettings;
  /** Puzzles available per topic on this device, to hide topics with none. */
  counts?: Readonly<Record<string, number>>;
  onOpened(seat: Seat): void;
}

const LEVELS = ["easy", "medium", "hard"] as const;

export const HostForm: React.FC<HostFormProps> = ({ userToken, settings, counts, onOpened }) => {
  const { t, language } = useT();
  const cats = useRebusCategories();
  const viewer = useAudienceViewer();
  const topics = [...cats.map((c) => c.id as string), "mixed"].filter((id) => id === "mixed" || !counts || (counts[id] ?? 0) > 0);
  const [category, setCategory] = useState(topics[0] ?? "mixed");
  const [count, setCount] = useState(settings.questionChoices[0] ?? 5);
  const [difficulty, setDifficulty] = useState<0 | 1 | 2 | 3>(0);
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
      onOpened(await GroupAPI.open({ category, count, difficulty: difficulty === 0 ? null : difficulty, name, avatar, language: language === "km" ? "km" : "en", age: viewer.age ?? null }, userToken));
    } catch (e) {
      setError(t(roomErrorKey(e)));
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
          id: "game",
          label: t("rebus.group.step.game"),
          title: t("rebus.group.step.gameTitle"),
          ready: Boolean(category),
          content: (
            <div className="flex flex-col gap-5">
            <section className={themeSystem.spacing.stack}>
              <h4 className="text-sm font-bold text-ink">{t("rebus.chooseTopic")}</h4>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("rebus.chooseTopic")}>
                {topics.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={category === id}
                    onClick={() => setCategory(id)}
                    className={`min-h-11 rounded-2xl border-2 px-3 py-2 text-left text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${category === id ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-ink hover:border-violet-300"}`}
                  >
                    {id === "mixed" ? t("rebus.mixed") : categoryLabel(id)}
                  </button>
                ))}
              </div>
            </section>
            <section className={themeSystem.spacing.stack}>
              <h4 className="text-sm font-bold text-ink">{t("rebus.questions")}</h4>
              <UITabs label={t("rebus.questions")} items={settings.questionChoices.map((n) => ({ id: String(n), label: String(n) }))} value={String(count)} onChange={(id) => setCount(Number(id))} />
            </section>
            <section className={themeSystem.spacing.stack}>
              <h4 className="text-sm font-bold text-ink">{t("rebus.filterLevel")}</h4>
              <UITabs
                label={t("rebus.filterLevel")}
                items={[{ id: "0", label: t("rebus.anyLevel") }, ...LEVELS.map((key, i) => ({ id: String(i + 1), label: t(`rebus.level.${key}`) }))]}
                value={String(difficulty)}
                onChange={(id) => setDifficulty(Number(id) as 0 | 1 | 2 | 3)}
              />
            </section>
            </div>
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
          ready: name !== "" && avatar !== "",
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
