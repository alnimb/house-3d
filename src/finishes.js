// Stable seeds keep the grain and weave in place when views or lighting change.
export function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function finishCanvas(kind) {
  const canvas = document.createElement('canvas');
  const size = kind === 'floor' ? 1024 : 512;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seeded(3526);
  if (kind === 'oak') {
    ctx.fillStyle = '#bc9069';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 2; i++) {
      const y = i * 0.5;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 4) {
        const a = (x * Math.PI * 2) / size;
        const dy = y - 168;
        const knot = dy * Math.exp(-((x - 267) ** 2) / 7000 - (dy * dy) / 540);
        const curl = Math.sin(a + y * 0.038) * 2.2 + Math.cos(3 * a + y * 0.014) + knot * 1.3;
        ctx.lineTo(x, y + curl + random() * 0.62);
      }
      ctx.strokeStyle = random() < 0.42 ? '#52301c24' : '#ffe5b322';
      ctx.lineWidth = 0.35 + 1.25 * random();
      ctx.stroke();
    }
    return canvas;
  }
  if (kind === 'floor') {
    const h = size / 12;
    for (let i = 0; i < 12; i++) {
      const y = i * h;
      const joint =
        [0.12, 0.61, 0.38, 0.83, 0.26, 0.68, 0.04, 0.48, 0.78, 0.33, 0.92, 0.51][i] * size;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y, size, h + 1);
      ctx.clip();
      ctx.fillStyle = 'hsl(' + (28 + random() * 5) + ' 39% ' + (66 + random() * 8) + '%)';
      ctx.fillRect(0, y, size, h + 1);
      const knot = random() * size;
      const cy = y + h * (0.22 + 0.56 * random());
      for (let j = 0; j < 125; j++) {
        const base = y + h * random(),
          distance = base - cy;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 4) {
          const dx = x - knot;
          const bow = distance * 0.65 * Math.exp((-dx * dx) / 5600 - (distance * distance) / 430);
          const grain = Math.sin(x * 0.011 + i + base * 0.06) * 2.5 + Math.cos(x * 0.023 + i) * 0.8;
          ctx.lineTo(x, base + bow + grain + random() * 0.75);
        }
        ctx.strokeStyle = random() < 0.5 ? 'rgba(98,53,19,0.092)' : 'rgba(255,241,208,0.16)';
        ctx.lineWidth = random() * 1.6 + 0.4;
        ctx.stroke();
      }
      if (i % 3 === 0) {
        ctx.fillStyle = '#763d201c';
        ctx.beginPath();
        ctx.ellipse(knot, cy, 9, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#64361669';
      ctx.fillRect(0, y, size, 1.9);
      ctx.fillRect(joint, y, 1.7, h);
      ctx.fillStyle = '#fff1d280';
      ctx.fillRect(0, y + 2, size, 1.3);
      ctx.fillRect(joint + 2, y, 1, h);
      ctx.restore();
    }
    return canvas;
  }

  const image = ctx.createImageData(size, size);
  const fabric = kind === 'weave';
  // Tileable limewash mottling and a fine granular surface.
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = (x * 2 * Math.PI) / size,
        b = (y * 2 * Math.PI) / size;
      const wave =
        Math.sin(3 * a + Math.cos(5 * b)) +
        Math.cos(6 * b + 3 * Math.sin(a)) +
        Math.sin(14 * a + 11 * b);
      const grain = random() + random() - 1;
      const weave = (x % 4 === 0 || y % 4 === 0 ? -16 : 4) + (((x >> 2) + (y >> 2)) % 2) * 6;
      const shade = fabric ? weave + grain * 24 : wave * 0.65 + grain * 11;
      const at = (y * size + x) * 4;
      image.data[at] = (fabric ? 239 : 235) + shade;
      image.data[at + 1] = (fabric ? 239 : 229) + shade;
      image.data[at + 2] = (fabric ? 239 : 217) + shade;
      image.data[at + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
