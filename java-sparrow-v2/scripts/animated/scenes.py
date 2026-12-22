"""Stage building, choreography helpers and the ready-made scenes."""
from birds import *
FPS=30
def new_scene(name,end,world,strength=1.,exposure=0.,look='AgX - Medium High Contrast'):
    s=bpy.data.scenes.new(name); s.frame_start=0; s.frame_end=end; s.render.fps=FPS; s.render.resolution_x=1920; s.render.resolution_y=1080; s.render.engine='CYCLES'; s.cycles.samples=96; s.cycles.use_denoising=True; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03
    s.cycles.max_bounces=6; s.cycles.diffuse_bounces=3; s.cycles.glossy_bounces=3; s.cycles.transmission_bounces=6; s.cycles_curves.shape='RIBBONS'; s.view_settings.view_transform='AgX'; s.view_settings.look=look; s.view_settings.exposure=exposure; s.render.use_motion_blur=True; s.render.motion_blur_shutter=.35
    w=bpy.data.worlds.new(name); s.world=w; nt=w.node_tree
    if nt is None: w.use_nodes=True; nt=w.node_tree
    bg=next(n for n in nt.nodes if n.type=='BACKGROUND'); bg.inputs[1].default_value=strength
    if len(world)==3 and not isinstance(world[0],tuple): bg.inputs[0].default_value=(*world,1)
    else:      # vertical gradient: list of (position, colour)
        tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; rp=ramp(nt,world); nt.links.new(tc.outputs['Generated'],sx.inputs[0]); nt.links.new(sx.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],rp.inputs[0]); nt.links.new(rp.outputs[0],bg.inputs[0]); s['_bg']=0
    return s
def ramp(nt,stops):
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for x,(p,c) in zip(e,stops): x.position=p; x.color=(*c,1)
    return r
