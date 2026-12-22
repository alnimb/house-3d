import * as THREE from 'three';
import { seeded } from './finishes.js';

// Continuous ridgelines share a seam at 2π. All facets use a single draw.
function mountains(rand) {
  const positions = [],
    colors = [];
  function facet(a, b, c, tint) {
    positions.push(...a, ...b, ...c);
    const color = new THREE.Color(tint).multiplyScalar(0.952 + rand() * 0.074);
    for (const [, y] of [a, b, c]) {
      const haze = THREE.MathUtils.smoothstep(y, 0, 11);
      const tint = color.clone().lerp(new THREE.Color(0xa8bec5), 0.43 * (1 - haze));
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  for (const [radius, height, phase, base, peak] of [
    [54, 11.25, 1.2, 0x567689, 0x7793a5],
    [38, 7.1, 0, 0x3e6459, 0x567b70],
  ]) {
    const slices = [];
    for (let i = 0; i < 112; i++) {
      const a = (i * Math.PI * 2) / 112;
      const profile =
        1 +
        0.13 * Math.sin(5 * a + phase) +
        0.095 * Math.sin(9 * a - phase) +
        0.07 * Math.sin(17 * a + phase) +
        0.11 * (rand() - 0.5);
      const r = radius + 2.1 * Math.sin(7 * a) + rand();
      const point = (d, y, angle) => [Math.sin(angle) * d, y, Math.cos(angle) * d];
      slices.push([
        point(r - 10, -0.35, a),
        point(r - 5 + rand() * 2, height * profile * (0.42 + rand() * 0.24), a + 0.024),
        point(r, height * profile, a),
        point(r + 4, -0.35, a),
      ]);
    }
    slices.forEach((s, i) => {
      const next = slices[(i + 1) % slices.length];
      for (let j = 0; j < 3; j++) {
        facet(s[j], s[j + 1], next[j], j === 0 ? base : peak);
        facet(next[j], s[j + 1], next[j + 1], j === 0 ? base : peak);
      }
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  return new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
}

// The entrance path ends at z=11.05. Keep the junction level and the path
// perpendicular there, then wind around the trees on either side.
export function laneZ(x) {
  const bend = 1.75 * (1 - Math.cos(x * 0.19)) + 1.3 * Math.sin(x * 0.27) ** 3;
  return 12.05 + bend * THREE.MathUtils.smoothstep(Math.abs(x), 1.2, 4);
}

function lane() {
  const geo = new THREE.BufferGeometry();
  const vertices = [],
    colors = [],
    indices = [];
  for (const [left, right, tint] of [
    [-1.13, -1, 0x918676],
    [-1, 1, 0xd1bfa1],
    [1, 1.13, 0x918676],
  ]) {
    const color = new THREE.Color(tint);
    for (let i = -120; i <= 120; i++) {
      const x = i * 0.4,
        z = laneZ(x);
      const n = vertices.length / 3;
      for (const offset of [left, right]) {
        vertices.push(x, 0.018, z + offset);
        colors.push(color.r, color.g, color.b);
      }
      if (i < 120) indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function nightSky() {
  const random = seeded(4925);
  const points = [];
  const colors = [];
  for (let i = 0; i < 1250; i++) {
    const a = random() * Math.PI * 2;
    const y = random();
    const r = Math.sqrt(1 - y * y);
    points.push(63 * r * Math.cos(a), 63 * y, 63 * r * Math.sin(a));
    const brightness = 0.2 + 0.8 * random();
    colors.push(0.86 * brightness, 0.93 * brightness, brightness);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 1.6,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
}

// The garden can finish loading after the user has already changed the time.
export function syncLandscapeLighting(house) {
  const { stars, pathGlow, daylight, weather } = house;
  if (stars) {
    stars.visible = daylight < 0.3 && weather !== 'cloudy';
    stars.material.opacity = 0.8 * (1 - THREE.MathUtils.smoothstep(daylight, 0, 0.3));
  }
  if (pathGlow) {
    pathGlow.visible = daylight < 0.9;
    pathGlow.material.opacity = 0.42 * (1 - daylight) ** 2;
  }
}

export function createBackdrop(house, groundY) {
  const landscape = new THREE.Group();
  landscape.name = '山林与步道';
  landscape.position.y = groundY;
  landscape.add(mountains(seeded(6269)), lane());

  // Share one cloud mesh instead of drawing every puff separately.
  const rand = seeded(1270);
  const cloudCount = 16;
  const clouds = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial({
      color: 0xfff8ed,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
    cloudCount * 5,
  );
  const obj = new THREE.Object3D();
  for (let i = 0; i < cloudCount; i++) {
    const a = (2 * Math.PI * (i + rand() * 0.85 - 0.15)) / cloudCount;
    const r = 40 + rand() * 10,
      level = 12.1 + rand() * 2.55;
    const scale = 1 + rand() * 2.05;
    for (let j = -2; j <= 2; j++) {
      const size = scale * (1 - 0.24 * Math.abs(j)) * (0.74 + 0.56 * rand());
      obj.position.set(
        r * Math.sin(a) + j * scale * Math.cos(a),
        level + size * 0.34,
        r * Math.cos(a) - j * scale * Math.sin(a),
      );
      obj.scale.set(size * 1.52, size * (0.37 + rand() * 0.25), size);
      obj.rotation.y = a;
      obj.updateMatrix();
      clouds.setMatrixAt(i * 5 + j + 2, obj.matrix);
    }
  }
  house.stars = nightSky();
  landscape.add(clouds, house.stars);
  syncLandscapeLighting(house);
  house.scene.add(landscape);
}
