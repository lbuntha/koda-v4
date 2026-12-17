import * as three from "three";
import { beforeEach, expect, it, vi } from "vitest";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { loadKodaAvatar } from "../../skills/kit/world3d/avatar/loadAvatar";
import { friendAvatar } from "./friendAvatar";

vi.mock("../../skills/kit/world3d/avatar/loadAvatar", () => ({ loadKodaAvatar: vi.fn() }));
vi.mock("../../lib/shop", () => ({ ShopAPI: { item: () => ({ kind: "hat", value: "#223344" }) } }));

const load = vi.mocked(loadKodaAvatar);
const look = { avatar: "fox", items: ["cap"] } as const;
const model = () => ({ root: new three.Group(), setPose: vi.fn(), dispose: vi.fn() });
const pose = createActor({ x: 3, y: 0, z: 4 }, 1).pose();

beforeEach(() => load.mockReset());

it("drives independent dressed rigs and drops the model when approval ends", async () => {
  const world = new three.Group();
  const fallback = new three.Group();
  const first = friendAvatar(three, world, fallback);
  const second = friendAvatar(three, world, new three.Group());
  const a = model(), b = model();
  load.mockResolvedValueOnce(a).mockResolvedValueOnce(b);
  const appearance = { avatar: look.avatar, items: [...look.items] };
  first.dress(appearance);
  first.dress({ ...appearance });
  second.dress(appearance);
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(2);
  expect(load.mock.calls[0][3]?.hat).toBe("#223344");
  first.draw(pose);
  expect(a.root.position.x).toBe(3);
  expect(b.setPose).not.toHaveBeenCalled();
  expect(fallback.visible).toBe(false);
  first.dress(undefined);
  expect(fallback.visible).toBe(true);
  expect(a.dispose).toHaveBeenCalledOnce();
  expect(world.children).toEqual([b.root]);
  second.clear();
});

it("disposes late or missing models without hiding the fallback", async () => {
  const world = new three.Group();
  const fallback = new three.Group();
  const friend = friendAvatar(three, world, fallback);
  const old = model(), missing = { ...model(), standIn: true };
  load.mockResolvedValueOnce(old).mockResolvedValueOnce(missing);
  friend.dress({ avatar: "bear", items: [] });
  friend.dress({ avatar: "owl", items: [] });
  await Promise.resolve();
  friend.draw(pose);
  expect(old.dispose).toHaveBeenCalledOnce();
  expect(missing.dispose).toHaveBeenCalledOnce();
  expect(world.children).toHaveLength(0);
  expect(fallback.visible).toBe(true);
});
