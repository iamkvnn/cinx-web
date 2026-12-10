"""Builds the cinx owl ("Cu nau") that sits on the landing's hero island: one fused body with painted feathers, set-in
amber eyes with lids, two-segment wings, the indigo scarf, and its motion clips; exports it for the page.

Ship (what the page loads):
  Blender -b --factory-startup -P tools/landing-3d/owl.py -- C <scratch dir> eevee M4 --ship <out.glb>
  npx @gltf-transform/cli@4.5.1 meshopt <out.glb> tools/landing-3d/inputs/owl.glb
Look-dev renders:  ... -- <A|B|C> <out dir> [eevee|cycles|both] [M1..M5]   (directions and eye styles below)
Clip sheet:        ... -- C <scratch dir> eevee M4 --sheet <dir>             (one webm per clip)

Directions (all keep the brown body, cream belly, indigo scarf with its knot and the brows); C is the one shipped:
  A  plush: round, very large eyes, fluffy fused tufts at the chest, crown and ears
  B  storybook bird: a facial ruff, layered wing feathers, visible talons, feather ear tufts
  C  clean: smooth sculpted shapes, the feathers painted and baked, a strong simple silhouette
The page drives where the owl is and where it looks (landing/sky/owl-motion.ts); the clips move its parts. Pivots:
lift, squash, head, eyeL/R (+Lid), beak, browL/R, wingL/R (+Tip), tailFront, tailBack.
Blender is Z-up with the owl facing -Y, feet at the origin, about 1.4 units tall.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SHIP = argv[argv.index("--ship") + 1] if "--ship" in argv else None
SHEET = argv[argv.index("--sheet") + 1] if "--sheet" in argv else None
argv = [a for i, a in enumerate(argv) if a not in ("--ship", "--sheet") and (i == 0 or argv[i - 1] not in ("--ship", "--sheet"))]
FPS = 30
DIRECTION = argv[0] if argv else "C"
OUT_DIR = argv[1] if len(argv) > 1 else "/tmp/owl2"
ENGINES = {"eevee": ["eevee"], "cycles": ["cycles"], "both": ["eevee", "cycles"]}[argv[2] if len(argv) > 2 else "eevee"]
EYES = argv[3] if len(argv) > 3 else "M2"
ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "inputs/env/noon.webp")
rng = random.Random(7)


def lin(hex_rgb):
    c = [((hex_rgb >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


BROWN, BROWN_DARK, BELLY, FACE, RIM = lin(0x7E5434), lin(0x4F3322), lin(0xF2E2C4), lin(0xFAF0DF), lin(0xC79E6E)
BAR, BEAK, CLAW, INDIGO = lin(0x6B4F38), lin(0xE8A04A), lin(0x4A4048), lin(0x4338CA)
WOOL_LIGHT, WOOL_DARK, TAIL_TOP, TAIL_END = lin(0x6A61F0), lin(0x302A96), lin(0x574EE8), lin(0x332C9C)

# per direction: body and head proportions, eye size, which detail modules run
STYLE = {
    "A": dict(body=(0.43, 0.41, 0.43), body_z=0.43, head=(0.43, 0.39, 0.37), head_z=0.98, eye=0.13, lid=0.04,
              tufts=True, ruff=False, wing="feathers", wing_scale=0.82, talons=False, ears="fluff"),
    "B": dict(body=(0.37, 0.34, 0.47), body_z=0.45, head=(0.40, 0.36, 0.34), head_z=1.0, eye=0.1, lid=0.08,
              tufts=False, ruff=True, wing="feathers", wing_scale=1.08, talons=True, ears="feathers"),
    "C": dict(body=(0.40, 0.37, 0.44), body_z=0.43, head=(0.41, 0.37, 0.35), head_z=0.97, eye=0.13, lid=0.04,
              tufts=False, ruff=False, wing="smooth", wing_scale=0.95, talons=False, ears="smooth"),
}[DIRECTION]

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.context.scene
col = scene.collection


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return [x + (y - x) * t for x, y in zip(a, b)]


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def link(obj, parent=None):
    col.objects.link(obj)
    obj.parent = parent
    return obj


def shade_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


# ----------------------------------------------------------------------------------------------------------- materials
def principled(name, rgb=None, rough=0.6, vertex=False, sheen=0.0, sss=0.0, coat=0.0, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Metallic"].default_value = metal
    if vertex:
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "Col"
        nt.links.new(vc.outputs["Color"], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*rgb, 1)
    return m


def feather_shader(m, scale=(6, 6, 9), depth=0.0, strength=0.03):
    """Overlapping feather scales: Voronoi cells stretched downward darken at their edges and are bumped."""
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    vc = next(n for n in nt.nodes if n.type == "VERTEX_COLOR")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    vo.feature = "DISTANCE_TO_EDGE"
    vo.inputs["Randomness"].default_value = 0.85
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 60
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.0, 0.12
    ramp.color_ramp.elements[0].color = (1 - depth, 1 - depth, 1 - depth, 1)
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = 1
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.01
    fine = nt.nodes.new("ShaderNodeBump")
    fine.inputs["Strength"].default_value = 0.03
    fine.inputs["Distance"].default_value = 0.002
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], vo.inputs["Vector"])
    nt.links.new(vo.outputs["Distance"], ramp.inputs["Fac"])
    nt.links.new(vc.outputs["Color"], mul.inputs[6])
    nt.links.new(ramp.outputs["Color"], mul.inputs[7])
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.05
    aoramp = nt.nodes.new("ShaderNodeMapRange")
    aoramp.inputs["To Min"].default_value = 0.72
    nt.links.new(ao.outputs["AO"], aoramp.inputs["Value"])
    shade = nt.nodes.new("ShaderNodeMix")
    shade.data_type, shade.blend_type = "RGBA", "MULTIPLY"
    shade.inputs["Factor"].default_value = 1.0
    nt.links.new(mul.outputs[2], shade.inputs[6])
    nt.links.new(aoramp.outputs["Result"], shade.inputs[7])
    nt.links.new(shade.outputs[2], b.inputs["Base Color"])
    nt.links.new(vo.outputs["Distance"], bump.inputs["Height"])
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], fine.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], fine.inputs["Normal"])
    nt.links.new(fine.outputs["Normal"], b.inputs["Normal"])
    return m


def paint(obj, fn):
    mesh = obj.data
    attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    mw = obj.matrix_world
    for v in mesh.vertices:
        attr.data[v.index].color = (*fn(mw @ v.co, (mw.to_3x3() @ v.normal).normalized()), 1)


# ----------------------------------------------------------------------------------------------------------- body
root = link(bpy.data.objects.new("owl", None))
lift = link(bpy.data.objects.new("lift", None), root)
squash = link(bpy.data.objects.new("squash", None), lift)
HEAD_Z = STYLE["head_z"]
EYE_Z = HEAD_Z - 0.01
head = link(bpy.data.objects.new("head", None), squash)
head.location = (0, 0, HEAD_Z)


def metaball_mesh(name, elements, parent, voxel=0.008, relax=10):
    """A soft solid from ellipsoids (centre, radii, rotation): the positives fused by a voxel remesh, the negatives cut
    out with a boolean, then smoothed so every seam rounds off like a smooth union."""
    def ellipsoids(parts):
        bm = bmesh.new()
        for co, size, rot in parts:
            m = Matrix.Translation(co) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))
            bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1, matrix=m)
        me = bpy.data.meshes.new(name + "Part")
        bm.to_mesh(me)
        bm.free()
        return me

    def bake(ob):
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        ob.modifiers.clear()
        ob.data = me
        zs = [v.co.z for v in me.vertices] or [0]
        ys = [v.co.y for v in me.vertices] or [0]
        print(f"OWL2_MESH {name} verts={len(me.vertices)} z={min(zs):.2f}..{max(zs):.2f} y={min(ys):.2f}..{max(ys):.2f}")

    out = link(bpy.data.objects.new(name, ellipsoids([(e[1], e[3], e[4]) for e in elements if not e[5]])), parent)
    rm = out.modifiers.new("fuse", "REMESH")
    rm.mode, rm.voxel_size = "VOXEL", voxel
    bake(out)
    # negatives press dishes into the surface: a vertex inside one moves out to its surface, away from its centre
    for co, size, _ in [(e[1], e[3], e[4]) for e in elements if e[5]]:
        c, r = Vector(co), Vector(size)
        for v in out.data.vertices:
            q = Vector(((v.co.x - c.x) / r.x, (v.co.y - c.y) / r.y, (v.co.z - c.z) / r.z))
            if 1e-6 < q.length < 1:
                q.normalize()
                v.co = Vector((c.x + q.x * r.x, c.y + q.y * r.y, c.z + q.z * r.z))
    sm = out.modifiers.new("relax", "SMOOTH")
    sm.factor, sm.iterations = 0.6, relax
    bake(out)
    return shade_smooth(out)


bx, by, bz = STYLE["body"]
hx, hy, hz = STYLE["head"]
E = 0.12  # eye spacing from the centre line is ~E + eye radius
elements = [
    ("ELLIPSOID", (0, 0, STYLE["body_z"]), 1.0, (bx, by, bz), (0, 0, 0), False, 2.0),
    ("ELLIPSOID", (0, -0.02, STYLE["body_z"] - 0.12), 1.0, (bx * 0.94, by * 0.95, bz * 0.62), (0, 0, 0), False, 2.0),
    ("ELLIPSOID", (0, 0, HEAD_Z), 1.0, (hx, hy, hz), (0, 0, 0), False, 2.0),
    ("ELLIPSOID", (0, 0.02, (HEAD_Z + STYLE["body_z"]) / 2 + 0.08), 1.0, (bx * 0.86, by * 0.86, 0.2), (0, 0, 0), False, 2.0),
]
if STYLE["ears"] == "smooth":
    for s in (1, -1):
        elements.append(("ELLIPSOID", (s * hx * 0.62, 0.02, HEAD_Z + hz * 0.78), 1.0, (0.08, 0.07, 0.15),
                         (0, s * 0.5, 0), False, 2.0))
if DIRECTION == "A":
    for s in (1, -1):  # chubby cheeks
        elements.append(("ELLIPSOID", (s * 0.24, -0.25, HEAD_Z - 0.17), 1.0, (0.15, 0.13, 0.12), (0, 0, 0), False, 2.0))
    # plush fluff: rounded bumps fused into the surface, along the belly's rim, over the crown and as soft ear tufts
    for k in range(15):
        a = math.radians(-62 + 124 * k / 14)
        z = STYLE["body_z"] + 0.1 + 0.05 * math.sin(k * 1.7)
        elements.append(("ELLIPSOID", (math.sin(a) * bx * 0.93, -math.cos(a) * by * 0.93, z), 1.0, (0.06, 0.05, 0.075),
                         (0, 0, -a), False, 2.0))
    for k in range(9):
        a = 2 * math.pi * k / 9
        elements.append(("ELLIPSOID", (math.cos(a) * hx * 0.45, math.sin(a) * hy * 0.45 + 0.04, HEAD_Z + hz * 0.9),
                         1.0, (0.08, 0.08, 0.06), (0, 0, 0), False, 2.0))
    for s in (1, -1):  # soft ear tufts: two rounded bumps leaning out
        for k in range(2):
            elements.append(("ELLIPSOID", (s * (hx * 0.58 + 0.035 * k), 0.02, HEAD_Z + hz * 0.82 + 0.06 * (1 - k)), 1.0,
                             (0.07, 0.06, 0.1), (0, s * (0.45 + 0.15 * k), 0), False, 2.0))
if STYLE["ruff"]:
    # the facial ruff: a ring of small rounded feather tips round the face disc
    for k in range(26):
        a = math.radians(-150 + 300 * k / 25)
        for s in (1, -1):
            r = STYLE["eye"] + 0.07
            x, z = s * (E + 0.03) + s * abs(math.sin(a)) * r, EYE_Z + math.cos(a) * r
            if abs(x) < 0.06 and z < EYE_Z:
                continue
            elements.append(("ELLIPSOID", (x, -hy * 0.95 + 0.03, z), 1.0, (0.02, 0.018, 0.022), (0, 0, 0), False, 2.0))
body = metaball_mesh("body", elements, squash)


def surface(obj, origin, direction):
    """Where a ray from outside hits obj, in world space, and the normal there."""
    inv = obj.matrix_world.inverted()
    o, d = inv @ Vector(origin), (inv.to_3x3() @ Vector(direction)).normalized()
    hit, loc, normal, _ = obj.ray_cast(o, d)
    if not hit:
        raise RuntimeError(f"no surface from {origin} along {direction}")
    return obj.matrix_world @ loc, (obj.matrix_world.to_3x3() @ normal).normalized()



def face_dist(x, z):
    """Signed distance to the heart-shaped face disc (two discs round the eyes, a point under the beak)."""
    r = STYLE["eye"] + 0.075
    a, b = math.hypot(x - E - 0.03, z - EYE_Z) - r, math.hypot(x + E + 0.03, z - EYE_Z) - r
    k = 0.06
    h = max(0.0, min(1.0, 0.5 + 0.5 * (b - a) / k))
    discs = b + (a - b) * h - k * h * (1 - h)
    t = max(0.0, min(1.0, (EYE_Z - 0.05 - z) / 0.2))
    chin = abs(x) - 0.12 * (1 - t) if EYE_Z - 0.25 < z < EYE_Z - 0.04 else 1.0
    h = max(0.0, min(1.0, 0.5 + 0.5 * (chin - discs) / 0.05))
    return chin + (discs - chin) * h - 0.05 * h * (1 - h)


CHEVRONS = [(x + rng.uniform(-0.02, 0.02), z + rng.uniform(-0.015, 0.015))
            for row, z in enumerate(STYLE["body_z"] + bz * k for k in (0.32, 0.18, 0.04, -0.1, -0.24, -0.38))
            for x in [(-0.21 + 0.105 * i + (0.05 if row % 2 else 0)) * (1 - 0.15 * row / 5) for i in range(5)]
            if abs(x) < bx * 0.6]


def hash2(i, j):
    """A repeatable pseudo-random number in [0, 1) for an integer cell."""
    return (math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1.0


def feather_rows(p, row_h, width):
    """Fish-scale feather rows round the body: 1 on the soft dark edge at the bottom of each feather, else 0."""
    a = math.atan2(p.x, -p.y)
    u = a * max(0.15, math.hypot(p.x, p.y))
    row = math.floor(p.z / row_h)
    off = (row % 2) * 0.5 * width
    col = math.floor((u + off) / width)
    lx = (u + off) / width - col - 0.5
    lz = p.z / row_h - row
    edge_z = 0.12 + 0.75 * (2 * lx) ** 2  # a U-shaped lower edge
    return smooth(0.13, 0.0, abs(lz - edge_z)) * (1 if lz > 0.05 else 0.4), (row, col, lx, lz)


def mottle(p):
    """Low-frequency colour variation, about ±7%, so no area is flat."""
    return 1 + 0.07 * math.sin(p.x * 9.1 + p.z * 4.3) * math.sin(p.y * 7.7 - p.z * 6.1)


EYE_RING = {"M1": 0.9, "M2": 0.7, "M3": 0.5}.get(EYES, 0.0)


def body_colour(p, n):
    front = smooth(0.0, -0.25, p.y)
    # cream belly: an oval on the front of the body, fading into the brown at its rim
    belly = smooth(1.0, 0.7, (p.x / (bx * 0.72)) ** 2 + ((p.z - STYLE["body_z"] + 0.05) / (bz * 0.85)) ** 2) * front
    c = mix(BROWN, BELLY, belly)
    # brown bars across the belly, broken up so they read as feathers, not stripes
    # small brown chevrons scattered over the belly, the way an owl's breast is marked
    marks = min((min(math.hypot(p.x - mx - 0.025, p.z - mz - 0.012), math.hypot(p.x - mx + 0.025, p.z - mz - 0.012),
                     abs(p.z - mz - 0.5 * abs(p.x - mx)) + max(0.0, abs(p.x - mx) - 0.03)) for mx, mz in CHEVRONS),
                default=1.0)
    c = mix(c, BAR, belly * smooth(0.013, 0.005, marks) * 0.55)
    # face disc and its rim; the crown and the back a shade darker
    d = face_dist(p.x, p.z) if p.z > EYE_Z - 0.3 else 1.0
    face = smooth(0.012, -0.012, d) * smooth(-0.05, -0.25, p.y)
    c = mix(c, FACE, face)
    rim = smooth(-0.05, -0.012, d) * smooth(0.02, 0.0, d) * smooth(-0.05, -0.25, p.y)
    if STYLE["ruff"]:
        scallop = 0.5 + 0.5 * math.cos(math.atan2(p.z - EYE_Z, abs(p.x) - E - 0.03) * 13)
        rim = smooth(-0.06 - 0.02 * scallop, -0.02, d) * smooth(0.03, 0.0, d) * smooth(-0.05, -0.25, p.y)
    c = mix(c, RIM if not STYLE["ruff"] else mix(BROWN, BROWN_DARK, 0.5), rim * (0.7 if not STYLE["ruff"] else 0.6))
    c = mix(c, BROWN_DARK, smooth(HEAD_Z + 0.15, HEAD_Z + 0.4, p.z) * 0.6 + smooth(0.05, 0.35, p.y) * 0.25)
    # feather scallops and pale speckles on the brown (not on the face or the belly)
    brown_area = (1 - belly) * (1 - face)
    on_head = p.z > STYLE["body_z"] + bz * 0.75
    edge, (row, col, lx, lz) = feather_rows(p, 0.045 if on_head else 0.062, 0.07 if on_head else 0.095)
    c = mix(c, BROWN_DARK, edge * 0.45 * brown_area)
    if hash2(row, col) > 0.7 and p.y > -0.15:
        spot = smooth(0.16, 0.08, math.hypot(lx * 1.4, lz - 0.55))
        c = mix(c, mix(BELLY, BROWN, 0.25), spot * 0.7 * brown_area * smooth(STYLE["body_z"], STYLE["body_z"] + 0.2, p.z))
    c = [x * mottle(p) for x in c]
    for sx in (1, -1):
        de = math.hypot(p.x - sx * (E + 0.03), p.z - EYE_Z)
        ring = smooth(STYLE["eye"] * 1.32, STYLE["eye"] * 1.05, de) * smooth(-0.05, -0.25, p.y)
        c = mix(c, BROWN_DARK, ring * EYE_RING)
    return c


paint(body, body_colour)
feather = feather_shader(principled("Feathers", vertex=True, rough=0.72, sheen=0.2, sss=0.05),
                         depth=0.0)
body.data.materials.append(feather)

# ----------------------------------------------------------------------------------------------------------- eyes
# eye styles: iris colour stops by distance from the eye's front axis (1 = the eye's radius), how strong the dark
# eye-ring painted round the socket is, and the catchlights (x, z on the eye, size)
EYE_STYLE = {
    "M1": dict(stops=[(0.0, 0x07070C), (0.5, 0x07070C), (0.55, 0x3B33B8), (0.76, 0x6C66E6), (0.83, 0x14122E), (1.0, 0x14122E)],
               ring=0.9, glints=((-0.34, 0.38, 0.17), (0.3, -0.3, 0.06))),
    "M2": dict(stops=[(0.0, 0x07070C), (0.34, 0x07070C), (0.39, 0x2A2490), (0.6, 0x4B43C8), (0.78, 0x8079EA), (0.86, 0x17153A),
                      (1.0, 0x17153A)],
               ring=0.7, glints=((-0.34, 0.38, 0.17), (0.3, -0.3, 0.06))),
    "M3": dict(stops=[(0.0, 0x080812), (0.72, 0x0B0A1C), (0.79, 0x2E2898), (0.9, 0x17153A), (1.0, 0x17153A)],
               ring=0.5, glints=((-0.3, 0.35, 0.2),)),
    # warm irises: amber like a real owl's, or a deep brown close to a bead
    "M4": dict(stops=[(0.0, 0x0A0806), (0.27, 0x0A0806), (0.3, 0x9A5420), (0.43, 0xC98A3C), (0.53, 0xE2B05E),
                      (0.58, 0x3A2412), (0.63, 0x3A2412), (0.67, 0xFAF0DF), (1.0, 0xFAF0DF)],
               ring=0.0, glints=((-0.22, 0.26, 0.11),)),
    "M5": dict(stops=[(0.0, 0x090706), (0.56, 0x090706), (0.6, 0x4A2E1A), (0.76, 0x7C5232), (0.84, 0x24170E),
                      (1.0, 0x24170E)],
               ring=0.0, glints=((-0.32, 0.36, 0.17), (0.3, -0.3, 0.06))),
}[EYES]


def ramp_colour(stops, t):
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        if t <= p1:
            return mix(c0, c1, smooth(p0, p1, t) if p1 > p0 else 1)
    return stops[-1][1]


def eye_material():
    """The iris lives in the eye's vertex colours; a light clear coat gives a soft wet highlight."""
    m = principled("Eye", vertex=True, rough=0.5, coat=0.35)
    m.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.12
    return m


