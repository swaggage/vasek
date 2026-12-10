"""Makes the Android app's pictures and sound from the website's lion icon. Run once; the results are saved in android-app/res."""
import math, struct, wave, pathlib
from PIL import Image, ImageDraw, ImageFilter
root = pathlib.Path(__file__).resolve().parent.parent
src = Image.open(root.parent / 'pwa_src' / 'icon-512.png').convert('RGB')
res = root / 'res'
D = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
def circ(size):
    m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return m.resize((size, size), Image.LANCZOS)
for d, k in D.items():
    out = res / f'mipmap-{d}'; out.mkdir(parents=True, exist_ok=True)
    fg = round(108 * k); src.resize((fg, fg), Image.LANCZOS).save(out / 'ic_launcher_foreground.png')  # adaptive: photo fills the layer
    n = round(48 * k); sq = src.resize((n, n), Image.LANCZOS)
    m = Image.new('L', (n * 4, n * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), radius=n * 4 // 5, fill=255)
    ic = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ic.paste(sq, (0, 0), m.resize((n, n), Image.LANCZOS)); ic.save(out / 'ic_launcher.png')
    rd = Image.new('RGBA', (n, n), (0, 0, 0, 0)); rd.paste(sq, (0, 0), circ(n)); rd.save(out / 'ic_launcher_round.png')
# Android 12+ start-up screen: the lion in a circle with a warm glow, on the Vasek background
S = 1152; C = 600
glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
for r, a in [(C // 2 + 52, 40), (C // 2 + 34, 70), (C // 2 + 18, 110)]:
    g.ellipse((S // 2 - r, S // 2 - r, S // 2 + r, S // 2 + r), fill=(255, 176, 74, a))
glow = glow.filter(ImageFilter.GaussianBlur(22))
ring = ImageDraw.Draw(glow); r = C // 2 + 10
ring.ellipse((S // 2 - r, S // 2 - r, S // 2 + r, S // 2 + r), fill=(255, 194, 61, 255))
lion = src.resize((C, C), Image.LANCZOS); glow.paste(lion, ((S - C) // 2, (S - C) // 2), circ(C))
dd = res / 'drawable-xxxhdpi'; dd.mkdir(parents=True, exist_ok=True); glow.save(dd / 'splash_lion.png')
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
