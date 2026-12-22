"""Join the complete project locally after cloning. Python 3, no dependencies."""
from pathlib import Path
from hashlib import sha256
folder = Path(__file__).resolve().parent
data = b''.join((folder/f'part-{i:02d}').read_bytes() for i in range(11))
if sha256(data).hexdigest() != '32a54074c6654cdb10f42bfb800d2464337a695d2cd429594fcda2f89451c1e6':
    raise ValueError('Project checksum mismatch. Check part-00 through part-10.')
out = folder/'java_sparrows_animated.blend'
if out.exists() and out.read_bytes()!=data:
    raise FileExistsError(f'Please move your edited project first: {out}')
out.write_bytes(data)
print(out)
