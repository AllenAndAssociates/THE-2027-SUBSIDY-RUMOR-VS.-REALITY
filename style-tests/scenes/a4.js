// Ch.4 Seven Days Left — Paper Pop-Up
import { THREE, makeRenderer, captions, loadWords, lerp } from '../lib.js';
import { PAPER, cardTexture, rectShape, text, popCard, makeBook, lampLights, pop, easeInOut, seg } from './popup.js';

export default async function () {
  document.getElementById('chip').textContent = 'Test A · Ch.4 Seven Days Left · Paper Pop-Up';
  const OFF = 0.4;
  const words = await loadWords('a4');
  const cap = captions(words, [[0, 3, 'You have 7 days.', [2, 3]], [4, 6, 'Check your plan,'], [7, 11, 'and decide before December 7th.', [3, 4]]], OFF, { hl: '#ffc56b' });

  const renderer = makeRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  lampLights(scene);
  const B = makeBook(scene, { cover: PAPER.teal });

  // big calendar card across the gutter
  const cal = cardTexture(1024, 1024, PAPER.cream, rectShape(30), (g, w, h) => {
    g.fillStyle = PAPER.red; g.fillRect(0, 0, w, 220);
    text(g, 'DECEMBER 2026', w / 2, 115, '900 92px Inter', PAPER.cream);
    text(g, '7', w / 2, 540, '400 440px Anton', PAPER.ink);
    text(g, 'DAYS LEFT', w / 2, 880, '900 110px Inter', PAPER.red);
    g.fillStyle = PAPER.ink; [260, 760].forEach(x => { g.beginPath(); g.arc(x, 40, 22, 0, 7); g.fill(); });
  }, 3);
  const calCard = popCard(B.spread, cal, 2.8, 2.8, { x: 0, z: -1.6 });

  const steps = [
    ['CHECK', 'YOUR PLAN', PAPER.coral],
    ['COMPARE', 'COSTS', PAPER.mustard],
    ['DECIDE BY', 'DEC 7', PAPER.navy],
  ];
  const stepCards = steps.map(([a, b, col], i) => popCard(B.spread, cardTexture(768, 600, col, rectShape(28), (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(110, 120, 58, 0, 7); g.fill();
    text(g, String(i + 1), 110, 124, '900 70px Inter', col);
    text(g, a, w / 2 + 40, 130, '900 76px Inter', '#fff');
    text(g, b, w / 2, 360, '400 150px Anton', '#fff');
  }, 11 + i), 1.75, 1.37, { x: (i - 1) * 2.15, z: 1.3, lean: -0.08 }));

  return {
    renderAt(t) {
      B.open(easeInOut(seg(t, 0.1, 1.4)));
      calCard.set(pop(t, 0.9, 0.7));
      stepCards[0].set(pop(t, 1.55));
      stepCards[1].set(pop(t, 2.15));
      stepCards[2].set(pop(t, 2.95));
      const k = easeInOut(seg(t, 0, 7));
      camera.position.set(lerp(-3.5, 1.2, k), lerp(10.5, 6.4, k), lerp(8.5, 10.8, k));
      camera.lookAt(0, lerp(0.6, 1.25, k), lerp(-0.2, 0, k));
      renderer.render(scene, camera);
      cap(t);
    },
  };
}
