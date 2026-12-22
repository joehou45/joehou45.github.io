"""Turn the geometry arrays into a reusable rigged bird: shared mesh data + one armature that both birds use."""
from common import *
from mathutils import Quaternion
PROPS=dict(spread_L='左翼展開',spread_R='右翼展開',tail_fan='尾羽張開',blink='閉眼',fluff='蓬毛',crest='豎起頭羽',toe_curl='腳趾蜷起（動作用）',grip='抓握樹枝（手動，動作不會改）',feather_density='視窗羽毛密度（算圖永遠 100%）')
M4=lambda a:Matrix([list(map(float,r)) for r in a])
def np4(m): return np.array(m)
def channelbag(act,kind='OBJECT',slot='Bird'):
    sl=act.slots[0] if len(act.slots) else act.slots.new(kind,slot); la=act.layers[0] if len(act.layers) else act.layers.new('Layer'); st=la.strips[0] if len(la.strips) else la.strips.new(type='KEYFRAME'); return st.channelbag(sl,ensure=True),sl
def fcurve(cb,path,idx,fr,val,interp='BEZIER',group=None):
    f=cb.fcurves.new(path,index=idx); n=len(fr); f.keyframe_points.add(n); f.keyframe_points.foreach_set('co',np.c_[fr,val].astype(np.float32).ravel()); en={'CONSTANT':0,'LINEAR':1,'BEZIER':2}[interp]
    f.keyframe_points.foreach_set('interpolation',[en]*n)
    if interp=='BEZIER': f.keyframe_points.foreach_set('handle_left_type',[4]*n); f.keyframe_points.foreach_set('handle_right_type',[4]*n); f.auto_smoothing='NONE'
    if group: 
        g=cb.groups.get(group) or cb.groups.new(group); f.group=g
    f.update(); return f

def make_armature(bones,spreadM,fanM):
    ad=bpy.data.armatures.new('Java sparrow rig'); ao=bpy.data.objects.new('tmp_rig',ad); bpy.context.scene.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
    for n,(M,L,p) in bones.items():
        e=ad.edit_bones.new(n); e.head=(0,0,0); e.tail=(0,L,0); e.matrix=M4(M); e.length=L
    for n,(M,L,p) in bones.items():
        if p: ad.edit_bones[n].parent=ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    ctl=('root','body','neck','head','jaw','tail','foot_ctrl','wing_root','hock_pole'); C1=ad.collections.new('控制骨（動畫用這些）'); C2=ad.collections.new('翅膀手臂'); C3=ad.collections.new('自動骨（不用碰）')
    for b in ad.bones:
        k=b.name.split('.')[0]; c=C1 if k in ctl else (C2 if k.startswith('arm_') else C3); c.assign(b); b.use_deform=k not in('root','foot_ctrl','wing_root','hock_pole')
        b.color.palette='THEME04' if b.name.endswith('.L') else ('THEME01' if b.name.endswith('.R') else 'THEME09')
    C3.is_visible=False; ad.display_type='STICK'
    rest={b.name:np4(b.matrix_local) for b in ad.bones}
    # helper actions: spread wings, fan tail, curl toes  (frame 0 = off, frame 10 = on)
    def helper(name,targets):
        act=bpy.data.actions.new(name); act.use_fake_user=True; cb,sl=channelbag(act)
        for bn,B in targets.items():
            m=M4(B); q=m.to_quaternion(); q=q if q.w>=0 else -q; l=m.to_translation(); pb=f'pose.bones["{bn}"].'
            for i in range(3): fcurve(cb,pb+'location',i,[0,10],[0,l[i]],'LINEAR',bn)
            for i in range(4): fcurve(cb,pb+'rotation_quaternion',i,[0,10],[1. if i==0 else 0.,q[i]],'LINEAR',bn)
        return act
    def basis(M):
        o={}
        for bn,P_ in M.items():
            p=bones[bn][2]; Pp=M.get(p,rest[p]); L=np.linalg.inv(rest[p])@rest[bn]; o[bn]=np.linalg.inv(L)@np.linalg.inv(Pp)@P_
        return o
    acts=dict(spread=helper('RIG 展翅',basis(spreadM)),fan=helper('RIG 尾羽張開',basis(fanM)))
    curl={}
    for S in 'LR':
        for k in range(1,5):
            for c,dg in zip('abc',(16,42,44)): curl[f'toe{k}_{c}.{S}']=np4(Matrix.Rotation(math.radians(-dg),4,'X'))
    acts['curl']=helper('RIG 腳趾抓握',curl)
    bpy.data.objects.remove(ao); return ad,acts,rest

