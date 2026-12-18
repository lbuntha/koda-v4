import type { PlanStep, TodayPlan } from "../../../lib/todayPlan";
import type { CityPlaceId } from "../activities";

/** Private to the active learner. Never send this identity to the scene or presence. */
export interface SelectionId {
  readonly learner: string;
  readonly day: TodayPlan["day"];
  readonly createdAt: TodayPlan["createdAt"];
  /** From todayPlan.stepKey. Recheck the original content too if the plan was healed. */
  readonly stepKey: string;
}

export interface LearningActivity {
  readonly id: SelectionId;
  readonly step: Readonly<PlanStep>;
  /** From STEP_MINUTES, excluding travel. */
  readonly minutes: number;
}

/** SC1-01 reads the live plan and its local + synced completion flags in step order. */
export interface PlanSnapshot {
  readonly learner: string;
  readonly plan: TodayPlan | null;
  readonly done: readonly boolean[];
}

export interface PlanProgress {
  readonly completed: number;
  readonly total: number;
}

export type Recommendation =
  | { status: "no-plan" }
  | { status: "complete"; progress: PlanProgress }
  | { status: "next"; progress: PlanProgress; activity: LearningActivity };

export type RecommendActivity = (snapshot: PlanSnapshot) => Recommendation;

/** SC1-02 is a pure lookup. Content eligibility comes from the learning platform. */
export interface DestinationRequest {
  readonly step: Readonly<PlanStep>;
  readonly contentAvailable: boolean;
  /** Open, permitted and reachable places on the selected map. */
  readonly availablePlaces: readonly CityPlaceId[];
}

/** A mapped activity also supports direct start. A closed venue never blocks study. */
export type DestinationChoice =
  | { status: "mapped"; places: readonly [CityPlaceId, ...CityPlaceId[]] }
  | { status: "direct" }
  | { status: "unavailable"; reason: "invalid-step" | "content-unavailable" };

export type ResolveDestinations = (request: DestinationRequest) => DestinationChoice;

/** SC1-03 receives localized display text. Integration binds intent to the selection. */
export interface ActivityCardProps {
  readonly title: string;
  readonly reason: string;
  readonly minutes: number;
  readonly destination: DestinationChoice;
  readonly onAction: (action: "start" | "later" | "choose-another") => void;
}

/** SC1-05 rechecks identity, content and completion before invoking onPlanStep once. */
export type LaunchResult =
  | { status: "launched" }
  | { status: "refresh"; reason: "stale" | "already-done" | "unavailable" };

/** Read from the platform after returning. Launch and arrival never award credit. */
export type CompletionResult =
  | { status: "stale" }
  | { status: "unfinished" | "completed"; progress: PlanProgress };

/** Local scene boundary for SC2. The scene receives no learner or lesson data. */
export interface TripRequest {
  readonly tripId: number;
  readonly destination: CityPlaceId;
}

export interface TripResult extends TripRequest {
  readonly status: "arrived" | "superseded" | "blocked";
}
