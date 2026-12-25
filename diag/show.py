import re
L = open('all.txt', errors='replace').read().split('\n')
print('lines', len(L), '| last:', L[-2][:160] if len(L) > 1 else '')
print(open('smoke.txt', errors='replace').read()[:200]); print('\n'.join(l[:200] for l in open('smoke.txt', errors='replace') if re.search('page gone|NO PAGE|on screen|by itself|rang|scheduled', l)))
key = re.compile(r'am_kill|am_crash|am_proc_died|am_proc_start.*vasek|am_low_memory|am_wtf|am_anr|FATAL|Fatal signal|lowmemorykiller|Killing \d+|has died|Force stopping|Render process|dexopt.*vasek|ProfileInstaller|installPackage|PACKAGE_(REPLACED|CHANGED)')
print('--- kills and crashes'); print('\n'.join(l[:260] for l in L if key.search(l))[-14000:])
for i, l in enumerate(L):
    if re.search(r'am_proc_died.*com\.vasek\.app|am_kill.*com\.vasek\.app|am_crash.*com\.vasek\.app|FATAL EXCEPTION|Fatal signal', l):
        print('--- around', l[:120]); print('\n'.join(x[:260] for x in L[max(0, i - 60):i + 45])); break
print('--- exit reasons'); print(open('exit.txt', errors='replace').read())
