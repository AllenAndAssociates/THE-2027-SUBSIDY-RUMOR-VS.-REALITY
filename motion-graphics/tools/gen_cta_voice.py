#!/usr/bin/env python3
"""Generates the reel call-to-action voice-overs (+ word timings) with the default voice/model in
tools/voice_config.json (cloned voice 'Arric Allen', model eleven_v4).  Output: reels/cta/rN.mp3 + rN.json
Credentials are injected by the environment's proxy; none are handled here."""
import base64, json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
cfg = json.load(open(os.path.join(HERE, "voice_config.json")))
scripts = json.load(open(os.path.join(HERE, "cta_scripts.json")))
out = os.path.join(ROOT, "reels", "cta"); os.makedirs(out, exist_ok=True)
only = sys.argv[1:] or list(scripts)
for k in only:
    body = {"text": scripts[k], "model_id": cfg["model_id"], "voice_settings": cfg["voice_settings"]}
    p = os.path.join(out, k + ".json")
    r = subprocess.run(["curl", "-sS", "-m", "180", "-X", "POST",
                        "https://api.elevenlabs.io/v1/text-to-speech/%s/with-timestamps?output_format=mp3_44100_128" % cfg["voice_id"],
                        "-H", "Content-Type: application/json", "-d", json.dumps(body), "-o", p, "-w", "%{http_code}"], capture_output=True, text=True)
    if r.stdout != "200":
        sys.exit("%s: HTTP %s %s" % (k, r.stdout, open(p).read()[:300]))
    d = json.load(open(p))
    open(os.path.join(out, k + ".mp3"), "wb").write(base64.b64decode(d["audio_base64"]))
    d.pop("audio_base64", None); json.dump(d, open(p, "w"))
    al = d.get("alignment") or d["normalized_alignment"]
    print("%s ok (%s) %.1fs" % (k, cfg["model_id"], al["character_end_times_seconds"][-1]))
