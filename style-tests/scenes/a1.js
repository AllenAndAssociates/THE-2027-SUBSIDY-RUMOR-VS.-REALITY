// Ch.1 The Rumor — Neon Sign
import { THREE, makeRenderer, canvasTex, captions, loadWords, seg, lerp, easeInOut, hash, rng, clamp } from '../lib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export default async function () {
  document.getElementById('chip').textContent = 'Test A · Ch.1 The Rumor · Neon Sign';
  const OFF = 0.6;
  const words = await loadWords('a1');
  const cap = captions(words, [[0, 3, 'This fall, one rumor'], [4, 7], [8, 11, 'Extra Help is ending', [3]], [12, 14, 'in 2027.']], OFF, { hl: '#ff5c95' });

  const renderer = makeRenderer({ shadows: false, exposure: 1.0 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020205);
  scene.fog = new THREE.Fog(0x020205, 10, 22);
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);

  // brick wall
  const R = rng(7);
  const brick = canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#1b1614'; g.fillRect(0, 0, w, h);
    const bw = 128, bh = 48;
    for (let row = 0; row * bh < h; row++) for (let col = -1; col * bw < w; col++) {
      const x = col * bw + (row % 2) * bw / 2, y = row * bh;
      const v = 48 + R() * 40;
      g.fillStyle = `rgb(${v + 30},${v * 0.55},${v * 0.42})`;
      g.fillRect(x + 4, y + 4, bw - 8, bh - 8);
      for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.25})`; g.fillRect(x + 4 + R() * (bw - 12), y + 4 + R() * (bh - 12), 3 + R() * 8, 2 + R() * 5); }
    }
  });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(2, 1.4);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshStandardMaterial({ map: brick, roughness: 0.92, metalness: 0 }));
  wall.position.set(0, 4.5, 0); scene.add(wall);

  // wet ground: mirror + dark puddle-textured overlay
  const mirror = new Reflector(new THREE.PlaneGeometry(20, 12), { textureWidth: 1280, textureHeight: 720, color: 0x777777 });
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, 4); scene.add(mirror);
  const R2 = rng(21);
  const puddles = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = R2() * w, y = R2() * h, r = 40 + R2() * 160;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill();
    }
  }, { srgb: false });
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 0.55, transparent: true, alphaMap: puddles, opacity: 0.6 }));
  wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.005, 4); scene.add(wet);

  scene.add(new THREE.AmbientLight(0x223355, 0.25));
  const street = new THREE.SpotLight(0x8fb4ff, 30, 30, 0.5, 0.8); street.position.set(-8, 9, 6); street.target.position.set(-2, 0, 0); scene.add(street, street.target);

  // neon line factory
  function neonLine(text, color, y, height) {
    const cw = 2048, ch = 512, fs = 330;
    const draw = (core) => canvasTex(cw, ch, (g) => {
      g.font = `${fs}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineCap = 'round';
      if (core) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeText(text, cw / 2, ch / 2); }
      else { g.shadowColor = '#fff'; g.shadowBlur = 50; g.strokeStyle = '#fff'; g.lineWidth = 26; g.strokeText(text, cw / 2, ch / 2); g.strokeText(text, cw / 2, ch / 2); }
    });
    const w = height * cw / ch;
    const tubeMat = new THREE.MeshBasicMaterial({ map: draw(true), transparent: true, toneMapped: false, color: new THREE.Color(color).multiplyScalar(2.6) });
    const glowMat = new THREE.MeshBasicMaterial({ map: draw(false), transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(color) });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, height), glowMat); glow.position.set(0, y, 0.06);
    const tube = new THREE.Mesh(new THREE.PlaneGeometry(w, height), tubeMat); tube.position.set(0, y, 0.09);
    // mounting raceway
    const race = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.07, 0.06), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.6 }));
    race.position.set(0, y - height * 0.05, 0.03);
    scene.add(glow, tube);
    const lit = new THREE.Color(color).multiplyScalar(2.2), dead = new THREE.Color(0x3b2f33);
    return {
      set(v) { glowMat.opacity = v * 0.9; tubeMat.color.copy(dead).lerp(lit, v); },
    };
  }
  const l1 = neonLine('EXTRA HELP', '#ff2f72', 2.75, 1.15);
  const l2 = neonLine('ENDS 2027', '#ff2f72', 1.68, 1.05);
  const l3 = neonLine('…OR IS IT?', '#3fe3ff', 0.82, 0.5);
  const pink = new THREE.PointLight(0xff2f72, 0, 10, 1.8); pink.position.set(0, 2.2, 1.4); scene.add(pink);
  const cyan = new THREE.PointLight(0x3fe3ff, 0, 8, 1.6); cyan.position.set(0, 0.8, 1.0); scene.add(cyan);

  const flick = (t, on, off = Infinity) => {
    if (t < on) return 0;
    if (t < on + 0.75) return hash(Math.floor(t * 22) + on * 10) > 0.42 ? 1 : 0.08;
    if (t >= off + 0.45) return 0;
    if (t >= off) return hash(Math.floor(t * 26) + 3) > 0.5 ? 0.9 : 0;
    return 0.94 + 0.06 * hash(Math.floor(t * 30));
  };

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280, 720), 1.15, 0.65, 0.62));
  composer.addPass(new OutputPass());

  return {
    renderAt(t) {
      const k = easeInOut(seg(t, 0, 8.2));
      camera.position.set(lerp(-1.2, 0.4, k), lerp(0.45, 0.9, k), lerp(10.5, 6.6, k));
      camera.lookAt(0, lerp(1.45, 1.55, k), 0);
      const a = flick(t, 0.35), b = flick(t, 4.25, 6.55), c = flick(t, 7.0);
      l1.set(a); l2.set(b); l3.set(c);
      pink.intensity = 5 * (a * 0.6 + b * 0.4);
      cyan.intensity = 6 * c;
      composer.render();
      cap(t);
    },
  };
}
