import type { FamilyLearner } from "../../lib/useFamilyLearners";
import { UIAvatar } from "../ui";

/** One tap to switch child; the chosen one is the filled chip. Nothing to choose, nothing drawn. */
export function LearnerChips({ learners, learnerId, label, onChoose }: {
  learners: readonly FamilyLearner[];
  learnerId: string;
  label: string;
  onChoose(id: string): void;
}) {
  if (learners.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {learners.map((learner) => {
        const selected = learner.id === learnerId;
        return (
          <button
            key={learner.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChoose(learner.id)}
            className={`flex min-h-11 items-center gap-2 rounded-full border-2 py-1 pl-1 pr-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300/60 ${selected ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-ink hover:border-violet-300"}`}
          >
            <UIAvatar name={learner.displayName} seed={learner.avatarSeed} size="sm" decorative />
            <span className="max-w-[9rem] truncate">{learner.displayName}</span>
          </button>
        );
      })}
    </div>
  );
}