EYE_R = STYLE["eye"]
EMBED, FLAT = 0.45, 0.6  # eye centre depth behind the face and front-back squash, in eye radii
eye_m = eye_material()
glint_m = principled("Glint", (1, 1, 1), rough=0.2)
eyeline_m = principled("EyeLine", lin(0x3B2617), rough=0.5)
glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
glint_m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.6
lid_m = feather
for name, s in (("eyeL", 1), ("eyeR", -1)):
    target_x = s * (E + 0.03)
    hit, nrm = surface(body, (target_x, -2, EYE_Z), (0, 1, 0))
    centre = hit + Vector((0, 1, 0)) * EYE_R * EMBED  # set into the face: only a shallow dome shows
    pivot = link(bpy.data.objects.new(name, None), head)
    pivot.location = centre - head.location
    # the eyes look forward with a slight toe-out, like an owl's
    pivot.rotation_euler = (0, 0, s * math.radians(18))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=32, location=(0, 0, 0))
    ball = shade_smooth(bpy.context.active_object)
    ball.name = name + "Ball"
    ball.parent = pivot
    ball.location = (0, 0, 0)
    # the pole (the pupil) turned to look straight ahead, a touch inward, whatever the eyeball's toe-out; the mesh
    # rings then circle the pupil, so its edge stays crisp
    look_angle = -(pivot.rotation_euler.z + s * math.radians(3))
    ball.data.transform(Matrix.Diagonal((EYE_R, EYE_R * FLAT, EYE_R, 1)) @ Matrix.Rotation(look_angle, 4, "Z")
                        @ Matrix.Rotation(math.radians(90), 4, "X"))
    iris_stops = [(pos, lin(hexc)) for pos, hexc in EYE_STYLE["stops"]]
    attr = ball.data.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    gaze = Vector((math.sin(look_angle), -math.cos(look_angle), 0))
    for v in ball.data.vertices:
        d = Vector((v.co.x / EYE_R, v.co.y / (EYE_R * FLAT), v.co.z / EYE_R)).normalized()
        c = d.dot(gaze)
        r = math.sqrt(max(0.0, 1 - c * c)) if c > 0 else 1.0
        attr.data[v.index].color = (*ramp_colour(iris_stops, r), 1)
    ball.data.materials.append(eye_m)
    # the upper lid: a shell on the visible dome, hung from its top edge; scale z 0 is open, 1 shut (the blink)
    cap = EYE_R * math.sqrt(1 - (EMBED / FLAT) ** 2)
    lid_pivot = link(bpy.data.objects.new(name + "Lid", None), pivot)
    lid_pivot.location = (0, -EYE_R * EMBED, cap)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1,
                              matrix=Matrix.Diagonal((EYE_R * 1.09, EYE_R * FLAT * 1.14, EYE_R * 1.09, 1)))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > -EYE_R * EMBED * 0.9], context="VERTS")
    for v in bm.verts:
        v.co -= Vector((0, -EYE_R * EMBED, cap))
    lid_mesh = bpy.data.meshes.new(name + "LidMesh")
    bm.to_mesh(lid_mesh)
    bm.free()
    lid = shade_smooth(link(bpy.data.objects.new(name + "LidMesh", lid_mesh), lid_pivot))
    lid_col = lid.data.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    for v in lid.data.vertices:  # cream lid, a dark lash line along its lower edge
        lid_col.data[v.index].color = (*mix(FACE, BROWN_DARK, smooth(-cap * 1.5, -cap * 1.95, v.co.z)), 1)
    lid.data.materials.append(feather)
    lid_pivot.scale = (1, 1, 0.001)
    if EYES in ("M4", "M5"):
        cap = EYE_R * math.sqrt(1 - (EMBED / FLAT) ** 2)
        bpy.ops.mesh.primitive_torus_add(major_radius=cap * 1.01, minor_radius=0.006, major_segments=64,
                                         minor_segments=10, location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
        line = shade_smooth(bpy.context.active_object)
        line.parent = pivot
        line.location = (0, -EYE_R * EMBED, 0)
        line.data.materials.append(eyeline_m)
    for gx, gz, gr in EYE_STYLE["glints"]:  # catchlights
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=16, ring_count=10, location=(0, 0, 0))
        glint = shade_smooth(bpy.context.active_object)
        glint.parent = pivot
        glint.location = (gx * EYE_R, -math.sqrt(max(0.0, 1 - gx * gx - gz * gz)) * EYE_R * FLAT * 1.02, gz * EYE_R)
        glint.scale = (gr * EYE_R, gr * EYE_R * 0.3, gr * EYE_R)
        glint.data.materials.append(glint_m)
    # eyelids: a shell over the top of the eye; rotating it about the eye's X closes it (the blink)
    for lid_name, angle, cut in ():  # lids come back, flattened like the eye, in the shipping model
        lid_pivot = link(bpy.data.objects.new(lid_name, None), pivot)
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=EYE_R * 1.05)
        # a clean cut by a plane tilted forward, so the lid line is a smooth arc that dips over the front of the eye
        normal = Vector((0, -0.15, 1)).normalized()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5,
                               plane_co=normal * EYE_R * 1.05 * (1 - 2 * cut), plane_no=normal, clear_inner=True)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.01)
        lid_mesh = bpy.data.meshes.new(lid_name + "Mesh")
        bm.to_mesh(lid_mesh)
        bm.free()
        lid = shade_smooth(link(bpy.data.objects.new(lid_name + "Mesh", lid_mesh), lid_pivot))
        lid_pivot.rotation_euler = (0, math.radians(angle), 0)
        paint(lid, lambda p, n: mix(BROWN_DARK, BROWN, 0.2))  # the lid reads as the dark eye-line
        lid.data.materials.append(lid_m)

