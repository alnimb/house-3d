import { interiorLighting } from './interiorLighting.js';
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
  const illuminate = interiorLighting(house);
  const mirror = (house.mirror = house.mat(0xb3c6c8, { roughness: 0.15 }));
  const shade = new THREE.MeshBasicMaterial({
    map: house.surface('contact'),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    color: 0x1a1010,
  });
  function shadow(g, x, y, z, w, d) {
    shape(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), shade, x, y + 0.001, z);
  }
  const plain = house.mat(0xffffff, { vertexColors: true });
  const veneer = house.surface('oak');
  const oak = house.mat(0xffffff, {
    map: veneer,
    bumpMap: veneer,
    bumpScale: 0.006,
    roughness: 0.42,
  });
  const lime = house.surface('plaster');
  const plaster = house.mat(0xffffff, {
    map: lime,
    bumpMap: lime,
    bumpScale: 0.012,
    roughness: 0.94,
  });
  const wood = house.surface('floor');
  const floorboards = house.mat(0xffffff, {
    map: wood,
    bumpMap: wood,
    bumpScale: 0.014,
    roughness: 0.5,
  });
  const weave = house.surface('weave');
  const fabrics = new Map();
  function cloth(color) {
    if (!fabrics.has(color))
      fabrics.set(
        color,
        house.mat(color, { map: weave, bumpMap: weave, bumpScale: 0.014, roughness: 0.99 }),
      );
    return fabrics.get(color);
  }
  const glass = house.mat(0x97d4db, {
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    depthWrite: false,
  });
  const display = new THREE.MeshBasicMaterial({ map: house.surface('desktop'), toneMapped: false });
  const artwork = house.mat(0xffffff, { map: house.surface('print') });
  const tvImage = new THREE.MeshBasicMaterial({
    map: artwork.map,
    toneMapped: false,
    color: 0xdfedee,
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
    // Project from architectural coordinates to keep a consistent scale at wall joints.
    if (
      color === oak ||
      color === plaster ||
      color === floorboards ||
      mesh.material.map === weave
    ) {
      const { position: p, normal: n, uv } = geo.attributes;
      const period =
        color === floorboards ? 2.4 : color === oak ? 1.52 : color === plaster ? 1.65 : 0.48;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i) + x + g.position.x,
          py = p.getY(i) + y,
          pz = p.getZ(i) + z + g.position.z;
        if (color === oak && Math.abs(n.getY(i)) < 0.7) {
          uv.setXY(i, py / period, (Math.abs(n.getX(i)) > 0.7 ? pz : px) / period);
          continue;
        }
        uv.setXY(
          i,
          (Math.abs(n.getX(i)) > 0.7 ? pz : px) / period,
          (Math.abs(n.getY(i)) > 0.7 ? -pz : py) / period,
        );
      }
    }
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
      illuminate(material);
      const mesh = new THREE.Mesh(parts.length === 1 ? parts[0] : mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = !material.transparent;
      g.add(mesh);
    }
  }
  return {
    root,
    display,
    artwork,
    tvImage,
    mirror,
    shadow,
    group,
    item,
    box,
    round,
    oval,
    shape,
    oak,
    plaster,
    glass,
    ceramic,
    finish,
    cloth,
    floorboards,
  };
}
