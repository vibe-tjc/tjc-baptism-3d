"""
Blender 5.0 (bpy) procedural 3D scene & animation generator for:
True Jesus Church Water Baptism Interactive 3D Guide (真耶穌教會洗禮方式 3D 互動導覽)

Generates:
  - public/models/baptism_scene.glb  (Three.js-ready animated glTF 2.0 binary)
  - blender/baptism_scene.blend      (Editable Blender source file)

Coordinate convention in Blender (Z-up, exported to glTF Y-up):
  - Water surface plane: Z = 0.0
  - Riverbed center:     Z ≈ -1.18 m
  - River flow direction: -X -> +X (upstream to downstream)
  - Front camera side:   -Y looking toward +Y
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT_DIR, "public", "models", "baptism_scene.glb")
OUT_BLEND = os.path.join(ROOT_DIR, "blender", "baptism_scene.blend")
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

FPS = 24
TOTAL_FRAMES = 240  # 10.0 seconds continuous choreography


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = TOTAL_FRAMES


def make_material(name, color, roughness=0.65, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"
    return mat


def set_smooth(obj):
    if obj.type == "MESH" and obj.data:
        mesh = obj.data
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()


def add_subsurf(obj, levels=2, apply_mod=True):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    if apply_mod:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)
    set_smooth(obj)


def create_mesh_obj(name, bm, mat=None, parent=None, location=(0, 0, 0), rotation=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    set_smooth(obj)
    return obj


def create_empty(name, parent=None, location=(0, 0, 0), rotation=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if parent:
        obj.parent = parent
    return obj


def resample_profile(profile_rz, per_span):
    """Catmull-Rom resample of a lathe profile so silhouettes curve instead of kinking."""
    n = len(profile_rz)
    out = []
    for i in range(n - 1):
        p0, p1 = profile_rz[max(i - 1, 0)], profile_rz[i]
        p2, p3 = profile_rz[i + 1], profile_rz[min(i + 2, n - 1)]
        for k in range(per_span):
            t = k / per_span
            pt = tuple(
                0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                       + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3)
                for j in range(2)
            )
            if k > 0 or i > 0:
                # Only the original end points may collapse to a pole.
                pt = (max(pt[0], 0.002), pt[1])
            out.append(pt)
    out.append(profile_rz[-1])
    return out


def make_lathe_mesh(name, profile_rz, segments=20, mat=None, parent=None, location=(0, 0, 0), rotation=(0, 0, 0),
                    scale_xy=(1.0, 1.0), smooth=1, radial=None, uv_tile=0.06):
    """Create a smooth organic surface of revolution from (radius, z) pairs.

    smooth: Catmull-Rom subdivisions per profile span.
    radial: optional f(angle, z) -> radius multiplier (cloth folds, jaw shape).
    uv_tile: UVs are in units of this many meters so fabric textures keep one density.
    """
    if smooth > 1:
        profile_rz = resample_profile(profile_rz, smooth)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    vs = []
    arc = 0.0
    for idx, (r, z) in enumerate(profile_rz):
        if idx > 0:
            pr, pz = profile_rz[idx - 1]
            arc += math.hypot(r - pr, z - pz)
        vs.append(arc / uv_tile)
        if r <= 1e-4:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            ring = []
            for i in range(segments):
                ang = 2.0 * math.pi * i / segments
                rr = r * (radial(ang, z) if radial else 1.0)
                ring.append(bm.verts.new((math.cos(ang) * rr * scale_xy[0], math.sin(ang) * rr * scale_xy[1], z)))
            rings.append(ring)

    max_r = max(r for r, _ in profile_rz)
    u_scale = 2.0 * math.pi * max_r / uv_tile

    def face(verts, uvs):
        f = bm.faces.new(verts)
        for loop, uv in zip(f.loops, uvs):
            loop[uv_layer].uv = uv
        return f

    for idx in range(len(rings) - 1):
        r0, r1 = rings[idx], rings[idx + 1]
        v0, v1 = vs[idx], vs[idx + 1]
        for i in range(segments):
            ni = (i + 1) % segments
            u0, u1 = i / segments * u_scale, (i + 1) / segments * u_scale
            if len(r0) == 1 and len(r1) > 1:
                face((r0[0], r1[ni], r1[i]), ((0.5 * (u0 + u1), v0), (u1, v1), (u0, v1)))
            elif len(r0) > 1 and len(r1) == 1:
                face((r0[i], r0[ni], r1[0]), ((u0, v0), (u1, v0), (0.5 * (u0 + u1), v1)))
            elif len(r0) > 1 and len(r1) > 1:
                face((r0[i], r0[ni], r1[ni], r1[i]), ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat=mat, parent=parent, location=location, rotation=rotation)


def make_blob(name, radii, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), subdivisions=3, shape=None):
    """Smooth ellipsoid; shape(v) may further deform each unit-sphere vertex in place."""
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0, calc_uvs=True)
    for v in bm.verts:
        if shape:
            shape(v.co)
        v.co.x *= radii[0]
        v.co.y *= radii[1]
        v.co.z *= radii[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat=mat, parent=parent, location=location, rotation=rotation)


def riverbed_height(x, y):
    """Height function for natural Jordan-like living river diorama (Z=0 is water level)."""
    # Slight meander in the channel
    channel_center_y = -0.15 + 0.38 * math.sin(x * 0.42)
    dy = y - channel_center_y

    # Channel cross-section: flat-ish riverbed around -1.18 m, rising to banks
    if dy < -1.8:
        # Near bank (-Y): keep relatively low for clean camera cutaway view
        t = min(1.0, (-1.8 - dy) / 3.4)
        z = -1.18 + 1.52 * (t ** 1.45)
    elif dy > 1.75:
        # Far bank (+Y): scenic sunlit terrace & gentle hillside
        t = min(1.0, (dy - 1.75) / 3.45)
        z = -1.18 + 2.35 * (t ** 1.28)
    else:
        # Active flowing river channel
        norm = dy / 1.8
        z = -1.20 + 0.14 * (norm ** 2)

    # Organic sandbar / pebble undulation (minimal near the two figures at x~0, y~0)
    dist_center = math.hypot(x - 0.1, y)
    flat_mask = min(1.0, max(0.0, (dist_center - 0.8) / 1.4))
    ripple = (
        0.07 * math.sin(x * 1.1 + y * 0.8)
        + 0.04 * math.cos(x * 2.1 - y * 1.7)
        + 0.03 * math.sin(x * 0.5 - y * 2.3)
    )
    # Shallow shelf under the candidate keeps the kneeling pose above the
    # waterline before immersion without leaving the knees suspended.
    shelf = 0.20 * math.exp(-(((x - 0.53) / 1.05) ** 4 + ((y + 0.14) / 0.37) ** 4))
    return z + ripple * flat_mask + shelf


def build_river_diorama(mats):
    """Build circular architectural-style cutaway river diorama (radius 5.2 m)."""
    env_root = create_empty("EnvironmentRoot")
    radius = 5.2
    rings = 34
    segs = 72
    base_z = -1.85

    # 1. Riverbed & riverbank terrain mesh with circular cutaway side wall + bottom cap
    bm = bmesh.new()
    center_v = bm.verts.new((0.0, 0.0, riverbed_height(0.0, 0.0)))
    ring_verts = []

    for r_i in range(1, rings + 1):
        rad = radius * (r_i / rings)
        ring = []
        for s_i in range(segs):
            ang = 2.0 * math.pi * s_i / segs
            x = math.cos(ang) * rad
            y = math.sin(ang) * rad
            z = riverbed_height(x, y)
            ring.append(bm.verts.new((x, y, z)))
        ring_verts.append(ring)

    # Top terrain faces
    for s_i in range(segs):
        ns = (s_i + 1) % segs
        bm.faces.new((center_v, ring_verts[0][s_i], ring_verts[0][ns]))

    for r_i in range(len(ring_verts) - 1):
        r0 = ring_verts[r_i]
        r1 = ring_verts[r_i + 1]
        for s_i in range(segs):
            ns = (s_i + 1) % segs
            bm.faces.new((r0[s_i], r1[s_i], r1[ns], r0[ns]))

    # Outer cutaway skirt down to base_z
    outer_top = ring_verts[-1]
    outer_mid = []
    outer_bot = []
    for s_i in range(segs):
        v = outer_top[s_i]
        mid_z = min(v.co.z - 0.15, max(base_z + 0.25, v.co.z * 0.5 + base_z * 0.5))
        outer_mid.append(bm.verts.new((v.co.x, v.co.y, mid_z)))
        outer_bot.append(bm.verts.new((v.co.x, v.co.y, base_z)))

    for s_i in range(segs):
        ns = (s_i + 1) % segs
        bm.faces.new((outer_top[s_i], outer_mid[s_i], outer_mid[ns], outer_top[ns]))
        bm.faces.new((outer_mid[s_i], outer_bot[s_i], outer_bot[ns], outer_mid[ns]))

    # Bottom cap
    bot_center = bm.verts.new((0.0, 0.0, base_z))
    for s_i in range(segs):
        ns = (s_i + 1) % segs
        bm.faces.new((bot_center, outer_bot[ns], outer_bot[s_i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    terrain = create_mesh_obj("RiverTerrain", bm, parent=env_root)

    # Assign 3 terrain materials by height/position: riverbed sand, shoreline grass, cutaway earth
    terrain.data.materials.append(mats["riverbed"])
    terrain.data.materials.append(mats["grass"])
    terrain.data.materials.append(mats["earth_cutaway"])
    for poly in terrain.data.polygons:
        c = poly.center
        dist = math.hypot(c.x, c.y)
        if dist > radius - 0.04 or c.z <= base_z + 0.02:
            poly.material_index = 2
        elif c.z > 0.16:
            poly.material_index = 1
        else:
            poly.material_index = 0

    # 2. Subtle museum plinth ring around the base
    plinth = make_lathe_mesh(
        "DioramaPlinthRing",
        [
            (radius + 0.02, base_z - 0.16),
            (radius + 0.10, base_z - 0.16),
            (radius + 0.10, base_z + 0.04),
            (radius + 0.01, base_z + 0.08),
            (radius - 0.02, base_z + 0.02),
        ],
        segments=72,
        mat=mats["plinth"],
        parent=env_root,
    )

    # 3. Placeholder Blender water volume mesh (Three.js replaces/enhances surface with living water shader)
    bm_w = bmesh.new()
    w_rad = radius - 0.02
    w_segs = 72
    w_rings = 20
    wc = bm_w.verts.new((0.0, 0.0, 0.0))
    w_rv = []
    for ri in range(1, w_rings + 1):
        rr = w_rad * (ri / w_rings)
        ring = []
        for si in range(w_segs):
            ang = 2.0 * math.pi * si / w_segs
            x = math.cos(ang) * rr
            y = math.sin(ang) * rr
            ring.append(bm_w.verts.new((x, y, 0.0)))
        w_rv.append(ring)
    for si in range(w_segs):
        ns = (si + 1) % w_segs
        bm_w.faces.new((wc, w_rv[0][si], w_rv[0][ns]))
    for ri in range(len(w_rv) - 1):
        for si in range(w_segs):
            ns = (si + 1) % w_segs
            bm_w.faces.new((w_rv[ri][si], w_rv[ri + 1][si], w_rv[ri + 1][ns], w_rv[ri][ns]))
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    create_mesh_obj("WaterSurface", bm_w, mat=mats["water"], parent=env_root)

    # 4. Natural river stones & mossy boulders
    rng = random.Random(777)
    stones_root = create_empty("RiverStones", parent=env_root)

    def spawn_stone(name, x, y, sx, sy, sz, mat, z_offset=-0.03):
        bm_s = bmesh.new()
        bmesh.ops.create_icosphere(bm_s, subdivisions=2, radius=1.0)
        for v in bm_s.verts:
            n = 1.0 + 0.16 * math.sin(v.co.x * 3.2 + x) * math.cos(v.co.y * 2.9 - y)
            v.co.x *= sx * n
            v.co.y *= sy * n
            v.co.z *= sz * (0.85 if v.co.z < 0 else 1.0) * n
        bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
        z = riverbed_height(x, y) + z_offset
        return create_mesh_obj(
            name,
            bm_s,
            mat=mat,
            parent=stones_root,
            location=(x, y, z),
            rotation=(rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), rng.uniform(0, math.tau)),
        )

    # Smooth riverbed pebbles
    for i in range(42):
        ang = rng.uniform(0, math.tau)
        dist = rng.uniform(0.95, 4.55)
        x = math.cos(ang) * dist
        y = math.sin(ang) * dist
        # Keep immediate standing area smooth
        if math.hypot(x - 0.1, y - 0.05) < 0.95:
            continue
        z_bed = riverbed_height(x, y)
        if z_bed < 0.05:
            s = rng.uniform(0.09, 0.24)
            m = mats["stone_dark"] if i % 3 == 0 else mats["stone_warm"]
            spawn_stone(f"Pebble_{i:02d}", x, y, s * rng.uniform(1.0, 1.4), s * rng.uniform(0.8, 1.2), s * 0.55, m, z_offset=0.02)

    # Larger scenic shoreline boulders on far bank (+Y) and upstream/downstream edges
    boulder_specs = [
        (-2.6, 2.35, 0.72, 0.55, 0.42),
        (-1.55, 2.70, 0.55, 0.46, 0.34),
        (1.85, 2.55, 0.68, 0.52, 0.38),
        (2.85, 2.10, 0.62, 0.48, 0.36),
        (-3.65, 1.25, 0.58, 0.45, 0.34),
        (3.55, 1.45, 0.60, 0.44, 0.32),
        (-3.20, -2.55, 0.52, 0.42, 0.28),
        (3.15, -2.45, 0.55, 0.44, 0.30),
    ]
    for i, (bx, by, sx, sy, sz) in enumerate(boulder_specs):
        spawn_stone(
            f"Boulder_{i:02d}",
            bx,
            by,
            sx,
            sy,
            sz,
            mats["stone_warm"] if i % 2 == 0 else mats["stone_moss"],
            z_offset=sz * 0.25,
        )

    # Stepping stones entering from near bank (-Y, left-ish)
    step_coords = [(-1.85, -3.55), (-1.52, -2.95), (-1.22, -2.35), (-0.95, -1.78)]
    for i, (sx_p, sy_p) in enumerate(step_coords):
        spawn_stone(f"StepStone_{i}", sx_p, sy_p, 0.34, 0.26, 0.11, mats["stone_warm"], z_offset=0.03)

    # 5. Stylized Mediterranean Olive / Willow Trees on far bank (+Y)
    foliage_root = create_empty("FarBankFoliage", parent=env_root)

    def spawn_olive_tree(name, tx, ty, scale=1.0, seed=1):
        trng = random.Random(seed)
        tz = riverbed_height(tx, ty) - 0.08
        tree_empty = create_empty(name, parent=foliage_root, location=(tx, ty, tz))

        # Gently curved trunk + 2 main limbs
        trunk_profile = [
            (0.18 * scale, 0.0),
            (0.14 * scale, 0.35 * scale),
            (0.11 * scale, 0.95 * scale),
            (0.08 * scale, 1.55 * scale),
            (0.04 * scale, 1.95 * scale),
        ]
        make_lathe_mesh(
            f"{name}_Trunk",
            trunk_profile,
            segments=10,
            mat=mats["bark"],
            parent=tree_empty,
            rotation=(trng.uniform(-0.08, 0.08), trng.uniform(-0.1, 0.1), 0),
        )

        # Layered sculptural olive canopy puffs
        canopy_offsets = [
            (0.0, 0.0, 2.20, 0.95, 0.85, 0.62),
            (-0.55, 0.18, 1.92, 0.68, 0.62, 0.48),
            (0.58, -0.14, 1.98, 0.72, 0.64, 0.50),
            (0.10, 0.45, 2.02, 0.66, 0.58, 0.46),
            (-0.18, -0.38, 1.88, 0.60, 0.55, 0.44),
        ]
        for ci, (ox, oy, oz, rx, ry, rz) in enumerate(canopy_offsets):
            bm_c = bmesh.new()
            bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=1.0)
            for v in bm_c.verts:
                wobble = 1.0 + 0.14 * math.sin(v.co.x * 4.0 + ci) * math.cos(v.co.z * 3.5)
                v.co.x *= rx * scale * wobble
                v.co.y *= ry * scale * wobble
                v.co.z *= rz * scale * wobble
            bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
            mat_leaf = mats["leaf_olive"] if ci % 2 == 0 else mats["leaf_sage"]
            create_mesh_obj(
                f"{name}_Canopy_{ci}",
                bm_c,
                mat=mat_leaf,
                parent=tree_empty,
                location=(ox * scale, oy * scale, oz * scale),
            )

    spawn_olive_tree("OliveTree_West", -2.35, 3.35, scale=1.08, seed=11)
    spawn_olive_tree("OliveTree_East", 2.55, 3.10, scale=0.95, seed=22)
    spawn_olive_tree("OliveTree_Far", 0.35, 4.05, scale=0.82, seed=33)

    # 6. Riverbank Reeds / Rushes clusters (kept off center front sightline)
    reed_clusters = [
        (-3.5, 1.95), (-2.9, 2.20), (-1.1, 2.45), (1.35, 2.35), (3.15, 2.05),
        (-3.6, -1.85), (3.45, -1.95),
    ]
    for ci, (rx, ry) in enumerate(reed_clusters):
        rz = riverbed_height(rx, ry) - 0.05
        cl_root = create_empty(f"Reeds_{ci:02d}", parent=foliage_root, location=(rx, ry, rz))
        for bi in range(7):
            h = rng.uniform(0.55, 1.05)
            dx = rng.uniform(-0.28, 0.28)
            dy = rng.uniform(-0.28, 0.28)
            lean_x = rng.uniform(-0.22, 0.22)
            lean_y = rng.uniform(-0.22, 0.22)
            make_lathe_mesh(
                f"Reed_{ci}_{bi}",
                [(0.024, 0.0), (0.018, h * 0.55), (0.008, h * 0.92), (0.001, h)],
                segments=6,
                mat=mats["reed"],
                parent=cl_root,
                location=(dx, dy, 0.0),
                rotation=(lean_x, lean_y, 0.0),
            )

    return env_root


def cloth_folds(count, depth, z_full, z_none, phase=0.0):
    """Radial multiplier for vertical drape folds, full strength at z_full fading out by z_none.
    count must be even so both harmonics wrap seamlessly around the lathe."""
    def f(ang, z):
        t = min(1.0, max(0.0, (z - z_none) / (z_full - z_none)))
        wave = 0.6 * math.sin(ang * count + phase) + 0.4 * math.sin(ang * (count // 2 + 1) + 1.3 + phase)
        return 1.0 + depth * t * wave
    return f


def make_weave_normal_image(size=128, threads=16, seed=5):
    """Procedural plain-weave linen normal map (tileable), packed into the .blend and GLB."""
    rng = random.Random(seed)
    period = size / threads
    jitter = [[rng.uniform(-0.12, 0.12) for _ in range(threads)] for _ in range(threads)]

    def height(x, y):
        cx, cy = x / period, y / period
        ix, iy = int(cx) % threads, int(cy) % threads
        fx, fy = cx - int(cx), cy - int(cy)
        if (ix + iy) % 2 == 0:  # warp thread on top
            hgt = math.sin(math.pi * fx) ** 0.6 * (0.55 + 0.45 * math.sin(math.pi * fy))
        else:  # weft thread on top
            hgt = math.sin(math.pi * fy) ** 0.6 * (0.55 + 0.45 * math.sin(math.pi * fx))
        return hgt + jitter[iy][ix]

    hmap = [[height(x, y) for x in range(size)] for y in range(size)]
    pixels = []
    k = 2.2
    for y in range(size):
        for x in range(size):
            dx = hmap[y][(x + 1) % size] - hmap[y][(x - 1) % size]
            dy = hmap[(y + 1) % size][x] - hmap[(y - 1) % size][x]
            n = Vector((-dx * k, -dy * k, 1.0)).normalized()
            pixels.extend((n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5, 1.0))
    img = bpy.data.images.new("LinenWeaveNormal", size, size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels = pixels
    img.pack()
    return img


def add_fabric_detail(mat, weave_img, strength=0.3, sheen=0.6):
    """Linen weave normal map + cloth sheen (exported as glTF normalTexture + KHR_materials_sheen)."""
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = weave_img
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.6


def build_hair(prefix, head, hair_mat, s, style):
    """Hair shell that follows the skull with a natural hairline and soft clumps."""
    if style == "young":
        front_line, volume, fringe = 0.20, 1.035, 0.06
    else:  # mature: slightly receding, closer cropped
        front_line, volume, fringe = 0.36, 1.0, 0.0
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0, calc_uvs=True)
    drop = []
    for v in bm.verts:
        c = v.co
        front = max(0.0, c.x)
        back = max(0.0, -c.x)
        threshold = 0.04 + front_line * front ** 1.5 - 0.62 * back ** 1.2
        # A soft fringe dips onto the forehead near the center line.
        threshold -= fringe * max(0.0, 1.0 - abs(c.y) * 2.5) * front
        if c.z < threshold:
            drop.append(v)
            continue
        az = math.atan2(c.y, c.x)
        clump = 1.0 + 0.035 * math.sin(az * 9.0 + c.z * 5.0) * (0.4 + 0.6 * max(0.0, c.z))
        c *= volume * clump
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    for v in bm.verts:
        v.co.x *= 0.134 * s
        v.co.y *= 0.108 * s
        v.co.z *= 0.152 * s
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.007 * s)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(f"{prefix}_Hair", bm, mat=hair_mat, parent=head, location=(-0.004 * s, 0.0, 0.155 * s))


def build_face(prefix, head, mats, hair_mat, skin_mat, s):
    """Eyes, brows, nose, mouth and ears on the +X face so expression and facing read clearly."""
    for side, sy in (("L", 1.0), ("R", -1.0)):
        make_blob(f"{prefix}_Eye_{side}", (0.010 * s, 0.015 * s, 0.011 * s), mats["eye"], parent=head,
                  location=(0.103 * s, sy * 0.036 * s, 0.136 * s), subdivisions=2)
        make_blob(f"{prefix}_Brow_{side}", (0.008 * s, 0.026 * s, 0.0055 * s), hair_mat, parent=head,
                  location=(0.107 * s, sy * 0.039 * s, 0.164 * s), rotation=(sy * 0.16, 0.0, sy * -0.12), subdivisions=2)

        def ear_shape(c):
            c.x *= 1.0 - 0.25 * max(0.0, c.z)  # narrower top lobe

        make_blob(f"{prefix}_Ear_{side}", (0.021 * s, 0.011 * s, 0.033 * s), skin_mat, parent=head,
                  location=(-0.006 * s, sy * 0.094 * s, 0.128 * s), rotation=(0.0, -0.18, 0.0), shape=ear_shape)

    def nose_shape(c):
        c.x += 0.35 * max(0.0, -c.z)  # tip projects forward at the bottom
        c.y *= 0.75 + 0.35 * max(0.0, -c.z)  # wider nostril base

    make_blob(f"{prefix}_Nose", (0.020 * s, 0.016 * s, 0.030 * s), skin_mat, parent=head,
              location=(0.110 * s, 0.0, 0.112 * s), shape=nose_shape)
    make_blob(f"{prefix}_Mouth", (0.007 * s, 0.021 * s, 0.0045 * s), mats["lip"], parent=head,
              location=(0.100 * s, 0.0, 0.068 * s), subdivisions=2)


def build_hand(prefix, side, elbow, skin_mat, s):
    """Relaxed hand: palm, gently curled fingers and an opposable thumb pointing forward (+X)."""
    inward = -1.0 if side == "L" else 1.0
    hand = create_empty(f"{prefix}_HandPivot_{side}", parent=elbow, location=(0.0, 0.0, -0.250 * s))

    def palm_shape(c):
        c.y *= 1.0 - 0.3 * max(0.0, c.z)  # slimmer toward the wrist

    make_blob(f"{prefix}_Hand_{side}", (0.040 * s, 0.018 * s, 0.048 * s), skin_mat, parent=hand,
              location=(0.0, 0.0, -0.048 * s), shape=palm_shape)

    def finger_shape(c):
        tip = max(0.0, -c.z)
        c.y *= 1.0 + 0.22 * tip * math.sin(c.x * math.pi * 4.0)  # four finger ridges toward the tips
        c.z *= 1.0 + 0.10 * math.cos(c.x * math.pi * 0.9)  # middle fingers longest

    # Rotating about X curls the fingers toward the palm, which faces the body (inward).
    make_blob(f"{prefix}_Fingers_{side}", (0.036 * s, 0.015 * s, 0.040 * s), skin_mat, parent=hand,
              location=(0.004 * s, inward * 0.004 * s, -0.106 * s), rotation=(inward * 0.22, 0.0, 0.0), shape=finger_shape)
    make_blob(f"{prefix}_Thumb_{side}", (0.012 * s, 0.012 * s, 0.032 * s), skin_mat, parent=hand,
              location=(0.032 * s, inward * 0.008 * s, -0.050 * s), rotation=(inward * 0.25, -0.55, 0.0), subdivisions=2)
    return hand


def build_stylized_figure(prefix, mats, robe_mat, sash_mat, hair_mat, skin_mat, height_scale=1.0, hair_style="young"):
    """
    Build an articulated stylized human figure in a white baptismal robe.
    Local orientation: figure faces +X, stands upright along +Z, root at feet level (Z=0).
    Returns dict of named pivot empties for clean keyframe animation.
    """
    s = height_scale
    root = create_empty(f"{prefix}_Root")

    # Pelvis / waist pivot at Z = 0.96 * s
    pelvis = create_empty(f"{prefix}_Pelvis", parent=root, location=(0.0, 0.0, 0.96 * s))

    # Lower robe skirt with vertical drape folds deepening toward the hem
    lower_robe = make_lathe_mesh(
        f"{prefix}_LowerRobe",
        [
            (0.300 * s, -0.86 * s),
            (0.288 * s, -0.80 * s),
            (0.258 * s, -0.55 * s),
            (0.216 * s, -0.27 * s),
            (0.186 * s, -0.04 * s),
            (0.172 * s, 0.06 * s),
            (0.150 * s, 0.12 * s),
        ],
        segments=40,
        smooth=3,
        mat=robe_mat,
        parent=pelvis,
        scale_xy=(0.95, 1.12),
        radial=cloth_folds(10, 0.055, -0.86 * s, -0.02 * s),
    )

    # Legs: robe-covered thighs, bare shins and feet (visible when kneeling)
    legs = {}
    for side, sy in (("L", 0.095 * s), ("R", -0.095 * s)):
        thigh = create_empty(f"{prefix}_Thigh_{side}", parent=pelvis, location=(0.0, sy, -0.04 * s))
        make_lathe_mesh(
            f"{prefix}_ThighMesh_{side}",
            [(0.0, -0.45 * s), (0.060 * s, -0.42 * s), (0.074 * s, -0.20 * s), (0.084 * s, 0.0), (0.0, 0.05 * s)],
            segments=20,
            smooth=3,
            mat=robe_mat,
            parent=thigh,
        )
        shin = create_empty(f"{prefix}_Shin_{side}", parent=thigh, location=(0.0, 0.0, -0.42 * s))
        make_lathe_mesh(
            f"{prefix}_ShinMesh_{side}",
            [(0.0, -0.45 * s), (0.036 * s, -0.43 * s), (0.044 * s, -0.30 * s), (0.056 * s, -0.12 * s), (0.058 * s, 0.0), (0.0, 0.04 * s)],
            segments=18,
            smooth=3,
            mat=skin_mat,
            parent=shin,
        )

        def foot_shape(c):
            if c.z < 0:
                c.z *= 0.45  # flat sole
            c.y *= 0.85 + 0.25 * max(0.0, c.x)  # wider at the toes

        make_blob(f"{prefix}_Foot_{side}", (0.078 * s, 0.040 * s, 0.032 * s), skin_mat, parent=shin,
                  location=(0.045 * s, 0.0, -0.45 * s), shape=foot_shape)
        legs[f"thigh_{side}"] = thigh
        legs[f"shin_{side}"] = shin

    # Waist sash with a tied knot and two hanging tails
    make_lathe_mesh(
        f"{prefix}_Sash",
        [(0.186 * s, -0.035 * s), (0.195 * s, 0.0), (0.195 * s, 0.04 * s), (0.186 * s, 0.075 * s)],
        segments=40,
        smooth=2,
        mat=sash_mat,
        parent=pelvis,
        scale_xy=(0.95, 1.12),
    )
    make_blob(f"{prefix}_SashKnot", (0.026 * s, 0.036 * s, 0.030 * s), sash_mat, parent=pelvis,
              location=(0.180 * s, 0.035 * s, 0.020 * s))
    for ti, (ty, tilt) in enumerate(((0.028, 0.10), (0.058, -0.06))):
        make_blob(f"{prefix}_SashTail_{ti}", (0.010 * s, 0.026 * s, 0.115 * s), sash_mat, parent=pelvis,
                  location=(0.186 * s, ty * s, -0.090 * s), rotation=(tilt, 0.12, 0.0), subdivisions=2)

    # Upper torso pivot (from waist up to shoulders); extends below the sash so bending never opens a gap
    torso = create_empty(f"{prefix}_Torso", parent=pelvis, location=(0.0, 0.0, 0.05 * s))
    make_lathe_mesh(
        f"{prefix}_TorsoMesh",
        [
            (0.0, -0.15 * s),
            (0.150 * s, -0.13 * s),
            (0.172 * s, -0.02 * s),
            (0.180 * s, 0.12 * s),
            (0.198 * s, 0.28 * s),
            (0.200 * s, 0.36 * s),
            (0.172 * s, 0.43 * s),
            (0.110 * s, 0.475 * s),
            (0.060 * s, 0.49 * s),
            (0.0, 0.495 * s),
        ],
        segments=36,
        smooth=3,
        mat=robe_mat,
        parent=torso,
        scale_xy=(0.80, 1.20),
        radial=cloth_folds(16, 0.022, -0.06 * s, 0.22 * s, phase=0.7),
    )

    # Rounded collar band
    make_lathe_mesh(
        f"{prefix}_Collar",
        [(0.076 * s, 0.452 * s), (0.074 * s, 0.50 * s), (0.064 * s, 0.515 * s)],
        segments=28,
        smooth=2,
        mat=sash_mat,
        parent=torso,
        scale_xy=(1.0, 1.05),
    )

    # Neck & Head pivot
    neck = create_empty(f"{prefix}_Neck", parent=torso, location=(0.01 * s, 0.0, 0.48 * s))
    make_lathe_mesh(
        f"{prefix}_NeckMesh",
        [(0.052 * s, -0.03 * s), (0.049 * s, 0.04 * s), (0.053 * s, 0.09 * s)],
        segments=20,
        smooth=2,
        mat=skin_mat,
        parent=neck,
    )

    head = create_empty(f"{prefix}_Head", parent=neck, location=(0.01 * s, 0.0, 0.065 * s))

    def skull(ang, z):
        jaw = min(1.0, max(0.0, (0.10 * s - z) / (0.08 * s)))
        side = math.sin(ang) ** 2
        back = max(0.0, -math.cos(ang))
        crown = math.exp(-((z - 0.18 * s) / (0.06 * s)) ** 2)
        return 1.0 - 0.13 * jaw * side + 0.05 * back * crown

    make_lathe_mesh(
        f"{prefix}_HeadMesh",
        [
            (0.0, -0.005 * s),
            (0.045 * s, 0.0),
            (0.075 * s, 0.025 * s),
            (0.092 * s, 0.06 * s),
            (0.103 * s, 0.11 * s),
            (0.108 * s, 0.16 * s),
            (0.102 * s, 0.21 * s),
            (0.082 * s, 0.255 * s),
            (0.045 * s, 0.282 * s),
            (0.0, 0.29 * s),
        ],
        segments=36,
        smooth=3,
        mat=skin_mat,
        parent=head,
        scale_xy=(1.10, 0.92),
        radial=skull,
    )
    build_face(prefix, head, mats, hair_mat, skin_mat, s)
    build_hair(prefix, head, hair_mat, s, hair_style)

    # Arms (Left = +Y, Right = -Y because figure faces +X!)
    arms = {}
    for side, sy in (("L", 0.225 * s), ("R", -0.225 * s)):
        shoulder = create_empty(f"{prefix}_Shoulder_{side}", parent=torso, location=(0.0, sy, 0.42 * s))
        make_blob(f"{prefix}_ShoulderCap_{side}", (0.066 * s, 0.064 * s, 0.064 * s), robe_mat, parent=shoulder,
                  location=(0.0, 0.0, -0.005 * s))
        make_lathe_mesh(
            f"{prefix}_UpperArm_{side}",
            [
                (0.0, 0.05 * s),
                (0.068 * s, 0.01 * s),
                (0.072 * s, -0.10 * s),
                (0.066 * s, -0.22 * s),
                (0.062 * s, -0.29 * s),
                (0.0, -0.31 * s),
            ],
            segments=24,
            smooth=3,
            mat=robe_mat,
            parent=shoulder,
        )
        elbow = create_empty(f"{prefix}_Elbow_{side}", parent=shoulder, location=(0.0, 0.0, -0.27 * s))
        # Forearm sleeve opens into a loose cuff that shows the wrist
        make_lathe_mesh(
            f"{prefix}_Forearm_{side}",
            [
                (0.0, 0.05 * s),
                (0.060 * s, 0.01 * s),
                (0.056 * s, -0.10 * s),
                (0.058 * s, -0.18 * s),
                (0.060 * s, -0.215 * s),
            ],
            segments=24,
            smooth=3,
            mat=robe_mat,
            parent=elbow,
        )
        make_lathe_mesh(
            f"{prefix}_Wrist_{side}",
            [(0.046 * s, -0.16 * s), (0.036 * s, -0.215 * s), (0.030 * s, -0.255 * s)],
            segments=16,
            smooth=2,
            mat=skin_mat,
            parent=elbow,
        )
        build_hand(prefix, side, elbow, skin_mat, s)
        arms[f"shoulder_{side}"] = shoulder
        arms[f"elbow_{side}"] = elbow

    return {
        "root": root,
        "pelvis": pelvis,
        "lower_robe": lower_robe,
        "torso": torso,
        "neck": neck,
        "head": head,
        **legs,
        **arms,
    }


def build_symbolic_dove(mats):
    """Build a serene sculptural white dove hovering in the sunlit beam above."""
    root = create_empty("SymbolicDove", location=(0.35, 0.0, 2.35), rotation=(0.0, 0.0, math.radians(-20)))

    # Streamlined dove body
    make_lathe_mesh(
        "Dove_Body",
        [
            (0.0, -0.22),
            (0.045, -0.14),
            (0.072, -0.02),
            (0.068, 0.09),
            (0.042, 0.16),
            (0.046, 0.21),
            (0.026, 0.25),
            (0.0, 0.28),
        ],
        segments=14,
        mat=mats["dove"],
        parent=root,
        rotation=(0.0, math.radians(82), 0.0),
    )

    # Tail fan
    bm_tail = bmesh.new()
    v0 = bm_tail.verts.new((-0.14, 0.0, 0.0))
    v1 = bm_tail.verts.new((-0.34, -0.10, 0.03))
    v2 = bm_tail.verts.new((-0.36, 0.0, 0.04))
    v3 = bm_tail.verts.new((-0.34, 0.10, 0.03))
    bm_tail.faces.new((v0, v1, v2, v3))
    bmesh.ops.solidify(bm_tail, geom=bm_tail.faces[:], thickness=0.015)
    bmesh.ops.recalc_face_normals(bm_tail, faces=bm_tail.faces)
    create_mesh_obj("Dove_Tail", bm_tail, mat=mats["dove"], parent=root)

    wings = {}
    for side, sign in (("L", 1.0), ("R", -1.0)):
        wp = create_empty(f"Dove_WingPivot_{side}", parent=root, location=(0.02, sign * 0.05, 0.02))
        bm_w = bmesh.new()
        pts = [
            (0.06, 0.0, 0.0),
            (-0.08, 0.0, 0.0),
            (-0.14, sign * 0.22, 0.04),
            (-0.04, sign * 0.42, 0.08),
            (0.09, sign * 0.34, 0.05),
            (0.11, sign * 0.14, 0.02),
        ]
        verts = [bm_w.verts.new(p) for p in pts]
        bm_w.faces.new(verts)
        bmesh.ops.solidify(bm_w, geom=bm_w.faces[:], thickness=0.016)
        bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
        create_mesh_obj(f"Dove_Wing_{side}", bm_w, mat=mats["dove"], parent=wp)
        wings[side] = wp

    return {"root": root, "wing_L": wings["L"], "wing_R": wings["R"]}


def kf_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert(data_path="location", frame=frame)


def kf_rot(obj, frame, deg_xyz):
    obj.rotation_euler = tuple(math.radians(a) for a in deg_xyz)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def kf_scale(obj, frame, scale_xyz):
    obj.scale = scale_xyz
    obj.keyframe_insert(data_path="scale", frame=frame)


def animate_baptism_sequence(candidate, baptizer, dove):
    """
    Choreograph the 6-stage True Jesus Church baptism sequence across frames 1..240 (0.0s..10.0s):
      - Frame   1 (0.0s): Stage 0 — Standing in living water (天然活水)
      - Frame  48 (2.0s): Stage 1 — Invocation in the name of Lord Jesus (奉主耶穌聖名)
      - Frame  96 (4.0s): Stage 2 — Head bowed, face downward (面向下・低下頭)
      - Frame 144 (6.0s): Stage 3 — Full immersion completely beneath living water (全身入水・同埋葬)
      - Frame 192 (8.0s): Stage 4 — Rising up from the water (從水裡上來・同復活)
      - Frame 240 (10.0s): Stage 5 — Cleansed & reborn, Holy Spirit witness (聖靈見證・潔淨重生)
    """
    # Place figures in the flowing river channel (feet on riverbed Z = -1.18)
    # Candidate faces +X (slightly angled -10 deg toward camera for clear profile)
    candidate["root"].location = (0.36, -0.14, -0.98)
    candidate["root"].rotation_euler = (0.0, 0.0, math.radians(-10))

    # Baptizer stands slightly upstream-behind on the far side so front camera has unobstructed view
    baptizer["root"].location = (-0.24, 0.34, -1.18)
    baptizer["root"].rotation_euler = (0.0, 0.0, math.radians(-38))

    # --- CANDIDATE CHOREOGRAPHY ---
    # Note: In Blender Z-up for a figure facing +X:
    #   +Y rotation pitches FORWARD (bending torso/head forward & downward toward +X / -Z)!
    #   For arms hanging along -Z:
    #     -Y rotation swings arm FORWARD (+X)!
    #     +X rotation swings Left (+Y) arm INWARD, -X rotation swings Right (-Y) arm INWARD.
    cand_keys = [
        # (frame, pelvis_loc, torso_rot, neck_rot, head_rot, shL, elL, shR, elR, lower_robe_scale)
        # Frame 1: Standing peacefully in flowing river, hands humbly folded across front of waist/chest
        (1,   (0.00, 0.0, 0.96), (0,  3, 0), (0,  4, 0), (0,  3, 0), ( 12, -16, 18), ( 48, -62, 0), (-12, -16, -18), (-48, -62, 0), (1.0, 1.0, 1.0)),
        # Frame 48: Invocation — reverent stillness, hands clasped in prayer, gentle humble bow of head
        (48,  (0.00, 0.0, 0.95), (0,  8, 0), (0, 10, 0), (0, 10, 0), ( 14, -22, 22), ( 54, -76, 0), (-14, -22, -22), (-54, -76, 0), (1.0, 1.0, 1.0)),
        # Frame 96: Head bowed & face downward (面向下) — bending forward toward water
        (96,  (0.05, 0.0, 0.78), (0, 44, 0), (0, 22, 0), (0, 22, 0), ( 16, -14, 22), ( 56, -78, 0), (-16, -14, -22), (-56, -78, 0), (1.05, 1.05, 0.84)),
        # Frame 126: Entering full submergence
        (126, (0.14, 0.0, 0.50), (0, 68, 0), (0, 18, 0), (0, 16, 0), ( 14, -10, 20), ( 54, -74, 0), (-14, -10, -20), (-54, -74, 0), (1.12, 1.10, 0.62)),
        # Frame 144: FULL IMMERSION (全身入水) — entire body & head strictly below Z=0.0, face straight down!
        (144, (0.18, 0.0, 0.44), (0, 76, 0), (0, 14, 0), (0, 14, 0), ( 14,  -8, 20), ( 52, -72, 0), (-14,  -8, -20), (-52, -72, 0), (1.14, 1.12, 0.56)),
        # Frame 162: Hold immersed briefly so users can clearly inspect underwater posture
        (162, (0.18, 0.0, 0.45), (0, 74, 0), (0, 14, 0), (0, 14, 0), ( 14,  -8, 20), ( 52, -72, 0), (-14,  -8, -20), (-52, -72, 0), (1.14, 1.12, 0.57)),
        # Frame 192: Rising up from the living water (從水裡上來)
        (192, (0.04, 0.0, 0.94), (0, -4, 0), (0, -5, 0), (0, -6, 0), ( 14, -18, 18), ( 48, -68, 0), (-14, -18, -18), (-48, -68, 0), (1.0, 1.0, 0.98)),
        # Frame 240: Peaceful completion, renewed upright posture
        (240, (0.00, 0.0, 0.96), (0,  0, 0), (0, -2, 0), (0, -3, 0), ( 14, -20, 20), ( 52, -72, 0), (-14, -20, -20), (-52, -72, 0), (1.0, 1.0, 1.0)),
    ]

    for f, ploc, trot, nrot, hrot, shL, elL, shR, elR, rscale in cand_keys:
        # Kneel for preparation and immersion; stand after emerging.
        kneeling = f < 192
        hip_height = 0.54 if f <= 96 else 0.48 if kneeling else 0.96
        kf_loc(candidate["pelvis"], f, (ploc[0], ploc[1], hip_height))
        if f == 96:
            trot, nrot, hrot = (0, 16, 0), (0, 25, 0), (0, 25, 0)
        kf_rot(candidate["torso"], f, trot)
        kf_rot(candidate["neck"], f, nrot)
        kf_rot(candidate["head"], f, hrot)
        kf_rot(candidate["shoulder_L"], f, shL)
        kf_rot(candidate["elbow_L"], f, elL)
        kf_rot(candidate["shoulder_R"], f, shR)
        kf_rot(candidate["elbow_R"], f, elR)
        kf_scale(candidate["lower_robe"], f, (rscale[0], rscale[1], 0.45 if kneeling else 1.0))
        thigh_pitch = (-10.0 if f <= 96 else -30.0) if kneeling else 0.0
        shin_pitch = 90.0 - thigh_pitch if kneeling else 0.0
        kf_rot(candidate["thigh_L"], f, (0, thigh_pitch, 0))
        kf_rot(candidate["thigh_R"], f, (0, thigh_pitch, 0))
        kf_rot(candidate["shin_L"], f, (0, shin_pitch, 0))
        kf_rot(candidate["shin_R"], f, (0, shin_pitch, 0))

    # --- BAPTIZER CHOREOGRAPHY ---
    # Baptizer stands reverently, raises right hand during invocation (Frame 48),
    # then places hands gently on candidate's back/shoulder to guide face-down full immersion (Frames 96-162),
    # then assists rising (Frame 192-240).
    bap_keys = [
        # (frame, pelvis_loc, torso_rot, head_rot, shL, elL, shR, elR)
        (1,   (0.00, 0.0, 1.00), (0,  3, 0), (0,  4, 0), ( 10, -14, 14), ( 38, -48, 0), (-10, -14, -14), (-38, -48, 0)),
        # Frame 48: Invocation — right hand raised reverently in the Name of Lord Jesus
        (48,  (0.00, 0.0, 1.00), (0,  2, 0), (0, -6, 0), ( 12, -18, 16), ( 42, -56, 0), (-16, -132, -8), (-10, -22, 0)),
        # Frame 96: Guiding candidate forward & downward (hands gently steadying back/shoulders)
        (96,  (0.06, 0.0, 0.97), (0, 16, 0), (0, 14, 0), ( 10, -48, 8), ( 12, -24, 0), (-10, -58, -8), (-12, -26, 0)),
        # Frame 144: Guiding full immersion smoothly beneath the water
        (144, (0.12, 0.0, 0.90), (0, 32, 0), (0, 24, 0), ( 12, -62, 6), ( 8, -18, 0), (-12, -72, -6), (-8, -18, 0)),
        # Frame 162: Holding gentle guiding posture during full immersion
        (162, (0.12, 0.0, 0.90), (0, 31, 0), (0, 23, 0), ( 12, -60, 6), ( 8, -18, 0), (-12, -70, -6), (-8, -18, 0)),
        # Frame 192: Assisting candidate rising from the water
        (192, (0.04, 0.0, 0.99), (0,  8, 0), (0,  4, 0), ( 10, -30, 12), ( 28, -40, 0), (-10, -36, -12), (-28, -40, 0)),
        # Frame 240: Peaceful blessing posture
        (240, (0.00, 0.0, 1.00), (0,  2, 0), (0,  0, 0), ( 12, -18, 16), ( 42, -56, 0), (-12, -20, -16), (-42, -56, 0)),
    ]

    for f, ploc, trot, hrot, shL, elL, shR, elR in bap_keys:
        kf_loc(baptizer["pelvis"], f, ploc)
        kf_rot(baptizer["torso"], f, trot)
        kf_rot(baptizer["head"], f, hrot)
        kf_rot(baptizer["shoulder_L"], f, shL)
        kf_rot(baptizer["elbow_L"], f, elL)
        kf_rot(baptizer["shoulder_R"], f, shR)
        kf_rot(baptizer["elbow_R"], f, elR)

    # --- SYMBOLIC DOVE CHOREOGRAPHY (descends softly as candidate rises from water, Matt 3:16) ---
    dove_keys = [
        (1,   (0.25, 0.20, 3.10), (0.01, 0.01, 0.01)),
        (144, (0.25, 0.15, 2.85), (0.01, 0.01, 0.01)),
        (178, (0.32, 0.05, 2.25), (0.85, 0.85, 0.85)),
        (196, (0.36, -0.05, 1.82), (1.05, 1.05, 1.05)),
        (218, (0.38, -0.08, 1.72), (1.02, 1.02, 1.02)),
        (240, (0.36, -0.06, 1.78), (1.00, 1.00, 1.00)),
    ]
    for f, loc, sc in dove_keys:
        kf_loc(dove["root"], f, loc)
        kf_scale(dove["root"], f, sc)

    # Gentle wing flap across entire clip
    for f in range(1, TOTAL_FRAMES + 1, 12):
        up = (f // 12) % 2 == 0
        ang = 24 if up else -14
        kf_rot(dove["wing_L"], f, (ang, 0, 0))
        kf_rot(dove["wing_R"], f, (-ang, 0, 0))


def verify_submersion_bounds(candidate):
    """Evaluate frame 144 (full immersion) and print candidate's world Z bounds to verify complete immersion."""
    bpy.context.scene.frame_set(144)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_z = 999.0
    max_z = -999.0
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.name.startswith("Candidate_"):
            ev = obj.evaluated_get(depsgraph)
            mesh = ev.to_mesh()
            for v in mesh.vertices:
                wz = (ev.matrix_world @ v.co).z
                min_z = min(min_z, wz)
                max_z = max(max_z, wz)
            ev.to_mesh_clear()
    print(f"[VERIFY Frame 144 Full Immersion] Candidate world Z range: [{min_z:.3f} m, {max_z:.3f} m] (waterline = 0.000 m)")
    assert max_z < -0.05, f"Candidate not fully submerged! max_z={max_z:.3f}"
    bpy.context.scene.frame_set(1)


