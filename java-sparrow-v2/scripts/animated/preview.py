"""Render the ledge preview from the rebuilt project. Run with Python 3.13."""

import sys
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[2]
project = Path(sys.argv[1]) if len(sys.argv)>1 else root/'model/java_sparrows_animated.blend'
out = Path(sys.argv[2]) if len(sys.argv)>2 else root/'renders/frames'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(project.resolve()), use_scripts=False)
scene=bpy.data.scenes['1 照片平台 Ledge']
bpy.context.window.scene=scene
r=scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage=768,432,100
r.use_motion_blur=False
r.use_persistent_data=True
r.image_settings.file_format='PNG'
r.image_settings.color_mode='RGB'
scene.cycles.samples=3
scene.cycles.max_bounces=2
scene.cycles.use_adaptive_sampling=False
scene.camera.data.dof.use_dof=False
frames = range(117,331)
for f in [169,127,190,228,285]+list(frames):
    path=out/f'{f:04d}.png'
    if path.exists(): continue
    scene.frame_set(f)
    r.filepath=str(path.resolve())
    bpy.ops.render.render(write_still=True)
