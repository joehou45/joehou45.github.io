"""Rebuild the realistic Java sparrow pair. Usage: python build.py [feather_density=1.0]
Needs: pip install bpy numpy scipy scikit-image opencv-python-headless"""
import bpy, sys, math, numpy as np, time
from mathutils import Matrix, Vector
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
rng=np.random.default_rng(7)
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'reference','white_detail_original.blend'); OUT=os.path.join(ROOT,'model','java_sparrows_realistic.blend'); REF=os.path.join(ROOT,'reference','photo.jpg')
DENS=float(sys.argv[1]) if len(sys.argv)>1 else 1.0
bpy.ops.wm.open_mainfile(filepath=SRC,use_scripts=False)
sc=bpy.context.scene
def V(*a): return np.array(a,float)
def nz(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---------- keep the original
orig=bpy.data.collections.new('ORIGINAL (hidden)'); sc.collection.children.link(orig)
for o in list(bpy.data.objects):
    for c in list(o.users_collection): c.objects.unlink(o)
    orig.objects.link(o)
orig.hide_render=True; orig.hide_viewport=True
for c in list(sc.collection.children):
    if c is not orig and not c.all_objects: bpy.data.collections.remove(c)
def coll(n):
    c=bpy.data.collections.new(n); sc.collection.children.link(c); return c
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
nt.links.new(an.outputs['Vector'],vi[0]); nt.links.new(g.outputs['Normal'],vi[1])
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

def bird(cfg):
    g=cfg['grey']; name=cfg['name']; col=coll(name); t0=time.time()
    sx=cfg['sx']                           # +1: beak to +X
    yaw=math.radians(cfg['yaw']); F=V(sx*math.sin(yaw),-math.cos(yaw),0); Lt=V(-F[1],F[0],0); Bk=-F
    ty=math.radians(cfg['tyaw']); TB=V(-sx*math.sin(ty),math.cos(ty),0)
    C=P(*cfg['body'],.12); pit=math.radians(cfg['pitch']); A=F*math.cos(pit)+Zv*math.sin(pit); N2=np.cross(Lt,A); N2*=np.sign(N2[2])
    H=P(*cfg['head'],cfg['hy']); hd=nz(V(sx*.95,-.31,cfg['hz'])); hs=nz(np.cross(hd,Zv)*(1 if np.cross(hd,Zv)[1]<0 else -1)); hu=np.cross(hd,hs); hu*=np.sign(hu[2])
    R=cfg['r']; hr=cfg['hr']
    # measured forehead -> culmen -> tip contour from the photo, in head-local x/z
    loc=[]
    for px,py in cfg['ct']:
        yy=H[1]
        for _ in range(4): w_=P(px,py,yy)-H; xx=w_@hd; yy=H[1]+hd[1]*xx
        loc.append((xx,w_@hu))
    loc=np.array(loc); from scipy.interpolate import PchipInterpolator
    pc_=PchipInterpolator(loc[:,0],loc[:,1]); ztop=lambda x:pc_(np.clip(x,loc[0,0],loc[-1,0])); BX=cfg['bx']
    def toloc(pts,yl=0.):
        o=[]
        for i,(px,py) in enumerate(pts):
            yy=H[1]; l=yl[i] if hasattr(yl,'__len__') else yl
            for _ in range(5): w_=P(px,py,yy)-H; xx=w_@hd; yy=H[1]+hd[1]*xx+hs[1]*l
            o.append((xx,w_@hu))
        return np.array(o)
    lb=toloc(cfg['cb']); pb_=PchipInterpolator(lb[:,0],lb[:,1]); zbot=lambda x:pb_(np.clip(x,lb[0,0],lb[-1,0]))
    lm=toloc(cfg['cm'],cfg['cmy']); pm_=PchipInterpolator(lm[:,0],lm[:,1]); zmid=lambda x:pm_(np.clip(x,lm[0,0],lm[-1,0]))
    ll=toloc(cfg['bl'],cfg['bly']); ll=ll[np.argsort(ll[:,1])]; pl_=PchipInterpolator(ll[:,1],ll[:,0]); BL=lambda z:pl_(np.clip(z,ll[0,1],ll[-1,1]))   # feather line
    # cheek pad: puffed inside the photo outline, soft crease along its lower edge (pre-baked distance map)
    from scipy.ndimage import map_coordinates, gaussian_filter
    import cv2 as _cv
    cp_=toloc(cfg['pad'],.30)
    for _ in range(2): cp_=np.stack([.75*cp_+.25*np.roll(cp_,-1,0),.25*cp_+.75*np.roll(cp_,-1,0)],1).reshape(-1,2)
    gs=.004; GX0,GZ0,GN=-1.0,-1.0,500; im_=np.zeros((GN,GN),np.uint8); _cv.fillPoly(im_,[np.round((cp_-[GX0,GZ0])/gs).astype(np.int32)],1)
    sdm=(_cv.distanceTransform(1-im_,_cv.DIST_L2,5)-_cv.distanceTransform(im_,_cv.DIST_L2,5))*gs
    zz_=GZ0+gs*np.arange(GN)[:,None]; zt_,zl_=toloc([cfg['padz'][0]],.3)[0,1],toloc([cfg['padz'][1]],.3)[0,1]; low=ss(zt_,zl_,zz_)
    amp,cre,wd=cfg['padamp']
    crm=np.exp(-(sdm/wd)**2)*low; rel=gaussian_filter(amp*ss(.03,-.13,sdm)-cre*crm,5); crm=gaussian_filter(crm,2)
    tf=toloc([cfg['tuft']],.2)[0]; no_=toloc([cfg['nos']],.17)[0]
    def samp(m,q): return map_coordinates(m,[(q[...,2]-GZ0)/gs,(q[...,0]-GX0)/gs],order=1,mode='nearest')
    def relief(p):
        q=np.stack([(p-H)@hd,(p-H)@hs,(p-H)@hu],-1); w=ss(.09,.24,np.abs(q[...,1]))*ss(.95,.75,np.linalg.norm(q,axis=-1))
        return w*samp(rel,q)+ss(.04,.12,np.abs(q[...,1]))*.026*np.exp(-((q[...,0]-tf[0])**2+(q[...,2]-tf[1])**2)/.045**2)
    BM=float(ll[:,0].max()); chn=cfg['chin']
    def brow(p):      # head-to-beak bridge: elliptical sections whose top follows that contour
        x,y,z=(p-H)@hd,(p-H)@hs,(p-H)@hu; s=np.clip(x/BX,0,1); tp_=ztop(x)-.010; bt=-.30+(float(zbot(BX))+.004+.30)*s; w=.30+(.222-.30)*s**.8; bb_=np.minimum(x,0)**2; tp_=tp_-2.5*bb_; bt=bt+2*bb_; w=np.maximum(w-1.5*bb_,.05); h0=np.maximum((tp_-bt)/2,.05); z0=(tp_+bt)/2; z0=z0+(zmid(x)-z0)*ss(.45,1,s); h=np.where(z>z0,np.maximum(tp_-z0,.05),np.maximum(z0-bt,.05)); w=w+.006*ss(.6,1,s)
        d=(np.sqrt((y/w)**2+((z-z0)/h)**2)-1)*np.minimum(w,h)
        return np.maximum(np.maximum(d+.034*ss(0,.045,x-BL(z)),x-BM-.05),-.25-x)
    tailbase=C+TB*.86-Zv*.30; Tdir=nz(TB*.93-Zv*cfg['tdrop'])
    wings=[]
    for sd in(1,-1):
        sh=C+F*.30+Lt*sd*R[1]*.74+Zv*.10; tp=tailbase+Tdir*.35+Lt*sd*.13+Zv*.12
        ax=nz(tp-sh); o=nz(Lt*sd+Zv*.15-ax*(Lt*sd@ax)); up=np.cross(ax,o); up*=np.sign(up[2]); wings.append((sd,sh,tp,ax,o,up))
    def sdf(p):
        d=ell(p,C,[A,Lt,N2],R)
        d=smin(d,ell(p,C+F*cfg['bf']+Zv*cfg['bz'],[F,Lt,Zv],cfg['br']),.25)
        d=smin(d,cone(p,C+Bk*.35-Zv*.12,tailbase+Tdir*.12,.45,.13),.22)
        for sd,sh,tp,ax,o,up in wings:
            d=smin(d,ell(p,sh+ax*.62-o*.03,[ax,o,up],(.80,.13,.36)),.10)
        nk=cone(p,C+F*.26+Zv*.30,H-Zv*.05+hd*.04,.46,.29); d=smin(d,nk,.20)
        hh=ell(p,H,[hd,hs,hu],hr)
        hh=smin(hh,brow(p),.035); hh=smin(hh,ell(p,H+hd*chn[0]+hu*chn[1],[hd,hs,hu],chn[2:]),.12)
        for s in(1,-1): hh=smin(hh,ell(p,H-hd*.06+hs*s*.17-hu*.13,[hd,hs,hu],(.24,.19,.21)),.10)
        return smin(d,hh,.17)-relief(p)
    def grad(p,e=.006):
        return nz(np.stack([sdf(p+V(*(e if i==j else 0 for j in range(3))))-sdf(p-V(*(e if i==j else 0 for j in range(3)))) for i in range(3)],-1))
    def snap(p,it=3):
        for _ in range(it): p=p-grad(p)*sdf(p)[:,None]
        return p
    def cast(px,py):
        r=nz(ray(px,py)); t=4.
        for _ in range(200):
            d=sdf((CAM+r*t)[None])[0]; t+=d*.8
            if d<1e-4: break
        return CAM+r*t
    hl=lambda p:np.stack([(p-H)@hd,(p-H)@hs,(p-H)@hu],-1)
    # marching cubes skin
    lo=np.minimum(C-1.6,tailbase-.3); hi=np.maximum(C+1.6,tailbase+.4); hi[2]=H[2]+.6; st=.032
    ax3=[np.arange(lo[i],hi[i],st) for i in range(3)]; G=np.stack(np.meshgrid(*ax3,indexing='ij'),-1)
    vol=np.stack([sdf(G[i]) for i in range(len(G))]); v,f,_,_=marching_cubes(vol,0,spacing=(st,)*3); v=snap(v+lo,2)
    # eyes
    U=.00317; E0=toloc([cfg['eye']],.30)[0]; af,ar_,bo=[k*U for k in cfg['eo']]; gf,gr,bi_=[k*U for k in cfg['ei']]; pk_=cfg['epoint']; tl=cfg['etilt']
    def outline(ph,a,rr_,b,pk_=0.):
        c,s=np.cos(ph),np.sin(ph); re_=np.clip(-c,0,1); x=np.where(c>0,a,rr_)*c*cfg['ew']; z=b*np.sign(s)*np.abs(s)**(1+pk_*re_)
        return x*math.cos(tl)+z*math.sin(tl), z*math.cos(tl)-x*math.sin(tl)
    def side_y(x,z,s):
        y=np.full(len(x),.55)
        for _ in range(60): y=y-.8*sdf(H+hd*x[:,None]+hu*z[:,None]+hs*(s*y)[:,None])
        return y
    def er(p,i):       # 1 = outer edge of the eyelid on side i, large elsewhere
        q=hl(p); s=(1,-1)[i]; x0,z0=q[:,0]-E0[0],q[:,2]-E0[1]; x=(x0*math.cos(tl)-z0*math.sin(tl))/cfg['ew']; z=z0*math.cos(tl)+x0*math.sin(tl)
        m_=np.sqrt((x/np.where(x>0,af,ar_))**2+(z/bo)**2); return np.where((q[:,1]*s>.05)&(np.linalg.norm(q,axis=1)<.7),m_,9.)
    e=E0
    ck=np.zeros(3)
    if g:
        pl=toloc(cfg['cpoly'],.27)
        # round the outline
        for _ in range(2): pl=np.stack([.75*pl+.25*np.roll(pl,-1,0),.25*pl+.75*np.roll(pl,-1,0)],1).reshape(-1,2)
        def psd(q):
            d=np.full(len(q),9.); ins=np.zeros(len(q),bool)
            for i in range(len(pl)):
                a_,b_=pl[i],pl[(i+1)%len(pl)]; e_=b_-a_; w_=q-a_; h_=np.clip(w_@e_/(e_@e_),0,1); d=np.minimum(d,np.linalg.norm(w_-h_[:,None]*e_,axis=1))
                c_=(a_[1]>q[:,1])!=(b_[1]>q[:,1]); ins^=c_&(q[:,0]<(b_[0]-a_[0])*(q[:,1]-a_[1])/(b_[1]-a_[1]+1e-12)+a_[0])
            return np.where(ins,-d,d)
    BX=cfg['bx']                                 # beak base plane, head-local
    def colour(p,n):
        q=hl(p); m=len(p); up=(p-C)
        if not g:
            c=np.tile(V(.93,.90,.83),(m,1)); rump=ss(.2,1.2,up@Bk); c*= (1-.05*rump)[:,None]; cr_=samp(crm,q)*ss(.06,.17,np.abs(q[:,1]))*ss(.95,.75,np.linalg.norm(q,axis=1)); return c*(1-cr_[:,None]*V(.12,.135,.17))
        light=V(.51,.52,.515); c=np.tile(light,(m,1))
        belly=ss(.05,-.50,(p[:,2]-C[2])+.22*(up@Bk)); c=c*(1-belly[:,None])+V(.68,.64,.60)*belly[:,None]
        flank=ss(.45,.8,np.abs(up@Lt))*ss(.45,-.1,up@F)*.35; c=c*(1-flank[:,None])+V(.62,.61,.60)*flank[:,None]
        vent=ss(.45,.8,up@Bk)*ss(-.1,-.35,p[:,2]-C[2]); c=c*(1-vent[:,None])+V(.82,.81,.78)*vent[:,None]
        back=ss(-.05,.45,up@Bk)*ss(-.05,.25,p[:,2]-C[2]); c=c*(1-.55*back[:,None])+V(.20,.22,.24)*.55*back[:,None]
        rump=ss(.75,1.0,up@Bk)*ss(-.22,-.08,p[:,2]-C[2]); c=c*(1-rump[:,None])+V(.035,.035,.038)*rump[:,None]
        for sd,sh,tp,ax,o,u2 in wings:
            r=p-sh; w=ss(.42,.30,np.abs(r@u2))*ss(0,.12,r@ax)*ss(-.22,-.08,r@o); c=c*(1-w[:,None])+V(.25,.28,.30)*w[:,None]
        # head: cap, throat collar, cheek
        capline=np.interp(q[:,0],[-.42,-.28,-.05,.15,.40],[-.03,-.12,-.30,-.34,-.33]); cap=ss(-.05-.05*ss(.1,.3,q[:,0]),.05,q[:,2]-capline)*ss(.82,.66,np.linalg.norm(q,axis=1))
        dk=V(.135,.134,.126)*(1-.42*ss(.05,.32,q[:,0])[:,None]); c=c*(1-cap[:,None])+dk*cap[:,None]
        sd_=np.where(np.linalg.norm(q,axis=1)<.75,psd(q[:,[0,2]]),9.); side=ss(.04,.10,np.abs(q[:,1]))
        rim=ss(.045,.0,sd_)*side*ss(.05,-.06,q[:,2]+.10)*.55; c=c*(1-rim[:,None])+V(.15,.15,.145)*rim[:,None]
        w=ss(.008,-.010,sd_)*side; c=c*(1-w[:,None])+V(.86,.85,.81)*w[:,None]
        return c
    def flow(p,n):
        q=hl(p); hb=H+hd*(BX+.02); dh=nz(p-hb); dn=nz(-Zv*.9+Bk*.35+(p-C)*V(1,1,0)*.25); db=nz(TB*.95-Zv*.5)
        wh=ss(.62,.34,np.linalg.norm(p-H,axis=1))[:,None]; wb=ss(-.25,.5,(p-C)@Bk)[:,None]
        d=dh*wh+(1-wh)*(dn*(1-wb)+db*wb); d=d-n*np.sum(d*n,1)[:,None]; return nz(d)
    nrm=grad(v); sock=sum(ss(.86,.70,er(v,i_)) for i_ in(0,1)); skin=mesh(name+' skin',v-nrm*(.002+.05*sock)[:,None],f[:,::-1],M_SKIN,col,colour(v,nrm)*1.0)
    # correct winding if necessary
    skin.data.calc_loop_triangles(); pn=np.array(skin.data.polygons[0].normal)
    if pn@nrm[f[0][0]]<0: skin.data.flip_normals()
    # ---------- contour feathers, each a fan of barbs
    tri=v[f]; ar=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)
    def scatter(n):
        i=rng.choice(len(f),n,p=ar/ar.sum()); a=rng.random((n,2)); fl=a.sum(1)>1; a[fl]=1-a[fl]
        return snap(tri[i,0]+(tri[i,1]-tri[i,0])*a[:,:1]+(tri[i,2]-tri[i,0])*a[:,1:],2)
    cand=scatter(60000); hq=np.linalg.norm(cand-H,axis=1); q=hl(cand)
    L=.075+.155*ss(.36,.95,hq); L*=1-.45*ss(.02,.30,q[:,0])*(hq<.5)
    order=rng.permutation(len(cand)); cand=cand[order];L=L[order]; tr=cKDTree(cand); dead=np.zeros(len(cand),bool); keep=[]
    for i in range(len(cand)):
        if dead[i]: continue
        keep.append(i); dead[tr.query_ball_point(cand[i],L[i]*.215)]=True
    c0=cand[keep];L=L[keep]*rng.uniform(.88,1.14,len(keep)); n0=grad(c0); q=hl(c0)
    ok=(q[:,0]<BL(q[:,2])+.012)|(q[:,2]<zbot(q[:,0])-.004)|(np.linalg.norm(q,axis=1)>.6)
    for i_ in(0,1): ok&=er(c0,i_)>1.01
    c0,L,n0=c0[ok],L[ok],n0[ok]; t=flow(c0,n0); jit=rng.normal(0,.07,len(c0)); bb=np.cross(n0,t); t=nz(t+bb*jit[:,None]); bb=np.cross(n0,t)
    nb=int(92*DENS); NF=len(c0); hd_=ss(.62,.42,np.linalg.norm(c0-H,axis=1)); hw=L*(.36+.35*hd_); tint=rng.normal(1,.012,NF); lift=rng.uniform(.6,1.25,NF); Q=4
    fi=np.repeat(np.arange(NF),nb); m=len(fi); u0=rng.random(m)**.8*.78; sg=rng.choice([-1,1],m); pw=rng.uniform(.75,1.05,m)
    aend=np.minimum(u0+.42+rng.normal(0,.06,m)+.25*hd_[fi],1.06+.2*hd_[fi]); wend=np.sqrt(np.clip(1-((np.minimum(aend,1.04)-.45)/.60)**2,.02,1))*pw*rng.uniform(.25,1,m)**.35
    wj=rng.normal(0,.10,m); sm=(1-.85*hd_)[fi]; pts=np.zeros((m,Q,3)); nn=np.zeros((m,Q,3)); cc=np.zeros((m,Q,3)); base=None
    for k in range(Q):
        s=k/(Q-1); a=u0+(aend-u0)*s; w=sg*wend*(.45+.55*s**1.25)+wj*s
        p=c0[fi]+t[fi]*((a-.35)*L[fi])[:,None]+bb[fi]*(w*hw[fi])[:,None]
        p=p-grad(p)*sdf(p)[:,None]; n=grad(p); p=p-n*sdf(p)[:,None]
        p=p+n*((.002+.0085*a*lift[fi]*(L[fi]/.22)*sm-.003*np.abs(w)*sm+rng.normal(0,.0007,m)*s))[:,None]
        for sd,sh,tp,ax,o,u2 in wings:
            rr_=p-sh; wm=ss(-.18,.06,rr_@ax)*ss(.34,.20,rr_@ax)*ss(.46,.34,np.abs(rr_@u2))*ss(-.2,-.05,rr_@o); p=p+n*(.042*wm)[:,None]
        pts[:,k]=p; nn[:,k]=nz(n+bb[fi]*(w*.055*sm)[:,None]+t[fi]*((a-.5)*.045*sm)[:,None])
        if k in(0,1,2): base=colour(p,n)
        shade=(.94+.07*a)*tint[fi]*(1+.035*(rng.random(m)-.5)); cc[:,k]=base*shade[:,None]
    # no barbs across the eye or into the beak
    bad=np.zeros(m,bool)
    for i_ in(0,1): bad|=(er(pts.reshape(-1,3),i_).reshape(m,Q)<.93).any(1)
    hlp=hl(pts[:,-1]); rr=np.linalg.norm(pts[:,-1]-H,axis=1); bad|=(hlp[:,0]>BL(hlp[:,2])+.016)&(hlp[:,2]>zbot(hlp[:,0])+.004)&(rr<.6)
    # loose wisps: fluffed flank + a few stray hairs
    pts,nn,cc=pts[~bad],nn[~bad],cc[~bad]
    nw=int(70*DENS); cs=scatter(30000); r=cs-C; sel=(np.abs(r@Lt)>R[1]*.70)&(r@F<.22)&(r@F>.02)&(r[:,2]>-.15)&(r[:,2]<.42); cs=cs[sel][:1]; m2=len(cs)
    n=grad(cs); tt=flow(cs,n); lw=rng.uniform(.10,.19,m2); wl=rng.uniform(.01,.07,m2)*rng.random(m2); sw=rng.normal(0,.05,(m2,3)); pw=np.zeros((m2,Q,3)); 
    for k in range(Q): s=k/(Q-1); pw[:,k]=cs+tt*(lw*s)[:,None]+n*(.02+wl*s**1.6)[:,None]+sw*s*s-Zv*.02*s*s
    cw=np.repeat((colour(cs,n)*.35+V(.80,.79,.77)*.65)[:,None],Q,1); nw_=np.repeat(n[:,None],Q,1)
    pts=np.vstack([pts,pw]).astype(np.float32); nn=np.vstack([nn,nw_]).astype(np.float32); cc=np.vstack([cc,cw]).astype(np.float32); M=len(pts)
    hc=bpy.data.hair_curves.new(name+' plumage'); hc.add_curves([Q]*M); hc.materials.append(M_BARB)
    hc.attributes['position'].data.foreach_set('vector',pts.ravel())
    rad=np.tile(np.array([.0012,.0013,.0011,.0004])/math.sqrt(min(DENS,1.6)),M).astype(np.float32); rad[-m2*Q:]*=.75
    at=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',rad)
    at=hc.attributes.new('snrm','FLOAT_VECTOR','CURVE'); at.data.foreach_set('vector',nn[:,2].ravel())
    at=hc.attributes.new('col','BYTE_COLOR','CURVE'); ca=np.ones((M,4),np.float32); ca[:,:3]=cc[:,2]; at.data.foreach_set('color',ca.ravel())
    ho=bpy.data.objects.new(name+' plumage',hc); col.objects.link(ho)
    # ---------- flight feathers
    va=Acc()
    def vane(a,b,up,hwid,colr,lift,hug=1.,tipround=.16,asym=.0,camber=.12,bend=V(0,0,0)):
        nl,nw=22,9; d=b-a; LL=np.linalg.norm(d); d/=LL; sdv=nz(np.cross(up,d)); vs=[];uvs=[];cs=[]
        for i in range(nl):
            s=i/(nl-1); wd=hwid*min(1,(s/.18+.15)**.6)*(1 if s<1-tipround else math.sqrt(max(0,1-((s-1+tipround)/tipround)**2))+.02)
            for j in range(nw):
                x=j/(nw-1)*2-1; w=wd*(x*(1+asym*x)); vs.append(a+d*LL*s+sdv*w-up*camber*hwid*x*x+bend*s*s)
                uvs.append((s*LL*.9+abs(x)*.12*-1, x*.03)); sh=1.25 if j==nw//2 else (1.0-.12*abs(x)**6); cs.append(np.array(colr)*sh)
        vs=np.array(vs); s=np.repeat(np.linspace(0,1,nl),nw)
        for _ in range(3):
            dd=sdf(vs)-lift*(.1+.9*ss(0,.45,s))-.012*s; g0=grad(vs); w=np.where(dd<0,1,hug*ss(1.,.45,s)); vs=vs-g0*(dd*w)[:,None]
        va.add(vs,grid_faces(nl,nw,False),np.array(cs),np.array(uvs))
    pc=V(.17,.19,.21) if g else V(.88,.865,.81); dkc=V(.055,.056,.06) if g else V(.84,.83,.79); cv=V(.27,.30,.32) if g else V(.90,.88,.82)
    for sd,sh,tp,ax,o,u2 in wings:
        for i in range(8):     # primaries, longest at the bottom of the stack
            q=i/7; vane(sh+ax*(.62-.10*q)+u2*(-.14+.13*q)+o*.1, tp+ax*(.34-.055*i)+u2*(-.03+.02*i)+o*.02,o,.060,pc*(.72+.3*q),.010+.0025*i,asym=.15*sd)
        for i in range(7):     # secondaries / tertials
            q=i/6; vane(sh+ax*(.40-.03*i)+u2*(-.20+.06*i)+o*.1, sh+ax*(1.14-.035*i)+u2*(-.10+.045*i)+o*.04,o,.072,pc*(.95+.12*q),.030+.0025*i)
        for row,(a0,ln,nr,hwv,lf) in enumerate([(.30,.40,11,.056,.046),(.17,.30,12,.048,.052),(.10,.22,12,.042,.050)]):
            for i in range(nr):
                q=i/(nr-1); z=-.27+.50*q; st_=a0+.16*math.sin(q*math.pi)
                vane(sh+ax*st_+u2*z+o*.1, sh+ax*(st_+ln)+u2*(z*.86)+o*.08,o,hwv,cv*(.97+.05*rng.random()),lf+.001*i,tipround=.30)
    for i in range(12):        # tail
        q=(i-5.5)/5.5; side=nz(np.cross(Tdir,Zv)); ta=tailbase+Tdir*-.05+side*q*.07+Zv*.03; tb=tailbase+Tdir*(cfg['tail']-.10*abs(q))+side*q*.17
        vane(ta,tb+Zv*.01,nz(np.cross(side,Tdir)),.072,dkc*(1+.15*rng.random()),.02+.012*(1-abs(q)),hug=0,tipround=.2)
    vo=va.obj(name+' flight feathers',M_VANE,col,1)
    # ---------- eyes
    ea=Acc(); ra=Acc()
    for s_ in(1,-1):
        NS=160; ph=np.arange(NS)*2*math.pi/NS; xo,zo=outline(ph,af,ar_,bo,pk_); xi,zi=outline(ph,gf,gr,bi_)
        W=lambda x,z,y:H+hd*(E0[0]+x)[:,None]+hu*(E0[1]+z)[:,None]+hs*(s_*y)[:,None]
        yi=side_y(E0[0]+xi,E0[1]+zi,s_); Pi=W(xi,zi,yi); n=nz(grad(Pi).mean(0)); base=Pi.mean(0)
        # eye surface = smooth membrane through the lid opening + spherical corneal dome, so it can never gap or pierce the lid
        rim=yi+.005; a0=rim.mean(); co=[(2*(rim*np.cos(k*ph)).mean(),2*(rim*np.sin(k*ph)).mean()) for k in(1,2)]
        ro=((gf+gr)/2+bi_)/2; RB=ro*1.42
        def eye_y(rho,p_): return a0+sum((c_*np.cos((k+1)*p_)+s__*np.sin((k+1)*p_))*np.minimum(rho,1.1)**(k+1) for k,(c_,s__) in enumerate(co))+np.sqrt(np.maximum(RB**2-(rho*ro)**2,0))-math.sqrt(RB**2-ro**2)
        vs=[];cs=[]; rh=np.concatenate([[.002],np.linspace(.03,1.,34),[1.06,1.14,1.22]])
        for q_ in rh:
            vs.append(W(xi*q_,zi*q_,eye_y(np.full(NS,q_),ph)))
            iris=V(.0052,.0026,.0027)[None]*(1+.18*np.sin(ph*19)+.12*np.sin(ph*31+1))[:,None]; k_=float(ss(.60,.68,q_)*ss(1.02,.88,q_)); cs.append(V(.0010,.0009,.0011)*(1-k_)+iris*k_)
        ea.add(np.vstack(vs),grid_faces(len(rh),NS),np.vstack(cs))
        # eyelid: outer edge flush with the head, inner edge resting on the eyeball
        vs=[];cs=[]; rows=[0,.06,.14,.24,.35,.47,.59,.70,.80,.88,.95,1.,1.06]
        for v_ in rows:
            x=xo+(xi-xo)*v_; z=zo+(zi-zo)*v_; ys=side_y(E0[0]+x,E0[1]+z,s_); yb=eye_y(np.full(NS,1.+max(0,v_-1)),ph); k=float(ss(.10,1.,v_)); vv=min(v_,1.)
            fold=.0007*np.sin(ph*37+2*np.sin(ph*5))*math.sin(math.pi*vv)+.0006*np.sin(ph*61+v_*9)*math.sin(math.pi*vv)
            y=ys*(1-k)+(yb+.0015)*k+.0105*math.sin(math.pi*vv**.9)**.8-.007*(1-float(ss(0,.14,v_)))+fold-(.010 if v_>1 else 0)
            vs.append(W(x,z,y)); d_=float(ss(.74,1.,v_)); o_=float(ss(.22,0,v_)); c=V(.45,.056,.068)*(1-d_)+V(.055,.010,.018)*d_; c=c*(1-.35*o_)+V(.40,.11,.13)*.35*o_
            cs.append(np.tile(c,(NS,1))*(1+.10*np.sin(ph*23+v_*11))[:,None])
        ra.add(np.vstack(vs),grid_faces(len(rows),NS),np.vstack(cs))
    ea.obj(name+' eyes',M_EYE,col,1); ra.obj(name+' eye rings',M_RING,col,1)
    # ---------- beak: two mandibles in head-local space (x fwd, y side, z up)
    ba=Acc(); tipx=loc[-1,0]; tipz=float(zmid(tipx)); nl,nr=170,128; X0=float(ll[:,0].min())-.07; XT=float(BL(.25))
    for lower in(0,1):
        vs=[];cs=[]; xe=tipx-(.006 if lower else 0)
        for i in range(nl):
            s=i/(nl-1); x=X0+(xe-X0)*(1-(1-s)**1.25); tt_=np.clip((x-X0-.07)/(xe-X0-.07),0,1)
            mz=float(zmid(x)); half=.219*(1-tt_**1.55)**.82+.008; rd_=max(.36,math.sqrt(max(0,1-max(0,(tt_-.94)/.06)**2)))
            ext=(mz-float(zbot(x))-.002) if lower else (float(ztop(x))-.012*(1-ss(XT,XT+.16,x))-mz)
            ext=max(ext,.010)*rd_; half*=rd_*(.985 if lower else 1)
            for j in range(nr):
                a=2*math.pi*j/nr; y=math.cos(a); z=math.sin(a); sg_=-1 if lower else 1
                if z*sg_>=0: e1,e2=(.74,.80) if lower else (.94,.95); zz=mz+sg_*abs(z)**e1*ext; yy=math.copysign(abs(y)**e2,y)*half
                else: zz=mz-sg_*.010*abs(z)*(1-tt_); yy=y*half*.97
                zq=zz; k_=1-.14*float(ss(.012,.05,float(BL(zz))-x)); zc_=.5*(float(ztop(x))+float(zbot(x))); yy*=k_; zq=zc_+(zz-zc_)*k_
                vs.append((x,yy,zq)); h=min(1,abs(zz-mz)/max(ext,1e-3))
                if lower: pale=np.clip(ss(.62,1.0,tt_)+ss(.60,.05,h)*ss(.10,.60,tt_)*.85,0,1); red=V(.72,.065,.085)*(1-.10*h)
                else: pale=np.clip(ss(.50,1.0,tt_)+ss(.75,.05,h)*ss(.22,.75,tt_)*.8,0,1); red=V(.64,.030,.045)
                c=red*(1-pale)+V(.78,.40,.32)*pale
                ye=ss(.34,.04,h)*ss(.0,.16,tt_)*ss(.80,.35,tt_)*(.55 if not lower else .25); c=c*(1-ye)+V(.74,.43,.20)*ye; c=c*(1-.22*ss(.03,.0,h)*ss(.97,.75,tt_)); cs.append(c)
        vs=np.array(vs); cs=np.array(cs)
        if not lower:
            dx,dz=vs[:,0]-no_[0],vs[:,2]-no_[1]; ua=-.36*dx+.93*dz+6*dx*dx; va=.93*dx+.36*dz; sd2=ss(.03,.08,np.abs(vs[:,1]))
            e_=(ua/.029)**2+(va/.0095)**2; pit=np.exp(-e_**1.3)*sd2; lip=np.exp(-((ua/.040)**2+((va-.020)/.017)**2))*sd2
            vs[:,1]+=np.sign(vs[:,1])*(.011*lip-.030*pit); dk_=np.clip(pit*1.25,0,1)[:,None]; cs=cs*(1-dk_)+V(.045,.006,.008)*dk_
            hl_=(.30*lip*(1-pit))[:,None]; cs=cs*(1-hl_)+V(.80,.16,.15)*hl_
        cs=list(cs); wv=H+vs[:,:1]*hd+vs[:,1:2]*hs+vs[:,2:]*hu; f_=grid_faces(nl,nr); N=nl*nr
        wv=np.vstack([wv,wv[-nr:].mean(0)]); cs.append(cs[-1]); f_+=[(N,N-nr+j,N-nr+(j+1)%nr) for j in range(nr)]+[tuple(range(nr))[::-1]]
        ba.add(wv,f_,np.array(cs))
    ba.obj(name+' beak',M_BEAK,col,1)
    # ---------- legs
    la=Acc(); pk=V(.70,.335,.30); rd=V(.66,.235,.215)
    YF,RC=-.50,.16      # ledge front face / corner radius
    def drape(x0,y0,x1,ztip,n,off):
        # follow ledge profile: top -> rounded lip -> front face
        l1=y0-(YF+RC); arc=RC*math.pi/2; l3=max(0,-ztip-RC); tot=l1+arc+l3; out=[]
        for i in range(n):
            s=i/(n-1)*tot; x=x0+(x1-x0)*(i/(n-1))**.9
            if s<l1: y,z=y0-s,0; nn_=V(0,0,1)
            elif s<l1+arc: a=(s-l1)/RC; y,z=YF+RC-RC*math.sin(a),-RC+RC*math.cos(a); nn_=V(0,-math.sin(a),math.cos(a))
            else: y,z=YF,-RC-(s-l1-arc); nn_=V(0,-1,0)
            out.append(V(x,y,z)+nn_*off)
        return np.array(out)
    for leg in cfg['legs']:
        fy=-.14; hip=P(*leg['hip'],-.02); an=P(*leg['base'],fy); an[2]=.070
        pth=cr([hip+(hip-an)*.5+V(0,.10,0),hip,(hip+an)/2+V(0,.012,0),an],170); s=np.linspace(0,1,170)
        ring=np.abs(np.sin(s*math.pi*9))**.5; r=(.039+.010*np.exp(-((s-.92)/.05)**2))*np.sqrt(1-.75*ss(.95,1,s))+.010*ss(.3,0,s)
        tube(la,pth,r,[pk*(1-.0*x)*(.9+.1*y) for x,y in zip(s,ring)],20,scute=.10*ring)
        for k,tipp in enumerate(leg['tips']):
            tw=P(*tipp,YF-.06); ztip=tw[2]; pthf=drape(an[0]+(tw[0]-an[0])*.12,fy+.02,tw[0],ztip,230,.037)
            pthf[0]=an-V(0,0,.03)
            cl=.20 if k!=1 else .165; nk_=int(230*(1-cl)); toe=pthf[:nk_]; s=np.linspace(0,1,nk_)
            jn=sum(np.exp(-((s-j)/.045)**2) for j in((.36,.68,.97) if k==1 else(.45,.93))); ring=np.abs(np.sin(s*math.pi*(17 if k==1 else 13)))**.5
            r=(.036-.008*s)*(1+.20*jn)
            tube(la,toe,r,[(pk*(1-.35*j_)+rd*.35*j_)*(.80+.20*g_) for j_,g_ in zip(np.clip(jn,0,1),ring)],20,scute=.13*ring)
            c_=pthf[nk_-12:]; m_=len(c_); s=np.linspace(0,1,m_); c_=c_+V(0,-1,0)*(.030*np.sin(s*math.pi*.8))[:,None]
            tube(la,c_,.0165*(1-s)**.6+.0022,[V(.72,.36,.31)*(1-x)+V(.80,.56,.44)*x for x in s],14)
        hx=leg['hal']; hb=cr([an-V(0,0,.02),an+V(hx*.5,.10,-.03),an+V(hx,.18,-.045),an+V(hx*1.25,.23,-.10)],90); s=np.linspace(0,1,90); ring=np.abs(np.sin(s*math.pi*7))**.5
        tube(la,hb,(.035-.010*s)*(1-.8*ss(.72,1,s)),[pk*(1-x)+V(.82,.62,.46)*x for x in ss(.7,.9,s)],16,scute=.06*ring)
    la.obj(name+' feet',M_LEG,col,1)
    print(name,'feathers',NF,'barbs',M,'skin v',len(v),'t',round(time.time()-t0,1),'eye',e,'cheek',ck,'H',H,'C',C,flush=True)

