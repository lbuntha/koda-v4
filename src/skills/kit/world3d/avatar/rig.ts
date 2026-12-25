import { GRAVITY } from "../physics";
import { Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry } from "three";

/** How an arm is turned at the shoulder: x raises it forward (−), z swings it sideways. */
export interface ArmAim { x: number; z: number }

export interface AvatarPose {
  stride: number;
  blink: number;
  delight: number;
  wave: number;
  landing: number;
  /** 0..1 mouth opening while speaking. Moves the mouth and nods the head; never the arms. */
  talk?: number;
  /** Full, rounded mouth opening for a silent yawn. */
  yawn?: number;
  /** 0..1 the right paw reaches forward, to point or to explain. */
  point?: number;
  /** 0..1 both paws forward and in: holding a book or a cup in the lap. */
  hold?: number;
  /** Both arms turned exactly so (left, right), over everything else by `armsBy` 0..1: paws on a real thing. */
  arms?: readonly (ArmAim | undefined)[];
  armsBy?: number;
}

const mesh = (geometry: SphereGeometry, color: string) =>
  new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.74 }));

function addPaw(arm: Object3D, side: number, suit: string, pad: string) {
  const paw = mesh(new SphereGeometry(0.189, 18, 12), suit);
  paw.name = side < 0 ? "PawL" : "PawR";
  paw.scale.set(0.89, 1.05, 0.8);
  paw.position.set(side * 0.148, -0.707, 0.047);
  const palm = mesh(new SphereGeometry(0.082, 14, 10), pad);
  palm.scale.set(0.91, 1.05, 0.38);
  palm.position.set(side * 0.148, -0.71, 0.188);
  arm.add(paw, palm);
  for (const toe of [-1, 0, 1]) {
    const tip = mesh(new SphereGeometry(0.028, 10, 8), pad);
    tip.scale.z = 0.6;
    tip.position.set(side * 0.148 + toe * 0.051, -0.787 + Math.abs(toe) * 0.013, 0.16);
    arm.add(tip);
  }
}

/** Bind once so both voice and world scenes can drive PIKO without per-frame lookups. */
export function bindPiko(model: Object3D) {
  const idea = model.getObjectByName("Idea");
  if (!idea) return;
  const sides = ["L", "R"].map((suffix, index) => ({
    sign: index ? 1 : -1,
    pixel: model.getObjectByName("Pixel" + suffix)!,
    spark: model.getObjectByName("Spark" + suffix)!,
    glove: model.getObjectByName("Glove" + suffix)!,
  }));
  return (happy: boolean, thinking: boolean, time: number, spread: number) => {
    idea.visible = thinking;
    idea.scale.setScalar(1);
    for (const { sign, pixel, spark, glove } of sides) {
      pixel.visible = !happy;
      spark.visible = happy;
      spark.scale.setScalar(1);
      const phase = time * 2.4 + sign;
      glove.position.set(
        sign * (0.207 + 0.038 * Math.sin(phase) + spread * 0.17),
        -0.426 + 0.064 * Math.cos(phase),
        0.09 + 0.063 * Math.sin(phase),
      );
    }
  };
}

export function bindAvatarRig(model: Group, sleeveColor: string, padColor: string) {
  const piko = bindPiko(model);
  const head = model.getObjectByName("Head");
  const eyes = ["EyeL", "EyeR"].flatMap((name) => {
    const eye = model.getObjectByName(name);
    return eye ? [{ eye, height: eye.scale.y }] : [];
  });
  const showBrows = head?.userData.showBrows === true;
  const brows = ["BrowL", "BrowR"].flatMap((name) => {
    const brow = model.getObjectByName(name);
    return brow ? [{ brow, height: brow.position.y }] : [];
  });
  const lips = ["Mouth", "Tongue"].flatMap((name) => {
    const part = model.getObjectByName(name);
    return part instanceof Mesh && part.morphTargetInfluences?.length ? [{ part, width: part.scale.x, influences: part.morphTargetInfluences }] : [];
  });
  const arms = ["ArmL", "ArmR"].flatMap((name, index) => {
    const arm = model.getObjectByName(name);
    if (!arm) return [];
    const side = index === 0 ? -1 : 1;
    if (!arm.getObjectByName(index === 0 ? "GloveL" : "GloveR")) addPaw(arm, side, sleeveColor, padColor);
    return [{ arm, side }];
  });

  return ({ stride, blink, delight, wave, landing, talk = 0, yawn = 0, point = 0, hold = 0, arms: aims, armsBy = 1 }: AvatarPose) => {
    piko?.(delight > 0.4, false, 0, delight * (1 - delight) * 4);
    for (const { eye, height } of eyes) eye.scale.y = height * (1 - blink * 0.93) * (1 - delight * 0.25);
    for (const { brow, height } of brows) {
      brow.visible = showBrows || delight > 0.08;
      brow.position.y = height + delight * 0.058;
    }
    for (const { part, width, influences } of lips) {
      influences[0] = Math.max(delight * 0.78, talk * 0.8, yawn);
      part.scale.x = width * (1 - 0.28 * yawn);
    }
    for (const { arm, side } of arms) {
      arm.rotation.x = -stride * side * 0.43 - delight * 0.26 - (side > 0 ? point * 1.25 : 0) - hold * 0.95;
      arm.rotation.z = side * (0.12 - hold * 0.3 + delight * (1.57 + wave * 0.24));
      const own = aims?.[side < 0 ? 0 : 1];
      if (own) {
        arm.rotation.x += (own.x - arm.rotation.x) * armsBy;
        arm.rotation.z += (own.z - arm.rotation.z) * armsBy;
      }
    }
    if (head) {
      head.rotation.x = -delight * 0.18 + landing * 0.11 - talk * 0.06;
      head.rotation.z = delight * 0.09;
    }
  };
}

const launchSpeed = 1.68;
const airTime = 2 * launchSpeed / GRAVITY;

export function reactionPose(elapsed: number, still: boolean) {
  const happy = elapsed >= 0 && elapsed < 0.91;
  const delight = !happy ? 0 : still ? 1 :
    MathUtils.smoothstep(elapsed, 0, 0.135) * (1 - MathUtils.smoothstep(elapsed, 0.58, 0.91));
  return {
    delight,
    wave: still || !happy ? 0 : Math.sin(elapsed * Math.PI * 6.2),
    jump: still || elapsed < 0 || elapsed > airTime ? 0 : launchSpeed * elapsed - 0.5 * GRAVITY * elapsed ** 2,
    landing: still ? 0 : Math.max(0, 1 - Math.abs(elapsed - airTime - 0.045) / 0.10),
  };
}
