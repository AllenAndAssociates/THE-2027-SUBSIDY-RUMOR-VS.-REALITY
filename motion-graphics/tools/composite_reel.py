#!/usr/bin/env python3
"""Adds the presenter circle (keyed, head-and-shoulders) to a rendered reel layer.

Usage: composite_reel.py REEL_DIR LAYER.mp4 SOURCE.mp4 OUT.mp4
Reads REEL_DIR/reel.json: for every non-'F' segment the matching source clip is keyed, framed and
overlaid in the ring at the reel time of that segment (so jump cuts line up with the narration).
"""
import json, os, subprocess, sys
reel_dir, layer, src, out = sys.argv[1:5]
R = json.load(open(os.path.join(reel_dir, "reel.json")))
X, Y, D = 780, 130, 250          # inside the 270 px ring (10 px border)
segs = [s for s in R["segments"] if s["layout"] != "F"]
n = len(segs)
fc = ["[1:v]split=%d%s" % (n, "".join("[s%d]" % i for i in range(n)))]
for i, s in enumerate(segs):
    fc.append(
        "[s{i}]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS+{o:.3f}/TB,crop=808:1080:556:0,format=yuv420p,split=3[ka{i}][kb{i}][kc{i}];"
        "[ka{i}]chromakey=color=0x08B83C:similarity=0.14:blend=0.07,format=yuva420p,alphaextract,erosion,erosion,gblur=sigma=0.6,split=2[al1{i}][al2{i}];"
        "[al2{i}]erosion,erosion,erosion,gblur=sigma=1.2,format=yuv420p[in{i}];"
        "[kb{i}]despill=type=green:mix=0.85:expand=0.25[kd{i}];"
        "[kd{i}][kc{i}][in{i}]maskedmerge[kcol{i}];"
        "[kcol{i}][al1{i}]alphamerge,crop=357:357:224:42,scale={D}:{D}:flags=lanczos,format=yuva420p,"
        "geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='if(lt(hypot(X-W/2,Y-H/2),W/2),alpha(X,Y),0)'[b{i}]".format(
            i=i, a=s["src_a"], b=s["src_b"], o=s["off"], D=D))
prev = "0:v"
for i, s in enumerate(segs):
    d = s["src_b"] - s["src_a"]
    last = i == n - 1
    fc.append("[%s][b%d]overlay=x=%d:y=%d:enable='between(t,%.3f,%.3f)':eof_action=pass%s[w%d]" % (prev, i, X, Y, s["off"], s["off"] + d, ",format=yuv420p" if last else "", i))
    prev = "w%d" % i
cmd = ["ffmpeg", "-y", "-loglevel", "error", "-stats", "-i", layer, "-i", src, "-filter_complex", ";".join(fc),
       "-map", "[%s]" % prev, "-map", "0:a?", "-t", "%.3f" % R["total"],
       "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
       "-af", "alimiter=limit=0.891:attack=3:release=60:level=disabled", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out]
sys.exit(subprocess.call(cmd))
