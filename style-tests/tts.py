import json, base64, sys, urllib.request
lines = {
 "a1": "This fall, one rumor lit up every feed. Extra Help is ending in twenty twenty-seven.",
 "a2": "But look closer. Extra Help stays. What's ending is a temporary program that held down drug-plan premiums.",
 "a3": "In twenty twenty-seven, your drug costs roll through a deductible of up to seven hundred dollars, then stop at a twenty-four-hundred-dollar cap.",
 "a4": "You have seven days. Check your plan, and decide before December seventh.",
 "bc": "Seven days. That's all you have left. Medicare open enrollment ends December seventh. And this fall, a rumor spread faster than the facts.",
}
voice = "nPczCjzI2devNBz1zQrb"
for k, text in lines.items():
    body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2",
        "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.25}}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128",
        data=body, headers={"xi-api-key": "dummy", "Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(req))
    open(f"audio/{k}.mp3", "wb").write(base64.b64decode(d["audio_base64"]))
    al = d["alignment"]; chars, st, en = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    words, cur, s = [], "", None
    for c, a, b in zip(chars, st, en):
        if c.isspace():
            if cur: words.append({"text": cur, "start": s, "end": last}); cur = ""
        else:
            if not cur: s = a
            cur += c; last = b
    if cur: words.append({"text": cur, "start": s, "end": last})
    json.dump(words, open(f"audio/{k}.json", "w"))
    print(k, round(words[-1]["end"], 2), len(words))
