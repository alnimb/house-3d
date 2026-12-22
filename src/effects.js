import * as THREE from 'three';
import { createEvacuationRoute } from './safety.js';

export function createEffects(house) {
  createGasCloud(house);
  house.route = createEvacuationRoute();
  house.scene.add(house.route);
  createEnergyFlow(house);
  createAirFlow(house);
}

function createGasCloud(house) {
  house.gasCloud = house.sphere(0.56, 0xff5544, 3.45, 1.55, -3.93, {
    transparent: true,
    opacity: 0.18,
    emissive: 0xf07237,
    emissiveIntensity: 0.4,
    depthWrite: false,
  });
  house.gasCloud.castShadow = false;
  house.leakRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.44, 48),
    new THREE.MeshBasicMaterial({ color: 0xef3026, side: THREE.DoubleSide, toneMapped: false }),
  );
  house.leakRing.rotation.x = -Math.PI / 2;
  house.leakRing.position.set(3.45, 1.28, -3.98);
  house.scene.add(house.leakRing);
}

function flowDots(house, count, radius, color, options) {
  const dots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(radius, 10, 8),
    house.mat(color, options),
    count,
  );
  dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Positions change along the curve, so an initial bounding sphere would become stale.
  dots.frustumCulled = false;
  dots.visible = false;
  house.scene.add(dots);
  return dots;
}

function createEnergyFlow(house) {
  house.batteryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.2, 1.13, -3.85),
    new THREE.Vector3(5.5, 1.0, -4.7),
    new THREE.Vector3(5.5, 1.35, -6.68),
    new THREE.Vector3(5.85, 1.05, -6.55),
    new THREE.Vector3(6.3, 0.88, -6.1),
  ]);
  house.chargeCurve = new THREE.CatmullRomCurve3(house.batteryCurve.points.slice(2));
  house.gridCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.9, 0.32, -4.94),
    new THREE.Vector3(6.5, 1.3, -4.94),
    new THREE.Vector3(5.5, 1.0, -4.7),
    new THREE.Vector3(4.2, 1.13, -3.85),
  ]);
  house.batteryDots = flowDots(house, 6, 0.064, 0x38faae, {
    emissive: 0x00ba70,
    emissiveIntensity: 1,
  });
  house.gridDots = flowDots(house, 11, 0.075, 0x459ffc, {
    emissive: 0x2489fc,
    emissiveIntensity: 1.1,
  });
  house.energyCurve = new THREE.CatmullRomCurve3([
    house.panels[1].localToWorld(new THREE.Vector3(0, 0.16, 0)),
    house.panels[2].localToWorld(new THREE.Vector3(0, 0.16, -0.55)),
    new THREE.Vector3(5.5, 2.55, -6.89),
    new THREE.Vector3(5.5, 1.75, -6.85),
    new THREE.Vector3(5.5, 1.0, -4.7),
    new THREE.Vector3(4.2, 1.13, -3.85),
  ]);
  const energyLine = new THREE.Mesh(
    new THREE.TubeGeometry(house.energyCurve, 48, 0.025, 7, false),
    house.mat(0xf0bd58, { emissive: 0xe7a737, emissiveIntensity: 0.9 }),
  );
  house.scene.add(energyLine);
  house.energyLine = energyLine;
  house.energyDots = flowDots(house, 9, 0.075, 0xffdf77, {
    emissive: 0xffb940,
    emissiveIntensity: 1.4,
  });
  energyLine.castShadow = false;
}

function createAirFlow(house) {
  house.freshCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.23, 2.39, -4.17),
    new THREE.Vector3(0.25, 2.1, -2.1),
    new THREE.Vector3(0.86, 1.6, -0.68),
    new THREE.Vector3(1.8, 1.5, -0.6),
    new THREE.Vector3(3.4, 1.38, -1.9),
  ]);
  house.freshDots = flowDots(house, 18, 0.073, 0x33fec4, {
    emissive: 0x00cf9a,
    emissiveIntensity: 1.3,
  });
  house.airCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.55, 1.5, 3.82),
    new THREE.Vector3(-6, 1.5, 3.27),
    new THREE.Vector3(-3.4, 1.4, 2.26),
    new THREE.Vector3(-0.8, 1.35, 1.5),
    new THREE.Vector3(1.46, 1.38, -0.56),
    new THREE.Vector3(2.26, 1.43, -0.66),
    new THREE.Vector3(3.8, 1.66, -5.04),
  ]);
  house.airDots = flowDots(house, 13, 0.055, 0x5dbac5, {
    transparent: true,
    opacity: 0,
    emissive: 0x27a1ad,
    emissiveIntensity: 0.5,
  });
}

const translation = new THREE.Matrix4();
const point = new THREE.Vector3();
function moveDots(dots, curve, phase) {
  if (!dots.visible) return;
  for (let i = 0; i < dots.count; i++) {
    curve.getPoint((((phase + i / dots.count) % 1) + 1) % 1, point);
    dots.setMatrixAt(i, translation.setPosition(point));
  }
  dots.instanceMatrix.needsUpdate = true;
}

export function updateEffects(house, elapsed) {
  if (house.bathVentActive && house.bathVentFan) house.bathVentFan.rotation.z = elapsed * 4.2;
  if (house.gasActive) {
    const pulse = Math.sin(elapsed * 4);
    house.gasCloud.scale.setScalar(1 + pulse * 0.13);
    house.leakRing.scale.setScalar(1 + pulse * 0.18);
    house.alarm.material.emissiveIntensity = 1 + pulse * 0.6;
    if (house.route.visible) house.route.material.map.offset.y = (elapsed * 1.5) % 1;
  }

  moveDots(house.energyDots, house.energyCurve, elapsed * (0.11 + house.energyPower * 0.025));
  moveDots(
    house.batteryDots,
    house.energy?.charge > 0 ? house.chargeCurve : house.batteryCurve,
    elapsed * (house.energy?.discharge > 0 ? -0.45 : 0.45),
  );
  moveDots(house.gridDots, house.gridCurve, elapsed * 0.25);
  moveDots(house.airDots, house.airCurve, elapsed * 0.13);
  moveDots(house.freshDots, house.freshCurve, elapsed * 0.25);
}
