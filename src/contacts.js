import * as THREE from 'three';
import { FLOOR_Y, stair } from './layout.js';
import { FLOOR } from './modelKit.js';

// Bake two height bands of the fixed geometry into one ground-contact texture.
// Close objects get a tighter penumbra than the underside of a chair or sofa.
export function bakeContacts(house, root) {
  house.scene.updateMatrixWorld(true);
  bakeLayer(house, [root], FLOOR, 12, 9, house.scene);
  bakeLayer(house, house.upperContacts, FLOOR_Y, 13.14, 9.94, house.secondFloor);
}
function bakeLayer(house, roots, floor, width, depth, parent) {
  // 48 px per metre keeps the contact shadow readable while cutting the
  // startup canvas work by more than half.
  const scale = 48;
  function layer() {
    const c = document.createElement('canvas');
    c.width = Math.round(width * scale);
    c.height = Math.round(depth * scale);
    return c.getContext('2d');
  }
  const near = layer(),
    raised = layer(),
    result = layer();
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  const moving = new Set([house.upperWalls, ...house.doors.map((d) => d.hinge)]);
  function draw(mesh) {
    if (moving.has(mesh) || mesh.userData.info?.name === '客厅地毯') return;
    if (mesh.isMesh && !mesh.material.transparent) {
      const {
        index,
        attributes: { position },
      } = mesh.geometry;
      function project(point, i) {
        point
          .fromBufferAttribute(position, index ? index.getX(i) : i)
          .applyMatrix4(mesh.matrixWorld);
        point.x = (point.x + width / 2) * scale;
        point.z = (point.z + depth / 2) * scale;
      }
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        project(a, i);
        project(b, i + 1);
        project(c, i + 2);
        const y = Math.min(a.y, b.y, c.y) - floor;
        if (y > 0.85 || Math.max(a.y, b.y, c.y) <= floor + 0.001) continue;
        const ctx = y < 0.09 ? near : raised;
        ctx.beginPath();
        ctx.moveTo(a.x, a.z);
        ctx.lineTo(b.x, b.z);
        ctx.lineTo(c.x, c.z);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (const child of mesh.children) draw(child);
  }
  for (const object of roots) draw(object);
  if (floor === FLOOR) {
    for (const obj of house.selectables) if (obj.userData.info.name.includes('OBJ')) draw(obj);
    // The floor lamp base is built separately from the architectural model.
    near.beginPath();
    near.arc((6 - 1.46) * scale, (4.5 + 1.14) * scale, 0.21 * scale, 0, 2 * Math.PI);
    near.fill();
  }
  for (const [ctx, radius, opacity] of [
    [raised, 17, 0.31],
    [near, 9, 0.49],
    [near, 2, 0.61],
  ]) {
    result.filter = 'blur(' + radius + 'px)';
    result.globalAlpha = opacity;
    result.drawImage(ctx.canvas, 0, 0);
  }
  if (floor === FLOOR_Y) {
    result.clearRect(
      (stair.top + width / 2) * scale,
      (stair.z - stair.half + depth / 2) * scale,
      (stair.foot - stair.top) * scale,
      2 * stair.half * scale,
    );
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(result.canvas),
      transparent: true,
      color: 0x140e18,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = (floor === FLOOR ? FLOOR : 0) + 0.023;
  shadow.renderOrder = -2;
  if (house.cutPlane) shadow.material.clippingPlanes = [house.cutPlane];
  parent.add(shadow);
}
