"""Action library. Rotations are degrees about the bird's own axes: X+ = nose down, Y+ = lean left, Z+ = turn left."""
from rig import *
import random
Z6=(0.,)*6
NEUTRAL=dict(root=(0,0,0),body=Z6,neck=Z6,head=(0,0,0),jaw=0.,tail=(0,0),fL=(0,0,0,0,0),fR=(0,0,0,0,0),wL=(0,0,0),wR=(0,0,0),fore=(0,0),hand=(0,0),s=(0,0),fan=0.,blink=0.,fluff=0.,curl=0.)
def P_(base=None,**k): d=dict(NEUTRAL if base is None else base); d.update(k); return d
def rotm(rx,ry,rz): r=math.radians; return Matrix.Rotation(r(rz),3,'Z')@Matrix.Rotation(r(ry),3,'Y')@Matrix.Rotation(r(rx),3,'X')
def make_action(name,keys,rest,loop=False,interp='BEZIER',desc=''):
    keys=sorted(keys,key=lambda k:k[0]); fr=[k[0] for k in keys]; act=bpy.data.actions.new(name); act.use_fake_user=True; cb,sl=channelbag(act)
    def bone(bn,locs=None,rots=None,local=False):
        R=Matrix([list(map(float,r[:3])) for r in rest[bn][:3]]); pb=f'pose.bones["{bn}"].'
        if locs is not None:
            l=np.array([list(R.transposed()@Vector(x)) for x in locs])
            for i in range(3): fcurve(cb,pb+'location',i,fr,l[:,i],interp,bn)
        if rots is not None:
            qs=[];pq=None
            for x in rots:
                m=rotm(*x); q=(m if local else R.transposed()@m@R).to_quaternion()
                if pq is not None and q.dot(pq)<0: q=-q
                pq=q; qs.append(q)
            for i in range(4): fcurve(cb,pb+'rotation_quaternion',i,fr,[q[i] for q in qs],interp,bn)
    K=[k[1] for k in keys]
    bone('root',[k['root'] for k in K],[(0,0,0)]*len(K))
    for b in('body','neck'): bone(b,[k[b][:3] for k in K],[k[b][3:] for k in K])
    bone('head',None,[k['head'] for k in K]); bone('jaw',None,[(k['jaw'],0,0) for k in K]); bone('tail',None,[(k['tail'][0],0,k['tail'][1]) for k in K])
    for S,sg,j in(('L',1,0),('R',-1,1)):
        bone(f'foot_ctrl.{S}',[k['f'+S][:3] for k in K],[(k['f'+S][3],0,k['f'+S][4]) for k in K])
        bone(f'wing_root.{S}',None,[(k['w'+S][2],sg*k['w'+S][0],-sg*k['w'+S][1]) for k in K],True)      # flap (+up), sweep (+forward), twist (+leading edge up)
        bone(f'arm_fore.{S}',None,[(k['fore'][j],0,0) for k in K],True); bone(f'arm_hand.{S}',None,[(k['hand'][j],0,0) for k in K],True)
    for p,g in(('spread_L',lambda k:k['s'][0]),('spread_R',lambda k:k['s'][1]),('tail_fan',lambda k:k['fan']),('blink',lambda k:k['blink']),('fluff',lambda k:k['fluff']),('toe_curl',lambda k:k['curl'])): fcurve(cb,f'["{p}"]',0,fr,[g(k) for k in K],interp,'滑桿')
    act.use_frame_range=True; act.frame_start=fr[0]; act.frame_end=fr[-1]; act.use_cyclic=loop
    act.asset_mark(); act.asset_data.description=desc; act.asset_data.tags.new('java sparrow'); return act

