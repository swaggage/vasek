"""The Vasek icon (December 2026): the lion in a gold ring with the sun sitting on it, on a garnet sky. The same picture as
the start-up screen and the Day Arc. Makes the website's icons and the Android app's launcher icon (with a themed,
one-colour version for Android 13+), and the animated start-up ring. Run once; the results are saved in the repo.
Needs rsvg-convert and Pillow."""
import base64, io, pathlib, subprocess
from PIL import Image
here = pathlib.Path(__file__).resolve().parent.parent          # android-app/
site = here.parent / 'pwa_src'
res = here / 'res'
photo = Image.open(site / 'lion-photo.png').convert('RGB')
buf = io.BytesIO(); photo.save(buf, 'PNG'); PHOTO = base64.b64encode(buf.getvalue()).decode()

# Master drawing on a 1024 canvas. Ring r=330, photo r=306, sun at 34° clockwise from the top.
import math
A = math.radians(34); SX, SY = 512 + 330 * math.sin(A), 512 - 330 * math.cos(A)
def medallion():
    return f'''
  <g>
    <circle cx="512" cy="512" r="372" fill="url(#halo)"/>
    <circle cx="512" cy="512" r="330" fill="none" stroke="url(#gold)" stroke-width="26"/>
    <clipPath id="ph"><circle cx="512" cy="512" r="304"/></clipPath>
    <image xlink:href="data:image/png;base64,{PHOTO}" x="200" y="200" width="624" height="624" clip-path="url(#ph)" preserveAspectRatio="xMidYMid slice"/>
    <circle cx="512" cy="512" r="304" fill="none" stroke="#2B111C" stroke-opacity=".55" stroke-width="6"/>
    <circle cx="{SX:.1f}" cy="{SY:.1f}" r="96" fill="url(#sunglow)"/>
    <circle cx="{SX:.1f}" cy="{SY:.1f}" r="74" fill="#2B111C"/>
    <circle cx="{SX:.1f}" cy="{SY:.1f}" r="58" fill="url(#sun)"/>
  </g>'''
DEFS = f'''<defs>
    <radialGradient id="sky" cx="512" cy="400" r="720" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#5C2338"/><stop offset=".5" stop-color="#3A1726"/><stop offset="1" stop-color="#2B111C"/></radialGradient>
    <radialGradient id="halo" cx="512" cy="512" r="372" gradientUnits="userSpaceOnUse">
      <stop offset=".8" stop-color="#FFC23D" stop-opacity=".0"/><stop offset=".9" stop-color="#FFC23D" stop-opacity=".22"/><stop offset="1" stop-color="#FFC23D" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" x1="250" y1="180" x2="780" y2="860" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#FFE7A3"/><stop offset=".45" stop-color="#FFC23D"/><stop offset="1" stop-color="#E0901A"/></linearGradient>
    <radialGradient id="sun" cx="{SX - 16:.1f}" cy="{SY - 18:.1f}" r="74" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#FFF8E2"/><stop offset=".55" stop-color="#FFD25E"/><stop offset="1" stop-color="#FFB02E"/></radialGradient>
    <radialGradient id="sunglow" cx="{SX:.1f}" cy="{SY:.1f}" r="96" gradientUnits="userSpaceOnUse">
      <stop offset=".6" stop-color="#FFC23D" stop-opacity=".55"/><stop offset="1" stop-color="#FFC23D" stop-opacity="0"/></radialGradient>
  </defs>'''