# ----------------------------------------------------------------------------------------------------------- beak
beak = link(bpy.data.objects.new("beak", None), head)
tip, _ = surface(body, (0, -2, EYE_Z - 0.1), (0, 1, 0))
beak.location = tip - head.location + Vector((0, 0.035, 0))
bm = bmesh.new()
rings, SEG = [], 16
for i in range(9):
    t = i / 8
    r = 0.055 * (1 - t) ** 0.8 + 0.004
    c = Vector((0, -0.11 * t, -0.03 * t - 0.05 * t ** 2.4))
    rings.append([bm.verts.new(c + Vector((math.cos(a) * r * 1.05, 0, math.sin(a) * r * 0.85)))
                  for a in (k * 2 * math.pi / SEG for k in range(SEG))])
for a, b in zip(rings, rings[1:]):
    for k in range(SEG):
        bm.faces.new((a[k], a[(k + 1) % SEG], b[(k + 1) % SEG], b[k]))
bm.faces.new(list(reversed(rings[0])))
bm.faces.new(rings[-1])
beak_mesh = bpy.data.meshes.new("beakMesh")
bm.to_mesh(beak_mesh)
bm.free()
bk = shade_smooth(link(bpy.data.objects.new("beakMesh", beak_mesh), beak))
sub = bk.modifiers.new("sub", "SUBSURF")
sub.levels = sub.render_levels = 2
bk.data.materials.append(principled("Beak", BEAK, rough=0.35, coat=0.4))

