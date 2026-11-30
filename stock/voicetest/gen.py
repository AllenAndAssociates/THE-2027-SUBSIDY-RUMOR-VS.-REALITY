import json, base64, urllib.request, sys
s = json.load(open('script.json')); B = {b['id']: b for b in s['beats']}
V = '3glBps71Sq7dUQi9biZa'
text = B['c1a']['text'] + ' ' + B['c1b']['text'] + ' ' + B['c1c']['text']
variants = {
 'A_v2_natural': {"model_id": "eleven_multilingual_v2", "text": text,
   "voice_settings": {"stability": 0.32, "similarity_boost": 0.85, "style": 0.45, "use_speaker_boost": True, "speed": 1.0}},
 'B_v3_expressive': {"model_id": "eleven_v3",
   "text": "[serious] Seven days. [pause] That's all you have left. Medicare open enrollment ends December 7th. And whatever you choose, or don't choose, locks in your coverage for all of 2027. [thoughtful] And this fall, a rumor spread faster than the facts. It showed up in Facebook posts, in text messages, in conversations at church and at the pharmacy counter. [concerned] The message was simple, and it was scary: the government is ending the subsidy that helps seniors pay for their prescriptions.",
   "voice_settings": {"stability": 0.5, "similarity_boost": 0.85, "use_speaker_boost": True}},
}
for name, body in variants.items():
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{V}/with-timestamps?output_format=mp3_44100_192",
        data=json.dumps(body).encode(), headers={"xi-api-key": "dummy", "Content-Type": "application/json"})
    try:
        d = json.load(urllib.request.urlopen(req))
        open(f'voicetest/{name}.mp3', 'wb').write(base64.b64decode(d['audio_base64'])); print(name, 'ok')
    except urllib.error.HTTPError as e:
        print(name, e.code, e.read()[:300])
