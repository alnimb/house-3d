import * as THREE from 'three';

export function createEffects(house) {
  createGasCloud(house);
  createEnergyFlow(house);
  createAirFlow(house);
}

function createGasCloud(house) {
  house.gasCloud = house.sphere(0.56, 0xf0a775, 3.45, 1.35, -3.08, {
    transparent: true,
    opacity: 0.18,
    emissive: 0xf07237,
    emissiveIntensity: 0.4,
    depthWrite: false,
  });
  house.gasCloud.castShadow = false;
}

function createEnergyFlow(house) {
  house.energyDots = [];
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
  for (let i = 0; i < 9; i++) {
    const dot = house.sphere(0.075, 0xffdf77, 0, 0, 0, {
      emissive: 0xffb940,
      emissiveIntensity: 1.4,
    });
    dot.castShadow = false;
    house.energyDots.push(dot);
  }
}

function createAirFlow(house) {
  house.airDots = [];
  house.airCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.55, 1.5, 3.82),
    new THREE.Vector3(-6, 1.5, 3.27),
    new THREE.Vector3(-3.4, 1.4, 2.26),
    new THREE.Vector3(-0.8, 1.35, 1.5),
    new THREE.Vector3(1.46, 1.38, -0.56),
    new THREE.Vector3(2.26, 1.43, -0.66),
    new THREE.Vector3(3.8, 1.66, -5.04),
  ]);
  for (let i = 0; i < 13; i++) {
    const dot = house.sphere(0.055, 0x5dbac5, 0, 0, 0, {
      transparent: true,
      opacity: 0,
      emissive: 0x27a1ad,
      emissiveIntensity: 0.5,
    });
    dot.castShadow = false;
    dot.visible = false;
    house.airDots.push(dot);
  }
}

export function updateEffects(house, elapsed) {
  if (house.gasActive) house.gasCloud.scale.setScalar(1 + Math.sin(elapsed * 3) * 0.13);

  if (house.energyPower > 0.05)
    for (const [index, dot] of house.energyDots.entries()) {
      const t =
        (elapsed * (0.11 + house.energyPower * 0.025) + index / house.energyDots.length) % 1;
      dot.position.copy(house.energyCurve.getPoint(t));
    }

  if (house.windowProgress > 0)
    for (const [index, dot] of house.airDots.entries()) {
      const t = (elapsed * 0.13 + index / house.airDots.length) % 1;
      house.airCurve.getPoint(t, dot.position);
    }
}