def mesh_data(name,v,f,c,mat_,uv=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(int(i) for i in x) for x in f]); me.materials.append(mat_); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    at=me.color_attributes.new('col','FLOAT_COLOR','POINT'); cc=np.ones((len(v),4),np.float32); cc[:,:3]=c; at.data.foreach_set('color',cc.ravel())
    if uv is not None:
        l=me.uv_layers.new(name='UVMap'); li=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',li); l.data.foreach_set('uv',np.asarray(uv,np.float32)[li].ravel())
    me.update(); return me
def vattr(me,n,a,t='FLOAT_VECTOR'):
    at=me.attributes.new(n,t,'POINT'); at.data.foreach_set('vector' if t=='FLOAT_VECTOR' else 'value',np.asarray(a,np.float32 if t!='INT' else np.int32).ravel())
def weights(me,groups):
    """groups: list of (idx array, bone, weight array)"""
    o=bpy.data.objects.new('w',me)
    for idx,bn,w in groups:
        g=o.vertex_groups.get(bn) or o.vertex_groups.new(name=bn); w=np.round(np.broadcast_to(w,len(idx)),2)
        for val in np.unique(w):
            if val>0: g.add([int(i) for i in idx[w==val]],float(val),'REPLACE')
    bpy.data.objects.remove(o)

