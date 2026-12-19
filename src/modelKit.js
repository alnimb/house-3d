import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FLOOR = 0.26;
export const walnut = 0x795037,
  charcoal = 0x304243,
  brass = 0xc09759,
  ivory = 0xfff6e5;

// Keep the base horizontal and slope only the top face along the local Z axis.
export function slopeTop(mesh, risePerMeter) {
  const { geometry } = mesh;
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > 0) position.setY(i, y + position.getZ(i) * risePerMeter);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

export function modelKit(house) {
  const root = new THREE.Group();
  root.position.y = FLOOR;
  house.scene.add(root);
  const plain = house.mat(0xffffff, { vertexColors: true });
  const oak = house.mat(0xffffff, { map: house.surface('oak') });
  const plaster = house.mat(0xffffff, { map: house.surface('plaster') });
  const glass = house.mat(0x97d4db, {
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    depthWrite: false,
  });
  const ceramic = house.mat(0xfaf9f2, { roughness: 0.24 });

  function group(x, y, z, parent = root) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function item(name, description, x, z, parent = root) {
    return house.tag(group(x, 0, z, parent), name, description);
  }
  function shape(g, geo, color, x, y, z) {
    const mesh = new THREE.Mesh(geo, color.isMaterial ? color : plain);
    if (mesh.material === plain) {
      const rgb = new THREE.Color(color);
      const colors = new THREE.BufferAttribute(
        new Float32Array(geo.attributes.position.count * 3),
        3,
      );
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b);
      geo.setAttribute('color', colors);
    }
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  }
  function box(g, color, w, h, d, x, y, z, r = 0) {
    return shape(
      g,
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d),
      color,
      x,
      y,
      z,
    );
  }
  function round(g, color, r, h, x, y, z, top = r) {
    return shape(g, new THREE.CylinderGeometry(top, r, h, 24), color, x, y, z);
  }
  function oval(g, color, rx, ry, rz, x, y, z) {
    const small = Math.min(rx, ry, rz) < 0.08;
    const geometry = new THREE.SphereGeometry(1, small ? 10 : 16, small ? 8 : 12);
    return shape(g, geometry.scale(rx, ry, rz), color, x, y, z);
  }
  // Batch fixed parts within each selectable or articulated group, keeping local pivots intact.
  function finish(g = root) {
    const batches = new Map();
    for (const child of [...g.children]) {
      if (child.isGroup) {
        finish(child);
        continue;
      }
      child.updateMatrix();
      const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
      geo.applyMatrix4(child.matrix);
      if (!batches.has(child.material)) batches.set(child.material, []);
      batches.get(child.material).push(geo);
      g.remove(child);
    }
    for (const [material, parts] of batches) {
      const mesh = new THREE.Mesh(parts.length === 1 ? parts[0] : mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = !material.transparent;
      g.add(mesh);
    }
  }
  return { root, group, item, box, round, oval, shape, oak, plaster, glass, ceramic, finish };
}
