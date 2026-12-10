import {
  AmbientLight,
  DirectionalLight,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import bearUrl from "../assets/models/koda.glb?url";
import bunnyUrl from "../assets/models/koda-bunny.glb?url";
import foxUrl from "../assets/models/koda-fox.glb?url";
import penguinUrl from "../assets/models/koda-penguin.glb?url";
import owlUrl from "../assets/models/koda-owl.glb?url";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";

const MODEL_URLS: Record<KodaAvatarId, string> = {
  bear: bearUrl, bunny: bunnyUrl, fox: foxUrl, penguin: penguinUrl, owl: owlUrl,
};
import type { MascotState } from "../lib/kodaFace";

function releaseModel(model: Object3D) {
  const materials = new Set<Material>();
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.geometry.dispose();
    if (Array.isArray(part.material)) part.material.forEach((material) => materials.add(material));
    else materials.add(part.material);
  });
  materials.forEach((material) => material.dispose());
}

export async function mountKodaVoiceAvatar(
  canvas: HTMLCanvasElement,
  signals: { current: { state: MascotState; energy?: number } },
  signal: AbortSignal,
  onReady: () => void,
  avatar: KodaAvatarId = "bear",
) {
  if (signal.aborted) return;
  const { scene: model } = await new GLTFLoader().loadAsync(MODEL_URLS[avatar]);
  if (signal.aborted) {
    releaseModel(model);
    return;
  }

  const head = model.getObjectByName("Head");
  const torso = model.getObjectByName("Torso");
  const mouth = model.getObjectByName("Mouth");
  const tongue = model.getObjectByName("Tongue");
  const leftEye = model.getObjectByName("EyeL");
  const rightEye = model.getObjectByName("EyeR");
  const leftBrow = model.getObjectByName("BrowL");
  const rightBrow = model.getObjectByName("BrowR");
  const leftArm = model.getObjectByName("ArmL");
  const rightArm = model.getObjectByName("ArmR");
  if (!head || !torso || !leftEye || !rightEye || !leftBrow || !rightBrow || !leftArm || !rightArm ||
      !(mouth instanceof Mesh) || !mouth.morphTargetInfluences ||
      !(tongue instanceof Mesh) || !tongue.morphTargetInfluences) {
    releaseModel(model);
    throw new Error("The Koda avatar is missing animation controls.");
  }
  const mouthShapes = mouth.morphTargetInfluences;
  const tongueShapes = tongue.morphTargetInfluences;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (error) {
    releaseModel(model);
    throw error;
  }

  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    releaseModel(model);
    renderer.dispose();
  };
  signal.addEventListener("abort", stop, { once: true });

  try {
    const scene = new Scene();
    scene.add(model, new AmbientLight(0xffede9, 1.2));
    const key = new DirectionalLight(0xfff1e0, 2.4);
    key.position.set(-3, 5, 6);
    const fill = new DirectionalLight(0xd7c6ff, 0.9);
    fill.position.set(4, 1, 3);
    const rim = new DirectionalLight(0xe6ccff, 2.2);
    rim.position.set(2, 4, -4);
    scene.add(key, fill, rim);

    const camera = new PerspectiveCamera(30, 1, 0.1, 30);
    const bunny = avatar === "bunny";
    camera.position.set(0, 0.10, bunny ? 5.45 : 4.85);
    camera.lookAt(0, bunny ? 0.13 : -0.08, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    const browRest = leftBrow.position.y;
    const browHeight = leftBrow.scale.y;
    const torsoRest = torso.position.y;
    const started = performance.now();
    let previous = started;
    let blinkAt = 2.1;
    let openness = 0;
    let browVisibility = 0;
    let previousState: MascotState | undefined;
    let stateStarted = 0;

    const animate = (now: number) => {
      frame = 0;
      const time = Math.max(0, (now - started) / 1000);
      // The first animation-frame timestamp can predate the synchronous render.
      const dt = MathUtils.clamp((now - previous) / 1000, 0, 0.05);
      previous = now;

      const { state, energy } = signals.current;
      const speaking = state === "speaking";
      const listening = state === "listening";
      const thinking = state === "thinking";
      if (state !== previousState) {
        previousState = state;
        stateStarted = time;
      }
      const poseTime = time - stateStarted;
      const celebrating = state === "celebrating";
      const cheer = celebrating ? Math.abs(Math.sin(poseTime * 5.5)) : 0;
      // The local preview has no audio meter. Live callers always provide a level.
      const level = energy ?? 0.65 * Math.abs(Math.sin(poseTime * 12.5) * Math.cos(poseTime * 4.7));
      const speech = speaking ? MathUtils.smoothstep(level, 0.025, 0.72) : cheer * 0.78;
      openness = MathUtils.damp(openness, speech, speech > openness ? 28 : 19, dt);
      mouthShapes[0] = openness;
      tongueShapes[0] = openness;

      // Shift focus with the conversation. The torso follows the head at a slower rate.
      const breathing = Math.sin(time * 2.1);
      const nod = Math.sin(time * 5.2) * openness;
      const yaw = thinking ? 0.24 : listening ? -0.065 : Math.sin(time * 1.3) * 0.12;
      const pitch = thinking ? -0.15 : listening ? 0.072 : -0.025 + nod * 0.08 - cheer * 0.08;
      const roll = listening ? -0.13 : thinking ? 0.085 : breathing * 0.022;
      head.rotation.x = MathUtils.damp(head.rotation.x, pitch, 7, dt);
      head.rotation.y = MathUtils.damp(head.rotation.y, yaw, 6, dt);
      head.rotation.z = MathUtils.damp(head.rotation.z, roll, 6, dt);
      torso.rotation.y = MathUtils.damp(torso.rotation.y, yaw * 0.28, 4, dt);
      torso.position.y = torsoRest + breathing * 0.014;
      model.position.y = MathUtils.damp(model.position.y, cheer * 0.09, 10, dt);
      const raisedArm = 0.8 + cheer * 0.4;
      const leftRoll = celebrating ? -raisedArm : -0.035 - speech * 0.22;
      const rightRoll = celebrating ? raisedArm : 0.035 + speech * 0.12;
      leftArm.rotation.z = MathUtils.damp(leftArm.rotation.z, leftRoll, 6, dt);
      rightArm.rotation.z = MathUtils.damp(rightArm.rotation.z, rightRoll, 6, dt);
      leftArm.rotation.x = MathUtils.damp(leftArm.rotation.x, speaking ? -speech * 0.32 : 0, 6, dt);

      const blinkTime = (time - blinkAt) / 0.17;
      const blink = blinkTime > 0 && blinkTime < 1 ? Math.sin(blinkTime * Math.PI) ** 1.4 : 0;
      if (blinkTime >= 1) blinkAt = time + 2.6 + Math.random() * 2.3;
      const eyeHeight = (listening ? 1.08 : 1) * (1 - blink * 0.95);
      leftEye.scale.y = eyeHeight;
      rightEye.scale.y = eyeHeight;
      browVisibility = MathUtils.damp(browVisibility, thinking || listening ? 1 : 0, 9, dt);
      leftBrow.visible = rightBrow.visible = browVisibility > 0.02;
      leftBrow.scale.y = rightBrow.scale.y = browHeight * browVisibility;
      leftBrow.position.y = MathUtils.damp(leftBrow.position.y, browRest + (thinking ? 0.067 : 0.032 * openness), 9, dt);
      rightBrow.position.y = MathUtils.damp(rightBrow.position.y, browRest + (listening ? 0.035 : 0.025 * openness), 9, dt);

      renderer.render(scene, camera);
      if (!signal.aborted) frame = requestAnimationFrame(animate);
    };

    animate(started);
    if (!signal.aborted) onReady();
  } catch (error) {
    signal.removeEventListener("abort", stop);
    stop();
    throw error;
  }
}
