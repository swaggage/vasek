"""Joins each page in this folder with the shared pieces and its fonts, so every prototype is one file that works on its own,
online or offline. Nothing here is part of the app: build.py and build_pwa.py in source/ never look in docs/.

    python3 docs/prototypes/src/build.py

In a page:  /*KIT.CSS*/  /*KIT.JS*/  /*CON.JS*/ (the three concepts)  /*FONTS nunito unbounded*/  __LION__ (the photo)"""
import base64, pathlib, re
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parent; REPO = OUT.parent.parent
FAMILY = {'nunito': ('Nunito', '200 1000'), 'unbounded': ('Unbounded', '200 900'), 'jost': ('Jost', '100 900'), 'onest': ('Onest', '100 900'), 'piazzolla': ('Piazzolla', '100 900'), 'golos-text': ('Golos Text', '400 900')}
RANGE = {'latin': 'U+0000-00FF,U+2000-206F,U+2212', 'cyrillic': 'U+0400-045F'}
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
def font(m):
    out = ''
    for k in m.group(1).split():
        name, w = FAMILY[k]
        for s, r in RANGE.items(): out += f'@font-face{{font-family:"{name}";font-weight:{w};font-display:block;src:url(data:font/woff2;base64,{b64(HERE / "fonts" / f"{k}-{s}.woff2")}) format("woff2");unicode-range:{r}}}\n'
    return out
def build():
    css, js, con = (HERE / 'kit.css').read_text(), (HERE / 'kit.js').read_text(), (HERE / 'con.js').read_text(); lion = 'data:image/jpeg;base64,' + b64(REPO / 'source' / 'assets' / 'lion.jpg')
    for p in sorted(HERE.glob('*.html')):
        t = p.read_text().replace('/*KIT.CSS*/', css).replace('/*KIT.JS*/', js).replace('/*CON.JS*/', con); t = re.sub(r'/\*FONTS ([\w\- ]+)\*/', font, t).replace('__LION__', lion)
        (OUT / p.name).write_text(t); print(f'{p.name:24} {len(t) // 1024} KB')
if __name__ == '__main__': build()
