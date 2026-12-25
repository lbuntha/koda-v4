import * as three from "three";
import { describe, expect, it, vi } from "vitest";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { createReactions } from "../../skills/kit/world3d/motion/reactions";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { buildHomeRoom } from "./homeRoom";
import type { RoomDecor } from "./roomShell";
import { HOME_SPOTS, spotById } from "./spots";

function room(motion = true, decor?: RoomDecor) {
  const avatar = { root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() };
  const motions = createMotions(motion);
  const ctx = {
    three,
    scene: new three.Scene(),
    camera: new three.PerspectiveCamera(40, 4 / 3, 0.1, 100),
    motion,
    avatar,
    signal: new AbortController().signal,
    view: { flyTo: vi.fn() },
    motions,
    reactions: createReactions(three, motions, motion),
  } as unknown as PlaceContext;
  const home = buildHomeRoom(decor)(ctx);
  return { home, avatar, ctx };
}

/** Run frames until the promise settles (or give up after 20 s of room time). */
async function play(home: ReturnType<typeof room>["home"], done: Promise<void>) {
  let settled = false;
  void done.then(() => (settled = true));
  for (let i = 0; i < 1200 && !settled; i++) {
    home.update(1 / 60, i / 60);
    await Promise.resolve();
  }
  return settled;
}

