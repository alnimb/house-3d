import * as THREE from 'three';
import { syncLandscapeLighting } from './landscape.js';
import { paintSky } from './environment.js';

export function createLighting(house) {
  const { renderer } = house;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const ambient = new THREE.HemisphereLight(0xf4f9ff, 0x9daf91, 1.1);
  house.scene.add(ambient);
  house.ambient = ambient;

  const sun = new THREE.DirectionalLight(0xffefd4, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 1,
    far: 55,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00012;
  house.scene.add(sun);
  house.sun = sun;
}

export function finishLighting(house) {
  // Local fill in the dining area and bathroom. Keep only one shadow-casting light.
  house.diningLight = new THREE.PointLight(0xffcb8d, 0, 4.1, 2);
  house.diningLight.position.set(0.22, 2.58, -2.34);
  house.bathLight = new THREE.PointLight(0xffe3bc, 0, 3.8, 2);
  house.bathLight.position.set(3.65, 2.54, 2.34);
  house.porchLight = new THREE.PointLight(0xffc080, 0, 3.65, 2);
  house.porchLight.position.set(0, 2.33, 5.16);
  house.scene.add(house.diningLight, house.bathLight, house.porchLight);
  house.livingLight.color.setHex(0xffc286);
  house.bedroomLight.color.setHex(0xffb875);
  house.kitchenLight.color.setHex(0xffdfb6);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.24, 0.6],
    [0.44, 0.15],
    [1, 0],
  ])
    glow.addColorStop(r, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  house.haloMap = map;
  house.halos = house.lightFixtures.map((lamp, i) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: 0xffab4a,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        transparent: true,
      }),
    );
    sprite.position.copy(lamp.position);
    sprite.scale.setScalar(i === 0 ? 1.55 : 0.84);
    house.scene.add(sprite);
    return sprite;
  });
}

export function updateLamps(house) {
  const home = house.smartMode === 'home';
  const movie = house.smartMode === 'movie';
  const dim = 1 - house.daylight;
  house.pathLamps.emissiveIntensity = 0.06 + dim * 2.6;
  const upper = house.upperPower ?? (home ? 1 : movie ? 0.33 : 0);
  house.indirect?.set(
    house.daylight,
    upper * (0.16 + 1.35 * dim),
    (home ? 1 : movie ? 0.16 : 0) * (0.07 + 1.12 * dim),
  );
  house.secondFloorLight.intensity = house.secondFloor.visible ? upper * (0.6 + 10 * dim) : 0;
  house.upperLamp.emissiveIntensity = upper * (0.15 + 2.1 * dim);
  house.upperGlass.emissive.setHex(0xffaa54);
  house.upperGlass.emissiveIntensity = 0.58 * upper * dim * dim;
  house.trimLamp.emissiveIntensity = 3.8 * dim * dim;
  house.wallWash.opacity = 0.88 * dim * dim;
  house.wallWash.visible = dim > 0.1;
  house.porchLight.intensity = 6.2 * dim * dim;
  house.livingLight.intensity = home ? 0.82 + 4.3 * dim : movie ? 0.65 + 0.58 * dim : 0;
  house.bedroomLight.intensity = home ? 0.52 + 2.8 * dim : movie ? 0.16 + 0.25 * dim : 0;
  house.kitchenLight.intensity = home ? 0.55 + 4.9 * dim : 0;
  house.diningLight.intensity = home ? 0.35 + 5.6 * dim : 0;
  house.bathLight.intensity = home ? 0.2 + 3.3 * dim : 0;
  for (const [i, lamp] of house.lightFixtures.entries()) {
    const power = home ? 1.45 + dim * 1.8 : movie ? (i === 0 ? 0.83 : 0.25) : 0;
    lamp.material.emissiveIntensity = power;
    house.halos[i].material.opacity = power * 0.16;
    house.halos[i].visible = power > 0;
  }
}

export function updateSunHour(house, hour, weather) {
  const { sun, ambient, scene } = house;
  const cloud = weather === 'cloudy';
  const t = THREE.MathUtils.clamp((hour - 6) / 12, 0, 1);
  const height = Math.sin(Math.PI * t);
  const day =
    THREE.MathUtils.smoothstep(hour, 5, 8) * (1 - THREE.MathUtils.smoothstep(hour, 16, 19));
  const high = THREE.MathUtils.smoothstep(height, 0.05, 0.85);
  const twilight = 4 * day * (1 - day);
  house.daylight = day * (cloud ? 0.74 : 1);
  house.renderer.shadowMap.needsUpdate = true;
  // Keep the sun outside the entire shadow volume, even near the horizon.
  sun.position.set(-Math.cos(Math.PI * t), 0.14 + 1.28 * height, 0.35 - 0.88 * t).setLength(28);
  if (!day) sun.position.set(-14, 21, -11);
  sun.color
    .setHex(0xff9856)
    .lerp(new THREE.Color(0xffedd3), high)
    .lerp(new THREE.Color(0x94bbff), day === 0 ? 1 : 0);
  sun.intensity = day * (cloud ? 0.52 : 2.25 + 0.45 * high) + (1 - day) * 0.46;
  ambient.color.setHex(0x779de8).lerp(new THREE.Color(0xd2e5ff), day);
  ambient.groundColor.setHex(0x655574).lerp(new THREE.Color(0xdcc4a9), day);
  ambient.intensity = 0.56 + day * (cloud ? 1.03 : 0.52);
  const zenith = new THREE.Color(0x071534)
    .lerp(new THREE.Color(cloud ? 0xabbacc : 0x508fd0), day)
    .lerp(new THREE.Color(0x716494), twilight * 0.62);
  scene.fog.color
    .setHex(0x1b3052)
    .lerp(new THREE.Color(0xc6e1f0), day)
    .lerp(new THREE.Color(0xffad6b), twilight * 0.9);
  paintSky(scene.background, zenith.getStyle(), scene.fog.color.getStyle());
  if (house.scene.fog) {
    house.scene.fog.near = day ? 29 : 22;
    house.scene.fog.far = day ? 92 : 78;
  }
  house.renderer.toneMappingExposure = 1.17 - 0.09 * day;
  syncLandscapeLighting(house);
  updateLamps(house);
}
