"""Legacy Blender source for the original animal models.

For current Koda friends run node scripts/build-koda-friends.mjs followed by
node scripts/render-koda-friends.mjs. This older exporter overwrites the GLBs.

Run with Blender: blender --background --python scripts/build-koda-avatar.py
Pass -- --avatar bunny (or fox, penguin, owl) for another character.
Add --save-blend to write the editable Blender project.
"""
import argparse
from math import cos, pi, radians, sin, sqrt
from pathlib import Path
import sys

import bpy

options = argparse.ArgumentParser()
options.add_argument("--avatar", choices=("bear", "bunny", "fox", "penguin", "owl"), default="bear")
options.add_argument("--save-blend", action="store_true")
cli_args = sys.argv[1:]
if "--" in cli_args:
    cli_args = cli_args[cli_args.index("--") + 1:]
elif "--python" in cli_args:
    cli_args = []
args = options.parse_args(cli_args)
avatar = args.avatar

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, hex_color, roughness):
    def linear(byte):
        value = byte / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    color = tuple(linear(int(hex_color[i:i + 2], 16)) for i in (0, 2, 4)) + (1,)
    result = bpy.data.materials.new(name)
    result.diffuse_color = color
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = roughness
    return result


colors = {
    # Hood, suit, lining, belly, face, blush
    "bear": ("8B43D4", "7435BF", "D895F0", "B66CE8", "FFE5BF", "F5ABA3"),
    "bunny": ("58BEAE", "369D9B", "F9AAAA", "B3E9D8", "FFF1DD", "F8A6AD"),
    "fox": ("F37A36", "C94C29", "51263B", "F4A252", "FFF1CD", "F4AA86"),
    "penguin": ("253B66", "213456", "FFB952", "F2F4FC", "FFF7EB", "F9ABAC"),
    "owl": ("8462BD", "4D397C", "BA9DDD", "F8CB8C", "D4AFF1", "F4A9C7"),
}
shell, suit, lining, bib, face_color, blush = colors[avatar]
hood = material("Hood", shell, 0.35)
body_color = material("Suit", suit, 0.48)
inner_ear = material("Lining", lining, 0.48)
belly = material("Belly", bib, 0.51)
cream = material("Face", face_color, 0.48)
pink = material("Blush", blush, 0.58)
ink = material("Dark chocolate", "2C162B", 0.34)
mouth_color = material("Mouth interior", "411D2D", 0.69)
tongue_color = material("Rose", "EE7E89", 0.53)
shine = material("Ivory highlight", "FFF8E8", 0.22)
beak = material("Golden beak", "F6A62D", 0.38) if avatar in ("penguin", "owl") else ink