def col_(s,n): c=bpy.data.collections.new(n); s.collection.children.link(c); return c
def area(st,n,loc,tgt,size,e,c,sy=None,roll=0,glossy=True):
    l=bpy.data.lights.new(n,'AREA'); l.energy=e; l.size=size; l.color=c
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new(n,l); o.location=loc; o.rotation_euler=((Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_matrix()@Matrix.Rotation(math.radians(roll),3,'Z')).to_euler(); o.visible_glossy=glossy; st.objects.link(o); return o
def sun(st,rot,e,c,ang=1.5): l=bpy.data.lights.new('Sun','SUN'); l.energy=e; l.color=c; l.angle=math.radians(ang); o=bpy.data.objects.new('Sun',l); o.rotation_euler=[math.radians(x) for x in rot]; st.objects.link(o); return o
def camera(s,st,keys,lens=50,fstop=.6,interp='BEZIER'):
    """keys: [(frame, camera location, look-at point, focus distance or None)]"""
    cd=bpy.data.cameras.new('Camera'); co=bpy.data.objects.new('Camera '+s.name,cd); st.objects.link(co); s.camera=co; cd.lens=lens; cd.sensor_width=36; cd.dof.use_dof=fstop is not None; cd.clip_end=2000
    if fstop: cd.dof.aperture_fstop=fstop
    fr=[k[0] for k in keys]; act=bpy.data.actions.new('鏡頭 '+s.name); cb,sl=channelbag(act,slot='Camera'); L=np.array([k[1] for k in keys],float); q=[]
    for k in keys:
        x=(Vector(k[2])-Vector(k[1])).to_track_quat('-Z','Y'); q.append(-x if q and x.dot(q[-1])<0 else x)
    co.rotation_mode='QUATERNION'
    for i in range(3): fcurve(cb,'location',i,fr,L[:,i],interp)
    for i in range(4): fcurve(cb,'rotation_quaternion',i,fr,[x[i] for x in q],interp)
    ad_=co.animation_data_create(); ad_.action=act; ad_.action_slot=sl; co.location=keys[0][1]; co.rotation_quaternion=q[0]
    a2=bpy.data.actions.new('對焦 '+s.name); cb,sl=channelbag(a2,'CAMERA','Lens'); fcurve(cb,'dof.focus_distance',0,fr,[(Vector(k[2])-Vector(k[1])).length if len(k)<4 else k[3] for k in keys]); cd.animation_data_create().action=a2; cd.animation_data.action_slot=sl; return co

class Actor:
    """Sequences library actions as NLA strips and keeps a separate, editable path action on the rig object."""
    def __init__(s,ao,lib,loc,rot=0.,grip=0.):
        s.ao=ao; s.lib=lib; s.t=0; s.loc=np.array(loc,float); s.rot=rot; s.k=[(0,s.loc.copy(),rot,0.,0.)]; ao['grip']=grip; ao.animation_data_create(); s.tr=ao.animation_data.nla_tracks.new(); s.tr.name='動作'; s.marks=[]; s.g=[(0,grip)]
    def act(s,key): return next(a for n,a in s.lib.items() if n.startswith(key) or n.split()[-1]==key)
    def play(s,key,repeat=1,frames=None,scale=1.):
        a=s.act(key); L=a.frame_end-a.frame_start
        if frames: repeat=max(1,round(frames/L)); scale=frames/(L*repeat)
        st=s.tr.strips.new(a.name,int(s.t),a); st.action_slot=a.slots[0]; st.action_frame_start=a.frame_start; st.action_frame_end=a.frame_end; st.scale=scale; st.repeat=repeat; st.extrapolation='HOLD' if s.t==0 else 'HOLD_FORWARD'; st.blend_type='REPLACE'
        s.marks.append((int(s.t),a.name)); s.t=int(round(s.t+L*repeat*scale)); st.frame_end=s.t if abs(st.frame_end-s.t)<1 else st.frame_end; return s
    def wait(s,n):
        # Don't squeeze a 120-frame scan into a six-frame pause.
        if n<=0: return s
        if n>=96: return s.play('Idle',frames=n)
        side=1 if 'Grey' in s.ao.name else -1
        peak=min(1.,n/30)
        rest={b.name:np4(b.matrix_local) for b in s.ao.data.bones}
        keys=track(n,NEUTRAL,
            body=[(0,Z6),(.48*n,(0,0,-.014*peak,0,0,0)),(n,Z6)],
            fluff=[(0,0.),(.55*n,.12*peak),(n,0.)],
            head=[(0,(0,0,0)),(.35*n,(peak,0,side*peak*3)),(n,(0,0,0))],
            blink=blinks(int(n*.67)) if n>=36 else [(0,0.)])
        a=make_action('停留 '+str(n),keys,rest)
        a.asset_clear()
        s.lib[a.name]=a
        s.play(a.name)
        del s.lib[a.name]
        return s
    def until(s,f): return s.wait(int(f-s.t))
    def key(s,f,loc=None,rot=None,pitch=0.,bank=0.): 
        if loc is not None: s.loc=np.array(loc,float)
        if rot is not None: s.rot=rot
        s.k.append((f,s.loc.copy(),s.rot,pitch,bank))
    def hop(s,to=None,rot=None,n=None,step=1.05):
        to=s.loc if to is None else np.array(to,float); d=to-s.loc; L=np.linalg.norm(d[:2]); n=n or max(1,math.ceil(L/step)); p0=s.loc.copy(); r0=s.rot; r1=rot if rot is not None else r0
        if L>.05 and rot is None: r1=math.degrees(math.atan2(d[0],-d[1]))
        r1=r0+((r1-r0+180)%360-180)
        for i in range(n): 
            f=s.t; s.key(f+6); s.key(f+12,p0+d*(i+1)/n,r0+(r1-r0)*min(1,(i+1)/min(n,2))); s.play('Hop')
        return s
    def side(s,n=1):
        for _ in range(n): s.play('SideStep'); a=math.radians(s.rot); s.key(s.t); s.key(s.t+.01,s.loc+.4*np.array([math.cos(a),math.sin(a),0]))
        return s
    def fly(s,pts,rot_end,loops=6,bounds=0,takeoff=True,land=True):
        P0=s.loc.copy(); r0=s.rot
        if takeoff: s.play('TakeOff'); f0=s.t-12; s.key(f0)
        else: f0=s.t
        per=max(1,loops//(bounds+1))
        for i in range(bounds+1):
            s.play('FlyLoop',repeat=per)
            if i<bounds: s.play('Bound')
        if land: f1=s.t+13; s.play('Land')
        else: f1=s.t
        path=cr([P0]+[np.array(p,float) for p in pts],200); seg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; T=np.arange(f0,f1+1,2.); T=T if T[-1]==f1 else np.r_[T,f1]
        u=(T-f0)/(f1-f0); e=(ss(-.35 if takeoff else -1e3,1.35 if land else 1e3,u) if (takeoff or land) else u); 
        if not takeoff and land: e=1-(1-u)**1.6
        elif takeoff and not land: e=u**1.6
        elif not takeoff: e=u
        else: a=float(ss(-.35,1.35,0)); b=float(ss(-.35,1.35,1)); e=.35*ss(0,1,u)+.65*(e-a)/(b-a)
        from scipy.ndimage import gaussian_filter1d
        pos=np.array([[np.interp(x*seg[-1],seg,path[:,j]) for j in range(3)] for x in e]); dv=np.gradient(pos,T,axis=0); hs_=np.linalg.norm(dv[:,:2],axis=1); hd_=np.degrees(np.unwrap(np.arctan2(dv[:,0],-dv[:,1]))); wt=hs_/(hs_.max()+1e-6)*np.clip(hs_/(np.abs(dv[:,2])*.6+1e-6),0,1)+1e-4
        h=hd_[np.argmax(wt)]; H_=np.zeros(len(T)); order_=np.argsort(-wt); k0=int(np.argmax(wt)); H_[k0]=h      # carry the last confident heading through steep parts
        for rng_ in(range(k0+1,len(T)),range(k0-1,-1,-1)):
            c=h
            for i in rng_: c=c+(hd_[i]-c)*min(1,wt[i]*1.6); H_[i]=c
        near=lambda a,b:b+((a-b+180)%360-180); H_=H_+(near(H_[0],r0)-H_[0]) if takeoff else H_; re=near(rot_end,H_[-1]) if rot_end is not None else H_[-1]
        w=ss(0,.30,u) if takeoff else np.ones(len(T)); w2=ss(1.,.55,u) if land else np.ones(len(T)); R_=(r0+(H_-r0)*w); R_=R_*w2+re*(1-w2); Rs=gaussian_filter1d(R_,2.2,mode='nearest'); m=np.minimum(np.arange(len(T)),len(T)-1-np.arange(len(T)))/4.; m=np.clip(m,0,1) if land and takeoff else (np.clip((len(T)-1-np.arange(len(T)))/4.,0,1) if land else np.ones(len(T))); Rs=R_*(1-m)+Rs*m
        en=(ss(0,.25,u) if takeoff else 1.)*(ss(1,.6,u) if land else np.ones(len(T))); bk=np.clip(np.gradient(Rs,T)*3.2,-28,28)*en; cl=np.degrees(np.arctan2(dv[:,2],hs_+.12))*.4*en; bk=gaussian_filter1d(bk,1.5); cl=gaussian_filter1d(cl,1.5)
        if land: bk[-1]=cl[-1]=0
        if takeoff: bk[0]=cl[0]=0
        for i,tt in enumerate(T): s.key(tt,pos[i],Rs[i],-cl[i],-bk[i])
        s.rot=float(re) if land else float(Rs[-1]); s.loc=np.array(pts[-1],float); return s
    def done(s,end=None):
        if end and s.t<end: s.until(end)
        d={}
        for k in s.k: d[round(float(k[0]),2)]=k
        ks=[d[f] for f in sorted(d)]; fr=[k[0] for k in ks]; act=bpy.data.actions.new('路徑 '+s.ao.name); cb,sl=channelbag(act,slot='Path')
        for i in range(3): fcurve(cb,'location',i,fr,[k[1][i] for k in ks],'LINEAR')
        R=[(k[3],k[4],k[2]) for k in ks]
        for i in range(3): fcurve(cb,'rotation_euler',i,fr,[math.radians(r[i]) for r in R],'LINEAR')
        if len(s.g)>1: fcurve(cb,'["grip"]',0,[x[0] for x in s.g],[x[1] for x in s.g],'LINEAR')
        s.ao.animation_data.action=act; s.ao.animation_data.action_slot=sl; s.ao.location=ks[0][1]; s.ao.rotation_euler=[math.radians(x) for x in R[0]]; return s

class Kit:
    """hands out birds for a scene"""
    def __init__(s,D,ad,acts,lib): s.D,s.ad,s.acts,s.lib=D,ad,acts,lib; s.home=bpy.context.scene
    def bird(s,sc,key,tag,density=.2):
        n=s.D[key]['name']; c=bpy.data.collections.new(n if not tag else f'{n} ({tag})'); s.home.collection.children.link(c); ao=instantiate(s.D[key],s.ad,s.acts,c,n if not tag else f'{n} {tag}',density); s.home.collection.children.unlink(c); sc.collection.children.link(c); return ao,c

# ---------------- props
def lathe(name,prof,m,c,seg=64,loc=(0,0,0)):
    v=[(r*math.cos(2*math.pi*j/seg),r*math.sin(2*math.pi*j/seg),z) for r,z in prof for j in range(seg)]; o=mesh(name,v,grid_faces(len(prof),seg),m,c); o.location=loc; return o
def box(name,sz,m,c,loc,rot=0,bevel=.02):
    x,y,z=[a/2 for a in sz]; v=[(sx*x,sy*y,sz_*z) for sx in(-1,1) for sy in(-1,1) for sz_ in(-1,1)]; o=mesh(name,v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,c,smooth=False); o.location=loc; o.rotation_euler=(0,0,math.radians(rot))
    if bevel: b=o.modifiers.new('Bevel','BEVEL'); b.width=bevel; b.segments=3
    return o
def simple(name,colr,rough=.6,**k): m,nt,b=mat(name); b.inputs['Base Color'].default_value=(*colr,1); b.inputs['Roughness'].default_value=rough; sset(b,**k); return m
def grain(name,stops,scale=(1,8,8),rough=.5,bmp=.1,sc_=1.,detail=6):
    m,nt,b=mat(name); tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=sc_; no.inputs['Detail'].default_value=detail; no.inputs['Distortion'].default_value=.6
    nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],no.inputs['Vector']); r=ramp(nt,stops); nt.links.new(no.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough
    if bmp: bump(nt,b,no,0,bmp,.05)
    return m
def attr_mat(name,rough=.5,trans=0.,**k):
    m,nt,b=mat(name); a=attr(nt,'col'); nt.links.new(a.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; sset(b,**k)
    if trans: o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); t=nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(a.outputs['Color'],t.inputs[0]); x=nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value=trans; nt.links.new(b.outputs[0],x.inputs[1]); nt.links.new(t.outputs[0],x.inputs[2]); nt.links.new(x.outputs[0],o.inputs[0])
    return m
def blur_wall(name,c,y,stops,scale,size=(60,34),z=2,strength=1.):
    """soft, already out-of-focus background card"""
    m=bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes=True
    nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=strength; tc=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=1.; r=ramp(nt,stops); nt.links.new(tc.outputs['Object'],no.inputs['Vector']); nt.links.new(no.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],o.inputs[0])
    w,h=size; ob=mesh(name,[(-w/2,y,z-h/2),(w/2,y,z-h/2),(w/2,y,z+h/2),(-w/2,y,z+h/2)],[(0,1,2,3)],m,c); return ob