# ----------------------------------------------------------------------------------------------------------- feathers
def feather_mesh(name, length, width, curl=0.15, thick=0.008, stripes=3, base=None, tip=None, rows=10, cols=5):
    """One feather: a tapered paddle with a rounded tip along -Z, curled toward +Y, barred across."""
    base = base or BROWN
    tip = tip or BROWN_DARK
    bm = bmesh.new()
    layer_vals = {}
    grid = []
    for side in (thick / 2, -thick / 2):
        g = []
        for i in range(rows + 1):
            t = i / rows
            w = width * (0.35 + 0.65 * math.sin(math.pi * min(1.0, t * 0.85 + 0.12)) ** 0.7) * (1 - 0.65 * smooth(0.8, 1.0, t))
            row = []
            for j in range(cols + 1):
                u = j / cols - 0.5
                z = -length * t
                y = curl * length * t * t + side + 0.02 * width * (1 - (2 * u) ** 2)
                v = bm.verts.new((u * w, y, z))
                bars = 0.5 + 0.5 * math.cos(t * stripes * 2 * math.pi + u * 1.2)
                layer_vals[v] = mix(mix(base, tip, t ** 1.3), BAR, smooth(0.6, 0.9, bars) * 0.6)
                row.append(v)
            g.append(row)
        grid.append(g)
    top, bot = grid
    for i in range(rows):
        for j in range(cols):
            bm.faces.new((top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]))
            bm.faces.new((bot[i][j], bot[i + 1][j], bot[i + 1][j + 1], bot[i][j + 1]))
    for i in range(rows):
        for edge in ((0,), (cols,)):
            j = edge[0]
            bm.faces.new((top[i][j], top[i + 1][j], bot[i + 1][j], bot[i][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    colours = [layer_vals[v] for v in bm.verts]
    lay = bm.verts.layers.float_color.new("Col")
    for v, c in zip(bm.verts, colours):
        v[lay] = (*c, 1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


feather_card = principled("FeatherCard", vertex=True, rough=0.65, sheen=0.5)

wing_pivots = {}
for name, s in (("wingL", 1), ("wingR", -1)):
    # the shoulder sits on the body's side, just under the scarf
    shoulder, _ = surface(body, (s * 2, 0.02, STYLE["body_z"] + bz * 0.42), (-s, 0, 0))
    pivot = link(bpy.data.objects.new(name, None), squash)
    pivot.location = shoulder + Vector((-s * 0.02, 0, 0))
    tipp = link(bpy.data.objects.new(name + "Tip", None), pivot)
    k = STYLE["wing_scale"]
    if STYLE["wing"] == "smooth":
        tipp.location = (s * 0.03, 0.03, -0.2 * k)
        bpy.context.view_layer.update()

        def wing_colour(p, n):
            # pale bars across the flight feathers, darker towards the tip, a feather edge every few centimetres
            c = mix(BROWN, BROWN_DARK, smooth(0.45, 0.12, p.z))
            bars = 0.5 + 0.5 * math.cos((0.55 - p.z) * 2 * math.pi / 0.07)
            c = mix(c, mix(BROWN, BELLY, 0.45), smooth(0.75, 0.95, bars) * smooth(0.55, 0.4, p.z) * 0.8)
            edge, _ = feather_rows(p, 0.05, 0.06)
            return [x * mottle(p) for x in mix(c, BROWN_DARK, edge * 0.35)]
        wing = metaball_mesh(name + "Mesh", [
            ("ELLIPSOID", (s * 0.03, 0.01, -0.13 * k), 1.0, (0.08, 0.17 * k, 0.17 * k), (0, s * 0.15, 0), False, 2.0),
        ], pivot)
        lower = metaball_mesh(name + "TipMesh", [
            ("ELLIPSOID", (-s * 0.01, 0.04, -0.1 * k), 1.0, (0.06, 0.12 * k, 0.12 * k), (0.4, s * 0.15, 0), False, 2.0),
        ], tipp)
        for part in (wing, lower):
            paint(part, wing_colour)
            part.data.materials.append(feather)
        for j in range(4):  # the tip ends in four rounded feathers, so the edge is scalloped, not a sausage
            lobe = metaball_mesh(f"{name}Lobe{j}", [("ELLIPSOID", (0, -0.01 + 0.045 * j, -0.13 * k - 0.02 * abs(j - 1.5)), 1.0,
                                                    (0.035, 0.045, 0.09), (0.25 * (j - 1.5), 0, 0), False, 2.0)],
                                 tipp, voxel=0.006, relax=4)
            paint(lobe, lambda p, n: mix(BROWN_DARK, BROWN, 0.25))
            lobe.data.materials.append(feather)
    else:
        tipp.location = (s * 0.02, 0.05, -0.17 * k)
        # coverts on the shoulder segment, then secondaries and primaries from the wrist, overlapping like tiles
        rows = [("covert", pivot, 7, 0.16, 0.075, (0, 0.0, -0.02), 0.08),
                ("secondary", pivot, 6, 0.26, 0.085, (0, 0.03, -0.07), 0.05),
                ("primary", tipp, 5, 0.32, 0.075, (0, 0.04, -0.02), 0.04)]
        for kind, holder, count, length, width, offset, spread in rows:
            for i in range(count):
                f = (i / (count - 1)) - 0.5
                me = feather_mesh(f"{name}{kind}{i}", length * k * (1 - 0.18 * abs(f)), width,
                                  base=BROWN if kind != "covert" else mix(BROWN, BELLY, 0.15))
                ob = shade_smooth(link(bpy.data.objects.new(f"{name}{kind.capitalize()}{i}", me), holder))
                ob.location = Vector(offset) + Vector((s * 0.012 * i, f * 0.17 * k, 0.012 * abs(f)))
                ob.rotation_euler = (f * spread * 4 - 0.25, s * (0.12 + 0.03 * i), 0)
                ob.data.materials.append(feather_card)
    wing_pivots[s] = pivot

# ----------------------------------------------------------------------------------------------------------- feet
for s in (1, -1):
    base_pt = Vector((s * 0.13, -by * 0.62, 0.035))
    for a in ((-0.42, 0, 0.42) if not STYLE["talons"] else (-0.45, 0, 0.45)):
        d = Vector((math.sin(a), -math.cos(a), 0))
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1)
        me = bpy.data.meshes.new("toe")
        bm.to_mesh(me)
        bm.free()
        toe = shade_smooth(link(bpy.data.objects.new(f"toe{s}{a}", me), lift))
        toe.scale = (0.032, 0.07, 0.03)
        toe.location = base_pt + d * 0.05
        toe.rotation_euler = (0, 0, -a)
        toe.data.materials.append(principled("Toe", BEAK, rough=0.45, sss=0.1))
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.016, radius2=0.002, depth=0.05, location=(0, 0, 0))
        claw = shade_smooth(bpy.context.active_object)
        claw.parent = lift
        claw.location = base_pt + d * (0.12 if STYLE["talons"] else 0.105)
        claw.rotation_euler = (math.radians(100), 0, -a)
        claw.scale = (1, 1, 1.0) if STYLE["talons"] else (0.6, 0.6, 0.35)
        claw.data.materials.append(principled("Claw", CLAW, rough=0.3, coat=0.3))

# ----------------------------------------------------------------------------------------------------------- tufts
def tuft(name, at, normal, count, length, spread, parent, colour):
    """A cluster of soft tapered strands leaving the surface along its normal: fluff without hair."""
    bm = bmesh.new()
    lay = bm.verts.layers.float_color.new("Col")
    n = Vector(normal).normalized()
    side = n.cross(Vector((0, 0, 1)))
    side = (side if side.length > 1e-3 else n.cross(Vector((1, 0, 0)))).normalized()
    up = side.cross(n).normalized()
    for k in range(count):
        a, r = rng.uniform(0, 2 * math.pi), rng.uniform(0, spread)
        base = Vector(at) + (side * math.cos(a) + up * math.sin(a)) * r
        d = (n + side * rng.uniform(-0.5, 0.5) + up * rng.uniform(-0.6, 0.2)).normalized()
        L = length * rng.uniform(0.6, 1.1)
        rings = []
        for i in range(5):
            t = i / 4
            c = base + d * L * t + Vector((0, 0, -0.25 * L * t * t))
            w = 0.012 * (1 - t) + 0.001
            rings.append([bm.verts.new(c + (side * math.cos(b) + up * math.sin(b)) * w) for b in (0, 2.1, 4.2)])
        for ra, rb in zip(rings, rings[1:]):
            for j in range(3):
                bm.faces.new((ra[j], ra[(j + 1) % 3], rb[(j + 1) % 3], rb[j]))
        for ring_i, ring in enumerate(rings):
            for v in ring:
                v[lay] = (*mix(colour, [x * 1.15 for x in colour], ring_i / 4), 1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = shade_smooth(link(bpy.data.objects.new(name, me), parent))
    ob.data.materials.append(feather_card)
    return ob


if False:  # strand tufts read as spikes at this size; the fluff is now fused into the body (see "plush fluff")
    for k in range(26):
        a = math.radians(-70 + 140 * k / 25)
        p, n = surface(body, (math.sin(a) * 2, -math.cos(a) * 2, STYLE["body_z"] + rng.uniform(-0.1, 0.12)),
                       (-math.sin(a), math.cos(a), 0))
        tuft(f"chestTuft{k}", p, n, 6, 0.06, 0.03, squash, mix(BELLY, BROWN, 0.25 if abs(a) > 0.9 else 0.05))
    for s in (1, -1):
        for k in range(8):  # cheeks
            p, n = surface(body, (s * 2, -0.25 + 0.03 * k, HEAD_Z - 0.14 + 0.03 * (k % 3)), (-s, 0, 0))
            tuft(f"cheekTuft{s}{k}", p, n, 5, 0.055, 0.025, head, BROWN)
    for k in range(10):  # crown
        p, n = surface(body, (rng.uniform(-0.15, 0.15), rng.uniform(-0.1, 0.1), 3), (0, 0, -1))
        tuft(f"crownTuft{k}", p, n, 5, 0.05, 0.03, head, BROWN_DARK)
if STYLE["ears"] == "feathers":
    for s in (1, -1):
        p, n = surface(body, (s * hx * 0.6, 0.0, 3), (0, 0, -1))
        if STYLE["ears"] == "fluff":
            tuft(f"ear{s}", p, (s * 0.5, 0.1, 1), 14, 0.12, 0.03, head, BROWN_DARK)
        else:
            for k in range(3):
                me = feather_mesh(f"earFeather{s}{k}", 0.16 - 0.025 * k, 0.05, curl=-0.2, base=BROWN, tip=BROWN_DARK)
                ob = shade_smooth(link(bpy.data.objects.new(f"earFeather{s}{k}", me), head))
                ob.location = p - head.location + Vector((s * 0.03 * k, 0.02 * k, -0.01))
                ob.rotation_euler = (math.radians(180) - 0.2, s * (0.35 + 0.15 * k), 0)
                ob.data.materials.append(feather_card)
if False:  # replaced by the fused ruff above
    for k in range(34):
        a = math.radians(-160 + 320 * k / 33)
        x, z = math.sin(a) * (E + 0.03 + STYLE["eye"] + 0.09), EYE_Z + math.cos(a) * (STYLE["eye"] + 0.12)
        try:
            p, n = surface(body, (x, -2, z), (0, 1, 0))
        except RuntimeError:
            continue
        tuft(f"ruff{k}", p, n + Vector((math.sin(a), 0, math.cos(a))) * 0.6, 3, 0.045, 0.01, head, BROWN_DARK)

# brows: tapered arcs over the eyes (A and C), feather tufts (B)
brow_m = principled("Brow", BROWN_DARK, rough=0.6)
for name, s in (("browL", 1), ("browR", -1)):
    pivot = link(bpy.data.objects.new(name, None), head)
    pts = []
    for k in range(11):
        a = math.radians(125 - 70 * k / 10)
        x, z = s * (E + 0.03) + s * math.cos(a) * (EYE_R + 0.055), EYE_Z + math.sin(a) * (EYE_R + 0.055) + 0.012
        try:
            p, n = surface(body, (x, -2, z), (0, 1, 0))
        except RuntimeError:
            continue
        pts.append(p - head.location + n * 0.006)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        r = 0.004 + 0.014 * math.sin(math.pi * i / max(1, len(pts) - 1)) * (1.25 if DIRECTION == "B" else 1)
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = t.cross(Vector((0, -1, 0))).normalized()
        w = t.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(b) + w * math.sin(b) * 0.5) * r) for b in (k * 2 * math.pi / 8 for k in range(8))])
    for a, b in zip(rings, rings[1:]):
        for j in range(8):
            bm.faces.new((a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]))
    me = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(me)
    bm.free()
    brow = shade_smooth(link(bpy.data.objects.new(name + "Mesh", me), pivot))
    brow.data.materials.append(brow_m)

