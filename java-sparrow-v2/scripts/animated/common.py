"""Shared maths, materials and mesh helpers for the Java sparrow builds."""
import bpy, math, numpy as np
from mathutils import Matrix, Vector
def V(*a): return np.array(a,float)
def nz(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---------- photo camera: pixel -> world at depth y
D,CZ,FL,ROLL=6.6,1.35,35.,math.radians(1.54); K=2048*FL/36
def ray(px,py):
    u=(px-1024)/K; v=-(py-768)/K; c,s=math.cos(ROLL),math.sin(ROLL)
    return V(u*c-v*s,1,u*s+v*c)
CAM=V(0,-D,CZ)
def P(px,py,y): return CAM+ray(px,py)*(y+D)
# ---------- materials
def mat(name):
    m=bpy.data.materials.new(name); 
    if not m.node_tree: m.use_nodes=True
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); return m,nt,b
def attr(nt,n):
    a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name=n; return a
def sset(b,**k):
    for n,v in k.items(): b.inputs[n.replace('_',' ')].default_value=v
def bump(nt,b,tex,out,st,dist):
    bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=st; bu.inputs['Distance'].default_value=dist
    nt.links.new(tex.outputs[out],bu.inputs['Height']); nt.links.new(bu.outputs['Normal'],b.inputs['Normal']); return bu
def noise(nt,scale,detail=4):
    t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=detail
    c=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs['Object'],t.inputs['Vector']); return t
