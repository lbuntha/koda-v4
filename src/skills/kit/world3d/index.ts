/**
 * The Math Visual Kit's 3D layer. Import it as `kit/world3d`, not through `kit`:
 * nothing here may pull three.js into a bundle, it loads only inside World3D.
 */
export { World3D, prefersMotion, type PlaceBuilder, type PlaceContext, type PlaceHandle, type World3DProps } from "./World3D";
export { supportsWebGL } from "./supportsWebGL";
export { GRAVITY, airTime, arcHeight, hopPath, springStep, squash, type Vec3 } from "./physics";
export { rowSlots } from "./pictures/row";
export { pairSlots, type PairSlots } from "./pictures/pairs";
export type { KodaAvatarHandle, AvatarPoseInput } from "./avatar/loadAvatar";
export type { AvatarPose } from "./avatar/rig";
export type { Verdict3D } from "./effects/verdict";
export { VerdictControls } from "./VerdictControls";
export { FULL_STAGE, useStageFullscreen } from "./useStageFullscreen";
export { createActor, ACTOR_MOVES, type Actor, type ActorMove, type ActorPose } from "./avatar/actor";
export { driveAvatar } from "./avatar/drive";
export { createDust } from "./effects/dust";
export * from "./motion";
export { createLeaves, type Leaves } from "./effects/leaves";
export { buildFruitTree, buildLeafClump, crownFront, type TreeSpec } from "./props/fruitTree";
export { buildMango } from "./props/mango";
export { buildBasket, type Basket } from "./props/basket";
export { buildCritter, CRITTER_HEIGHT, type Critter, type CritterSpec } from "./props/critter";
export { buildSeesaw, tipAngle, TIP, type Seesaw, type SeesawSpec } from "./props/seesaw";
export { PlaceRound } from "./round/PlaceRound";
export { usePlaceRound, type PlaceRoundState, type TalkingPlace } from "./round/usePlaceRound";
export { createWater, type Water } from "./effects/water";
export { createScriptPlayer, type ScriptEnv, type ScriptPlayer, type ScriptReaction, type ScriptResult, type Step, type Target } from "./sequence/script";
export { buildStar } from "./props/star";
export { createConfetti, type Confetti } from "./effects/confetti";
export { buildResultsPlace, type ResultsPlaceSpec } from "./results/resultsPlace";
export { ResultsStage } from "./results/ResultsStage";
export { createRoads, roadRoute, type RoadPoint, type Roads } from "./activities/roads";
export { buildDoor, type Door, type DoorSpec, doorSizeFor } from "./props/door";
export { buildPortal, type Portal, type PortalSpec } from "./props/portal";
export { planRoute, reachable, type Obstacle } from "./activities/route";
export { createIdle, type IdleTimer } from "./activities/idle";
export { createWearables, CAP, GLASSES, type PutDown, type Wearables } from "./activities/wearables";
export { activityActions, comeOutOfDoor, enterPortal, goThroughDoor, sitOn, walkAround, type ActivityEnv, type Seat, lieOn, type Bed } from "./activities/activities";

/* Koda World tools: frosted-glass bubbles, menus and zoom over a 3D scene, a crowd that walks round each other, roads, and "standing by a door". */
export { GlassBubble, type BubbleAction } from "./ui/GlassBubble";
export { ChoiceBubble, type BubbleChoice } from "./ui/ChoiceBubble";
export { FloatingButton, GlassMenu, ZoomButtons } from "./ui/GlassMenu";
export { usePresence } from "./ui/usePresence";
export { GlassPanel } from "./ui/GlassPanel";
export { GlassButton } from "./ui/GlassButton";
export { GlassNotice } from "./ui/GlassNotice";
export { GlassRecap, GlassRecapLine, GlassRecapSection } from "./ui/GlassRecap";
export { GLASS_PRIMARY, GLASS_SECONDARY, GLASS_CLOSE, GLASS_NOTE, glassTile } from "./ui/glass";
export { createCrowd, type Crowd, type CrowdMember } from "./activities/crowd";
export { createNearby, type NearbySpot } from "./activities/nearby";
export { createTouchRipple, type TouchRipple } from "./effects/touch";
export { pushOut, type Solid, type Area } from "./avatar/solids";
export { fits, moveTo, place, placesFor, putAway, sanitiseLayout, slotOf, toRoom, type BuiltPiece, type Layout, type PieceDef, type PieceSize, type Placed, type Slot } from "./house/furniture";
export { createMover, MOVE_TIME, type Mover } from "./house/mover";
export { createSlotMarks, type SlotMarks } from "./house/marks";
export { createPlacer, type Placer, type PlacerPlace } from "./house/placer";
export { createFloorGrid, type FloorGrid } from "./house/grid";
export { styled, styleOf, type PieceStyle } from "./house/style";
export { DECLINE_MS, EMPTY_MEMORY, MAX_PER_VISIT, decline, remember, suggest, type Need, type Offer, type Suggestion, type SuggestContext, type SuggestMemory, took } from "./brain/suggest";
export { actFor, type ActStep } from "./brain/acts";
export { SLOW_FPS, createFrameMeter, lowMemoryDevice } from "./perf";
export { PHASE_RULES, dayPhase, type DayPhase, type PhaseRules } from "./time/clock";
export { CITY_EVENTS, easter, eventsOn, needsDate, parseEvents, repeats, spanIn, type CityEvent, type Day, type EventDate } from "./time/events";
export { SKY_LOOKS, createSkyLight, type SkyLight, type SkyLightOptions, type SkyLook } from "./time/skyLight";
export { openNow, opensAt, type OpenHours } from "./time/hours";
export { DECORATIONS, buildDecoration } from "./time/decorations";
export { useDayPhase } from "./time/useDayPhase";
