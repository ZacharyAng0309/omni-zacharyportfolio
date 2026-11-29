#!/usr/bin/env python3
"""
Independently imports `public/models/zachary_companion.glb` into a clean factory Blender 5.2 session,
verifies structural/animation/rig/morph/grounding/posture/clearance/budget invariants, and renders
both a 9-panel (3x3) primary Cycles studio inspection sheet (`screenshots/zachary_companion_blender_review.png`)
and a 4-panel (2x2) contextual actions sheet (`screenshots/zachary_companion_actions_review.png`).
"""
from __future__ import annotations

import json
import math
import os
import struct
import tempfile
import numpy as np
import bpy
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree


REQUIRED_MESHES = [
    "SM_Companion_Body",
    "SM_Companion_Glasses",
]

REQUIRED_BONES = [
    "Hips",
    "Spine",
    "Spine1",
    "Neck",
    "Head",
    "LeftShoulder",
    "LeftArm",
    "LeftForeArm",
    "LeftHand",
    "RightShoulder",
    "RightArm",
    "RightForeArm",
    "RightHand",
    "LeftUpLeg",
    "LeftLeg",
    "LeftFoot",
    "RightUpLeg",
    "RightLeg",
    "RightFoot",
]

REQUIRED_CLIPS = {
    "Idle_Breathing": (73, 3.00),
    "Walk_Forward": (25, 1.00),
    "Gesture_Present": (49, 2.00),
    "Turn_Greet": (49, 2.00),
    "Intro_Welcome": (73, 3.00),
    "Gesture_Usher": (61, 2.50),
    "Idle_Confident_Shift": (97, 4.00),
}

REQUIRED_MATERIALS = [
    "Mat_Companion_Body",
    "Mat_Companion_Face",
    "Mat_Companion_GlassesMetal",
    "Mat_Companion_GlassesLens",
]


def clear_scene() -> None:
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for arm in list(bpy.data.armatures):
        bpy.data.armatures.remove(arm)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)


def setup_studio() -> None:
    scene = bpy.context.scene
    world = bpy.data.worlds.new("CompanionReviewWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.025, 0.028, 0.036, 1.0)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (0.085, 0.082, 0.092, 1.0)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.90
    out = nt.nodes.new("ShaderNodeOutputWorld")

    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Matte dark basalt floor disc for clear shadow & sneaker grounding check
    import bmesh
    bm_floor = bmesh.new()
    bmesh.ops.create_cone(bm_floor, cap_ends=True, cap_tris=False, segments=64, radius1=2.0, radius2=2.0, depth=0.04)
    for v in bm_floor.verts:
        v.co.z -= 0.02
    mesh_f = bpy.data.meshes.new("ReviewFloor")
    bm_floor.to_mesh(mesh_f)
    bm_floor.free()
    mat_f = bpy.data.materials.new("ReviewFloorMat")
    mat_f.use_nodes = True
    bsdf = mat_f.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.045, 0.048, 0.056, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.45
    mesh_f.materials.append(mat_f)
    floor_obj = bpy.data.objects.new("ReviewFloor", mesh_f)
    scene.collection.objects.link(floor_obj)

    def add_area(name: str, loc: tuple[float, float, float], rot_deg: tuple[float, float, float], energy: float, size: float, color: tuple[float, float, float]):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lobj)

    # Calibrated 4-light portrait & figurine studio matching Act 1 Sovereign Titanium Atelier
    add_area("KeySoftbox", (1.8, -2.5, 2.2), (66, 0, 34), energy=155.0, size=2.2, color=(1.0, 0.96, 0.91))
    add_area("CoolFill", (-2.6, -2.2, 1.6), (72, 0, -48), energy=78.0, size=2.4, color=(0.82, 0.90, 1.0))
    add_area("ChampagneRim", (-0.9, 2.5, 2.1), (-68, 0, 160), energy=130.0, size=1.8, color=(1.0, 0.86, 0.65))
    add_area("FrontEyeCatchlight", (0.25, -2.8, 1.55), (86, 0, 5), energy=42.0, size=0.45, color=(1.0, 0.98, 0.95))

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"


def look_at(obj: bpy.types.Object, target: Vector) -> None:
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def set_clip_frame(arm_obj: bpy.types.Object, clip_name: str, frame: float) -> None:
    if arm_obj.animation_data is None:
        return
    # Mute all NLA tracks except target, or set active action directly from matching NLA strip
    target_act = None
    target_slot = None
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True
        for st in tr.strips:
            if clip_name in (tr.name, st.action.name if st.action else ""):
                target_act = st.action
                target_slot = st.action_slot
    if target_act is None:
        target_act = bpy.data.actions.get(clip_name)
    assert target_act is not None, f"Could not activate clip {clip_name}"
    arm_obj.animation_data.action = target_act
    if target_slot is not None:
        arm_obj.animation_data.action_slot = target_slot
    elif len(target_act.slots) > 0:
        arm_obj.animation_data.action_slot = target_act.slots[0]
    f_int = int(math.floor(float(frame) + 1e-6))
    sub = max(0.0, min(1.0, float(frame) - f_int))
    bpy.context.scene.frame_set(f_int, subframe=sub)
    bpy.context.view_layer.update()