GREY=dict(name='Grey Java sparrow',grey=True,sx=1,yaw=20,ew=.87,nos=(924,487),tuft=(890,484),padz=((780,600),(780,640)),padamp=(.022,.007,.024),
 pad=[(681,590),(684,562),(704,541),(735,525),(768,520),(800,531),(826,547),(852,554),(868,568),(872,594),(867,620),(854,645),(832,662),(805,666),(770,659),(735,643),(703,620)],eo=(32,32,32),ei=(21.5,21.5,21.5),epoint=0.,etilt=0.,chin=(.26,-.275,.175,.17,.15),
 cb=[(880,621),(905,617),(945,605),(985,590),(1030,569),(1058,553),(1067,549)],cm=[(880,551),(905,548),(950,543),(1000,541),(1040,544),(1067,548)],cmy=[.21,.21,.19,.15,.08,0],
 bl=[(922,457),(908,487),(909,520),(898,548),(890,578),(890,613)],bly=[.05,.15,.21,.21,.19,.08],
 cpoly=[(681,590),(684,562),(704,541),(735,525),(768,520),(800,531),(826,547),(852,554),(868,568),(872,594),(867,620),(854,645),(832,662),(805,666),(770,659),(735,643),(703,620)],
 tyaw=46,body=(746,862),pitch=36,head=(817,547),hy=-.28,hz=-.03,
 fr=.21,r=(.98,.755,.68),hr=(.385,.345,.370),bf=.20,bz=.12,br=(.60,.66,.58),eye=(832.5,514.5),cheek=(785,597),cks=(.335,.245),tdrop=.42,tail=1.05,
 bx=.385,ct=[(800,429),(840,424),(880,428),(920,438),(960,453),(1000,477),(1040,512),(1058,532),(1067,547)],tip=(.845,-.005),bzt=.268,bzb=-.225,bzm=-.035,
 legs=[dict(hip=(606,1060),base=(598,1150),tips=[(572,1290),(627,1355),(651,1263)],hal=.10),
       dict(hip=(800,1058),base=(834,1150),tips=[(780,1250),(847,1318),(868,1255)],hal=.05)])
