"""Builds the learner who lives on the painted hill (flow 2026-10-28-ui-v2-landing, concepts I and J): a young
student about six heads tall with a dark bob and a straight fringe, dot eyes, a cream sweater, soft navy denim
trousers and plain shoes, on a skeleton the page poses (sky/ghibli-folk.ts).

Look-dev renders (front, three-quarter, side):  Blender -b --factory-startup -P tools/landing-3d/learner.py -- <dir>
Ship:  ... -- <dir> --ship <out.glb>, then  npx @gltf-transform/cli@4.5.1 meshopt <out.glb> public/landing/models/learner.glb

Blender is Z-up with the learner facing -Y, feet on the ground at the origin, about 1.45 units tall; their left is +X.
Bones: hips, spine, chest, neck, head, upper_arm.L/R, forearm.L/R, hand.L/R, thigh.L/R, shin.L/R, foot.L/R. The body
is one skinned mesh whose materials name the cloth (Skin, Sweater, Pants, Shoe); the head, hair and face are rigid
parts of the head bone.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SHIP = argv[argv.index("--ship") + 1] if "--ship" in argv else None
OUT_DIR = argv[0] if argv else "/tmp/learner"

COLOURS = {
    "Skin": "#f3c9a6", "Sweater": "#e6d8bf", "Pants": "#3e5378", "Shoe": "#6e5e52",
    "Hair": "#2c211d", "Eye": "#1d1715", "EyeHi": "#f6f1e8", "Brow": "#2c211d", "Mouth": "#a8473f", "Cheek": "#f2a39a",
}

# the skeleton: joint positions (x for the left side; the right mirrors it)
J = {
    "pelvis": (0, 0, 0.68), "spine": (0, 0.005, 0.85), "chest": (0, 0, 1.01), "neck": (0, 0, 1.12), "headBase": (0, 0, 1.2),
    "headTop": (0, 0, 1.42), "shoulder": (0.13, 0, 1.07), "elbow": (0.155, 0.012, 0.86), "wrist": (0.165, 0, 0.66),
    "handEnd": (0.17, -0.012, 0.58), "hip": (0.077, 0, 0.66), "knee": (0.082, -0.012, 0.37), "ankle": (0.082, 0.012, 0.085),
    "toe": (0.082, -0.115, 0.035),
}
HEAD_C, HEAD_R = Vector((0, 0, 1.275)), 0.118
# the head and hair as built, shrunk about the neck so the figure stands about six heads tall rather than chibi
HEAD_K, HEAD_PIVOT = 0.88, Vector((0, 0, 1.19))


def lin(hex_rgb):
    c = [int(hex_rgb[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def side(name, s):
    x, y, z = J[name]
    return Vector((x * s, y, z))


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = lin(COLOURS[name])
    p.inputs["Roughness"].default_value = 0.8
    return m


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def body():
    """One skin-modifier mesh through the joints, subdivided, with the cloth assigned by where each face sits."""
    names = ["pelvis", "spine", "chest", "neck", "headBase"]
    verts = [Vector(J[n]) for n in names]
    edges = [(0, 1), (1, 2), (2, 3), (3, 4)]
    radii = [(0.118, 0.088), (0.104, 0.078), (0.12, 0.084), (0.043, 0.043), (0.04, 0.04)]
    limbs = [
        (2, ["shoulder", "elbow", "wrist", "handEnd"], [(0.052, 0.052), (0.04, 0.04), (0.031, 0.029), (0.038, 0.024)]),
        (0, ["hip", "knee", "ankle", "toe"], [(0.078, 0.078), (0.058, 0.058), (0.048, 0.05), (0.048, 0.058)]),
    ]
    for s in (1, -1):
        for root, chain, rr in limbs:
            prev = root
            for n, r in zip(chain, rr):
                verts.append(side(n, s))
                radii.append(r)
                edges.append((prev, len(verts) - 1))
                prev = len(verts) - 1
    me = bpy.data.meshes.new("Body")
    me.from_pydata([tuple(v) for v in verts], edges, [])
    obj = link(bpy.data.objects.new("Body", me))
    skin = obj.modifiers.new("Skin", "SKIN")
    skin.use_smooth_shade = True
    for i, r in enumerate(radii):
        obj.data.skin_vertices[0].data[i].radius = r
    obj.data.skin_vertices[0].data[0].use_root = True
    obj.modifiers.new("Sub", "SUBSURF").levels = 2
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

    # cloth by the nearest bone segment and how far along it the face sits
    segs = [("torso", J["pelvis"], J["headBase"])]
    for s in (1, -1):
        segs += [("upper", side("shoulder", s), side("elbow", s)), ("fore", side("elbow", s), side("handEnd", s)),
                 ("thigh", side("hip", s), side("knee", s)), ("shin", side("knee", s), side("ankle", s)),
                 ("foot", side("ankle", s), side("toe", s)), ("collar", Vector(J["chest"]), side("shoulder", s))]
    mats = ["Skin", "Sweater", "Pants", "Shoe"]
    for m in mats:
        obj.data.materials.append(material(m))

    RADIUS = {"torso": 0.105, "collar": 0.05, "upper": 0.046, "fore": 0.034, "thigh": 0.068, "shin": 0.05, "foot": 0.046}

    def nearest(p):
        best = None
        for kind, a, b in segs:
            a, b = Vector(a), Vector(b)
            ab = b - a
            t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            # a face lies on its own tube's surface: distance less that tube's radius is about 0
            d = (a + ab * t - p).length - RADIUS[kind]
            if best is None or d < best[0]:
                best = (d, kind, t)
        return best[1], best[2]

    for f in obj.data.polygons:
        kind, t = nearest(f.center)
        z = f.center.z
        if kind in ("torso", "collar"):
            cloth = "Skin" if z > 1.115 else "Sweater" if z > 0.7 else "Pants"
        elif kind == "upper":
            cloth = "Sweater"
        elif kind == "fore":
            cloth = "Sweater" if t < 0.7 else "Skin"
        elif kind in ("thigh", "shin"):
            cloth = "Sweater" if z > 0.7 else "Pants" if z > 0.1 else "Shoe"
        else:
            cloth = "Shoe"
        f.material_index = mats.index(cloth)
    return obj


def ellipsoid(name, centre, scale, mat, segments=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=segments // 2, radius=1, location=centre, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(material(mat))
    return o


def on_face(x, z, lift=0.0):
    """The point of the head's front at (x, z), pushed out by lift."""
    dz = (z - HEAD_C.z) / 1.04
    y = -0.96 * math.sqrt(max(HEAD_R * HEAD_R - x * x - dz * dz, 1e-6))
    return Vector((x, y - lift, z))


