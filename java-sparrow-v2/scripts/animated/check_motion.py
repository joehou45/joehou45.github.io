"""Regression test for the rebuilt Blender project, including both ledge contacts."""
from pathlib import Path
import sys
import bpy
import numpy as np

root = Path(__file__).resolve().parents[2]
project = Path(sys.argv[1]) if len(sys.argv)>1 else root/'model/java_sparrows_animated.blend'
bpy.ops.wm.open_mainfile(filepath=str(project.resolve()), use_scripts=False)
assert len(bpy.data.scenes) == 7
assets = [a for a in bpy.data.actions if a.asset_data and a.name[:2].isdigit()]
assert {int(a.name[:2]) for a in assets} == set(range(1,30))

for scene in bpy.data.scenes:
    bpy.context.window.scene = scene
    rigs = [o for o in scene.objects if o.type == 'ARMATURE']
    assert len(rigs) == 2
    for rig in rigs:
        for strip in rig.animation_data.nla_tracks[0].strips:
            if strip.action.name.endswith(' Idle'):
                assert strip.scale >= .75, (scene.name, strip.name, strip.scale)
    for frame in (0,scene.frame_end//2,scene.frame_end):
        scene.frame_set(frame)
        for rig in rigs:
            for bone in rig.pose.bones:
                assert np.isfinite(np.array(bone.matrix)).all(), (scene.name,frame,bone.name)
    print(scene.name, 'OK')

scene = bpy.data.scenes['1 照片平台 Ledge']
bpy.context.window.scene = scene
beaks = [scene.objects[color+' Java sparrow 平台 beak'] for color in ('Grey','White')]

def tip(obj, sign, depsgraph):
    evaluated = obj.evaluated_get(depsgraph)
    matrix = np.asarray(evaluated.matrix_world)
    vertices = evaluated.data.vertices
    points = np.empty(len(vertices)*3, dtype=np.float32)
    vertices.foreach_get('co',points)
    xyz = points.reshape(-1,3)
    index = np.argmax(sign*(xyz @ matrix[0,:3]))
    return matrix[:3,:3] @ xyz[index] + matrix[:3,3]

contacts = []
for frame in range(117,scene.frame_end+1):
    scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    left, right = tip(beaks[0],1,dg), tip(beaks[1],-1,dg)
    assert left[0] <= right[0], ('overlap', frame, left, right)
    if np.linalg.norm(left-right) < .012:
        contacts.append(frame)
assert contacts == [169,170,171,182,183], contacts
print('Near-contact frames',contacts)
