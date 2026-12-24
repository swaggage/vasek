"""The order the app's files are joined in, for both builds (build.py for tests, build_pwa.py for the website).
core.js comes first and sleep.js, which starts the app, last."""
FILES = ['app.js', 'life.js', 'home.js', 'plus.js', 'plus2.js', 'cal.js', 'sleep2.js', 'ru.js', 'delight.js', 'delight2.js', 'delight3.js', 'sheet.js', 'extra.js', 'phoneplus.js', 'datebox.js', 'food.js', 'scan.js',
         'backup.js', 'remind.js', 'stop.js', 'dial.js', 'lock.js', 'bills.js', 'statement.js', 'ready.js', 'evening.js', 'runway.js', 'nightsky.js', 'body.js', 'swap.js', 'scarf.js', 'river.js', 'afford.js', 'pricerise.js', 'sleep.js']
def join(src): return '\n'.join((src / f).read_text() for f in FILES)
