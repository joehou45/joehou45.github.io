"""Build java_sparrows_animated.blend: two rigged Java sparrows, an action library and ten scenes.
Usage: python build_animated.py [feather_density=0.6] [output.blend]"""
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from scenes import *
from cloth import bird_track,tissue
from actions import GAP,GRAB
DENS=float(sys.argv[1]) if len(sys.argv)>1 else .6
OUT=os.path.abspath(sys.argv[2]) if len(sys.argv)>2 else os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),'model','java_sparrows_animated.blend')
D,ad,acts,lib,rest=build_birds(DENS); kit=Kit(D,ad,acts,lib); rng=np.random.default_rng(11); home=bpy.context.scene

# ============================================================ 0  action showcase (also holds the reusable bird assets)
S=home; tmp=new_scene('0 動作展示 Actions',100,(.62,.68,.74),.75); st=col_(tmp,'場景 0')
floor=simple('Studio floor',(.23,.28,.30),.75); xs=[(-30,-14,0),(30,-14,0)]; pr=[(-14,0),(5,0)]+[(5+4*math.sin(a),4-4*math.cos(a)) for a in np.linspace(.1,math.pi/2,12)]+[(9,22)]
mesh('Studio sweep',[(x,y,z) for x in(-40,40) for y,z in pr],[(i,len(pr)+i,len(pr)+i+1,i+1) for i in range(len(pr)-1)],floor,st)
area(st,'Key',(-4,-6,7),(0,0,1),3.5,650,(1,.96,.9)); area(st,'Fill',(6,-6,3),(0,0,1),4,160,(.9,.95,1)); area(st,'Rim',(3,5,6),(0,0,1.3),2.5,350,(1,.95,.88))
for j,(k,x) in enumerate((('grey',-2.75),('white',2.75))):
    ao,c=kit.bird(tmp,k,''); c.asset_mark(); c.asset_data.description='可直接重複使用的文鳥：骨架、羽毛、滑桿都包含在內'; A=Actor(ao,lib,(x,0,0),-22 if j==0 else 22)
    for n in sorted((n for n in lib if n[:2] not in('31','32')),key=lambda n:['01','02','03','04','05','06','07','08','09','10','11','18','19','23','30','22','21','20','29','16','12','15','13','14','17','27','24','25','26','28','33','34','35','36','37','38','39'].index(n.split()[0])):
        kn=n.split()[0]
        if kn in('12','13','14'): A.play(kn,frames={'12':36,'13':36,'14':60}[kn])
        elif kn in('05','06'):      # root-motion clips: move the object by the same amount once the clip has ended
            A.play(kn); a=math.radians(A.rot); d=np.array([1.1*math.sin(a),-1.1*math.cos(a),0]) if kn=='05' else .4*np.array([math.cos(a),math.sin(a),0]); A.key(A.t+.4); A.key(A.t+.6,A.loc+d)
        elif kn=='16': A.play(kn); A.key(A.t)
        elif kn=='15': A.play(kn); A.key(A.t,(x,0,0))
        elif kn=='04': A.play(kn,repeat=2)
        else: A.play(kn)
    A.done()
    if j==0:
        for f,n in A.marks: tmp.timeline_markers.new(n,frame=f)
        tmp.frame_end=A.t
camera(tmp,st,[(0,(0,-10.5,2.4),(0,0,1.25))],35,None)

# ============================================================ 1  the ledge from the photo
s=new_scene('1 照片平台 Ledge',330,(.55,.52,.48),.45,.25); st=col_(s,'場景 1')
M=simple('Gloss black ledge',(.006,.006,.007),.10,Coat_Weight=.15,Coat_Roughness=.04)
prof=[(.42,-.16),(.42,-.03),(.40,0)]+[(-.34-.16*math.sin(a),-.16+.16*math.cos(a)) for a in np.linspace(0,math.pi/2,14)]+[(-.50,-.50),(-.492,-.512),(-.46,-.512),(-.46,-5)]
n=len(prof); o=mesh('Ledge',[(x,y,z) for x in(-14,14) for y,z in prof],[(i,i+1,n+i+1,n+i) for i in range(n-1)],M,st); o.modifiers.new('Edges','EDGE_SPLIT').split_angle=math.radians(40)
mesh('Backdrop',[(-40,6,-12),(40,6,-12),(40,6,20),(-40,6,20)],[(0,1,2,3)],grain('Dark wood backdrop',[(.3,(.014,.008,.005)),(.75,(.036,.022,.015))],(.25,1,5),.6,0),st)
scatter_dust('Seed dust',st,simple('Seed dust',(.75,.70,.60),.8),90,(-4,4),(-.30,.35),rng,(.004,.014),shape=V(1.5,.9,.4))
area(st,'Key',(-.8,-4.0,6.9),(0,0,1),3,600,(1,.95,.87),1.2,-38); area(st,'Fill',(3.5,-6.5,2.2),(0,0,1),4,300,(.97,.97,1),glossy=False); area(st,'Window R',(3.3,-4.6,7),(0,0,1.6),2.3,110,(.95,.98,1),.8,38); area(st,'Window L',(-4.4,-4.8,6.6),(0,0,1.6),1.2,40,(.95,.98,1),.45,50); area(st,'Rim',(-3.5,3.5,4),(0,0,1.2),2,90,(1,.93,.85)); area(st,'Glow',(0,1.5,5.5),(0,6,2.2),8,48,(1,.9,.8),2)
g,_=kit.bird(s,'grey','平台'); w,_=kit.bird(s,'white','平台')
G=Actor(g,lib,(-1.98,.02,0),25); W=Actor(w,lib,(1.98,.02,0),-25)
G.wait(20).play('CuriousTilt').hop((-1.58,.02,0),82); W.wait(50).play('LookAround',frames=60).hop((1.58,.02,0),-82)
t=max(G.t,W.t)+8; G.until(t); W.until(t); G.play('Squabble').play('Recoil').hop(rot=18).play('Sing'); W.play('Recoil').play('Squabble').hop(rot=-14).play('LookAround',frames=60); t=max(G.t,W.t)+10; G.done(t); W.done(t); s.frame_end=t
camera(s,st,[(0,(0,-9.6,1.9),(0,0,1.15)),(110,(0,-9.6,1.9),(0,0,1.15)),(160,(.15,-8.6,1.85),(0,0,1.25)),(t,(-.2,-8.9,1.9),(0,0,1.25))],48,1.1)

