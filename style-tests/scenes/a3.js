// Ch.3 The 2027 Price Tag — Marble Run
import { THREE, makeRenderer, canvasTex, captions, loadWords, seg, lerp, easeInOut, backOut, rng, pin } from '../lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export default async function () {
  document.getElementById('chip').textContent = 'Test A · Ch.3 The 2027 Price Tag · Marble Run';
  const OFF = 0.5;
  const words = await loadWords('a3');
  const cap = captions(words, [[0, 2, 'In 2027,'], [3, 7, 'your drug costs roll through'], [8, 15, 'a deductible of up to $700,', [5]], [16, 21, 'then stop at a $2,400 cap.', [4, 5]]], OFF, { hl: '#ffd36b' });

  const renderer = makeRenderer({ exposure: 1.05 });
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a302a'); gr.addColorStop(1, '#120e0c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);

  const wood = (base, dark, seed, w = 1024, h = 256) => {
    const R = rng(seed);
    const t = canvasTex(w, h, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        const y0 = R() * h, a = 2 + R() * 6, f = 0.004 + R() * 0.01, ph = R() * 6;
        g.strokeStyle = dark; g.globalAlpha = 0.08 + R() * 0.2; g.lineWidth = 0.6 + R() * 2.2;
        g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * f + ph) * a); g.stroke();
      }
      g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const walnutTex = wood('#4a2f1f', '#1c0f08', 3), mapleTex = wood('#e2c08e', '#a77c48', 5);
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.55 });
  const maple = new THREE.MeshStandardMaterial({ map: mapleTex, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a84a, metalness: 1, roughness: 0.28 });

  // table
  walnutTex.repeat.set(3, 3);
  const table = new THREE.Mesh(new THREE.BoxGeometry(60, 0.4, 60), walnut); table.position.y = -0.2; table.receiveShadow = true; scene.add(table);

  // track geometry
  const A = new THREE.Vector3(-7, 2.6, 0), B = new THREE.Vector3(5.6, 0.75, 0);
  const dir = B.clone().sub(A).normalize(), L = A.distanceTo(B), ang = Math.atan2(B.y - A.y, B.x - A.x);
  const up = new THREE.Vector3(-dir.y, dir.x, 0);
  const at = (s, h = 0) => A.clone().addScaledVector(dir, s).addScaledVector(up, h);
  const track = new THREE.Group(); track.position.copy(A.clone().lerp(B, 0.5)); track.rotation.z = ang; scene.add(track);
  const part = (geo, mat, pos) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.castShadow = m.receiveShadow = true; track.add(m); return m; };
  part(new THREE.BoxGeometry(L + 0.6, 0.16, 0.9), maple, new THREE.Vector3(0, -0.08, 0));
  part(new THREE.BoxGeometry(L + 0.6, 0.2, 0.1), maple, new THREE.Vector3(0, 0.02, 0.48));
  part(new THREE.BoxGeometry(L + 0.6, 0.2, 0.1), maple, new THREE.Vector3(0, 0.02, -0.48));
  // supports with brass pins
  for (let i = 0; i <= 6; i++) {
    const p = at(0.4 + i * (L - 0.8) / 6, -0.16);
    const hgt = p.y;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, hgt, 0.3), walnut); post.position.set(p.x, hgt / 2, -0.75); post.castShadow = true; scene.add(post);
    const pinM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 16), brass); pinM.rotation.x = Math.PI / 2; pinM.position.set(p.x, hgt - 0.1, -0.5); scene.add(pinM);
  }
  // end wall (the cap)
  const wallS = L - 0.05;
  const wp = at(wallS, 0);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 1.3), walnut); wall.position.set(wp.x + 0.2, wp.y + 0.55, 0); wall.castShadow = true; scene.add(wall);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.9), brass); plaque.position.set(wp.x + 0.22, wp.y + 0.75, 0); scene.add(plaque);
  // gate
  const gateS = 6.2, gp = at(gateS, 0);
  const gateFrame = new THREE.Group(); gateFrame.position.copy(gp); scene.add(gateFrame);
  [-0.55, 0.55].forEach(z => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 16), brass); p.position.set(0, 0.55, z); p.castShadow = true; gateFrame.add(p); });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 16), brass); top.rotation.x = Math.PI / 2; top.position.y = 1.2; gateFrame.add(top);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.0), brass); gate.castShadow = true; gateFrame.add(gate);

  // marbles
  const N = 10, r = 0.2;
  const cols = [0xe63946, 0x2a9df4, 0x2ec4b6, 0xffb703, 0x8e44ad, 0xf77f00, 0x06d6a0, 0xef476f, 0x118ab2, 0xffd166];
  const marbles = cols.slice(0, N).map((c, i) => {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.78, ior: 1.5 }));
    const core = new THREE.Mesh(new THREE.TorusKnotGeometry(r * 0.42, r * 0.12, 48, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: c, emissiveIntensity: 0.4, roughness: 0.3 }));
    shell.castShadow = true; g.add(core, shell); scene.add(g);
    return { g, release: 0.1 + i * 0.26 };
  });
  const GATE_OPEN = 5.05;
  function simulate(T) {
    const st = marbles.map(() => ({ s: -1, v: 0 }));
    const dt = 1 / 240;
    for (let t = 0; t <= T; t += dt) {
      const gateUp = t > GATE_OPEN + 0.12;
      for (let i = 0; i < N; i++) {
        const m = st[i];
        if (t < marbles[i].release) continue;
        if (m.s < 0) { m.s = 0.25; m.v = 1.4; }
        m.v = Math.min(m.v + 3.2 * dt, 5.5);
        m.s += m.v * dt;
        let lim = gateUp ? wallS - r : gateS - r - 0.03;
        if (i > 0 && st[i - 1].s >= 0) lim = Math.min(lim, st[i - 1].s - 2 * r - 0.01);
        if (m.s > lim) { m.s = lim; m.v = Math.max(0, -m.v * 0.15); }
      }
    }
    return st;
  }

  const key = new THREE.DirectionalLight(0xffe2b8, 2.6); key.position.set(-6, 10, 7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 6, bottom: -6 }); key.shadow.bias = -0.0005; scene.add(key);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1a10, 0.5));

  const tagStyle = 'font:800 20px Inter;letter-spacing:.14em;color:#fff3dc;background:rgba(20,12,6,.72);padding:8px 14px;border-radius:6px;border:1px solid rgba(212,168,74,.6)';
  const Ldrug = pin('DRUG COSTS →', tagStyle);
  const Lded = pin('<span style="color:#ffd36b;font-size:30px">$700</span><br>DEDUCTIBLE', tagStyle + ';text-align:center');
  const Lcap = pin('<span style="color:#ffd36b;font-size:40px">$2,400</span><br>CAP', tagStyle + ';text-align:center');

  return {
    renderAt(t) {
      const st = simulate(t);
      st.forEach((m, i) => {
        const g = marbles[i].g;
        if (m.s < 0) { g.visible = false; return; }
        g.visible = true;
        g.position.copy(at(m.s, r + 0.0));
        g.rotation.set(0, 0, -m.s / r);
      });
      gate.position.y = 0.25 + easeInOut(seg(t, GATE_OPEN, GATE_OPEN + 0.35)) * 0.75;
      // camera: follow to the gate, hold, follow to the wall, pull wide
      const keys = [[0, -6], [2.4, -1.7], [5.2, -1.3], [7.2, 3.9]];
      let cx = keys[keys.length - 1][1];
      for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) { cx = lerp(keys[i][1], keys[i + 1][1], easeInOut(seg(t, keys[i][0], keys[i + 1][0]))); break; }
      const w = easeInOut(seg(t, 7.4, 10));
      const ty = at(clampS(cx), 0).y;
      camera.position.set(lerp(cx - 1.2, -0.7, w), lerp(ty + 3.4, 5.6, w), lerp(5.2, 15.5, w));
      camera.lookAt(lerp(cx + 0.6, -0.7, w), lerp(ty + 0.45, 2.3, w), 0);
      Ldrug.update(at(0.8, 1.0), camera, seg(t, 0.4, 0.8) * (1 - seg(t, 3.0, 3.4)));
      Lded.update(gp.clone().add(new THREE.Vector3(0, 1.75, 0)), camera, seg(t, 3.2, 3.6), 0.85 + 0.15 * backOut(seg(t, 4.3, 4.7)));
      Lcap.update(wp.clone().add(new THREE.Vector3(0.2, 1.9, 0)), camera, seg(t, 6.6, 7.0), 0.8 + 0.2 * backOut(seg(t, 7.4, 7.9)));
      renderer.render(scene, camera);
      cap(t);
    },
  };
  function clampS(x) { return Math.max(0, Math.min(L, (x - A.x) / Math.cos(ang))); }
}
