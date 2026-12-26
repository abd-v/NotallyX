# Sums up out/: the opening's steps (ms from the process starting, medians of the counted openings), Android's "Displayed",
# frame times while typing and scrolling, the page's own timings; and for the filmed openings, when the screen settled after
# the tap (from the films' frames) and a strip of frames every 100 ms (PNG) to look at.
import sys, os, re, json, glob, statistics, subprocess
out, before, after = sys.argv[1], sys.argv[2], sys.argv[3]
res = {'before': {'ref': before}, 'after': {'ref': after}}
def med(x): return round(statistics.median(x)) if x else None
for L in ('before', 'after'):
    steps, disp = {}, []
    for f in sorted(glob.glob(f'{out}/{L}-log*.txt')):
        seen = {}
        for line in open(f, errors='replace'):
            m = re.search(r'JournalPerf[^:]*:\s*(\S+) (\d+)', line)
            if m and m.group(1) not in seen: seen[m.group(1)] = int(m.group(2))
            m = re.search(r'Displayed com\.abdulrahman\.journal(?:\.before)?/(?:com\.abdulrahman\.journal)?\.MainActivity[^+]*\+(?:(\d+)s)?(\d+)ms', line)
            if m: disp.append(int(m.group(1) or 0) * 1000 + int(m.group(2)))
        for k, v in seen.items(): steps.setdefault(k, []).append(v)
    res[L]['steps_ms_from_process_start'] = {k: med(v) for k, v in steps.items()}
    res[L]['steps_all'] = steps
    res[L]['displayed_ms'] = med(disp); res[L]['displayed_all'] = disp
    tt = []
    for f in glob.glob(f'{out}/{L}-am*.txt'):
        m = re.search(r'TotalTime: (\d+)', open(f).read())
        if m: tt.append(int(m.group(1)))
    res[L]['am_total_time_ms'] = med(tt)
    for kind in ('type', 'scroll'):
        f = f'{out}/{L}-gfx-{kind}.txt'
        if os.path.exists(f): res[L]['frames_' + kind] = [l.strip() for l in open(f) if l.strip()]
    f = f'{out}/{L}-page.txt'
    if os.path.exists(f):
        t = open(f).read().strip().splitlines()
        try: res[L]['page'] = json.loads(t[-1])
        except Exception: res[L]['page'] = t[-3:]
    # the films: frames at 50 fps, small and grey; the tap = the first change; settled = the last change before the end
    try:
        import numpy as np
        from PIL import Image
        for v in sorted(glob.glob(f'{out}/{L}-rec*.mp4')):
            raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', v, '-vf', 'fps=50,scale=108:240,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
            n = len(raw) // (108 * 240); fr = np.frombuffer(raw[:n * 108 * 240], np.uint8).reshape(n, 240, 108).astype(np.int16)
            d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))
            ch = np.where(d > 0.6)[0]
            if not len(ch): continue
            tap = ch[0]; settle = ch[-1] + 1
            key = os.path.basename(v)[:-4]
            res[L].setdefault('film', {})[key] = {'settled_ms_after_tap': int((settle - tap) * 20), 'changes': [int((c - tap) * 20) for c in ch[:400:1]]}
            # a strip: every 200 ms from the tap, 30 frames (6 s), in rows of 10
            big = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', v, '-vf', 'fps=50,scale=180:400', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
            m = len(big) // (180 * 400 * 3); B = np.frombuffer(big[:m * 180 * 400 * 3], np.uint8).reshape(m, 400, 180, 3)
            idx = [min(m - 1, tap + 10 * k) for k in range(30)]
            sheet = Image.new('RGB', (10 * 184, 3 * 420), (40, 40, 40))
            from PIL import ImageDraw
            dr = ImageDraw.Draw(sheet)
            for k, ii in enumerate(idx):
                x, y = (k % 10) * 184, (k // 10) * 420
                sheet.paste(Image.fromarray(B[ii]), (x + 2, y + 18)); dr.text((x + 4, y + 2), f'{k * 200} ms', fill=(255, 255, 0))
            sheet.save(f'{out}/{key}.png')
    except Exception as e:
        res[L]['film_error'] = str(e)
json.dump(res, open(f'{out}/summary.json', 'w'), indent=1)
# a short text version
lines = []
for L in ('before', 'after'):
    r = res[L]; lines.append(f"== {L} ({r['ref']})")
    lines.append(f"  steps (ms from process start, median): {r.get('steps_ms_from_process_start')}")
    lines.append(f"  Displayed: {r.get('displayed_ms')} ms {r.get('displayed_all')}, am TotalTime {r.get('am_total_time_ms')} ms")
    for k, f in (r.get('film') or {}).items(): lines.append(f"  film {k}: settled {f['settled_ms_after_tap']} ms after the tap")
    lines.append(f"  typing frames: {r.get('frames_type')}")
    lines.append(f"  scrolling frames: {r.get('frames_scroll')}")
    lines.append(f"  page: {r.get('page')}")
open(f'{out}/summary.txt', 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
