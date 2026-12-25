"""The order the app's files are joined in, for both builds (build.py for tests, build_pwa.py for the website).
core.js comes first and sleep.js, which starts the app, last."""
import re
FILES = ['app.js', 'life.js', 'home.js', 'plus.js', 'plus2.js', 'cal.js', 'sleep2.js', 'ru.js', 'delight.js', 'delight2.js', 'delight3.js', 'sheet.js', 'extra.js', 'phoneplus.js', 'datebox.js', 'food.js', 'scan.js',
         'backup.js', 'remind.js', 'stop.js', 'dial.js', 'lock.js', 'bills.js', 'statement.js', 'ready.js', 'evening.js', 'runway.js', 'nightsky.js', 'body.js', 'swap.js', 'scarf.js', 'river.js', 'afford.js', 'pricerise.js',
         'vendor/chrono.js', 'drafts-core.js', 'drafts.js', 'outfit.js', 'weather.js', 'steps.js', 'fsrs.js', 'exper-core.js', 'transit-core.js', 'exper.js', 'transit.js', 'recall.js', 'lab.js', 'hobby-core.js', 'hobby.js', 'laptop.js', 'spotify.js', 'music.js', 'savanna.js',
         'xray.js', 'mixer.js', 'postcard.js', 'demo.js', 'sleep.js']
# Files that Node tests load on their own end in an `if (typeof module ...` line, which the app doesn't need
DEMO = ['isolate.js', 'seed.js', 'start.js'] # demo mode, from demo_src/: a file of its own (demo.js) that the website only loads for ?demo=
def join(src, files=FILES): return '\n'.join(re.sub(r'\nif \(typeof module.*\n', '\n', (src / f).read_text()) for f in files)
