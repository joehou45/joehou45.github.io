"""One JSON line per sensor sample and actuator response. 115200 8N1."""
import json
import sys
import serial

with serial.Serial(sys.argv[1], 115200, timeout=1, write_timeout=1) as port:
    for sample in sys.stdin.buffer:
        port.write(sample)
        response = port.read_until(b"\n", size=256)
        if not response.endswith(b"\n"):
            raise TimeoutError("Missing or oversized controller response")
        print(json.dumps(json.loads(response)), flush=True)
