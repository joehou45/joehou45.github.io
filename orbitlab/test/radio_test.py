from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import station


class Radio(unittest.TestCase):
    def test_schedule(self):
        j = dict(start=1000, end=1020, epoch=0, hz=145800000)
        q = dict(format='OL20', rate=1024000, jobs=[j])
        self.assertEqual(station.validate(q, 0), [j])
        for bad in ([j, j], [dict(j, hz=-1)], [dict(j, epoch=-station.WEEK)]):
            with self.assertRaises(ValueError):
                station.validate(dict(q, jobs=bad), 0)

        def fake(args, stdout, **kw):
            self.assertEqual(args[2], '145800000')
            stdout.write(bytes(int(args[6])*2))

        with tempfile.TemporaryDirectory() as d:
            path = station.record(j, Path(d), fake, lambda: 1000)
            self.assertEqual(path.stat().st_size, 40960)
            with self.assertRaises(FileExistsError):
                station.record(j, Path(d), fake, lambda: 1000)
            with self.assertRaises(IOError):
                station.record(dict(j, start=1001), Path(d), lambda *a, **kw: None, lambda: 1001)


if __name__ == '__main__':
    unittest.main()
