import type { ActorPose } from "./actor";
import type { AvatarPoseInput, KodaAvatarHandle } from "./loadAvatar";

/**
 * Draw an actor pose on the 3D Koda: place, turn, then every body and face
 * channel. `over` is what the place adds on top (paws holding a book, eyes on it).
 */
export function driveAvatar(avatar: KodaAvatarHandle, pose: ActorPose, over?: AvatarPoseInput): void {
  avatar.setPose({
    jump: pose.y + pose.bob,
    stride: pose.stride,
    swing: pose.swing,
    stretch: pose.stretch,
    lean: pose.lean,
    roll: pose.roll,
    twist: pose.twist,
    landing: pose.nod,
    tilt: pose.tilt,
    headTurn: pose.headTurn,
    talk: pose.talk,
    yawn: pose.yawn,
    point: pose.point,
    delight: pose.delight,
    wave: pose.wave,
    blink: pose.blink,
    sit: pose.sit,
    lie: pose.lie,
    ...over,
  });
  avatar.root.position.x = pose.x;
  avatar.root.position.z = pose.z;
  /* Only the turn: lying's tip is the body's own (setPose), so its lift stays upright. */
  avatar.root.rotation.order = "YXZ";
  avatar.root.rotation.y = pose.yaw;
  avatar.root.rotation.z = 0;
}