def bird_data(o,rest,mats):
    """Create the shared mesh/curve datablocks for one bird."""
    nm=o['name']; D={}; r=o['ref']; C,H,tb=r['C'],r['H'],r['tailbase']
    # skin (+ feathered shins)
    v,f,c=o['skin']['v'],o['skin']['f'],o['skin']['c']; n=len(v); dh=np.linalg.norm(v-H,axis=1); hw=np.maximum(1-ss(.40,.66,dh),np.maximum(1-ss(.24,.44,np.linalg.norm(v-H-np.array([0,-.27,-.25]),axis=1)),ss(-.20,-.34,v[:,1]-H[1])*ss(-.62,-.40,v[:,2]-H[2]))); DBGW=(v-H,hw); nk=(1-hw)*(1-ss(.60,1.02,dh)); tw=(1-ss(.10,.46,np.linalg.norm(v-tb,axis=1)))*(1-nk-hw); bw=1-hw-nk-tw
    W=[(np.arange(n),'head',hw),(np.arange(n),'neck',nk),(np.arange(n),'tail',tw),(np.arange(n),'body',bw)]
    fl=np.ones(n)
    for sd,sh,tp,ax,oo,u2 in r['wings']: q=v-sh; fl*=1-ss(.50,.30,np.abs(q@u2))*ss(-.05,.15,q@ax)*ss(-.30,-.05,q@oo)
    fl*=ss(.25,.45,np.linalg.norm((v-H)-np.array([0,-.35,0]),axis=1))*ss(.12,.30,np.linalg.norm(v-tb,axis=1))*(1-.55*hw)
    B=o['barbs']; P_,sn,cl,v0,v1=[B[k] for k in('pts','snrm','col','v0','v1')]; vs=[v];fs=[tuple(x) for x in f];cs=[c];N=n; P_=[P_];sn=[sn];cl=[cl];v0=[v0];v1=[v1]
    for S,q in o['shin'].items():
        fs+=[tuple(i+N for i in x) for x in q['f']]; vs.append(q['v']); cs.append(q['c']); W.append((np.arange(N,N+len(q['v'])),f'shin.{S}',1.)); P_.append(q['pts']);sn.append(q['snrm']);cl.append(q['col']);v0.append(q['v0']+N);v1.append(q['v1']+N); N+=len(q['v'])
    v=np.vstack(vs); me=mesh_data(nm+' skin',v,fs,np.vstack(cs),mats['skin']); rn=np.zeros(N*3,np.float32); me.vertex_normals.foreach_get('vector',rn)
    vattr(me,'rest',v); vattr(me,'rest_n',rn); vattr(me,'fluff_dir',np.vstack([o['skin']['n'],np.zeros((N-n,3))])); vattr(me,'fluff_w',np.concatenate([fl,np.zeros(N-n)]),'FLOAT'); vattr(me,'head_w',np.concatenate([(1-ss(.36,.72,dh))*ss(-.42,-.10,v[:n,2]-H[2]-.5*np.minimum(0,v[:n,1]-H[1])),np.zeros(N-n)]),'FLOAT'); weights(me,W); D['skin']=me
    # plumage
    P_=np.vstack(P_); M=len(P_); Q=P_.shape[1]; hc=bpy.data.hair_curves.new(nm+' plumage'); hc.add_curves([Q]*M); hc.materials.append(mats['barb']); hc.attributes['position'].data.foreach_set('vector',P_.astype(np.float32).ravel())
    rad=np.tile(np.array([.0012,.0013,.0011,.0004],np.float32)/math.sqrt(o['dens'])*1.05,M).astype(np.float32); at=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',rad)
    at=hc.attributes.new('snrm','FLOAT_VECTOR','CURVE'); at.data.foreach_set('vector',np.vstack(sn).astype(np.float32).ravel())
    at=hc.attributes.new('col','BYTE_COLOR','CURVE'); ca=np.ones((M,4),np.float32); ca[:,:3]=np.vstack(cl); at.data.foreach_set('color',ca.ravel())
    for k,a in(('v0',v0),('v1',v1)): at=hc.attributes.new(k,'INT','CURVE'); at.data.foreach_set('value',np.concatenate(a).astype(np.int32))
    D['plumage']=hc
    # wing + tail feathers
    vs=[];fs=[];cs=[];us=[];off=[];side=[];W=[];N=0; sM=o['spreadM']
    T={b:rest[b]@np.linalg.inv(sM[b]) for b in sM}; ap=lambda M_,p:p@M_[:3,:3].T+M_[:3,3]
    for S,ps in o['wing'].items():
        for p,b in ps:
            m=len(p['v']); vs.append(p['v']);cs.append(p['c']);us.append(p['u']);fs+=[tuple(i+N for i in x) for x in p['f']]; side.append(np.full(m,1. if S=='L' else 0.))
            if isinstance(b,str): off.append(ap(T[b],p['sp'])-p['v']); W.append((np.arange(N,N+m),b,1.))
            else:
                nr=m//len(b); k=np.zeros_like(p['v'])
                for i,bb in enumerate(b): s_=slice(i*nr,(i+1)*nr); k[s_]=ap(T[bb],p['sp'][s_])-p['v'][s_]; W.append((np.arange(N+i*nr,N+(i+1)*nr),bb,1.))
                off.append(k)
            N+=m
    for p,b in o['tail']: m=len(p['v']); vs.append(p['v']);cs.append(p['c']);us.append(p['u']);fs+=[tuple(i+N for i in x) for x in p['f']]; side.append(np.zeros(m)); off.append(np.zeros((m,3))); W.append((np.arange(N,N+m),b,1.)); N+=m
    me=mesh_data(nm+' flight feathers',np.vstack(vs),fs,np.vstack(cs),mats['vane'],np.vstack(us)); vattr(me,'spread_off',np.vstack(off)); vattr(me,'is_left',np.concatenate(side),'FLOAT'); weights(me,W); D['flight feathers']=me
    def acc(key,a,mt,W): me=mesh_data(f'{nm} {key}',np.vstack(a.v),a.f,np.vstack(a.c),mats[mt]); weights(me,W(a.n)); D[key]=me; return me
    acc('eyes',o['eyes'],'eye',lambda n:[(np.arange(n),'head',1.)]); a,bk=o['lids']; me=acc('eye rings',a,'ring',lambda n:[(np.arange(n),'head',1.)]); vattr(me,'blink_off',bk)
    a,nu=o['beak']; acc('beak',a,'beak',lambda n:[(np.arange(nu),'head',1.),(np.arange(nu,n),'jaw',1.)])
    a,lw=o['legs']; acc('feet',a,'leg',lambda n:[g for l in lw for g in l]); D['name']=nm; return D

