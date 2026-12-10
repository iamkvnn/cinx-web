"""Floating islands for the landing, from the source GLBs in models/ plus a few props modelled here (a study desk with
a lamp, string lights, a lantern): the hero island as a GLB that three.js lights, and transparent stills in five
lights (each lit by the matching sky photo) for the chapter islands and for the hero in lite mode.

Blender -b --factory-startup -P island.py -- hero <out.glb>
Blender -b --factory-startup -P island.py -- <hero|perch|goal|learn|graded|finish> <out.png> <dawn|day|golden|dusk|night>

"perch" is the hero still without the 3D owl, for the Keycloak theme where the Rive owl stands on it; it prints
where the owl's seat falls in the frame.

The hero GLB carries empties named light_* where three.js puts point lights, and its bulbs use a material named
"Bulb" whose emission the page turns up after dark. The stills read the sky photos' environment maps from
inputs/env (skyenv.py writes them). Only `perch` is still used: the Keycloak login's backdrop.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Matrix, Vector, noise

argv = sys.argv[sys.argv.index("--") + 1:]
KIND, OUT = argv[0], argv[1]
EXTRA = argv[2] if len(argv) > 2 else None
# the perch is built and framed exactly as the hero, only without the owl
PERCH = KIND == "perch"
if PERCH:
    KIND = "hero"
HERE = os.path.dirname(os.path.abspath(__file__))
# chapter stills come in five lights, each lit by the matching sky photo (skyenv.py) plus a sun or the lamps
VARIANTS = {
    "dawn": dict(env="dawn", sun=(4, -40, (1.0, 0.72, 0.62), 1.6), lamps=0.0),
    "day": dict(env="noon", sun=(55, -30, (1.0, 0.97, 0.92), 3.4), lamps=0.0),
    "golden": dict(env="golden", sun=(10, 45, (1.0, 0.7, 0.42), 3.2), lamps=0.0),
    "dusk": dict(env="dusk", sun=None, lamps=0.6),
    "night": dict(env=None, sun=None, lamps=1.0),
}
VARIANT = EXTRA if EXTRA in VARIANTS else "day"
NIGHT = VARIANTS[VARIANT]["lamps"] > 0
GLB = OUT.endswith(".glb")
ENV_DIR = os.path.join(HERE, "inputs/env")
MODELS = os.path.join(HERE, "models")
OWL = os.path.join(HERE, "inputs/owl.glb")
R, DEPTH = (7.0, 6.5) if KIND == "hero" else (4.2, 4.4)
SEED = {"hero": 3, "goal": 11, "learn": 12, "graded": 13, "finish": 14}[KIND]
rng = random.Random(SEED)
LIGHTS = []  # (name, location, colour hex, watts) for the night stills, and empties in the hero GLB

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.context.scene


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c]


def lerp(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


def n3(x, y, z):
    return noise.noise(Vector((x, y, z + SEED * 7.1)))


def top_h(x, y):
    r = math.hypot(x, y) / R
    return 0.45 * (R / 7) * (1 - r * r) + 0.18 * n3(x * 0.35, y * 0.35, 0.5)


# --- the island: polar rings over the top, a grass lip, then down the underside to a point -----------------------
RINGS, SEG = 14, 72
verts, cols, faces, rows = [(0.0, 0.0, top_h(0, 0))], [srgb("#8cc45e")], [], []
grass_in, grass_out = srgb("#9fd06a"), srgb("#79b44c")
soil_hi, soil_lo = srgb("#c08a5a"), srgb("#5e4335")


def wob(a):
    return 1 + 0.06 * n3(math.cos(a) * 2, math.sin(a) * 2, 1.3)


for i in range(1, RINGS + 1):
    t = i / RINGS
    row = []
    for j in range(SEG):
        a = j / SEG * math.tau
        x, y = math.cos(a) * R * t * wob(a), math.sin(a) * R * t * wob(a)
        row.append(len(verts))
        verts.append((x, y, top_h(x, y)))
        cols.append(lerp(lerp(grass_in, grass_out, t ** 2), srgb("#b7dc85"), max(0.0, n3(x * 0.4, y * 0.4, 2.0)) * 0.6))
    rows.append(row)
for s, dz, c in [(1.02, -0.25, srgb("#6aa043")), (0.98, -0.6, soil_hi)]:
    row = []
    for j in range(SEG):
        a = j / SEG * math.tau
        x, y = math.cos(a) * R * s * wob(a), math.sin(a) * R * s * wob(a)
        row.append(len(verts))
        verts.append((x, y, top_h(x, y) + dz * R / 7))
        cols.append(c)
    rows.append(row)
DOWN = 9
for i in range(1, DOWN + 1):
    t = i / DOWN
    row = []
    for j in range(SEG):
        a = j / SEG * math.tau
        jag = 1 + 0.22 * n3(math.cos(a) * 3, math.sin(a) * 3, t * 4)
        rad = R * 0.98 * (1 - t) ** 1.25 * jag
        row.append(len(verts))
        verts.append((math.cos(a) * rad, math.sin(a) * rad, -0.6 * R / 7 - DEPTH * t ** 0.9))
        cols.append(lerp(soil_hi, soil_lo, t ** 0.8))
    rows.append(row)
tip = len(verts)
verts.append((0.3, -0.2, -0.8 - DEPTH * 1.05))
cols.append(soil_lo)
for j in range(SEG):
    faces.append((0, rows[0][j], rows[0][(j + 1) % SEG]))
for r0, r1 in zip(rows, rows[1:]):
    for j in range(SEG):
        k = (j + 1) % SEG
        faces.append((r0[j], r1[j], r1[k], r0[k]))
for j in range(SEG):
    faces.append((rows[-1][j], tip, rows[-1][(j + 1) % SEG]))
me = bpy.data.meshes.new("island")
me.from_pydata(verts, [], faces)
me.shade_smooth()
attr = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
for i, c in enumerate(cols):
    attr.data[i].color = (*c, 1.0)
mat = bpy.data.materials.new("island")
mat.use_nodes = True
nt = mat.node_tree
ca = nt.nodes.new("ShaderNodeVertexColor")
ca.layer_name = "Col"
nt.links.new(ca.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
me.materials.append(mat)
scene.collection.objects.link(bpy.data.objects.new("island", me))

# a short sand path from the front edge inwards
pv, pf = [], []
for i in range(25):
    t = i / 24
    x = (-1.2 + 2.2 * math.sin(t * 2.4)) * R / 7
    y = -R * 0.98 + t * R
    for s in (-1, 1):
        px = x + s * (0.62 + 0.05 * math.sin(i * 1.7)) * max(0.7, R / 7)
        pv.append((px, y, top_h(px, y) + 0.03))
    if i:
        a = 2 * (i - 1)
        pf.append((a, a + 2, a + 3, a + 1))
pm = bpy.data.meshes.new("path")
pm.from_pydata(pv, [], pf)
pm.shade_smooth()


def material(name, colour, rough=0.7, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(colour), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*srgb(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


pm.materials.append(material("sand", "#efdcae", rough=1.0))
scene.collection.objects.link(bpy.data.objects.new("path", pm))
BULB = material("Bulb", "#fff1c9", rough=0.4, emit="#ffd58a", strength=1.0 if GLB else 9.0 * VARIANTS[VARIANT]["lamps"])


def load(name, height=None, width=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"{MODELS}/{name}.glb")
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    for o in meshes:
        m = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = m
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vs = [v.co for v in ob.data.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    s = height / (hi.z - lo.z) if height else width / max(hi.x - lo.x, hi.y - lo.y)
    ob.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))))
    ob.name = name
    return ob


def put(name, x, y, rot=0.0, z=None, **size):
    ob = load(name, **size)
    ob.location = (x, y, top_h(x, y) - 0.04 if z is None else z)
    ob.rotation_euler = (0, 0, rot)
    return ob


def scatter(items):
    for x, y, n in items:
        put(n, x, y, rng.uniform(0, math.tau), height={"fern": 1.0, "mushroom": 0.5}.get(n, 1.1))


# --- props modelled here ---------------------------------------------------------------------------------------------
def prim(kind, m, parent=None, **kw):
    getattr(bpy.ops.mesh, f"primitive_{kind}_add")(**kw)
    o = bpy.context.active_object
    o.data.materials.append(m)
    if kind != "cube":
        bpy.ops.object.shade_smooth()
    if parent:
        o.parent = parent
    return o


def group(x, y, rot, z=None):
    g = bpy.data.objects.new("group", None)
    g.location = (x, y, top_h(x, y) - 0.03 if z is None else z)
    g.rotation_euler = (0, 0, rot)
    scene.collection.objects.link(g)
    return g


def light_at(g, local, name, colour, watts):
    bpy.context.view_layer.update()
    world = g.matrix_world @ Vector(local)
    LIGHTS.append((name, world, colour, watts))


def desk(x, y, rot, s=1.0):
    """A small study desk: legs, top, a desk lamp with its bulb lit after dark, books, a mug."""
    g = group(x, y, rot)
    g.scale = (s, s, s)
    wood, dark = material("wood", "#b8814f", rough=0.8), material("deskleg", "#6b4a33", rough=0.8)
    top = prim("cube", wood, g, size=1, location=(0, 0, 0))
    top.scale = (1.5, 0.75, 0.07)
    top.location = (0, 0, 0.8)
    for lx in (-0.68, 0.68):
        for ly in (-0.3, 0.3):
            leg = prim("cube", dark, g, size=1)
            leg.scale = (0.07, 0.07, 0.78)
            leg.location = (lx, ly, 0.39)
    metal, shade = material("lampmetal", "#2b2a4a", rough=0.4, metal=0.6), material("shade", "#f5b02e", rough=0.5)
    base = prim("cylinder", metal, g, radius=0.11, depth=0.04, vertices=20)
    base.location = (0.5, 0.12, 0.855)
    arm = prim("cylinder", metal, g, radius=0.018, depth=0.62, vertices=8)
    arm.location = (0.47, 0.14, 1.15)
    arm.rotation_euler = (0.25, -0.12, 0)
    hood = prim("cone", shade, g, radius1=0.2, radius2=0.06, depth=0.22, vertices=24)
    hood.location = (0.36, 0.02, 1.42)
    hood.rotation_euler = (0.5, 0.75, 0)
    bulb = prim("uv_sphere", BULB, g, radius=0.065, segments=12, ring_count=8)
    bulb.location = (0.32, -0.01, 1.36)
    for i, colour in enumerate(["#4338ca", "#84cc16", "#e11d48"]):
        book = prim("cube", material(f"book{i}", colour, rough=0.7), g, size=1)
        book.scale = (0.42 - i * 0.04, 0.3, 0.07)
        book.location = (-0.45, 0.06, 0.875 + i * 0.075)
        book.rotation_euler = (0, 0, 0.08 * (i - 1))
    mug = prim("cylinder", material("mug", "#f5f5fb", rough=0.4), g, radius=0.06, depth=0.13, vertices=16)
    mug.location = (-0.05, -0.18, 0.9)
    lap = load("laptop", width=0.62)
    lap.parent = g
    lap.location = (0.02, 0.08, 0.835)
    lap.rotation_euler = (0, 0, math.pi)
    light_at(g, (0.32, -0.01, 1.3), "light_desk", "#ffcf87", 220)
    return g


def lantern(x, y, rot=0.0, h=1.5):
    """A post with a hanging lantern."""
    g = group(x, y, rot)
    pole = material("lamppost", "#3a2f28", rough=0.7)
    p = prim("cylinder", pole, g, radius=0.05, depth=h, vertices=10)
    p.location = (0, 0, h / 2)
    arm = prim("cube", pole, g, size=1)
    arm.scale = (0.42, 0.05, 0.05)
    arm.location = (0.18, 0, h - 0.04)
    frame = material("lanternframe", "#2b2a4a", rough=0.5, metal=0.4)
    cap = prim("cone", frame, g, radius1=0.17, radius2=0.03, depth=0.12, vertices=6)
    cap.location = (0.34, 0, h - 0.18)
    glass = prim("cylinder", BULB, g, radius=0.11, depth=0.24, vertices=6)
    glass.location = (0.34, 0, h - 0.37)
    light_at(g, (0.34, 0, h - 0.37), "light_lantern", "#ffb35c", 120)
    return g


def string_lights(a, b, sag=0.6, n=9, name="light_string"):
    """A wire between two points with small bulbs along its sag."""
    a, b = Vector(a), Vector(b)
    pts = []
    for i in range(n + 2):
        t = i / (n + 1)
        p = a.lerp(b, t)
        p.z -= sag * 4 * t * (1 - t)
        pts.append(p)
    curve = bpy.data.curves.new("wire", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.012
    sp = curve.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
    wire = bpy.data.objects.new("wire", curve)
    wire.data.materials.append(material("wirecol", "#222233", rough=0.6))
    scene.collection.objects.link(wire)
    for p in pts[1:-1]:
        bulb = prim("uv_sphere", BULB, None, radius=0.06, segments=8, ring_count=6)
        bulb.location = p - Vector((0, 0, 0.07))
    LIGHTS.append((name, pts[len(pts) // 2] - Vector((0, 0, 0.1)), "#ffd58a", 40))


# --- each island ---------------------------------------------------------------------------------------------------------
if KIND == "hero":
    put("tree-a", -3.6, 2.6, 0.6, height=7.2)
    put("tree-c", 4.2, 3.4, 2.0, height=5.4)
    put("pine-a", 1.2, 5.2, 0.2, height=6.0)
    put("bench", -0.9, 1.6, 0.25, width=2.2)
    put("signpost", -2.6, -2.8, math.radians(-15), height=2.6)
    put("goal-flag", 4.9, -1.2, 0.0, height=2.6)
    lamp = put("street-light", -4.6, -1.6, math.radians(30), height=3.6)
    put("rock-a", 5.4, 0.6, 1.0, height=1.3)
    put("rock-b", -5.4, -0.6, 0.4, height=1.0)
    desk(2.0, 0.6, math.radians(-14), s=1.25)
    lantern(-1.8, -4.4, math.radians(200), h=1.5)
    string_lights((-3.4, 2.4, 4.6), (1.1, 5.0, 4.2), sag=0.7, n=10)
    scatter([(-4.6, 0.8, "bush-flowers"), (2.6, -3.6, "flowers-a"), (3.6, -2.4, "flowers-b"), (-1.8, 3.8, "bush"),
             (-5.2, 3.0, "fern"), (5.6, 2.6, "bush-flowers"), (-0.4, -5.2, "grass-tall"), (1.6, -5.6, "flowers-b"),
             (-3.6, -4.6, "grass-wispy"), (3.0, 4.6, "mushroom")])
    LIGHTS.append(("light_street", lamp.location + Vector((0, 0, 3.45)), "#ffc77a", 60))
elif KIND == "goal":
    put("signpost", -0.4, 0.2, math.radians(-20), height=2.8)
    put("backpack", 1.3, -0.4, math.radians(25), height=0.9)
    put("goal-flag", 2.2, 1.8, 0.0, height=1.6)
    put("pine-a", -2.0, 2.0, 0.3, height=4.6)
    lantern(-1.6, -0.9, math.radians(20), h=1.6)
    scatter([(-2.6, -1.4, "flowers-a"), (2.6, -1.2, "flowers-b"), (0.4, 2.6, "bush"), (-0.6, -2.6, "grass-tall")])
elif KIND == "learn":
    put("tree-a", -1.8, 1.8, 0.6, height=4.7)
    desk(0.4, 0.3, math.radians(-10), s=1.3)
    string_lights((-1.7, 1.6, 3.6), (2.6, 1.6, 2.4), sag=0.5, n=7)
    scatter([(2.6, 1.6, "bush-flowers"), (-2.6, -0.6, "fern"), (2.4, -1.8, "flowers-a"), (-1.4, -2.6, "mushroom")])
elif KIND == "graded":
    board = put("ad-board", 0.2, 0.6, 0.0, height=3.0)
    # a dark code screen with green ticks over the board's blank panel
    import numpy as np
    S = 256
    px = np.zeros((S, S, 4), dtype=np.float32)
    px[...] = (*srgb("#16143a"), 1)
    r2 = random.Random(5)
    for k in range(9):
        y0 = S - 28 - k * 25
        x0 = 20 + (12 if k % 3 else 0)
        w = r2.randint(70, 170)
        colour = srgb(["#a5b4fc", "#c4b5fd", "#a3e635", "#f9a8d4"][k % 4])
        px[y0 - 7:y0, x0:x0 + w] = (*colour, 1)
        if k in (2, 5, 8):
            px[y0 - 9:y0 + 2, S - 40:S - 22] = (*srgb("#16a34a"), 1)
    img = bpy.data.images.new("code", S, S)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    cm = bpy.data.materials.new("code")
    cm.use_nodes = True
    tex = cm.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    out = cm.node_tree.nodes["Principled BSDF"]
    cm.node_tree.links.new(tex.outputs["Color"], out.inputs["Base Color"])
    cm.node_tree.links.new(tex.outputs["Color"], out.inputs["Emission Color"])
    out.inputs["Emission Strength"].default_value = 1.6 if NIGHT else 0.35
    bpy.ops.mesh.primitive_plane_add(size=1)
    screen = bpy.context.active_object
    screen.data.materials.append(cm)
    bpy.context.view_layer.update()
    white = {i for i, s in enumerate(board.material_slots) if s.material and s.material.name.startswith("Material")}
    pts = [board.matrix_world @ board.data.vertices[v].co for p in board.data.polygons if p.material_index in white
           for v in p.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    screen.scale = ((hi.x - lo.x) * 0.96, (hi.z - lo.z) * 0.96, 1)
    screen.rotation_euler = (math.pi / 2, 0, 0)
    screen.location = ((lo.x + hi.x) / 2, lo.y - 0.03, (lo.z + hi.z) / 2)
    LIGHTS.append(("light_screen", Vector(((lo.x + hi.x) / 2, lo.y - 0.6, (lo.z + hi.z) / 2)), "#a5b4fc", 25))
    street = put("street-light", -2.0, 0.0, 0.3, height=3.6)
    LIGHTS.append(("light_street", street.location + Vector((0, 0, 3.4)), "#ffc77a", 160))
    put("rock-a", 2.2, 0.8, 1.0, height=1.2)
    put("tree-c", 1.4, 2.6, 2.0, height=4.0)
    scatter([(-2.4, -1.6, "flowers-b"), (2.6, -1.4, "grass-tall"), (0.4, -2.4, "flowers-a"), (-2.8, 1.8, "bush")])
elif KIND == "finish":
    put("goal-flag", 1.2, 0.6, 0.0, height=3.2)
    put("rock-b", -0.8, 0.0, 0.4, height=1.1)
    put("trophy", -0.8, 0.0, 0.0, z=top_h(-0.8, 0.0) + 1.05, height=1.0)
    put("pine-b", -2.2, 2.2, 0.2, height=5.0)
    string_lights((-2.0, 2.0, 3.3), (1.2, 0.7, 2.9), sag=0.5, n=7)
    lantern(2.4, -1.2, math.radians(160), h=1.3)
    scatter([(2.8, 1.4, "flowers-a"), (-2.4, -1.6, "bush-flowers"), (0.6, -2.6, "flowers-b"), (-0.2, 2.6, "fern")])

if GLB:
    for name, loc, _, _ in LIGHTS:
        e = bpy.data.objects.new(name, None)
        e.location = loc
        scene.collection.objects.link(e)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True)
    sys.exit(0)

OWL_SEAT = (-0.6, 1.55, 0.95)
if KIND == "hero" and not PERCH:
    # the lite-mode still carries the owl where three.js seats it on the island (three.js (x, y, z) is Blender (x, -z, y))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=OWL)
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.name.startswith("dots") or (o.parent and o.parent.name.startswith("dots")):
            bpy.data.objects.remove(o, do_unlink=True)
    root = next(o for o in bpy.data.objects if o.name == "owl" and o.parent is None)
    root.location = OWL_SEAT
    root.scale = (1.6, 1.6, 1.6)

scene.render.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 64
for attr_, val in (("use_shadows", True), ("use_raytracing", True)):
    if hasattr(scene.eevee, attr_):
        setattr(scene.eevee, attr_, val)
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = scene.render.resolution_y = 1100 if KIND == "hero" else 900
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
d = 24 if KIND == "hero" else 17.5
# the hero is seen as in full mode: 0.42 rad above, turned 0.4 rad (three.js rig.rotation.y = -0.4)
az = 0.4 if KIND == "hero" else 0.0
cam.location = (-d * math.cos(0.42) * math.sin(az), -d * math.cos(0.42) * math.cos(az), d * math.sin(0.42))
cam.rotation_euler = (Vector((0, 0, -0.6 * R / 7)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
if PERCH:
    from bpy_extras.object_utils import world_to_camera_view

    bpy.context.view_layer.update()
    seat = world_to_camera_view(scene, cam, Vector(OWL_SEAT))
    print(f"owl seat: x={seat.x:.4f} y={1 - seat.y:.4f} (from the top left)")


def light_and_render():
    """The sun, the sky photo as the world, the lamps and their bloom; then the render."""
    sun =bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    scene.collection.objects.link(sun)
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    scene.world = w
    v = VARIANTS[VARIANT]
    if v["env"]:
        # the sky photo itself lights the island, so its colours match the page's sky at that hour
        envn = w.node_tree.nodes.new("ShaderNodeTexEnvironment")
        envn.image = bpy.data.images.load(f"{ENV_DIR}/{v['env']}.webp")
        w.node_tree.links.new(envn.outputs["Color"], bg.inputs[0])
        bg.inputs[1].default_value = 1.15
    else:
        bg.inputs[0].default_value = (*srgb("#2a3470"), 1)
        bg.inputs[1].default_value = 0.9
    if v["sun"]:
        el, az, colour, energy = v["sun"]
        sun.data.energy = energy
        sun.data.color = colour
        sun.data.angle = math.radians(6)
        sun.rotation_euler = (math.radians(90 - el), 0, math.radians(az))
    elif VARIANT == "night":
        # blue moonlight from the upper left
        sun.data.energy = 1.4
        sun.data.color = (0.55, 0.66, 1.0)
        sun.data.angle = math.radians(4)
        sun.rotation_euler = (math.radians(40), math.radians(-35), math.radians(20))
    else:
        sun.data.energy = 0.0
    if NIGHT:
        # every lamp on and blooming
        for name, loc, colour, watts in LIGHTS:
            lt = bpy.data.objects.new(name, bpy.data.lights.new(name, "POINT"))
            lt.data.energy = watts * 1.6 * v["lamps"]
            lt.data.color = srgb(colour)
            lt.data.shadow_soft_size = 0.15
            # each light sits inside its own shade or glass, which would otherwise swallow it
            lt.data.use_shadow = False
            lt.location = loc
            scene.collection.objects.link(lt)
        tree = bpy.data.node_groups.new("comp", "CompositorNodeTree")
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        rl = tree.nodes.new("CompositorNodeRLayers")
        gl = tree.nodes.new("CompositorNodeGlare")
        gl.inputs["Type"].default_value = "Bloom"
        gl.inputs["Threshold"].default_value = 0.8
        gl.inputs["Strength"].default_value = 0.9
        out = tree.nodes.new("NodeGroupOutput")
        tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
        tree.links.new(gl.outputs["Image"], out.inputs[0])
        scene.compositing_node_group = tree
    scene.render.filepath = OUT
    bpy.ops.render.render(write_still=True)


light_and_render()
