// ITU-R P.838-3 coefficient tables for linear and circular polarization
const coefficients14=[[[-5.3398,-0.35351,-0.23789,-0.94158],[-0.10008,1.2697,0.86036,0.64552],[1.13098,0.454,0.15354,0.16817],-0.18961,0.71147],[[-3.80595,-3.44965,-0.39902,0.50167],[0.56934,-0.22911,0.73042,1.07319],[0.81061,0.51059,0.11899,0.27195],-0.16398,0.63297],[[-0.14318,0.29591,0.32177,-5.3761,16.1721],[1.82442,0.77564,0.63773,-0.9623,-3.2998],[-0.55187,0.19822,0.13164,1.47828,3.4399],0.67849,-1.95537],[[-0.07771,0.56727,-0.20238,-48.2991,48.5833],[2.3384,0.95545,1.1452,0.791669,0.791459],[-0.76284,0.54039,0.26809,0.116226,0.116479],-0.053739,0.83433]]
function rain14(p,lat){
 let {rain:R0,f,el,height:h}=p
 if(!R0||h<=0)return 0
 let x=Math.log10(f),e=el*D
 let [H,V,A,B]=coefficients14.map(([a,b,c,m,d],i)=>{
  let y=a.reduce((v,w,j)=>v+w*Math.exp(-(((x-b[j])/c[j])**2)),m*x+d)
  return i<2?10**y:y
 })
 let pol=cos(e)**2*[0,1,-1,0,1][p.pol],k=(H+V+(H-V)*pol)/2,alpha=(H*A+V*B+(H*A-V*B)*pol)/(2*k)
 let g=k*R0**alpha,L=el>=5?h/sin(e):2*h/(sqrt(sin(e)**2+2*h/8500)+sin(e)),G=L*cos(e)
 let r=1/(1+.78*sqrt(G*g/f)-.38*(1-Math.exp(-2*G)))
 let path=atan2(h,G*r)>e?L*r:h/sin(e),chi=Math.max(0,36-Math.abs(lat))
 let attenuation=g*path/(1+sqrt(sin(e))*(31*(1-Math.exp(-el/(1+chi)))*sqrt(path*g)/f**2-.45))
 let prob=p.prob??.01
 if(!(prob>=.001&&prob<=5))throw Error('超越率須為 0.001–5%')
 if(prob===.01||attenuation<=0)return attenuation
 let beta=prob>=1||Math.abs(lat)>=36?0:.005*chi+(el>=25?0:1.8-4.25*sin(e))
 return attenuation*(prob/.01)**(-(.655+.033*Math.log(prob)-.045*Math.log(attenuation)-beta*(1-prob)*sin(e)))
}
function mask14(a,az){
 if(a.at(-1)[0]-a[0][0]===360&&a.at(-1)[1]!==a[0][1])throw Error('0 與 360 度遮罩高度需一致')
 return interp11([[a.at(-1)[0]-360,a.at(-1)[1]],...a,[a[0][0]+360,a[0][1]]],az)
}
function loss14(km,f){return 20*Math.log10(4*PI*km*1e12*f/299792458)}
function stk14([eirp,loss,weather,flux]){
 let km=sqrt(10**((eirp-weather-flux)/10)/(4*PI))/1000
 return loss14(km,.435)-loss
}
jobs9[14]=(m,p)=>{
 let site=m.sites[m.gi],a=m.curves?.mask?parse11(m.curves.mask,'mask'):null
 let threshold=a?mask14(a,p.az):0,visible=p.el>=threshold,loss=loss14(p.range,p.f)
 let pol=[1,0,0,10*Math.log10(2),-20*Math.log10(Math.max(1e-6,cos(p.angle*D)))][p.pol],rain=rain14(p,site.lat)
 let rows=[['發射 dBW',10*Math.log10(p.w)],['饋線',-1],['發射增益',p.gain],['FSPL',-loss],['大氣',-.5],['極化',-pol],['雨衰',-rain],['地面 G/T',p.gt],['−k',228.6],['資料率',-10*Math.log10(p.rate*1e6)]]
 let eb=rows.reduce((v,r)=>v+r[1],0),margin=eb-p.req
 return {eb,margin,visible,metrics:[['Eb/N₀ dB',eb.toFixed(2)],['餘裕 dB',margin.toFixed(2)],['遮罩 °',threshold.toFixed(1)],['視線',visible?'可見':'遮蔽，鏈路不可用']],desc:'固定斜距預算 · P.618 年超越率 '+(p.prob??.01)+'%，輸入當地 R₀.₀₁ 及雨層相對高度。遮蔽時僅顯示理論功率。',head:['項目','dB'],rows}
}
views9[14]=(root,r)=>{summary9(root,r);imports11(root,14,{mask:'遮罩 CSV（方位角 °，仰角 °）'})}
registerLab(14,'鏈路與雨衰',{prob:['年超越率 %',.01,.001,5],f:['頻率 GHz',2.25,1,55],range:['斜距 km',1777,1,50000],rate:['速率 Mbps',10,.001,10000],w:['功率 W',4,.01,500],gain:['Tx dBi',0,-30,90],gt:['G/T dB/K',15,-50,80],req:['門檻 dB',9.6,-50,60],pol:['極化',0,['課程 1 dB','水平同向','垂直同向','圓對線','線性偏角']],angle:['偏角 °',45,0,90],az:['方位 °',180,0,360],el:['仰角 °',15,1,90],rain:['R₀.₀₁ mm/h',0,0,300],height:['雨層相對高度 km',4.5,0,10]},(...a)=>runPanel9(14,...a))
notes9.push('V14 · B8 12.635 dB、餘裕 3.035 dB（各 −0.005）。W11 的 435 MHz 報告 952 行由通量反算斜距，FSPL 最大差 0.00044 dB，僅檢驗報告內部一致性。')
