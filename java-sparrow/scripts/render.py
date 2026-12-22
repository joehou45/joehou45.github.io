"""Render views. Usage: python render.py model.blend out_prefix photo,grey,white,sideL,sideR,back,feet width samples"""
import bpy,sys,math
from mathutils import Vector
f,out,mode,w,smp=sys.argv[1:6]
bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False); s=bpy.context.scene
w=int(w); s.render.resolution_x=w; s.render.resolution_y=w*3//4; s.cycles.samples=int(smp); s.render.resolution_percentage=100; s.render.threads_mode='AUTO'
c=s.camera; s.render.use_persistent_data=True
def look(loc,t,lens): 
    c.location=loc; c.rotation_euler=(Vector(t)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens; c.data.dof.use_dof=False
V={'photo':None,'grey':((-.3,-5.2,1.9),(-.6,-.2,1.85),85),'white':((.9,-5.2,1.6),(1.1,-.2,1.6),85),'sideL':((-6.5,-2.5,2.4),(-1,.3,1.0),55),'sideR':((6.5,-2.2,2.6),(1.5,.3,.9),55),'back':((-.2,5.4,4.2),(.2,.2,1),40),'feet':((.2,-4.6,.5),(1.4,-.3,-.05),75),'top':((0,-4.5,5),(0,0,1.1),40)}
for m in mode.split(','):
    if V[m]: look(*V[m])
    s.render.filepath=f'{out}_{m}.png'; bpy.ops.render.render(write_still=True)
