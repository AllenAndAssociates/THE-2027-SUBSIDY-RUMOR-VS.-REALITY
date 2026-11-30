// Test C — Chapter 1 opening as Paper Pop-Up
import { THREE, makeRenderer, captions, loadWords, lerp, clamp } from '../lib.js';
import { PAPER, cardTexture, rectShape, houseShape, bubbleShape, text, popCard, makeBook, lampLights, pop, easeInOut, seg } from './popup.js';

export const BC_GROUPS = [[0, 1, 'Seven days.'], [2, 6, "That's all you have left."], [7, 9, 'Medicare open enrollment'], [10, 12, 'ends December 7th.', [1, 2]], [13, 15, 'And this fall,'], [16, 18, 'a rumor spread', [1]], [19, 22, 'faster than the facts.']];

export default async function () {
  document.getElementById('chip').textContent = 'Test C · Ch.1 opening · Paper Pop-Up';
  const OFF = 0.5;
  const words = await loadWords('bc');
  const cap = captions(words, BC_GROUPS, OFF, { hl: '#ffc56b' });

  const renderer = makeRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  lampLights(scene);
  const B = makeBook(scene, { cover: PAPER.navy, pageW: 4.6, pageD: 6.2 });

  // back layer: rolling hills
  const hills = popCard(B.spread, cardTexture(2048, 512, PAPER.sage, (g, w, h) => {
    g.beginPath(); g.moveTo(6, h - 6);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.35 + Math.sin(x / 180) * 70 + Math.sin(x / 61) * 18);
    g.lineTo(w - 6, h - 6); g.closePath();
  }, null, 2), 8.4, 2.1, { x: 0, z: -2.6 });

  // calendar
  const calCard = popCard(B.spread, cardTexture(1024, 1024, PAPER.cream, rectShape(30), (g, w, h) => {
    g.fillStyle = PAPER.red; g.fillRect(0, 0, w, 220);
    text(g, 'DECEMBER', w / 2, 115, '900 100px Inter', PAPER.cream);
    text(g, '7', w / 2, 545, '400 440px Anton', PAPER.ink);
    text(g, 'DAYS LEFT', w / 2, 880, '900 110px Inter', PAPER.red);
  }, 3), 2.3, 2.3, { x: 0, z: -1.9 });

  // enrollment banner
  const banner = popCard(B.spread, cardTexture(1536, 384, PAPER.coral, (g, w, h) => {
    g.beginPath(); g.moveTo(8, 8); g.lineTo(w - 8, 8); g.lineTo(w - 90, h / 2); g.lineTo(w - 8, h - 8); g.lineTo(8, h - 8); g.lineTo(90, h / 2); g.closePath();
  }, (g, w, h) => {
    text(g, 'OPEN ENROLLMENT ENDS DEC 7', w / 2, h / 2 + 4, '400 150px Anton', '#fff');
  }, 4), 3.8, 0.95, { x: 0, z: -0.55 });

  // houses
  const houseCols = [PAPER.coral, PAPER.teal, PAPER.mustard, PAPER.sky, PAPER.coral, PAPER.teal];
  const hx = [-3.4, -2.1, -0.75, 0.75, 2.1, 3.4], hz = [1.1, 0.5, 1.5, 1.4, 0.6, 1.2];
  const houses = hx.map((x, i) => {
    const hh = 1.1 + (i % 3) * 0.25;
    const c = popCard(B.spread, cardTexture(512, 512, houseCols[i], houseShape, (g, w, h) => {
      g.fillStyle = PAPER.cream;
      [[120, 300], [300, 300]].forEach(([x0, y0]) => g.fillRect(x0, y0, 90, 80));
      g.fillStyle = PAPER.ink; g.fillRect(215, 380, 80, 130);
    }, 20 + i), 1.05, hh, { x, z: hz[i] });
    return { c, x, z: hz[i], hh };
  });

  // rumor bubbles
  const first = cardTexture(1024, 640, '#fff', bubbleShape, (g, w, h) => {
    text(g, 'EXTRA HELP', w / 2, 150, '400 150px Anton', PAPER.red);
    text(g, 'IS ENDING!', w / 2, 300, '400 150px Anton', PAPER.red);
  }, 30);
  const bang = cardTexture(512, 512, PAPER.red, bubbleShape, (g, w, h) => { text(g, '!!', w / 2, 190, '400 250px Anton', '#fff'); }, 31);
  const order = [0, 1, 2, 3, 4, 5];
  const bubbles = order.map((hi, k) => {
    const h = houses[hi];
    const big = k === 0;
    const b = popCard(B.spread, big ? first : bang, big ? 1.9 : 0.75, big ? 1.19 : 0.75, { x: h.x + (big ? 0.5 : 0.3), z: h.z + 0.05 });
    b.hinge.position.y = h.hh + 0.1;
    return { b, t0: 5.75 + (big ? 0 : 0.55 + (k - 1) * 0.35) };
  });

  return {
    renderAt(t) {
      B.open(easeInOut(seg(t, 0.1, 1.3)));
      hills.set(pop(t, 0.5, 0.7));
      calCard.set(pop(t, 0.75, 0.7));
      houses.forEach((h, i) => h.c.set(pop(t, 1.5 + i * 0.16)));
      banner.set(pop(t, 3.1, 0.6));
      bubbles.forEach(({ b, t0 }) => { const p = pop(t, t0, 0.45); b.set(clamp(p * 1.4)); b.mesh.scale.setScalar(Math.max(0.001, p)); });
      // camera: overhead to low three-quarter, then push in on the town as the rumor spreads
      const k = easeInOut(seg(t, 0, 4.5)), p2 = easeInOut(seg(t, 5.3, 10.5));
      camera.position.set(lerp(-2.5, 0.6, k) + p2 * 0.6, lerp(11.5, 5.4, k) - p2 * 0.6, lerp(6, 11.2, k) - p2 * 2.2);
      camera.lookAt(0, lerp(0.4, 1.3, k) + p2 * 0.2, lerp(-0.3, -0.1, k) + p2 * 0.6);
      renderer.render(scene, camera);
      cap(t);
    },
  };
}