# ============================================================ 2  blossom branch
s=new_scene('2 花枝 Blossom',300,[(0,(.20,.26,.16)),(.48,(.45,.55,.42)),(.60,(.72,.82,.86)),(1,(.48,.66,.92))],.9,.05); st=col_(s,'場景 2')
blur_wall('Blurred garden',st,16,[(.25,(.05,.10,.035)),(.42,(.16,.26,.08)),(.55,(.42,.50,.30)),(.68,(.80,.56,.60)),(.85,(.92,.84,.82))],.16,(70,40),4,.75)
bark=grain('Bark',[(.3,(.045,.028,.020)),(.55,(.12,.080,.058)),(.8,(.24,.18,.14))],(1.2,7,7),.85,.6,2.2,8); br=Acc()
bz=lambda x:-.215+.05*math.sin(x*.55+.4)*ss(2.2,4,abs(x)); by=lambda x:-.03+.35*math.sin(x*.3)*ss(2.5,5,abs(x))
xx=np.linspace(-9,8,220); pth=np.array([(x,by(x),bz(x)-.02*(x*.5)**2*(abs(x)>3)*.15) for x in xx]); rad=.215*np.interp(xx,[-9,-3,3,8],[1.5,1.0,.96,.55])*(1+.05*np.sin(xx*5.1)*ss(2.6,3.4,np.abs(xx))); tube(br,pth,rad,[V(1,1,1)]*220,22)
tw=[]; 
for x0,dx,dy,dz,L,r in((-4.4,.35,.25,.95,3.6,.085),(-6.4,-.2,-.5,.8,3.0,.08),(4.3,.45,.35,.85,3.4,.08),(5.9,.5,-.45,.75,2.6,.06),(-3.3,-.4,.5,-.75,1.9,.055),(3.4,.6,-.3,-.7,2.0,.05),(6.8,.8,.2,.4,2.2,.05),(-7.6,-.5,.3,.6,2.5,.07),(1.2,.2,.9,-.5,1.6,.045)):
    p=V(x0,by(x0),bz(x0)); d=nz(V(dx,dy,dz)); P=[p]
    for k in range(5): d=nz(d+rng.normal(0,.16,3)+V(0,0,.05)); P.append(P[-1]+d*L/5)
    c_=cr(P,40); tube(br,c_,np.linspace(r,r*.30,40),[V(1,1,1)]*40,10); tw.append((c_,r))
    for k in (14,22,30): d2=nz(np.cross(d,rng.normal(0,1,3))+d*.7); e=cr([c_[k],c_[k]+d2*.35,c_[k]+d2*.8+V(0,0,.08)],16); tube(br,e,np.linspace(r*.45,.010,16),[V(1,1,1)]*16,7); tw.append((e,r*.4))
br.obj('Branch',bark,st); fl=Acc(); lv=Acc()
for c_,r in tw:
    for k in range(3,len(c_),3 if len(c_)>20 else 4):
        if rng.random()<.78:
            for _ in range(rng.integers(1,4)): d=nz(rng.normal(0,1,3)+V(0,-.5,.2)); q=c_[k]+d*(.10+.06*rng.random()); tube(fl,np.array([c_[k],q]),[.010,.012],[V(.30,.36,.12)]*2,5); flower(fl,q,d,rng.uniform(.17,.25),rng)
        elif rng.random()<.8: d=nz(rng.normal(0,1,3)+V(0,0,.6)); leaf(lv,c_[k],d,rng.uniform(.3,.5),.09,V(.34,.46,.12)*rng.uniform(.8,1.2)+V(.12,0,0)*rng.random())
for x in(-5.2,-3.5,3.0,4.9): 
    for _ in range(3): d=nz(rng.normal(0,1,3)+V(0,-.8,.7)); flower(fl,V(x,by(x),bz(x))+d*.30+V(rng.normal(0,.1),0,0),d,.22,rng)
fl.obj('Blossoms',attr_mat('Petals',.55,.45,Subsurface_Weight=.0),st); lv.obj('Young leaves',attr_mat('Leaf',.45,.35),st)
sun(st,(48,-28,-20),4.2,(1,.93,.82),3); area(st,'Sky fill',(-5,-7,4),(0,0,1),5,260,(.82,.90,1)); area(st,'Catchlight',(2.5,-6,6),(0,0,1.5),2.,120,(1,1,1),.7,30)
g,_=kit.bird(s,'grey','花枝'); w,_=kit.bird(s,'white','花枝'); W=Actor(w,lib,(1.5,0,0),8,1.); G=Actor(g,lib,(-13,-3.5,3.2),80,1.)
W.play('Preen').play('LookAround').play('Shake').play('CuriousTilt'); G.fly([(-9,-2.6,2.7),(-5,-1.2,1.5),(-3.0,-.3,.75),(-2.15,0,0)],-8,8,1,takeoff=False); G.wait(26).side(1).play('Stretch').play('Sing'); t=max(G.t,W.t)+6; W.done(t); G.done(t); s.frame_end=t
camera(s,st,[(0,(-.9,-10.5,1.9),(-.9,0,1.05)),(90,(-.9,-10.2,1.9),(-.5,0,1.05)),(170,(.1,-8.4,1.8),(.1,0,1.1)),(t,(.4,-8.2,1.8),(.1,0,1.1))],45,.7)

# ============================================================ 3  desk by the window
s=new_scene('3 書桌 Desk',330,(.80,.86,.95),.35,.1); st=col_(s,'場景 3')
wood=grain('Oak desk',[(.3,(.20,.105,.050)),(.5,(.34,.19,.095)),(.72,(.47,.29,.16))],(.35,5,5),.38,.08,1.1,8); box('Desk top',(26,13,.6),wood,st,(0,1.5,-.3),0,.06)
wall=simple('Wall',(.74,.70,.63),.9); white=simple('Window frame',(.82,.81,.78),.45)
for sz,loc in(((60,.3,14),(0,9.15,-6.6)),((60,.3,12),(0,9.15,19.5)),((24,.3,14),(-19.2,9.15,7)),((24,.3,14),(19.2,9.15,7))): box('Wall',sz,wall,st,loc,0,0)
for sz,loc in(((14.6,.5,.45),(0,9,.6)),((14.6,.5,.45),(0,9,13.4)),((.45,.5,13),(-7.1,9,7)),((.45,.5,13),(7.1,9,7)),((.3,.4,13),(0,9,7)),((14.4,.35,.25),(0,9,7.5)),((15.6,1.2,.25),(0,8.6,.3))): box('Frame',sz,white,st,loc,0,.04)
blur_wall('Outside',st,20,[(.3,(.22,.36,.12)),(.45,(.45,.60,.28)),(.58,(.78,.88,.80)),(.8,(.88,.95,1.))],.12,(60,36),7,2.2)
cl=[(.30,.055,.045),(.055,.15,.17),(.62,.42,.13),(.80,.74,.62)]; z=0
for i,(a,b_,h,r) in enumerate(((4.4,3.2,.50,6),(4.1,3.0,.42,-5),(3.7,2.8,.36,9))): 
    c=simple(f'Book cover {i}',cl[i],.5); box('Book cover',(a,b_,.05),c,st,(3.6,.9,z+.025),r,.015); box('Pages',(a-.14,b_-.14,h-.10),simple('Paper',(.78,.72,.60),.9) if i==0 else bpy.data.materials['Paper'],st,(3.62,.9,z+h/2),r,.01); box('Book cover',(a,b_,.05),c,st,(3.6,.9,z+h-.025),r,.015); box('Spine',(a,.05,h),c,st,(3.6+math.sin(math.radians(r))*b_/2,.9-math.cos(math.radians(r))*b_/2,z+h/2),r,.015); z+=h
