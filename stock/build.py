"""Assemble the stock-footage documentary: clips + narration + music + ASS captions/labels/cards."""
import json, math, os, subprocess, concurrent.futures as cf, re, sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open('script.json'))
P = json.load(open('picks.json'))
W, H, FPS = 1920, 1080, 30
LEAD, TAIL = 0.4, 0.9
INTRO, CARD, END = 5.0, 3.2, 9.0


def probe(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr[-2000:])


def cpath(bid, pk):
    return pk if isinstance(pk, str) else f'clips/{bid}_{pk}.mp4'


# ---------- timeline ----------
# Each chapter's narration is one untouched take; pictures are cut to fit the voice, never the other way round.
CH = json.load(open('vo/chapters.json'))
BEAT = {b['id']: b for b in S['beats']}
segs, voice, labels, cards, caps = [], [], [], [], []
t = 0.0
segs.append(dict(clip='clips/c1a_3.mp4', off=1.0, dur=INTRO, card=True)); cards.append(('intro', 0, INTRO)); t += INTRO
for ci in range(len(CH)):
    ch = CH[f'ch{ci + 1}']; beats = ch['beats']
    first = beats[0]['id']
    segs.append(dict(clip=cpath(first, P[first][0]), off=4.0, dur=CARD, card=True))
    cards.append((first, t, t + CARD)); t += CARD
    t0 = t + LEAD
    voice.append((f'vo/ch{ci + 1}.mp3', t0))
    for k, bt in enumerate(beats):
        bid = bt['id']
        s0 = -LEAD if k == 0 else (beats[k - 1]['words'][-1]['end'] + bt['words'][0]['start']) / 2
        s1 = ch['duration'] + TAIL if k == len(beats) - 1 else (bt['words'][-1]['end'] + beats[k + 1]['words'][0]['start']) / 2
        D = s1 - s0
        picks = P[bid]
        n = max(1, min(len(picks), math.ceil(D / 5.0)))
        for j in range(n):
            segs.append(dict(clip=cpath(bid, picks[j]), off=0.0 if isinstance(picks[j], str) and picks[j].startswith('gen/') else 0.6, dur=D / n, card=False))
        if BEAT[bid].get('lower'):
            labels.append((BEAT[bid]['lower'], t0 + s0 + 0.5, t0 + s1 - 0.25))
        caps.append((t0, bt['words']))
    t = t0 + ch['duration'] + TAIL
end_clip = f"clips/c4e_{P['c4e'][-1]}.mp4"
segs.append(dict(clip=end_clip, off=2.0, dur=END, card=True)); cards.append(('end', t, t + END)); t += END
TOTAL = t
print(f'total {TOTAL:.1f}s, {len(segs)} segments')

# ---------- render segments ----------
os.makedirs('parts', exist_ok=True)


def render(i_seg):
    i, s = i_seg
    out = f'parts/{i:03d}.mp4'
    if os.environ.get('REUSE_PARTS') and os.path.exists(out):
        return out
    cd = probe(s['clip'])
    off = min(s['off'], max(0, cd - s['dur'] - 0.05))
    avail = cd - off
    slow = max(1.0, s['dur'] / max(avail - 0.05, 0.1))
    vf = [f'setpts={slow:.4f}*PTS'] if slow > 1.0 else []
    vf += [f'scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos', f'crop={W}:{H}', f'fps={FPS}',
           'eq=contrast=1.06:saturation=0.86:gamma=0.98', 'vignette=PI/5']
    if s['card']:
        vf += ['gblur=sigma=18', 'eq=brightness=-0.28:saturation=0.5']
    vf += ['format=yuv420p']
    run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{off:.3f}', '-i', s['clip'], '-t', f"{s['dur']:.4f}", '-an',
         '-vf', ','.join(vf), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', str(FPS), out])
    return out


with cf.ThreadPoolExecutor(4) as ex:
    parts = list(ex.map(render, enumerate(segs)))
open('parts/list.txt', 'w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in parts))
run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'parts/list.txt', '-c', 'copy', 'video_raw.mp4'])

# ---------- audio ----------
# Voice: the four untouched chapter takes, placed on the timeline (no cutting, no re-encoding between lines).
# Music: a steady low bed under the voice (no pumping), a little fuller on the title/chapter/end cards.
inputs, filt = [], []
for i, (f, st) in enumerate(voice):
    inputs += ['-i', f]
    ms = int(round(st * 1000))
    filt.append(f'[{i}]aresample=48000,adelay={ms}|{ms},apad[v{i}]')
nv = len(voice)
filt.append(''.join(f'[v{i}]' for i in range(nv)) + f'amix=inputs={nv}:normalize=0:duration=longest,atrim=0:{TOTAL:.3f}[vo]')
has_music = os.path.exists('music.mp3') and os.path.getsize('music.mp3') > 100000
if has_music:
    inputs += ['-i', 'music.mp3']
    md = probe('music.mp3'); tempo = max(0.5, min(1.0, md / TOTAL))
    # smooth 1 s ramps up to 0.5 during cards, 0.2 under narration
    ramp = '+'.join(f'max(0,min(1,min((t-{a - 0.2:.2f}),({b + 0.2:.2f}-t))))' for _, a, b in cards)
    filt.append(f"[{nv}]aresample=48000,atempo={tempo:.4f},atrim=0:{TOTAL:.3f},apad,atrim=0:{TOTAL:.3f},"
                f"volume='0.2+0.3*min(1,{ramp})':eval=frame,afade=t=in:d=1.5,afade=t=out:st={TOTAL - 4:.3f}:d=4[mu]")
    filt.append('[vo][mu]amix=inputs=2:normalize=0[mix]')