def main():
    clear_scene()

    mats = {
        "riverbed": make_material("RiverbedSand", (0.64, 0.56, 0.43), roughness=0.88),
        "grass": make_material("BankGrass", (0.38, 0.49, 0.30), roughness=0.86),
        "earth_cutaway": make_material("EarthCutaway", (0.44, 0.36, 0.28), roughness=0.92),
        "plinth": make_material("DioramaPlinth", (0.20, 0.24, 0.26), roughness=0.55, metallic=0.1),
        "water": make_material("LivingWater", (0.16, 0.56, 0.68), roughness=0.08, alpha=0.58),
        "stone_warm": make_material("StoneWarm", (0.58, 0.53, 0.46), roughness=0.82),
        "stone_dark": make_material("StoneDark", (0.42, 0.44, 0.43), roughness=0.78),
        "stone_moss": make_material("StoneMoss", (0.45, 0.49, 0.38), roughness=0.85),
        "bark": make_material("OliveBark", (0.36, 0.27, 0.19), roughness=0.92),
        "leaf_olive": make_material("LeafOlive", (0.34, 0.46, 0.28), roughness=0.80),
        "leaf_sage": make_material("LeafSage", (0.46, 0.56, 0.39), roughness=0.80),
        "reed": make_material("RiverReed", (0.39, 0.50, 0.26), roughness=0.78),
        "robe_candidate": make_material("RobeCandidate", (0.96, 0.95, 0.92), roughness=0.72),
        "sash_candidate": make_material("SashCandidate", (0.83, 0.78, 0.68), roughness=0.68),
        "robe_baptizer": make_material("RobeBaptizer", (0.93, 0.94, 0.95), roughness=0.70),
        "sash_baptizer": make_material("SashBaptizer", (0.74, 0.65, 0.47), roughness=0.62),
        "skin_cand": make_material("SkinCandidate", (0.86, 0.69, 0.57), roughness=0.55),
        "skin_bap": make_material("SkinBaptizer", (0.80, 0.63, 0.51), roughness=0.55),
        "hair_cand": make_material("HairCandidate", (0.09, 0.07, 0.06), roughness=0.55),
        "hair_bap": make_material("HairBaptizer", (0.36, 0.34, 0.33), roughness=0.6),
        "eye": make_material("Eye", (0.04, 0.03, 0.03), roughness=0.2),
        "lip": make_material("Lip", (0.66, 0.42, 0.38), roughness=0.5),
        "dove": make_material("SymbolicDove", (0.99, 0.98, 0.95), roughness=0.35, emission=(0.98, 0.93, 0.78), emission_strength=0.45),
    }

    weave = make_weave_normal_image()
    for key in ("robe_candidate", "robe_baptizer"):
        add_fabric_detail(mats[key], weave)
    for key in ("sash_candidate", "sash_baptizer"):
        add_fabric_detail(mats[key], weave, strength=0.45, sheen=0.3)

    build_river_diorama(mats)

    candidate = build_stylized_figure(
        "Candidate",
        mats,
        robe_mat=mats["robe_candidate"],
        sash_mat=mats["sash_candidate"],
        hair_mat=mats["hair_cand"],
        skin_mat=mats["skin_cand"],
        height_scale=0.98,
    )
    baptizer = build_stylized_figure(
        "Baptizer",
        mats,
        robe_mat=mats["robe_baptizer"],
        sash_mat=mats["sash_baptizer"],
        hair_mat=mats["hair_bap"],
        skin_mat=mats["skin_bap"],
        height_scale=1.04,
        hair_style="mature",
    )
    dove = build_symbolic_dove(mats)

    animate_baptism_sequence(candidate, baptizer, dove)
    verify_submersion_bounds(candidate)

    # Save editable Blender .blend file
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[OK] Saved Blender source: {OUT_BLEND}")

    # Export glTF 2.0 Binary (.glb) with animation for Three.js
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_animations=True,
        export_animation_mode="SCENE",
        export_frame_range=True,
        export_frame_step=1,
        export_materials="EXPORT",
        export_normals=True,
    )
    size_kb = os.path.getsize(OUT_GLB) / 1024.0
    print(f"[OK] Exported Three.js GLB: {OUT_GLB} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