def frame3(d,up=V(0,0,1)): d=nz(d); s=np.cross(d,up); s=nz(s) if np.linalg.norm(s)>1e-3 else V(1,0,0); return d,s,np.cross(s,d)
def leaf(acc,p,d,L,w,colr,cup=.15,n=7,up=V(0,0,1)):
    d,s,u=frame3(d,up); v=[];c=[]
    for i in range(n):
        t=i/(n-1); hw=w*math.sin(math.pi*min(1,t*.96+.04))**.8
        for x in(-1,0,1): v.append(p+d*L*t+s*hw*x+u*(cup*hw*abs(x)-.18*L*t*t)); c.append(np.array(colr)*(.85 if x==0 else 1.)*(.9+.2*t))
    acc.add(np.array(v),grid_faces(n,3,False),np.array(c))
def flower(acc,p,d,r,rng,c0=V(.93,.62,.70),c1=V(.96,.86,.88)):
    d,s,u=frame3(d); a0=rng.random()*6; op=rng.uniform(.25,.6)
    for k in range(5):
        a=a0+k*2*math.pi/5; e=s*math.cos(a)+u*math.sin(a); t_=np.cross(d,e); v=[];c=[]
        for i in range(6):
            t=i/5; hw=r*.52*math.sin(math.pi*(.12+.80*t))**.7
            for x in(-1,-.5,0,.5,1): v.append(p+e*r*t*(1-.10*(abs(x)<.3)*(i==5))+t_*hw*x+d*r*(op*t*t+.18*x*x)); c.append(c0*(1-t)+c1*t)
        acc.add(np.array(v),grid_faces(6,5,False),np.array(c))
    for k in range(9): a=k*.7; e=s*math.cos(a)+u*math.sin(a); q=p+d*r*.5+e*r*.26; tube(acc,np.array([p,p+d*r*.3+e*r*.12,q]),[.004,.004,.012],[V(.95,.80,.75),V(.95,.8,.7),V(.80,.50,.10)],5)