# ---------------- per-bird node groups (kept separate so every bird is driven by its own rig)
def drv(owner,path,arm,expr,**vars_):
    f=owner.driver_add(path); d=f.driver; d.type='SCRIPTED'
    for k,p in vars_.items(): v=d.variables.new(); v.name=k; v.targets[0].id=arm; v.targets[0].data_path=f'["{p}"]'
    d.expression=expr
def group(name):
    g=bpy.data.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); g.is_modifier=True
    return g,g.nodes.new('NodeGroupInput'),g.nodes.new('NodeGroupOutput')
def node(g,t,**k):
    n=g.nodes.new(t)
    for a,b in k.items(): setattr(n,a,b)
    return n
def named(g,n,t='FLOAT_VECTOR'): x=node(g,'GeometryNodeInputNamedAttribute',data_type=t); x.inputs[0].default_value=n; return x.outputs['Attribute']
def value(g,arm,expr,**v): x=node(g,'ShaderNodeValue'); drv(x.outputs[0],'default_value',arm,expr,**v); return x.outputs[0]
def vmath(g,op,a,b=None,scale=None):
    x=node(g,'ShaderNodeVectorMath',operation=op); g.links.new(a,x.inputs[0])
    if b is not None: g.links.new(b,x.inputs[1])
    if scale is not None: g.links.new(scale,x.inputs['Scale'])
    return x.outputs[0]
def fmath(g,op,a,b): x=node(g,'ShaderNodeMath',operation=op); [g.links.new(s,x.inputs[i]) if not isinstance(s,(int,float)) else setattr(x.inputs[i],'default_value',s) for i,s in enumerate((a,b))]; return x.outputs[0]
def offset_group(name,arm,kind):
    g,i,o=group(name); sp=node(g,'GeometryNodeSetPosition'); g.links.new(i.outputs[0],sp.inputs[0]); g.links.new(sp.outputs[0],o.inputs[0])
    if kind=='spread':
        L,R=value(g,arm,'max(0,min(1,a))',a='spread_L'),value(g,arm,'max(0,min(1,a))',a='spread_R'); il=named(g,'is_left','FLOAT'); m=node(g,'ShaderNodeMix'); g.links.new(il,m.inputs[0]); g.links.new(R,m.inputs[2]); g.links.new(L,m.inputs[3]); vec=vmath(g,'SCALE',named(g,'spread_off'),scale=m.outputs[0])
    elif kind=='blink': vec=vmath(g,'SCALE',named(g,'blink_off'),scale=value(g,arm,'max(0,min(1,a))',a='blink'))
    else: vec=vmath(g,'SCALE',named(g,'fluff_dir'),scale=fmath(g,'MULTIPLY',fmath(g,'MULTIPLY',named(g,'fluff_w','FLOAT'),value(g,arm,'a',a='fluff')),.10))
    g.links.new(vec,sp.inputs['Offset']); return g