def head():
    parts = []
    h = ellipsoid("Head", HEAD_C, (HEAD_R, HEAD_R * 0.96, HEAD_R * 1.04), "Skin", 40)
    # a softer jaw: the lower half narrows towards the chin
    for v in h.data.vertices:
        d = -v.co.z / HEAD_R
        if d > 0:
            v.co.x *= 1 - 0.22 * d * d
            v.co.y *= 1 - 0.08 * d * d
    parts.append(h)
    for s in (1, -1):
        parts.append(ellipsoid(f"Ear{s}", (s * 0.113, 0.01, 1.26), (0.018, 0.024, 0.03), "Skin", 16))
        parts.append(ellipsoid(f"Eye{s}", on_face(s * 0.042, 1.27, -0.004), (0.017, 0.008, 0.024), "Eye", 20))
        parts.append(ellipsoid(f"EyeHi{s}", on_face(s * 0.046, 1.28, 0.003), (0.0055, 0.003, 0.0065), "EyeHi", 12))
        parts.append(ellipsoid(f"Brow{s}", on_face(s * 0.044, 1.313, 0.0), (0.021, 0.005, 0.0045), "Brow", 12, (0, s * 0.12, 0)))
        parts.append(ellipsoid(f"Cheek{s}", on_face(s * 0.064, 1.238, -0.002), (0.017, 0.004, 0.009), "Cheek", 12))
    parts.append(ellipsoid("Nose", on_face(0, 1.255, -0.006), (0.011, 0.01, 0.012), "Skin", 12))
    parts.append(ellipsoid("Mouth", on_face(0, 1.22, -0.001), (0.012, 0.004, 0.0035), "Mouth", 12))

    # the bob: a shell over the skull, open over the face below a straight fringe, ending at the jaw
    hair = ellipsoid("Hair", HEAD_C + Vector((0, 0.01, 0.012)), (HEAD_R * 1.1, HEAD_R * 1.08, HEAD_R * 1.08), "Hair", 48)
    bm = bmesh.new()
    bm.from_mesh(hair.data)
    gone = []
    for f in bm.faces:
        c = f.calc_center_median() + hair.location
        n = f.normal
        face_window = n.y < -0.25 and c.z < 1.315 and abs(c.x) < 0.098
        below = c.z < 1.175 - 0.02 * max(0.0, n.y)
        if face_window or below:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(hair.data)
    bm.free()
    sol = hair.modifiers.new("Thick", "SOLIDIFY")
    sol.thickness = 0.012
    sol.offset = 1
    bpy.context.view_layer.objects.active = hair
    bpy.ops.object.modifier_apply(modifier="Thick")
    parts.append(hair)
    # a few locks along the fringe and at the temples, so the edge is not a ruler line
    for i, x in enumerate((-0.062, -0.02, 0.022, 0.064)):
        p = on_face(x, 1.326, 0.002)
        parts.append(ellipsoid(f"Lock{i}", p, (0.03, 0.013, 0.036), "Hair", 16, (0.2, 0, x * 2.0)))
    for s in (1, -1):
        parts.append(ellipsoid(f"Temple{s}", (s * 0.105, -0.045, 1.22), (0.03, 0.05, 0.075), "Hair", 16))
    return parts


