import json, base64, urllib.request, concurrent.futures as cf
s = json.load(open('script.json'))
def gen(b):
    body = json.dumps({"text": b['text'], "model_id": "eleven_multilingual_v2",
        "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.2, "speed": 0.93}}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{s['voice']}/with-timestamps?output_format=mp3_44100_128",
        data=body, headers={"xi-api-key": "dummy", "Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(req))
    open(f"vo/{b['id']}.mp3", "wb").write(base64.b64decode(d["audio_base64"]))
    al = d["alignment"]; words, cur, st = [], "", 0
    for c, a, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c.isspace():
            if cur: words.append({"text": cur, "start": st, "end": last}); cur = ""
        else:
            if not cur: st = a
            cur += c; last = e
    if cur: words.append({"text": cur, "start": st, "end": last})
    json.dump(words, open(f"vo/{b['id']}.json", "w"))
    return b['id'], round(words[-1]['end'], 2)
with cf.ThreadPoolExecutor(4) as ex:
    res = list(ex.map(gen, s['beats']))
print(res, 'total', round(sum(r[1] for r in res), 1))
