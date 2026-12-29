import { useEffect, useRef, type ReactNode } from "react";
import { BookOpen, Music2 } from "lucide-react";
import { AnswerMascot } from "../components/ui/AnswerMascot";
import { useT } from "../lib/i18n";
import type { Suggestion } from "../skills/kit/world3d/brain/suggest";
import { GlassBubble } from "../skills/kit/world3d/ui/GlassBubble";
import { PlacePicture } from "./city/PlacePicture";
import type { CityPlaceId } from "./city/places";
import { PieceThumb } from "./home/PieceThumb";
import { useWorldPlanSummary } from "./panels/PlanPanel";

/** What each idea is about: the thing in the room itself, or the building outside. */
const THING: Readonly<Record<string, string>> = { focus: "desk", bed: "bed", wardrobe: "wardrobe", characters: "mirror" };
const PLACE: Readonly<Record<string, CityPlaceId>> = { library: "library", outside: "cityhall" };
/** A kind word with nothing to press goes away by itself, once there was time to hear it. */
export const KIND_WORD_MS = 9000;
/** Said when a child needs a rest from trying: no lesson is offered with it. */
const REST: readonly string[] = ["gentle", "finished", "busy"];

function pictureOf(offer: string, learner: string): ReactNode {
  if (THING[offer]) return <PieceThumb id={THING[offer]} size={64} />;
  if (PLACE[offer]) return <PlacePicture id={PLACE[offer]} learner={learner} />;
  if (offer === "encourage") return <AnswerMascot reaction="cheer" small />;
  return offer === "play" ? <Music2 className="text-emerald-700" /> : <BookOpen className="text-violet-700" />;
}

/**
 * Koda's idea at home, wherever that is (the room, the house): a picture of what
 * Koda means beside the words, so a child who cannot read yet knows what comes
 * next, and one big button that does it. A kind word leads on to today's plan
 * while there is some left; otherwise it needs no answer: it closes itself, or by its X.
 */
export function IdeaBubble({ idea, text, learner, leaving, onYes, onNotNow, onClose, onPlan }: {
  idea: Suggestion;
  text: string;
  learner: string;
  leaving: boolean;
  onYes(): void;
  onNotNow(): void;
  /** A kind word is over. */
  onClose(): void;
  /** Opens today's plan; left out where the page cannot. */
  onPlan?(): void;
}) {
  const { t } = useT();
  const plan = useWorldPlanSummary();
  const kind = idea.need === "encouragement";
  const next = Boolean(kind && onPlan && plan && plan.done < plan.total && !REST.includes(idea.values.kind ?? ""));
  const close = useRef(onClose);
  close.current = onClose;
  const passing = kind && !next && !leaving;
  useEffect(() => {
    if (!passing) return;
    const timer = window.setTimeout(() => close.current(), KIND_WORD_MS);
    return () => window.clearTimeout(timer);
  }, [passing, idea]);
  return (
    <GlassBubble leaving={leaving} title={text} picture={pictureOf(idea.offer, learner)} close={kind ? { label: t("common.close"), onClick: onClose } : undefined} actions={kind ? [
      ...(next && onPlan ? [{ label: t("todayPlan.title"), icon: <BookOpen />, primary: true, onClick: onPlan }] : []),
    ] : [
      { label: t("world.home.idea.yes"), primary: true, onClick: onYes },
      { label: t("world.home.idea.notNow"), onClick: onNotNow },
    ]} />
  );
}
