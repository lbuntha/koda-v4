import type { PlanStep } from "../../../lib/todayPlan";
import type { ResolveDestinations } from "./types";

function validId(value: string | undefined): boolean {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}

// The shared launcher dispatches by identifier. Reject ambiguous steps before launch.
function validStep({ kind, ref, bookId, collectionId }: Readonly<PlanStep>): boolean {
  switch (kind) {
    case "review":
    case "fix":
    case "new":
    case "continue": {
      const parts = typeof ref === "string" ? ref.split("/") : [];
      return parts.length === 2 && parts.every(validId) && bookId === undefined && collectionId === undefined;
    }
    case "read":
      return validId(bookId) && ref === undefined && collectionId === undefined;
    case "write":
    case "color":
      return validId(collectionId) && ref === undefined && bookId === undefined;
    case "puzzle":
      return ref === undefined && bookId === undefined && collectionId === undefined;
    default:
      return false;
  }
}

export const resolveDestinations: ResolveDestinations = ({ step, contentAvailable, availablePlaces }) => {
  if (!validStep(step)) return { status: "unavailable", reason: "invalid-step" };
  if (!contentAvailable) return { status: "unavailable", reason: "content-unavailable" };

  const venue = step.ref ? "school" : step.kind === "read" ? "library" : null;
  if (venue && availablePlaces.includes(venue)) return { status: "mapped", places: [venue] };
  return { status: "direct" };
};
