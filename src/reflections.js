import * as THREE from 'three';

// Cache local surroundings, while evaluating the reflection vector per pixel.
// One capture per frame at most, and no extra renders for camera movement.
export function createReflections(house, root, glass) {
  const panes = [];
  root.traverse((mesh) => {
    if (mesh.material !== glass) return;
    const target = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const camera = new THREE.CubeCamera(0.18, 60, target);
    mesh.geometry.computeBoundingBox();
    const center = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    mesh.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { localMap: { value: target.texture } },
      vertexShader: `
        varying vec3 worldNormal, worldPoint;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          worldPoint=p.xyz;
          worldNormal=mat3(modelMatrix)*normal;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader: `
        uniform samplerCube localMap;
        varying vec3 worldNormal,worldPoint;
        void main(){
          vec3 v=normalize(cameraPosition-worldPoint);
          vec3 n=normalize(worldNormal);
          float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
          vec3 reflected=textureCube(localMap,reflect(-v,n)).rgb;
          vec3 tint=vec3(0.81,0.95,1.0);
          gl_FragColor=vec4(reflected*tint+vec3(0.012,0.025,0.029),0.29+grazing*0.56);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    panes.push({ mesh, camera, center });
  });
  let refreshAfter = 0;
  let lastKey = '',
    pending = [];
  return () => {
    const key = [
      house.hour,
      house.weather,
      house.smartMode,
      house.roof.visible,
      house.secondFloor.visible,
      house.airflowOpen,
      ...house.doors.map((door) => door.open),
    ].join('/');
    if (key !== lastKey) {
      // Coalesce rapid slider edits and wait for doors and windows to settle.
      refreshAfter = lastKey ? performance.now() + 140 : 0;
      lastKey = key;
      pending = panes.slice();
    }
    if (
      !pending.length ||
      performance.now() < refreshAfter ||
      house.windowProgress !== Number(house.airflowOpen) ||
      house.doors.some((door) => door.progress !== Number(door.open) && !door.blocked)
    )
      return;
    const pane = pending.pop();
    if (!pane) return;
    pane.camera.position.copy(pane.center);
    pane.mesh.localToWorld(pane.camera.position);
    // Exclude the moving resident, overlay graphics and the glass itself.
    const hidden = [
      ...panes.map((p) => p.mesh),
      house.resident?.model,
      house.route,
      house.climateView?.layer,
      house.airDots,
      house.freshDots,
      house.energyDots,
      house.gridDots,
      house.batteryDots,
      house.gasCloud,
      house.leakRing,
    ].filter((obj) => obj?.visible);
    for (const obj of hidden) obj.visible = false;
    const dirty = house.renderer.shadowMap.needsUpdate;
    try {
      pane.camera.update(house.renderer, house.scene);
    } finally {
      for (const obj of hidden) obj.visible = true;
      house.renderer.shadowMap.needsUpdate = dirty;
    }
  };
}