def track(n,base,**ch):
    """Combine independent sparse channels into full poses. ch[name]=[(frame,value),...] linear/held between keys."""
    fs=sorted({0,n}|{f for v in ch.values() for f,_ in v}); out=[]
    for f in fs:
        p=dict(base)
        for k,v in ch.items():
            v=sorted(v,key=lambda x:x[0]); a=[x for x in v if x[0]<=f]; b=[x for x in v if x[0]>=f]
            if not a: val=v[0][1]
            elif not b: val=v[-1][1]
            else:
                (f0,x0),(f1,x1)=a[-1],b[0]; t=0 if f1==f0 else (f-f0)/(f1-f0); t=t*t*(3-2*t)
                val=x0+(x1-x0)*t if not isinstance(x0,tuple) else tuple(p0+(p1-p0)*t for p0,p1 in zip(x0,x1))
            p[k]=val
        out.append((f,p))
    return out
def saccades(seq,move=3):
    """head looks: hold, then snap to the next direction in a few frames, as real birds do"""
    o=[]; prev=None
    for f,v in seq:
        if prev is not None: o.append((f-move,prev))
        o.append((f,v)); prev=v
    return o
def blinks(*fr): return [x for f in fr for x in((f-1.5,0.),(f,1.),(f+2,0.))]
FLYB=dict(body=(0,0,0,30,0,0),neck=(0,0,0,-8,0,0),head=(-20,0,0),fL=(-.07,.56,.60,115,0),fR=(.07,.56,.60,115,0),curl=.9,s=(1,1),fan=.35,tail=(-6,0))
def flap(ph,amp=1.,**over):
    """ph 0..1: 0 = top of stroke, .5 = bottom. Upstroke folds the wing part way and lags at the tip."""
    c=math.cos(2*math.pi*ph); up=max(0,-math.sin(2*math.pi*ph)); dn=max(0,math.sin(2*math.pi*ph)); a=8+58*c*amp; sw=(-4+20*(1-c)/2-6*up)*amp; tw=(-10*dn+16*up)*amp
    p=P_(**FLYB); p.update(wL=(a,sw,tw),wR=(a,sw,tw),fore=(8*dn-14*up,)*2,hand=(16*dn-30*up,)*2,s=(1-.38*up*amp,)*2); b=list(FLYB['body']); b[2]=-.05*c*amp; p['body']=tuple(b); p.update(over); return p
def mixp(a,b,t):
    o={}
    for k in a: o[k]=a[k]+(b[k]-a[k])*t if not isinstance(a[k],tuple) else tuple(x+(y-x)*t for x,y in zip(a[k],b[k]))
    return o