def find_clip_action(arm_obj: bpy.types.Object, clip_name: str):
    if arm_obj.animation_data:
        for tr in arm_obj.animation_data.nla_tracks:
            for st in tr.strips:
                if clip_name in (tr.name, st.action.name if st.action else "") and st.action:
                    return st.action
    return bpy.data.actions.get(clip_name)


def snapshot_pose(arm_obj: bpy.types.Object) -> tuple[dict[str, Quaternion], Vector]:
    bpy.context.view_layer.update()
    rots = {
        bname: arm_obj.pose.bones[bname].rotation_quaternion.normalized().copy()
        for bname in REQUIRED_BONES
    }
    hips_head = (arm_obj.matrix_world @ arm_obj.pose.bones["Hips"].head).copy()
    return rots, hips_head


def pose_diff(
    a: tuple[dict[str, Quaternion], Vector],
    b: tuple[dict[str, Quaternion], Vector],
) -> tuple[float, float]:
    rots_a, hips_a = a
    rots_b, hips_b = b
    max_deg = 0.0
    for bname in REQUIRED_BONES:
        dot = min(1.0, abs(rots_a[bname].dot(rots_b[bname])))
        ang_deg = 2.0 * math.degrees(math.acos(dot))
        if ang_deg > max_deg:
            max_deg = ang_deg
    hips_dist = (hips_a - hips_b).length
    return max_deg, hips_dist


def eval_world_bounds(mesh_map: dict[str, bpy.types.Object]) -> tuple[float, float, int]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_z = 999.0
    max_z = -999.0
    total_tris = 0
    for mname in REQUIRED_MESHES:
        obj = mesh_map[mname]
        ev = obj.evaluated_get(depsgraph)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        total_tris += len(me.loop_triangles)
        for v in me.vertices:
            wp = obj.matrix_world @ v.co
            assert all(math.isfinite(c) for c in wp), f"Non-finite vertex in {mname}"
            if wp.z < min_z:
                min_z = wp.z
            if wp.z > max_z:
                max_z = wp.z
        ev.to_mesh_clear()
    return min_z, max_z, total_tris


def recovered_world_euler_deg(arm_obj: bpy.types.Object, bone_name: str) -> tuple[float, float, float]:
    pb = arm_obj.pose.bones[bone_name]
    arm_w = arm_obj.matrix_world.to_3x3()
    w_rot = (arm_w @ pb.matrix.to_3x3()) @ pb.bone.matrix_local.to_3x3().inverted()
    e = w_rot.to_euler("XYZ")
    return (math.degrees(e.x), math.degrees(e.y), math.degrees(e.z))