def group(name, parent=None, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = at
    return obj


def ellipsoid(name, parent, at, radii, surface, roll=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20)
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.location = at
    obj.scale = radii
    obj.rotation_euler.y = radians(roll)
    obj.data.materials.append(surface)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


HEAD_RADII = (0.98, 0.70, 0.84)


def front(x, z, offset):
    width, depth, height = HEAD_RADII
    return -depth * sqrt(max(0, 1 - (x / width) ** 2 - (z / height) ** 2)) - offset


def patch(name, parent, polar, offset, surface):
    # Concentric rings follow the head's curvature, including at angled views.
    segments, rings = 64, 10
    samples = [(0, 0)] + [
        (r / rings, i * 2 * pi / segments)
        for r in range(1, rings + 1)
        for i in range(segments)
    ]

    def point(sample, opened=0):
        x, z = polar(*sample, opened)
        return x, front(x, z, offset), z

    def index(r, i):
        return 1 + (r - 1) * segments + i % segments

    faces = [(0, index(1, i), index(1, i + 1)) for i in range(segments)]
    faces.extend(
        (index(r, i), index(r + 1, i), index(r + 1, i + 1), index(r, i + 1))
        for r in range(1, rings)
        for i in range(segments)
    )
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([point(sample) for sample in samples], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(surface)
    for face in mesh.polygons:
        face.use_smooth = True
    return obj, samples, point


def face_outline(r, angle, _opened):
    x = 0.77 * r * cos(angle)
    top = max(0, sin(angle))
    dip = {"bear": 0.205, "bunny": 0.04, "fox": 0.28, "penguin": 0.17, "owl": 0.05}[avatar]
    z = -0.13 + 0.60 * r * sin(angle) - dip * r * top ** 23
    if avatar == "fox":
        x *= 0.89 - 0.23 * r * sin(angle)
    return x, z

def mouth_outline(r, angle, opened):
    x = r * cos(angle)
    z = r * sin(angle)
    width = 0.184 - 0.029 * opened
    height = (0.043 if z >= 0 else 0.057) + 0.066 * opened
    smile = 0.056 * x * x * (1 - 0.65 * opened)
    return width * x, -0.291 - 0.043 * opened + height * z + smile


def tongue_outline(r, angle, opened):
    return mouth_outline(r * 0.54, angle, opened)[0], mouth_outline(
        1, 3 * pi / 2, opened
    )[1] + (0.021 + 0.021 * opened) * (1 + 0.77 * r * sin(angle))


def speaking_patch(name, polar, offset, surface):
    obj, samples, point = patch(name, head, polar, offset, surface)
    obj.shape_key_add(name="Smile")
    shape = obj.shape_key_add(name="Open")
    for vertex, sample in zip(shape.data, samples):
        vertex.co = point(sample, opened=1)


root = group("Koda")
torso = group("Torso", root, (0, 0.04, -0.72))
ellipsoid("Suit", torso, (0, 0, -0.19), (0.65, 0.43, 0.31), body_color)
ellipsoid("Belly", torso, (0, -0.318, -0.23), (0.43, 0.18, 0.245), belly)

head = group("Head", root, (0, 0, 0.07))
ears = {
    "bear": ((0.667, 0.033, 0.651), (0.33, 0.227, 0.343), (0.681, -0.151, 0.667), (0.208, 0.089, 0.212), 0),
    "bunny": ((0.45, 0.035, 0.90), (0.22, 0.19, 0.49), (0.46, -0.121, 0.958), (0.115, 0.071, 0.33), 14),
    "fox": ((0.62, 0.025, 0.68), (0.29, 0.20, 0.43), (0.638, -0.146, 0.729), (0.171, 0.077, 0.27), 22),
    "owl": ((0.60, 0.028, 0.68), (0.237, 0.182, 0.33), (0.627, -0.123, 0.71), (0.123, 0.063, 0.20), 29),
}
for side, sign in (("L", -1), ("R", 1)):
    if avatar in ears:
        outer_at, outer_radii, inner_at, inner_radii, roll = ears[avatar]
        for label, at, radii, surface in (
            ("Ear", outer_at, outer_radii, body_color),
            ("EarLining", inner_at, inner_radii, inner_ear),
        ):
            ear = ellipsoid(f"{label}{side}", head, (sign * at[0], *at[1:]), radii, surface, sign * roll)
            if avatar in ("fox", "owl"):
                for vertex in ear.data.vertices:
                    vertex.co.x *= 1 - 0.57 * vertex.co.z

    arm = group(f"Arm{side}", torso, (sign * 0.48, -0.075, -0.091))
    ellipsoid(f"Sleeve{side}", arm, (sign * 0.071, -0.013, -0.109), (0.183, 0.223, 0.196), hood, -sign * 22)

    if avatar == "penguin":
        ellipsoid(f"Foot{side}", torso, (sign * 0.25, -0.20, -0.47), (0.171, 0.21, 0.089), beak)

ellipsoid("Hood", head, (0, 0, 0), HEAD_RADII, hood)
patch("Face", head, face_outline, 0.019, cream)
for side, sign in (("L", -1), ("R", 1)):
    x, z = sign * 0.304, 0.018
    if avatar == "owl":
        patch(f"EyeMask{side}", head,
              lambda r, a, _: (x + 0.278 * r * cos(a), z + 0.283 * r * sin(a)),
              0.026, shine)
    eye = group(f"Eye{side}", head, (x, front(x, z, 0.037 if avatar == "owl" else 0.027), z))
    ellipsoid(f"Pupil{side}", eye, (0, -0.012, 0), ((0.139 if avatar == "owl" else 0.111), 0.052, 0.135), ink, sign * 6)
    ellipsoid(f"Catchlight{side}", eye, (-0.026, -0.062, 0.052), (0.029, 0.011, 0.031), shine)
    ellipsoid(f"BounceLight{side}", eye, (0.044, -0.055, -0.045), (0.012, 0.005, 0.014), inner_ear)
    z = 0.18
    ellipsoid(f"Brow{side}", head, (x, front(x, z, 0.023), z), (0.058, 0.013, 0.013), ink, sign * 11)
    patch(
        f"Cheek{side}", head,
        lambda r, a, _: (sign * 0.502 + 0.123 * r * cos(a), -0.194 + 0.084 * r * sin(a)),
        0.023, pink,
    )

nose_size = (0.124, 0.09, 0.072) if avatar in ("penguin", "owl") else (0.091, 0.046, 0.059)
nose = ellipsoid("Nose", head, (0, front(0, -0.125, 0.037), -0.125), nose_size, beak)
if avatar == "owl":
    for vertex in nose.data.vertices:
        vertex.co.x *= 0.7 + 0.4 * vertex.co.z
if avatar == "bunny":
    for offset in (-0.031, 0.031):
        ellipsoid(f"Tooth{offset}", head, (offset, front(offset, -0.266, 0.028), -0.266), (0.027, 0.012, 0.030), shine)

speaking_patch("Mouth", mouth_outline, 0.025, mouth_color)
speaking_patch("Tongue", tongue_outline, 0.029, tongue_color)

filename = "koda" if avatar == "bear" else f"koda-{avatar}"
output = Path(__file__).resolve().parents[1] / "src/assets/models" / f"{filename}.glb"
output.parent.mkdir(parents=True, exist_ok=True)
if args.save_blend:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output.with_suffix(".blend")), compress=True)
bpy.ops.export_scene.gltf(filepath=str(output), export_animations=False)
