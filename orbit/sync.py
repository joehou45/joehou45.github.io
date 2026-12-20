"""Orbit public data. Run with python3 sync.py OUTPUT_DIRECTORY."""
import csv, io, json, math, re, sys, time
from pathlib import Path
from urllib.request import Request, urlopen
from datetime import datetime, timezone, timedelta

def read(url):
    req=Request(url,headers={'User-Agent':'OrbitPages/3.0 (github.com/joehou45/joehou45.github.io)'})
    with urlopen(req,timeout=35) as r:
        return r.read().decode('utf-8',errors='replace')

def reports(s):
    tips=dict(re.findall(r"tips\.(a\d+) = new Array\(.*?, '(.*?)'\);",s))
    aliases={'AO-7':'AO-07','Marina':'MARINA','RS38S':'RS-38S','RS40S':'UmKA 1 (RS40S)','RS95S':'RS95S (QMR-KWT-2)'}
    out={}
    for row in s.split('</tr>'):
        m=re.search(r'>([^<>]+)_\[([^\]]+)\]</a>',row)
        if not m: continue
        name,mode=m.groups()
        name=aliases.get(name,name)
        for key in re.findall(r"show\('(a\d+)'",row):
            tip=re.sub(r'<s>.*?</s>','',tips.get(key,''))
            for state,call,ts in re.findall(r'(Not Heard|Telemetry Only|Heard)<br>([^<>]{1,32})<br>[^<>]*<br>(\d{4}-\d\d-\d\d \d\d:\d\d) UTC',tip):
                if ts>out.get(name,{}).get('time',''):
                    out[name]=dict(mode=mode,call=call,time=ts,kind={'Heard':1,'Telemetry Only':2,'Not Heard':3}[state])
    if len(out)<5: raise ValueError('AMSAT format or coverage changed')
    return out

def elements(s):
    a=s.strip().splitlines()
    if len(a)<90 or len(a)%3: raise ValueError('incomplete TLE')
    for i in range(0,len(a),3):
        x,y=a[i+1:i+3]
        if not (x.startswith('1 ') and y.startswith('2 ') and x[2:7]==y[2:7] and len(y)>=68): raise ValueError('invalid TLE')
        float(x[18:32]); float(y[52:63])
    return '\n'.join(a)

def constellation(text, minimum=30):
    # Preserve 6-digit catalogue numbers. Each row follows the field order below.
    fields='OBJECT_NAME NORAD_CAT_ID EPOCH MEAN_MOTION ECCENTRICITY INCLINATION RA_OF_ASC_NODE ARG_OF_PERICENTER MEAN_ANOMALY BSTAR MEAN_MOTION_DOT MEAN_MOTION_DDOT'.split()
    result=[]
    for row in csv.DictReader(io.StringIO(text.lstrip('\ufeff'))):
        name,number,epoch,*values=[row[k].strip() for k in fields]
        datetime.fromisoformat(epoch)
        numbers=list(map(float,values))
        if not name or not number.isdigit() or not all(map(math.isfinite,numbers)) or not (0<numbers[0]<20 and 0<=numbers[1]<1):
            raise ValueError('Invalid GP data')
        result.append([name,number,epoch,*numbers])
    if len(result)<minimum or len({r[1] for r in result})!=len(result):
        raise ValueError('Incomplete or duplicate GP data')
    return sorted(result,key=lambda r:int(r[1]))

def electron_payloads(text):
    # Curated mission: Rocket Lab's Fasten Your Space Belts, BlackSky Gen-3 1.
    rows = constellation(text, minimum=1)
    if {row[1] for row in rows} != {'63027'}:
        raise ValueError('Unexpected Electron mission catalogue ID')
    return rows

def frequencies(s):
    # SatNOGS DB (CC BY-SA 4.0), active confirmed channels, lower band endpoints
    out={}
    for x in json.loads(s):
        if x['alive'] and x['status']=='active' and x['downlink_low'] and not x['unconfirmed'] and x.get('norad_cat_id'):
            out.setdefault(x['norad_cat_id'],[]).append([x['description'][:55],x['downlink_low'],x['uplink_low']])
    if len(out)<100: raise ValueError('incomplete SatNOGS DB')
    return out

if __name__=='__main__':
    folder=Path(sys.argv[1])
    folder.mkdir(exist_ok=True)
    today=datetime.now(timezone(timedelta(hours=8)))
    for key,url,transform in [
        *[(key,'https://celestrak.org/NORAD/elements/gp.php?GROUP='+group+'&FORMAT=csv',constellation)
          for key,group in [('planet','planet'),('iridium','iridium-NEXT'),('starlink','starlink')]],
        ('rocketlab','https://celestrak.org/NORAD/elements/gp.php?CATNR=63027&FORMAT=csv',electron_payloads),
        ('reports','https://status.amsat.org/',reports),
        ('tle','https://www.amsat.org/tle/current/nasabare.txt',elements),
        ('radio','https://db.satnogs.org/api/transmitters/',frequencies)]:
        path=folder/(key+'.json')
        try:
            previous=json.loads(path.read_text()) if path.exists() else {}
            if key in ('radio','reports') and previous and today.day!=1: continue
            data=transform(read(url))
            if transform is constellation and len(data)<0.8*len(previous.get('data',[])):
                raise ValueError('Unexpected catalogue size drop')
            if previous.get('data')==json.loads(json.dumps(data)):
                print(key,'unchanged')
                continue
            payload={'at':int(time.time()*1000),'data':data}
            path.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')))
            print(key,len(data))
        except Exception as e:
            print('::warning::Keeping previous',key,str(e))
