import * as THREE from 'three';
export { THREE };

export const W = 1280, H = 720;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const easeOut = x => 1 - Math.pow(1 - x, 3);
export const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const backOut = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// deterministic hash noise
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function makeRenderer({ shadows = true, exposure = 1 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H);
  r.shadowMap.enabled = shadows;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = exposure;
  r.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('stage').prepend(r.domElement);
  return r;
}

export function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Caption groups: [[firstWordIdx, lastWordIdx, text?, highlightWords?], ...]
export function captions(words, groups, offset, { hl } = {}) {
  const el = document.getElementById('cap');
  if (hl) el.style.setProperty('--hl', hl);
  const g = groups.map(([a, b, text, hlIdx]) => ({
    t0: words[a].start + offset - 0.05,
    t1: words[b].end + offset + 0.25,
    text: text ?? words.slice(a, b + 1).map(w => w.text).join(' '),
    hlIdx: hlIdx || [],
  }));
  for (let i = 0; i < g.length - 1; i++) g[i].t1 = Math.min(g[i].t1, g[i + 1].t0);
  let last = null;
  return t => {
    const cur = g.find(x => t >= x.t0 && t < x.t1) || null;
    if (cur !== last) {
      el.innerHTML = cur ? cur.text.split(' ').map((w, i) =>
        `<span class="w${cur.hlIdx.includes(i) ? ' hl' : ''}">${w}</span>`).join('') : '';
      last = cur;
    }
    if (cur) {
      const k = clamp((t - cur.t0) / 0.12);
      el.style.opacity = k; el.style.transform = `translateY(${(1 - k) * 8}px)`;
    }
  };
}

// HTML labels pinned to 3D positions
export function pin(html, style = '') {
  const d = document.createElement('div'); d.className = 'lbl'; d.innerHTML = html; d.style.cssText = style;
  document.getElementById('ui').appendChild(d);
  const v = new THREE.Vector3();
  return {
    el: d,
    update(pos, camera, opacity = 1, scale = 1) {
      camera.updateMatrixWorld(); v.copy(pos).project(camera);
      d.style.left = ((v.x + 1) / 2 * W) + 'px';
      d.style.top = ((1 - v.y) / 2 * H) + 'px';
      d.style.opacity = opacity;
      d.style.transform = `translate(-50%,-50%) scale(${scale})`;
    },
  };
}

export async function loadWords(name) { return (await fetch(`audio/${name}.json`)).json(); }

export async function boot(sceneFn) {
  await Promise.all(['72px Anton', '800 40px Inter', '900 40px Inter', '600 20px Inter'].map(f => document.fonts.load(f)));
  const api = await sceneFn();
  window.renderAt = t => api.renderAt(t);
  window.renderAt(0);
  window.ready = true;
}
