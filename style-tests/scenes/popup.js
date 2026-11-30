// Shared Paper Pop-Up book kit
import { THREE, canvasTex, seg, easeInOut, backOut, rng } from '../lib.js';

export const PAPER = { cream: '#f4ead5', coral: '#e8664f', teal: '#2f8f8a', sage: '#9cb98a', navy: '#24395a', mustard: '#e5b13a', red: '#d63c35', ink: '#2b2420', sky: '#bcd6dc' };

const paperMat = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, ...extra });

function fibers(g, w, h, seed) {
  const R = rng(seed);
  for (let i = 0; i < w * h / 900; i++) { g.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '0,0,0'},${R() * 0.06})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
}

// a die-cut card. shape(g,w,h) draws the silhouette path; paint(g,w,h) decorates it
export function cardTexture(w, h, fill, shape, paint, seed = 1) {
  return canvasTex(w, h, (g) => {
    g.save(); shape(g, w, h); g.fillStyle = fill; g.fill(); g.clip(); fibers(g, w, h, seed);
    if (paint) paint(g, w, h);
    g.restore();
    g.save(); shape(g, w, h); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 4; g.stroke(); g.restore();
  });
}
export const rectShape = (r = 24) => (g, w, h) => { g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); };
export const houseShape = (g, w, h) => { g.beginPath(); g.moveTo(8, h - 6); g.lineTo(8, h * 0.45); g.lineTo(w / 2, 8); g.lineTo(w - 8, h * 0.45); g.lineTo(w - 8, h - 6); g.closePath(); };
export const bubbleShape = (g, w, h) => {
  g.beginPath(); g.roundRect(8, 8, w - 16, h * 0.72, 40);
  g.moveTo(w * 0.3, h * 0.72); g.lineTo(w * 0.22, h - 8); g.lineTo(w * 0.48, h * 0.72);
};
export function text(g, str, x, y, font, color, align = 'center') { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(str, x, y); }

// card that stands up from a base line on the page; returns {group, set(p)} where p 0 = flat, 1 = upright
export function popCard(parent, tex, wWorld, hWorld, { x = 0, z = 0, lean = 0, foldDir = 1 } = {}) {
  const hinge = new THREE.Group(); hinge.position.set(x, 0.02, z); parent.add(hinge);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wWorld, hWorld), paperMat(tex));
  m.position.y = hWorld / 2; m.castShadow = true; m.receiveShadow = true;
  hinge.add(m);
  return {
    hinge, mesh: m,
    set(p) { hinge.rotation.x = -foldDir * (Math.PI / 2) * (1 - p) + lean; hinge.visible = p > 0.001; },
  };
}

export function makeBook(scene, { cover = PAPER.navy, pageW = 4.2, pageD = 5.6 } = {}) {
  const book = new THREE.Group(); scene.add(book);
  const coverMat = new THREE.MeshStandardMaterial({ color: cover, roughness: 0.7 });
  const pageTex = cardTexture(1024, 1024, PAPER.cream, rectShape(4), (g, w, h) => {
    g.strokeStyle = 'rgba(120,90,60,.12)'; g.lineWidth = 2;
    for (let y = 80; y < h; y += 60) { g.beginPath(); g.moveTo(60, y); g.lineTo(w - 60, y); g.stroke(); }
  }, 9);
  const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.95 });
  // left half (static)
  const left = new THREE.Group(); book.add(left);
  const lc = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.15, 0.08, pageD + 0.2), coverMat); lc.position.set(-pageW / 2 - 0.05, 0.04, 0); lc.receiveShadow = true; lc.castShadow = true; left.add(lc);
  const lp = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.12, pageD), pageMat); lp.position.set(-pageW / 2, 0.14, 0); lp.receiveShadow = true; left.add(lp);
  // right half rotates about the spine (z axis at x=0)
  const right = new THREE.Group(); right.position.y = 0.2; book.add(right);
  const rc = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.15, 0.08, pageD + 0.2), coverMat); rc.position.set(pageW / 2 + 0.05, -0.16, 0); rc.castShadow = true; rc.receiveShadow = true; right.add(rc);
  const rp = new THREE.Mesh(new THREE.BoxGeometry(pageW, 0.12, pageD), pageMat); rp.position.set(pageW / 2, -0.06, 0); rp.receiveShadow = true; rp.castShadow = true; right.add(rp);
  // pop-up layer sits on the spread
  const spread = new THREE.Group(); spread.position.y = 0.21; book.add(spread);
  return {
    book, spread,
    open(p) { right.rotation.z = Math.PI * (1 - p) * 0.999; },
  };
}

export function lampLights(scene) {
  scene.background = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1e16'); gr.addColorStop(1, '#0d0907'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const lamp = new THREE.SpotLight(0xffd9a0, 160, 40, 0.62, 0.55, 1.6);
  lamp.position.set(-4.5, 9, 4); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4;
  scene.add(lamp, lamp.target);
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x302018, 0.55));
  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.8 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  return lamp;
}

export const pop = (t, t0, d = 0.55) => backOut(seg(t, t0, t0 + d));
export { easeInOut, seg };