# feather barbs (curves): shaded mostly by the feather's own surface so plumage reads silky, not furry
M_BARB,nt,b=mat('Feather barbs'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color'])
sset(b,Roughness=.62,Specular_IOR_Level=.22,Sheen_Weight=.12,Sheen_Roughness=.5)
an=attr(nt,'snrm'); g=nt.nodes.new('ShaderNodeNewGeometry'); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='VECTOR'
vi=[i for i in mx.inputs if i.type=='VECTOR']; mx.inputs[0].default_value=.09
vt=nt.nodes.new('ShaderNodeVectorTransform'); vt.vector_type='NORMAL'; vt.convert_from='OBJECT'; vt.convert_to='WORLD'; nt.links.new(an.outputs['Vector'],vt.inputs[0]); nt.links.new(vt.outputs[0],vi[0]); nt.links.new(g.outputs['Normal'],vi[1])
nn=nt.nodes.new('ShaderNodeVectorMath'); nn.operation='NORMALIZE'; nt.links.new([o for o in mx.outputs if o.type=='VECTOR'][0],nn.inputs[0]); nt.links.new(nn.outputs[0],b.inputs['Normal'])
out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); tl=nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(a.outputs['Color'],tl.inputs[0]); ms=nt.nodes.new('ShaderNodeMixShader'); ms.inputs[0].default_value=.22; nt.links.new(b.outputs[0],ms.inputs[1]); nt.links.new(tl.outputs[0],ms.inputs[2]); nt.links.new(ms.outputs[0],out.inputs['Surface'])
M_SKIN,nt,b=mat('Down under-layer'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color']); sset(b,Roughness=.8,Specular_IOR_Level=.1)
M_VANE,nt,b=mat('Flight feather vane'); a=attr(nt,'col'); sset(b,Roughness=.5,Specular_IOR_Level=.3)
uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map='UVMap'; w=nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=60; w.inputs['Distortion'].default_value=1.5; w.inputs['Detail'].default_value=3
nt.links.new(uv.outputs[0],w.inputs['Vector']); bump(nt,b,w,'Fac',.18,.003)
h=nt.nodes.new('ShaderNodeMix'); h.data_type='RGBA'; h.blend_type='MULTIPLY'; h.inputs[0].default_value=.10
ci=[i for i in h.inputs if i.type=='RGBA']; nt.links.new(a.outputs['Color'],ci[0]); nt.links.new(w.outputs['Color'],ci[1]); nt.links.new([o for o in h.outputs if o.type=='RGBA'][0],b.inputs['Base Color'])
M_BEAK,nt,b=mat('Beak keratin'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color'])
sset(b,Roughness=.46,Specular_IOR_Level=.32,Subsurface_Weight=.28,Subsurface_Scale=.06,Coat_Weight=.12,Coat_Roughness=.3); b.inputs['Subsurface Radius'].default_value=(1,.35,.25)
bump(nt,b,noise(nt,22,8),0,.22,.02)
M_LEG,nt,b=mat('Leg skin'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color'])
sset(b,Roughness=.42,Specular_IOR_Level=.4,Subsurface_Weight=.35,Subsurface_Scale=.04); b.inputs['Subsurface Radius'].default_value=(1,.3,.22); bump(nt,b,noise(nt,60,4),0,.18,.01)
M_RING,nt,b=mat('Eye ring skin'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color']); sset(b,Roughness=.42,Specular_IOR_Level=.35,Subsurface_Weight=.18,Subsurface_Scale=.015); bump(nt,b,noise(nt,130,3),0,.22,.006)
M_EYE,nt,b=mat('Eye'); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color']); sset(b,Roughness=.3,Coat_Weight=1.,Coat_Roughness=.06,Coat_IOR=1.42,Specular_IOR_Level=.08)
# ---------- mesh helpers
def mesh(name,v,f,m,c,col=None,uv=None,sub=0,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in v],[],[tuple(int(i) for i in x) for x in f]); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if col is not None:
        at=me.color_attributes.new('col','FLOAT_COLOR','POINT'); cc=np.ones((len(v),4)); cc[:,:3]=col; at.data.foreach_set('color',cc.ravel())
    if uv is not None:
        l=me.uv_layers.new(name='UVMap'); li=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',li); l.data.foreach_set('uv',np.asarray(uv)[li].ravel())
    me.update(); o=bpy.data.objects.new(name,me); c.objects.link(o)
    if sub: s=o.modifiers.new('Subdivision','SUBSURF'); s.levels=1; s.render_levels=sub
    return o
def grid_faces(n,m,wrap=True,off=0):
    f=[]
    for i in range(n-1):
        for j in range(m if wrap else m-1):
            k=(j+1)%m; f.append((off+i*m+j,off+i*m+k,off+(i+1)*m+k,off+(i+1)*m+j))
    return f
class Acc:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.u=[];s.n=0
    def add(s,v,f,c,u=None):
        s.f+= [tuple(i+s.n for i in x) for x in f]; s.v.append(v); s.c.append(np.broadcast_to(c,v.shape)); s.n+=len(v)
        if u is not None: s.u.append(u)
    def obj(s,name,m,c,sub=0): return mesh(name,np.vstack(s.v),s.f,m,c,np.vstack(s.c),np.vstack(s.u) if s.u else None,sub)
def cr(pts,n):
    pts=np.asarray(pts,float); p=np.vstack([2*pts[0]-pts[1],pts,2*pts[-1]-pts[-2]]); k=len(pts)-1; out=[]
    for t in np.linspace(0,k,n):
        i=min(int(t),k-1); u=t-i; a,b,c,d=p[i:i+4]
        out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
    return np.array(out)
def tube(acc,path,rad,colr,seg=18,up=V(0,-1,.3),flat=1.,scute=None):
    T=nz(np.gradient(path,axis=0)); n=len(path); v=[]; cc=[]
    for i in range(n):
        t=T[i]; s=nz(np.cross(t,up)); w=np.cross(s,t)
        for j in range(seg):
            a=2*math.pi*j/seg; r=rad[i]
            if scute is not None: r*=1+scute[i]*(.45+.55*max(0,math.sin(a)))
            v.append(path[i]+s*math.cos(a)*r+w*math.sin(a)*r*flat); cc.append(colr[i])
    f=grid_faces(n,seg); v=v+[path[0],path[-1]]; cc=cc+[colr[0],colr[-1]]; N=n*seg
    f+=[(N,(j+1)%seg,j) for j in range(seg)]+[(N+1,N-seg+j,N-seg+(j+1)%seg) for j in range(seg)]
    acc.add(np.array(v),f,np.array(cc))
# ---------- SDF
def ell(p,c,ax,r):
    q=(p-c)@np.array(ax).T; r=np.array(r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/r**2,axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def cone(p,a,b,ra,rb):
    ab=b-a; t=np.clip((p-a)@ab/(ab@ab),0,1); return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
Zv=V(0,0,1)

