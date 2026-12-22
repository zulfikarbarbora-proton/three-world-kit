import * as THREE from 'three';

// A small hand-built environment scene -> PMREM -> scene.environment.
// Gives PBR materials colored reflections/IBL without shipping an HDR file.
export function installEnvironment(renderer, scene, { intensity = 0.45 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05060c);
  const panel = (color, strength, w, h, x, y, z, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };
  panel(0xff2f9e, 4.0, 8, 2, 0, 4, -6);                 // magenta ceiling strip
  panel(0x35d8ff, 3.0, 10, 5, -6, 1, -2, Math.PI / 2);   // cyan window
  panel(0xffb070, 2.2, 3, 2, 5, 2, 2, -Math.PI / 2);     // warm lamp
  panel(0x2244aa, 1.2, 30, 30, 0, -6, 0, 0, Math.PI / 2); // blue floor
  panel(0x37e6ff, 2.0, 30, 3, 0, -1, -12);                // cyan horizon band
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = intensity;
  return envRT.texture;
}

// bakeRoomEnvironment — capture the *actual lit room* into a cubemap and PMREM it,
// then use it as scene.environment. This is the cheapest real "GI" for a static
// scene: the magenta LED wash, cyan city light and warm lamp spill bleed into every
// PBR material (and the glossy floor reflects the room instead of a studio env).
//
//   const baked = bakeRoomEnvironment(renderer, scene, { position: [0, 1.4, 0.3] });
//   scene.environment = baked.texture; scene.environmentIntensity = 1;
//
// One-time cost (6 cubemap faces + PMREM). Re-bake only when lighting/geometry
// changes. `far` must include the emissive geometry you want in the IBL.
export function bakeRoomEnvironment(renderer, scene, {
  position = [0, 1.4, 0.3], resolution = 128, far = 500, intensity = 1
} = {}) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(resolution, {
    type: THREE.HalfFloatType, generateMipmaps: false
  });
  const cam = new THREE.CubeCamera(0.1, far, cubeRT);
  cam.position.set(position[0], position[1], position[2]);
  scene.add(cam);
  const prevEnv = scene.environment;
  cam.update(renderer, scene);
  scene.remove(cam);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromCubemap(cubeRT.texture);
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = intensity;
  return {
    texture: envRT.texture, cubemap: cubeRT.texture, previous: prevEnv,
    dispose() { envRT.dispose(); cubeRT.dispose(); }
  };
}
