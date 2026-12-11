import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { bindMazeAvatar, discoveryPose } from "./mazeAvatar";

describe("the maze avatar", () => {
  it("lands in place and settles after a discovery hop", () => {
    expect(discoveryPose(0, false).jump).toBe(0);
    expect(discoveryPose(0.19, false).jump).toBeGreaterThan(0.14);
    expect(discoveryPose(0.43, false)).toMatchObject({ jump: 0 });
    expect(discoveryPose(0.43, false).landing).toBeGreaterThan(0.9);
    expect(discoveryPose(1, false)).toEqual({ delight: 0, jump: 0, wave: 0, landing: 0 });
  });

  it("still smiles when reduced motion is enabled", () => {
    expect(discoveryPose(0.19, true)).toEqual({ delight: 1, jump: 0, wave: 0, landing: 0 });
  });

  it("adds longer paws to shoulder nodes and animates the face", () => {
    const model = new Group();
    const makeNode = (name: string) => {
      const node = new Object3D();
      node.name = name;
      model.add(node);
      return node;
    };
    const shoulder = makeNode("ArmL");
    const eye = makeNode("EyeL");
    const mouth = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    mouth.name = "Mouth";
    mouth.morphTargetInfluences = [0];
    model.add(mouth);

    const pose = bindMazeAvatar(model, "#8d55d4", "#d7b2fb");
    expect(Math.min(...shoulder.children.map((piece) => piece.position.y))).toBeLessThan(-0.5);
    pose({ stride: 0, blink: 1, ...discoveryPose(1, false) });
    expect(eye.scale.y).toBeLessThan(0.1);
    pose({ stride: 0, blink: 0, ...discoveryPose(0.25, false) });
    expect(shoulder.rotation.z).toBeLessThan(-1);
    expect(mouth.morphTargetInfluences[0]).toBeGreaterThan(0.6);
    pose({ stride: 0, blink: 0, ...discoveryPose(1, false) });
    expect(eye.scale.y).toBe(1);
    expect(mouth.morphTargetInfluences[0]).toBe(0);
  });
});
