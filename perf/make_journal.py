# A made-up journal for the speed runs: a year of days (newest first), each with three colour sections of a few paragraphs,
# pictures in some days (groups of two or three), one video and one voice note. Nothing in it is anyone's real writing.
import sys, os, subprocess, datetime, random
out = sys.argv[1]; TOUCH = len(sys.argv) > 2 and sys.argv[2] == 'touch'; os.makedirs(out + '/attachments', exist_ok=True); random.seed(7)
def ff(*a): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *a], check=True)
for i in range(1, 7): ff('-f', 'lavfi', '-i', f'testsrc2=size=1600x1200:rate=1:duration=1', '-frames:v', '1', '-vf', f'hue=h={i*50}', f'{out}/attachments/img-made-up-{i}.jpg')
ff('-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=4', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', f'{out}/attachments/vid-20261220-101500-ab12.mp4')
ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=3', '-c:a', 'aac', '-b:a', '96k', f'{out}/attachments/voice-20261222-194210.m4a')
words = 'made-up walked shop week thought wrote lines nothing much particular morning evening coffee study gym squats book chapter rain sun friends family plan list notes'.split()
K = [('g', 'Health & gym'), ('b', 'Study'), ('o', 'Reading')]
today = datetime.date.today(); t = ''
for i in range(365):
    d = today - datetime.timedelta(days=i); t += f'## {d.isoformat()}\nA made-up opening line for this day, with **bold** and a #tag.\n'
    for c, n in K:
        t += f'### {{{c}}} {n}\n'
        for j in range(4): t += ' '.join(random.choice(words) for _ in range(random.randint(18, 40))).capitalize() + '.\n'
        if (i % 30 == 3 or (TOUCH and i == 0)) and c == 'g': t += '\n'.join(f'![](attachments/img-made-up-{(i // 30 + k) % 6 + 1}.jpg)' for k in range(2 if (TOUCH and i == 0) else 1 + i % 3)) + '\n'
    if i == 5: t += '![](attachments/vid-20261220-101500-ab12.mp4)\n'
    if i == 3: t += '![Voice note](attachments/voice-20261222-194210.m4a)\n'
    t += '\n'
open(out + '/Journal.md', 'w').write(t)
print(len(t) // 1024, 'KB journal')
