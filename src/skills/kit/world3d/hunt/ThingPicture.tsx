import React, { useEffect, useState } from "react";
import { supportsWebGL } from "../supportsWebGL";
import { THING_KINDS, thingKey, type AnyKind, type Thing, type ThingKind, type Tint } from "./types";

const SIZE = 192;
/** Seen from the side, these have the outline a child knows. */
const SIDE_ON: ReadonlySet<AnyKind> = new Set<AnyKind>(["snail", "turtle", "bird", "fish", "duck", "boot"]);
/** Made once per visit, one drawing at a time, then kept. */
const portraits = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

let easel: import("three").WebGLRenderer | null = null;
let packing = 0;

/** A picture of the thing, taken of the same 3D model that hides in the place. */
async function takePortrait(thing: Thing, shadow: boolean): Promise<string> {
  const [three, { buildThing }] = await Promise.all([import("three"), import("./animals")]);
  const renderer = easel ?? (easel = new three.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }));
  window.clearTimeout(packing);
  try {
    renderer.setSize(SIZE, SIZE, false);
    const scene = new three.Scene();
    scene.add(new three.HemisphereLight("#ffffff", "#c8d6ff", 2.4));
    const key = new three.DirectionalLight("#ffffff", 2.2);
    key.position.set(2, 3, 3);
    scene.add(key);
    const animal = buildThing(three, thing);
    animal.rotation.y = !shadow ? (thing.kind === "fish" ? 1.05 : 0.5) : SIDE_ON.has(thing.kind) ? 1.4 : 0;
    scene.add(animal);
    const box = new three.Box3().setFromObject(animal);
    const middle = box.getCenter(new three.Vector3());
    const far = box.getSize(new three.Vector3()).length() * 1.75;
    const camera = new three.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(middle.x, middle.y + far * 0.24, middle.z + far);
    camera.lookAt(middle);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL();
  } finally {
    // One renderer draws a whole book of pictures, then goes: a phone keeps only a few 3D screens alive.
    packing = window.setTimeout(() => {
      renderer.dispose();
      renderer.forceContextLoss();
      easel = null;
    }, 1500);
  }
}

const pictureKey = (thing: Thing, shadow: boolean) => (shadow ? `${thing.kind}-shadow` : thingKey(thing));
const portraitOf = (thing: Thing, shadow: boolean): Promise<string> => {
  const key = pictureKey(thing, shadow);
  let made = portraits.get(key);
  if (!made) {
    made = queue.then(() => takePortrait(thing, shadow));
    queue = made.catch(() => {});
    portraits.set(key, made);
  }
  return made;
};

const FLAT: Record<Tint, string> = { blue: "#3f97e0", red: "#dd4538", green: "#45a25a", pink: "#dd5f95", purple: "#8159d3", white: "#ece6f2", brown: "#a06a48" };
const FLAT_USUAL: Record<ThingKind, string> = { turtle: "#5bb27a", frog: "#62bf4b", bird: FLAT.blue, monkey: "#a9714b", snail: FLAT.pink, rabbit: FLAT.white };

/** The same animal as a simple drawing, for a device without 3D. */
const FlatAnimal: React.FC<{ thing: Thing }> = ({ thing }) => {
  // The rest hide only where there is 3D; until its picture is taken, a soft spot stands in.
  if (!(THING_KINDS as readonly string[]).includes(thing.kind)) return <span aria-hidden className="block size-full rounded-full bg-violet-200/50" />;
  const kind = thing.kind as ThingKind;
  const color = thing.tint ? FLAT[thing.tint] : FLAT_USUAL[kind];
  const edge = { stroke: "#3b3357", strokeOpacity: 0.25, strokeWidth: 1 };
  const eyes = (y: number, gap = 7) => [-gap, gap].map((x) => <circle key={x} cx={32 + x} cy={y} r="2.8" fill="#1f2933" />);
  const body: Record<ThingKind, React.ReactNode> = {
    turtle: <><ellipse cx="50" cy="46" rx="8" ry="7" fill="#a7d98b" /><circle cx="53" cy="44" r="2" fill="#1f2933" /><path d="M8 50a21 21 0 0 1 42 0z" fill={color} {...edge} /><path d="M12 50h10v6h-10zM36 50h10v6h-10z" fill="#a7d98b" /></>,
    frog: <><circle cx="21" cy="20" r="9" fill={color} /><circle cx="43" cy="20" r="9" fill={color} /><ellipse cx="32" cy="37" rx="22" ry="18" fill={color} {...edge} /><circle cx="21" cy="20" r="5.5" fill="#fff" /><circle cx="43" cy="20" r="5.5" fill="#fff" />{eyes(20, 11)}<path d="M22 42q10 7 20 0" fill="none" stroke="#1f2933" strokeWidth="2.4" strokeLinecap="round" /></>,
    bird: <><path d="M10 44l-8 8 14-2z" fill={color} /><circle cx="30" cy="36" r="20" fill={color} {...edge} /><path d="M48 32l12 5-12 5z" fill="#ef7d3a" /><circle cx="39" cy="29" r="3" fill="#1f2933" /><path d="M18 38q10 12 20 2" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" /></>,
    monkey: <><circle cx="12" cy="32" r="8" fill={color} /><circle cx="52" cy="32" r="8" fill={color} /><circle cx="32" cy="32" r="21" fill={color} {...edge} /><ellipse cx="32" cy="36" rx="15" ry="14" fill="#f2cdb0" />{eyes(32, 6)}<path d="M26 42q6 5 12 0" fill="none" stroke="#1f2933" strokeWidth="2" strokeLinecap="round" /></>,
    snail: <><path d="M6 54q24 4 44 0l4-22-8-2-4 14H8z" fill="#e8b7a2" /><path d="M49 30l-3-14M53 31l5-14" stroke="#e8b7a2" strokeWidth="3" /><circle cx="46" cy="15" r="3" fill="#1f2933" /><circle cx="58" cy="16" r="3" fill="#1f2933" /><circle cx="25" cy="36" r="17" fill={color} {...edge} /><circle cx="25" cy="36" r="8.5" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" /></>,
    rabbit: <><ellipse cx="23" cy="17" rx="6" ry="16" fill={color} {...edge} /><ellipse cx="41" cy="17" rx="6" ry="16" fill={color} {...edge} /><ellipse cx="23" cy="18" rx="2.6" ry="11" fill="#f5a9c4" /><ellipse cx="41" cy="18" rx="2.6" ry="11" fill="#f5a9c4" /><circle cx="32" cy="42" r="18" fill={color} {...edge} />{eyes(39)}<circle cx="32" cy="46" r="2.6" fill="#ef7fa8" /></>,
  };
  return <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden>{body[kind]}</svg>;
};

/** What to look for. `shadow`: only its outline. Decoration: the name beside it is what a screen reader says. */
export const ThingPicture: React.FC<{ thing: Thing; shadow?: boolean; className?: string }> = ({ thing, shadow = false, className = "h-14 w-14" }) => {
  const key = pictureKey(thing, shadow);
  const [shot, setShot] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!supportsWebGL()) return;
    let here = true;
    portraitOf(thing, shadow).then((url) => here && setShot({ key, url })).catch(() => {});
    return () => void (here = false);
    // `key` says everything about the picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <span className={`block ${className}`} style={shadow ? { filter: "brightness(0)", opacity: 0.72 } : undefined}>
      {shot?.key === key ? <img src={shot.url} alt="" draggable={false} className="h-full w-full object-contain" /> : <FlatAnimal thing={thing} />}
    </span>
  );
};
