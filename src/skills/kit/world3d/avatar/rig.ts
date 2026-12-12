import { GRAVITY } from "../physics";
import { CapsuleGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry } from "three";

export interface AvatarPose {
  stride: number;
  blink: number;
  delight: number;
  wave: number;
  landing: number;
  /** 0..1 mouth opening while speaking. Moves the mouth and nods the head; never the arms. */
  talk?: number;
  /** 0..1 the right paw reaches forward, to point or to explain. */
  point?: number;
}

const mesh = (geometry: CapsuleGeometry | SphereGeometry, color: string) =>
  new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.74 }));

function addPaw(arm: Object3D, side: number, suit: string, pad: string) {
  const sleeve = mesh(new CapsuleGeometry(0.111, 0.23, 5, 12), suit);
  sleeve.position.set(side * 0.095, -0.266, 0.035);
  sleeve.rotation.z = side * 0.19;
  const paw = mesh(new SphereGeometry(0.158, 18, 12), suit);
  paw.scale.set(0.89, 1.05, 0.8);
  paw.position.set(side * 0.127, -0.452, 0.05);
  const palm = mesh(new SphereGeometry(0.082, 14, 10), pad);
  palm.scale.set(0.91, 1.05, 0.38);
  palm.position.set(side * 0.129, -0.457, 0.165);
  arm.add(sleeve, paw, palm);
  for (const toe of [-1, 0, 1]) {
    const tip = mesh(new SphereGeometry(0.028, 10, 8), pad);
    tip.scale.z = 0.6;
    tip.position.set(side * 0.129 + toe * 0.051, -0.53 + Math.abs(toe) * 0.013, 0.145);
    arm.add(tip);
  }
}

export function bindAvatarRig(model: Group, sleeveColor: string, padColor: string) {
  const head = model.getObjectByName("Head");
  const eyes = ["EyeL", "EyeR"].flatMap((name) => {
    const eye = model.getObjectByName(name);
    return eye ? [{ eye, height: eye.scale.y }] : [];
  });
  const brows = ["BrowL", "BrowR"].flatMap((name) => {
    const brow = model.getObjectByName(name);
    return brow ? [{ brow, height: brow.position.y }] : [];
  });
  const lips = ["Mouth", "Tongue"].flatMap((name) => {
    const part = model.getObjectByName(name);
    return part instanceof Mesh && part.morphTargetInfluences?.length ? [part.morphTargetInfluences] : [];
  });
  const arms = ["ArmL", "ArmR"].flatMap((name, index) => {
    const arm = model.getObjectByName(name);
    if (!arm) return [];
    const side = index === 0 ? -1 : 1;
    addPaw(arm, side, sleeveColor, padColor);
    return [{ arm, side }];
  });

  return ({ stride, blink, delight, wave, landing, talk = 0, point = 0 }: AvatarPose) => {
    for (const { eye, height } of eyes) eye.scale.y = height * (1 - blink * 0.93) * (1 - delight * 0.25);
    for (const { brow, height } of brows) {
      brow.visible = delight > 0.08;
      brow.position.y = height + delight * 0.058;
    }
    for (const influences of lips) influences[0] = Math.max(delight * 0.78, talk * 0.8);
    for (const { arm, side } of arms) {
      arm.rotation.x = -stride * side * 0.43 - delight * 0.26 - (side > 0 ? point * 1.25 : 0);
      arm.rotation.z = side * (0.12 + delight * (1.57 + wave * 0.24));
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