WHITE=dict(name='White Java sparrow',grey=False,sx=-1,yaw=33,ew=.90,nos=(1257,579),tuft=(1288,577),padz=((1380,690),(1380,760)),padamp=(.035,.0105,.040),
 pad=[(1259,698),(1272,730),(1295,760),(1332,784),(1370,794),(1438,796),(1479,780),(1503,742),(1505,705),(1480,670),(1420,655),(1350,658),(1290,662),(1262,680)],eo=(37,42,28),ei=(25,27.5,19),epoint=.42,etilt=.06,chin=(.24,-.245,.155,.16,.12),
 cb=[(1272,709),(1250,702),(1210,680),(1160,652),(1120,625),(1104,612),(1098,607)],cm=[(1270,642),(1245,638),(1190,624),(1140,613),(1110,607),(1098,606)],cmy=[.21,.21,.17,.10,.04,0],
 bl=[(1268,545),(1275,574),(1268,598),(1260,620),(1260,648),(1254,700)],bly=[.05,.16,.21,.21,.20,.08],
 tyaw=58,body=(1462,893),pitch=33,head=(1370,648),hy=-.28,hz=.03,
 fr=.29,r=(1.04,.82,.70),hr=(.385,.345,.352),bf=.20,bz=.08,br=(.66,.74,.58),eye=(1329,620),cheek=(1400,690),cks=(.3,.23),tdrop=.42,tail=1.05,
 bx=.475,ct=[(1380,528),(1340,523),(1300,523.5),(1260,529),(1220,539),(1180,554),(1140,575),(1112,593),(1098,606)],tip=(.885,.055),bzt=.285,bzb=-.215,bzm=-.015,
 legs=[dict(hip=(1392,1100),base=(1330,1172),tips=[(1262,1279),(1282,1369),(1383,1306)],hal=.12),
       dict(hip=(1668,1096),base=(1692,1178),tips=[(1650,1327),(1725,1404),(1743,1352)],hal=-.10)])
