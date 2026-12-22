"""Small position-based cloth for the tissue scene: solved once at build time, stored as absolute shape keys (no bake needed)."""
from scenes import *
from actions import BEAK
def bird_track(s,ao,f1):
    """beak tip, head and body centre of one bird for every frame of a scene (world space)"""
    hid=[o for o in bpy.data.objects if o.type in('MESH','CURVES') and not o.hide_viewport]; old=bpy.context.window.scene; bpy.context.window.scene=s
    for o in hid: o.hide_viewport=True
    pb=ao.pose.bones; R=ao.data.bones['head'].matrix_local.inverted(); B=ao.data.bones['body'].matrix_local.inverted(); out=[]
    for f in range(f1+1):
        s.frame_set(f); H=ao.matrix_world@pb['head'].matrix@R; C=ao.matrix_world@pb['body'].matrix@B; out.append([list(H@Vector(BEAK+[0,.07,.0])),list(H@Vector((0,-.36,1.98))),list(C@Vector((0,.0,1.12))),list(C@Vector((0,-.25,1.30)))])
    for o in hid: o.hide_viewport=False
    bpy.context.window.scene=old; return np.array(out)
def tissue(name,c,m,tr,grab,tip0,W=3.0,L=3.3,n=27,hole=(0,0,.5),foot=(2.5,1.4),table=-1.7,seed=4,sub=9):
    """tr: bird_track(); grab: frame at which the beak closes on tip0. Box top is z=0, the hole is a circle."""
    rng=np.random.default_rng(seed); u,s_=np.meshgrid(np.linspace(-W/2,W/2,n),np.linspace(0,L,n)); u,s_=u.ravel(),s_.ravel(); tip0=np.array(tip0,float); hc=np.array([hole[0],hole[1]])
    up=tip0[2]; k=np.clip(s_/up,0,1); wid=.42*(1-k)+.27*k; z=np.where(s_<up,up-s_,-.18-.16*np.abs((s_-up)*2.2%2-1)); ph=u/W*2*math.pi*2.5
    x=np.zeros((n*n,3)); cx=np.where(s_<up,tip0[0]*(1-k)+hc[0]*k,hc[0]); x[:,0]=cx+.17*np.sin(ph)*(.4+k)+.25*(np.abs((s_-up)*1.1%2-1)-.5)*(s_>up); x[:,1]=tip0[1]*(1-k)+hc[1]*k+u*wid; x[:,2]=z; x+=rng.normal(0,.012,x.shape)
    ix=np.arange(n*n).reshape(n,n); a,b=W/(n-1),L/(n-1); G=[]
    def add(p,q,r,kc):      # split in two so no particle is touched twice in one batch
        for par in(0,1): G.append((p[par::2],q[par::2],r,kc))
    for par in(0,1):
        p,q=ix[:,par:-1:2].ravel(),ix[:,par+1::2].ravel(); G.append((p,q,a,.25)); p,q=ix[par:-1:2].ravel(),ix[par+1::2].ravel(); G.append((p,q,b,.25))
        for r_,(P,Q) in enumerate(((ix[par:-1:2,:-1],ix[par+1::2,1:]),(ix[par:-1:2,1:],ix[par+1::2,:-1]))): G.append((P.ravel(),Q.ravel(),math.hypot(a,b),.12))
    for off in(0,1,2,3):
        q=[i for i in range(n-2) if i%4==off]; G.append((ix[:,q].ravel(),ix[:,[i+2 for i in q]].ravel(),2*a,.05)); G.append((ix[q].ravel(),ix[[i+2 for i in q]].ravel(),2*b,.05))
    pin=[ix[0,n//2-1],ix[0,n//2],ix[0,n//2+1],ix[1,n//2]]; inv=np.ones(n*n); inv[pin]=0; off0=np.array([[0,-.05,0],[0,0,0],[0,.05,0],[0,0,-.06]]); out=np.zeros(n*n,bool)|(x[:,2]>0); v=np.zeros_like(x); dt=1/FPS/sub; F=grid_faces(n,n,False); tri=np.array([t for q in F for t in((q[0],q[1],q[2]),(q[0],q[2],q[3]))]); frames=[]; end=len(tr)-1
    hold=lambda t: tip0 if t<=grab else (lambda i,w: tr[i,0]*(1-w)+tr[min(end,i+1),0]*w)(min(end,int(t)),t-int(t))
    for f in range(-24,end+1):
        for k_ in range(sub):
            t=f-1+(k_+1)/sub; T=hold(t); x0=x.copy()
            v[:,2]-=60*dt; e1,e2=x[tri[:,1]]-x[tri[:,0]],x[tri[:,2]]-x[tri[:,0]]; nn=np.cross(e1,e2); ar=np.linalg.norm(nn,axis=1)+1e-9; nn/=ar[:,None]; vt=v[tri].mean(1); dv=-(vt*nn).sum(1)[:,None]*nn; acc=np.zeros_like(v); cnt=np.zeros(n*n)
            for q in range(3): np.add.at(acc,tri[:,q],dv); np.add.at(cnt,tri[:,q],1)
            v+=acc/np.maximum(cnt,1)[:,None]*min(.9,9*dt*6); v*=1-1.2*dt; x=x+v*dt*inv[:,None]; x[pin]=T+off0
            C=tr[max(0,min(end,int(round(t))))]
            for it in range(7):
                for p,q,r,kc in G:
                    d=x[q]-x[p]; l=np.linalg.norm(d,axis=1)+1e-9; w=inv[p]+inv[q]; g=(l-r)/l*np.where(l>r,1.,kc)/np.maximum(w,1e-9)*(w>0); d*=g[:,None]; x[p]+=d*inv[p][:,None]; x[q]-=d*inv[q][:,None]
                # box lid with a hole, box sides, table
                rr=x[:,:2]-hc; dist=np.linalg.norm(rr,axis=1)+1e-9; ho=dist<hole[2]; infoot=(np.abs(x[:,0])<foot[0])&(np.abs(x[:,1])<foot[1]); out|=(x[:,2]>.0)&ho
                i=~out&~ho; x[i,2]=np.minimum(x[i,2],-.05); i=~out; x[i,2]=np.maximum(x[i,2],-.75); x[i,0]=np.clip(x[i,0],hc[0]-1.1,hc[0]+1.1); x[i,1]=np.clip(x[i,1],hc[1]-1.1,hc[1]+1.1); i=~out&(x[:,2]>-.05)&(dist>hole[2]-.04); x[i,:2]=hc+rr[i]/dist[i,None]*(hole[2]-.04)
                i=out&infoot&(x[:,2]<.03)&(x[:,2]>-.5); x[i,2]=.03; x[i,:2]=x0[i,:2]+(x[i,:2]-x0[i,:2])*.6
                i=out&(x[:,2]<table+.03); x[i,2]=table+.03; x[i,:2]=x0[i,:2]+(x[i,:2]-x0[i,:2])*.5
                for cc,r in((C[2],.74),(C[3],.72),(C[1],.40)):
                    d=x-cc; l=np.linalg.norm(d,axis=1)+1e-9; i=(l<r)&(inv>0); x[i]=cc+d[i]/l[i,None]*r
            x[pin]=T+off0; v=(x-x0)/dt; sp=np.linalg.norm(v,axis=1); v*=np.minimum(1,70/np.maximum(sp,1e-6))[:,None]
        if f>=0: frames.append(x.copy())
    o=mesh(name,frames[0],F,m,c); o.shape_key_add(name='Basis',from_mix=False); K=o.data.shape_keys; K.use_relative=False; K.key_blocks[0].interpolation='KEY_LINEAR'
    for i,q in enumerate(frames[1:],1): kb=o.shape_key_add(name=f'{i}',from_mix=False); kb.interpolation='KEY_LINEAR'; kb.data.foreach_set('co',q.astype(np.float32).ravel())
    fr=[kb.frame for kb in K.key_blocks]; act=bpy.data.actions.new('衛生紙'); cb,sl=channelbag(act,'KEY','Key'); fcurve(cb,'eval_time',0,list(range(len(frames))),fr,'LINEAR'); K.animation_data_create().action=act; K.animation_data.action_slot=sl
    md=o.modifiers.new('Smooth','SUBSURF'); md.levels=1; md.render_levels=2; return o
