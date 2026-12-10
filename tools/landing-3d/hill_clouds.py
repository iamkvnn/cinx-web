"""Cumulus for the painted hill (flow 2026-10-28-ui-v2-landing, concepts I and J).

Renders the clouds of the hill's sky as one partial equirectangular panorama seen from the viewer: white cumulus
built from metaballs, lit by a sun from the left and a soft blue sky, on a transparent background. The page reads
the brightness as each cloud's light and recolours it for the hour (sky/ghibli.ts), so one render serves every hour.

  Blender -b --factory-startup -P tools/landing-3d/hill_clouds.py -- <out.png> [width] [test]

`test` renders coloured markers at known directions instead, to check the panorama's orientation.
"""
import math
import random
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = argv[0]
WIDTH = int(argv[1]) if len(argv) > 1 else 3840
TEST = len(argv) > 2 and argv[2] == "test"

# the panorama's window, relative to the viewer's forward direction (keep in step with ghibli.ts)
LON = (-80.0, 80.0)
LAT = (-6.0, 74.0)

# seed, bearing (deg, + right), distance, height, half-width (keep in step with ghibli.ts)
CLOUDS = [
    (1, -32, 1500, 300, 640), (2, -16, 1600, 560, 480), (5, -50, 1300, 160, 560), (8, -64, 1400, 420, 380),
    (11, -30, 1500, 900, 340), (3, 34, 1600, 30, 260), (7, 50, 1500, 20, 240), (4, 22, 1700, 60, 160),
    (10, 2, 1900, 120, 170), (9, 62, 1700, 360, 220), (6, 12, 1800, 1300, 200),
]
# the sun: from behind the viewer's left shoulder, 38 degrees up, so the clouds turn their lit faces to the
# viewer as in a painting (three.js axes: x right, y up, z towards viewer)
SUN_AZ, SUN_EL = -2.75, math.radians(38)


def three_to_blender(x, y, z):
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = "GPU"
    except Exception:
        scene.cycles.device = "CPU"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = int(WIDTH * (LAT[1] - LAT[0]) / (LON[1] - LON[0]))
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    return scene


def camera(scene):
    data = bpy.data.cameras.new("Pano")
    data.type = "PANO"
    data.clip_end = 20000
    target = data if hasattr(data, "panorama_type") else data.cycles
    target.panorama_type = "EQUIRECTANGULAR"
    target.longitude_min, target.longitude_max = (math.radians(v) for v in LON)
    target.latitude_min, target.latitude_max = (math.radians(v) for v in LAT)
    cam = bpy.data.objects.new("Pano", data)
    scene.collection.objects.link(cam)
    cam.location = (0, 0, 0)
    # Cycles' panorama looks along the camera's local -Z with +Y up, like a perspective camera
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.camera = cam


def light(scene):
    w = bpy.data.worlds.new("Sky")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.42, 0.55, 0.78, 1)
    bg.inputs["Strength"].default_value = 0.55
    scene.world = w
    sun = bpy.data.lights.new("Sun", type="SUN")
    sun.energy = 4.2
    sun.angle = math.radians(3)
    obj = bpy.data.objects.new("Sun", sun)
    scene.collection.objects.link(obj)
    d = three_to_blender(math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL), -math.cos(SUN_AZ) * math.cos(SUN_EL))
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()


def cumulus(scene, mat, seed, bearing, dist, height, size):
    rnd = random.Random(seed)
    a = math.radians(bearing)
    centre = three_to_blender(math.sin(a) * dist, height, -math.cos(a) * dist)
    mb = bpy.data.metaballs.new(f"Cloud{seed}")
    mb.resolution = 0.03
    mb.render_resolution = 0.018
    mb.threshold = 0.6
    obj = bpy.data.objects.new(f"Cloud{seed}", mb)
    scene.collection.objects.link(obj)
    obj.location = centre
    obj.scale = (size, size, size)
    # turn the cloud's broad side to the viewer
    obj.rotation_euler = (0, 0, -a)
    mb.materials.append(mat)

    def ball(x, y, z, r):
        e = mb.elements.new()
        e.co = (x, y, z)
        e.radius = r

    # a broad base, a rounded body, a cauliflower crown of smaller puffs
    for i in range(22):
        u = -0.95 + 1.9 * i / 21 + rnd.uniform(-0.04, 0.04)
        dome = max(0.0, 1 - u * u)
        ball(u, rnd.uniform(-0.25, 0.25), 0.12 + 0.1 * dome, 0.16 + 0.14 * dome * rnd.uniform(0.7, 1.2))
    for _ in range(34):
        v = rnd.uniform(0.2, 0.7)
        u = rnd.uniform(-1, 1) * 0.75 * (1.05 - v)
        ball(u, rnd.uniform(-0.3, 0.3), v, rnd.uniform(0.13, 0.22) * (1.1 - 0.4 * v))
    for _ in range(22):
        v = rnd.uniform(0.55, 0.95)
        u = rnd.uniform(-1, 1) * 0.5 * (1.15 - v)
        ball(u, rnd.uniform(-0.22, 0.22), v, rnd.uniform(0.08, 0.15))
    # the flat underside: a broad negative ellipsoid just below the base
    cut = mb.elements.new(type="ELLIPSOID")
    cut.co = (0, 0, -0.42)
    cut.radius = 1.0
    cut.size_x, cut.size_y, cut.size_z = 2.4, 1.2, 0.42
    cut.use_negative = True
    # to a mesh, then lumpy like a cauliflower
    bpy.context.view_layer.update()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.view_layer.objects.active
    tex = bpy.data.textures.new(f"Lumps{seed}", type="CLOUDS")
    tex.noise_scale = 0.07
    tex.noise_depth = 2
    disp = obj.modifiers.new("Lumps", "DISPLACE")
    disp.texture = tex
    disp.strength = 0.05
    disp.mid_level = 0.5
    obj.modifiers.new("Smooth", "SMOOTH").iterations = 2


def markers(scene):
    for name, colour, (x, y, z) in [
        ("Fwd", (1, 0, 0, 1), (0, 0, -1000)), ("Right", (0, 1, 0, 1), (600, 0, -800)),
        ("Up", (0, 0, 1, 1), (0, 700, -700)), ("Left", (1, 1, 0, 1), (-600, 0, -800)),
    ]:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = colour
        m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = colour
        m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 3
        bpy.ops.mesh.primitive_uv_sphere_add(radius=60, location=three_to_blender(x, y, z))
        bpy.context.object.data.materials.append(m)


scene = reset()
camera(scene)
light(scene)
if TEST:
    markers(scene)
else:
    mat = bpy.data.materials.new("Cumulus")
    mat.use_nodes = True
    p = mat.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.92, 0.92, 0.92, 1)
    p.inputs["Roughness"].default_value = 1.0
    for seed, bearing, dist, height, size in CLOUDS:
        cumulus(scene, mat, seed, bearing, dist, height, size)
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("rendered", OUT, scene.render.resolution_x, scene.render.resolution_y)
