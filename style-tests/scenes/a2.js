// Ch.2 The Reality — X-Ray
import { THREE, makeRenderer, canvasTex, captions, loadWords, seg, lerp, easeInOut, easeOut, backOut, rng, pin } from '../lib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export default async function () {
  document.getElementById('chip').textContent = 'Test A · Ch.2 The Reality · X-Ray';
  const OFF = 0.5;
  const words = await loadWords('a2');
  const cap = captions(words, [[0, 2], [3, 5, 'Extra Help stays.', [2]], [6, 11, "What's ending is a temporary program"], [12, 16, 'that held down drug-plan premiums.']], OFF, { hl: '#7dffb0' });

  const renderer = makeRenderer({ shadows: false });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02050a);
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 100);

  // scanner bed
  const grid = canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#060c14'; g.fillRect(0, 0, w, h);
    for (let x = 0; x <= w; x += 32) { g.strokeStyle = x % 256 === 0 ? 'rgba(90,170,220,.22)' : 'rgba(90,170,220,.07)'; g.lineWidth = x % 256 === 0 ? 2 : 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 32) { g.strokeStyle = y % 256 === 0 ? 'rgba(90,170,220,.22)' : 'rgba(90,170,220,.07)'; g.lineWidth = y % 256 === 0 ? 2 : 1; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.font = '600 26px Inter'; g.fillStyle = 'rgba(120,190,230,.45)';
  });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 7), [0, 0, new THREE.MeshBasicMaterial({ map: grid }), 0, 0, 0].map(m => m || new THREE.MeshBasicMaterial({ color: 0x04080d })));
  bed.position.y = -0.15; scene.add(bed);

  // x-ray shader
  const xray = (hex) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(hex) }, uReveal: { value: -10 }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uReveal; uniform float uOpacity; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7);
        float m = smoothstep(uReveal, uReveal - 0.6, vW.x);
        gl_FragColor = vec4(uColor * (0.05 + f * 0.55) * m * uOpacity, 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const ICE = 0xa9e4ff, AMBER = 0xffa53a;

  // Object 1: pill bottle on its side, full of capsules = Extra Help
  const bottle = new THREE.Group(); bottle.position.set(-2.6, 0.75, 0.2); scene.add(bottle);
  const m1 = [];
  const add = (geo, mat, parent, pos, rot) => { const me = new THREE.Mesh(geo, mat); if (pos) me.position.copy(pos); if (rot) me.rotation.set(...rot); parent.add(me); return me; };
  const bm = xray(ICE); m1.push(bm);
  add(new THREE.CylinderGeometry(0.72, 0.72, 2.4, 48, 1), bm, bottle, null, [0, 0, Math.PI / 2]);
  const cm = xray(ICE); m1.push(cm);
  add(new THREE.CylinderGeometry(0.8, 0.8, 0.55, 48, 1), cm, bottle, new THREE.Vector3(1.45, 0, 0), [0, 0, Math.PI / 2]);
  const pm = xray(0xd8f3ff); m1.push(pm);
  const R = rng(4);
  for (let i = 0; i < 16; i++) {
    const p = new THREE.Vector3(-1 + R() * 2, -0.45 + R() * 0.9, -0.45 + R() * 0.9);
    add(new THREE.CapsuleGeometry(0.13, 0.3, 6, 16), pm, bottle, p, [R() * 3, R() * 3, R() * 3]);
  }

  // Object 2: price tag held down by a stabilizer spring = the demonstration
  const tagG = new THREE.Group(); tagG.position.set(2.6, 0.2, 0.2); scene.add(tagG);
  const tm = xray(ICE), sm = xray(ICE);
  const tagShape = new THREE.Shape();
  tagShape.moveTo(-1.2, -0.75); tagShape.lineTo(0.75, -0.75); tagShape.lineTo(1.35, 0); tagShape.lineTo(0.75, 0.75); tagShape.lineTo(-1.2, 0.75); tagShape.closePath();
  const hole = new THREE.Path(); hole.absarc(0.85, 0, 0.14, 0, Math.PI * 2, true); tagShape.holes.push(hole);
  const tag = add(new THREE.ExtrudeGeometry(tagShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), tm, tagG, null, [-Math.PI / 2, 0, 0]);
  const dollar = canvasTex(512, 512, (g) => { g.font = '900 360px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('$', 256, 276); });
  const dm = new THREE.MeshBasicMaterial({ map: dollar, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: ICE, opacity: 0 });
  const dPlane = add(new THREE.PlaneGeometry(1.1, 1.1), dm, tagG, new THREE.Vector3(-0.25, 0.2, 0), [-Math.PI / 2, 0, 0]);
  const pts = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 2 * 6; pts.push(new THREE.Vector3(Math.cos(a) * 0.42, 0.25 + i / 400 * 1.6, Math.sin(a) * 0.42)); }
  const spring = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.05, 8), sm, tagG, new THREE.Vector3(-0.25, 0, 0));
  const plate = add(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 40), sm, tagG, new THREE.Vector3(-0.25, 1.9, 0));

  // scan bar
  const barMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, toneMapped: false });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 7), barMat); bar.position.y = 0.05; scene.add(bar);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x1d6ea0, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 7), haloMat); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.02; scene.add(halo);

  // labels
  const lab = (title, sub, subColor) => pin(
    `<div style="font:800 22px Inter;letter-spacing:.16em;color:#cfeeff;text-align:center">${title}</div>` +
    `<div class="sub" style="font:800 30px Inter;letter-spacing:.06em;color:${subColor};text-align:center;margin-top:6px">${sub}</div>`);
  const L1 = lab('EXTRA HELP', '✓ STAYS IN 2027', '#7dffb0');
  const L2 = lab('PREMIUM STABILIZATION DEMO', 'ENDS DEC 31, 2026', '#ffb14d');
  const L1sub = L1.el.querySelector('.sub'), L2sub = L2.el.querySelector('.sub');

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.7, 0.45, 0.4));
  composer.addPass(new OutputPass());
  const ice = new THREE.Color(ICE), amber = new THREE.Color(AMBER), tmp = new THREE.Color();

  return {
    renderAt(t) {
      const k = easeInOut(seg(t, 0, 9));
      camera.position.set(lerp(-0.8, 0.4, k), lerp(9.2, 7.4, k), lerp(5.4, 5.6, k));
      camera.lookAt(lerp(-0.2, 0.15, k), 0, 0.55);
      // sweep reveal
      const sx = lerp(-7.5, 7.5, easeInOut(seg(t, 0.15, 2.3)));
      bar.position.x = halo.position.x = sx;
      barMat.opacity = t < 2.4 ? 0.9 : 0.9 * (1 - seg(t, 2.4, 2.8)); haloMat.opacity = 0.25 * barMat.opacity / 0.9;
      [...m1, tm, sm].forEach(m => m.uniforms.uReveal.value = sx);
      dm.opacity = seg(t, 1.4, 2.0) * 0.8;
      // 2 turns amber when "what's ending" is said, spring fades out, tag rises (premiums go up)
      const am = seg(t, 3.4, 4.0);
      tmp.copy(ice).lerp(amber, am);
      tm.uniforms.uColor.value.copy(tmp); sm.uniforms.uColor.value.copy(tmp); dm.color.copy(tmp);
      const gone = easeInOut(seg(t, 5.2, 6.6));
      sm.uniforms.uOpacity.value = 1 - gone;
      spring.scale.y = 1 + gone * 0.5; plate.position.y = 1.9 + gone * 0.8;
      const rise = easeOut(seg(t, 6.0, 7.2)) * 0.9;
      tag.position.y = rise; dPlane.position.y = 0.2 + rise;
      // labels
      L1.update(new THREE.Vector3(-2.6, 0, 2.1), camera, seg(t, 1.0, 1.4));
      L1sub.style.opacity = seg(t, 1.75, 2.0); L1sub.style.transform = `scale(${0.8 + 0.2 * backOut(seg(t, 1.75, 2.1))})`;
      L2.update(new THREE.Vector3(2.6, 0, 2.1), camera, seg(t, 2.1, 2.5));
      L2sub.style.opacity = seg(t, 3.5, 3.8); L2sub.style.transform = `scale(${0.8 + 0.2 * backOut(seg(t, 3.5, 3.9))})`;
      composer.render();
      cap(t);
    },
  };
}