def library(rest):
    A={}; add=lambda n,k,loop=False,d='':A.__setitem__(n,make_action(n,k,rest,loop,desc=d))
    N=NEUTRAL; rnd=random.Random(3)
    br=lambda n,a,k=2:[(round(n*i/(2*k)),a*(i%2)) for i in range(2*k+1)]
    add('01 待機 Idle',track(120,N,fluff=br(120,.16),body=[(0,Z6),(30,(0,0,-.012,0,0,0)),(60,Z6),(90,(0,0,-.012,0,0,0)),(120,Z6)],head=saccades([(0,(0,0,0)),(18,(4,0,28)),(40,(-4,6,12)),(58,(2,-5,-30)),(84,(8,0,-14)),(104,(0,0,0)),(120,(0,0,0))]),neck=saccades([(0,Z6),(18,(0,0,0,0,0,10)),(58,(0,0,0,0,0,-12)),(104,Z6),(120,Z6)]),blink=blinks(12,54,100),tail=[(0,(0,0)),(66,(0,0)),(69,(9,0)),(74,(-3,0)),(80,(0,0)),(120,(0,0))]),True,'站著呼吸、轉頭、眨眼、抖尾巴，可循環')
    add('02 張望 LookAround',track(100,N,head=saccades([(0,(0,0,0)),(8,(0,8,52)),(28,(-6,0,70)),(42,(4,-6,-10)),(54,(0,-10,-56)),(74,(-8,0,-72)),(90,(0,0,0)),(100,(0,0,0))]),neck=saccades([(0,Z6),(8,(0,-.02,.05,-4,0,24)),(42,(0,-.03,.06,-6,0,0)),(54,(0,-.02,.05,-4,0,-24)),(90,Z6),(100,Z6)]),blink=blinks(41,89),body=[(0,Z6),(10,(0,0,.05,-5,0,4)),(50,(0,0,.05,-5,0,0)),(80,(0,0,.05,-5,0,-4)),(94,Z6),(100,Z6)]),True,'伸長脖子警覺地左右看')
    add('03 歪頭 CuriousTilt',track(70,N,head=saccades([(0,(0,0,0)),(8,(5,18,10)),(32,(2,-12,-6)),(58,(0,0,0)),(70,(0,0,0))],4),neck=saccades([(0,Z6),(8,(0,-.04,0,8,6,4)),(32,(0,-.04,0,8,-6,-4)),(58,Z6),(70,Z6)],4),blink=blinks(24,56)),False,'好奇地歪頭看')
    cr=P_(body=(0,.02,-.15,10,0,0),neck=(0,.04,-.05,4,0,0),head=(-12,0,0),tail=(8,0)); pu=P_(root=(0,0,.03),body=(0,-.05,.13,2,0,0),neck=(0,0,.03,-4,0,0),head=(0,0,0),tail=(-10,0),s=(.05,.05))
    air=P_(body=(0,0,.05,4,0,0),fL=(0,.05,.02,22,0),fR=(0,.05,.02,22,0),curl=.35,tail=(-6,0),head=(-4,0,0),s=(.07,.07)); tch=P_(body=(0,0,.02,2,0,0),fL=(0,-.07,.0,-6,0),fR=(0,-.07,0,-6,0),tail=(6,0))
    def hop(dy,h=.24): 
        f=lambda p,y,z:P_(p,root=(0,-dy*y,z)); return [(0,N),(4,cr),(6,f(pu,0,0)),(8,f(air,1/3,h*8/9)),(9,f(air,.5,h)),(10,f(air,2/3,h*8/9)),(12,f(tch,1,0)),(14,f(P_(cr,body=(0,-.02,-.12,9,0,0),fL=N['fL'],fR=N['fR']),1,0)),(18,f(N,1,0))]
    add('04 原地跳 Hop',hop(0),True,'雙腳跳一下；路徑在第 6–12 格移動'); add('05 往前跳 HopForward',hop(1.1),False,'往前跳 1.1 單位（含位移，結束後把物件往前移 1.1）')
    st=lambda a,b,c,**k:P_(root=(a,0,0),fL=(b[0],0,b[1],0,0),fR=(c[0],0,c[1],0,0),**k)
    add('06 側移 SideStep',[(0,N),(3,st(.12,(.12,.10),(-.12,0),body=(0,0,.01,0,-5,0))),(6,st(.22,(.18,0),(-.22,0),body=(0,0,-.02,0,0,0))),(9,st(.33,(.07,0),(-.16,.10),body=(0,0,.01,0,5,0))),(12,st(.40,(0,0),(0,0),body=(0,0,-.02,0,0,0))),(16,st(.40,(0,0),(0,0)))],False,'沿樹枝往左踏一步 0.4 單位')
    dn=P_(body=(0,-.10,-.16,64,0,0),neck=(0,0,.10,22,0,0),head=(18,0,0),tail=(-10,0)); d2=P_(dn,body=(0,-.12,-.22,70,0,0),neck=(0,0,.13,26,0,0),head=(22,0,0),jaw=16); d3=P_(dn,body=(0,-.10,-.19,67,0,0),jaw=0)
    ch=P_(body=(0,0,-.03,6,0,0),head=(-6,0,8))
    add('07 啄食 Peck',[(0,N),(6,dn),(8,d2),(10,d3),(13,P_(dn,jaw=12,neck=(0,0,.10,22,0,8),head=(18,0,10))),(15,d2),(17,d3),(20,P_(dn,jaw=10)),(22,P_(d2,neck=(0,0,.13,26,0,-8))),(24,d3),(32,ch)]+[(33+i*2,P_(ch,jaw=14*(i%2))) for i in range(8)]+[(56,N)],True,'低頭啄三下，抬頭嚼')
    dk=P_(d2,jaw=8); up=P_(body=(0,.04,0,-14,0,0),neck=(0,0,.04,-16,0,0),head=(-36,0,0))
    add('08 喝水 Drink',[(0,N),(8,dk),(12,P_(dk,jaw=14)),(15,P_(dk,jaw=3)),(24,up),(26,P_(up,jaw=10)),(29,P_(up,jaw=0)),(32,P_(up,jaw=8)),(35,P_(up,jaw=0)),(44,N)],True,'低頭含水再仰頭吞')
    pr=P_(body=(0,0,-.03,-2,-4,-8),neck=(.05,.05,-.04,8,6,56),head=(26,8,92),s=(.10,0),wL=(6,0,0),fluff=.45); pk=[(12+i*3,P_(pr,head=(26+7*(i%2),8+4*math.sin(i),92+5*math.sin(i*1.7)),jaw=11*(i%2),neck=(.05,.05,-.04-.02*(i%2),8+3*math.sin(i*.9),6,56))) for i in range(14)]
    add('09 理毛 Preen',[(0,N)]+pk+[(62,N),(70,N)],True,'回頭梳理左翅膀')
    wst=P_(body=(-.06,-.03,.0,8,-9,-4),neck=(0,0,0,0,6,0),head=(0,4,4),wL=(-26,-30,-8),fore=(-6,0),hand=(-8,0),s=(1,0),fL=(.10,.42,.20,95,0),curl=.0,fan=.55,tail=(4,14))
    add('10 伸展 Stretch',[(0,N),(8,P_(body=(-.05,0,-.03,2,-5,0))),(22,wst),(34,P_(wst,wL=(-30,-34,-8),fan=.7)),(44,P_(body=(-.02,0,-.03,2,-3,0))),(54,P_(body=(0,0,.05,-6,0,0),wL=(34,0,0),wR=(34,0,0),s=(.42,.42),neck=(0,-.03,.05,-4,0,0))),(62,P_(body=(0,0,.05,-6,0,0),wL=(36,0,0),wR=(36,0,0),s=(.42,.42),neck=(0,-.03,.05,-4,0,0))),(74,N)],False,'單邊翅膀和腳往後伸，再雙翅上舉')
    sh=[(6+i*2,P_(fluff=1.,body=(0,0,.02,4,7*(-1)**i,4*(-1)**i),head=(4,24*(-1)**(i+1),0),neck=(0,0,0,0,8*(-1)**i,0),s=(.10,.10),wL=(8+5*(-1)**i,0,0),wR=(8-5*(-1)**i,0,0),tail=(0,14*(-1)**i),fan=.4,blink=.7)) for i in range(9)]
    add('11 抖毛 Shake',[(0,N),(4,P_(fluff=.8,body=(0,0,-.02,4,0,0)))]+sh+[(30,P_(fluff=.6)),(44,N)],False,'蓬起全身抖一抖')
    # flight
    F=6
    add('12 飛行循環 FlyLoop',[(i,flap(i/F)) for i in range(F+1)],True,'原地拍翅循環，移動交給物件路徑')
    hv=lambda i:P_(flap(i/F),body=(0,0,.0-.04*math.cos(2*math.pi*i/F),-6,0,0),neck=(0,0,0,4,0,0),head=(4,0,0),fan=.9,tail=(14,0),fL=(0,.18,.30,45,0),fR=(0,.18,.30,45,0),curl=.6)
    add('13 懸停 Hover',[(i,hv(i)) for i in range(F+1)],True,'身體直立拍翅停在空中')
    gl=P_(**FLYB,wL=(10,4,0),wR=(10,4,0),hand=(5,5)); gl['fan']=.6
    add('14 滑翔 Glide',[(0,gl),(20,P_(gl,wL=(13,4,1),wR=(7,4,-1),body=(0,0,.02,30,4,0))),(40,P_(gl,wL=(7,4,-1),wR=(13,4,1),body=(0,0,.0,30,-4,0))),(60,gl)],True,'展翅滑翔，微微側傾')
    bd=P_(**FLYB); bd.update(s=(0,0),fan=0.)
    add('15 收翅彈射 Bound',[(0,flap(0)),(3,mixp(flap(0),bd,.8)),(5,bd),(11,bd),(14,mixp(bd,flap(0),.75)),(16,flap(0))],False,'雀類飛行時收翅滑行的瞬間，接在飛行循環之間')
    leap=P_(body=(0,-.06,.19,-6,0,0),neck=(0,-.02,.04,0,0,0),head=(2,0,0),wL=(66,-4,6),wR=(66,-4,6),s=(1,1),fan=.5,tail=(8,0))
    to=[(0,N),(5,P_(cr,body=(0,.03,-.19,14,0,0))),(8,P_(cr,body=(0,0,-.10,4,0,0),s=(.55,.55),wL=(30,0,0),wR=(30,0,0),fan=.3)),(10,leap)]
    ref=P_(leap,fL=(0,.10,.06,30,0),fR=(0,.10,.06,30,0),curl=.5)
    for i in range(1,13):
        b=flap(i/F); t=ss(0,1,i/12); q=mixp(ref,b,float(t)); q.update(wL=b['wL'],wR=b['wR'],fore=b['fore'],hand=b['hand'],s=b['s']); to.append((10+i,q))
    add('16 起飛 TakeOff',to,False,'蹲下、蹬腿、拍翅升空；物件從第 10 格開始移動，第 22 格接飛行循環')
    ld=[]; brk=P_(body=(0,.02,.05,-24,0,0),neck=(0,-.02,.0,14,0,0),head=(12,0,0),fL=(0,-.20,.12,-22,0),fR=(0,-.20,.12,-22,0),fan=1.,tail=(16,0),s=(1,1),curl=.1)
    for i in range(13):
        b=flap(i/F); t=ss(0,.75,i/12); q=mixp(b,brk,float(t)); q.update(wL=(b['wL'][0],b['wL'][1]+14*float(t),b['wL'][2]+20*float(t)),fore=b['fore'],hand=b['hand'],s=b['s']); q['wR']=q['wL']; ld.append((i,q))
    ld+=[(14,P_(body=(0,.02,-.12,-4,0,0),wL=(58,8,10),wR=(58,8,10),s=(.95,.95),fan=.8,tail=(12,0),head=(4,0,0))),(17,P_(cr,s=(.6,.6),wL=(40,0,0),wR=(40,0,0),fan=.4,tail=(-8,0))),(21,P_(body=(0,0,.03,-3,0,0),s=(.08,.08),wL=(6,0,0),wR=(6,0,0),tail=(10,0))),(25,P_(body=(0,0,-.02,1,0,0),tail=(-5,0))),(30,N)]
    add('17 降落 Land',ld,False,'仰身煞車、伸腳、落地收翅；物件在第 13 格到位')
    # Short chirps in two phrases, with a silent breath and trailing tail response.
    notes=[(5,11,4),(12,17,5),(19,9,3),(32,14,5),(40,18,6),(50,12,4)]
    jaw=[(0,0.)]
    for t,angle,length in notes:
        jaw.extend([(t,0.),(t+1.5,angle),(t+length,0.)])
    sing=track(60,N,jaw=jaw,
        body=[(0,Z6),(8,(0,-.01,.04,-5,0,0)),(26,(0,0,.005,-1,0,0)),
              (36,(0,0,.052,-7,0,1)),(51,(0,0,.028,-4,0,0)),(60,Z6)],
        head=[(0,(0,0,0)),(6,(-9,2,4)),(20,(-6,1,4)),(26,(-1,0,-5)),
              (34,(-10,-3,-7)),(47,(-7,0,-6)),(60,(0,0,0))],
        fluff=[(0,0.),(11,.16),(27,.025),(40,.19),(60,0.)],
        tail=[(0,(0,0)),(12,(5,0)),(26,(-2,0)),(43,(6,2)),(60,(0,0))],blink=blinks(27))
    add('18 鳴唱 Sing',sing,True,'挺胸張嘴唱歌')
    # Uneven intervals. Compress the legs first, then release and absorb landing.
    da=[(0,N)]
    for t,h,turn in [(5,.095,3),(16,.068,-2),(30,.115,4),(40,.06,-3)]:
        bow=P_(body=(0,0,-.07,6,0,0),neck=(0,0,0,5,0,0),head=(8,turn,0),
               tail=(5,turn),fluff=.24)
        da.extend([(t-2,bow),(t,P_(bow,body=(0,0,.035,1,0,0),jaw=6)),
                   (t+2,P_(bow,root=(0,0,h),body=(0,0,.04,-3,0,0),jaw=13,
                           curl=.18,tail=(-7,turn),head=(11,turn,0))),
                   (t+4,P_(bow,body=(0,0,.015,0,0,0),tail=(-4,0))),
                   (t+6,P_(bow,tail=(8,-turn)))])
    da.append((48,N))
    add('19 求偶舞 Dance',da,True,'文鳥求偶：低頭蓬胸，一邊唱一邊上下彈跳')
    sl=P_(body=(0,.02,-.17,-4,0,0),neck=(0,.10,-.17,2,0,0),head=(10,0,0),blink=1.,fluff=1.)
    add('20 睡覺 Sleep',[(0,sl),(45,P_(sl,fluff=.82,body=(0,.02,-.18,-4,0,0))),(90,sl)],True,'縮脖子蓬成一顆球，閉眼呼吸')
    add('21 打瞌睡 DozeOff',[(0,N),(20,P_(blink=.6,fluff=.4,body=(0,0,-.05,0,0,0),neck=(0,.04,-.05,4,0,0),head=(8,0,0))),(26,P_(blink=.2,fluff=.4,body=(0,0,-.05,0,0,0),neck=(0,.03,-.04,2,0,0),head=(2,0,0))),(50,P_(sl,blink=.9,fluff=.8)),(60,sl)],False,'從站立慢慢睡著，接「睡覺」')
    wf=[]
    for i in range(0,37): 
        e=float(ss(0,5,i)*ss(36,30,i)); b=flap(i/4); wf.append((i,P_(body=(0,-.02*e,.06*e-.02*math.cos(i*math.pi/2)*e,-10*e,0,0),head=(6*e,0,0),wL=tuple(x*e*.8 for x in b['wL']),wR=tuple(x*e*.8 for x in b['wR']),fore=tuple(x*e for x in b['fore']),hand=tuple(x*e for x in b['hand']),s=tuple(x*e for x in b['s']),fan=.7*e)))
    add('22 站著拍翅 WingFlap',wf,False,'腳不離地快速拍翅暖身')
    ks=P_(body=(0,-.10,-.02,16,0,0),neck=(0,-.08,.02,6,0,0),head=(-16,0,0)); 
    add('23 碰嘴 BeakTouch',[(0,N),(8,ks)]+[(10+i*3,P_(ks,jaw=8*(i%2),head=(-16+3*(i%2),10*math.sin(i*1.3),4*math.sin(i)))) for i in range(9)]+[(44,N)],False,'往前探身輕碰對方的喙')
    # bathing, timed from the reference video (30 fps)
    soak=P_(body=(0,.05,-.29,17,0,0),neck=(0,0,.0,-6,0,0),head=(-6,0,0),tail=(24,0),fan=.85,fluff=.35,s=(.16,.16),wL=(-4,-4,0),wR=(-4,-4,0))
    def bflap(i,per,cen,amp,sp,roll=0.):
        c=math.cos(2*math.pi*i/per); a=cen+amp*c; return dict(wL=(a+roll,-10-8*c,-6*c),wR=(a-roll,-10-8*c,-6*c),fore=(6*c,6*c),hand=(-14*c,-14*c),s=(sp-.12*c,sp-.12*c))
    sk=[(0,soak),(14,P_(soak,head=(-2,4,26),neck=(0,0,0,-6,0,8),fan=.7)),(17,P_(soak,head=(4,-4,-18))),(30,P_(soak,head=(2,-6,-22),tail=(20,10)))]
    for i in range(12): sk.append((34+i,P_(soak,body=(0,.05,-.27,15,5*math.sin(i*1.9),0),tail=(24,12*math.sin(i*2.1)),fan=1.,**bflap(i,3,-2,13,.34))))
    sk+=[(49,soak),(66,P_(soak,head=(10,8,34),neck=(0,0,0,0,0,10),fan=.75)),(82,P_(soak,head=(6,6,30))),(90,soak)]
    add('24 泡水 BathSoak',sk,True,'蹲在水裡，肚子泡水、尾巴張開，偶爾抖兩下翅膀')
    dunk=dict(body=(0,.02,-.37,56,0,0),neck=(0,0,.05,24,0,0),head=(12,0,0),tail=(26,0),fan=.6,fluff=.4,curl=0.)
    dk_=[(0,soak),(4,P_(soak,body=(0,0,-.30,30,0,0),neck=(0,0,0,6,0,0),head=(4,0,0)))]
    for i in range(7,31):
        e=float(ss(4,9,i)*ss(33,28,i)); q=mixp(P_(soak),P_(**dunk),e); r=math.sin(i*.72); b=list(q['body']); b[3]+=7*math.sin(i*1.15)*e; b[4]=17*r*e; b[5]=8*math.cos(i*.72)*e; q['body']=tuple(b); q['head']=(q['head'][0]+8*math.sin(i*1.6)*e,14*math.sin(i*1.9)*e,22*math.sin(i*1.35)*e); q['tail']=(q['tail'][0]+10*math.sin(i*1.2)*e,14*math.sin(i*.9)*e); q['blink']=e
        q.update(bflap(i,3,14,44*e+6,.24+.52*e,9*r*e)); dk_.append((i,q))
    dk_+=[(33,P_(soak,body=(0,.05,-.24,-2,0,0),neck=(0,.02,.04,-18,0,0),head=(-20,0,0),blink=.8)),(35,P_(soak,neck=(0,0,.02,-10,0,0),head=(-8,20,24))),(37,P_(soak,neck=(0,0,.02,-10,0,0),head=(-8,-20,-24))),(39,P_(soak,head=(-6,16,18))),(41,P_(soak,head=(-6,-8,-10))),(48,soak)]
    add('25 潛頭拍水 BathDunk',dk_,True,'頭胸壓進水裡、尾巴翹高、翅膀猛拍，最後甩頭')
    fu=[]
    for i in range(0,41):
        e=float(ss(0,5,i)*ss(40,34,i)); r=math.sin(i*.55); q=mixp(P_(soak),P_(soak,body=(0,.08,-.27,-5,0,0),neck=(0,-.02,.03,-6,0,0),head=(4,0,0),tail=(4,0),fan=.8),e); b=list(q['body']); b[4]=15*r*e; b[5]=12*math.cos(i*.4)*e-12*e; b[2]+=.035*math.sin(i*2.1)*e; q['body']=tuple(b); q['tail']=(q['tail'][0]+8*math.sin(i*1.3)*e,18*math.sin(i*.8)*e); q['head']=(q['head'][0],-8*r*e,-10*math.cos(i*.4)*e+10*e)
        w=bflap(i,3 if i<28 else 4,2,30*e+3,.18+.42*e,12*r*e); q.update(w); fu.append((i,q))
    add('26 濺水拍翅 BathFlutter',fu,True,'抬著頭坐在水裡，半開翅膀猛拍、身體左右扭')
    add('27 蹲進水裡 BathEnter',[(0,N),(6,P_(body=(0,0,-.10,8,0,0),head=(14,0,0))),(9,P_(body=(0,.02,-.14,10,0,0),head=(6,10,14))),(16,P_(soak,s=(.3,.3),tail=(30,0))),(22,soak)],False,'從站立蹲進水裡，接「泡水」')
    add('28 從水裡站起 BathStandUp',[(0,soak),(6,P_(soak,body=(0,.03,-.14,6,0,0),fan=.4)),(9,P_(body=(0,0,.03,-4,9,0),head=(0,-18,0),fluff=.5)),(11,P_(body=(0,0,.03,-4,-9,0),head=(0,18,0),fluff=.5)),(13,P_(body=(0,0,.02,-3,6,0),head=(0,-12,0),fluff=.4)),(20,N)],False,'從泡水姿勢站起來甩一下，可接起飛或跳')
    add('29 睡醒 WakeUp',[(0,sl),(10,P_(sl,blink=.4,fluff=.8)),(14,P_(sl,blink=.9,fluff=.8)),(22,P_(blink=.1,fluff=.5,body=(0,0,-.06,0,0,0),head=(-6,14,10))),(32,P_(body=(0,0,.05,-8,0,0),neck=(0,-.02,.05,-8,0,0),head=(-8,0,0),jaw=16,blink=.5,s=(.10,.10))),(38,P_(body=(0,0,.04,-6,0,0),jaw=0)),(46,N)],False,'醒來打個呵欠，接「待機」')
    return A

