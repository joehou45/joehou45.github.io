from pathlib import Path
import sys
import json
import tempfile
import unittest
import wave
import struct
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import decode
try:
    import numpy as np
except ImportError:
    np = None


class Decode(unittest.TestCase):
    def test_dispatch(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'sample.cu8'
            path.write_bytes(bytes(2048))
            calls = []
            for mode in ('OQPSK 72k','OQPSK 80k','FSK'):
                path.with_suffix('.json').write_text(json.dumps(dict(mode=mode, encoding='cu8', rate=1024000, samples=1024)))
                if mode=='FSK':
                    with self.assertRaises(ValueError):
                        decode.decode(path)
                else:
                    decode.decode(path,lambda args,**kw:calls.append(args))
            self.assertEqual([a[1] for a in calls],['meteor_m2-x_lrpt','meteor_m2-x_lrpt_80k'])
            self.assertEqual(calls[0][-4:],['--samplerate','1024000','--baseband_format','u8'])

    @unittest.skipIf(np is None, 'install numpy for signal tests')
    def test_signal(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            src = folder/'tone.cu8'
            tone = np.sin(2*np.pi*1900*np.arange(1024000)/1024000)
            iq = 127.5+100*np.exp(2j*np.pi*2500*tone.cumsum()/1024000).view(float)
            src.write_bytes(iq.astype('uint8').tobytes())
            wav = folder/'tone.wav'
            decode.fm(src,wav,32000)
            with wave.open(str(wav),'rb') as f:
                samples = np.frombuffer(f.readframes(32000),dtype='<i2')
                self.assertEqual(np.argmax(abs(np.fft.rfft(samples))),1900)
            self.assertEqual(decode.pd120(wav,folder),0)
            src.with_suffix('.json').write_text(json.dumps(dict(mode='AFSK 1200', encoding='cu8', rate=1024000, samples=1024000)))
            def fake(cmd, input, stdout, check):
                self.assertEqual(cmd[2],'AFSK1200')
                self.assertEqual(len(input),44100)
                stdout.write(b'APRS: TEAM>APRS:T#001,001,002,003,004,005,00000000')
            self.assertTrue((decode.decode(src,fake)/'frames.txt').exists())
            fs = 32000
            pos = np.arange(int(248*.50848*fs))/fs % .50848
            tones = np.select([pos<.020,pos<.02208,pos<.14368,pos<.38688],[1200,1500,1600,1900],2150)
            pcm = 12000*np.sin(np.cumsum(2*np.pi*tones/fs))
            with wave.open(str(wav),'wb') as f:
                f.setparams((1,2,fs,0,'NONE',''))
                f.writeframes(bytes(6400)+pcm.astype('<i2').tobytes()+bytes(6400))
            self.assertEqual(decode.pd120(wav,folder),1)
            img = (folder/'pd120-1.png').read_bytes()
            self.assertEqual(struct.unpack('>II',img[16:24]),(640,496))


if __name__ == '__main__':
    unittest.main()
