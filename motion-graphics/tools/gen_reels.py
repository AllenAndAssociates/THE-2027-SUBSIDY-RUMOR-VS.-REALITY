#!/usr/bin/env python3
"""Builds the vertical (1080x1920) reels: one HyperFrames project per reel in reels/rN/.

Each reel = a few shots of the main video (the same generated scenes, re-laid for 9:16) + a
word-by-word caption track + a branded call-to-action screen voiced by the ElevenLabs clone.

  python3 tools/gen_reels.py            writes reels/r1..r4/ (index.html, compositions/, assets/, reel.json)

Then `reels/build_reels.sh` renders each project and `tools/composite_reel.py` adds the presenter circle.
Layout (1080x1920): hook-title plate top-left, presenter circle top-right, graphic stage y=400..1254,
captions y~1390..1600; the bottom ~270 px stays clear for platform UI.
"""
import json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import gen_scenes as g

SCRATCH = os.path.join(ROOT, "reels", "cta")
OUTDIR = os.path.join(ROOT, "reels")
W, H = 1080, 1920
STAGE_Y, STAGE_SCALE = 400, 0.96
BUB = (770, 120, 270)            # outer x, y, diameter (ring included)

REELS = {
    "r1": dict(title="Is Medicare Part D ending in 2027?", shots=[1, 9, 10]),
    "r2": dict(title="2 things your Part D insurer can't change", shots=[11, 12, 13]),
    "r3": dict(title="Your insurer can drop your drug mid-year", shots=[19, 20, 21, 22, 23]),
    "r4": dict(title="Healthy? Don't drop Part D", shots=[29, 30, 31, 32, 33]),
}
NAVY, GOLD, GOLDLT = "#0B1F3A", "#D4AF37", "#F1D27A"