def measure_bvhtree_arm_clearance(body_obj: bpy.types.Object) -> tuple[float, float, float]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    ev = body_obj.evaluated_get(depsgraph)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    assert len(me.vertices) == len(body_obj.data.vertices), "Evaluated vertex count mismatch"

    vg_name_by_idx = {vg.index: vg.name for vg in body_obj.vertex_groups}
    torso_names = {"Hips", "Spine", "Spine1", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"}
    l_arm_names = {"LeftForeArm", "LeftHand"}
    r_arm_names = {"RightForeArm", "RightHand"}

    world_pts = [body_obj.matrix_world @ v.co for v in me.vertices]
    w_torso = [0.0] * len(world_pts)
    w_l_arm = [0.0] * len(world_pts)
    w_r_arm = [0.0] * len(world_pts)

    for i, base_v in enumerate(body_obj.data.vertices):
        wt = 0.0
        wl = 0.0
        wr = 0.0
        for g in base_v.groups:
            gname = vg_name_by_idx.get(g.group, "")
            if gname in torso_names:
                wt += g.weight
            if gname in l_arm_names:
                wl += g.weight
            if gname in r_arm_names:
                wr += g.weight
        w_torso[i] = wt
        w_l_arm[i] = wl
        w_r_arm[i] = wr

    torso_half_width = max(
        (abs(world_pts[i].x) for i in range(len(world_pts)) if w_torso[i] > 0.85 and 0.60 <= world_pts[i].z <= 1.05),
        default=0.0,
    )
    assert torso_half_width > 0.10, f"Unexpected torso_half_width={torso_half_width:.4f}"

    torso_tris = [
        tuple(tri.vertices)
        for tri in me.loop_triangles
        if all(w_torso[vi] > 0.85 and world_pts[vi].z <= 1.05 for vi in tri.vertices)
    ]
    assert len(torso_tris) > 100, f"Too few torso/thigh triangles for clearance BVHTree: {len(torso_tris)}"
    torso_bvh = BVHTree.FromPolygons(world_pts, torso_tris)

    min_l = 999.0
    min_r = 999.0
    for i, wp in enumerate(world_pts):
        if wp.z > 0.86:
            continue
        if w_l_arm[i] > 0.90:
            assert wp.x > 0.0, f"Left forearm/hand vertex crossed centerline: x={wp.x:.4f}, z={wp.z:.4f}"
            _loc, _norm, _idx, dist = torso_bvh.find_nearest(wp)
            if dist is not None and dist < min_l:
                min_l = dist
        if w_r_arm[i] > 0.90:
            assert wp.x < 0.0, f"Right forearm/hand vertex crossed centerline: x={wp.x:.4f}, z={wp.z:.4f}"
            _loc, _norm, _idx, dist = torso_bvh.find_nearest(wp)
            if dist is not None and dist < min_r:
                min_r = dist

    ev.to_mesh_clear()
    return torso_half_width, min_l, min_r


def verify_idle_posture(arm_obj: bpy.types.Object, body_obj: bpy.types.Object) -> None:
    set_clip_frame(arm_obj, "Idle_Breathing", 1)
    arm_w = arm_obj.matrix_world

    for side in ("Left", "Right"):
        upper = arm_obj.pose.bones[f"{side}Arm"]
        fore = arm_obj.pose.bones[f"{side}ForeArm"]
        hand = arm_obj.pose.bones[f"{side}Hand"]
        u_head = arm_w @ upper.head
        u_tail = arm_w @ upper.tail
        f_tail = arm_w @ fore.tail
        h_tail = arm_w @ hand.tail
        abd_deg = math.degrees(math.atan2(abs(u_tail.x - u_head.x), max(1e-4, -(u_tail.z - u_head.z))))
        assert 8.0 <= abd_deg <= 15.5, f"{side}Arm abduction {abd_deg:.2f} deg outside [8.0, 15.5]"
        assert abs(f_tail.x) <= 0.245, f"{side}ForeArm tail |x|={abs(f_tail.x):.4f} > 0.245m"
        assert abs(h_tail.x) <= abs(f_tail.x) + 0.025, (
            f"{side}Hand flared outward past wrist: |hand.x|={abs(h_tail.x):.4f} vs |fore.x|={abs(f_tail.x):.4f}"
        )

    torso_hw, min_clr_l_f1, min_clr_r_f1 = measure_bvhtree_arm_clearance(body_obj)
    for side in ("Left", "Right"):
        h_tail = arm_w @ arm_obj.pose.bones[f"{side}Hand"].tail
        assert torso_hw + 0.004 <= abs(h_tail.x) <= 0.245, (
            f"{side}Hand tail |x|={abs(h_tail.x):.4f} outside [{torso_hw + 0.004:.4f}, 0.245]"
        )
    assert min_clr_l_f1 >= 0.003, f"Idle_Breathing f1 Left arm clearance {min_clr_l_f1:.4f}m < 0.003m"
    assert min_clr_r_f1 >= 0.003, f"Idle_Breathing f1 Right arm clearance {min_clr_r_f1:.4f}m < 0.003m"

    # Contrapposto knee flexion & position asymmetry
    knee_flex: dict[str, float] = {}
    knee_pos: dict[str, Vector] = {}
    for side in ("Left", "Right"):
        upleg = arm_obj.pose.bones[f"{side}UpLeg"]
        leg = arm_obj.pose.bones[f"{side}Leg"]
        u_dir = ((arm_w @ upleg.tail) - (arm_w @ upleg.head)).normalized()
        l_dir = ((arm_w @ leg.tail) - (arm_w @ leg.head)).normalized()
        knee_flex[side] = math.degrees(u_dir.angle(l_dir))
        knee_pos[side] = (arm_w @ leg.head).copy()
    knee_diff = abs(knee_flex["Left"] - knee_flex["Right"])
    assert knee_diff >= 4.0, f"Insufficient contrapposto knee flex asymmetry: {knee_diff:.2f} deg < 4.0 deg"
    assert (
        abs(knee_pos["Left"].y - knee_pos["Right"].y) >= 0.015
        or abs(knee_pos["Left"].z - knee_pos["Right"].z) >= 0.010
    ), f"Insufficient knee positional asymmetry: L={knee_pos['Left']}, R={knee_pos['Right']}"

    head_ex, head_ey, _head_ez = recovered_world_euler_deg(arm_obj, "Head")
    spine1_ex, _spine1_ey, _spine1_ez = recovered_world_euler_deg(arm_obj, "Spine1")
    assert head_ex <= -0.3, f"Head pitched chin-down: e_x={head_ex:.2f} deg > -0.3 deg"
    assert abs(head_ey) <= 0.8, f"Head roll exceeds limit: |e_y|={abs(head_ey):.2f} deg > 0.8 deg"
    assert spine1_ex <= -0.3, f"Spine1 not open/upright: e_x={spine1_ex:.2f} deg > -0.3 deg"

    # Also verify BVHTree clearance at inhale peak (f19)
    set_clip_frame(arm_obj, "Idle_Breathing", 19)
    _hw19, min_clr_l_f19, min_clr_r_f19 = measure_bvhtree_arm_clearance(body_obj)
    assert min_clr_l_f19 >= 0.003, f"Idle_Breathing f19 Left arm clearance {min_clr_l_f19:.4f}m < 0.003m"
    assert min_clr_r_f19 >= 0.003, f"Idle_Breathing f19 Right arm clearance {min_clr_r_f19:.4f}m < 0.003m"
    set_clip_frame(arm_obj, "Idle_Breathing", 1)

    print(
        f"Posture & Clearance PASSED: torso_hw={torso_hw:.4f}m, "
        f"clr_f1=(L={min_clr_l_f1:.4f}m, R={min_clr_r_f1:.4f}m), "
        f"clr_f19=(L={min_clr_l_f19:.4f}m, R={min_clr_r_f19:.4f}m), "
        f"knee_flex=(L={knee_flex['Left']:.2f}°, R={knee_flex['Right']:.2f}°), "
        f"Head=(ex={head_ex:.2f}°, ey={head_ey:.2f}°), Spine1_ex={spine1_ex:.2f}°"
    )


def verify_dense_clearance_and_overlaps(arm_obj: bpy.types.Object, body_obj: bpy.types.Object) -> tuple[float, float, int]:
    """
    Dense per-frame check across all 7 clips (427 integer frames + 145 Idle_Breathing half-frames):
    - Zero BVHTree.overlap forearm-to-torso AND elbow-blend-ring-to-torso ((w_arm+w_fore+w_hand)>0.90, base_z<=1.02)
      triangle intersections on every frame.
    - Idle_Breathing z <= 0.86m arm-to-torso clearance >= 0.003m on every half-frame (1.0..73.0).
    """
    vg_name_by_idx = {vg.index: vg.name for vg in body_obj.vertex_groups}
    torso_names = {"Hips", "Spine", "Spine1", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"}
    l_fore_names = {"LeftForeArm", "LeftHand"}
    r_fore_names = {"RightForeArm", "RightHand"}
    l_elbow_names = {"LeftArm", "LeftForeArm", "LeftHand"}
    r_elbow_names = {"RightArm", "RightForeArm", "RightHand"}

    base_z = [v.co.z for v in body_obj.data.vertices]
    w_torso = [0.0] * len(base_z)
    w_l_fore = [0.0] * len(base_z)
    w_r_fore = [0.0] * len(base_z)
    w_l_elbow = [0.0] * len(base_z)
    w_r_elbow = [0.0] * len(base_z)
    for i, base_v in enumerate(body_obj.data.vertices):
        wt = wlf = wrf = wle = wre = 0.0
        for g in base_v.groups:
            gname = vg_name_by_idx.get(g.group, "")
            if gname in torso_names:
                wt += g.weight
            if gname in l_fore_names:
                wlf += g.weight
            if gname in r_fore_names:
                wrf += g.weight
            if gname in l_elbow_names:
                wle += g.weight
            if gname in r_elbow_names:
                wre += g.weight
        w_torso[i] = wt
        w_l_fore[i] = wlf
        w_r_fore[i] = wrf
        w_l_elbow[i] = wle
        w_r_elbow[i] = wre

    depsgraph = bpy.context.evaluated_depsgraph_get()
    idle_min_l = 999.0
    idle_min_r = 999.0
    idle_min_l_f = -1.0
    idle_min_r_f = -1.0
    total_frames = 0

    for cname, (end_f, _dur) in REQUIRED_CLIPS.items():
        if cname == "Idle_Breathing":
            frames_to_check = [1.0 + 0.5 * k for k in range((end_f - 1) * 2 + 1)]
        else:
            frames_to_check = [float(fr) for fr in range(1, end_f + 1)]
        for fr in frames_to_check:
            total_frames += 1
            set_clip_frame(arm_obj, cname, fr)
            ev = body_obj.evaluated_get(depsgraph)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            world_pts = [body_obj.matrix_world @ v.co for v in me.vertices]

            torso_tris = [
                tuple(tri.vertices)
                for tri in me.loop_triangles
                if all(w_torso[vi] > 0.85 and base_z[vi] <= 1.08 for vi in tri.vertices)
            ]
            l_fore_tris = [
                tuple(tri.vertices)
                for tri in me.loop_triangles
                if all(w_l_fore[vi] > 0.90 for vi in tri.vertices)
            ]
            r_fore_tris = [
                tuple(tri.vertices)
                for tri in me.loop_triangles
                if all(w_r_fore[vi] > 0.90 for vi in tri.vertices)
            ]
            l_elbow_tris = [
                tuple(tri.vertices)
                for tri in me.loop_triangles
                if all(w_l_elbow[vi] > 0.90 and base_z[vi] <= 1.02 for vi in tri.vertices)
            ]
            r_elbow_tris = [
                tuple(tri.vertices)
                for tri in me.loop_triangles
                if all(w_r_elbow[vi] > 0.90 and base_z[vi] <= 1.02 for vi in tri.vertices)
            ]
            assert len(torso_tris) > 100, f"Too few torso triangles in {cname} f{fr}: {len(torso_tris)}"
            assert len(l_fore_tris) > 20 and len(r_fore_tris) > 20, (
                f"Too few forearm triangles in {cname} f{fr}: L={len(l_fore_tris)}, R={len(r_fore_tris)}"
            )
            assert len(l_elbow_tris) > 20 and len(r_elbow_tris) > 20, (
                f"Too few elbow triangles in {cname} f{fr}: L={len(l_elbow_tris)}, R={len(r_elbow_tris)}"
            )

            torso_bvh = BVHTree.FromPolygons(world_pts, torso_tris)
            l_fore_bvh = BVHTree.FromPolygons(world_pts, l_fore_tris)
            r_fore_bvh = BVHTree.FromPolygons(world_pts, r_fore_tris)
            l_elbow_bvh = BVHTree.FromPolygons(world_pts, l_elbow_tris)
            r_elbow_bvh = BVHTree.FromPolygons(world_pts, r_elbow_tris)

            ov_l = torso_bvh.overlap(l_fore_bvh)
            ov_r = torso_bvh.overlap(r_fore_bvh)
            ov_le = torso_bvh.overlap(l_elbow_bvh)
            ov_re = torso_bvh.overlap(r_elbow_bvh)
            assert not ov_l, f"{cname} f{fr} Left forearm-to-torso BVHTree.overlap={len(ov_l)} != 0"
            assert not ov_r, f"{cname} f{fr} Right forearm-to-torso BVHTree.overlap={len(ov_r)} != 0"
            assert not ov_le, f"{cname} f{fr} Left elbow-to-torso BVHTree.overlap={len(ov_le)} != 0"
            assert not ov_re, f"{cname} f{fr} Right elbow-to-torso BVHTree.overlap={len(ov_re)} != 0"

            if cname == "Idle_Breathing":
                f_min_l = 999.0
                f_min_r = 999.0
                for i, wp in enumerate(world_pts):
                    if wp.z > 0.86:
                        continue
                    if w_l_fore[i] > 0.90:
                        assert wp.x > 0.0, f"Idle_Breathing f{fr} Left arm crossed centerline: x={wp.x:.4f}"
                        _loc, _norm, _idx, dist = torso_bvh.find_nearest(wp)
                        if dist is not None and dist < f_min_l:
                            f_min_l = dist
                    if w_r_fore[i] > 0.90:
                        assert wp.x < 0.0, f"Idle_Breathing f{fr} Right arm crossed centerline: x={wp.x:.4f}"
                        _loc, _norm, _idx, dist = torso_bvh.find_nearest(wp)
                        if dist is not None and dist < f_min_r:
                            f_min_r = dist
                assert f_min_l >= 0.003, f"Idle_Breathing f{fr} Left z<=0.86 clearance {f_min_l:.4f}m < 0.003m"
                assert f_min_r >= 0.003, f"Idle_Breathing f{fr} Right z<=0.86 clearance {f_min_r:.4f}m < 0.003m"
                if f_min_l < idle_min_l:
                    idle_min_l = f_min_l
                    idle_min_l_f = fr
                if f_min_r < idle_min_r:
                    idle_min_r = f_min_r
                    idle_min_r_f = fr
            ev.to_mesh_clear()

    set_clip_frame(arm_obj, "Idle_Breathing", 1)
    print(
        f"Dense Clearance & Overlap PASSED: {len(REQUIRED_CLIPS)} clips ({total_frames} evaluated frames), "
        f"0 forearm/elbow-to-torso BVHTree overlaps, "
        f"Idle_Breathing z<=0.86 min_clr=(L={idle_min_l:.4f}m@f{idle_min_l_f}, R={idle_min_r:.4f}m@f{idle_min_r_f})"
    )
    return idle_min_l, idle_min_r, total_frames


def main() -> None:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    glb_path = os.path.join(root, "public", "models", "zachary_companion.glb")
    out_png = os.path.join(root, "screenshots", "zachary_companion_blender_review.png")
    actions_png = os.path.join(root, "screenshots", "zachary_companion_actions_review.png")

    size_bytes = os.path.getsize(glb_path)
    assert size_bytes <= 3.0 * 1024 * 1024, f"Companion GLB exceeds 3.0MB budget: {size_bytes}"

    with open(glb_path, "rb") as f:
        glb_data = f.read()
    magic, _ver, _total_len = struct.unpack_from("<III", glb_data, 0)
    assert magic == 0x46546C67, "Invalid GLB magic"
    json_len, json_type = struct.unpack_from("<II", glb_data, 12)
    assert json_type == 0x4E4F534A, "Expected JSON chunk"
    glb_json = json.loads(glb_data[20 : 20 + json_len].decode("utf-8"))
    exts_used = set(glb_json.get("extensionsUsed", []))
    assert "EXT_meshopt_compression" in exts_used, f"Missing EXT_meshopt_compression in {exts_used}"
    bvs = glb_json.get("bufferViews", [])
    for idx, img in enumerate(glb_json.get("images", [])):
        if "bufferView" in img:
            blen = int(bvs[int(img["bufferView"])].get("byteLength", 0))
            assert blen <= 100 * 1024, f"Embedded GLB image[{idx}] exceeds 100 KB: {blen} bytes"
    for mesh_json in glb_json.get("meshes", []):
        if "SM_Companion_Body" in mesh_json.get("name", "") and "weights" in mesh_json:
            weights = mesh_json["weights"]
            assert all(abs(float(w)) < 1e-5 for w in weights), f"Non-zero default GLB morph weights: {weights}"

    # Verify GLTF JSON animation presence, channel coverage, and exact duration
    anim_by_name = {a.get("name"): a for a in glb_json.get("animations", [])}
    accessors = glb_json.get("accessors", [])
    nodes = glb_json.get("nodes", [])
    for cname, (_end_f, expected_dur) in REQUIRED_CLIPS.items():
        assert cname in anim_by_name, f"Missing glTF JSON animation clip: {cname} (found {sorted(anim_by_name)})"
        anim = anim_by_name[cname]
        channels = anim.get("channels", [])
        assert len(channels) >= 19, f"Clip {cname} has only {len(channels)} channels (< 19)"
        rot_bones = {
            nodes[ch["target"]["node"]].get("name")
            for ch in channels
            if ch.get("target", {}).get("path") == "rotation" and ch["target"].get("node") is not None
        }
        assert set(REQUIRED_BONES).issubset(rot_bones), (
            f"Clip {cname} missing rotation channels for {sorted(set(REQUIRED_BONES) - rot_bones)}"
        )
        samplers = anim.get("samplers", [])
        min_t = min(float(accessors[s["input"]]["min"][0]) for s in samplers)
        max_t = max(float(accessors[s["input"]]["max"][0]) for s in samplers)
        assert abs((max_t - min_t) - expected_dur) <= 0.03, (
            f"Clip {cname} duration {max_t - min_t:.4f}s != {expected_dur:.2f}s"
        )

    clear_scene()
    bpy.ops.import_scene.gltf(filepath=glb_path)

    mesh_map = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    arm_objs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    assert len(arm_objs) >= 1, "No Armature imported from GLB"
    arm_obj = arm_objs[0]

    for mname in REQUIRED_MESHES:
        assert mname in mesh_map, f"Missing mesh node in GLB: {mname}"

    bone_names = {b.name for b in arm_obj.data.bones}
    for bname in REQUIRED_BONES:
        assert bname in bone_names, f"Missing bone in GLB: {bname}"

    mat_names = {m.name for m in bpy.data.materials}
    for mat_n in REQUIRED_MATERIALS:
        assert mat_n in mat_names, f"Missing material in GLB: {mat_n}"

    # Verify NLA / Action clips & frame ranges
    imported_clips = set()
    if arm_obj.animation_data:
        for tr in arm_obj.animation_data.nla_tracks:
            imported_clips.add(tr.name)
            for st in tr.strips:
                if st.action:
                    imported_clips.add(st.action.name)
    for act in bpy.data.actions:
        imported_clips.add(act.name)
    for cname, (expected_end_f, _dur) in REQUIRED_CLIPS.items():
        assert cname in imported_clips, f"Missing animation clip in GLB: {cname} (found: {sorted(imported_clips)})"
        act = find_clip_action(arm_obj, cname)
        assert act is not None, f"Could not resolve action for clip {cname}"
        fr0, fr1 = float(act.frame_range[0]), float(act.frame_range[1])
        assert 0.95 <= fr0 <= 1.05, f"Clip {cname} frame_range start {fr0:.4f} outside [0.95, 1.05]"
        assert abs(fr1 - expected_end_f) <= 0.05, f"Clip {cname} frame_range end {fr1:.4f} != {expected_end_f}"

    # Verify blink & warm smile morph targets directly on SM_Companion_Body (and optional eyelids)
    body_sk = mesh_map["SM_Companion_Body"].data.shape_keys
    assert body_sk is not None, "SM_Companion_Body missing facial shape keys"
    body_sk_names = {kb.name for kb in body_sk.key_blocks}
    for req_morph in ("eyeBlinkLeft", "eyeBlinkRight", "mouthSmileLeft", "mouthSmileRight"):
        assert req_morph in body_sk_names, f"Missing SM_Companion_Body shape key {req_morph} in {sorted(body_sk_names)}"
    non_zero_kbs = [(kb.name, float(kb.value)) for kb in body_sk.key_blocks[1:] if abs(float(kb.value)) >= 1e-5]
    assert not non_zero_kbs, f"Non-zero imported rest shape key values: {non_zero_kbs}"
    if "SM_Companion_Eyelids" in mesh_map:
        lid_sk = mesh_map["SM_Companion_Eyelids"].data.shape_keys
        assert lid_sk is not None, "SM_Companion_Eyelids missing shape keys"
        sk_names = {kb.name for kb in lid_sk.key_blocks}
        assert "eyeBlinkLeft" in sk_names and "eyeBlinkRight" in sk_names, f"Missing blink morphs: {sorted(sk_names)}"

    # Verify pose loop closure, Idle_Breathing f1 continuity, and non-trivial motion sanity
    set_clip_frame(arm_obj, "Idle_Breathing", 1)
    idle_f1 = snapshot_pose(arm_obj)

    set_clip_frame(arm_obj, "Idle_Breathing", 73)
    ang, dist = pose_diff(snapshot_pose(arm_obj), idle_f1)
    assert ang <= 0.5 and dist <= 0.002, f"Idle_Breathing loop mismatch f73 vs f1: ang={ang:.3f}°, dist={dist:.4f}m"

    set_clip_frame(arm_obj, "Walk_Forward", 1)
    walk_f1 = snapshot_pose(arm_obj)
    set_clip_frame(arm_obj, "Walk_Forward", 25)
    ang, dist = pose_diff(snapshot_pose(arm_obj), walk_f1)
    assert ang <= 0.5 and dist <= 0.002, f"Walk_Forward loop mismatch f25 vs f1: ang={ang:.3f}°, dist={dist:.4f}m"

    for cname, end_f in (("Intro_Welcome", 73), ("Gesture_Usher", 61), ("Idle_Confident_Shift", 97)):
        for fnum in (1, end_f):
            set_clip_frame(arm_obj, cname, fnum)
            ang, dist = pose_diff(snapshot_pose(arm_obj), idle_f1)
            assert ang <= 0.5 and dist <= 0.002, (
                f"{cname} f{fnum} diverges from Idle_Breathing f1: ang={ang:.3f}°, dist={dist:.4f}m"
            )

    for cname, peak_f, min_deg in (
        ("Walk_Forward", 7, 15.0),
        ("Gesture_Present", 25, 10.0),
        ("Turn_Greet", 25, 15.0),
        ("Intro_Welcome", 37, 15.0),
        ("Gesture_Usher", 31, 15.0),
        ("Idle_Confident_Shift", 49, 3.0),
    ):
        set_clip_frame(arm_obj, cname, 1)
        f1_pose = snapshot_pose(arm_obj)
        set_clip_frame(arm_obj, cname, peak_f)
        peak_pose = snapshot_pose(arm_obj)
        ang, _dist = pose_diff(peak_pose, f1_pose)
        assert ang >= min_deg, f"{cname} peak f{peak_f} motion vs f1 too small ({ang:.2f}° < {min_deg}°)"
        if cname == "Gesture_Present":
            ang_idle, _dist_i = pose_diff(peak_pose, idle_f1)
            assert ang_idle >= 15.0, f"Gesture_Present peak f25 vs idle_f1 too small ({ang_idle:.2f}° < 15.0°)"

    # Verify geometry finiteness & grounding at Idle_Breathing f1 and action peak frames
    set_clip_frame(arm_obj, "Idle_Breathing", 1)
    min_z, max_z, total_tris = eval_world_bounds(mesh_map)
    assert -0.015 <= min_z <= 0.015, f"Un-grounded idle Z min={min_z:.4f}"
    assert 1.50 <= max_z <= 1.66, f"Unexpected height Z max={max_z:.4f}"

    for cname, peak_f in (
        ("Walk_Forward", 7),
        ("Gesture_Present", 25),
        ("Turn_Greet", 25),
        ("Intro_Welcome", 37),
        ("Gesture_Usher", 31),
        ("Idle_Confident_Shift", 49),
    ):
        set_clip_frame(arm_obj, cname, peak_f)
        p_min_z, _p_max_z, _tris = eval_world_bounds(mesh_map)
        assert p_min_z >= -0.025, f"{cname} f{peak_f} dips below ground floor: Z min={p_min_z:.4f}"

    verify_idle_posture(arm_obj, mesh_map["SM_Companion_Body"])
    verify_dense_clearance_and_overlaps(arm_obj, mesh_map["SM_Companion_Body"])
    print(
        f"GLB Verification PASSED: {len(REQUIRED_MESHES)} meshes, {len(REQUIRED_BONES)} bones, "
        f"{len(REQUIRED_CLIPS)} clips, {total_tris} tris, Z=[{min_z:.4f}, {max_z:.4f}], {size_bytes} bytes"
    )

    setup_studio()
    cam_data = bpy.data.cameras.new("CompanionCam")
    cam_obj = bpy.data.objects.new("CompanionCam", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    scene = bpy.context.scene
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480
    scene.render.image_settings.file_format = "PNG"

    panels: list[np.ndarray] = []
    action_panels: list[np.ndarray] = []
    with tempfile.TemporaryDirectory() as tmpdir:
        def render_view(label: str, clip: str, frame: int, loc: tuple[float, float, float], target: tuple[float, float, float], lens: float) -> np.ndarray:
            set_clip_frame(arm_obj, clip, frame)
            cam_data.lens = lens
            cam_obj.location = Vector(loc)
            look_at(cam_obj, Vector(target))
            p = os.path.join(tmpdir, f"{label}.png")
            scene.render.filepath = p
            bpy.ops.render.render(write_still=True)
            img = bpy.data.images.load(p, check_existing=False)
            arr = np.empty(640 * 480 * 4, dtype=np.float32)
            img.pixels.foreach_get(arr)
            panel = arr.reshape((480, 640, 4))
            bpy.data.images.remove(img)
            return panel

        # Primary 3x3 (1920x1440): Row 1 Idle front/3-4/side, Row 2 head/walk/present, Row 3 intro/usher/turn_greet
        panels.append(render_view("1_front", "Idle_Breathing", 1, (0.0, -3.15, 0.90), (0.0, 0.0, 0.80), 42.0))
        panels.append(render_view("2_hero34", "Idle_Breathing", 1, (-2.05, -2.55, 1.04), (0.0, 0.0, 0.80), 44.0))
        panels.append(render_view("3_side", "Idle_Breathing", 1, (-3.10, -0.10, 0.92), (0.0, 0.0, 0.80), 44.0))
        panels.append(render_view("4_head", "Idle_Breathing", 1, (-0.28, -0.74, 1.48), (0.0, -0.04, 1.445), 72.0))
        panels.append(render_view("5_walk", "Walk_Forward", 7, (-2.15, -2.35, 1.00), (0.0, 0.0, 0.80), 44.0))
        panels.append(render_view("6_present", "Gesture_Present", 25, (-1.65, -2.65, 1.02), (-0.08, 0.0, 0.82), 44.0))
        panels.append(render_view("7_intro_welcome", "Intro_Welcome", 37, (-1.65, -2.65, 1.02), (0.0, 0.0, 0.82), 44.0))
        panels.append(render_view("8_gesture_usher", "Gesture_Usher", 31, (-1.75, -2.55, 1.02), (-0.08, 0.0, 0.82), 44.0))
        panels.append(render_view("9_turn_greet", "Turn_Greet", 25, (-1.55, -2.65, 1.02), (0.05, 0.0, 0.82), 44.0))

        # Auxiliary 2x2 (1280x960): Intro_Welcome front, Gesture_Usher front, Idle_Confident_Shift 3/4, Turn_Greet front
        action_panels.append(render_view("a1_intro_front", "Intro_Welcome", 37, (0.0, -3.10, 0.92), (0.0, 0.0, 0.82), 42.0))
        action_panels.append(render_view("a2_usher_front", "Gesture_Usher", 31, (0.0, -3.10, 0.92), (-0.06, 0.0, 0.82), 42.0))
        action_panels.append(render_view("a3_idle_shift", "Idle_Confident_Shift", 49, (-2.05, -2.55, 1.04), (0.0, 0.0, 0.80), 44.0))
        action_panels.append(render_view("a4_greet_front", "Turn_Greet", 25, (0.0, -3.10, 0.92), (0.04, 0.0, 0.82), 42.0))

    # Composite 3x3 = 1920 x 1440 sheet (bottom-to-top in Blender pixels)
    sheet_arr = np.zeros((1440, 1920, 4), dtype=np.float32)
    sheet_arr[960:1440, 0:640] = panels[0]
    sheet_arr[960:1440, 640:1280] = panels[1]
    sheet_arr[960:1440, 1280:1920] = panels[2]
    sheet_arr[480:960, 0:640] = panels[3]
    sheet_arr[480:960, 640:1280] = panels[4]
    sheet_arr[480:960, 1280:1920] = panels[5]
    sheet_arr[0:480, 0:640] = panels[6]
    sheet_arr[0:480, 640:1280] = panels[7]
    sheet_arr[0:480, 1280:1920] = panels[8]

    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    sheet_img = bpy.data.images.new("CompanionReviewSheet", width=1920, height=1440, alpha=True)
    sheet_img.pixels.foreach_set(sheet_arr.ravel())
    sheet_img.filepath_raw = out_png
    sheet_img.file_format = "PNG"
    sheet_img.save()
    bpy.data.images.remove(sheet_img)
    print(f"Saved 9-panel (3x3) Blender verification sheet: {out_png}")

    # Composite 2x2 = 1280 x 960 actions sheet
    actions_arr = np.zeros((960, 1280, 4), dtype=np.float32)
    actions_arr[480:960, 0:640] = action_panels[0]
    actions_arr[480:960, 640:1280] = action_panels[1]
    actions_arr[0:480, 0:640] = action_panels[2]
    actions_arr[0:480, 640:1280] = action_panels[3]

    actions_img = bpy.data.images.new("CompanionActionsSheet", width=1280, height=960, alpha=True)
    actions_img.pixels.foreach_set(actions_arr.ravel())
    actions_img.filepath_raw = actions_png
    actions_img.file_format = "PNG"
    actions_img.save()
    bpy.data.images.remove(actions_img)
    print(f"Saved 4-panel (2x2) Blender actions sheet: {actions_png}")


if __name__ == "__main__":
    main()