def scatter_dust(name,c,m,n,xr,yr,rng,size=(.02,.05),z=0.,shape=V(1.5,.9,.8)):
    phi=(1+5**.5)/2; iv=nz(np.array([(-1,phi,0),(1,phi,0),(-1,-phi,0),(1,-phi,0),(0,-1,phi),(0,1,phi),(0,-1,-phi),(0,1,-phi),(phi,0,-1),(phi,0,1),(-phi,0,-1),(-phi,0,1)])); fi=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    a=Acc()
    for _ in range(n):
        r=rng.uniform(*size); t=rng.random()*6.3; R=np.array([[math.cos(t),-math.sin(t),0],[math.sin(t),math.cos(t),0],[0,0,1]]); x,y=rng.uniform(*xr),rng.uniform(*yr); a.add((iv*shape*rng.uniform(.8,1.2,(12,3))*r)@R+V(x,y,(z(x,y) if callable(z) else z)+r*shape[2]*.6),fi,V(1,1,1)*rng.uniform(.75,1.1))
    return a.obj(name,m,c)

# ---------------- water
def clear_mat(name,colr,rough,ior=1.33,shadow=.85):
    """glass-like, but lets light through for shadow rays so things under it stay lit"""
    m,nt,b=mat(name); sset(b,Base_Color=(*colr,1),Roughness=rough,IOR=ior,Transmission_Weight=1.); o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); lp=nt.nodes.new('ShaderNodeLightPath'); t=nt.nodes.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(shadow,shadow,shadow,1); x=nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'],x.inputs[0]); nt.links.new(b.outputs[0],x.inputs[1]); nt.links.new(t.outputs[0],x.inputs[2]); nt.links.new(x.outputs[0],o.inputs[0]); return m