def armature():
    arm = bpy.data.armatures.new("Rig")
    rig = link(bpy.data.objects.new("Rig", arm))
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones

    def bone(name, a, b, parent=None, connect=False):
        e = eb.new(name)
        e.head, e.tail = Vector(a), Vector(b)
        if parent:
            e.parent = eb[parent]
            e.use_connect = connect
        return e

    bone("hips", J["pelvis"], J["spine"])
    bone("spine", J["spine"], J["chest"], "hips", True)
    bone("chest", J["chest"], J["neck"], "spine", True)
    bone("neck", J["neck"], J["headBase"], "chest", True)
    bone("head", J["headBase"], J["headTop"], "neck", True)
    for s, sfx in ((1, "L"), (-1, "R")):
        bone(f"upper_arm.{sfx}", side("shoulder", s), side("elbow", s), "chest")
        bone(f"forearm.{sfx}", side("elbow", s), side("wrist", s), f"upper_arm.{sfx}", True)
        bone(f"hand.{sfx}", side("wrist", s), side("handEnd", s), f"forearm.{sfx}", True)
        bone(f"thigh.{sfx}", side("hip", s), side("knee", s), "hips")
        bone(f"shin.{sfx}", side("knee", s), side("ankle", s), f"thigh.{sfx}", True)
        bone(f"foot.{sfx}", side("ankle", s), side("toe", s), f"shin.{sfx}", True)
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    b = body()
    parts = head()
    for p in parts:
        inv = p.matrix_world.inverted()
        for v in p.data.vertices:
            w = p.matrix_world @ v.co
            v.co = inv @ (HEAD_PIVOT + (w - HEAD_PIVOT) * HEAD_K)
    rig = armature()
    # the body follows the bones by automatic weights; the head's parts ride the head bone
    for o in bpy.context.selected_objects:
        o.select_set(False)
    b.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    for p in parts:
        mw = p.matrix_world.copy()
        p.parent = rig
        p.parent_type = "BONE"
        p.parent_bone = "head"
        p.matrix_world = mw
    return rig


def look_dev(rig):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 520, 760
    scene.render.film_transparent = False
    w = bpy.data.worlds.new("W")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.7, 0.85, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8
    scene.world = w
    sun = link(bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN")))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    cam = link(bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 1.62
    scene.camera = cam
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, ang in (("front", 0), ("three-quarter", 35), ("side", 90)):
        a = math.radians(ang)
        cam.location = (math.sin(a) * 4, -math.cos(a) * 4, 0.72)
        cam.rotation_euler = (math.radians(90), 0, a)
        scene.render.filepath = os.path.join(OUT_DIR, f"learner-{name}.png")
        bpy.ops.render.render(write_still=True)
    # and a close-up of the face
    cam.data.ortho_scale = 0.42
    cam.location = (0, -4, 1.27)
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.render.resolution_x = scene.render.resolution_y = 520
    scene.render.filepath = os.path.join(OUT_DIR, "learner-face.png")
    bpy.ops.render.render(write_still=True)


rig = build()
if SHIP:
    bpy.ops.export_scene.gltf(filepath=SHIP, export_format="GLB", export_yup=True, export_apply=True, export_skins=True,
                              export_animations=False, export_materials="EXPORT")
    print("shipped", SHIP)
else:
    look_dev(rig)
    print("rendered", OUT_DIR)
