"""The app's real letters for tests with no internet, from the copies kept with the prototypes, so widths and overlaps are measured on
what's really shown. script() goes into the page before it loads."""
import base64, json, pathlib
HERE = pathlib.Path(__file__).resolve().parents[2] / 'docs' / 'prototypes' / 'src' / 'fonts'
RANGE = {'latin': 'U+0000-02FF,U+2000-20CF,U+2100-22FF', 'cyrillic': 'U+0301,U+0400-052F,U+2116'}
def script():
    css = ''.join(f"@font-face{{font-family:'{n}';font-weight:200 1000;font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(f.read_bytes()).decode()}) format('woff2');unicode-range:{r}}}"
                  for n in ('Nunito', 'Unbounded', 'Piazzolla', 'Golos Text') for k, r in RANGE.items() if (f := HERE / f"{n.lower().replace(' ', '-')}-{k}.woff2").exists())
    return "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = %s; document.head.append(s); });" % json.dumps(css)