def rrect(hx,hy,r,n=9): return [(sx*(hx-r)+r*math.cos(a),sy*(hy-r)+r*math.sin(a)) for sx,sy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for a in np.radians(np.linspace(a0,a0+90,n))]
def tub(name,c,hx,hy,h,m,loc,taper=.88,r=.75,th=.05):
    """thin rounded plastic box with a rolled rim"""
    rings=[(taper,0,0),(taper+.01,0,.05)]+[(taper+(1-taper)*k,0,h*k) for k in(.3,.65,1.)]+[(1.,.05,h+.02),(1.,.05,h-.05)]; v=[]; f=[]
    for k,e,z in rings: v+=[(x,y,z) for x,y in rrect(hx*k+e,hy*k+e,r)]
    n=36; f=grid_faces(len(rings),n); f.append(tuple(range(n))[::-1]); o=mesh(name,v,f,m,c); o.location=loc; s=o.modifiers.new('Wall','SOLIDIFY'); s.thickness=th; s.offset=1; return o
def water_surface(name,c,hx,hy,r,m,loc,keys):
    """grid clipped to the tub; ripples come from geometry nodes, 'keys' = [(frame, choppiness)]"""
    n=70; v=[];ix={};f=[]
    for i in range(n):
        for j in range(n):
            x,y=(i/(n-1)*2-1),(j/(n-1)*2-1); X,Y=x*hx,y*hy; cx,cy=max(0,abs(X)-(hx-r)),max(0,abs(Y)-(hy-r)); d=math.hypot(cx,cy)
            if d>r: k=r/d; X=math.copysign(hx-r+cx*k,X); Y=math.copysign(hy-r+cy*k,Y)
            v.append((X,Y,0))
    o=mesh(name,v,grid_faces(n,n,False),m,c); o.location=loc
    g,i,out=group(name+' ripples'); L=g.links.new; sp=node(g,'GeometryNodeSetPosition'); L(i.outputs[0],sp.inputs[0]); L(sp.outputs[0],out.inputs[0]); tm=node(g,'GeometryNodeInputSceneTime').outputs['Seconds']; A=node(g,'ShaderNodeValue'); A.name='Chop'
    no=node(g,'ShaderNodeTexNoise',noise_dimensions='4D'); no.inputs['Scale'].default_value=1.5; no.inputs['Detail'].default_value=2.; L(fmath(g,'MULTIPLY',tm,5.),no.inputs['W']); x=node(g,'ShaderNodeVectorMath',operation='LENGTH'); L(node(g,'GeometryNodeInputPosition').outputs[0],x.inputs[0]); rr=x.outputs['Value']
    wv=fmath(g,'SINE',fmath(g,'SUBTRACT',fmath(g,'MULTIPLY',rr,7.),fmath(g,'MULTIPLY',tm,26.)),0.); h=fmath(g,'MULTIPLY',A.outputs[0],fmath(g,'ADD',fmath(g,'MULTIPLY',fmath(g,'SUBTRACT',no.outputs[0],.5),.42),fmath(g,'MULTIPLY',wv,.030))); cx=node(g,'ShaderNodeCombineXYZ'); L(h,cx.inputs[2]); L(cx.outputs[0],sp.inputs['Offset'])
    for fr,a in keys: A.outputs[0].default_value=a; A.outputs[0].keyframe_insert('default_value',frame=fr)
    o.modifiers.new('Ripples','NODES').node_group=g; return o
