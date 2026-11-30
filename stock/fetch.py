import json, urllib.request, urllib.parse, os, sys
s = json.load(open('script.json'))
os.makedirs('cand', exist_ok=True)
out = {}
for b in s['beats']:
    q = urllib.parse.quote(b['query'])
    req = urllib.request.Request(f"https://api.pexels.com/videos/search?query={q}&per_page=8&orientation=landscape&size=medium", headers={"Authorization": "proxy-injected", "User-Agent": "video-builder"})
    d = json.load(urllib.request.urlopen(req))
    c = []
    for v in d['videos']:
        files = [f for f in v['video_files'] if f.get('file_type') == 'video/mp4' and f.get('width') and f['width'] >= 1280]
        if not files: continue
        f = min(files, key=lambda f: abs(f['width'] - 1920))
        c.append({"id": v['id'], "dur": v['duration'], "w": f['width'], "h": f['height'], "link": f['link'], "img": v['image'], "page": v['url'], "user": v['user']['name']})
    out[b['id']] = c
    print(b['id'], len(c), [x['dur'] for x in c])
json.dump(out, open('cand/candidates.json', 'w'), indent=1)
