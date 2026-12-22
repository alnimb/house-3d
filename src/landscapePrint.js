import { seeded } from './finishes.js';

// An original misty mountain print, shared by the framed art and the displays.
export function landscapePrint(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const c = canvas.getContext('2d'),
    random = seeded(8492);
  const sky = c.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#7db5c8');
  sky.addColorStop(0.65, '#ffe1b6');
  sky.addColorStop(1, '#ea9965');
  c.fillStyle = sky;
  c.fillRect(0, 0, 768, 432);
  c.fillStyle = '#fff4ca';
  c.beginPath();
  c.arc(509, 131, 55, 0, Math.PI * 2);
  c.fill();
  for (const [i, color] of [
    '#c79077',
    '#9f7970',
    '#697780',
    '#415e66',
    '#213e46',
    '#102830',
  ].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 432);
    let noise = 0;
    for (let x = 0; x <= 768; x += 2) {
      noise = noise * 0.92 + random() * 5 - 2.5;
      const y =
        174 + i * 42 + 40 * Math.sin(0.009 * x + i * 4) + 13 * Math.cos(0.027 * x - i) + noise;
      c.lineTo(x, y);
      if (i >= 4 && random() > 0.58) {
        const h = random() * 12 * (i - 3);
        c.lineTo(x + 2, y - h);
        c.lineTo(x + 4, y);
      }
    }
    c.lineTo(768, 432);
    c.fill();
  }
  if (kind === 'desktop') {
    c.fillStyle = '#102830b0';
    c.fillRect(203, 386, 362, 39);
    for (let i = 0; i < 11; i++) {
      c.fillStyle = ['#f1d3a1', '#8dbdcb', '#cd7650', '#f9f6ea', '#a6bea0'][i % 5];
      c.beginPath();
      c.arc(224 + 32 * i, 405, 10, 0, Math.PI * 2);
      c.fill();
    }
  }
  return canvas;
}
