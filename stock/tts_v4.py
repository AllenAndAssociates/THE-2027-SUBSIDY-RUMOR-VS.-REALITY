"""Narrate each chapter as one continuous Eleven v4 read, then split it into beats using word timings."""
import json, base64, urllib.request, re, subprocess, os
s = json.load(open('script.json'))
V = '3glBps71Sq7dUQi9biZa'
TAGS = {'c1a': '[serious]', 'c1b': '[thoughtful]', 'c1c': '[concerned]', 'c1d': '[somber]', 'c1e': '[intrigued]',
        'c2a': '[reassuring]', 'c2b': '[serious]', 'c2c': '[explaining]', 'c2d': '[serious]', 'c2e': '[thoughtful]', 'c2f': '[firm]',
        'c3a': '[matter-of-fact]', 'c3b': '[explaining]', 'c3c': '[concerned]', 'c3d': '[serious]', 'c3e': '[warning]',
        'c4a': '[warm]', 'c4b': '[encouraging]', 'c4c': '[encouraging]', 'c4d': '[warm]', 'c4e': '[hopeful]'}
SAY = {'$209.40': 'two hundred nine dollars and forty cents', '$202.90': 'two hundred two dollars and ninety cents'}
CAP = {v: k for k, v in SAY.items()}
def say(t):
    for k, v in SAY.items(): t = t.replace(k, v)
    return t.replace('Seven days. ', 'Seven days. [pause] ', 1)
norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())

chapters = []
for b in s['beats']:
    if b['id'] in s['chapters']: chapters.append([])
    chapters[-1].append(b)
os.makedirs('vo', exist_ok=True)
for ci, beats in enumerate(chapters):
    text = ' '.join(f"{TAGS[b['id']]} {say(b['text'])}" for b in beats)
    body = {"model_id": "eleven_v4", "text": text, "voice_settings": {"stability": 0.5, "similarity_boost": 0.85, "use_speaker_boost": True}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{V}/with-timestamps?output_format=mp3_44100_192",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": "dummy", "Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(req, timeout=600))
    full = f'vo/ch{ci + 1}.mp3'; open(full, 'wb').write(base64.b64decode(d['audio_base64']))
    al = d.get('normalized_alignment') or d['alignment']
    # words from alignment, skipping [tags]
    words, cur, st, depth = [], '', 0, 0
    for c, a, e in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if c == '[': depth += 1; continue
        if c == ']': depth -= 1; continue
        if depth: continue
        if c.isspace():
            if cur: words.append({'text': cur, 'start': st, 'end': last}); cur = ''
        else:
            if not cur: st = a
            cur += c; last = e
    if cur: words.append({'text': cur, 'start': st, 'end': last})
    words = [w for w in words if norm(w['text'])]
    # assign words to beats by count of spoken words per beat
    counts = [len([w for w in say(b['text']).replace('[pause]', '').split() if norm(w)]) for b in beats]
    if sum(counts) != len(words):
        print(f'WARNING chapter {ci + 1}: expected {sum(counts)} words, got {len(words)}')
    total = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', full]))
    idx = 0; bounds = [0.0]
    groups = []
    for n in counts:
        groups.append(words[idx:idx + n]); idx += n
    for g, nxt in zip(groups[:-1], groups[1:]):
        bounds.append((g[-1]['end'] + nxt[0]['start']) / 2)
    bounds.append(total)
    for bi, b in enumerate(beats):
        a0, a1 = bounds[bi], bounds[bi + 1]
        # trim leading silence of the segment to start ~0.12s before its first word
        a0 = max(a0, groups[bi][0]['start'] - 0.12)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', full, '-ss', f'{a0:.3f}', '-to', f'{a1:.3f}', '-c:a', 'libmp3lame', '-b:a', '192k', f"vo/{b['id']}.mp3"], check=True)
        ws = [{'text': w['text'], 'start': w['start'] - a0, 'end': w['end'] - a0} for w in groups[bi]]
        # caption text: collapse spelled-out prices back to numerals
        out, i = [], 0
        while i < len(ws):
            for phrase, num in CAP.items():
                p = phrase.split()
                if [norm(x['text']) for x in ws[i:i + len(p)]] == [norm(x) for x in p]:
                    tail = re.sub(r'^[A-Za-z]+', '', ws[i + len(p) - 1]['text'])
                    out.append({'text': num + tail, 'start': ws[i]['start'], 'end': ws[i + len(p) - 1]['end']}); i += len(p); break
            else:
                out.append(ws[i]); i += 1
        json.dump(out, open(f"vo/{b['id']}.json", 'w'))
    print(f'chapter {ci + 1}: {total:.1f}s, {len(words)} words')