def plumage_group(name,arm,skin):
    g,i,o=group(name); L=g.links.new; oi=node(g,'GeometryNodeObjectInfo',transform_space='RELATIVE'); oi.inputs['Object'].default_value=skin; S=oi.outputs['Geometry']; pos=node(g,'GeometryNodeInputPosition').outputs[0]
    rnd=node(g,'FunctionNodeRandomValue'); isv=node(g,'GeometryNodeIsViewport'); cmp=fmath(g,'GREATER_THAN',rnd.outputs[0],value(g,arm,'a',a='feather_density')); sel=fmath(g,'MULTIPLY',cmp,isv.outputs[0]); de=node(g,'GeometryNodeDeleteGeometry',domain='CURVE'); L(i.outputs[0],de.inputs[0]); L(sel,de.inputs[1])
    v0,v1=named(g,'v0','INT'),named(g,'v1','INT'); nrm=node(g,'GeometryNodeInputNormal').outputs[0]
    def samp(val,ix): s=node(g,'GeometryNodeSampleIndex',data_type='FLOAT_VECTOR',domain='POINT'); L(S,s.inputs[0]); L(val,s.inputs[1]); L(ix,s.inputs[2]); return s.outputs[0]
    rest,restn=named(g,'rest'),named(g,'rest_n'); p0,p1,n0=samp(pos,v0),samp(pos,v1),samp(nrm,v0); r0,r1,rn=samp(rest,v0),samp(rest,v1),samp(restn,v0)
    def frame(n,a,b): x=node(g,'FunctionNodeAxesToRotation',primary_axis='Z',secondary_axis='X'); L(n,x.inputs[0]); L(vmath(g,'SUBTRACT',b,a),x.inputs[1]); return x.outputs[0]
    inv=node(g,'FunctionNodeInvertRotation'); L(frame(rn,r0,r1),inv.inputs[0]); rr=node(g,'FunctionNodeRotateRotation',rotation_space='GLOBAL'); L(inv.outputs[0],rr.inputs[0]); L(frame(n0,p0,p1),rr.inputs[1])
    fd=node(g,'GeometryNodeFieldOnDomain',domain='CURVE',data_type='QUATERNION'); L(rr.outputs[0],fd.inputs[0]); Ro=fd.outputs[0]
    def rot(v): x=node(g,'FunctionNodeRotateVector'); L(v,x.inputs[0]); L(Ro,x.inputs[1]); return x.outputs[0]
    st=node(g,'GeometryNodeStoreNamedAttribute',data_type='FLOAT_VECTOR',domain='CURVE'); st.inputs['Name'].default_value='snrm'; L(de.outputs[0],st.inputs[0]); L(rot(named(g,'snrm')),st.inputs['Value'])
    sp=node(g,'GeometryNodeSetPosition'); L(st.outputs[0],sp.inputs[0]); 
    # lift whole feathers about their roots when ruffled
    def sampf(name): s=node(g,'GeometryNodeSampleIndex',data_type='FLOAT',domain='POINT'); L(S,s.inputs[0]); L(named(g,name,'FLOAT'),s.inputs[1]); L(v0,s.inputs[2]); return s.outputs[0]
    ax=node(g,'ShaderNodeVectorMath',operation='NORMALIZE'); L(vmath(g,'SUBTRACT',r1,r0),ax.inputs[0]); dt=node(g,'ShaderNodeVectorMath',operation='DOT_PRODUCT'); L(vmath(g,'SUBTRACT',pos,r0),dt.inputs[0]); L(ax.outputs[0],dt.inputs[1]); along=fmath(g,'MAXIMUM',fmath(g,'ADD',dt.outputs['Value'],.035),0.)
    rv=node(g,'FunctionNodeRandomValue'); rv.inputs[0].default_value=.55; rv.inputs[1].default_value=1.35; L(v0,rv.inputs['ID']); lift=fmath(g,'MULTIPLY',rv.outputs[0],fmath(g,'ADD',fmath(g,'MULTIPLY',sampf('head_w'),value(g,arm,'a*1.15',a='crest')),fmath(g,'MULTIPLY',sampf('fluff_w'),value(g,arm,'a*.28',a='fluff'))))
    L(vmath(g,'ADD',vmath(g,'ADD',p0,rot(vmath(g,'SUBTRACT',pos,r0))),vmath(g,'SCALE',n0,scale=fmath(g,'MULTIPLY',along,lift))),sp.inputs['Position']); L(sp.outputs[0],o.inputs[0]); return g

