import { mkdirSync, writeFileSync } from 'node:fs';

// A small OBJ asset used to exercise the model import path without external files.
const lines = ['# Dining chair, dimensions in metres', 'o DiningChair'];
let index = 1;
function cube(name, x1, y1, z1, x2, y2, z2) {
  lines.push(`g ${name}`);
  const vertices = [
    [x1, y1, z1],
    [x2, y1, z1],
    [x2, y2, z1],
    [x1, y2, z1],
    [x1, y1, z2],
    [x2, y1, z2],
    [x2, y2, z2],
    [x1, y2, z2],
  ];
  vertices.forEach((v) => lines.push(`v ${v.join(' ')}`));
  for (const face of [
    [1, 2, 3, 4],
    [5, 8, 7, 6],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 8, 4],
    [5, 1, 4, 8],
  ]) {
    lines.push(`f ${face.map((n) => n + index - 1).join(' ')}`);
  }
  index += 8;
}
cube('seat', -0.35, 0.42, -0.31, 0.35, 0.52, 0.31);
cube('back', -0.35, 0.52, -0.32, 0.35, 1.04, -0.23);
for (const x of [-0.29, 0.29])
  for (const z of [-0.25, 0.25]) {
    cube(`leg_${x}_${z}`, x - 0.045, 0, z - 0.045, x + 0.045, 0.42, z + 0.045);
  }
mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/chair.obj', `${lines.join('\n')}\n`);
console.log('Generated public/models/chair.obj');