def splash(name,c,m,drops,floor_z):
    """drops: list of (frame, p0, v0, size, box) - flight solved here, played back by geometry nodes, so scrubbing and rendering never need a bake"""
    G_=178.; P0=[];V0=[];B=[];TL=[];SZ=[];ST=[]
    for fr,p,v,s,(bx,by,hx,hy,h,wz) in drops:
        ins=lambda x,y,k=1.: abs(x-bx)<hx*k and abs(y-by)<hy*k; tl=None; stay=0
        for t in np.arange(.02,1.2,.008):
            q=p+v*t-V(0,0,.5*G_*t*t)
            if ins(*q[:2]):
                if q[2]<wz and v[2]-G_*t<0: tl=t; break
            else:
                q_=p+v*(t-.008)-V(0,0,.5*G_*(t-.008)**2)
                if ins(*q_[:2]) and q[2]<h: tl=t; break
                if q[2]<floor_z: tl=t; stay=1; break
        P0.append(p);V0.append(v);B.append(fr/FPS);TL.append(tl or 1.2);SZ.append(s);ST.append(stay)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in P0],[],[]); me.materials.append(m)
    for k,a in(('v0',V0),): me.attributes.new(k,'FLOAT_VECTOR','POINT').data.foreach_set('vector',np.asarray(a,np.float32).ravel())
    for k,a in(('birth',B),('tl',TL),('sz',SZ),('stay',ST)): me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',np.asarray(a,np.float32))
    o=bpy.data.objects.new(name,me); c.objects.link(o); g,i,out=group(name); L=g.links.new; tm=node(g,'GeometryNodeInputSceneTime').outputs['Seconds']; age=fmath(g,'SUBTRACT',tm,named(g,'birth','FLOAT')); tl_=named(g,'tl','FLOAT'); a_=fmath(g,'MINIMUM',age,tl_); landed=fmath(g,'GREATER_THAN',age,tl_)
    dead=fmath(g,'MAXIMUM',fmath(g,'LESS_THAN',age,0.),fmath(g,'MULTIPLY',landed,fmath(g,'SUBTRACT',1.,named(g,'stay','FLOAT')))); de=node(g,'GeometryNodeDeleteGeometry',domain='POINT'); L(i.outputs[0],de.inputs[0]); L(dead,de.inputs[1])
    gv=node(g,'ShaderNodeCombineXYZ'); L(fmath(g,'MULTIPLY',fmath(g,'MULTIPLY',a_,a_),-.5*G_),gv.inputs[2]); off=vmath(g,'ADD',vmath(g,'SCALE',named(g,'v0'),scale=a_),gv.outputs[0]); sp=node(g,'GeometryNodeSetPosition'); L(de.outputs[0],sp.inputs[0]); L(off,sp.inputs['Offset'])
    ic=node(g,'GeometryNodeMeshIcoSphere'); ic.inputs['Radius'].default_value=1.; ic.inputs['Subdivisions'].default_value=2; ssn=node(g,'GeometryNodeSetShadeSmooth'); L(ic.outputs[0],ssn.inputs[0]); mt=node(g,'GeometryNodeSetMaterial'); L(ssn.outputs[0],mt.inputs[0]); mt.inputs['Material'].default_value=m; io=node(g,'GeometryNodeInstanceOnPoints'); L(sp.outputs[0],io.inputs['Points']); L(mt.outputs[0],io.inputs['Instance'])
    s_=named(g,'sz','FLOAT'); fl=fmath(g,'MULTIPLY',s_,fmath(g,'ADD',1.,fmath(g,'MULTIPLY',landed,.9))); fz=fmath(g,'MULTIPLY',s_,fmath(g,'SUBTRACT',1.,fmath(g,'MULTIPLY',landed,.6))); sc_=node(g,'ShaderNodeCombineXYZ'); L(fl,sc_.inputs[0]); L(fl,sc_.inputs[1]); L(fz,sc_.inputs[2]); L(sc_.outputs[0],io.inputs['Scale']); L(io.outputs[0],out.inputs[0]); o.modifiers.new('Splash','NODES').node_group=g; return o
