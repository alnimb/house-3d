import * as THREE from 'three';
import { FLOOR } from './modelKit.js';

export function buildCharacters(house) {
  // A small human resident for scale and scene context. Replace it with a
  // licensed realistic human model before the final character assessment.
  const person = new THREE.Group();
  const mesh = (geometry, color, x, y, z) => {
    const part = new THREE.Mesh(geometry, house.mat(color));
    part.position.set(x, y, z);
    part.castShadow = true;
    person.add(part);
    return part;
  };
  const skin = 0xc39370,
    shirt = 0xb2bca7,
    pants = 0x566f72,
    hair = 0x403b36;
  mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.55, 16), shirt, 0, 1.15, 0);
  mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 12), skin, 0, 1.47, 0);
  mesh(new THREE.SphereGeometry(0.15, 18, 14), skin, 0, 1.61, 0);
  const hairCap = mesh(
    new THREE.SphereGeometry(0.151, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    hair,
    0,
    1.65,
    0,
  );
  hairCap.scale.y = 0.72;
  for (const side of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.068, 0.42, 4, 10), shirt, side * 0.25, 1.13, 0);
    arm.rotation.z = side * 0.12;
    mesh(new THREE.SphereGeometry(0.068, 12, 10), skin, side * 0.28, 0.87, 0);
    const leg = mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 10), pants, side * 0.11, 0.48, 0);
    leg.rotation.z = side * 0.025;
    mesh(new THREE.BoxGeometry(0.18, 0.1, 0.28), 0x514b41, side * 0.11, 0.09, 0.08);
  }
  person.position.set(0.8, FLOOR - 0.04, 2.38);
  person.rotation.y = -0.25;
  house.scene.add(person);
  house.walk.addObstacle(person);
  house.tag(
    person,
    '居民示意人物',
    '用于展示人与住宅的尺度关系；最终人物模型可替换为更真实的角色资产。',
  );
}
