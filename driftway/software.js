// CPU fallback uses the same scene, camera matrices and triangles with a reciprocal depth buffer.
import {themes} from './land.js'
import {noiseMap} from './gpu.js'
import {clamp,min,max,sub,dot,abs,sqrt,floor,smooth,mix} from './road.js'
const cap=x=>x>255?255:x<0?0:x|0;
const color=(r,g,b,kind=0)=>cap(r)|(cap(g)<<8)|(cap(b)<<16)|(kind<<24)
export class Software {
 constructor(ctx){
   this.ctx=ctx;this.lite=true;this.noise=noiseMap()
 }
 dispose(){}
 resize(w,h){
   if(this.w===w&&this.h===h)return;
   this.w=w;this.h=h;this.image=this.ctx.createImageData(w,h);this.px=new Uint32Array(this.image.data.buffer);
   this.depth=new Float32Array(w*h)
 }
 sky(v,t){
   const width=this.w,height=this.h,f=v.lens*height*.5,px=this.px,tex=this.noise;
   const [sx,sy,sz]=t.sun,hz=t.horizon,sky=t.sky,nt=t.night;
   let s=v.side,u=v.up,fr=v.forward;
   for(let y=0;y<height;y+=2){
     let cy=(height*.5-y)/f,xx=fr[0]+cy*u[0], yy=fr[1]+cy*u[1],zz=fr[2]+cy*u[2];
     if(yy<-.05&&y>height*.65){px.fill(color(172,171,153),y*width);break}
     for(let x=0;x<width;x+=2){
       let cx=(x-width*.5)/f,id=y*width+x;
       let a=xx+cx*s[0],b=yy+cx*s[1],c=zz+cx*s[2];
       let d=1/sqrt(1+cx*cx+cy*cy);a*=d;b*=d;c*=d;
       let r,g,blue;
       if(b<0&&t.sea){
         let q=(-v.pos[1]/b),ua=v.pos[0]+a*q,ub=v.pos[2]+c*q;
         let spike=abs(a*sz-c*sx),li=1/(1+spike*spike*196);
         let w=(tex[((ua*.18&255)+(ub*4.5&255)*256)*4+1]-128)*.00084;
         let blend=.17+clamp(q/880,0,.42)+w,glow=li*(.23+max(0,w)*7);
         r=mix(t.water[0],hz[0],blend)+glow;
         g=mix(t.water[1],hz[1],blend)+glow*.86;
         blue=mix(t.water[2],hz[2],blend)+glow*.69
       }else{
         let cos=a*sx+b*sy+c*sz,k=max(0,1-cos);
         let glow=(.18/(1+19*k)+.27/(1+410*k)+.7/(1+1950*k))*(nt?.23:1);
         let p=clamp(b*2.85),fade=(p+sqrt(p))*.5;
         let cloud=0;
         if(b>.01){
           let f=24/(b+.037),iu=a*f+v.time*.06,iv=c*f*1.33;
           let n=(tex[((floor(iu)&255)+(floor(iv)&255)*256)*4+2]*.72+tex[((floor(iu*2.5)&255)+(floor(iv*2.5)&255)*256)*4+2]*.28)/255;
           cloud=smooth(.50,.73,n)*.54*smooth(.015,.16,b);
           if(nt&&tex[((a*364&255)+(b*364&255)*256)*4]>253)glow+=.45
         }
         r=mix(mix(hz[0],sky[0],fade)+glow,nt?.3:1,cloud);
         g=mix(mix(hz[1],sky[1],fade)+glow*.72,nt?.32:.89,cloud);
         blue=mix(mix(hz[2],sky[2],fade)+glow*.42,nt?.46:.79,cloud);
         if(k<.00049){r=g=1;blue=.89}
       }
       if(b<0&&t.sea){
         let dep=-b/(v.pos[1]*d);
         this.depth[id]=this.depth[id+1]=this.depth[id+width]=this.depth[id+width+1]=dep
       }
       let value=color(r*255,g*255,blue*255);
       px[id]=px[id+1]=px[id+width]=px[id+width+1]=value
     }
   }
 }
 raster(x0,y0,z0,x1,y1,z1,x2,y2,z2,col){
    let w=this.w,h=this.h;
    if(y1<y0){let a=x0,b=y0,c=z0;x0=x1;y0=y1;z0=z1;x1=a;y1=b;z1=c}
    if(y2<y1){let a=x1,b=y1,c=z1;x1=x2;y1=y2;z1=z2;x2=a;y2=b;z2=c}
    if(y1<y0){let a=x0,b=y0,c=z0;x0=x1;y0=y1;z0=z1;x1=a;y1=b;z1=c}
    let y=max(0,Math.ceil(y0)),end=min(h,Math.ceil(y2));
    if(y>=end)return;
    const dy=y2-y0,slope=(x2-x0)/dy,zd=(z2-z0)/dy;
    let width=x1-x0-(y1-y0)*slope;
    if(abs(width)<.00001)return;
    let step=(z1-z0-(y1-y0)*zd)/width;
    let left=(x1-x0)/(y1-y0||1),right=(x2-x1)/(y2-y1||1);
    const px=this.px,buf=this.depth;
    for(;y<end;y++){
      const edge=x0+(y-y0)*slope,opp=y<y1?x0+(y-y0)*left:x1+(y-y1)*right;
      let start=max(0,Math.ceil(min(edge,opp))),stop=min(w,Math.ceil(max(edge,opp)));
      let z=z0+zd*(y-y0)+(start-edge)*step;
      for(let i=y*w+start,last=y*w+stop;i<last;i++,z+=step){
        if(z>buf[i]){buf[i]=z;px[i]=col}
      }
    }
 }
 clipped(x,y,z,X,Y,Z,a,b,c,col){
    let points=[[x,y,z],[X,Y,Z],[a,b,c]],out=[],last=points[2];
    for(let p of points){
      if((p[2]>.109)!==(last[2]>.109)){
        let d=(.109-last[2])/(p[2]-last[2]);
        out.push([mix(last[0],p[0],d),mix(last[1],p[1],d),.109])
      }
      if(p[2]>.109)out.push(p);last=p
    }
    let [p,q,r,s]=out.map(([x,y,z])=>[this.w*.5+this.f*x/z,this.h*.5-this.f*y/z,1/z]);
    if(r)this.raster(...p,...q,...r,col);if(s)this.raster(...p,...r,...s,col)
 }
 draw({mesh,f,brake,shadow},v,t){
   const m=mesh.buf,fl=this.f,hw=this.w/2,hh=this.h/2;
   let o=sub(f.o,v.pos),s=v.side,u=v.up,d=v.forward;
   let a0=dot(s,f.x),a1=dot(s,f.y),a2=dot(s,f.z),a3=dot(s,o),
     b0=dot(u,f.x),b1=dot(u,f.y),b2=dot(u,f.z),b3=dot(u,o),
     c0=dot(d,f.x),c1=dot(d,f.y),c2=dot(d,f.z),c3=dot(d,o);
   let dx=dot(t.sun,f.x),dy=dot(t.sun,f.y),dz=dot(t.sun,f.z);
   let sun=t.light,night=t.night;
   let haze=t.mist,top=f.y;
   for(let i=0;i<m.length;i+=36){
     let type=m[i+9];if(type===3&&!t.tw)continue;
     let z=c0*m[i]+c1*m[i+1]+c2*m[i+2]+c3,
      Z=c0*m[i+12]+c1*m[i+13]+c2*m[i+14]+c3,
      C=c0*m[i+24]+c1*m[i+25]+c2*m[i+26]+c3;
     if(max(z,Z,C)<=.109)continue;
     let x=a0*m[i]+a1*m[i+1]+a2*m[i+2]+a3,
      X=a0*m[i+12]+a1*m[i+13]+a2*m[i+14]+a3,
      A=a0*m[i+24]+a1*m[i+25]+a2*m[i+26]+a3;
     if(min(x,X,A)*fl>hw*max(z,Z,C)||max(x,X,A)*fl< -hw*max(z,Z,C))continue;
     let y=b0*m[i]+b1*m[i+1]+b2*m[i+2]+b3,
      Y=b0*m[i+12]+b1*m[i+13]+b2*m[i+14]+b3,
      B=b0*m[i+24]+b1*m[i+25]+b2*m[i+26]+b3;
     if(min(y,Y,B)*fl>hh*max(z,Z,C)||max(y,Y,B)*fl< -hh*max(z,Z,C))continue;
     let nx=m[i+3],ny=m[i+4],nz=m[i+5],r=m[i+6],g=m[i+7],b=m[i+8];
     let dist=(z+Z+C)/3;
     if(type===13){
       const h=smooth(100,4050,dist)*.65
       r=mix(r,haze[0],h);g=mix(g,haze[1],h);b=mix(b,haze[2],h)
     }else if(type!==12){
       let lit=max(0,nx*dx+ny*dy+nz*dz);
       let amb=.69+.145*(nx*f.x[1]+ny*top[1]+nz*f.z[1]),direct=.55*lit+.085;
       if(type===1||type===11)amb+=.04;
       if(type===4)amb+=.16;
       if(type===5){let sheen=.135*abs(ny)+.13*abs(nx);r+=sheen*.62;g+=sheen*.80;b+=sheen}
       if(type===6||type===7){amb=1;direct=0;if(brake){g+=.22;b+=.15}}
       if(type===2){r=(r+m[i+18]+m[i+30])*.333;g=(g+m[i+19]+m[i+31])*.333;b=(b+m[i+20]+m[i+32])*.333}
       let fog=clamp(dist/(dist+468),0,.87);
       r=mix(r*(amb+sun[0]*direct),haze[0],fog);
       g=mix(g*(amb+sun[1]*direct),haze[1],fog);
       b=mix(b*(amb+.041+sun[2]*direct),haze[2],fog);
       if(night&&type<6){r*=.8;g*=.84}
     }
     const value=shadow?0x16121c:color(r*255,g*255,b*255,type);
     if(min(z,Z,C)<.11){this.clipped(x,y,z,X,Y,Z,A,B,C,value);continue}
     let iz=1/z,iZ=1/Z,ic=1/C;
     this.raster(hw+fl*x*iz,hh-fl*y*iz,iz,hw+fl*X*iZ,hh-fl*Y*iZ,iZ,hw+fl*A*ic,hh-fl*B*ic,ic,value);
   }
 }
 texture(v){
   let px=this.px,depth=this.depth,n=this.noise,w=this.w,h=this.h,f=this.f;
   let ds=v.side[0]/f,dz=v.side[2]/f;
   for(let y=0;y<h;y++){
     let yy=(h*.5-y)/f,x=v.forward[0]+v.up[0]*yy-w*.5*ds,z=v.forward[2]+v.up[2]*yy-w*.5*dz;
     for(let i=y*w,end=i+w;i<end;i++,x+=ds,z+=dz){
       let c=px[i],type=c>>>24;
       if((type===1||type===2||type===10)&&depth[i]>.008){
         let D=1/depth[i],a=v.pos[0]+x*D,b=v.pos[2]+z*D;
         let u=((floor(a*41)&255)+(floor(b*41)&255)*256)*4,k=((floor(a*5)&255)+(floor(b*5)&255)*256)*4;
         let delta=((n[u]-128)*.101+(n[k+2]-128)*(type===1?.101:.32))*(1-D*.008);
         let light=1;
         if(D<18&&type===1){
           let ax=a-this.centre.o[0],az=b-this.centre.o[2],u=ax*this.centre.x[0]+az*this.centre.x[2],l=ax*this.centre.z[0]+az*this.centre.z[2];
           let sdf=max(abs(u-.07)*.82,abs(l+.11)*.407,sqrt(u*u*.54+l*l*.109));
           light=.31+.69*smooth(.68,1.17,sdf)
         }
         px[i]=color(((c&255)+delta)*light,((c>>8&255)+delta)*light,((c>>16&255)+delta)*light)|0xff000000
       }else px[i]=c|0xff000000
     }
   }
 }
 render(batch,v,x,y,w,h){
   this.resize(w,h);this.depth.fill(0);this.f=h*.5*v.lens;
   let t=themes[v.mode];this.sky(v,t);
   this.centre=batch.find(item=>item.shadow)?.f||batch[0].f;
   for(let item of batch)if(!item.shadow)this.draw(item,v,t);
   this.texture(v);this.ctx.putImageData(this.image,x,y);
 }
}
