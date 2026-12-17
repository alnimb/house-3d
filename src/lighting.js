import * as THREE from 'three';

export function createLighting(house) {
  const { renderer } = house;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const ambient = new THREE.HemisphereLight(0xf4f9ff, 0x9daf91, 1.1);
  house.scene.add(ambient);
  house.ambient = ambient;

  const sun = new THREE.DirectionalLight(0xffefd4, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.normalBias = 0.035;
  house.scene.add(sun);
  house.sun = sun;
}

export function updateSunHour(house, hour) {
  const t = Math.max(0, Math.min(1, (hour - 6) / 12));
  const elevation = Math.max(0.15, Math.sin(t * Math.PI));
  house.sun.position.set((t - 0.5) * 24, 4 + elevation * 14, 8 - elevation * 10);
  house.sun.intensity = 0.65 + elevation * 1.55;
  house.ambient.intensity = 0.62 + elevation * 0.48;
}