describe("Koda's Home room", () => {
  it("lets the child tap every spot, and nothing else", () => {
    const { home } = room();
    expect([...home.pickables().keys()].sort()).toEqual([...HOME_SPOTS.map((s) => `spot:${s.id}`), "door"].sort());
  });

  it("walks Koda to a spot and turns Koda's face back to the camera", async () => {
    const { home, avatar } = room();
    expect(await play(home, home.walkTo("focus"))).toBe(true);
    for (let i = 0; i < 120; i++) home.update(1 / 60, 20 + i / 60); // settle and turn back
    const stand = spotById("focus").stand;
    expect(avatar.root.position.x).toBeCloseTo(stand.x, 1);
    expect(avatar.root.position.z).toBeCloseTo(stand.z, 1);
    expect(Math.abs(avatar.root.rotation.y)).toBeLessThan(0.3);
  });

  it("alternates full steps on a floor tap and settles both shoes at the destination", async () => {
    const { home, avatar } = room();
    home.tapGround?.({ x: 0, y: 0, z: 3.5 });
    for (let i = 0; i < 240; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    const steps = avatar.setPose.mock.calls.map(([pose]) => pose).filter(pose => pose.swing !== undefined);
    for (const side of [-1, 1]) {
      expect(steps.some(pose => side * pose.swing > 0.9 && Math.abs(pose.stride) < 0.2)).toBe(true);
      expect(steps.some(pose => side * pose.stride > 0.9 && Math.abs(pose.swing) < 0.2)).toBe(true);
    }
    expect(steps.every(pose => pose.jump === 0)).toBe(true);
    const last = steps.at(-1);
    expect(Math.hypot(last.stride, last.swing)).toBeLessThan(0.05);
    expect(avatar.setPose.mock.lastCall![0]).toMatchObject({ stride: expect.closeTo(0), swing: undefined });
  });

  it("puts Koda to bed at bedtime, dims the room, and wakes Koda up again", async () => {
    const { home, avatar, ctx } = room();
    const day = (ctx.scene.background as three.Color).getHex();
    home.sleep(true);
    for (let i = 0; i < 900; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.setPose).toHaveBeenLastCalledWith(expect.objectContaining({ lie: expect.closeTo(1 - 0.12 / (Math.PI / 2), 3) })); // on its back, head up on the pillow
    expect(avatar.root.position.x).toBeLessThan(-0.6); // in the bed, by the window
    expect((ctx.scene.background as three.Color).getHex()).not.toBe(day);
    home.sleep(false);
    for (let i = 0; i < 300; i++) {
      home.update(1 / 60, 15 + i / 60);
      await Promise.resolve();
    }
    expect(avatar.setPose.mock.lastCall![0].lie).toBeLessThan(0.05);
    expect((ctx.scene.background as three.Color).getHex()).toBe(day);
  });

  it("follows the time of day: the window's sky and a dimmer room, never as dark as sleep (SC10-07)", () => {
    const { home, ctx } = room(false);
    const light = () => ctx.scene.getObjectsByProperty("type", "HemisphereLight")[0] as three.HemisphereLight;
    const run = () => { for (let i = 0; i < 3; i++) home.update(1 / 60, i / 60); };
    run();
    const day = light().intensity;
    home.setPhase("evening");
    run();
    const evening = light().intensity;
    home.setPhase("night");
    run();
    const night = light().intensity;
    expect(evening).toBeLessThan(day);
    expect(night).toBeLessThan(evening);
    home.sleep(true);
    run();
    expect(light().intensity).toBeLessThan(night);
    home.sleep(false);
    run();
    expect(light().intensity).toBeCloseTo(night, 5);
    home.setPhase("day");
    run();
    expect(light().intensity).toBeCloseTo(day, 5);
  });

  it("eases between times of day without flickering round the target", () => {
    const { home, ctx } = room(true);
    const light = () => ctx.scene.getObjectsByProperty("type", "HemisphereLight")[0] as three.HemisphereLight;
    home.setPhase("night");
    for (let i = 0; i < 240; i++) home.update(1 / 60, i / 60);
    const settled = light().intensity;
    for (let i = 0; i < 30; i++) home.update(1 / 60, 4 + i / 60);
    expect(light().intensity).toBe(settled);
  });

  it("takes the glasses off onto the desk before bed, and puts them back on after the morning stretch", async () => {
    const { home, avatar } = room();
    /* A pair of glasses on Koda's head, as the outfit would build them. */
    const head = new three.Group();
    head.position.y = 1.6;
    avatar.root.add(head);
    const glasses = new three.Group();
    glasses.name = "koda-glasses";
    glasses.add(new three.Mesh(new three.BoxGeometry(0.4, 0.1, 0.05)));
    head.add(glasses);
    home.sleep(true);
    let onDesk = false;
    for (let i = 0; i < 1500; i++) {
      home.update(1 / 60, i / 60);
      if (glasses.parent !== head) {
        const at = glasses.getWorldPosition(new three.Vector3());
        if (Math.hypot(at.x - 2.2, at.z - 0.52) < 0.05 && Math.abs(at.y - 0.69) < 0.1) onDesk = true;
      }
      await Promise.resolve();
    }
    expect(onDesk).toBe(true);
    expect(glasses.parent).not.toBe(head); // still on the desk while Koda sleeps
    expect(avatar.setPose.mock.lastCall![0].lie).toBeGreaterThan(0.8); // in bed
    home.sleep(false);
    for (let i = 0; i < 1500 && glasses.parent !== head; i++) {
      home.update(1 / 60, 30 + i / 60);
      await Promise.resolve();
    }
    expect(glasses.parent).toBe(head);
  });

  it("takes the cap off too before bed, onto the desk, and wears both again in the morning", async () => {
    const { home, avatar } = room();
    const head = new three.Group();
    head.position.y = 1.6;
    avatar.root.add(head);
    const glasses = new three.Group();
    glasses.name = "koda-glasses";
    glasses.add(new three.Mesh(new three.BoxGeometry(0.4, 0.1, 0.05)));
    head.add(glasses);
    const cap = new three.Group();
    cap.name = "koda-cap";
    cap.position.y = 0.3;
    cap.add(new three.Mesh(new three.SphereGeometry(0.3, 8, 6)));
    head.add(cap);
    home.sleep(true);
    let capOnDesk = false;
    for (let i = 0; i < 1800; i++) {
      home.update(1 / 60, i / 60);
      if (cap.parent !== head) {
        const at = cap.getWorldPosition(new three.Vector3());
        if (Math.hypot(at.x - 1.86, at.z - 0.22) < 0.05 && at.y > 0.69 && at.y < 1) capOnDesk = true;
      }
      await Promise.resolve();
    }
    expect(capOnDesk).toBe(true);
    expect(cap.parent).not.toBe(head);
    expect(glasses.parent).not.toBe(head);
    expect(avatar.setPose.mock.lastCall![0].lie).toBeGreaterThan(0.8);
    home.sleep(false);
    for (let i = 0; i < 1800 && (cap.parent !== head || glasses.parent !== head); i++) {
      home.update(1 / 60, 40 + i / 60);
      await Promise.resolve();
    }
    expect(glasses.parent).toBe(head);
    expect(cap.parent).toBe(head);
  });

  it("speaks up after standing quietly 5–10 seconds, but never while asleep", async () => {
    /* 7.5 s each time: two short waits in a row would speak up twice below. */
    const chance = vi.spyOn(Math, "random").mockReturnValue(0.5);
    const { home } = room();
    chance.mockRestore();
    const quiet = vi.fn();
    home.onQuiet = quiet;
    for (let i = 0; i < 60 * 4.5; i++) home.update(1 / 60, i / 60);
    expect(quiet).not.toHaveBeenCalled();
    for (let i = 0; i < 60 * 6; i++) home.update(1 / 60, i / 60);
    expect(quiet).toHaveBeenCalledTimes(1);
    home.sleep(true);
    quiet.mockClear();
    for (let i = 0; i < 60 * 25; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(quiet).not.toHaveBeenCalled();
  });

  it("walks where the child taps, round the furniture, and stops beside a thing tapped on", async () => {
    const { home, avatar } = room();
    expect(home.tapGround?.({ x: -1, y: 0, z: 3.5 })).toBe(true);
    for (let i = 0; i < 600; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.root.position.x).toBeCloseTo(-1, 1);
    expect(avatar.root.position.z).toBeCloseTo(3.5, 1);
    // The toy box in the far corner: Koda stops beside it, not in it.
    home.tapGround?.({ x: 2.35, y: 0, z: -0.65 });
    for (let i = 0; i < 900; i++) {
      home.update(1 / 60, 10 + i / 60);
      await Promise.resolve();
    }
    expect(Math.hypot(avatar.root.position.x - 2.35, avatar.root.position.z + 0.65)).toBeGreaterThan(0.38);
    expect(Math.hypot(avatar.root.position.x - 2.35, avatar.root.position.z + 0.65)).toBeLessThan(0.9);
  });

  it.each([false, true])("detours around the stool and ball from the shelf with running set to %s", async running => {
    const { home, avatar } = room();
    home.setRunning(running);
    home.standAt("shelf");
    home.update(1 / 60, 0);
    home.tapGround?.({ x: 2.2, y: 0, z: 1.4 });
    let chair = Infinity, ball = Infinity;
    for (let i = 0; i < 480; i++) {
      home.update(1 / 60, i / 60);
      const { x, z } = avatar.root.position;
      chair = Math.min(chair, Math.hypot(x - 1.5, z - 0.9));
      ball = Math.min(ball, Math.hypot(x - 0.75, z - 1.05));
      await Promise.resolve();
    }
    if (running) expect(avatar.setPose.mock.calls.some(([pose]) => pose.jump > 0.08)).toBe(true);
    expect(chair).toBeGreaterThanOrEqual(0.53 - 1e-6);
    expect(ball).toBeGreaterThanOrEqual(0.44 - 1e-6);
    expect(avatar.root.position.x).toBeCloseTo(2.2, 1);
    expect(avatar.root.position.z).toBeCloseTo(1.4, 1);
  });

  it("stops beside a tapped stool but can still sit down and leave for the shelf", async () => {
    const { home, avatar } = room();
    const distance = () => Math.hypot(avatar.root.position.x - 1.5, avatar.root.position.z - 0.9);
    const advance = async () => {
      for (let i = 0; i < 420; i++) {
        home.update(1 / 60, i / 60);
        await Promise.resolve();
      }
    };
    home.tapGround?.({ x: 1.5, y: 0, z: 0.9 });
    await advance();
    expect(distance()).toBeGreaterThan(0.52);
    expect(distance()).toBeLessThan(0.8);
    home.study(true);
    await advance();
    expect(distance()).toBeCloseTo(0);
    expect(avatar.setPose.mock.lastCall![0].sit).toBeCloseTo(1);
    expect(await play(home, home.walkTo("shelf"))).toBe(true);
    expect(avatar.root.position.z).toBeCloseTo(spotById("shelf").stand.z, 1);
  });

  it("shows a dance move in place on the play mat", () => {
    const { home, avatar } = room();
    home.update(1 / 60, 0);
    const origin = avatar.root.position.clone();
    home.dance("jump");
    let highest = 0;
    for (let i = 0; i < 60; i++) {
      home.update(1 / 60, i / 60);
      highest = Math.max(highest, avatar.setPose.mock.lastCall![0].jump ?? 0);
    }
    expect(highest).toBeGreaterThan(0.05);
    expect(avatar.root.position.x).toBeCloseTo(origin.x);
    expect(avatar.root.position.z).toBeCloseTo(origin.z);
    for (const move of ["wave", "spin", "stretch", "cheer", "nod", "point"] as const) expect(() => home.dance(move)).not.toThrow();
  });

  it("turns Koda by hand with a drag", () => {
    const { home, avatar } = room();
    for (let i = 0; i < 60; i++) home.update(1 / 60, i / 60);
    const before = avatar.root.rotation.y;
    home.turnKoda?.(-1.2);
    for (let i = 0; i < 90; i++) home.update(1 / 60, 1 + i / 60);
    expect(avatar.root.rotation.y - before).toBeCloseTo(1.2, 1);
  });

  it("answers a tap on Koda with a little jump", () => {
    const { home, avatar } = room();
    for (let i = 0; i < 30; i++) home.update(1 / 60, i / 60);
    expect(home.tapKoda?.()).toBe(true);
    let highest = 0;
    for (let i = 0; i < 40; i++) {
      home.update(1 / 60, 1 + i / 60);
      highest = Math.max(highest, avatar.setPose.mock.lastCall![0].jump ?? 0);
    }
    expect(highest).toBeGreaterThan(0.05);
  });

  it("walks Koda to the front door to go outside", async () => {
    const { home, avatar } = room();
    expect(await play(home, home.goOutside())).toBe(true);
    expect(avatar.root.position.x).toBeGreaterThan(1.8);
    expect(avatar.root.position.z).toBeCloseTo(2.3, 1);
  });

  it("moves Koda at once when the child asked for reduced motion", async () => {
    const { home, avatar } = room(false);
    await home.walkTo("wardrobe");
    home.update(1 / 60, 0);
    expect(avatar.root.position.x).toBeCloseTo(spotById("wardrobe").stand.x, 2);
  });

  it("takes Koda out of the scene and frees the room on dispose", () => {
    const { home, avatar, ctx } = room();
    home.dispose();
    expect(avatar.root.parent).toBeNull();
    expect(ctx.scene.children).toHaveLength(0);
  });

  describe("arranging the furniture", () => {
    it("a piece dragged near another place is pulled over it and dropped there; a tap is not a drag", () => {
      const { home } = room();
      const dropped: [string, string][] = [];
      let picked = "";
      home.onDragStart = (p) => void (picked = p);
      home.onDrop = (p, s) => void dropped.push([p, s]);
      expect(home.dragThing?.start("piece:mirror")).toBe(false); // not while just living in the room
      home.arrange(true);
      expect(home.dragThing?.start("slot:backMiddle")).toBe(false);
      expect(home.dragThing?.start("piece:mirror")).toBe(true);
      home.dragThing?.end(false);
      expect(dropped).toEqual([]);
      expect(home.dragThing?.start("piece:mirror")).toBe(true);
      home.dragThing?.move({ x: 0.7, y: 0, z: -0.7 }); // near the shelf, back right
      for (let i = 0; i < 30; i++) home.update(1 / 30, i / 30);
      expect(picked).toBe("mirror");
      home.dragThing?.end(true);
      expect(dropped).toEqual([["mirror", "backRight"]]);
    });

    it("picks pieces and glowing places while arranging, the corners otherwise", () => {
      const { home } = room();
      home.arrange(true);
      expect([...home.pickables().keys()].sort()).toEqual(["piece:bed", "piece:chest", "piece:desk", "piece:mirror", "piece:plant", "piece:shelf", "piece:wardrobe"]);
      home.markPlaces(["leftBack", "backMiddle"], "desk");
      expect([...home.pickables().keys()].filter((k) => k.startsWith("slot:")).sort()).toEqual(["slot:backMiddle", "slot:leftBack"]);
      home.arrange(false);
      expect([...home.pickables().keys()]).toContain("spot:focus");
      expect([...home.pickables().keys()]).not.toContain("slot:leftBack");
    });

    it("floats a piece to its new place, and the corner moves with it", async () => {
      const { home, avatar } = room();
      home.arrange(true);
      const done = home.setLayout({ leftBack: "desk", leftFront: "bed", backLeft: "mirror", backRight: "shelf", rightBack: "wardrobe", corner: "plant" }, { animate: true });
      expect(await play(home, done)).toBe(true);
      const desk = home.pickables().get("piece:desk")!;
      expect(desk.position.x).toBeCloseTo(-2.15, 5);
      expect(desk.position.z).toBeCloseTo(0.1, 5);
      expect(desk.position.y).toBe(0);
      home.arrange(false);
      /* Studying now happens at the desk's new place: Koda sits on its stool, face still toward the child. */
      home.study(true);
      for (let i = 0; i < 900; i++) {
        home.update(1 / 60, 30 + i / 60);
        await Promise.resolve();
      }
      const pose = avatar.setPose.mock.lastCall![0];
      expect(pose.sit).toBeGreaterThan(0.8);
      expect(avatar.root.position.x).toBeLessThan(-1);
      expect(Math.abs(avatar.root.rotation.y)).toBeLessThanOrEqual(0.95);
    });

    it("sleeps in the bed wherever it stands (along the back wall too)", async () => {
      const { home, avatar } = room();
      await home.setLayout({ leftBack: "wardrobe", backMiddle: "bed", backLeft: "mirror", backRight: "shelf", rightBack: "desk", leftFront: "plant" });
      home.sleep(true);
      for (let i = 0; i < 1500; i++) {
        home.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      expect(avatar.setPose.mock.lastCall![0].lie).toBeGreaterThan(0.8);
      expect(avatar.root.position.z).toBeLessThan(0.2);
      expect(Math.abs(avatar.root.position.x)).toBeLessThan(1.3);
    });

    it("with two beds, both can be tapped, and Koda sleeps in the one tapped last", async () => {
      const { home, avatar } = room();
      await home.setLayout({ leftBack: "wardrobe", leftFront: "bed", backMiddle: "bed:khmer", backLeft: "mirror", backRight: "shelf", rightBack: "desk", corner: "chest" });
      const keys = [...home.pickables().keys()];
      expect(keys).toContain("spot:bed");
      expect(keys).toContain("spot:bed#bed:khmer");
      home.prefer("spot:bed#bed:khmer");
      expect([...home.pickables().keys()]).toContain("spot:bed#bed");
      home.sleep(true);
      for (let i = 0; i < 1500; i++) {
        home.update(1 / 60, i / 60);
        await Promise.resolve();
      }
      expect(avatar.setPose.mock.lastCall![0].lie).toBeGreaterThan(0.8);
      /* The Khmer bed lies along the back wall, not the starter bed by the left wall. */
      expect(avatar.root.position.z).toBeLessThan(0.2);
    });
  });
});

describe("furniture sets", () => {
  it("every piece has a Khmer house and a Space look, and a set swaps the room's pieces in place", async () => {
    const { HOME_PIECES, HOME_PIECE_BY_ID, DEFAULT_HOME_LAYOUT, layoutInSet } = await import("./homeFurniture");
    for (const p of HOME_PIECES) for (const set of ["khmer", "space"]) expect(HOME_PIECE_BY_ID.get(`${p.id}:${set}`)?.size).toBe(p.size);
    const khmer = layoutInSet(DEFAULT_HOME_LAYOUT, "khmer");
    expect(khmer.leftFront).toBe("bed:khmer");
    expect(Object.keys(khmer)).toEqual(Object.keys(DEFAULT_HOME_LAYOUT));
    expect(layoutInSet(layoutInSet(khmer, "space"), "starter")).toEqual(DEFAULT_HOME_LAYOUT);
  });
});

describe("a room saved before the toy box", () => {
  it("keeps the child's arrangement and puts the box in the first free place it fits", async () => {
    const { loadHomeLayout } = await import("./homeLayout");
    localStorage.setItem("koda.home.layout.v1.l_old", JSON.stringify({ leftBack: "wardrobe", leftFront: "bed", backLeft: "shelf", backRight: "mirror", rightBack: "desk", corner: "plant" }));
    const room = loadHomeLayout("l_old");
    expect(room.backLeft).toBe("shelf");
    expect(room.backRight).toBe("mirror");
    expect(room.corner).toBe("plant");
    expect(room.backMiddle).toBe("chest");
  });
});

describe("Koda's independent activities", () => {
  it("sits at the actual desk for a short while and stands up again", async () => {
    const { home, avatar } = room();
    home.startRoutine("desk");
    let seated = 0;
    for (let i = 0; i < 900; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
      if (avatar.setPose.mock.lastCall![0].sit > 0.95) seated++;
    }
    expect(seated).toBeGreaterThan(180);
    expect(avatar.setPose.mock.lastCall![0].sit).toBe(0);
    home.dispose();
  });

  it("a child can redirect a desk trip and the old routine never resumes", async () => {
    const { home, avatar } = room();
    home.startRoutine("desk");
    home.update(0.05, 0);
    expect(await play(home, home.walkTo("shelf"))).toBe(true);
    for (let i = 0; i < 420; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.root.position.z).toBeCloseTo(spotById("shelf").stand.z, 1);
    expect(avatar.setPose.mock.lastCall![0].sit).toBe(0);
    home.dispose();
  });

  it("leaves the avatar in place when reduced motion is active", async () => {
    const { home, avatar } = room(false);
    home.update(1 / 60, 0);
    const origin = avatar.root.position.clone();
    home.startRoutine("windDown");
    for (let i = 0; i < 300; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
    }
    expect(avatar.root.position.distanceTo(origin)).toBeCloseTo(0);
    home.dispose();
  });
});

describe("quiet room gestures", () => {
  it("waves after the morning stretch and lets a tap cancel the wave", async () => {
    for (const interrupted of [false, true]) {
      const { home, avatar } = room();
      home.startRoutine("morning");
      let wave = 0;
      for (let i = 0; i < 360; i++) {
        if (interrupted && i === 60) home.tapKoda?.();
        home.update(1 / 60, i / 60);
        await Promise.resolve();
        if (i > 216) wave = Math.max(wave, Math.abs(avatar.setPose.mock.lastCall![0].wave));
      }
      if (interrupted) expect(wave).toBeCloseTo(0);
      else expect(wave).toBeGreaterThan(0.5);
      home.dispose();
    }
  });

  it.each(["play", "windDown"] as const)("walks to the right place for %s without putting the room to sleep", async routine => {
    const { home, avatar } = room();
    home.startRoutine(routine);
    let yawn = 0;
    let hop = 0;
    for (let i = 0; i < 660; i++) {
      home.update(1 / 60, i / 60);
      await Promise.resolve();
      hop = Math.max(hop, avatar.setPose.mock.lastCall![0].jump ?? 0);
      yawn = Math.max(yawn, avatar.setPose.mock.lastCall![0].yawn ?? 0);
    }
    expect(yawn).toBe(routine === "windDown" ? 1 : 0);
    const spot = spotById(routine === "play" ? "play" : "bed").stand;
    expect(avatar.root.position.x).toBeCloseTo(spot.x, 1);
    expect(avatar.root.position.z).toBeCloseTo(spot.z, 1);
    if (routine === "play") expect(hop).toBeGreaterThan(0.05);
    expect(avatar.setPose.mock.lastCall![0].lie).toBe(0);
    home.dispose();
  });
});
