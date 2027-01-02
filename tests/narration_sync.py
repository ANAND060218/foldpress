"""Check all eight sample takes against a decoded #read/home export with one second per page."""
import sys
from pathlib import Path
import av
import numpy as np
from scipy.signal import correlate

RATE = 48000
def mono(path):
    with av.open(str(path)) as stream:
        resample = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        chunks = [x.to_ndarray().ravel() for f in stream.decode(audio=0) for x in resample.resample(f)]
        chunks.extend(x.to_ndarray().ravel() for x in resample.resample(None))
    return np.concatenate(chunks)

mix = mono(sys.argv[1])
start = 0
offsets = []
for i in range(1, 9):
    clip = mono(Path(__file__).resolve().parents[1]/"public"/"narration"/f"home-{i}.mp3")
    expected = start + round(0.32*RATE)
    lo = expected - RATE//5
    excerpt = mix[lo:expected + len(clip) + RATE//5]
    similarity = correlate(excerpt, clip, mode="valid", method="fft")
    pos = int(similarity.argmax())
    offset = lo + pos - expected
    quality = similarity[pos] / (np.linalg.norm(clip) * np.linalg.norm(excerpt[pos:pos+len(clip)]))
    print(f"Page {i}  correlation {quality:.3f}  offset {offset*1000/RATE:.2f} ms")
    assert quality > .65, i
    offsets.append(abs(offset))
    start += max(RATE, len(clip) + round(.55*RATE))
assert max(offsets) < RATE/24
print("PASS all eight original voice clips present and timed within one frame")