bird(GREY); bird(WHITE)
# ---------- set: glossy ledge, dark wood backdrop, dust
st=coll('Set')
M_L,nt,b=mat('Gloss black ledge'); sset(b,Base_Color=(.006,.006,.007,1),Roughness=.10,Coat_Weight=.15,Coat_Roughness=.04); bump(nt,b,noise(nt,3,2),0,.03,.05)
prof=[(.22,-.16),(.22,-.03),(.20,0)]+[(-.34-.16*math.sin(a),-.16+.16*math.cos(a)) for a in np.linspace(0,math.pi/2,14)]+[(-.50,-.50),(-.492,-.512),(-.46,-.512),(-.46,-5)]
vs=[(x,y,z) for x in(-9,9) for y,z in prof]; n=len(prof); o=mesh('Ledge',vs,[(i,i+1,n+i+1,n+i) for i in range(n-1)],M_L,st)
m=o.modifiers.new('EdgeSplit','EDGE_SPLIT'); m.split_angle=math.radians(40)
M_B,nt,b=mat('Dark wood backdrop'); sset(b,Roughness=.6)
tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.25,1,5); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Detail'].default_value=6
nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],no.inputs['Vector']); rp=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(no.outputs[0],rp.inputs[0]); nt.links.new(rp.outputs[0],b.inputs['Base Color'])
rp.color_ramp.elements[0].position=.3; rp.color_ramp.elements[0].color=(.014,.008,.005,1); rp.color_ramp.elements[1].position=.75; rp.color_ramp.elements[1].color=(.036,.022,.015,1)
mesh('Backdrop',[(-40,6,-12),(40,6,-12),(40,6,20),(-40,6,20)],[(0,1,2,3)],M_B,st)
M_D,nt,b=mat('Seed dust'); sset(b,Base_Color=(.75,.70,.60,1),Roughness=.8); da=Acc(); phi=(1+5**.5)/2
iv=nz(np.array([(-1,phi,0),(1,phi,0),(-1,-phi,0),(1,-phi,0),(0,-1,phi),(0,1,phi),(0,-1,-phi),(0,1,-phi),(phi,0,-1),(phi,0,1),(-phi,0,-1),(-phi,0,1)]))
fi=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
for _ in range(70):
    r=.004+.011*rng.random()**3; a=rng.random()*6.3; rot=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]])
    da.add((iv*V(1.5,.9,.4)*rng.uniform(.7,1.3,(12,3))*r)@rot+V(rng.uniform(-3.4,3.4),rng.uniform(-.33,.18),r*.4),fi,V(1,1,1))
