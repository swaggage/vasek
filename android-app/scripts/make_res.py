"""Makes the Android app's alarm sound. Run once; the result is saved in android-app/res."""
import math, struct, wave, pathlib
from PIL import Image, ImageDraw, ImageFilter
root = pathlib.Path(__file__).resolve().parent.parent
res = root / 'res'
# The icons and the start-up animation are made by make_icon.py.
# alarm sound "Morning melody": a tune you can hum, centred on C5 (523 Hz, close to the 500 Hz RMIT found best),
# 110 beats a minute, 4 bars that loop without a gap. The same notes as melodyPlay() in src/sleep2.js.
import numpy as np
rate = 44100; beat = 60 / 110; L = int(round(rate * 16 * beat)); buf = np.zeros(L)
MEL = [(72, 1), (76, 1), (74, 1), (72, 1), (67, 1), (69, 1), (72, 2), (76, 1), (74, 1), (72, 1), (69, 1), (67, 1), (71, 1), (72, 2)]
BASS = [(60, 0), (60, 2), (65, 4), (65, 6), (64, 8), (64, 10), (55, 12), (60, 14)]
N = lambda n: 440 * 2 ** ((n - 69) / 12)
def bell(t0, f, amp, ln):
    n = int(rate * max(1.0, ln * 1.8)); t = np.arange(n) / rate
    att = np.minimum(1, t * 160)
    w = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dk / max(0.5, ln * 1.6)) for k, a, dk in [(1, 1, 3.2), (2, .35, 4.5), (3.01, .12, 6), (4.2, .05, 9)])
    idx = (int(t0 * rate) + np.arange(n)) % L  # tails wrap round, so the loop is seamless
    np.add.at(buf, idx, amp * att * w)
t = 0
for m, d in MEL: bell(t, N(m), .55, d * beat); t += d * beat
for m, at in BASS: bell(at * beat, N(m - 12), .22, 2 * beat)
pk = np.abs(buf).max(); rw = res / 'raw'; rw.mkdir(parents=True, exist_ok=True)
with wave.open(str(rw / 'vasek_chime.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
    w.writeframes((buf / pk * 0.88 * 32767).astype('<i2').tobytes())
print('done')