# ----------------------------------------------------------------------------------------------------------- scarf
NECK_Z = (HEAD_Z + STYLE["body_z"]) / 2 + 0.03
radii = []
for k in range(4):
    a = k * math.pi / 2
    p, _ = surface(body, (math.cos(a) * 2, math.sin(a) * 2, NECK_Z), (-math.cos(a), -math.sin(a), 0))
    radii.append(Vector((p.x, p.y)).length)
SRX, SRY = (radii[0] + radii[2]) / 2 + 0.02, (radii[1] + radii[3]) / 2 + 0.02
SA, SB, RIBS = 0.05, 0.08, 44
wool = principled("Scarf", vertex=True, rough=0.9, sheen=0.8)


def scarf_centre(u):
    z = NECK_Z - 0.04 * max(0.0, -math.sin(u)) + 0.02 * max(0.0, math.sin(u)) + 0.008 * math.sin(3 * u + 0.5)
    return Vector((SRX * math.cos(u), SRY * math.sin(u), z))


def scarf_normal(u):
    return Vector((math.cos(u) / SRX, math.sin(u) / SRY, 0)).normalized()


bm = bmesh.new()
lay = bm.verts.layers.float_color.new("Col")
NU, NV = RIBS * 5, 12
loops = []
for i in range(NU):
    u = 2 * math.pi * i / NU
    rib = abs(math.cos(u * RIBS / 2)) ** 0.6
    c, nrm = scarf_centre(u), scarf_normal(u)
    loop = []
    for k in range(NV):
        a = 2 * math.pi * k / NV
        v = bm.verts.new(c + nrm * math.cos(a) * SA * (0.9 + 0.16 * rib) + Vector((0, 0, math.sin(a) * SB * (0.96 + 0.06 * rib))))
        v[lay] = (*[x * (0.78 + 0.22 * rib) for x in mix(WOOL_DARK, WOOL_LIGHT, 0.5 + 0.5 * math.sin(a))], 1)
        loop.append(v)
    loops.append(loop)
