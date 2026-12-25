"""Builds the stand-alone Dingus (for GitHub Pages) into pwa/ and vasek-app.zip, from the same source as the Claude version."""
import pathlib, re, base64, json, shutil, time, zipfile
from parts import join, DEMO
root = pathlib.Path(__file__).parent; src = root / 'src'; ps = root / 'pwa_src'; out = root / 'pwa'
VERSION = time.strftime('%Y%m%d%H%M')
b64 = lambda p, mime: f'data:{mime};base64,' + base64.b64encode(p.read_bytes()).decode()
focus = b64(root / 'assets' / 'focus.jpg', 'image/jpeg'); lion = b64(root / 'assets' / 'lion.jpg', 'image/jpeg')
core = re.sub(r"\nif \(typeof module.*\n", "\n", (src / 'core.js').read_text())
app = join(src).replace('__FOCUS_ICON__', focus).replace("'__BUILD__'", repr(VERSION))
css = (src / 'style.css').read_text() + (src / 'savanna.css').read_text() + '\n:root{--build:"' + VERSION + '"}\n'
body = (src / 'body.html').read_text().replace('__FOCUS_ICON__', focus).replace('__LION__', lion)
body = body.replace('<p class="bt2">Dingus</p></div>', '<p class="bt2">Dingus</p><div id="auth"></div></div>', 1)
assert 'id="auth"' in body
extra = """
/* stand-alone: sign-in on the start-up screen */
#auth{display:flex;flex-direction:column;align-items:center;gap:var(--f3);margin-top:var(--f4);padding:0 var(--f4);text-align:center}
.gbtn{display:inline-flex;align-items:center;justify-content:center;gap:var(--f3);min-height:55px;padding:0 var(--f5);white-space:nowrap;max-width:100%;border-radius:18px;background:var(--acc);color:var(--on);font-weight:800;font-size:var(--t2)}
.gbtn svg{width:22px;height:22px}
.gbtn path{fill:var(--on)}
.authp{margin:0;color:var(--mut);font-size:var(--t1);max-width:320px}
a.gbtn{text-decoration:none}
.lnkb{min-height:48px;padding:0 var(--f3);color:var(--mut);font-size:var(--t1);text-decoration:underline}
"""
html = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2B111C">
<title>Dingus</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400..1000&family=Unbounded:wght@500..900&family=Piazzolla:wght@700..900&family=Golos+Text:wght@400..900&display=swap" rel="stylesheet">
<style>
{css}{extra}
</style>
<script>/* the start-up and sign-in screens show before the app has loaded, so the saved look goes on here first */
try {{ const d = document.documentElement.dataset, q = new URLSearchParams(location.search); d.look = (q.has('demo') && q.get('look') || localStorage.getItem('vasek.look')) === 'today' ? 'today' : 'savanna'; d.theme = localStorage.getItem('vasek.theme') || 'garnet'; if (d.look === 'savanna') document.querySelector('meta[name=theme-color]').content = '#10231F'; }} catch (e) {{ document.documentElement.dataset.look = 'savanna'; }}
</script>
</head>
<body>
{body}
<script>/* the sign-in and the real app, or the demo: never both on one page. The demo is only ever fetched for ?demo= */
{{ const s = document.createElement('script'); if (new URLSearchParams(location.search).has('demo')) {{ s.src = 'demo.js?v={VERSION}'; s.onerror = () => location.replace(location.pathname); }} else {{ s.type = 'module'; s.src = 'shell.js?v={VERSION}'; }} document.body.appendChild(s); }}
</script>
</body>
</html>
"""
if out.exists(): shutil.rmtree(out)
out.mkdir()
(out / 'index.html').write_text(html)
(out / 'app.js').write_text('{\n' + core + '\n' + app + '\n}\n')
(out / 'shell.js').write_text((ps / 'shell.js').read_text().replace('__VERSION__', VERSION))
(out / 'sw.js').write_text((ps / 'sw.js').read_text().replace('__VERSION__', VERSION))
(out / 'demo.js').write_text(join(root / 'demo_src', DEMO).replace('__VERSION__', VERSION))
shutil.copy(ps / 'firebase-config.js', out)
for f in ['icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png', 'sc-add.png', 'sc-focus.png', 'sc-week.png', 'sc-spend.png', 'sc-shop.png']: shutil.copy(ps / f, out)
# install preview (Chrome shows these before you install, like an app store page): made by test/preview.py
SHOTS = json.loads((ps / 'screenshots.json').read_text())
for sh in SHOTS: shutil.copy(ps / sh['src'], out)
(out / 'manifest.webmanifest').write_text(json.dumps({
  'name': 'Dingus', 'short_name': 'Dingus', 'description': 'Your day in one place: tasks and calendar, habits, a focus timer, money, shopping, gym, and sleep with alarms that log when you wake up.',
  'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait',
  'background_color': '#2B111C', 'theme_color': '#2B111C',
  'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icon-maskable.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
  # Android's Share menu lists Dingus; what's shared arrives as ?st=title&sx=text&su=link
  'screenshots': SHOTS,
  'share_target': {'action': './', 'method': 'GET', 'params': {'title': 'st', 'text': 'sx', 'url': 'su'}},
  'shortcuts': [  # long-press the icon on Android, right-click it on Windows (launchers show the first four)
    {'name': 'Add a task', 'short_name': 'Add task', 'url': './?a=add', 'icons': [{'src': 'sc-add.png', 'sizes': '96x96', 'type': 'image/png'}]},
    {'name': 'Log spending', 'short_name': 'Spend', 'url': './?a=spend', 'icons': [{'src': 'sc-spend.png', 'sizes': '96x96', 'type': 'image/png'}]},
    {'name': 'Shopping list', 'short_name': 'Shopping', 'url': './?a=shop', 'icons': [{'src': 'sc-shop.png', 'sizes': '96x96', 'type': 'image/png'}]},
    {'name': 'Start focus', 'short_name': 'Focus', 'url': './?a=focus', 'icons': [{'src': 'sc-focus.png', 'sizes': '96x96', 'type': 'image/png'}]},
    {'name': 'This week', 'short_name': 'Week', 'url': './?a=week', 'icons': [{'src': 'sc-week.png', 'sizes': '96x96', 'type': 'image/png'}]}]}, indent=2))
z = root / 'vasek-app.zip'
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
    for f in sorted(out.iterdir()): zf.write(f, f.name)
print('built', VERSION, sorted(p.name for p in out.iterdir()), z.stat().st_size, 'bytes zip')
