"""Java sparrow geometry in a neutral rest pose, returned as arrays (no Blender objects)."""
import time
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from common import *
def weld(v,f,d=.0075):
    """merge the sliver vertices marching cubes leaves behind"""
    p=np.arange(len(v))
    for a,b in cKDTree(v).query_pairs(d):
        while p[a]!=a: a=p[a]
        while p[b]!=b: b=p[b]
        if a!=b: p[max(a,b)]=min(a,b)
    for i in range(len(p)):
        while p[i]!=p[p[i]]: p[i]=p[p[i]]
    f=p[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; _,k=np.unique(np.sort(f,1),axis=0,return_index=True); f=f[np.sort(k)]; u,inv=np.unique(f,return_inverse=True); return v[u],inv.reshape(-1,3)
REST_C=V(0,.06,1.12); REST_PITCH=36.; REST_H=REST_C+V(0,-.42,.92)
def bird(cfg,DENS,rng):
    g=cfg['grey']; name=cfg['name']; t0=time.time(); out={}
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
    E0=toloc([cfg['eye']],.30)[0]; pl0=toloc(cfg['cpoly'],.27) if g else None
    # ===== everything above is head-local; from here on use the neutral, symmetric rest pose (facing -Y, feet on z=0)
    F=V(0,-1,0); Lt=V(1,0,0); Bk=-F; TB=Bk; C=REST_C; pit=math.radians(REST_PITCH); A=F*math.cos(pit)+Zv*math.sin(pit); N2=nz(np.cross(Lt,A)); N2=N2*np.sign(N2[2])
    H=REST_H; hd=F; hs=Lt; hu=Zv
    tailbase=C+TB*.86-Zv*.30; Tdir=nz(TB*.93-Zv*cfg['tdrop'])
    wings=[]
    for sd in(1,-1):
        sh=C+F*.30+Lt*sd*.565+Zv*.10; tp=tailbase+Tdir*.35+Lt*sd*.13+Zv*.12
        ax=nz(tp-sh); o=nz(Lt*sd+Zv*.15-ax*(Lt*sd@ax)); up=np.cross(ax,o); up*=np.sign(up[2]); wings.append((sd,sh,tp,ax,o,up))
    def sdf(p):
        d=ell(p,C,[A,Lt,N2],R)
        d=smin(d,ell(p,C+F*cfg['bf']+Zv*cfg['bz'],[F,Lt,Zv],cfg['br']),.25)
        d=smin(d,cone(p,C+Bk*.35-Zv*.12,tailbase+Tdir*.12,.45,.13),.22)
        for sd,sh,tp,ax,o,up in wings:
            d=smin(d,ell(p,sh+ax*.62-o*.05,[ax,o,up],(.80,.10,.34)),.14)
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
    v,f=weld(v,f)
    # eyes
    U=.00317; af,ar_,bo=[k*U for k in cfg['eo']]; gf,gr,bi_=[k*U for k in cfg['ei']]; pk_=cfg['epoint']; tl=cfg['etilt']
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
        pl=pl0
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
        vent=ss(.35,-.25,n[:,2])*ss(.45,.8,up@Bk)*ss(-.1,-.35,p[:,2]-C[2]); c=c*(1-vent[:,None])+V(.82,.81,.78)*vent[:,None]
        back=ss(-.05,.45,up@Bk)*ss(-.05,.25,p[:,2]-C[2]); c=c*(1-.55*back[:,None])+V(.20,.22,.24)*.55*back[:,None]
        rump=.8*ss(.68,.95,up@Bk)*ss(.0,.45,n[:,2]); c=c*(1-rump[:,None])+V(.035,.035,.038)*rump[:,None]
        for sd,sh,tp,ax,o,u2 in wings:
            r=p-sh; w=ss(.42,.30,np.abs(r@u2))*ss(0,.12,r@ax)*ss(-.22,-.08,r@o); c=c*(1-w[:,None])+V(.42,.43,.43)*w[:,None]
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
    nrm=grad(v); sock=sum(ss(.86,.70,er(v,i_)) for i_ in(0,1)); skv=v-nrm*(.002+.05*sock)[:,None]; skf=f[:,::-1]; e1=skv[skf[:,1]]-skv[skf[:,0]]; e2=skv[skf[:,2]]-skv[skf[:,0]]
    if (np.cross(e1,e2)*nrm[skf[:,0]]).sum(1).mean()<0: skf=skf[:,::-1]
    e1=skv[skf[:,1]]-skv[skf[:,0]]; e2=skv[skf[:,2]]-skv[skf[:,0]]; skf=skf[(np.cross(e1,e2)*nrm[skf[:,0]]).sum(1)>0]
    skc=colour(v,nrm); okv=np.where(sock<.01)[0]; vtree=cKDTree(skv[okv])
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
    fv0=okv[vtree.query(c0)[1]]; fv1=okv[vtree.query(c0+t*.085)[1]]; same=fv1==fv0; fv1[same]=okv[vtree.query(c0[same]+t[same]*.14)[1]]; fi=np.repeat(np.arange(NF),nb); m=len(fi); u0=rng.random(m)**.8*.78; sg=rng.choice([-1,1],m); pw=rng.uniform(.75,1.05,m)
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
    good=~bad; out['barbs']=dict(pts=pts[good].astype(np.float32),snrm=nn[good][:,2].astype(np.float32),col=cc[good][:,2].astype(np.float32),v0=fv0[fi[good]],v1=fv1[fi[good]])
    out['skin']=dict(v=skv,f=skf,c=skc,n=nrm)
    # ---------- flight feathers
    # every feather has a folded shape (hugging the body) and a spread shape; its bone carries the rigid part
    Bb=-A; Wg=[]          # Bb: tailward along the body axis
    def hugv(vs,lift,s,hug=1.):
        for _ in range(3):
            dd=sdf(vs)-lift*(.1+.9*ss(0,.45,s))-.012*s; g0=grad(vs); w=np.where(dd<0,1,hug*ss(1.,.45,s)); vs=vs-g0*(dd*w)[:,None]
        return vs
    def frame(o_,y,z): y=nz(y); z=nz(z-y*(z@y)); x=np.cross(y,z); M=np.eye(4); M[:3,0]=x; M[:3,1]=y; M[:3,2]=z; M[:3,3]=o_; return M
    def vane(a,b,up,hwid,colr,lift=0.,hug=1.,tipround=.16,asym=.0,camber=.12,spread=None):
        nl,nw=16,7; d=b-a; LL=np.linalg.norm(d); d=d/LL; sdv=nz(np.cross(up,d)); vs=[];uvs=[];cs=[];sp=[]
        if spread is not None: As,Ds,Us,Ls,hs_,curl=spread; Xs=nz(np.cross(Us,Ds))
        for i in range(nl):
            s=(i/(nl-1)); s=1-(1-s)**1.25; pr=min(1,(s/.18+.15)**.6)*(1 if s<1-tipround else math.sqrt(max(0,1-((s-1+tipround)/tipround)**2))+.02)
            for j in range(nw):
                x=j/(nw-1)*2-1; w=x*(1+asym*x)*pr; vs.append(a+d*LL*s+sdv*w*hwid-up*camber*hwid*x*x)
                if spread is not None: sp.append(As+Ds*Ls*s+Xs*w*hs_-Us*(camber*hs_*x*x+curl*Ls*s*s))
                uvs.append((s*LL*.9-abs(x)*.12, x*.03)); sh=1.22 if j==nw//2 else (1.0-.12*abs(x)**6); cs.append(np.array(colr)*sh)
        vs=np.array(vs); s=np.repeat(1-(1-np.linspace(0,1,nl))**1.25,nw)
        if hug is not None: vs=hugv(vs,lift,s,hug)
        return dict(v=vs,f=grid_faces(nl,nw,False),c=np.array(cs),u=np.array(uvs),sp=np.array(sp) if sp else None)
    pc=V(.17,.19,.21) if g else V(.88,.865,.81); dkc=V(.055,.056,.06) if g else V(.84,.83,.79); cv=V(.27,.30,.32) if g else V(.90,.88,.82); uc=V(.55,.56,.56) if g else V(.90,.88,.83)
    out['wing']={}; bones={}; spreadM={}
    for sd,sh,tp,ax,o,u2 in wings:
        S='L' if sd>0 else 'R'; O=Lt*sd; ps=[]      # ps: (piece, bone)
        surf=lambda q,l: snap(q[None])[0]+grad(q[None])[0]*l
        Sf=surf(sh+ax*.10+u2*.14,-.03); Ef=surf(sh+ax*.42-u2*.02,-.02); Wf=surf(sh+ax*.04-u2*.12,-.02); Tf=surf(sh+ax*.32-u2*.16,-.02)
        Es=Sf+.34*nz(O*.82+Bb*.50+N2*.06); Ws=Es+.40*nz(O*.86-Bb*.52); Ts=Ws+.28*nz(O*.97+Bb*.22)
        bones[f'wing_root.{S}']=(frame(Sf,A,N2),.25,'body')
        for nm,(a0,b0),(a1,b1),pa in((f'arm_upper.{S}',(Sf,Ef),(Sf,Es),f'wing_root.{S}'),(f'arm_fore.{S}',(Ef,Wf),(Es,Ws),f'arm_upper.{S}'),(f'arm_hand.{S}',(Wf,Tf),(Ws,Ts),f'arm_fore.{S}')):
            bones[nm]=(frame(a0,b0-a0,o),float(np.linalg.norm(b0-a0)),pa); spreadM[nm]=frame(a1,b1-a1,N2)
        def dirn(deg): a=math.radians(deg); return O*math.cos(a)+Bb*math.sin(a)
        def fth(k,a,b,hw,cl,lift,asym,As,deg,Ls,hs_,upo,pa,curl=.05,tr=.16):
            D=dirn(deg); As=As+N2*upo; p=vane(a,b,o,hw,cl,lift,asym=asym,spread=(As,D,N2,Ls,hs_,curl),tipround=tr); bn=f'feather_{k:02d}.{S}'
            bones[bn]=(frame(a,b-a,o),.22,pa); spreadM[bn]=frame(As,D,N2); ps.append((p,bn)); return bn
        plen=[1.02,1.10,1.13,1.12,1.08,1.02,.96,.91,.87]; fb=[]
        for i in range(9):      # primaries, outermost first (bottom of the folded stack)
            q=i/8; fb.append(fth(i,sh+ax*(.66-.12*q)+u2*(-.14+.13*q)+o*.1,tp+ax*(.27-.055*i)+u2*(-.03+.02*i)+o*.02,.060,pc*(.72+.3*q),.010+.0022*i,.15*sd,Ts+(Ws-Ts)*q*.96,7+70*q,plen[i],.070+.012*q,.0035*i,f'arm_hand.{S}'))
        for i in range(9):      # secondaries
            q=i/8; fb.append(fth(9+i,sh+ax*(.40-.022*i)+u2*(-.20+.046*i)+o*.1,sh+ax*(1.14-.027*i)+u2*(-.10+.035*i)+o*.04,.070,pc*(.95+.12*q),.030+.0018*i,.10*sd,Ws+(Es-Ws)*(q*.97),80+20*q,.84-.06*q,.088,.032+.002*i,f'arm_fore.{S}',tr=.22))
        for i in range(3):      # tertials
            q=i/2; fb.append(fth(18+i,sh+ax*(.24-.03*i)+u2*(.13+.03*i)+o*.1,sh+ax*(.92-.06*i)+u2*(.16+.02*i)+o*.05,.075,pc*1.1,.047+.002*i,0.,Es+(Sf-Es)*(.12+.36*q),101+3*q,.74-.08*q,.10,.052+.003*i,f'arm_upper.{S}',tr=.28))
        path=[Ts+O*.10,Ts,Ws,Es,Sf]; seg=[0,.10,.36,.72,1.]
        def along(q): k=min(max(np.searchsorted(seg,q,side='right')-1,0),3); return path[k]+(path[k+1]-path[k])*((q-seg[k])/(seg[k+1]-seg[k]))
        def abone(q): return f'arm_hand.{S}' if q<.36 else (f'arm_fore.{S}' if q<.74 else f'arm_upper.{S}')
        def adeg(q): return float(np.interp(q,[0,.1,.36,.72,1],[14,28,72,96,104]))
        # coverts: three overlapping rows above, one below
        for row,(a0,ln,nr,hwv,lf,sl,fwd,shw) in enumerate([(.30,.40,15,.050,.046,.40,-.02,.062),(.17,.30,16,.044,.052,.30,.03,.056),(.10,.22,17,.040,.050,.22,.085,.050)]):
            for i in range(nr):
                q=i/(nr-1); z=-.27+.50*q; st_=a0+.16*math.sin(q*math.pi); qs=.03+.90*q; dg=adeg(qs); As=along(qs)-Bb*fwd*(1 if qs>.15 else qs/.15)+N2*(.040+.014*row+.0008*i)
                if .40<qs<.98: As=As-Bb*.10*math.sin((qs-.40)/.58*math.pi)*(row/2)      # propatagium: skin web ahead of the elbow
                p=vane(sh+ax*st_+u2*z+o*.1,sh+ax*(st_+ln)+u2*(z*.86)+o*.08,o,hwv,cv*(.97+.05*rng.random()),lf+.0007*i,tipround=.32,spread=(As,dirn(dg),N2,sl*(1 if qs>.12 else .8),shw,.10)); ps.append((p,abone(qs)))
        for i in range(15):
            q=i/14; z=-.22+.36*q; qs=.05+.90*q; As=along(qs)-N2*(.018)-Bb*.02
            p=vane(sh+ax*.20+u2*z+o*.1,sh+ax*.52+u2*z*.9+o*.08,o,.040,uc,.006,tipround=.35,spread=(As,dirn(adeg(qs)),N2,.42,.062,-.02)); ps.append((p,abone(qs)))
        # fleshy leading edge (airfoil), flattened under the coverts when folded
        nc,nr=30,14; vs=[];sp=[];cb=[]
        for i in range(nc):
            q=i/(nc-1)*1.12; qq=min(q,1.); base=along(qq) if q<=1 else Sf-O*(q-1)*1.6; web=.13*math.sin(min(max((qq-.40)/.60,0),1)*math.pi)
            ch=float(np.interp(q,[0,.08,.36,.72,1.12],[.02,.12,.24,.30,.34])); th=float(np.interp(q,[0,.1,.36,.72,1.12],[.006,.020,.034,.055,.085])); le=base-Bb*(.045+web)
            for j in range(nr):
                a=2*math.pi*j/nr; cx=(1-math.cos(a))/2; prof=math.sin(a)*(cx+.02)**.35*(1-cx)**.5*1.5
                sp.append(le+Bb*(ch+web)*cx+N2*(th*prof+.012)); vs.append(sh+ax*(.10+.34*cx+.04*math.sin(q*3))+u2*(-.22+.36*qq)+o*.1); cb.append(abone(qq))
        vs=np.array(vs); vs=hugv(vs,.004,np.ones(len(vs))*.3); fs=[(i*nr+j,i*nr+(j+1)%nr,(i+1)*nr+(j+1)%nr,(i+1)*nr+j) for i in range(nc-1) for j in range(nr)]+[tuple(range(nr)),tuple((nc-1)*nr+j for j in range(nr))[::-1]]
        lepatch=dict(v=vs,f=fs,c=np.broadcast_to(cv*.98,vs.shape),u=np.zeros((len(vs),2)),sp=np.array(sp))
        ps.append((lepatch,cb)); out['wing'][S]=ps
    # tail
    tl_=[]; side=Lt; upt=nz(np.cross(side,Tdir)); upt=upt*np.sign(upt[2]); fanM={}
    bones['tail']=(frame(tailbase-Tdir*.12,Tdir,upt),.4,'body')
    for i in range(12):
        q=(i-5.5)/5.5; ta=tailbase+Tdir*-.05+side*q*.07+Zv*.03; tb=tailbase+Tdir*(cfg['tail']-.10*abs(q))+side*q*.17+Zv*.01; upo=upt*(-.01+.045*(1-abs(q))**.8)
        p=vane(ta+upo,tb+upo,upt,.074,dkc*(1+.15*rng.random()),hug=None,tipround=.2); bn=f'tailfeather_{i:02d}'; bones[bn]=(frame(ta+upo,tb-ta,upt),.3,'tail')
        an=math.radians(24*abs(q)**1.1*np.sign(q)); d0=nz(tb-ta); d1=d0*math.cos(an)+nz(side-d0*(side@d0))*math.sin(an); fanM[bn]=frame(ta+upo,d1,upt); tl_.append((p,bn))
    out['tail']=tl_; out['bones']=bones; out['spreadM']=spreadM; out['fanM']=fanM
    # ---------- eyes
    ea=Acc(); ra=Acc(); blk=[]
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
        ea.add(np.vstack(vs),grid_faces(len(rh),NS),np.vstack(cs)); epx=np.concatenate([xi*q_ for q_ in rh]); epz=np.concatenate([zi*q_ for q_ in rh]); epy=np.concatenate([eye_y(np.full(NS,q_),ph) for q_ in rh]); etree=cKDTree(np.c_[epx,epz]); erho=np.repeat(rh,NS)
        # eyelid: outer edge flush with the head, inner edge resting on the eyeball
        vs=[];cs=[]; rows=[0,.06,.14,.24,.35,.47,.59,.70,.80,.88,.95,1.,1.06]
        for v_ in rows:
            x=xo+(xi-xo)*v_; z=zo+(zi-zo)*v_; ys=side_y(E0[0]+x,E0[1]+z,s_); yb=eye_y(np.full(NS,1.+max(0,v_-1)),ph); k=float(ss(.10,1.,v_)); vv=min(v_,1.)
            fold=.0007*np.sin(ph*37+2*np.sin(ph*5))*math.sin(math.pi*vv)+.0006*np.sin(ph*61+v_*9)*math.sin(math.pi*vv)
            y=ys*(1-k)+(yb+.0015)*k+.0105*math.sin(math.pi*vv**.9)**.8-.007*(1-float(ss(0,.14,v_)))+fold-(.010 if v_>1 else 0)
            vs.append(W(x,z,y)); d_=float(ss(.74,1.,v_)); o_=float(ss(.22,0,v_)); c=V(.45,.056,.068)*(1-d_)+V(.055,.010,.018)*d_; c=c*(1-.35*o_)+V(.40,.11,.13)*.35*o_
            cs.append(np.tile(c,(NS,1))*(1+.10*np.sin(ph*23+v_*11))[:,None])
        for v_,vr in zip(rows,vs):      # closed-lid target for blinking
            vb=v_/.74*.94 if v_<.74 else .94+(min(v_,1.)-.74)/.26*.06; zl=-.12*bi_-.10*bi_*(1-(xi/max(gf,gr))**2); xb=xo+(xi*.97-xo)*vb; zb=zo+(zl-zo)*vb
            dd_,ii_=etree.query(np.c_[xb,zb],k=4); ww=1/(dd_+1e-5); ey_=(epy[ii_]*ww).sum(1)/ww.sum(1); ins=erho[ii_[:,0]]<1.12; sy=side_y(E0[0]+xb,E0[1]+zb,s_)
            yb=np.where(ins,np.maximum(ey_+.0085,0),sy+.004); yb=yb-(.012 if v_>1 else 0)
            if v_<.05: xb,zb=xo,zo; blk.append(np.zeros((NS,3)))
            else: blk.append(W(xb,zb,yb)-vr)
        ra.add(np.vstack(vs),grid_faces(len(rows),NS),np.vstack(cs))
    out['eyes']=ea; out['lids']=(ra,np.vstack(blk))
    # ---------- beak: two mandibles in head-local space (x fwd, y side, z up)
    ba=Acc(); tipx=loc[-1,0]; tipz=float(zmid(tipx)); nl,nr=110,96; X0=float(ll[:,0].min())-.07; XT=float(BL(.25))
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
        ba.add(wv,f_,np.array(cs)); nup=ba.n if not lower else nup
    out['beak']=(ba,nup)
    out['hinge']=(X0+.02,float(zmid(X0)))
    # ---------- legs: feathered shin + scaled tarsus + three-jointed toes, standing on z=0
    la=Acc(); lw=[]; pk=V(.70,.335,.30); rd=V(.66,.235,.215); shinc=V(.66,.63,.60) if g else V(.93,.90,.83); out['shin']={}
    for sd in(1,-1):
        S='L' if sd>0 else 'R'; Kn=V(.25*sd,-.05,.76); Hk=V(.27*sd,.15,.42); Ft=V(.27*sd,-.03,.055); up=V(0,0,1)
        bones[f'shin.{S}']=(frame(Kn,Hk-Kn,-F),float(np.linalg.norm(Hk-Kn)),'body'); bones[f'tarsus.{S}']=(frame(Hk,Ft-Hk,-F),float(np.linalg.norm(Ft-Hk)),f'shin.{S}')
        bones[f'foot.{S}']=(frame(Ft,F,Zv),.12,f'tarsus.{S}'); bones[f'foot_ctrl.{S}']=(frame(Ft,F,Zv),.30,'root'); bones[f'hock_pole.{S}']=(frame(Hk+V(0,1.,.1),Bk,Zv),.15,'body')
        # tarsus
        n0=la.n; s=np.linspace(0,1,60); pth=Hk+(Ft-Hk)*s[:,None]*1.0+V(0,.015,0)*np.sin(s*math.pi)[:,None]; pth=np.vstack([Hk+(Kn-Hk)*.12,pth]); s=np.concatenate([[-.05],s])
        ring=np.abs(np.sin(s*math.pi*9))**.5; r_=(.037+.012*np.exp(-((s-.95)/.05)**2)+.010*np.exp(-((s)/.06)**2))
        tube(la,pth,r_,[pk*(.9+.1*y) for y in ring],14,scute=.10*ring); lw.append([(np.arange(n0,la.n),f'tarsus.{S}',np.ones(la.n-n0))])
        for k,(deg,Lt_) in enumerate([(-24,.45),(0,.62),(24,.47),(180,.38)]):
            a=math.radians(deg*sd if k<3 else 180); dr=V(math.sin(a),-math.cos(a),0); n0=la.n; cl=.20
            m_=46; s=np.linspace(0,1,m_); x=s*Lt_*(1-cl); z=.037+.022*np.exp(-(s/.18)**2)-.006*s; path=V(Ft[0],Ft[1],0)+dr*x[:,None]+Zv*z[:,None]
            jn=sum(np.exp(-((s-j)/.055)**2) for j in((.36,.68,.97) if k==1 else(.45,.93))); ring=np.abs(np.sin(s*math.pi*(14 if k==1 else 10)))**.5
            tube(la,path,(.036-.009*s)*(1+.20*jn),[(pk*(1-.35*j_)+rd*.35*j_)*(.80+.20*g_) for j_,g_ in zip(np.clip(jn,0,1),ring)],12,scute=.13*ring)
            s=np.linspace(0,1,12); cp=path[-2]+dr*(s*Lt_*cl)[:,None]+Zv*(.016*np.sin(s*math.pi*.9)-.026*s**2)[:,None]
            tube(la,cp,.0165*(1-s)**.6+.0022,[V(.72,.36,.31)*(1-x)+V(.80,.56,.44)*x for x in s],10)
            vs=np.vstack(la.v)[n0:]; x=(vs-Ft)@dr/Lt_; j1,j2=.34,.66; w1=ss(j1-.06,j1+.06,x); w2=ss(j2-.06,j2+.06,x); idx=np.arange(n0,la.n); base=ss(-.02,.10,x)
            nm=[f'toe{k+1}_{c}.{S}' for c in 'abc']; lw.append([(idx,f'foot.{S}',1-base),(idx,nm[0],base*(1-w1)),(idx,nm[1],w1*(1-w2)),(idx,nm[2],w2)])
            for c,(x0,x1) in enumerate(((.05,j1),(j1,j2),(j2,1.))):
                h0=V(Ft[0],Ft[1],.037)+dr*x0*Lt_; bones[nm[c]]=(frame(h0,dr,Zv),(x1-x0)*Lt_,f'foot.{S}' if c==0 else nm[c-1])
        # drumstick: cone covered with short barbs
        ax_=nz(Hk-Kn); sx_=nz(np.cross(ax_,V(0,1,0))); sy_=np.cross(ax_,sx_); LL=np.linalg.norm(Hk-Kn); rr=lambda s:.165*(1-s)**.9+.046+.02*np.sin(np.clip(s,0,1)*math.pi)
        s=np.linspace(0,1.04,16); an=np.linspace(0,2*math.pi,18,endpoint=False); pt=lambda s,a,l:Kn+ax_*(s*LL)[...,None]+(sx_*np.cos(a)[...,None]+sy_*np.sin(a)[...,None])*(np.where(s>1.,.030,rr(np.minimum(s,1)))+l)[...,None]
        SS,AA=np.meshgrid(s,an,indexing='ij'); dv=pt(SS.ravel(),AA.ravel(),0*SS.ravel()); nm_=int(9000*DENS); us=rng.random(nm_)**.8*.98; ua=rng.random(nm_)*6.2832; ln=rng.uniform(.10,.17,nm_)/LL; bp=np.zeros((nm_,Q,3),np.float32)
        for k in range(Q): e_=k/(Q-1); bp[:,k]=pt(np.minimum(us+ln*e_,1.10),ua+rng.normal(0,.05,nm_)*e_,.003+.012*e_*rng.random(nm_))
        bn_=nz(sx_*np.cos(ua)[:,None]+sy_*np.sin(ua)[:,None]); tr_=cKDTree(dv); v0=tr_.query(pt(us,ua,0*us))[1]; v1=tr_.query(pt(np.clip(us+.22,0,1.0),ua,0*us))[1]; fx=v0==v1; v1[fx]=np.where(v0[fx]>=18,v0[fx]-18,v0[fx]+18)
        out['shin'][S]=dict(v=dv,f=[q_[::-1] for q_ in grid_faces(16,18)],c=np.tile(shinc,(len(dv),1)),pts=bp,snrm=bn_.astype(np.float32),col=(shinc*rng.uniform(.94,1.03,nm_)[:,None]).astype(np.float32),v0=v0,v1=v1)
    out['legs']=(la,lw)
    J=H-Zv*.20+Bk*.06; N0=C+F*.24+Zv*.38; hx,hz_=out['hinge']; hg=H+hd*hx+hu*hz_
    bones['root']=(frame(V(0,0,0),F,Zv),.6,None); bones['body']=(frame(C,A,N2),.5,'root'); bones['neck']=(frame(N0,J-N0,Bk),float(np.linalg.norm(J-N0)),'body')
    bones['head']=(frame(J,Zv,Bk),.45,'neck'); bones['jaw']=(frame(hg,F,Zv),.45,'head')
    out['ref']=dict(C=C,H=H,tailbase=tailbase,wings=wings,Bk=Bk,F=F)
    print(name,'feathers',NF,'barbs',len(out['barbs']['pts']),'skin',len(skv),'t',round(time.time()-t0,1),flush=True)
    return out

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
