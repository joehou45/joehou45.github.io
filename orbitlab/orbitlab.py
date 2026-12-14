"""OrbitLab local API. Requires Python 3 and Node.js 18+ on PATH."""
import json
from pathlib import Path
import subprocess

_JS = """
const fs=require('node:fs'),vm=require('node:vm')
const c=vm.createContext({input:JSON.parse(fs.readFileSync(0,'utf8')),setTimeout})
for(const f of ['satellite.min','engine','catalog','power','v3','v4','v5','v6','v7','v8'])
 vm.runInContext(fs.readFileSync(f+'.js','utf8'),c)
vm.runInContext('('+main.toString()+')()',c).then(x=>console.log(JSON.stringify(x)),e=>{console.error(e.message);process.exitCode=1})
async function main(){
 let {mission:m,mode,options}=input;m=m||demo()
 const s=m.sats[m.si],e={...epsBase,...s.eps}
 const n={power:4,dynamics:7,fleet:8}[mode]
 if(!n)throw Error("Expected fleet, power, or dynamics")
 m.lab={...m.lab,[n]:{...m.lab?.[n],...options}}
 let p=labCfg(n,m)
 for(let [k,x] of Object.entries(options))if(p[k]!==x)throw Error('Invalid option '+k)
 if(n===4)return run4(m,p)
 if(n===7){
   p.precise=m.preciseLight===true
   p.order=[0,2,4,6][p.gravity]
   return propagate7(state7(s,m.time),m.time,p.hours*3600,p)
 }
 if(p.planes*p.per*m.sites.length*p.hours>350000)throw Error('Scenario too large')
 Object.assign(p,{theta:gmst(m.time),eff:e.cell*e.mppt/10000,reserve:e.reserve})
 let candidates=rank8(candidates8(p).map(j=>fleet8(j,m.sites)),p)
 return {baseline:fleet8(p,m.sites,true),candidates,power:energy8({...p,h:candidates[0].h})}
}
"""

def analyze(mode="fleet", mission=None, **options):
    """Analyze a trusted exported mission dict or use the deterministic demo."""
    result = subprocess.run(
        ["node", "-e", _JS], cwd=Path(__file__).resolve().parent,
        input=json.dumps(dict(mode=mode, mission=mission, options=options), allow_nan=False),
        capture_output=True, text=True, timeout=180)
    if result.returncode:
        raise ValueError(result.stderr)
    return json.loads(result.stdout)

if __name__ == "__main__":
    print(json.dumps(analyze(), indent=2))
