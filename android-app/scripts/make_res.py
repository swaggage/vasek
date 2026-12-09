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
# alarm sound: a soft bell arpeggio that loops (C E G C, then E G C E), about 3.2 seconds
rate = 44100; L = int(rate * 3.2); buf = [0.0] * L
def bell(t0, f, amp):
    for i in range(int(rate * 1.6)):
        j = int(t0 * rate) + i
        if j >= L: break
        t = i / rate; env = math.exp(-t * 3.2) * min(1, t * 400)
        buf[j] += amp * env * (math.sin(2 * math.pi * f * t) + .35 * math.sin(2 * math.pi * 2 * f * t) * math.exp(-t * 4) + .12 * math.sin(2 * math.pi * 3.01 * f * t) * math.exp(-t * 6) + .06 * math.sin(2 * math.pi * 4.2 * f * t) * math.exp(-t * 9))
N = lambda n: 440 * 2 ** ((n - 69) / 12)
for i, n in enumerate([72, 76, 79, 84]): bell(i * .2, N(n), .5)
for i, n in enumerate([76, 79, 84, 88]): bell(1.4 + i * .2, N(n), .45)
pk = max(abs(x) for x in buf); rw = res / 'raw'; rw.mkdir(parents=True, exist_ok=True)
with wave.open(str(rw / 'vasek_chime.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
    w.writeframes(b''.join(struct.pack('<h', int(x / pk * 0.85 * 32767)) for x in buf))
print('done')
