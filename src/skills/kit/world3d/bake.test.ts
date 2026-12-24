import { Box3, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry } from "three";
import { expect, it } from "vitest";
import { bake, coarsen } from "./bake";

it("makes a lighter copy that keeps the size, the colours and faces turned outwards", () => {
  const two = new Group();
  for (const [x, color] of [[0, "#ff0000"], [3, "#0000ff"]] as const) {
    const ball = new Mesh(new SphereGeometry(1, 32, 24), new MeshStandardMaterial({ color }));
    ball.position.x = x;
    two.add(ball);
  }
  const whole = bake(two).geometry;
  const light = coarsen(whole, 0.3);
  const again = coarsen(light, 0.5);
  expect(light.index!.count).toBeLessThan(whole.attributes.position.count * 0.4);
  expect(again.index!.count).toBeLessThan(light.index!.count);
  const size = new Box3().setFromBufferAttribute(light.getAttribute("position") as never);
  expect(size.min.x).toBeCloseTo(-1, 1);
  expect(size.max.x).toBeCloseTo(4, 1);
  const { position, normal, color } = light.attributes;
  const paints = new Set<string>();
  for (let i = 0; i < position.count; i++) {
    paints.add(new Color(color.getX(i), color.getY(i), color.getZ(i)).getHexString());
    const x = position.getX(i) - (position.getX(i) > 1.5 ? 3 : 0);
    expect(x * normal.getX(i) + position.getY(i) * normal.getY(i) + position.getZ(i) * normal.getZ(i)).toBeGreaterThan(0.8);
  }
  expect([...paints].sort()).toEqual(["0000ff", "ff0000"]);
});
