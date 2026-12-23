import pathlib, re
root = pathlib.Path(__file__).parent
src = root / 'src'
core = (src / 'core.js').read_text()
core = re.sub(r"\nif \(typeof module.*\n", "\n", core)
import base64
app = (src / 'app.js').read_text() + '\n' + (src / 'life.js').read_text() + '\n' + (src / 'home.js').read_text() + ''.join('\n' + (src / f).read_text() for f in ['plus.js', 'plus2.js', 'cal.js', 'sleep2.js', 'ru.js', 'delight.js', 'delight2.js', 'delight3.js', 'extra.js', 'food.js', 'look.js']) + '\n' + (src / 'sleep.js').read_text()
icon = 'data:image/jpeg;base64,' + base64.b64encode((root / 'assets' / 'focus.jpg').read_bytes()).decode()
app = app.replace('__FOCUS_ICON__', icon)
body_icon = icon
css = (src / 'style.css').read_text() + '\n' + (src / 'look.css').read_text()
lion = 'data:image/jpeg;base64,' + base64.b64encode((root / 'assets' / 'lion.jpg').read_bytes()).decode()
lion64 = 'data:image/png;base64,' + base64.b64encode((root / 'assets' / 'lion64.png').read_bytes()).decode()
body = (src / 'body.html').read_text().replace('__FOCUS_ICON__', body_icon).replace('__LION__', lion)
html = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dingus</title>
<link rel="artifact-thumbnail" href="thumb.png">
<link rel="icon" href="{lion64}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400..1000&family=Sofia+Sans+Condensed:wght@500..900&display=swap" rel="stylesheet">
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{{
{core}
{app}
}}
</script>
</body>
</html>
"""
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(out, len(html), 'bytes')