BOOK=z
cer=simple('Glazed ceramic',(.10,.24,.30),.18,Coat_Weight=.6,Coat_Roughness=.08); cr_in=simple('Cream glaze',(.80,.74,.62),.25,Coat_Weight=.4)
lathe('Mug',[(0,.02),(.62,.02),(.70,.08),(.74,.4),(.76,1.55),(.74,1.62),(.69,1.60),(.67,.4),(.60,.15),(0,.12)],cer,st,loc=(-5.0,2.5,0)); h=Acc(); a=np.linspace(-1.35,1.35,40); tube(h,np.c_[-5.0-.72-.42*np.cos(a),0*a+2.5,.85+.45*np.sin(a)],[.085]*40,[V(1,1,1)]*40,14); h.obj('Mug handle',cer,st)
lathe('Tea',[(0,1.32),(.685,1.32)],simple('Tea',(.13,.045,.012),.05),st,loc=(-5.0,2.5,0))
lathe('Seed dish',[(0,.02),(.55,.02),(.62,.05),(.95,.24),(.97,.27),(.92,.27),(.60,.10),(0,.08)],cr_in,st,loc=(-1.55,-1.15,0)); seed=attr_mat('Millet',.5); a=Acc(); 
def mound(x,y): return .10+.10*max(0,1-((x+1.55)**2+(y+1.15)**2)/.62**2)
scatter_dust('Millet seeds',st,simple('Millet seed',(.74,.52,.22),.45),900,(-2.1,-1.0),(-1.7,-.6),rng,(.030,.045),mound,V(1.15,1,.95)); scatter_dust('Spilt seeds',st,bpy.data.materials['Millet seed'],60,(-3.0,.2),(-2.4,.2),rng,(.030,.045),0.,V(1.15,1,.95))
p=Acc(); q0,q1=V(1.2,-2.2,.075),V(-1.6,-2.9,.075); d=nz(q1-q0); tube(p,np.array([q0+d*s_ for s_ in(0,.3,.31,2.45,2.46,2.75,2.86)]),[.075,.075,.075,.075,.075,.022,.004],[V(.85,.35,.38),V(.85,.35,.38),V(.85,.62,.12),V(.85,.62,.12),V(.78,.60,.38),V(.78,.6,.38),V(.05,.05,.05)],6); o=p.obj('Pencil',attr_mat('Pencil paint',.35),st); [setattr(f,'use_smooth',False) for f in o.data.polygons]
box('Notebook',(4.4,3.0,.10),simple('Notebook paper',(.85,.83,.77),.85),st,(-3.2,-3.0,.05),-14,.02)
lathe('Plant pot',[(0,.02),(.80,.02),(.85,.06),(1.08,1.30),(1.16,1.32),(1.16,1.52),(1.05,1.52),(1.0,1.3),(0,1.28)],simple('Terracotta',(.46,.19,.095),.8),st,loc=(-8.2,3.8,0)); a=Acc()
for i in range(46): t_=rng.random()*6.28; e=rng.uniform(.35,1.5); d=V(math.cos(t_)*math.cos(e),math.sin(t_)*math.cos(e),math.sin(e)); b0=V(-8.2,3.8,1.35)+V(math.cos(t_),math.sin(t_),0)*.3; L=rng.uniform(.9,2.3); e1=cr([b0,b0+d*L*.6+V(0,0,.2),b0+d*L],10); tube(a,e1,[.022]*10,[V(.20,.34,.10)]*10,5); leaf(a,e1[-1],nz(d+V(0,0,-.45)),rng.uniform(.7,1.15),.26,V(.10,.27,.075)*rng.uniform(.8,1.5),.25,9)
a.obj('House plant',attr_mat('House leaf',.35,.25),st)
sun(st,(56,0,158),5.0,(1,.86,.66),2.); area(st,'Window light',(0,8.3,7),(0,0,1),13,900,(.92,.96,1),12); area(st,'Room fill',(-4,-9,6),(0,0,1),6,620,(1,.93,.84)); area(st,'Catchlight',(3.5,-6,6.5),(0,0,1.5),2.2,160,(1,1,1),.8,35)
g,_=kit.bird(s,'grey','書桌'); w,_=kit.bird(s,'white','書桌'); G=Actor(g,lib,(-4.6,-.6,0),55); W=Actor(w,lib,(3.3,.45,BOOK),-20)
G.wait(12).hop((-3.12,-1.15,0)).hop(rot=90); G.play('Peck',repeat=2).play('CuriousTilt'); W.play('Stretch').play('LookAround'); W.fly([(2.2,-.9,BOOK+.9),(1.1,-1.3,.55),(.08,-1.12,0)],-88,1); W.play('Peck').play('Sing'); G.play('Shake'); t=max(G.t,W.t)+6; G.done(t); W.done(t); s.frame_end=t
camera(s,st,[(0,(-.9,-11.5,3.4),(-.6,0,1.2)),(100,(-1.0,-11,3.2),(-.4,0,1.2)),(200,(-.6,-8.4,2.4),(-.7,-.6,.95)),(t,(-1.0,-8.2,2.3),(-.9,-.6,.95))],40,1.2)

# ============================================================ 4  courtyard
s=new_scene('4 庭院 Courtyard',360,[(0,(.20,.22,.14)),(.5,(.62,.70,.72)),(.62,(.70,.82,.95)),(1,(.30,.50,.88))],.85,0.); st=col_(s,'場景 4')
gh=lambda x,y: .05*math.sin(x*.7+1)*math.cos(y*.6)*float(ss(3.0,6,math.hypot(x,y)))
gx=np.linspace(-26,26,90); gy=np.linspace(-14,30,80); mesh('Ground',[(x,y,gh(x,y)-.004) for x in gx for y in gy],grid_faces(90,80,False),grain('Soil',[(.3,(.085,.052,.030)),(.55,(.17,.115,.070)),(.8,(.27,.20,.13))],(1,1,1),.95,.7,2.6,12),st)
stone=grain('Paving stone',[(.3,(.20,.20,.19)),(.55,(.33,.325,.30)),(.8,(.46,.45,.42))],(1,1,1),.8,.35,3.,12)
def slab(x,y,r,h=.10):
    n=14; a=np.sort(rng.random(n)*.25+np.arange(n))*2*math.pi/n; R=r*rng.uniform(.86,1.08,n); v=[(x+R[i]*math.cos(a[i])*k,y+R[i]*math.sin(a[i])*k*.85,z) for k,z in((1.03,-.05),(1.0,h*.7),(.95,h)) for i in range(n)]+[(x,y,h)]; f=grid_faces(3,n)+[(2*n+i,2*n+(i+1)%n,3*n) for i in range(n)]; o=mesh('Paving stone',v,f,stone,st); o.modifiers.new('S','SUBSURF').render_levels=2; o.modifiers['S'].levels=1
