import * as THREE from 'three';

// Cache local surroundings, while evaluating the reflection vector per pixel.
// One capture per frame at most, and no extra renders for camera movement.
export function createReflections(house, root, glass) {
  const panes = [];
  const target = () =>
    new THREE.WebGLCubeRenderTarget(96, { generateMipmaps: false, minFilter: THREE.LinearFilter });
  function collect(mesh) {
    if (!mesh.isMesh) return;
    const mirror = mesh.material === house.mirror;
    if (!mirror && mesh.material !== glass) return;
    mesh.geometry.computeBoundingBox();
    const center = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    mesh.material = new THREE.ShaderMaterial({
      transparent: !mirror,
      depthWrite: mirror,
      clipping: true,
      uniforms: { isMirror: { value: mirror }, localMap: { value: house.scene.background } },
      vertexShader: `
        #include <clipping_planes_pars_vertex>
 varying vec3 worldNormal, worldPoint;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          worldPoint=p.xyz;
          worldNormal=mat3(modelMatrix)*normal;
          vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition;
 #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        #include <clipping_planes_pars_fragment>
 uniform bool isMirror;
 uniform samplerCube localMap;
        varying vec3 worldNormal,worldPoint;
        void main(){
          #include <clipping_planes_fragment>
 vec3 v=normalize(cameraPosition-worldPoint);
          vec3 n=normalize(worldNormal);
          float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
          vec3 reflected=textureCube(localMap,reflect(-v,n)).rgb;
          vec3 tint=vec3(0.81,0.95,1.0);
          gl_FragColor=vec4(reflected*tint+vec3(0.012,0.025,0.029),0.29+grazing*0.56);
          if(isMirror)gl_FragColor=vec4(reflected*.76+vec3(.04,.061,.067),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    panes.push({ mesh, target: target(), center });
  }
  root.traverse(collect);
  house.secondFloor.traverse(collect);
  // One shared staging target: only publish a cube once all six faces agree.
  // Panes keep their previous map (or the sky on first load) during movement.
  let staging = target();
  const camera = new THREE.CubeCamera(0.18, 60, staging);
  camera.coordinateSystem = house.renderer.coordinateSystem;
  camera.updateCoordinateSystem();
  let next = 0,
    face = 0,
    lastKey = '';
  const { renderer, scene } = house;
  const surroundings = new THREE.Scene();
  surroundings.background = scene.background;
  surroundings.fog = scene.fog;
  const copies = new WeakMap();
  const simple = new WeakMap();
  // Snapshot just the opaque geometry. Share its geometry buffers, omit the
  // animated character, overlays and lights, and never mutate the main scene.
  function snapshot() {
    surroundings.clear();
    scene.updateMatrixWorld(true);
    scene.traverseVisible((mesh) => {
      if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.material.transparent || !mesh.material.color)
        return;
      const mat = mesh.material;
      let proxy = simple.get(mat);
      if (!proxy) {
        proxy = new THREE.MeshBasicMaterial({
          map: mat.map,
          vertexColors: mat.vertexColors,
          side: mat.side,
        });
        simple.set(mat, proxy);
      }
      proxy.color
        .copy(mat.color)
        .multiply(house.ambient.color)
        .multiplyScalar(0.25 + 0.55 * house.daylight);
      let copy = copies.get(mesh);
      if (!copy) {
        copy = mesh.isInstancedMesh ? mesh.clone(false) : new THREE.Mesh(mesh.geometry, proxy);
        copy.material = proxy;
        copy.matrixAutoUpdate = false;
        copies.set(mesh, copy);
      }
      copy.matrix.copy(mesh.matrixWorld);
      surroundings.add(copy);
    });
  }
  let ready = false;
  snapshot();
  const initial = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(staging, 0);
    renderer.compileAsync(surroundings, camera.children[0]).then(() => {
      ready = true;
    });
  } finally {
    renderer.setRenderTarget(initial);
  }
  return () => {
    if (!ready) return;
    if (
      house.windowProgress !== Number(house.airflowOpen) ||
      house.doors.some((d) => d.progress !== Number(d.open) && !d.blocked)
    )
      return;
    const key = [
      house.hour,
      house.weather,
      house.smartMode,
      house.upperPower,
      house.upperClosed,
      house.roof.visible,
      house.secondFloor.visible,
      house.windowProgress,
      ...house.doors.map((d) => d.progress),
    ].join('/');
    if (key !== lastKey) {
      lastKey = key;
      next = face = 0;
      snapshot();
    }
    const pane = panes[next];
    if (!pane) return;
    if (!face) {
      camera.position.copy(pane.center);
      pane.mesh.localToWorld(camera.position);
      camera.updateMatrixWorld();
    }
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(staging, face);
      renderer.render(surroundings, camera.children[face]);
    } finally {
      renderer.setRenderTarget(previous);
    }
    if (++face === 6) {
      pane.mesh.material.uniforms.localMap.value = staging.texture;
      [staging, pane.target] = [pane.target, staging];
      face = 0;
      next++;
    }
  };
}