def sh(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit("command failed: %s\n%s" % (" ".join(cmd[:4]), r.stderr[-600:]))


def render_shot_v(s, off):
    """vertical page for one generated shot (same elements, stage scaled into the middle band)"""
    n = s.n
    css = open(os.path.join(HERE, "common.css")).read()
    body = "\n      ".join(s.html)
    dur = s.end - s.start
    ring = ""
    ringjs = ""
    if s.layout != "F":
        bx, by, d = BUB
        rc = NAVY if s.bg == g.BG_YEL else GOLD
        ring = '<div id="s%02d-ring" class="e" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;border-radius:50%%;background:#0a0a0a;border:10px solid %s;box-shadow:0 16px 40px rgba(0,0,0,.5),0 2px 8px rgba(0,0,0,.35)"></div>' % (n, bx, by, d, d, rc)
        ringjs = "tl.fromTo('#s%02d-ring', { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.8)' }, 0.2);" % n
    return """<template>
  <style>
%s
  </style>
  <div id="root" data-composition-id="shot%02d" data-width="%d" data-height="%d">
    <div id="s%02d-bg" class="bgf" style="background:%s"></div>
    <div id="s%02d-pg" class="pg" style="width:%dpx;height:%dpx">%s</div>
    <div id="s%02d-stw" style="position:absolute;left:0;top:%dpx;width:1124px;height:890px;transform:scale(%s);transform-origin:0 0">
      <div id="s%02d-st" class="st" style="left:0;top:0">
      %s
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#s%02d-bg', { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' }, 0);
    tl.fromTo('#s%02d-st', { scale: 1 }, { scale: 1.03, duration: %.3f, ease: 'none' }, 0);
    %s
    %s
    tl.to(['#s%02d-st', '#s%02d-pg'], { opacity: 0, duration: 0.2, ease: 'power2.in' }, %.3f);
    window.__timelines['shot%02d'] = tl;
  </script>
</template>
""" % (css, n, W, H, n, s.bg, n, W, H, ring, n, STAGE_Y, STAGE_SCALE, n, body, n, n, dur, ringjs, "\n    ".join(s.js), n, n, dur - 0.24, n)


def title_html(text, dur):
    words = text.upper().split()
    return """<template>
  <style>
    #root { position: absolute; inset: 0; font-family: 'Montserrat', 'Inter', sans-serif; }
    #plate { position: absolute; left: 36px; top: 120px; width: 706px; padding: 22px 30px 24px 38px; background: rgba(11,31,58,.94); border: 2px solid %s; border-radius: 26px; box-shadow: 0 14px 34px rgba(0,0,0,.35); }
    #bar { position: absolute; left: 0; top: 18px; width: 12px; height: calc(100%% - 36px); background: %s; border-radius: 6px; }
    #txt { color: #fff; font-weight: 900; font-size: 54px; line-height: 1.04; letter-spacing: -0.01em; }
    #txt b { color: %s; font-weight: 900; }
  </style>
  <div id="root" data-composition-id="title" data-width="%d" data-height="%d">
    <div id="plate"><div id="bar"></div><div id="txt">%s</div></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.to('#plate', { opacity: 0, duration: 0.2 }, %.3f);
    window.__timelines['title'] = tl;
  </script>
</template>
""" % (GOLD, GOLD, GOLDLT, W, H, " ".join(words), dur - 0.25)


def caps_html(chunks, dur):
    """chunks: [(t0, t1, [(word, ws, we), ...])] in reel time"""
    divs, js = [], []
    for i, (t0, t1, ws) in enumerate(chunks):
        spans = "".join('<span id="c%dw%d" class="w">%s</span> ' % (i, k, w) for k, (w, a, b) in enumerate(ws))
        divs.append('<div id="c%d" class="chunk"><div class="pl">%s</div></div>' % (i, spans.strip()))
        js.append("tl.fromTo('#c%d', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, %.3f);" % (i, max(0, t0 - 0.04)))
        js.append("tl.to('#c%d', { opacity: 0, duration: 0.1 }, %.3f);" % (i, t1 - 0.1))
        for k, (w, a, b) in enumerate(ws):
            js.append("tl.to('#c%dw%d', { color: '%s', duration: 0.08 }, %.3f);" % (i, k, GOLDLT, a))
    return """<template>
  <style>
    #root { position: absolute; inset: 0; font-family: 'Inter', sans-serif; }
    #capbox { position: absolute; left: 40px; top: 1370px; width: 880px; height: 230px; }
    .chunk { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    .pl { display: inline-block; max-width: 880px; text-align: center; background: rgba(11,31,58,.92); border: 2px solid rgba(212,175,55,.85); border-radius: 26px; padding: 18px 30px 20px; color: #fff; font-weight: 900; font-size: 64px; line-height: 1.08; text-transform: uppercase; letter-spacing: -0.01em; box-shadow: 0 10px 28px rgba(0,0,0,.35); }
  </style>
  <div id="root" data-composition-id="caps" data-width="%d" data-height="%d">
    <div id="capbox">
      %s
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    %s
    window.__timelines['caps'] = tl;
  </script>
</template>
""" % (W, H, "\n      ".join(divs), "\n    ".join(js))


def cta_html(dur, t_link, t_call):
    return """<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; font-family: 'Inter', sans-serif; color: #fff; background: linear-gradient(170deg, #12305A 0%%, #0B1F3A 55%%, #08172E 100%%); }
    .e { position: absolute; }
    #glow { left: -200px; top: 300px; width: 1480px; height: 900px; background: radial-gradient(ellipse 50%% 50%% at 50%% 50%%, rgba(212,175,55,.20), rgba(212,175,55,0) 70%%); }
    #plate { left: 90px; top: 250px; width: 900px; height: 300px; border-radius: 30px; background: #fff; border: 4px solid %s; box-shadow: 0 20px 50px rgba(0,0,0,.4); }
    #logo { left: 120px; top: 262px; width: 840px; height: 276px; object-fit: contain; }
    .h { font-family: 'Montserrat', sans-serif; font-weight: 900; text-transform: uppercase; line-height: 1.0; letter-spacing: -0.01em; white-space: nowrap; text-align: center; width: 1080px; left: 0; }
    #h1 { top: 640px; font-size: 118px; color: #fff; }
    #h2 { top: 770px; font-size: 118px; color: %s; }
    #sub { top: 925px; left: 0; width: 1080px; text-align: center; font-size: 42px; font-weight: 700; color: #C9D3E3; }
    #btn { left: 130px; top: 1030px; width: 820px; height: 160px; border-radius: 80px; background: linear-gradient(100deg, #F4D97F, %s 60%%, #C29B2C); box-shadow: 0 18px 44px rgba(0,0,0,.45); }
    #btntxt { left: 130px; top: 1030px; width: 820px; height: 160px; line-height: 160px; text-align: center; font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 70px; color: %s; letter-spacing: .01em; }
    #panel { left: 90px; top: 1290px; width: 900px; height: 200px; border-radius: 28px; background: rgba(255,255,255,.07); border: 2px solid rgba(212,175,55,.6); }
    #pico { left: 124px; top: 1328px; width: 124px; height: 124px; border-radius: 50%%; background: linear-gradient(135deg, #F1D27A, %s); }
    #plabel { left: 280px; top: 1316px; font-size: 32px; font-weight: 900; letter-spacing: .12em; color: %s; white-space: nowrap; }
    #pnum { left: 276px; top: 1356px; font-family: 'Montserrat', sans-serif; font-weight: 900; font-size: 92px; letter-spacing: -0.02em; white-space: nowrap; }
    #url { top: 1530px; left: 0; width: 1080px; text-align: center; font-size: 54px; font-weight: 900; letter-spacing: -0.01em; }
  </style>
  <div id="root" data-composition-id="cta" data-width="%d" data-height="%d">
    <div id="glow" class="e" data-layout-allow-overflow></div>
    <div id="plate" class="e"></div>
    <img id="logo" class="e" src="assets/logo.jpg" alt="Allen &amp; Associates Insurance Agency" />
    <div id="h1" class="e h">Watch the</div>
    <div id="h2" class="e h">full video</div>
    <div id="sub" class="e">The complete 2027 Part D breakdown · 4 min</div>
    <div id="btn" class="e"></div>
    <div id="btntxt" class="e">LINK IN BIO &#8593;</div>
    <div id="panel" class="e"></div>
    <div id="pico" class="e"><svg viewBox="0 0 24 24" style="position:absolute;left:30px;top:30px;width:64px;height:64px"><path fill="%s" d="%s"/></svg></div>
    <div id="plabel" class="e">FREE 2027 PART D REVIEW</div>
    <div id="pnum" class="e">800-324-9986</div>
    <div id="url" class="e">allenandassociates.agency</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#plate', { opacity: 0, y: 40, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.5)' }, 0.1);
    tl.fromTo('#logo', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.25);
    tl.fromTo('#h1', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.45);
    tl.fromTo('#h2', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.6);
    tl.fromTo('#sub', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.9);
    tl.fromTo(['#btn', '#btntxt'], { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, %.3f);
    tl.to(['#btn', '#btntxt'], { scale: 1.05, duration: 0.45, yoyo: true, repeat: 3, ease: 'sine.inOut' }, %.3f);
    tl.fromTo(['#panel', '#pico', '#plabel', '#pnum'], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06 }, %.3f);
    tl.fromTo('#url', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, %.3f);
    tl.to('#panel', { boxShadow: '0 0 50px 6px rgba(212,175,55,.55)', duration: 0.4, yoyo: true, repeat: 1, ease: 'sine.inOut' }, %.3f);
    window.__timelines['cta'] = tl;
  </script>
</template>
""" % (GOLD, GOLD, GOLD, NAVY, GOLD, GOLDLT, W, H, NAVY, g.ICON["phone"], t_link, t_link + 0.6, t_call, t_call + 0.9, t_call + 1.6)


def word_times(alignment, needle, occurrence=1):
    chars = "".join(alignment["characters"])
    i = -1
    for _ in range(occurrence):
        i = chars.lower().find(needle, i + 1)
    return alignment["character_start_times_seconds"][i] if i >= 0 else 0.5


def build_reel(key, spec):
    pdir = os.path.join(OUTDIR, key)
    for sub in ("compositions", "assets/audio"):
        os.makedirs(os.path.join(pdir, sub), exist_ok=True)
    for f in ("hyperframes.json", "meta.json", "package.json"):
        shutil.copy(os.path.join(ROOT, f), os.path.join(pdir, f))
    shutil.copy(os.path.join(ROOT, "assets", "gsap.min.js"), os.path.join(pdir, "assets", "gsap.min.js"))
    shutil.copy(os.path.join(ROOT, "assets", "logo.jpg"), os.path.join(pdir, "assets", "logo.jpg"))

    shots = [g.build(n) for n in spec["shots"]]
    segs, off = [], 0.0
    for s in shots:
        segs.append(dict(shot=s, src_a=s.start, src_b=s.end, off=off))
        off += s.end - s.start
    shots_end = off

    # ---- narration: shot segments from the main video + the cloned-voice CTA
    cta = json.load(open(os.path.join(SCRATCH, key + ".json")))
    al = cta.get("alignment") or cta["normalized_alignment"]
    cta_vo = os.path.join(pdir, "assets", "audio", "cta_vo.wav")
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(SCRATCH, key + ".mp3"), "-af", "loudnorm=I=-18:TP=-1.5:LRA=7,aresample=48000", "-ac", "2", cta_vo])
    cta_dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", cta_vo], capture_output=True, text=True).stdout)
    cta_lead, cta_tail = 0.3, 1.4
    cta_total = cta_lead + cta_dur + cta_tail
    total = shots_end + cta_total
    parts, labels = [], []
    for i, sg in enumerate(segs):
        d = sg["src_b"] - sg["src_a"]
        parts.append("[0:a]atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=%.3f:d=0.04[a%d]" % (sg["src_a"], sg["src_b"], d - 0.04, i))
        labels.append("[a%d]" % i)
    parts.append("[1:a]adelay=%d|%d,apad=pad_dur=%.3f[cta]" % (int(cta_lead * 1000), int(cta_lead * 1000), cta_tail))
    labels.append("[cta]")
    fc = ";".join(parts) + ";" + "".join(labels) + "concat=n=%d:v=0:a=1[o]" % len(labels)
    voice = os.path.join(pdir, "assets", "audio", "voice.wav")
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(ROOT, "assets", "audio", "voice_full.wav"), "-i", cta_vo, "-filter_complex", fc, "-map", "[o]", "-ac", "2", "-ar", "48000", "-t", "%.3f" % total, voice])
    sh(["ffmpeg", "-y", "-loglevel", "error", "-ss", "24", "-t", "%.2f" % (total + 1), "-i", os.path.join(ROOT, "assets", "audio", "bed_full.mp3"), "-ac", "2", "-b:a", "128k", os.path.join(pdir, "assets", "audio", "bed.mp3")])
    used = set()

    # ---- captions (words of the shot segments, mapped to reel time)
    words = [w for w in g.words]
    chunks, cur = [], []

    def flush():
        if cur:
            chunks.append(list(cur)); cur.clear()
    for sg in segs:
        flush()
        for w in words:
            if sg["src_a"] + 0.2 <= w["start"] < sg["src_b"] - 0.05:
                t = sg["off"] + (w["start"] - sg["src_a"]); e = sg["off"] + (w["end"] - sg["src_a"])
                txt = re.sub(r"[.,;:]+$", "", w["text"]).upper()
                if cur and (len(cur) >= 4 or len(" ".join(x[0] for x in cur) + " " + txt) > 24 or t - cur[-1][2] > 0.6):
                    flush()
                cur.append((txt, t, e))
                if w["text"][-1] in "?!.":
                    flush()
        flush()
    cap_chunks = []
    for i, c in enumerate(chunks):
        t0 = c[0][1]
        t1 = (chunks[i + 1][0][1] - 0.02) if i + 1 < len(chunks) and chunks[i + 1][0][1] - c[-1][2] < 0.6 else c[-1][2] + 0.35
        cap_chunks.append((t0, min(t1, shots_end), c))

    # ---- scenes
    hosts, audio = [], []
    aid = [0]

    def au(src, start, dur, vol, fade_out=None, media_start=None, name=None):
        aid[0] += 1
        extra = (' data-fade-out="%s"' % fade_out if fade_out else "") + (' data-media-start="%s"' % media_start if media_start else "")
        audio.append('      <audio id="%s" src="assets/audio/%s" data-start="%.3f" data-duration="%.3f" data-track-index="%d" data-volume="%s"%s></audio>' % (name or "a%03d" % aid[0], src, start, dur, 10 + aid[0] % 12, vol, extra))

    for i, sg in enumerate(segs):
        s = sg["shot"]
        open(os.path.join(pdir, "compositions", "shot%02d.html" % s.n), "w").write(render_shot_v(s, sg["off"]))
        hosts.append('      <div id="shot%02d" class="clip" data-composition-id="shot%02d" data-composition-src="compositions/shot%02d.html" data-start="%.3f" data-duration="%.3f" data-track-index="%d" data-track-kind="graphics" data-width="%d" data-height="%d" style="z-index: 3"></div>' % (s.n, s.n, s.n, sg["off"], s.end - s.start, 1 + i % 2, W, H))
        for t, nm in s.sfx:
            f, d, v = g.SFX[nm]
            used.add(f)
            au(f, sg["off"] + (t - s.start), d, v)
    open(os.path.join(pdir, "compositions", "title.html"), "w").write(title_html(spec["title"], shots_end))
    open(os.path.join(pdir, "compositions", "caps.html"), "w").write(caps_html(cap_chunks, shots_end))
    t_link = cta_lead + word_times(al, "link", 1)
    t_call = cta_lead + word_times(al, "call eight", 1)
    open(os.path.join(pdir, "compositions", "cta.html"), "w").write(cta_html(cta_total, t_link - 0.1, t_call - 0.1))
    hosts.append('      <div id="title" class="clip" data-composition-id="title" data-composition-src="compositions/title.html" data-start="0" data-duration="%.3f" data-track-index="5" data-track-kind="graphics" data-width="%d" data-height="%d" style="z-index: 6"></div>' % (shots_end, W, H))
    hosts.append('      <div id="caps" class="clip" data-composition-id="caps" data-composition-src="compositions/caps.html" data-start="0" data-duration="%.3f" data-track-index="6" data-track-kind="captions" data-width="%d" data-height="%d" style="z-index: 7"></div>' % (shots_end, W, H))
    hosts.append('      <div id="cta" class="clip" data-composition-id="cta" data-composition-src="compositions/cta.html" data-start="%.3f" data-duration="%.3f" data-track-index="7" data-track-kind="graphics" data-width="%d" data-height="%d" style="z-index: 8"></div>' % (shots_end, cta_total, W, H))
    au("voice.wav", 0, total, 1, name="voice")
    au("bed.mp3", 0, total, 0.10, fade_out=1.5, name="bed")
    for nm, t in (("whoosh", shots_end), ("pop", shots_end + t_link - 0.05), ("ding", shots_end + t_call)):
        f, d, v = g.SFX[nm]; used.add(f); au(f, t, d, v)
    for f in used:
        shutil.copy(os.path.join(ROOT, "assets", "audio", f), os.path.join(pdir, "assets", "audio", f))
    index = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=%d, height=%d" />
    <script src="assets/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: %dpx; height: %dpx; overflow: hidden; background: #0B1F3A; }
      #main { position: absolute; inset: 0; }
    </style>
  </head>
  <body>
    <!-- GENERATED by tools/gen_reels.py -->
    <div id="main" data-composition-id="main" data-start="0" data-duration="%.3f" data-width="%d" data-height="%d" data-fps="25">
%s
%s
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
""" % (W, H, W, H, total, W, H, "\n".join(hosts), "\n".join(audio))
    open(os.path.join(pdir, "index.html"), "w").write(index)
    json.dump(dict(total=total, shots_end=shots_end, segments=[dict(src_a=x["src_a"], src_b=x["src_b"], off=x["off"], layout=x["shot"].layout) for x in segs]), open(os.path.join(pdir, "reel.json"), "w"), indent=1)
    print("%s: %d shots, %.1fs of video + %.1fs CTA = %.1fs | %d caption chunks" % (key, len(segs), shots_end, cta_total, total, len(cap_chunks)))


if __name__ == "__main__":
    for k, v in REELS.items():
        build_reel(k, v)
