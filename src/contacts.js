import * as THREE from 'three';
import { FLOOR } from './modelKit.js';

// Bake two height bands of the fixed geometry into one ground-contact texture.
// Close objects get a tighter penumbra than the underside of a chair or sofa.
export function bakeContacts(house, root) {
  // 48 px per metre keeps the contact shadow readable while cutting the
  // startup canvas work by more than half.
  const scale = 48;
  function layer() {
    const c = document.createElement('canvas');
    c.width = 12 * scale;
    c.height = 9 * scale;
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
        point.x = (point.x + 6) * scale;
        point.z = (point.z + 4.5) * scale;
      }
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        project(a, i);
        project(b, i + 1);
        project(c, i + 2);
        const y = Math.min(a.y, b.y, c.y) - FLOOR;
        if (y > 0.85 || Math.max(a.y, b.y, c.y) <= FLOOR + 0.001) continue;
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
  house.scene.updateMatrixWorld(true);
  draw(root);
  for (const obj of house.selectables) if (obj.userData.info.name.includes('OBJ')) draw(obj);
  // The floor lamp base is built separately from the architectural model.
  near.beginPath();
  near.arc((6 - 1.46) * scale, (4.5 + 1.14) * scale, 0.21 * scale, 0, 2 * Math.PI);
  near.fill();
  for (const [ctx, radius, opacity] of [
    [raised, 17, 0.31],
    [near, 13, 0.42],
    [near, 3, 0.47],
  ]) {
    result.filter = 'blur(' + radius + 'px)';
    result.globalAlpha = opacity;
    result.drawImage(ctx.canvas, 0, 0);
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 9),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(result.canvas),
      transparent: true,
      color: 0x140e18,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = FLOOR + 0.023;
  shadow.renderOrder = -2;
  house.scene.add(shadow);
}
