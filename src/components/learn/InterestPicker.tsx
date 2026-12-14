import { useState } from "react";
import { Apple, Flower2, Hash, House, MapPin, PawPrint, Pencil, Shapes } from "lucide-react";
import { useT } from "../../lib/i18n";
import { INTERESTS, saveInterests, useInterests, type Interest } from "../../lib/interests";
import { themeSystem } from "../../lib/themeSystem";
import { MultiChoice } from "../account/SettingControls";
import { UIButton } from "../ui";

const icons = {
  animals: PawPrint,
  nature: Flower2,
  food: Apple,
  drawing: Pencil,
  shapes: Shapes,
  numbers: Hash,
  family: House,
  places: MapPin,
};

export function InterestPicker({ learner }: { learner: string }) {
  const { t } = useT();
  const saved = useInterests(learner);
  const [draft, setDraft] = useState<Interest[] | null>(null);
  const selected = draft ?? saved ?? [];
  if (saved && !draft)
    return (
      <UIButton variant="secondary" onClick={() => setDraft(saved)}>
        {t("routine.editInterests")}
      </UIButton>
    );
  return (
    <div className={themeSystem.card("default") + " space-y-3 p-4"}>
      <MultiChoice
        options={INTERESTS}
        label={t("routine.interests")}
        selected={selected}
        limit={5}
        onChange={setDraft}
        render={(id) => {
          const Icon = icons[id];
          return (
            <>
              <Icon aria-hidden className="size-5" />
              {t(`topics.name.${id}`)}
            </>
          );
        }}
      />
      <UIButton
        variant="primary"
        onClick={() => {
          saveInterests(learner, selected);
          setDraft(null);
        }}
      >
        {t(selected.length || saved ? "skillCard.done" : "routine.skip")}
      </UIButton>
      {saved && (
        <UIButton variant="secondary" onClick={() => setDraft(null)}>
          {t("common.cancel")}
        </UIButton>
      )}
    </div>
  );
}
