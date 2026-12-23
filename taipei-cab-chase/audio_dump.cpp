#include "src/scene.h"
#include <cstdio>
int main(){ Scene s; s.build(37.5f); FILE*f=fopen("track.txt","w"); for(int i=0;i<=37.5*50;i++){ float t=i/50.f; Camera c=s.camera(t); vec3 p=s.cab(t).pos, v=(s.cab(t+.02f).pos-s.cab(t-.02f).pos)/.04f; fprintf(f,"%f %f %f %f",t,length(p-c.pos),dot(p-c.pos,c.right)/length(p-c.pos),length(v)); for(int k=0;k<4;k++){ vec3 q=s.cop(k,t).pos-c.pos; fprintf(f," %f %f",length(q),dot(q,c.right)/length(q)); } vec3 a=c.pos; fprintf(f," %f\n",a.y);} fclose(f); for(float h:{7.40f,10.30f,15.60f,17.90f,28.35f,24.79f}) printf("%.3f ",s.clockTime(h)); }
