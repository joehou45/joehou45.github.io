import {hash,mix,smooth,unit,cross,add} from './road.js'
import {themes} from './land.js'
// GLSL ES 1.00 is accepted by both WebGL and WebGL 2.
export const terrainVS=`
precision highp float;
attribute vec3 aPos,aNormal,aColor;
attribute float aType;
attribute vec2 aUV;
uniform mat3 axes,view,lightFrame;
uniform vec3 origin,eye,lightEye;
uniform vec2 projection;
varying vec3 n,col,world,shadow;
varying vec2 uv;
varying float tag;
void main(){
 world=axes*aPos+origin;
 vec3 q=view*(world-eye);
 n=axes*aNormal;col=aColor;tag=aType;uv=aUV;
 shadow=lightFrame*(world-lightEye)*vec3(.009,.009,-.003)+.5;
 gl_Position=vec4(q.xy*projection,q.z*1.00005-.22,q.z);
}`;
const sunVS=`
precision highp float;
attribute vec3 aPos;
uniform mat3 axes,lightFrame;
uniform vec3 origin,lightEye;
void main(){
 vec3 v=lightFrame*(axes*aPos+origin-lightEye);
 gl_Position=vec4(v*vec3(.018,.018,-.006),1.);
}`,sunFS=`
precision highp float;
void main(){
 float z=gl_FragCoord.z*255.;
 gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
}`;
const base=`
precision highp float;
uniform sampler2D tex;
uniform vec3 sun,sky,horizon,mist,light,eye;
uniform float night,clock,taiwan;
vec3 atmosphere(vec3 ray){
 float h=clamp(ray.y,0.,1.);
 float z=pow(clamp(h*2.75,0.,1.),.75);
 vec3 c=mix(horizon,sky,z);
 float facing=max(0.,dot(ray,sun));
 c+=light*pow(facing,9.)*vec3(.21,.096,.011)*(1.-night*.79);
 c+=light*(.20*pow(facing,130.)+.28*pow(facing,660.))*(1.-night*.65);
 return c;
}`;
export const skyVS=`
attribute vec2 position;
uniform mat3 basis;
uniform vec2 projection;
varying vec3 ray;
void main(){
 ray=basis*vec3(position/projection,1.);
 gl_Position=vec4(position,1.,1.);
}`,skyFS=base+`
varying vec3 ray;
void main(){
 vec3 r=normalize(ray);
 vec3 c=atmosphere(r);
 float p=length(r-sun);
 float h=max(.035,r.y);
 vec2 u=r.xz/(h+.026)*.101+eye.xz*.000049+clock*vec2(.00028,.000048);
 u.y*=1.41;
 float f=texture2D(tex,u).b*.67+texture2D(tex,u*2.63+vec2(.72,.12)).b*.23+texture2D(tex,u*5.3).g*.10;
 float cloud=smoothstep(.483,.682,f)*smoothstep(.012,.17,r.y);
 vec3 warm=mix(light,mist,smoothstep(.51,.74,f));
 c=mix(c,mix(warm,vec3(.32,.32,.47),night),cloud*.80);
 if(night>.5){
   vec2 t=vec2(atan(r.x,r.z),asin(r.y))*79.;
   vec2 cell=floor(t);
   vec3 seed=texture2D(tex,(mod(cell,256.)+.5)/256.).rgb;
   float d=length(fract(t)-(.13+.74*seed.gb));
   float sparkle=(1.-smoothstep(.014,.11,d))*smoothstep(.72,.99,seed.r);
   c+=vec3(sparkle*smoothstep(.07,.32,r.y));
 }
 float disc=1.-smoothstep(.030,.0318,p);
 c=mix(c,vec3(1.,.994,.899),disc);
 c+=vec3(1.,.71,.41)*.35*exp(-p*29.);
 c+=vec3((texture2D(tex,gl_FragCoord.xy/256.).r-.5)/195.);
 gl_FragColor=vec4(c,1.);
}`;
export const terrainFS=base+`
uniform sampler2D shadowTex;
uniform float brake,shadowOn;
uniform vec2 shadowStep,heading;
varying vec3 n,col,world,shadow;
varying float tag;
varying vec2 uv;
float testShade(vec2 off){
 vec2 f=texture2D(shadowTex,shadow.xy+off*shadowStep).rg;
 return step(shadow.z-.00085,dot(f,vec2(1.,.003921569)));
}
float shade(){
 vec2 edge=abs(shadow.xy-.5);
 float border=smoothstep(.36,.49,max(edge.x,edge.y));
 if(border>=1.||shadowOn<.5)return 1.;
 vec2 f=fract(shadow.xy/shadowStep-.5);
 float a=mix(testShade(-f),testShade(vec2(1.,0.)-f),f.x);
 float b=mix(testShade(vec2(0.,1.)-f),testShade(vec2(1.)-f),f.x);
 return mix(mix(a,b,f.y),1.,border);
}
void main(){
 int kind=int(tag+.5);
 vec3 v=world-eye;
 float dist=length(v);
 v/=max(.0001,dist);
 vec3 N=normalize(n);
 vec3 c=col;
 if(kind==9){
   float a=1.-smoothstep(.34,1.,max(length(uv*vec2(.93,.9))*.91,max(abs(uv.x),abs(uv.y))));
   gl_FragColor=vec4(.03,.028,.06,a*col.r);return;
 }
 if(kind==13){
   gl_FragColor=vec4(mix(c,mist,smoothstep(100.,4050.,dist)*.65),1.);return;
 }
 if(kind==12){
   gl_FragColor=vec4(c+light*pow(max(0.,dot(sun,v)),27.)*.17*(1.-night*.85),1.);return;
 }
 float sunward=max(0.,dot(sun,v));
 float fog=1.-exp(-dist*(.00203+night*.00057-taiwan*.00064));
 vec3 haze=mix(mist,horizon,sunward*sunward*.57);
 if(kind==3){
   vec2 p=world.xz*vec2(.005,.025);
   vec4 a=texture2D(tex,p+clock*.0015);
   float shimmer=(a.g-.5)*.21+(a.b-.5)*.2;
   c=mix(c,horizon,.19+.27*smoothstep(28.,230.,dist)+shimmer);
   float refl=pow(max(0.,dot(normalize(sun.xz),normalize(v.xz))),110.);
   c+=light*(.24+smoothstep(.5,.65,a.g))*refl;
   c=mix(c,mist,smoothstep(330.,1350.+taiwan*1850.,dist)*.87);
   gl_FragColor=vec4(c,1.);return;
 }
 float vis=dist<139.?shade():1.;
 float direct=max(0.,dot(N,sun))*vis;
 float top=clamp(N.y*.5+.5,0.,1.);
 if(kind==1||kind==11){
   vec4 a=texture2D(tex,world.xz*.18);
   vec4 b=texture2D(tex,world.xz*.017);
   float grit=(a.r-.5)*.137+(a.g-.5)*.121+(b.b-.5)*.11;
   float tyre=abs(abs(abs(uv.x)-2.16)-.88);
   float lines=1.-smoothstep(.03,.52,tyre);
   c+=vec3(grit)-lines*.039;
   if(kind==1){
     c+=smoothstep(4.34,5.,abs(uv.x))*(.038+b.g*.04);
     c+=.03*texture2D(tex,vec2(uv.x*.33,uv.y*.002)).b;
     c+=.017*smoothstep(.976,1.,fract(uv.y*.18));
   }
   c*=mix(.75,1.,smoothstep(0.,.89,5.03-abs(uv.x)));
 } else if(kind==2||kind==10){
   vec2 p=(world.xz+world.y*vec2(.4,.27));
   vec4 a=texture2D(tex,p*.028);
   vec4 b=texture2D(tex,p*.135);
   c*=.72+a.b*.36+a.g*.25+(b.r-.5)*.29+(b.b-.5)*.29;
   c+=vec3(.042,.023,-.014)*(a.b-.5);
 }
 vec3 ambient=mix(vec3(.495,.502,.555),vec3(.797,.80,.826),top);
 vec3 lighting=ambient+light*(.59*direct+.09*vis);
 lighting*=1.-.11*(1.-vis);
 if(kind==1||kind==11)lighting+=light*(.072*sunward*sunward*vis);
 if(kind==10)lighting+=light*.15*vis;
 if(kind==4||kind==5||kind==8){
   vec3 R=reflect(v,N);
   vec3 env=mix(vec3(.077,.104,.137),atmosphere(R),smoothstep(-.12,.36,R.y));
   float fres=pow(1.-abs(dot(v,N)),3.);
   float hot=pow(max(0.,dot(R,sun)),125.);
   if(kind==5){
     c=mix(c*.58,env,.27+.33*fres+.18*max(0.,R.y));
     c+=.091*smoothstep(.41,.61,texture2D(tex,R.xz*.67).b);
   }else if(kind==4){
     lighting+=vec3(.11)+.1*max(0.,N.y);
     c=mix(c,env,.05+.29*fres)+.093*max(0.,R.y)*env;
   }else c=mix(c,env,.13+.13*fres);
   c+=light*hot*.82*vis;
 }
 if(kind!=6&&kind!=7){
   c*=lighting;
   if(night>.5){
     float beams=smoothstep(.89,.985,dot(normalize(v.xz),normalize(heading)))*(1.-smoothstep(15.,85.,dist));
     c*=vec3(.73,.74,.94)+vec3(.64,.61,.44)*beams;
   }
 }else if(kind==7)c+=vec3(.35,.195,.11)*brake;
 float edge=smoothstep(270.,720.+taiwan*1600.,dist);
 c=mix(c,haze,clamp(fog*.83+edge*.13,0.,.84));
 c+=light*pow(sunward,25.)*.098*(1.-night*.75);
 gl_FragColor=vec4(c,1.);
}`;
export function noiseMap(){
 let n=256,data=new Uint8Array(n*n*4);
 function octave(i,j,f){
   let x=i*f/n,y=j*f/n,u=Math.floor(x),v=Math.floor(y),fx=smooth(0,1,x-u),fy=smooth(0,1,y-v);
   let id=(a,b)=>hash((a%f)+(b%f)*277+f*611);
   return mix(mix(id(u,v),id(u+1,v),fx),mix(id(u,v+1),id(u+1,v+1),fx),fy)
 }
 for(let i=0;i<n*n;i++){
   let x=i%256,y=i>>8,j=i*4;
   data[j]=hash(i)*255;
   data[j+1]=(octave(x,y,64)*.54+octave(x,y,128)*.27+hash(i)*.19)*255;
   data[j+2]=(octave(x,y,8)*.49+octave(x,y,16)*.25+octave(x,y,32)*.14+octave(x,y,64)*.08+hash(i)*.04)*255;
   data[j+3]=255
 }
 return data
}
export class GLRenderer {
 constructor(gl,small){
   this.gl=gl;this.size=small?768:1536;
   this.assets=new Map();this.lite=false;
   const compile=(vs,fs)=>{
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);gl.deleteShader(s)
    }
    for(let [i,a] of ['aPos','aNormal','aColor','aType','aUV'].entries())gl.bindAttribLocation(program,i,a);
    gl.bindAttribLocation(program,0,'position');gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    let u={};for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      let k=gl.getActiveUniform(program,i).name;u[k]=gl.getUniformLocation(program,k)
    }
    return {program,u}
   };
   this.terrain=compile(terrainVS,terrainFS);this.sky=compile(skyVS,skyFS);this.sun=compile(sunVS,sunFS);
   this.plane=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.plane);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   const texture=(unit,n,data)=>{
     let a=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,a);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,unit?gl.NEAREST:gl.LINEAR_MIPMAP_LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,unit?gl.NEAREST:gl.LINEAR);
     if(!unit){gl.generateMipmap(gl.TEXTURE_2D);const af=gl.getExtension('EXT_texture_filter_anisotropic');if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))}
     else for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
     return a
   };
   this.tex=texture(0,256,noiseMap());this.depthTex=texture(1,this.size,null);
   let b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.depthTex,0);
   let rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.size,this.size);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
   this.fb=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE?b:null;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enableVertexAttribArray(0);
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
 }
 dispose(m){let buf=this.assets.get(m);if(buf){this.gl.deleteBuffer(buf);this.assets.delete(m)}}
 draw(item,shader,depth=false){
    let gl=this.gl,{f,mesh}=item,u=shader.u;
    let buf=this.assets.get(mesh);if(!buf){
      buf=gl.createBuffer();this.assets.set(mesh,buf);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh.buf,gl.STATIC_DRAW)
    }else gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.uniform3fv(u.origin,f.o);gl.uniformMatrix3fv(u.axes,false,[...f.x,...f.y,...f.z]);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);
    if(!depth){
      gl.uniform1f(u.brake,item.brake||0);
      gl.vertexAttribPointer(1,3,gl.FLOAT,false,48,12);gl.vertexAttribPointer(2,3,gl.FLOAT,false,48,24);
      gl.vertexAttribPointer(3,1,gl.FLOAT,false,48,36);gl.vertexAttribPointer(4,2,gl.FLOAT,false,48,40)
    }
    gl.drawArrays(gl.TRIANGLES,0,mesh.buf.length/12);
    if(item.temporary)this.dispose(mesh)
 }
 render(batch,v,x,y,w,h){
   const gl=this.gl,t=themes[v.mode];
   const columns=[...v.side,...v.up,...v.forward],transpose=a=>[a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]];
   const lx=unit(cross([0,1,0],t.sun)),ly=unit(cross(t.sun,lx)),lm=transpose([...lx,...ly,...t.sun]);
   let focus=add(v.pos,v.forward,29),proj=[v.lens/v.aspect,v.lens];
   const lightUniform=u=>{gl.uniformMatrix3fv(u.lightFrame,false,lm);gl.uniform3fv(u.lightEye,focus)};
   const env=u=>{
     for(let k of ['sun','sky','horizon','mist','light'])if(u[k])gl.uniform3fv(u[k],t[k]);
     gl.uniform3fv(u.eye,v.pos);gl.uniform1i(u.tex,0);gl.uniform1f(u.night,+t.night);if(u.taiwan)gl.uniform1f(u.taiwan,+t.tw);
     gl.uniform2fv(u.projection,proj);gl.uniform1f(u.clock,v.time)
   };
   for(let i=1;i<5;i++)gl.disableVertexAttribArray(i);
   if(this.fb){
     gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.viewport(0,0,this.size,this.size);
     gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.useProgram(this.sun.program);lightUniform(this.sun.u);
     for(const item of batch)if(item.near||item.car)this.draw(item,this.sun,true);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   }
   gl.enable(gl.SCISSOR_TEST);gl.scissor(x,y,w,h);gl.viewport(x,y,w,h);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.sky.program);
   env(this.sky.u);gl.uniformMatrix3fv(this.sky.u.basis,false,columns);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.plane);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
   gl.drawArrays(gl.TRIANGLES,0,3);
   let {program,u}=this.terrain;gl.useProgram(program);env(u);lightUniform(u);
   gl.uniformMatrix3fv(u.view,false,transpose(columns));
   gl.uniform2f(u.heading,v.forward[0],v.forward[2]);gl.uniform1i(u.shadowTex,1);gl.uniform1f(u.shadowOn,this.fb?1:0);gl.uniform2f(u.shadowStep,1/this.size,1/this.size);
   for(let i=1;i<5;i++)gl.enableVertexAttribArray(i);
   for(let item of batch)if(!item.shadow)this.draw(item,this.terrain);
   gl.enable(gl.BLEND);gl.depthMask(false);
   for(let item of batch)if(item.shadow)this.draw(item,this.terrain);
   gl.depthMask(true);gl.disable(gl.BLEND);
 }
}
