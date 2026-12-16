"""OrbitLab V21 local receive decoders. Accept only V20 tagged CU8."""
import argparse
import json
from pathlib import Path
import struct
import subprocess
import wave
import zlib

PIPELINES = {'OQPSK 72k': 'meteor_m2-x_lrpt', 'OQPSK 80k': 'meteor_m2-x_lrpt_80k'}
FS = 32000


def fm(src, dst, rate):
    import numpy as np
    # Integrate by 16, then filter at 64 kHz before final 2x decimation.
    t = np.arange(-48, 49)
    taps = np.sinc(t*0.35)*np.hamming(97)
    taps /= taps.sum()
    history = np.zeros(96, dtype=complex)
    prev = 0j
    with src.open('rb') as f, wave.open(str(dst), 'wb') as out:
        out.setparams((1, 2, rate, 0, 'NONE', ''))
        while True:
            data = f.read(2048000)
            if not data:
                break
            z = (np.frombuffer(data, dtype='u1').astype('f')-127.5).view('complex64')
            z = np.concatenate((history, z.reshape(-1, 16).mean(axis=1)))
            history = z[-96:]
            z = np.convolve(z, taps, 'valid')[::2]
            phase = np.angle(z*np.conj(np.r_[prev,z[:-1]]))
            prev = z[-1]
            audio = (phase-phase.mean())*22000
            if rate != FS:
                audio = np.interp(np.arange(0,len(audio)-1,FS/rate), np.arange(len(audio)), audio)
            out.writeframesraw(audio.clip(-32767,32767).astype('<i2').tobytes())


def png(dst, rgb):
    def chunk(tag, data):
        return struct.pack('>I', len(data))+tag+data+struct.pack('>I', zlib.crc32(tag+data))
    header = struct.pack('>IIBBBBB', rgb.shape[1], rgb.shape[0], 8, 2, 0, 0, 0)
    pixels = b''.join(b'\0'+row.tobytes() for row in rgb)
    dst.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR', header)
                    +chunk(b'IDAT', zlib.compress(pixels))+chunk(b'IEND', b''))


def pd120(wav, folder):
    import numpy as np
    # Seek repeated 20 ms sync tones. Each scan carries two luminance lines.
    with wave.open(str(wav), 'rb') as f:
        if (f.getframerate(), f.getnchannels(), f.getsampwidth()) != (FS,1,2):
            raise ValueError('expected 32 kHz mono PCM16')
        samples = np.frombuffer(f.readframes(f.getnframes()), dtype='<i2')
    hits = []
    for offset in range(0, len(samples), FS*10):
        block = samples[offset:offset+FS*10].astype(float)
        frames = block[:len(block)//32*32].reshape(-1,32)
        corr = np.abs(frames @ np.exp(2j*np.pi*1200*np.arange(32)/FS))
        hits.extend(corr > .59*np.sqrt(32*(frames**2).sum(axis=1)))
    edges = np.diff(np.array([False]+hits+[False],dtype=int))
    starts, ends = np.where(edges==1)[0], np.where(edges==-1)[0]
    sync = ends[(ends-starts>=16)&(ends-starts<=24)]
    groups = []
    for pos in sync:
        if not groups or abs(pos-groups[-1][-1]-508.48)>3 or len(groups[-1])>=248:
            groups.append([])
        groups[-1].append(pos)
    count = 0
    for group in groups:
        if len(group)<6:
            continue
        rows = []
        for pos in group:
            start = int((pos-22)*32)
            if start<0 or start+17000>len(samples):
                continue
            data = samples[start:start+17000].astype(float)
            # Analytic audio, limited to the picture band and sync.
            spec = np.fft.fft(data)
            freq = np.fft.fftfreq(len(data), 1/FS)
            spec[(freq<800)|(freq>2800)] = 0
            z = np.fft.ifft(spec)
            tone = np.angle(z[1:]*z[:-1].conj())*FS/(2*np.pi)
            smooth = np.convolve(tone,np.ones(7)/7,'same')
            edge = np.flatnonzero(smooth[640:758]>1390)
            if len(edge)==0:
                continue
            ix = 640+edge[0]+(2.08+.19*(np.arange(2560)+.5))*32
            y,cr,cb,y2 = np.clip((np.interp(ix,np.arange(len(smooth)),smooth)-1500)*255/800,0,255).reshape(4,640)
            cr -= 128
            cb -= 128
            for luma in (y,y2):
                rows.append(np.stack([luma+1.402*cr,luma-.344136*cb-.714136*cr,luma+1.772*cb],axis=1))
        if len(rows)>=12:
            count += 1
            suffix = '-partial' if len(rows)<496 else ''
            png(folder/f'pd120-{count}{suffix}.png',np.clip(rows,0,255).astype('uint8'))
    return count


def decode(src, run=subprocess.run):
    src = Path(src).resolve()
    meta = json.loads(src.with_suffix('.json').read_text())
    if (src.suffix != '.cu8' or meta['encoding'] != 'cu8' or meta['rate'] != 1024000
            or not 0 < src.stat().st_size == 2*meta['samples'] <= 3686400000
            or src.stat().st_size % 2048):
        raise ValueError('invalid CU8 or metadata')
    mode = meta['mode']
    folder = src.with_suffix('.products')
    folder.mkdir(exist_ok=True)
    if mode in PIPELINES:
        run(['satdump', PIPELINES[mode], 'baseband', str(src), str(folder),
             '--samplerate','1024000','--baseband_format','u8'], check=True)
    elif mode in ('FM', 'FM · PD120', 'AFSK 1200'):
        audio = folder/'audio.wav'
        packet = mode == 'AFSK 1200'
        fm(src, audio, 22050 if packet else FS)
        if packet:
            with wave.open(str(audio),'rb') as stream, (folder/'frames.txt').open('wb') as frames:
                run(['multimon-ng','-a','AFSK1200','-t','raw','-'],
                    input=stream.readframes(stream.getnframes()), stdout=frames, check=True)
        elif mode == 'FM · PD120' and not pd120(audio,folder):
            print('No PD120 sync train found. WAV retained.')
    else:
        raise ValueError('Unsupported mode. Original IQ retained.')
    return folder


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('capture', type=Path)
    print(decode(parser.parse_args().capture))
