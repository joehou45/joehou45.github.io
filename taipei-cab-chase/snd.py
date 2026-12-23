import numpy as np
from scipy.signal import butter,sosfilt
import wave
sr=44100; D=37.5; n=int(sr*D); t=np.arange(n)/sr; R=np.random.default_rng(3)
T=np.loadtxt('track.txt'); I=lambda c:np.interp(t,T[:,0],T[:,c])
bp=lambda x,a,b,o=2:sosfilt(butter(o,[a,b],'band',fs=sr,output='sos'),x)
lp=lambda x,a,o=2:sosfilt(butter(o,a,'low',fs=sr,output='sos'),x)
N=lambda:R.standard_normal(n).astype('f4')
out=np.zeros((2,n))
def add(x,g,pan=0):
    a=(np.clip(pan,-1,1)+1)*np.pi/4; out[0]+=x*g*np.cos(a); out[1]+=x*g*np.sin(a)
for c in (0,1): out[c]+=bp(N(),900,9000)*.018+bp(N(),2500,6000)*.012*(1+.4*np.sin(t*.7+c))+lp(N(),140)*.35
# wind by speed
sp=I(3); out[0]+=bp(N(),250,1200)*.05*(sp/70)**2; out[1]+=bp(N(),250,1200)*.05*(sp/70)**2
# cab engine
d=I(1); pan=I(2); acc=np.gradient(np.convolve(sp,np.ones(4000)/4000,'same'))*sr; f=(46+sp*.75+np.clip(acc,-20,25)*.7)*(1+.01*np.sin(2*np.pi*5.3*t)); ph=2*np.pi*np.cumsum(f)/sr
e=sum(np.sin(ph*k+k)*w for k,w in [(1,1),(2,.7),(3,.5),(4,.33),(6,.2),(8,.12)]); e=np.tanh(e*1.3); tur=np.sin(ph*11.02)*.05+bp(N(),1200,3200)*.13
add((e*.5+tur)*(.8+.2*np.sin(2*np.pi*23*t)),.15/(1+d/14)*2,pan*.7)
# sirens
for k in range(4):
    dd=np.convolve(np.pad(I(4+2*k),2000,'edge'),np.ones(4001)/4001,'valid')[:n]; pn=I(5+2*k); v=np.gradient(dd)*sr; dop=343/(343+np.clip(v,-90,90)); g=1/(1+(dd/16)**1.5)
    if k>=2: g*=np.clip((t-28)/2,0,1)*.7
    w=(t*[.55,.62,.7,.5][k]+k*.31)%1; tone=np.where((w%.5)<.25,960,690)if k%2==0 else 650+650*(.5-.5*np.cos(2*np.pi*((t*1.1+.2)%1)))
    p=2*np.pi*np.cumsum(tone*dop)/sr; s=np.sin(p)+.35*np.sin(2*p)+.2*np.sin(3*p); s=bp(s,400,3500,1); wet=np.zeros(n)
    for dl,a in ((.09,.4),(.17,.3),(.31,.2),(.47,.12)): m=int(dl*sr); wet[m:]+=s[:-m]*a
    add(s*g+wet*g**.6*.35,.10,pn*.8)
# impacts
for h,pw in zip([8.666,12.051,18.699,21.616,34.486,30.028],[1,1.2,1.3,1,1.15,1.7]):
    i=int(h*sr); m=min(n-i,int(1.8*sr)); u=np.arange(m)/sr; x=np.sin(2*np.pi*(42+60*np.exp(-u*22))*u)*np.exp(-u*6)*1.1
    q=R.standard_normal(m); x+=bp(q,300,4500)*np.exp(-u*11)*1.4
    for fr in R.uniform(180,3200,16): x+=np.sin(2*np.pi*fr*u+R.uniform(0,6))*np.exp(-u*R.uniform(4,13))*.09
    x+=bp(R.standard_normal(m)*(R.random(m)>.985)*6,2500,9000)*np.exp(-u*2.2)*.5
    out[0,i:i+m]+=x*.42*pw; out[1,i:i+m]+=np.roll(x,40)*.42*pw
# train under the viaduct and past the deck
for h in (9.56,14.84):
    g=np.exp(-((t-h)/.9)**2); add(lp(N(),420)*g,.35,np.clip((t-h),-1,1))
# pulse: 120 bpm, A minor
b=.125; roots=[55,55,43.65,49]; mus=np.zeros(n); pad=np.zeros((2,n))
for s16 in range(int(D/b)):
    i=int(s16*b*sr); bar=s16//16; r=roots[(bar//1)%4]; fr=r*[1,1,2,1,1,2,1,1.5][s16%8]; m=min(int(.13*sr),n-i); u=np.arange(m)/sr; saw=2*((fr*u)%1)-1+.6*(2*((fr*1.006*u)%1)-1); mus[i:i+m]+=saw*np.exp(-u*14)*(.7 if s16%4 else 1)
    if s16%4==0 and h: k=min(int(.28*sr),n-i); v=np.arange(k)/sr; mus[i:i+k]+=np.sin(2*np.pi*(48*v+9*(1-np.exp(-v*30))))*np.exp(-v*11)*2.0
    if s16%8==4: k=min(int(.2*sr),n-i); v=np.arange(k)/sr; mus[i:i+k]+=bp(R.standard_normal(k),900,7000)*np.exp(-v*22)*1.1
mus=lp(mus,1100+0,2); env=np.clip((t-1.0)/2.5,0,1)
for bar in range(int(D/2)+1):
    r=roots[bar%4]*4; a=int(bar*2*sr); m=min(int(2.3*sr),n-a)
    if m<=0: break
    u=np.arange(m)/sr; w=np.minimum(1,u/.4)*np.clip((2.3-u)/.4,0,1)
    for j,q in enumerate((1,1.2 if bar%4<2 else 1.25,1.5,2)): 
        for c in (0,1): pad[c,a:a+m]+=(2*((r*q*(1+(.004 if c else -.004))*u+j*.3)%1)-1)*w
for c in (0,1): out[c]+=mus*.085*env+lp(pad[c],900)*.014*env
fade=np.clip(t/.5,0,1)*np.clip((D-t)/1.2,0,1); out*=fade; out=np.tanh(out*1.25/np.percentile(np.abs(out),99.7)*.62)*.92
w=wave.open('snd.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out.T*32767).astype('<i2').tobytes()); w.close(); print(np.abs(out).max(),np.sqrt((out**2).mean()))
