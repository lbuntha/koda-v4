/**
 * The Math Visual Kit's 3D layer. Import it as `kit/world3d`, not through `kit`:
 * nothing here may pull three.js into a bundle, it loads only inside World3D.
 */
export { World3D, prefersMotion, type PlaceBuilder, type PlaceContext, type PlaceHandle, type World3DProps } from "./World3D";
export { supportsWebGL } from "./supportsWebGL";
export { GRAVITY, airTime, arcHeight, hopPath, springStep, squash, type Vec3 } from "./physics";
export { rowSlots } from "./pictures/row";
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
export { PlaceRound } from "./round/PlaceRound";
export { usePlaceRound, type PlaceRoundState, type TalkingPlace } from "./round/usePlaceRound";
export { createWater, type Water } from "./effects/water";
export { createScriptPlayer, type ScriptEnv, type ScriptPlayer, type ScriptReaction, type ScriptResult, type Step, type Target } from "./sequence/script";
export { buildStar } from "./props/star";
export { createConfetti, type Confetti } from "./effects/confetti";
export { buildResultsPlace, type ResultsPlaceSpec } from "./results/resultsPlace";
export { ResultsStage } from "./results/ResultsStage";