for i in range(NU):
    a, b = loops[i], loops[(i + 1) % NU]
    for k in range(NV):
        bm.faces.new((a[k], b[k], b[(k + 1) % NV], a[(k + 1) % NV]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("scarf")
bm.to_mesh(me)
bm.free()
scarf = shade_smooth(link(bpy.data.objects.new("scarf", me), squash))
scarf.data.materials.append(wool)

u_knot = -math.acos(min(0.95, 0.16 / SRX))
knot_at = scarf_centre(u_knot) + scarf_normal(u_knot) * (SA + 0.014)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=32, ring_count=20, location=knot_at)
knot = shade_smooth(bpy.context.active_object)
knot.parent = squash
knot.scale = (0.068, 0.048, 0.06)
knot.rotation_euler = (0, 0, math.atan2(scarf_normal(u_knot).x, -scarf_normal(u_knot).y))
attr = knot.data.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
for v in knot.data.vertices:
    attr.data[v.index].color = (*mix(WOOL_LIGHT, WOOL_DARK, 0.5 - 0.5 * v.co.z), 1)
knot.data.materials.append(wool)

for name, dx, dz, length, width, c0, c1 in (("tailBack", 0.06, -0.02, 0.22, 0.075, lin(0x3F37B8), lin(0x2B2585)),
                                            ("tailFront", 0.0, 0.0, 0.26, 0.085, TAIL_TOP, TAIL_END)):
    pivot = link(bpy.data.objects.new(name, None), squash)
    pivot.location = knot_at + Vector((dx, -0.015, dz - 0.03))
    bm = bmesh.new()
    lay = bm.verts.layers.float_color.new("Col")
    rings, SIDES = [], 16
    for i in range(15):
        t = i / 14
        w = width * (0.75 + 0.35 * t) / 2
        thick = 0.016
        centre = Vector((0.035 * t, -0.015 - 0.035 * t * t, -length * t))
        ring = []
        for k in range(SIDES):
            a = 2 * math.pi * k / SIDES
            v = bm.verts.new(centre + Vector((math.cos(a) * w, math.sin(a) * thick * (1 - 0.3 * abs(math.cos(a))), 0)))
            rib = 0.5 + 0.5 * math.cos(math.cos(a) * 9.4)
            v[lay] = (*[x * (0.86 + 0.14 * rib) for x in mix(c0, c1, t)], 1)
            ring.append(v)
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(SIDES):
            bm.faces.new((a[k], a[(k + 1) % SIDES], b[(k + 1) % SIDES], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    for k in range(6):  # fringe: short soft strands under the end
        x = -width / 2 + width * (k + 0.5) / 6 + 0.035
        strand = [bm.verts.new(Vector((x + 0.007 * math.cos(b), -0.05 + 0.007 * math.sin(b), -length - dz_)))
                  for dz_ in (0.0, 0.04) for b in (0, 2.1, 4.2)]
        for v in strand:
            v[lay] = (*c1, 1)
        for j in range(3):
            bm.faces.new((strand[j], strand[(j + 1) % 3], strand[3 + (j + 1) % 3], strand[3 + j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(me)
    bm.free()
    tail = shade_smooth(link(bpy.data.objects.new(name + "Mesh", me), pivot))
    sub = tail.modifiers.new("soft", "SUBSURF")
    sub.levels = sub.render_levels = 1
    tail.data.materials.append(wool)


# ----------------------------------------------------------------------------------------------------------- clips
# Each clip is one NLA track named after it; the glTF export turns every track into a named animation. Values are
# offsets from the rest pose, keyed at FPS with Blender's eased Bezier curves. Axes (owl facing -Y): a wing is raised
# by -s about Y and swept forward by -s about Z; a positive head Z turns the face to +X; a positive X tips forward.
P = {n: bpy.data.objects[n] for n in ("lift", "squash", "head", "eyeLLid", "eyeRLid", "beak", "browL", "browR",
                                       "wingL", "wingR", "wingLTip", "wingRTip", "tailFront", "tailBack")}
REST = {n: (o.location.copy(), o.rotation_euler.copy(), o.scale.copy()) for n, o in P.items()}
CLIPS = {}


def clip(name, frames, channels):
    """channels: {(pivot, path, index): [(frame, value), ...]}; location values are offsets from the rest pose."""
    CLIPS[name] = frames
    by_pivot = {}
    for (pivot, path, index), keys in channels.items():
        by_pivot.setdefault(pivot, []).append((path, index, keys))
    for pivot, chans in by_pivot.items():
        o = P[pivot]
        o.animation_data_create()
        act = bpy.data.actions.new(f"{name}.{pivot}")
        o.animation_data.action = act
        rest = {"location": REST[pivot][0], "rotation_euler": REST[pivot][1], "scale": REST[pivot][2]}
        for path, index, keys in chans:
            for frame, value in keys:
                getattr(o, path)[index] = rest[path][index] + value if path == "location" else value
                o.keyframe_insert(path, index=index, frame=frame)
            getattr(o, path)[index] = rest[path][index]
        track = o.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, act)
        if hasattr(strip, "action_slot") and act.slots:
            strip.action_slot = act.slots[0]
        o.animation_data.action = None


def both(pivot, path, index, keys, mirror=1):
    """The same keys on the L and R copies of a pivot; mirror=-1 flips the sign on the right."""
    return {(pivot % side, path, index): [(f, v * (sgn if mirror < 0 else 1)) for f, v in keys]
            for side, sgn in (("L", 1), ("R", -1))}


def wing_keys(raise_keys, fold_keys=None, sweep_keys=None, twist_keys=None, spread_keys=None):
    """A symmetric wing pose over time: raise about Y, the tip folding back, sweep forward, twist about X, and the
    spread (a folded owl wing is compact; open, it is half as long again)."""
    out = {}
    for side, sgn in (("L", 1), ("R", -1)):
        out[(f"wing{side}", "rotation_euler", 1)] = [(f, -sgn * v) for f, v in raise_keys]
        if sweep_keys:
            out[(f"wing{side}", "rotation_euler", 2)] = [(f, -sgn * v) for f, v in sweep_keys]
        if twist_keys:
            out[(f"wing{side}", "rotation_euler", 0)] = twist_keys
        if fold_keys:
            out[(f"wing{side}Tip", "rotation_euler", 1)] = [(f, sgn * v) for f, v in fold_keys]
        if spread_keys:
            out[(f"wing{side}", "scale", 2)] = spread_keys
            out[(f"wing{side}", "scale", 1)] = [(f, 1 + (v - 1) * 0.55) for f, v in spread_keys]
    return out


def tails(path, index, keys, lag=2, scale=0.85):
    """The same motion on both scarf tails, the back one a beat later and a little smaller."""
    return {("tailFront", path, index): keys,
            ("tailBack", path, index): [(f + lag if 0 < f < keys[-1][0] else f, v * scale) for f, v in keys]}


def squash_keys(keys):
    """Squash and stretch that keeps the volume: z given, x and y follow."""
    return {("squash", "scale", 2): keys,
            ("squash", "scale", 0): [(f, 1 / math.sqrt(v)) for f, v in keys],
            ("squash", "scale", 1): [(f, 1 / math.sqrt(v)) for f, v in keys]}


def decay(f0, step, amps):
    """Alternating keys that die out: a shake."""
    return [(f0 + i * step, a) for i, a in enumerate(amps)]


SPREAD = 1.75
if SHIP or SHEET:
    # at rest: breathing (2 s a breath), the wings settling against the body, the scarf tails swaying
    clip("idle", 120, {
        **squash_keys([(0, 1), (30, 1.024), (60, 1), (90, 1.024), (120, 1)]),
        **wing_keys([(0, 0), (30, 0.035), (60, 0), (90, 0.035), (120, 0)]),
        **tails("rotation_euler", 1, [(0, 0), (40, 0.07), (80, -0.05), (120, 0)], lag=8),
    })
    # a blink: the lids drop fast and lift a little slower
    clip("blink", 7, {**both("eye%sLid", "scale", 2, [(0, 0.001), (2, 1), (3, 1), (7, 0.001)])})
    # the owl swivel: a quick turn, a hold with a small adjust, a quicker return that overshoots a little
    for name, sg in (("lookL", 1), ("lookR", -1)):
        clip(name, 46, {
            ("head", "rotation_euler", 2): [(0, 0), (5, sg * 1.05), (7, sg * 0.98), (24, sg * 0.98), (27, sg * 1.12),
                                            (31, sg * 1.1), (36, 0), (39, -sg * 0.06), (46, 0)],
            ("head", "rotation_euler", 0): [(0, 0), (6, -0.08), (31, -0.05), (37, 0.03), (46, 0)],
        })
    # a curious tilt, the brows going up
    clip("tilt", 50, {
        ("head", "rotation_euler", 1): [(0, 0), (8, 0.38), (18, 0.33), (28, 0.41), (40, 0), (44, -0.04), (50, 0)],
        ("head", "rotation_euler", 0): [(0, 0), (8, -0.1), (40, 0), (50, 0)],
        **both("brow%s", "location", 2, [(0, 0), (8, 0.014), (36, 0.014), (44, 0)]),
    })
    # preening the left wing: head round and down, the wing lifted, the beak nibbling, back to rest
    clip("preen", 80, {
        ("head", "rotation_euler", 2): [(0, 0), (12, 1.15), (66, 1.15), (76, 0), (80, 0)],
        ("head", "rotation_euler", 0): [(0, 0), (12, 0.5)] + [(16 + 3 * k, 0.5 + (0.07 if k % 2 == 0 else 0)) for k in range(12)]
                                       + [(66, 0.5), (76, 0), (80, 0)],
        ("beak", "rotation_euler", 0): [(0, 0), (14, 0)] + [(16 + 3 * k, 0.12 if k % 2 == 0 else 0) for k in range(12)]
                                       + [(66, 0), (80, 0)],
        ("wingL", "rotation_euler", 1): [(0, 0), (12, -0.35), (66, -0.35), (76, 0), (80, 0)],
        ("wingL", "rotation_euler", 2): [(0, 0), (12, -0.3), (66, -0.3), (76, 0), (80, 0)],
        ("squash", "rotation_euler", 1): [(0, 0), (12, -0.06), (66, -0.06), (76, 0), (80, 0)],
    })
    # a ruffle: the whole body shakes out, wings and tails a beat behind, the head steadying against it
    clip("ruffle", 40, {
        **squash_keys([(0, 1), (3, 0.92), (6, 1.07), (9, 0.95), (12, 1.04), (15, 0.98), (19, 1.01), (24, 1)]),
        ("squash", "rotation_euler", 1): decay(0, 3, [0, 0.07, -0.08, 0.06, -0.05, 0.03, -0.015, 0]),
        ("head", "rotation_euler", 1): decay(1, 3, [0, -0.05, 0.06, -0.04, 0.03, -0.015, 0]),
        **wing_keys(decay(2, 3, [0, 0.28, 0.05, 0.22, 0.04, 0.12, 0.02, 0]), decay(3, 3, [0, 0.2, -0.1, 0.12, -0.05, 0])),
        **tails("rotation_euler", 1, decay(3, 3, [0, 0.25, -0.22, 0.16, -0.1, 0.05, 0])),
        **tails("rotation_euler", 0, decay(3, 3, [0, -0.15, 0, -0.1, 0, -0.04, 0])),
    })
    # a hop: crouch, spring (air from frame 7 to 16; the travel and turn come from the page), land into a squash
    clip("hop", 24, {
        **squash_keys([(0, 1), (5, 0.86), (7, 1.09), (12, 1.02), (16, 0.86), (19, 1.04), (24, 1)]),
        ("lift", "location", 2): [(0, 0), (7, 0), (11, 0.2), (13, 0.2), (16, 0), (24, 0)],
        ("squash", "rotation_euler", 0): [(0, 0), (5, 0.18), (8, -0.05), (16, 0.1), (24, 0)],
        **wing_keys([(0, 0), (6, 0.1), (9, 0.75), (13, 0.55), (16, 0.2), (21, 0), (24, 0)],
                    [(0, 0), (9, 0.3), (13, 0.15), (16, 0), (24, 0)]),
        **tails("rotation_euler", 0, [(0, 0), (8, 0.15), (12, -0.2), (17, 0.18), (21, -0.06), (24, 0)]),
    })
    # flight: the body tips forward, the head stays level, the wings open long; the stroke is fast down, slow up with
    # the tip folding on the way up
    LEAN, LEVEL = 0.4, -0.32
    clip("takeoff", 24, {
        **squash_keys([(0, 1), (6, 0.82), (9, 1.14), (13, 1.03), (24, 1)]),
        ("squash", "rotation_euler", 0): [(0, 0), (6, 0.3), (10, 0.2), (24, LEAN)],
        ("head", "rotation_euler", 0): [(0, 0), (6, -0.25), (24, LEVEL)],
        ("lift", "location", 2): [(0, 0), (6, -0.03), (10, 0.2), (24, 0.06)],
        **wing_keys([(0, 0), (6, 2.2), (11, 0.45), (16, 2.35), (20, 0.45), (24, 2.35)],
                    [(0, 0), (6, 0.5), (11, 0), (14, 0.9), (16, 0.55), (20, 0), (24, 0.55)],
                    spread_keys=[(0, 1), (6, 1.35), (11, SPREAD), (24, SPREAD)]),
        **tails("rotation_euler", 0, [(0, 0), (10, -0.15), (24, -0.3)]),
    })
    # a quick light stroke: each downstroke lifts the body visibly, the head stays steady against it
    clip("flap", 10, {
        ("squash", "rotation_euler", 0): [(0, LEAN), (3, LEAN - 0.06), (10, LEAN)],
        **squash_keys([(0, 0.98), (3, 1.05), (10, 0.98)]),
        ("head", "rotation_euler", 0): [(0, LEVEL), (3, LEVEL + 0.04), (10, LEVEL)],
        ("lift", "location", 2): [(0, 0.0), (4, 0.1), (10, 0.0)],
        **wing_keys([(0, 2.4), (3, 0.5), (7, 1.5), (10, 2.4)], [(0, 0.55), (3, 0), (7, 0.9), (10, 0.55)],
                    twist_keys=[(0, 0.15), (3, -0.2), (7, 0.25), (10, 0.15)],
                    spread_keys=[(0, SPREAD), (10, SPREAD)]),
        **tails("rotation_euler", 0, [(0, -0.3), (4, -0.45), (10, -0.3)]),
    })
    clip("glide", 40, {
        ("squash", "rotation_euler", 0): [(0, LEAN), (40, LEAN)],
        ("head", "rotation_euler", 0): [(0, LEVEL), (40, LEVEL)],
        ("lift", "location", 2): [(0, 0.03), (20, 0.045), (40, 0.03)],
        **wing_keys([(0, 1.8), (10, 1.86), (20, 1.77), (30, 1.87), (40, 1.8)],
                    [(0, -0.1), (7, -0.06), (13, -0.12), (20, -0.07), (27, -0.11), (34, -0.06), (40, -0.1)],
                    spread_keys=[(0, SPREAD + 0.05), (40, SPREAD + 0.05)]),
        **tails("rotation_euler", 0, [(0, -0.38), (4, -0.46), (8, -0.36), (12, -0.47), (16, -0.37), (20, -0.45),
                                      (24, -0.36), (28, -0.46), (32, -0.38), (36, -0.45), (40, -0.38)]),
    })
    # landing: chest up, wings forward in braking beats, feet first (touchdown at frame 18), a squash, wings tucked
    TOUCH = 18
    clip("land", 34, {
        ("squash", "rotation_euler", 0): [(0, LEAN), (5, -0.3), (16, -0.2), (TOUCH, 0.15), (24, -0.04), (34, 0)],
        **squash_keys([(0, 1), (TOUCH - 1, 1.04), (TOUCH + 2, 0.86), (24, 1.04), (28, 0.98), (34, 1)]),
        ("head", "rotation_euler", 0): [(0, LEVEL), (5, 0.15), (TOUCH, 0.1), (TOUCH + 3, 0.28), (27, -0.06), (34, 0)],
        ("lift", "location", 2): [(0, 0.03), (TOUCH, 0), (34, 0)],
        **wing_keys([(0, 1.5), (4, 2.3), (8, 1.2), (12, 2.2), (16, 1.2), (TOUCH + 2, 0.9), (25, 0.35), (30, 0.05),
                     (34, 0)],
                    [(0, 0.06), (4, 0.45), (8, 0), (12, 0.45), (16, 0), (25, 0.2), (34, 0)],
                    sweep_keys=[(0, 0), (4, 0.7), (16, 0.6), (TOUCH + 2, 0.25), (28, 0), (34, 0)],
                    spread_keys=[(0, SPREAD), (TOUCH + 2, SPREAD), (30, 1), (34, 1)]),
        **tails("rotation_euler", 0, [(0, -0.38), (8, -0.25), (TOUCH, -0.05), (TOUCH + 3, -0.3), (27, 0.06), (34, 0)]),
    })
    # every track stays muted outside the sheet, so the scene (and the exported rest pose) is the owl at rest
    for o in P.values():
        o.location, o.rotation_euler, o.scale = REST[o.name]
        for track in o.animation_data.nla_tracks if o.animation_data else []:
            track.mute = True
    bpy.context.view_layer.update()
    print("OWL_CLIPS " + " ".join(f"{n}:{f}" for n, f in CLIPS.items()))

# ----------------------------------------------------------------------------------------------------------- render
bpy.context.view_layer.update()
os.makedirs(OUT_DIR, exist_ok=True)
world = bpy.data.worlds.new("sky")
world.use_nodes = True
wn = world.node_tree
env = wn.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(ENV)
wn.links.new(env.outputs["Color"], wn.nodes["Background"].inputs["Color"])
wn.nodes["Background"].inputs["Strength"].default_value = 0.45
scene.world = world
sun = link(bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")))
sun.data.energy, sun.data.angle = 4.4, math.radians(10)
sun.data.color = (1.0, 0.95, 0.88)
sun.rotation_euler = (math.radians(48), math.radians(12), math.radians(-35))
rim = link(bpy.data.objects.new("rim", bpy.data.lights.new("rim", "SUN")))
rim.data.energy, rim.data.color = 2.2, (0.8, 0.88, 1.0)
rim.rotation_euler = (math.radians(-60), math.radians(0), math.radians(160))
cam = link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
cam.data.lens = 85
scene.camera = cam
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 1000
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "Medium High Contrast"
scene.view_settings.exposure = -0.55
VIEWS = {"three": (Vector((1.5, -4.0, 1.25)), 0.66), "front": (Vector((0.25, -4.4, 0.9)), 0.66)}
for engine in ENGINES if not (SHIP or SHEET) else []:
    if engine == "cycles":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "GPU"
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.samples = 160
        scene.cycles.use_denoising = True
    else:
        scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True
        scene.eevee.taa_render_samples = 64
    for view, (loc, look_z) in VIEWS.items():
        cam.location = loc
        cam.rotation_euler = (Vector((0, 0, look_z)) - loc).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(OUT_DIR, f"{DIRECTION}{EYES}-{view}-{engine}.png")
        bpy.ops.render.render(write_still=True)
        print("OWL2_RENDERED", scene.render.filepath)

if SHEET:
    # every clip on its own, in Eevee, from a three-quarter front view; loops play a few times
    os.makedirs(SHEET, exist_ok=True)
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = scene.render.resolution_y = 480
    scene.render.film_transparent = False
    scene.render.fps = FPS
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format, scene.render.ffmpeg.codec = "WEBM", "WEBM"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    cam.location = Vector((2.0, -4.6, 1.5))
    cam.rotation_euler = (Vector((0, 0, 0.7)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 60
    loops = {"idle": 2, "flap": 6, "glide": 2}
    for name, frames in CLIPS.items():
        for o in P.values():
            for track in o.animation_data.nla_tracks if o.animation_data else []:
                track.mute = track.name != name
                for strip in track.strips:
                    strip.repeat = loops.get(name, 1)
        scene.frame_start, scene.frame_end = 0, frames * loops.get(name, 1)
        scene.render.filepath = os.path.join(SHEET, f"{name}.webm")
        bpy.ops.render.render(animation=True)
    for o in P.values():
        for track in o.animation_data.nla_tracks if o.animation_data else []:
            track.mute = True
            for strip in track.strips:
                strip.repeat = 1
        o.location, o.rotation_euler, o.scale = REST[o.name]
    scene.frame_set(0)
    bpy.context.view_layer.update()

if SHIP:
    # The page gets a light copy: the feathered meshes are decimated and their look (painted feathers, bars, AO and the
    # fine bump) is baked from the dense originals into a colour and a normal texture. Vertex-coloured parts (scarf,
    # eyes, lids, wing lobes) keep their colours; plain parts keep their material colour.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.samples = 32
    BAKE = {"body": (4500, 1024)}
    for name in ("wingL", "wingR"):
        BAKE[name + "Mesh"] = (700, 512)
        BAKE[name + "TipMesh"] = (600, 512)
    for name, (faces, size) in BAKE.items():
        high = bpy.data.objects[name]
        low = high.copy()
        low.data = high.data.copy()
        col.objects.link(low)
        low.name = name + "Low"
        low.animation_data_clear()
        dec = low.modifiers.new("light", "DECIMATE")
        dec.ratio = min(1.0, faces / max(1, len(high.data.polygons)))
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.select_all(action="DESELECT")
        low.select_set(True)
        bpy.ops.object.modifier_apply(modifier="light")
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
        bpy.ops.object.mode_set(mode="OBJECT")
        low.data.materials.clear()
        mat = bpy.data.materials.new(name + "Baked")
        mat.use_nodes = True
        nt = mat.node_tree
        b = nt.nodes["Principled BSDF"]
        b.inputs["Roughness"].default_value = 0.72
        images = {}
        for kind in ("colour", "normal"):
            img = bpy.data.images.new(f"owl_{name}_{kind}", size, size, alpha=False)
            if kind == "normal":
                img.colorspace_settings.name = "Non-Color"
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            images[kind] = (img, tex)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(images["colour"][1].outputs["Color"], b.inputs["Base Color"])
        nt.links.new(images["normal"][1].outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
        low.data.materials.append(mat)
        for kind, bake_type in (("colour", "DIFFUSE"), ("normal", "NORMAL")):
            nt.nodes.active = images[kind][1]
            bpy.ops.object.select_all(action="DESELECT")
            high.select_set(True)
            low.select_set(True)
            bpy.context.view_layer.objects.active = low
            bpy.ops.object.bake(type=bake_type, pass_filter={"COLOR"}, use_selected_to_active=True,
                                cage_extrusion=0.015, margin=6)
            images[kind][0].pack()
        low.parent = high.parent
        low.matrix_parent_inverse = high.matrix_parent_inverse.copy()
        low.location, low.rotation_euler, low.scale = high.location, high.rotation_euler, high.scale
        bpy.data.objects.remove(high, do_unlink=True)
        low.name = name
        print(f"OWL_BAKED {name} faces={len(low.data.polygons)} tex={size}")
    # parts painted with the feather shader but not baked carry their colours as plain vertex colours (glTF cannot
    # follow the shader's nodes)
    plain = principled("FeathersPlain", vertex=True, rough=0.72)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials and o.data.materials[0] == feather:
            o.data.materials[0] = plain
    # the small soft parts need far fewer faces at the size the page shows them
    for o in list(bpy.data.objects):
        if o.type == "MESH" and "Lobe" in o.name:
            dec = o.modifiers.new("light", "DECIMATE")
            dec.ratio = 0.12
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == "SUBSURF":
                m.levels = m.render_levels = 1
    for o in (sun, rim, cam):
        bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.hide_render:
            bpy.data.objects.remove(o, do_unlink=True)
    tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"OWL_FACES {tris}")
    bpy.ops.export_scene.gltf(filepath=SHIP, export_format="GLB", export_yup=True, export_apply=True,
                              export_materials="EXPORT", export_texcoords=True, export_animations=True,
                              export_animation_mode="NLA_TRACKS", export_frame_step=1, export_image_format="WEBP",
                              export_optimize_animation_keep_anim_object=True)  # a held pose (glide) is still a channel
    print("OWL_EXPORTED", SHIP)