SL=[(-7.6,1.2,1.5),(7.4,1.0,1.6),(-6.4,4.6,1.7),(-2.6,5.2,1.8),(1.6,5.0,1.7),(5.6,4.9,1.8),(9.8,4.2,1.6)]
for q in SL: slab(*q)
BX,BY=2.35,-.55; lathe('Water bowl',[(0,.02),(.95,.02),(1.05,.06),(1.32,.42),(1.36,.46),(1.28,.47),(1.02,.14),(0,.10)],simple('Bowl clay',(.40,.17,.09),.55),st,loc=(BX,BY,-.17)); wm,nt,b=mat('Water'); sset(b,Base_Color=(.72,.86,.88,1),Roughness=.02,Transmission_Weight=1.,IOR=1.33); bump(nt,b,noise(nt,3.,2),0,.12,.03); lathe('Water',[(0,.36),(1.24,.36)],wm,st,loc=(BX,BY,-.17))
gr=Acc(); hc=[]
def clear(x,y): return min([math.hypot(x-BX,y-BY)-1.5]+[math.hypot((x-q[0]),(y-q[1])/.85)-q[2]*1.02 for q in SL])
npat=95; cx=rng.uniform(-13,13,npat); cy=rng.uniform(-5.5,13,npat)
for x0,y0 in zip(cx,cy):
    if abs(x0)<4.2 and -3.2<y0<2.0: continue
    for _ in range(130):
        x,y=x0+rng.normal(0,.45),y0+rng.normal(0,.40)
        if clear(x,y)<.05: continue
        L=rng.uniform(.35,1.05); a=rng.random()*6.28; b_=rng.uniform(.10,.5)*L; hc.append((x,y,gh(x,y)-.01,L,math.cos(a)*b_,math.sin(a)*b_,rng.random()))
H_=np.array(hc); M_=len(H_); Q_=5; pt=np.zeros((M_,Q_,3),np.float32)
for k in range(Q_): t_=k/(Q_-1); pt[:,k,0]=H_[:,0]+H_[:,4]*t_**1.8; pt[:,k,1]=H_[:,1]+H_[:,5]*t_**1.8; pt[:,k,2]=H_[:,2]+H_[:,3]*t_*(1-.12*t_)
hg=bpy.data.hair_curves.new('Grass'); hg.add_curves([Q_]*M_); hg.attributes['position'].data.foreach_set('vector',pt.ravel()); hg.attributes.new('radius','FLOAT','POINT').data.foreach_set('value',np.tile(np.array([.016,.017,.014,.009,.002],np.float32),M_)); ca=np.ones((M_,4),np.float32); k_=H_[:,6:7]; ca[:,:3]=np.array([.10,.23,.045])*(1-k_)+np.array([.30,.38,.10])*k_; hg.attributes.new('col','BYTE_COLOR','CURVE').data.foreach_set('color',ca.ravel()); hg.materials.append(attr_mat('Grass blade',.5,.35)); st.objects.link(bpy.data.objects.new('Grass',hg))
scatter_dust('Pebbles',st,simple('Pebble',(.34,.31,.27),.8),170,(-9,9),(-4.5,3.5),rng,(.03,.10),0.,V(1.2,1,.6)); scatter_dust('Seeds',st,bpy.data.materials['Millet seed'],140,(-3.4,.3),(-2.0,.6),rng,(.028,.042),0.,V(1.2,1,.9))
fl=Acc(); 
for _ in range(46):
    x,y=rng.uniform(-11,11),rng.uniform(1.8,9)
    if clear(x,y)<.2: continue
    h=rng.uniform(.5,1.0); q=V(x+rng.normal(0,.08),y,h); tube(fl,cr([V(x,y,0),V(x,y,h*.5),q],8),[.012]*8,[V(.16,.30,.07)]*8,5); c0=[V(.85,.62,.08),V(.80,.78,.75),V(.42,.30,.72)][rng.integers(3)]; flower(fl,q,nz(V(rng.normal(0,.3),-.5,1)),rng.uniform(.12,.2),rng,c0*.8,c0)
fl.obj('Wild flowers',bpy.data.materials['Petals'],st)
bam=grain('Bamboo',[(.3,(.30,.25,.10)),(.7,(.50,.44,.22))],(6,6,.6),.45,.08,1.5); fe=Acc()
for i in range(60):
    x=-19+i*.64; h=6.2+rng.normal(0,.12); zz=np.linspace(-.3,h,50); rr=.27*(1+.10*np.exp(-((zz%1.5-.75)/.06)**2)); tube(fe,np.c_[x+0*zz,13.5+rng.normal(0,.05)+0*zz,zz],rr,[V(1,1,1)]*50,12)
for z in(1.4,4.8): tube(fe,np.array([(-20,13.15,z),(20,13.15,z)],float),[.20,.20],[V(1,1,1)]*2,12)
fe.obj('Bamboo fence',bam,st); bu=Acc()
for _ in range(1500): c_=[(-11,11),(10.5,11.5),(-15,8),(15,8.5)][rng.integers(4)]; d=nz(rng.normal(0,1,3)); R=rng.uniform(1.6,2.7); q=V(c_[0],c_[1],1.7)+d*R*V(1.25,1,1); leaf(bu,q,nz(d+rng.normal(0,.5,3)),rng.uniform(.45,.75),.17,V(.075,.20,.045)*rng.uniform(.7,1.7),.2,5) if q[2]>0 else None
bu.obj('Shrubs',bpy.data.materials['House leaf'],st)
sun(st,(50,14,-42),4.8,(1,.91,.76),1.2); area(st,'Catchlight',(-3,-6.5,6),(0,0,1),2.4,180,(.95,.98,1),.8,-35)
g,_=kit.bird(s,'grey','庭院'); w,_=kit.bird(s,'white','庭院'); G=Actor(g,lib,(-4.6,.9,0),75); W=Actor(w,lib,(9.5,-2.5,4.6),-95)
G.wait(8).hop((-2.4,.2,0)).play('Peck').hop((-.9,-.35,0)).play('LookAround').hop(rot=15).play('Shake').play('Idle')
W.fly([(7.6,-1.9,3.0),(5.9,-1.1,1.25),(4.75,-.55,0)],-90,6,0,takeoff=False).play('LookAround',frames=60); W.hop((4.22,-.55,0),-90,1).play('Drink',repeat=2).play('Shake').play('CuriousTilt'); G.play('Preen')
t=min(max(G.t,W.t),520); G.done(t); W.fly([(5.2,.6,2.0),(3.0,3.2,4.0),(-2.0,6.5,7.5)],None,5,1,land=False) if W.t<t-60 else W.done(t); W.done(); s.frame_end=t
camera(s,st,[(0,(-.9,-11,2.7),(-1.1,0,1.05)),(90,(.4,-11,2.6),(.3,0,1.0)),(170,(1.6,-9.0,2.3),(1.5,0,.95)),(t,(1.2,-9.0,2.4),(1.2,0,1.05))],42,1.0)