POLE=[None]
def instantiate(D,ad,acts,coll,name=None,density=.2):
    """One posable bird: armature object + 7 mesh/curve objects that share data with every other copy."""
    nm=name or D['name']; ao=bpy.data.objects.new(nm+' RIG',ad); coll.objects.link(ao); bpy.context.view_layer.update(); ao.show_in_front=True
    for p,desc in PROPS.items(): ao[p]={'feather_density':density}.get(p,0.); ao.id_properties_ui(p).update(min=0.,max=1.,soft_min=0.,soft_max=1.,description=desc)
    for b in ao.pose.bones:
        k,S=(b.name.split('.')+[''])[:2]; b.rotation_mode='QUATERNION'
        def con(act,expr,**v):
            c=b.constraints.new('ACTION'); c.name=act.name; c.target=None; c.action=act; c.action_slot=act.slots[0]; c.use_eval_time=True; c.frame_start=0; c.frame_end=10; c.mix_mode='BEFORE_FULL'; drv(c,'eval_time',ao,expr,**v)
        if k.startswith('arm_') or k.startswith('feather_'): con(acts['spread'],'a',a='spread_'+S)
        elif k.startswith('tailfeather'): con(acts['fan'],'a',a='tail_fan')
        elif k.startswith('toe'): con(acts['curl'],'min(1,a+b)',a='toe_curl',b='grip')
        elif k=='tarsus':
            c=b.constraints.new('IK'); c.target=ao; c.subtarget=f'foot_ctrl.{S}'; c.pole_target=ao; c.pole_subtarget=f'hock_pole.{S}'; c.chain_count=2; c.use_stretch=False; c.iterations=60
        elif k=='foot': c=b.constraints.new('COPY_ROTATION'); c.target=ao; c.subtarget=f'foot_ctrl.{S}'
        if k in('foot_ctrl','hock_pole','root'): b.lock_scale=(True,)*3
    if POLE[0] is None:
        vl=bpy.context.view_layer; POLE[0]={}
        for S in 'LR':
            def err(a):
                ao.pose.bones[f'tarsus.{S}'].constraints[0].pole_angle=math.radians(a); vl.update(); return sum(np.abs(np4(ao.pose.bones[f'{k}.{S}'].matrix)-np4(ad.bones[f'{k}.{S}'].matrix_local)).max() for k in('shin','tarsus'))
            a0=min(range(-180,180,10),key=err); a1=min(np.arange(a0-10,a0+10.1,.5),key=err); POLE[0][S]=math.radians(a1); print('pole',S,a1,err(a1))
    for S in 'LR': ao.pose.bones[f'tarsus.{S}'].constraints[0].pole_angle=POLE[0][S]
    ob={}
    for k in('skin','flight feathers','eyes','eye rings','beak','feet','plumage'):
        o=bpy.data.objects.new(f'{nm} {k}',D[k]); coll.objects.link(o); o.parent=ao; ob[k]=o; o.hide_select=True
        kind={'skin':'fluff','flight feathers':'spread','eye rings':'blink'}.get(k)
        if kind: m=o.modifiers.new({'fluff':'Fluff','spread':'Wing spread','blink':'Blink'}[kind],'NODES'); m.node_group=offset_group(f'{nm} {kind}',ao,kind)
        if k!='plumage': m=o.modifiers.new('Rig','ARMATURE'); m.object=ao; m.use_deform_preserve_volume=True
        if k in('eyes','eye rings','beak','feet'): m=o.modifiers.new('Smooth','SUBSURF'); m.levels=0; m.render_levels=1
    m=ob['plumage'].modifiers.new('Follow skin','NODES'); m.node_group=plumage_group(f'{nm} plumage',ao,ob['skin'])
    return ao