else:
    filt.append('[vo]anull[mix]')
filt.append('[mix]loudnorm=I=-14:TP=-1.5:LRA=11[out]')
run(['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-filter_complex', ';'.join(filt), '-map', '[out]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', 'audio.m4a'])

# ---------- subtitles (ASS) ----------
def ts(x):
    x = max(0, x); h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f'{h}:{m:02d}:{s:05.2f}'


GOLD, NAVY = '&H0056C8F2', '&H00402A14'   # ASS colours are &HAABBGGRR
ass = [
    '[Script Info]', 'ScriptType: v4.00+', f'PlayResX: {W}', f'PlayResY: {H}', 'WrapStyle: 0', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Cap,Inter ExtraBold,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,3.2,2,2,160,160,74,1',
    f'Style: Fact,Inter SemiBold,40,&H00FFFFFF,&H00FFFFFF,{NAVY},&H50000000,0,0,0,0,100,100,0.5,0,3,16,0,7,96,96,86,1',
    f'Style: Kicker,Inter Bold,38,{GOLD},&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,8,0,1,0,0,5,0,0,0,1',
    'Style: Title,Inter Black,120,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,1,0,1,0,3,5,0,0,0,1',
    'Style: Small,Inter Medium,30,&H00E8E8E8,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0.5,0,1,0,0,5,0,0,0,1',
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
]
ev = lambda st, en, style, txt, layer=0: ass.append(f'Dialogue: {layer},{ts(st)},{ts(en)},{style},,0,0,0,,{txt}')

for key, st, en in cards:
    if key == 'intro':
        ev(st + 0.3, en - 0.1, 'Kicker', r'{\pos(960,360)\fad(500,400)}A MEDICARE OPEN ENROLLMENT MINI-DOCUMENTARY')
        ev(st + 0.6, en - 0.1, 'Title', r'{\pos(960,500)\fad(500,400)}THE 2027 SUBSIDY RUMOR')
        ev(st + 1.1, en - 0.1, 'Title', r'{\pos(960,640)\fad(500,400)\c' + GOLD + r'}vs. REALITY')
    elif key == 'end':
        ev(st + 0.4, en, 'Kicker', r'{\pos(960,260)\fad(500,0)}ALLEN & ASSOCIATES')
        ev(st + 0.7, en, 'Title', r'{\pos(960,410)\fad(500,0)\fs96}Get the facts.')
        ev(st + 1.0, en, 'Title', r'{\pos(960,530)\fad(500,0)\fs96\c' + GOLD + r'}Decide before December 7.')
        ev(st + 1.4, en, 'Small', r'{\pos(960,660)\fad(500,0)\fs36}Talk with a licensed agent before open enrollment closes.')
        disc = ('We do not offer every plan available in your area. Any information we provide is limited to those plans we do offer in your area.'
                r'\NPlease contact Medicare.gov or 1-800-MEDICARE to get information on all of your options.')
        ev(st + 1.4, en, 'Small', r'{\pos(960,860)\fad(500,0)\fs24}' + disc)
        ev(st + 1.4, en, 'Small', r'{\pos(960,950)\fad(500,0)\fs20\alpha&H40&}Sources: CMS (Nov 17, 2026 Part B notice; 2027 Part D parameters), KFF, MoneyGeek. Figures as of Nov 30, 2026. Footage: Pexels.')
    else:
        num, name = S['chapters'][key]
        ev(st + 0.2, en - 0.1, 'Kicker', r'{\pos(960,450)\fad(400,350)}' + num.upper())
        ev(st + 0.4, en - 0.1, 'Title', r'{\pos(960,560)\fad(400,350)}' + name)

for txt, st, en in labels:
    txt = txt.replace(' · ', r'\N')
    ev(st, en, 'Fact', r'{\fad(300,300)\bord18}' + txt, 1)

# caption groups: 3-7 words, break on sentence/clause punctuation
for base, words in caps:
    grp = []
    def flush():
        if grp:
            ev(base + grp[0]['start'] - 0.04, base + grp[-1]['end'] + 0.12, 'Cap', ' '.join(w['text'] for w in grp), 2)
            grp.clear()
    for w in words:
        grp.append(w)
        n = len(grp)
        if (re.search(r'[.!?]$', w['text']) and n >= 2) or (re.search(r'[,:;]$', w['text']) and n >= 3) or n >= 7:
            flush()
    flush()
# keep consecutive captions from overlapping
cap_lines = [i for i, l in enumerate(ass) if l.startswith('Dialogue: 2,')]
open('subs.ass', 'w').write('\n'.join(ass) + '\n')

# ---------- final ----------
out = '../The-2027-Subsidy-Rumor-vs-Reality.mp4'
run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'video_raw.mp4', '-i', 'audio.m4a',
     '-vf', f'ass=subs.ass,fade=t=in:d=0.8,fade=t=out:st={TOTAL - 1.2:.3f}:d=1.2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
     '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', '-shortest', out])
print('wrote', out, f'{probe(out):.1f}s', 'music' if has_music else 'NO MUSIC')