# ============================================================ 5  sky flight over the paddies
s=new_scene('5 天空飛行 Sky',240,[(0,(.30,.36,.26)),(.46,(.62,.72,.70)),(.505,(.90,.90,.86)),(.56,(.62,.80,.96)),(.75,(.24,.48,.88)),(1,(.10,.28,.70))],1.0,0.); st=col_(s,'場景 5')
m,nt,b=mat('Rice paddies'); tc=nt.nodes.new('ShaderNodeTexCoord'); vo=nt.nodes.new('ShaderNodeTexBrick'); vo.inputs['Scale'].default_value=.0055; vo.inputs['Mortar Size'].default_value=.005; vo.inputs['Color1'].default_value=(.085,.20,.03,1); vo.inputs['Color2'].default_value=(.30,.29,.06,1); vo.inputs['Mortar'].default_value=(.13,.16,.05,1); vo.inputs['Bias'].default_value=-.15; nw=nt.nodes.new('ShaderNodeTexNoise'); nw.inputs['Scale'].default_value=.007; vm=nt.nodes.new('ShaderNodeVectorMath'); vm.operation='MULTIPLY_ADD'; vm.inputs[1].default_value=(60,60,0); nt.links.new(nw.outputs[1],vm.inputs[0]); nt.links.new(tc.outputs['Object'],nw.inputs['Vector']); nt.links.new(tc.outputs['Object'],vm.inputs[2]); nt.links.new(vm.outputs[0],vo.inputs['Vector']); nt.links.new(vo.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.85
mesh('Paddies',[(-1500,-900,-120),(1500,-900,-120),(1500,1500,-120),(-1500,1500,-120)],[(0,1,2,3)],m,st)
nx,ny=170,36; v=[]
for i in range(nx):
    for j in range(ny): x=-1500+3000*i/(nx-1); r=j/(ny-1); hh=(55*math.sin(x*.0061+1)+38*math.sin(x*.0147+2)+24*math.sin(x*.037+.6)+9*math.sin(x*.09+r*6)+130)*math.sin(math.pi*min(1,r*1.0))**1.3*(1+.18*math.sin(x*.05+r*9)); v.append((x,780+560*r,-122+.75*max(0,hh)))
mesh('Mountains',v,grid_faces(nx,ny,False),grain('Mountain haze',[(.3,(.13,.24,.22)),(.7,(.24,.36,.34))],(.01,.01,.01),1.,0,1.),st)
cm=bpy.data.materials.new('Cloud'); cm.node_tree or setattr(cm,'use_nodes',True); nt=cm.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(1,.98,.95,1); em.inputs[1].default_value=1.15; tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader'); at=attr(nt,'col'); tc=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=.021; no.inputs['Detail'].default_value=8; no.inputs['Roughness'].default_value=.58; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.46; mr.inputs[2].default_value=.66; mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'
nt.links.new(tc.outputs['Object'],no.inputs['Vector']); nt.links.new(no.outputs[0],mr.inputs[0]); nt.links.new(mr.outputs[0],mu.inputs[0]); nt.links.new(at.outputs['Fac'],mu.inputs[1]); nt.links.new(mu.outputs[0],mx.inputs[0]); nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(em.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o.inputs[0])
nx,ny=40,16; v=[];c=[]
for i in range(nx):
    for j in range(ny): u,q=i/(nx-1),j/(ny-1); v.append((-1400+2800*u,1450,60+620*q)); c.append(V(1,1,1)*float(ss(0,.18,q)*ss(1,.45,q)))
mesh('Clouds',v,grid_faces(nx,ny,False),cm,st,np.array(c)); 
sun(st,(48,0,-32),4.6,(1,.93,.82),1.); area(st,'dummy',(0,0,-60),(0,0,0),1,0,(1,1,1))
g,_=kit.bird(s,'grey','天空'); w,_=kit.bird(s,'white','天空'); T=270; vx=1.5
def cruise(ao,off,seq,phase):
    A=Actor(ao,lib,(0,0,0),90)
    for k,n in seq: A.play(k,repeat=n) if k!='Glide' else A.play(k,frames=n)
    for f in range(0,A.t+1,5):
        a=f/30; dz=.55*math.sin(a*1.25+phase)+.18*math.sin(a*3.1+phase); dy=.5*math.sin(a*.8+phase*1.7); A.key(f,(f*vx+off[0]+.5*math.sin(a*.6+phase),off[1]+dy,off[2]+dz),90-6*math.cos(a*.8+phase*1.7),-7*math.cos(a*1.25+phase),-10*math.cos(a*.8+phase*1.7))
    A.done(); return A
A1=cruise(g,(1.5,-.6,1.0),[('FlyLoop',6),('Bound',1),('FlyLoop',5),('Bound',1),('FlyLoop',5),('Glide',60),('FlyLoop',8)],0.); A2=cruise(w,(-1.9,1.1,-.1),[('FlyLoop',9),('Bound',1),('FlyLoop',4),('Glide',60),('FlyLoop',6),('Bound',1),('FlyLoop',4)],2.1); t=min(A1.t,A2.t); s.frame_end=t
cam=lambda f,ox,oy,oz,tx=0.:(f,(f*vx+ox,oy,oz),(f*vx+tx,0,1.35)); camera(s,st,[cam(f,*[float(np.interp(ss(0,t,f),[0,1],q)) for q in((-3.5,5.5),(-12.5,-11.5),(3.8,2.9))]) for f in np.linspace(0,t,24)],38,None,'LINEAR')

# ============================================================ 6  bath time (from the reference video)
s=new_scene('6 洗澡 Bath',300,(.80,.80,.80),.55,0.); st=col_(s,'場景 6')
m,nt,b=mat('Floor tile'); tc=nt.nodes.new('ShaderNodeTexCoord'); bk=nt.nodes.new('ShaderNodeTexBrick'); bk.offset=0.; bk.inputs['Scale'].default_value=1.; bk.inputs['Brick Width'].default_value=11.; bk.inputs['Row Height'].default_value=11.; bk.inputs['Mortar Size'].default_value=.035; bk.inputs['Mortar Smooth'].default_value=.2; bk.inputs['Color1'].default_value=(.50,.43,.34,1); bk.inputs['Color2'].default_value=(.47,.405,.32,1); bk.inputs['Mortar'].default_value=(.045,.038,.032,1); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value=(4.2,7.2,0); mp.inputs['Rotation'].default_value=(0,0,math.radians(-14)); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=.6; no.inputs['Detail'].default_value=8; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='SOFT_LIGHT'; mx.inputs[0].default_value=.55; ci=[i for i in mx.inputs if i.type=='RGBA']
nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],bk.inputs['Vector']); nt.links.new(tc.outputs['Object'],no.inputs['Vector']); nt.links.new(bk.outputs[0],ci[0]); nt.links.new(no.outputs[0],ci[1]); nt.links.new([o for o in mx.outputs if o.type=='RGBA'][0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.28; bump(nt,b,no,0,.05,.03)
mesh('Tile floor',[(-60,-40,0),(60,-40,0),(60,60,0),(-60,60,0)],[(0,1,2,3)],m,st)
pl,nt,b=mat('Frosted plastic'); sset(b,Base_Color=(.86,.87,.90,1),Roughness=.32); o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); tl=nt.nodes.new('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=(.88,.89,.92,1); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); m1=nt.nodes.new('ShaderNodeMixShader'); m1.inputs[0].default_value=.5; m2=nt.nodes.new('ShaderNodeMixShader'); m2.inputs[0].default_value=.30
nt.links.new(b.outputs[0],m1.inputs[1]); nt.links.new(tl.outputs[0],m1.inputs[2]); nt.links.new(tr.outputs[0],m2.inputs[1]); nt.links.new(m1.outputs[0],m2.inputs[2]); nt.links.new(m2.outputs[0],o.inputs[0])
wat=clear_mat('Bath water',(.96,.985,.99),.015); drop=clear_mat('Water drop',(1,1,1),.0,shadow=.92); nt=drop.node_tree; o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); x0=o.inputs[0].links[0].from_node; df=nt.nodes.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value=(.95,.97,1,1); tq=nt.nodes.new('ShaderNodeMixShader'); tq.inputs[0].default_value=.38; nt.links.new(x0.outputs[0],tq.inputs[1]); nt.links.new(df.outputs[0],tq.inputs[2]); nt.links.new(tq.outputs[0],o.inputs[0])
GB=(-1.9,-1.5,3.0,2.15,2.05,.68); WB=(2.0,4.0,2.75,1.95,1.32,.62)      # centre x,y, half size x,y, height, water level
tub('Big tub',st,GB[2],GB[3],GB[4],pl,(GB[0],GB[1],.01)); tub('Small tub',st,WB[2],WB[3],WB[4],pl,(WB[0],WB[1],.01))
g,_=kit.bird(s,'grey','洗澡'); w,_=kit.bird(s,'white','洗澡'); G=Actor(g,lib,(GB[0]-.35,GB[1]+.05,.07),62); W=Actor(w,lib,(WB[0]+.25,WB[1]+.05,.07),-58)
RIM=(WB[0]-.4,WB[1]-WB[3]-.02,WB[4]+.045)
G.play('BathEnter').play('BathSoak').play('BathDunk').play('BathFlutter').play('BathSoak').play('BathDunk',repeat=2)
W.play('BathEnter').play('BathFlutter').play('BathDunk').play('BathSoak').play('BathFlutter').play('BathStandUp'); f0=W.t; W.fly([(WB[0]-.1,WB[1]-.5,1.5),(WB[0]-.35,WB[1]-1.3,2.0),RIM],-8,2); W.g+=[(f0,0.),(W.t-20,0.),(W.t-12,.9)]; W.play('Shake').play('LookAround',frames=80)
t=min(G.t,W.t); G.done(); W.done(); s.frame_end=t; dr=[]; chop={}
for A,box,big in((G,GB,1.),(W,WB,.9)):
    ch=[(0,.10)]
    for f,n in A.marks:
        k=n.split()[0]; win={'24':(34,46,3,.55),'25':(6,33,24,1.),'26':(3,37,18,.9),'11':(6,24,11,.6)}.get(k)
        if not win: continue
        L=int(lib[n].frame_end); rep=[st_.repeat for st_ in A.tr.strips if int(st_.frame_start)==f][0]
        for r_ in range(int(rep)):
            q0=f+r_*L; ch+=[(q0+win[0]-2,.12),(q0+win[0]+4,.9*win[3]),(q0+win[1]-2,.9*win[3]),(q0+min(L,win[1]+12),.14)]
            for i in range(win[0],win[1]):
                kk=[q for q in A.k if q[0]<=q0+i][-1]; p0,rz=kk[1],math.radians(kk[2])
                for _ in range(rng.poisson(win[2]*big)):
                    a=rng.choice([1,-1]); lx,ly=a*rng.uniform(.45,1.15),rng.uniform(-.5,.7)
                    if k=='25' and rng.random()<.25: lx,ly=rng.normal(0,.35),-1.0
                    d=V(math.cos(rz)*lx-math.sin(rz)*ly,math.sin(rz)*lx+math.cos(rz)*ly,0); z=box[5]+.05 if k!='11' else p0[2]+rng.uniform(.6,1.7); u=nz(d+rng.normal(0,.35,3)*V(1,1,0)); sp_=rng.uniform(2,11)*win[3]; up=rng.gamma(4.,4.8)*win[3]+5
                    if k=='11': up*=.45
                    p=p0+d; p[2]=z; hx,hy=box[2]*.93,box[3]*.93
                    if k!='11': p[0]=np.clip(p[0],box[0]-hx,box[0]+hx); p[1]=np.clip(p[1],box[1]-hy,box[1]+hy)
                    dr.append((q0+i+rng.random(),p,V(u[0]*sp_,u[1]*sp_,min(up,36)),float(np.clip(rng.lognormal(-3.25,.42),.018,.10)),box))
    chop[A]=sorted({f:v for f,v in ch if f>=0}.items())
water_surface('Big tub water',st,GB[2]*.91,GB[3]*.91,.70,wat,(GB[0],GB[1],GB[5]),chop[G]); water_surface('Small tub water',st,WB[2]*.92,WB[3]*.92,.70,wat,(WB[0],WB[1],WB[5]),chop[W])
splash('Splash drops',st,drop,dr,.02); a=Acc()
for _ in range(260):
    x,y=rng.normal(.8,3.6),rng.normal(.6,3.4)
    if any(abs(x-q[0])<q[2]+.12 and abs(y-q[1])<q[3]+.12 for q in(GB,WB)): continue
    r=rng.lognormal(-2.7,.5); ph=np.linspace(0,2*math.pi,14,endpoint=False); R=1+.22*np.sin(ph*2+rng.random()*6)+.12*np.sin(ph*3+rng.random()*6); v=[(x+r*k*R[i]*math.cos(ph[i]),y+r*k*R[i]*math.sin(ph[i]),.004+h*min(r,.09)*.32) for k,h in((1,0),(.86,.55),(.5,.92)) for i in range(14)]+[(x,y,.004+min(r,.09)*.32)]
    a.add(np.array(v),grid_faces(3,14)+[(28+i,28+(i+1)%14,42) for i in range(14)],V(1,1,1))
a.obj('Puddle drops',clear_mat('Puddle water',(1,1,1),.0,shadow=.92),st)
area(st,'Ceiling light',(-1,1.5,13),(0,1,0),5,1500,(1,.96,.90)); area(st,'Window',(9,9,7),(0,1,.5),5,520,(.92,.96,1),glossy=False); area(st,'Fill',(-7,-9,7),(0,0,.5),5,420,(1,.97,.93))
camera(s,st,[(0,(-.6,-14.2,9.4),(.1,1.0,.75)),(t*.45,(.2,-12.8,8.2),(.1,.9,.8)),(t,(.9,-12.4,7.6),(.15,1.3,.95))],46,3.)

# ============================================================ 7  the white one preens the grey one on a chair arm
s=new_scene('7 椅臂互相理毛 Preening',300,(.66,.62,.56),.75,.1); st=col_(s,'場景 7')
blur_wall('Blurred living room',st,14,[(.28,(.10,.055,.030)),(.44,(.34,.20,.10)),(.56,(.52,.45,.36)),(.70,(.66,.62,.55)),(.86,(.30,.24,.20))],.13,(64,36),2,.95)
rp=grain('Rattan cord',[(.3,(.42,.29,.16)),(.7,(.66,.51,.32))],(6,30,30),.7,.35,1.,4); co=Acc(); tu=np.linspace(-9.5*2*math.pi/.092,9.5*2*math.pi/.092,206*18)
hx=np.c_[tu*.092/(2*math.pi),.185*np.sin(tu),-.232+.185*np.cos(tu)]; tube(co,hx,np.full(len(hx),.047),[V(1,1,1)]*len(hx),7); co.obj('Wrapped chair arm',rp,st)
g,_=kit.bird(s,'grey','椅臂'); w,_=kit.bird(s,'white','椅臂'); W=Actor(w,lib,(-GAP/2-.8,0,0),0,1.); G=Actor(g,lib,(GAP/2,0,0),0,1.)
W.play('LookAround',frames=54).side(2).wait(10); G.play('CuriousTilt').until(W.t); W.play('GroomOther'); G.play('BeGroomed'); f7=W.t
G.side(2).play('Shake').play('Preen').play('LookAround',frames=60); W.wait(14).play('CuriousTilt').play('PreenBreast',repeat=2); t=max(G.t,W.t); G.done(t); W.done(t); s.frame_end=t
area(st,'Window',(-6,-5,6.5),(0,0,1),4,620,(1,.97,.92)); area(st,'Fill',(6,-7,3),(0,0,1),5,210,(1,.95,.88),glossy=False); area(st,'Rim',(3,5,5),(0,0,1.3),3,230,(1,.93,.82))
camera(s,st,[(0,(-2.6,-9.8,2.7),(-.2,0,1.05)),(70,(-1.6,-9.0,2.6),(0,0,1.10)),(f7,(1.7,-8.6,2.7),(.05,0,1.10)),(t,(1.2,-10.2,2.6),(.35,0,1.10))],50,1.3)

# ============================================================ 8  tissue thief
s=new_scene('8 抽衛生紙 Tissue',300,(.70,.66,.60),.75,.05); st=col_(s,'場景 8'); TZ=-1.7
m,nt,b=mat('Blue print cloth'); tc=nt.nodes.new('ShaderNodeTexCoord'); vo=nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=.9; vo.feature='F1'; rr=ramp(nt,[(.0,(.72,.75,.78)),(.13,(.70,.74,.78)),(.155,(.11,.17,.29)),(.25,(.11,.17,.29)),(.28,(.55,.60,.67)),(.33,(.11,.17,.29))]); nt.links.new(tc.outputs['Object'],vo.inputs['Vector']); nt.links.new(vo.outputs['Distance'],rr.inputs[0]); nt.links.new(rr.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.85
mesh('Table cloth',[(-30,-20,TZ),(30,-20,TZ),(30,24,TZ),(-30,24,TZ)],[(0,1,2,3)],m,st); blur_wall('Blurred curtain',st,20,[(.3,(.38,.26,.17)),(.5,(.58,.43,.30)),(.7,(.70,.56,.42))],.12,(80,40),6,.8)
wd_=grain('Tissue box wood',[(.25,(.15,.065,.022)),(.55,(.30,.145,.052)),(.8,(.42,.22,.09))],(.35,2.6,2.6),.32,.12,1.4,7); HO=(-.35,0.,.52); FX,FY=2.5,1.45; N_=64; an=np.arange(N_)*2*math.pi/N_
def rect_at(a,hx_,hy_): c_,s_=math.cos(a),math.sin(a); k_=min(hx_/max(abs(c_),1e-6),hy_/max(abs(s_),1e-6)); return c_*k_,s_*k_
rg=[[(HO[0]+(HO[2]+e)*math.cos(a),HO[1]+(HO[2]+e)*math.sin(a),z) for a in an] for e,z in((0,-.12),(0,-.03),(.03,0))]+[[(*rect_at(a,FX-e,FY-e),z) for a in an] for e,z in((.05,0),(0,-.05),(0,TZ+.02))]
cr_=[3+int(np.argmin([math.hypot(rect_at(a,FX,FY)[0]-x,rect_at(a,FX,FY)[1]-y) for a in an])) for x in(FX,-FX) for y in(FY,-FY)]
for q in cr_:
    q-=3; sx,sy=np.sign(rect_at(an[q],FX,FY)); 
    for r_ in(3,4,5): e=.05 if r_==3 else 0; rg[r_][q]=(sx*(FX-e),sy*(FY-e),rg[r_][q][2])
o=mesh('Tissue box',[p for r_ in rg for p in r_],[f_[::-1] for f_ in grid_faces(6,N_)],wd_,st); o.modifiers.new('Edges','EDGE_SPLIT').split_angle=math.radians(35); mesh('Box inside',[(-1.6,-1.2,-.80),(1.6,-1.2,-.80),(1.6,1.2,-.80),(-1.6,1.2,-.80)],[(0,1,2,3)],simple('Box inside',(.05,.03,.02),.9),st)
g,_=kit.bird(s,'grey','衛生紙'); w,_=kit.bird(s,'white','衛生紙'); BX=HO[0]-GRAB[1]; W=Actor(w,lib,(5.6,-1.6,TZ),-120); G=Actor(g,lib,(-4.8,-.95,TZ),78)
W.wait(6).fly([(3.6,-1.0,.75),(BX,0,0)],-90,1).play('CuriousTilt'); fg=W.t+13; W.play('PullTissue').hop(rot=-28,n=1).play('HoldItem'); f8=W.t; W.fly([(.1,-.6,1.9),(-2.6,.8,4.2),(-7.5,4.0,7.5)],None,5,0,land=False); W.done()
G.play('LookAround',frames=60).hop((-3.95,-.80,TZ),82).play('CuriousTilt').until(fg+30); G.play('Recoil').play('LookAround',frames=60).play('CuriousTilt').done(W.t); t=W.t; G.done(t); s.frame_end=t
tm_,nt,b=mat('Tissue paper'); sset(b,Base_Color=(.93,.93,.92,1),Roughness=.95); o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); tl=nt.nodes.new('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=(.93,.93,.91,1); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.42; nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(tl.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o.inputs[0])
tr_=bird_track(s,w,t); print('grab error',np.linalg.norm(tr_[fg,0]-np.array([HO[0],0,GRAB[2]]))); tissue('Tissue',st,tm_,tr_,fg,tr_[fg,0],hole=HO,foot=(FX,FY),table=TZ)
area(st,'Room light',(-3.5,-5.5,8),(0,0,0),4,900,(1,.95,.88)); area(st,'Fill',(7,-7,4),(0,0,0),5,300,(.95,.97,1),glossy=False); area(st,'Rim',(3,6,6),(0,0,.8),3,420,(1,.92,.80))
camera(s,st,[(0,(-1.0,-15.2,5.0),(-.2,-.3,.0)),(fg,(-1.6,-13.2,4.6),(-.85,-.2,.35)),(f8,(-1.8,-13.0,4.2),(-.85,-.2,.55)),(t,(-2.4,-15.2,3.8),(-1.4,0,1.2))],44,1.5)

# ============================================================ 9  bath in a mug
s=new_scene('9 馬克杯洗澡 Mug bath',300,(.72,.70,.66),.7,.05); st=col_(s,'場景 9'); MR,MH,MW=1.40,1.62,.62; FW=lambda q,d:(d*math.sin(math.radians(q)),-d*math.cos(math.radians(q)),.10)
mesh('Counter',[(-30,-20,0),(30,-20,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],grain('Pale counter',[(.3,(.66,.60,.47)),(.7,(.74,.68,.56))],(.4,.4,.4),.25,0,1.,3),st); blur_wall('Blurred kitchen',st,30,[(.3,(.05,.045,.045)),(.5,(.22,.17,.14)),(.62,(.55,.47,.38)),(.8,(.75,.70,.62))],.10,(64,36),4,.8)
m,nt,b=mat('Pink dot glaze'); tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sx.inputs[0]); L=nt.links.new
def mth(op,a,b_=None):
    q=nt.nodes.new('ShaderNodeMath'); q.operation=op
    for i_,x_ in enumerate((a,b_)): (L(x_,q.inputs[i_]) if hasattr(x_,'links') else setattr(q.inputs[i_],'default_value',x_)) if x_ is not None else None
    return q.outputs[0]
dt_=mth('MULTIPLY',mth('SINE',mth('MULTIPLY',mth('ARCTAN2',sx.outputs[1],sx.outputs[0]),46.)),mth('SINE',mth('MULTIPLY',sx.outputs[2],36.))); rr=ramp(nt,[(.52,(.40,.075,.135)),(.62,(.62,.24,.30))]); L(mth('ADD',mth('MULTIPLY',dt_,.5),.5),rr.inputs[0]); L(rr.outputs[0],b.inputs['Base Color']); sset(b,Roughness=.16,Coat_Weight=.4)
ce=simple('White glaze',(.86,.85,.82),.10,Coat_Weight=.5); lathe('Mug outside',[(MR-.22,.02),(MR-.12,.03),(MR+.02,.14),(MR+.075,.32),(MR+.085,MH-.12)],m,st,96); lathe('Mug inside',[(MR+.085,MH-.12),(MR+.08,MH-.03),(MR+.05,MH),(MR+.01,MH-.02),(MR,MH-.10),(MR,.34),(MR-.10,.16),(MR-.35,.10),(0.001,.10)],ce,st,96)
hd_=Acc(); pth=cr([V(MR+.02,0,MH-.30),V(MR+.42,0,MH-.24),V(MR+.68,0,MH-.62),V(MR+.55,0,MH-1.02),V(MR+.03,0,MH-1.22)],48); tube(hd_,pth,np.full(48,.115),[V(1,1,1)]*48,18,up=V(0,1,0)); o=hd_.obj('Mug handle',ce,st); o.rotation_euler=(0,0,math.radians(-52))
g,_=kit.bird(s,'grey','馬克杯'); w,_=kit.bird(s,'white','馬克杯'); G=Actor(g,lib,FW(-28,.20),-28); W=Actor(w,lib,(-3.35,-.35,0),72)
G.play('MugSoak'); a0=-28
for k_,(da) in enumerate((58,-95)):
    G.key(G.t+4); r0=G.rot; f0=G.t; G.play('MugSplash',repeat=2)
    for u_ in(.33,.66,1.): q_=r0+da*float(ss(0,1,u_)); G.key(f0+4+90*u_,FW(q_,.20),q_)
    G.play('MugSoak')
G.play('MugStandUp'); f0=G.t; r0=G.rot; RIM=(.68,-(MR+.045)*math.sqrt(1-(.68/(MR+.045))**2),MH); P9=G.loc; G.play('Hop',scale=1.25); 
for f_,p_,q_ in((5,tuple(P9),0),(8,(P9[0]*.6+.04,P9[1]*.6-.05,1.05),.25),(11,(.22,-.42,1.88),.6),(13.5,(.50,-.92,1.94),.85),(16,RIM,1.)): G.key(f0+f_,p_,r0+(28-r0)*q_)
G.g+=[(f0,0.),(f0+8,0.),(f0+15,.9)]; G.play('Shake').play('LookAround',frames=70)
W.play('LookAround',frames=60).play('CuriousTilt').until(92); W.play('Recoil').play('Shake').hop((-3.9,-.75,0),85,1).play('PreenBreast',repeat=1).play('CuriousTilt').play('LookAround',frames=60); t=max(G.t,W.t); G.done(t); W.done(t); s.frame_end=t
box9=(0,0,MR*.86,MR*.86,MH,MW); dr=[]; ch=[(0,.10)]
for f,n in G.marks:
    k=n.split()[0]; win={'37':(29,41,2,.5),'38':(5,36,20,1.),'39':(8,16,8,.6),'11':(6,24,9,.6)}.get(k)
    if not win: continue
    L_=int(lib[n].frame_end); rep=[st_.repeat for st_ in G.tr.strips if int(st_.frame_start)==f][0]
    for r_ in range(int(rep)):
        q0=f+r_*L_; ch+=[(q0+win[0]-2,.10),(q0+win[0]+4,.75*win[3]),(q0+win[1]-2,.75*win[3]),(q0+min(L_,win[1]+10),.12)] if k!='11' else []
        for i in range(win[0],win[1]):
            for _ in range(rng.poisson(win[2])):
                ph=rng.random()*2*math.pi; R_=rng.uniform(.55,1.0); u=V(math.cos(ph),math.sin(ph),0); base=V(0,0,MW+.05) if k!='11' else V(*RIM)+V(0,0,rng.uniform(.6,1.6)); sp_=rng.uniform(1.5,8.5)*win[3]; up=(rng.uniform(17,31) if k!='11' else rng.gamma(4,2))*win[3]+3
                dr.append((q0+i+rng.random(),base+u*R_*(.9 if k!='11' else .7),V(u[0]*sp_,u[1]*sp_,min(up,34)),float(np.clip(rng.lognormal(-3.4,.40),.016,.08)),box9))
wd2={f:v for f,v in ch if f>=0}; water_surface('Mug water',st,MR-.01,MR-.01,MR-.011,wat,(0,0,MW),sorted(wd2.items())); splash('Mug splash',st,drop,dr,.012)
area(st,'Kitchen light',(-3,-3,9),(0,0,.8),3.5,1000,(1,.96,.90)); area(st,'Fill',(6,-8,4),(0,0,1),5,330,(.96,.98,1),glossy=False); area(st,'Rim',(4,5,6),(0,0,1.4),3,360,(1,.95,.88))
camera(s,st,[(0,(-1.4,-12.2,6.2),(-1.45,0,1.05)),(110,(-.6,-11.4,6.2),(-1.35,0,1.10)),(f0,(-.4,-11.8,5.4),(-1.45,0,1.45)),(t,(-.9,-13.0,4.6),(-1.5,-.2,1.75))],46,1.6)

# ============================================================ finish
for sc in list(bpy.data.scenes):
    if sc is home: continue
    sc.frame_set(0) if False else None
bpy.data.scenes.remove(home); bpy.context.window_manager
for a in bpy.data.objects:
    if a.name.startswith('dummy'): bpy.data.objects.remove(a)
for ws in bpy.data.screens:
    for ar in ws.areas:
        if ar.type=='VIEW_3D': ar.spaces[0].region_3d.view_perspective='CAMERA'; ar.spaces[0].shading.type='MATERIAL'
os.makedirs(os.path.dirname(OUT),exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True); print('saved',OUT,[(x.name,x.frame_end) for x in bpy.data.scenes])