def duet(rest, actor, grey):
    """Place the actual upper beak tip at two shared world-space targets.
    Solve in the parent's frame so only the neck translation needs correction.
    Both feet stay on their original IK targets throughout the approach.
    """
    mesh = next(o.data for o in actor.ao.children if o.name.endswith(' beak'))
    tip = min(mesh.vertices, key=lambda v: v.co.y).co.copy()
    C, N, H = (Vector(rest[k][:3,3]) for k in ('body','neck','head'))
    world_to_local = rotm(0,0,-actor.rot)
    sign = 1 if grey else -1
    def touch(z, pitch, lean, twist):
        target = Vector((-.045-sign*.001, -.176, z))
        local = world_to_local @ (target-Vector(actor.loc))
        shift = Vector((0,-.055,-.024))
        rb = rotm(lean,0,0)
        rn = rotm(3,0,0)
        head = (pitch-lean-3,twist,0)
        d = C + rb.transposed() @ (local-C-shift) - N - rn @ (H-N+rotm(*head) @ (tip-H))
        return P_(body=(*shift,lean,0,0),neck=(*d,3,0,0),head=head,
                  tail=(-lean*.62,twist*.4),fluff=.09)
    first = touch(1.961, 2 if grey else 5, 9 if grey else 8, 3 if grey else -2)
    second = touch(2.004, 0 if grey else 3, 10 if grey else 9, -2 if grey else 3)
    see = P_(head=(4,7,-5) if grey else (2,-6,6),tail=(3,1),fluff=.08)
    back = P_(head=(-5,-4,-9) if grey else (-3,5,8),neck=(0,.025,.032,-2,0,0),
              body=(0,.018,0,-2,0,0),tail=(6,-3),fluff=.15)
    keys = [(0,NEUTRAL),(5 if grey else 9,see),
            (11 if grey else 14,mixp(see,first,.55 if grey else .35)),
            (18,first),(20,first),(25 if grey else 27,mixp(see,first,.39 if grey else .68)),
            (31,second),(32,second),(38 if grey else 36,back),
            (43 if grey else 46,P_(back,blink=1.)),(46 if grey else 49,back),(56,NEUTRAL)]
    a=make_action('平台 • '+('探喙' if grey else '回應'),keys,rest)
    a.asset_clear()
    actor.lib[a.name]=a
    actor.play(a.name)
    del actor.lib[a.name]
