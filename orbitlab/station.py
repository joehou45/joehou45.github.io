"""OrbitLab receive-only UTC scheduler. No hardware access without --receive."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess
import time

RATE = 1024000
WEEK = 604800000


def now():
    return int(time.time()*1000)


def validate(plan, clock):
    if plan['format'] != 'OL20' or plan['rate'] != RATE or not 1 <= len(plan['jobs']) <= 200:
        raise ValueError("unexpected schedule")
    previous = 0
    for j in plan['jobs']:
        if not all(type(j[k]) is int for k in ('start', 'end', 'hz', 'epoch')):
            raise ValueError("expected integer units")
        a, b = j['start'], j['end']
        if (not 0 < b-a <= 1800000 or a < previous or b <= clock
                or b > clock+WEEK+1000 or not 24000000 <= j['hz'] <= 1766000000
                or max(abs(t-j['epoch']) for t in (a,b)) > WEEK):
            raise ValueError("invalid time, epoch, overlap or frequency")
        previous = b
    return plan['jobs']


def record(j, folder, run=subprocess.run, clock=now):
    base = folder / str(j['start'])
    dest = base.with_suffix('.cu8')
    tmp = base.with_suffix('.partial')
    meta = base.with_suffix('.json')
    start = clock()
    samples = (j['end']-start)*1024
    if not 0 < samples <= 1800000*1024 or start < j['start']:
        raise ValueError('outside recording window')
    if dest.exists() or meta.exists():
        raise FileExistsError(dest)
    if shutil.disk_usage(folder).free < samples*2 + 64000000:
        raise OSError('insufficient space')
    with tmp.open('xb') as stream:
        run(['rtl_sdr','-f',str(j['hz']),'-s',str(RATE),'-n',str(samples),'-'],
            stdout=stream, check=True, timeout=samples/RATE+15)
    if tmp.stat().st_size != samples*2:
        raise IOError('incomplete IQ')
    tmp.rename(dest)
    with meta.open('x') as f:
        json.dump(dict(j, rate=RATE, requestedAt=start, samples=samples, encoding='cu8'), f)
    return dest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('schedule', type=Path)
    parser.add_argument('--receive', action='store_true')
    parser.add_argument('--decode', action='store_true')
    args = parser.parse_args()
    jobs = validate(json.loads(args.schedule.read_text(encoding='utf8')), now())
    print(len(jobs), 'passes, estimated MB', sum(j['end']-j['start'] for j in jobs)*.002048)
    if not args.receive:
        print('Preview only')
        return
    if not shutil.which('rtl_sdr'):
        raise SystemExit('Install rtl_sdr first')
    folder = Path('captures')
    folder.mkdir(exist_ok=True)
    lock = folder / '.receiver'
    if args.decode:
        from decode import decode
    pool = ThreadPoolExecutor(max_workers=1)
    results = []
    lock.mkdir()
    try:
        for job in jobs:
            while True:
                delay = (job['start']-now())/1000
                if delay <= 0:
                    break
                time.sleep(min(5, delay))
            if now() >= job['end']:
                print('Skipped expired pass', job['start'])
                continue
            path = record(job, folder)
            print(path)
            if args.decode:
                results.append(pool.submit(decode, path))
    finally:
        lock.rmdir()
        pool.shutdown(wait=True)
    for future in results:
        print(future.result())


if __name__ == '__main__':
    main()