da.obj('Seed dust',M_D,st)
# ---------- light, camera, render
def area(n,loc,tgt,size,e,c,sy=None):
    l=bpy.data.lights.new(n,'AREA'); l.energy=e; l.size=size; l.color=c
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new(n,l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); st.objects.link(o); return o
kl=area('Key - ceiling lamp',(-.8,-4.0,6.9),(0,0,1),3.0,600,(1,.95,.87),1.2); kl.rotation_euler=(kl.rotation_euler.to_matrix()@Matrix.Rotation(math.radians(-38),3,'Z')).to_euler()
fl=area('Fill',(3.5,-6.5,2.2),(0,0,1),4,300,(.97,.97,1)); fl.visible_glossy=False
for nm,lc,e_,sx_,sy_,ro in(('Window catchlight R',(3.3,-4.6,7.0),110,2.3,.8,38),('Window catchlight L',(-4.4,-4.8,6.6),40,1.2,.45,50)):
    wl=area(nm,lc,(0,0,1.6),sx_,e_,(.95,.98,1),sy_); wl.rotation_euler=(wl.rotation_euler.to_matrix()@Matrix.Rotation(math.radians(ro),3,'Z')).to_euler()
area('Rim',(-3.5,3.5,4),(0,0,1.2),2.,90,(1,.93,.85)); area('Backdrop glow',(0,1.5,5.5),(0,6,2.2),8,48,(1,.9,.8),2)
w=bpy.data.worlds.new('World'); sc.world=w
if not w.node_tree: w.use_nodes=True
bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.55,.52,.48,1); lp=w.node_tree.nodes.new('ShaderNodeLightPath'); mr=w.node_tree.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.55; mr.inputs['To Max'].default_value=.30; w.node_tree.links.new(lp.outputs['Is Glossy Ray'],mr.inputs['Value']); w.node_tree.links.new(mr.outputs[0],bg.inputs[1])
cd=bpy.data.cameras.new('Photo camera'); co=bpy.data.objects.new('Photo camera',cd); st.objects.link(co); sc.camera=co
cd.lens=FL; cd.sensor_width=36; co.matrix_world=Matrix.Translation(CAM)@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(ROLL*SGN if 'SGN' in globals() else ROLL,4,'Z')
cd.dof.use_dof=True; cd.dof.focus_distance=D-.45; cd.dof.aperture_fstop=.55
im=bpy.data.images.load(REF); im.pack(); bi=cd.background_images.new(); bi.image=im; bi.alpha=.5; cd.show_background_images=False
sc.render.engine='CYCLES'; sc.cycles.samples=160; sc.cycles.use_denoising=True; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02
try: sc.cycles_curves.shape='RIBBONS'
except Exception as ex: print('curves',ex)
sc.render.resolution_x=2048; sc.render.resolution_y=1536; sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as ex: print(ex)
sc.view_settings.exposure=.28; sc.render.image_settings.file_format='PNG'
for a in('max_bounces','diffuse_bounces','glossy_bounces'): setattr(sc.cycles,a,{'max_bounces':8,'diffuse_bounces':4,'glossy_bounces':3}[a])
for wn in bpy.data.screens:
    for ar_ in wn.areas:
        if ar_.type=='VIEW_3D':
            ar_.spaces[0].region_3d.view_perspective='CAMERA'; ar_.spaces[0].shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True); print('saved')