def svg(bg, fg, canvas=1024, scale=1.0):
    off = (canvas - 1024 * scale) / 2
    body = (f'<rect x="{-off / scale:.2f}" y="{-off / scale:.2f}" width="{canvas / scale:.2f}" height="{canvas / scale:.2f}" fill="url(#sky)"/>' if bg else '') + (medallion() if fg else '')
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{canvas}" height="{canvas}" viewBox="0 0 {canvas} {canvas}">{DEFS}<g transform="translate({off:.2f} {off:.2f}) scale({scale})">{body}</g></svg>'
def render(s, px, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = here / 'scripts' / '_icon.svg'; tmp.write_text(s)
    subprocess.run(['rsvg-convert', '-w', str(px), '-h', str(px), '-o', str(path), str(tmp)], check=True); tmp.unlink()

# Website: one picture works for every purpose (the sun stays inside the 80% "maskable" safe circle)
full = svg(True, True)
for name, px in [('icon-512.png', 512), ('icon-192.png', 192), ('icon-maskable.png', 512), ('apple-touch-icon.png', 180)]:
    render(full, px, site / name)
    if name == 'apple-touch-icon.png': Image.open(site / name).convert('RGB').save(site / name)  # no see-through corners on iPhone

# Android adaptive icon: 108dp layers; everything that matters inside the 66dp safe circle
D = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
SC = 86.5 / 108  # the 1024 drawing becomes 86.5dp wide, so the sun’s edge sits about 33dp from the middle
for d, k in D.items():
    out = res / f'mipmap-{d}'
    render(svg(False, True, 1024, SC), round(108 * k), out / 'ic_launcher_foreground.png')
    render(svg(True, False, 1024, SC), round(108 * k), out / 'ic_launcher_background.png')
    n = round(48 * k)
    render(full, n * 4, out / '_big.png')
    from PIL import ImageDraw
    big = Image.open(out / '_big.png').convert('RGBA'); (out / '_big.png').unlink()
    for nm, rr in [('ic_launcher.png', n * 4 // 5), ('ic_launcher_round.png', n * 2)]:
        m = Image.new('L', big.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, big.size[0] - 1, big.size[1] - 1), radius=rr, fill=255)
        ic = Image.new('RGBA', big.size, (0, 0, 0, 0)); ic.paste(big, (0, 0), m); ic.resize((n, n), Image.LANCZOS).save(out / nm)

AD = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_mono" />
</adaptive-icon>
'''
(res / 'mipmap-anydpi-v26').mkdir(exist_ok=True)
for nm in ['ic_launcher.xml', 'ic_launcher_round.xml']: (res / 'mipmap-anydpi-v26' / nm).write_text(AD)

# Themed icon (Android 13+, when "Themed icons" is on): the ring, the sun and the hills of the Day Arc in one colour
c, r = 54, 330 * 86.5 / 1024  # ring radius in the 108 viewport
sx, sy = c + r * math.sin(A), c - r * math.cos(A)
gap = math.radians(19)  # the ring stops either side of the sun
a0, a1 = A + gap, A - gap + 2 * math.pi
p0 = (c + r * math.sin(a0), c - r * math.cos(a0)); p1 = (c + r * math.sin(a1), c - r * math.cos(a1))
(res / 'drawable' / 'ic_launcher_mono.xml').write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="4" android:strokeLineCap="round" android:fillColor="#00000000"
        android:pathData="M{p0[0]:.2f},{p0[1]:.2f} A{r:.2f},{r:.2f} 0 1 1 {p1[0]:.2f},{p1[1]:.2f}" />
    <path android:fillColor="#FFFFFFFF" android:pathData="M{sx:.2f},{sy - 5.2:.2f}a5.2,5.2 0 1 1 0,10.4a5.2,5.2 0 1 1 0,-10.4z" />
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="3.6" android:strokeLineCap="round" android:strokeLineJoin="round" android:fillColor="#00000000"
        android:pathData="M37.5,61 C41.5,51.5 46,49 50.5,55.5 S57,63.5 61.5,57.5 S67.5,49.5 71,59" />
</vector>
''')

# Animated start-up (Android 12+): the ring draws itself, the sun rises onto it, the hills draw in. 288dp canvas,
# everything inside the 192dp circle Android shows.
C2, R2 = 144, 70
s2x, s2y = C2, C2 - R2  # the sun starts at the top of its group and the group turns to 34°
(res / 'drawable' / 'splash_anim.xml').write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<animated-vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt">
    <aapt:attr name="android:drawable">
        <vector android:width="288dp" android:height="288dp" android:viewportWidth="288" android:viewportHeight="288">
            <group android:name="ring" android:pivotX="{C2}" android:pivotY="{C2}" android:rotation="-90">
                <path android:name="ringPath" android:strokeColor="#FFC23D" android:strokeWidth="5" android:strokeLineCap="round" android:fillColor="#00000000"
                    android:trimPathEnd="0" android:pathData="M{C2 + R2},{C2} A{R2},{R2} 0 1 1 {C2 - R2},{C2} A{R2},{R2} 0 1 1 {C2 + R2},{C2}" />
            </group>
            <path android:name="hills" android:strokeColor="#FF7A5C" android:strokeWidth="4" android:strokeLineCap="round" android:strokeLineJoin="round" android:fillColor="#00000000"
                android:trimPathEnd="0" android:pathData="M112,156 C118,140 125,136 132,145 S143,158 150,150 S161,137 170,152" />
            <group android:name="sun" android:pivotX="{C2}" android:pivotY="{C2}" android:rotation="-120">
                <path android:name="sunGlow" android:fillAlpha="0" android:fillColor="#55FFC23D" android:pathData="M{s2x},{s2y - 20}a20,20 0 1 1 0,40a20,20 0 1 1 0,-40z" />
                <path android:name="sunDot" android:fillAlpha="0" android:pathData="M{s2x},{s2y - 12}a12,12 0 1 1 0,24a12,12 0 1 1 0,-24z">
                    <aapt:attr name="android:fillColor">
                        <gradient android:type="radial" android:centerX="{s2x - 3}" android:centerY="{s2y - 4}" android:gradientRadius="16"
                            android:startColor="#FFF8E2" android:centerColor="#FFD25E" android:endColor="#FFB02E" />
                    </aapt:attr>
                </path>
            </group>
        </vector>
    </aapt:attr>
    <target android:name="ringPath">
        <aapt:attr name="android:animation">
            <objectAnimator android:propertyName="trimPathEnd" android:duration="700" android:valueFrom="0" android:valueTo="1"
                android:valueType="floatType" android:interpolator="@android:interpolator/fast_out_slow_in" />
        </aapt:attr>
    </target>
    <target android:name="hills">
        <aapt:attr name="android:animation">
            <objectAnimator android:propertyName="trimPathEnd" android:startOffset="350" android:duration="550" android:valueFrom="0" android:valueTo="1"
                android:valueType="floatType" android:interpolator="@android:interpolator/fast_out_slow_in" />
        </aapt:attr>
    </target>
    <target android:name="sun">
        <aapt:attr name="android:animation">
            <objectAnimator android:propertyName="rotation" android:startOffset="150" android:duration="750" android:valueFrom="-120" android:valueTo="34"
                android:valueType="floatType" android:interpolator="@android:interpolator/fast_out_slow_in" />
        </aapt:attr>
    </target>
    <target android:name="sunDot">
        <aapt:attr name="android:animation">
            <objectAnimator android:propertyName="fillAlpha" android:startOffset="150" android:duration="300" android:valueFrom="0" android:valueTo="1" android:valueType="floatType" />
        </aapt:attr>
    </target>
    <target android:name="sunGlow">
        <aapt:attr name="android:animation">
            <objectAnimator android:propertyName="fillAlpha" android:startOffset="500" android:duration="400" android:valueFrom="0" android:valueTo="1" android:valueType="floatType" />
        </aapt:attr>
    </target>
</animated-vector>
''')
print('icons made')
