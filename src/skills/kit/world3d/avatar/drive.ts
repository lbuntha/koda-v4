import type { ActorPose } from "./actor";
import type { KodaAvatarHandle } from "./loadAvatar";

/** Draw an actor pose on the 3D Koda: place, turn, then every body and face channel. */
export function driveAvatar(avatar: KodaAvatarHandle, pose: ActorPose): void {
  avatar.setPose({
    jump: pose.y + pose.bob,
    stride: pose.stride,
    stretch: pose.stretch,
    lean: pose.lean,
    roll: pose.roll,
    twist: pose.twist,
    landing: pose.nod,
    tilt: pose.tilt,
    talk: pose.talk,
    point: pose.point,
    delight: pose.delight,
    wave: pose.wave,
    blink: pose.blink,
  });
  avatar.root.position.x = pose.x;
  avatar.root.position.z = pose.z;
  avatar.root.rotation.set(0, pose.yaw, 0);
}
