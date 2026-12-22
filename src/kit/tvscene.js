import * as THREE from 'three';
import { cityFacade } from './textures.js';

// A tiny pure-3D "sunset over the city" scene rendered into the TV screen.
// Everything is geometry + shaders; no image assets.
export function createTVScene(renderer) {
  const W = 768, H = 432;
  const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 500);
  camera.position.set(0, 2.2, 16);
  camera.lookAt(0, 1.0, -12); // tilt down: the frame fills with city + water, not sky

  const r = (() => { let s = 99; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

  // ---- sky: a warm sunset filling the frame
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 110),
    new THREE.ShaderMaterial({
      depthWrite: false, fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          float h = vUv.y;
          vec3 top = vec3(0.05, 0.02, 0.08);
          vec3 mid = vec3(0.62, 0.12, 0.14);
          vec3 hor = vec3(1.0, 0.45, 0.10);
          vec3 col = mix(hor, mid, smoothstep(0.18, 0.55, h));
          col = mix(col, top, smoothstep(0.5, 1.0, h));
          float d = length(vec2((vUv.x - 0.5) * 1.0, (vUv.y - 0.42) * 1.7));
          col += vec3(1.0, 0.45, 0.10) * exp(-d * 8.0) * 0.75;
          col += vec3(0.9, 0.2, 0.04) * exp(-d * 2.6) * 0.3;
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  );
  sky.position.set(0, 32, -70);
  scene.add(sky);

  // ---- sun + soft glow
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(4.6, 48),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.46, 0.10).multiplyScalar(1.3), toneMapped: false, fog: false })
  );
  sun.position.set(0, 8, -69);
  scene.add(sun);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv - 0.5); gl_FragColor = vec4(1.0, 0.32, 0.05, exp(-d*9.0)*0.22); }`
  }));
  glow.position.set(0, 8, -69.5);
  scene.add(glow);

  // ---- far skyline silhouettes
  const far = new THREE.Group(); scene.add(far);
  for (let layer = 0; layer < 2; layer++) {
    const z = -54 + layer * 7;
    const mat = new THREE.MeshBasicMaterial({ color: layer ? 0x2a1424 : 0x1a0e1c, fog: false });
    for (let i = 0; i < 46; i++) {
      const w = 3 + r() * 6, h = 3 + r() * 11;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), mat);
      b.position.set(-55 + i * 3.4 + r() * 2, h / 2 - 1, z + r() * 4);
      far.add(b);
      if (r() > 0.45) {
        const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(r() > 0.5 ? 0xffd080 : 0xff8050).multiplyScalar(1.8), toneMapped: false, fog: false });
        for (let k = 0; k < 12; k++) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.32), winMat);
          win.position.set(b.position.x - w * 0.4 + r() * w * 0.8, 0.4 + r() * (h - 1), z + 1.7);
          far.add(win);
        }
      }
    }
  }

  // ---- near towers (sides, leaving the centre for the sunset)
  const near = [
    [-26, -30, 7, 9, 5], [-17, -36, 6, 7, 4], [18, -32, 7, 8, 5], [26, -37, 8, 10, 5],
    [10, -42, 6, 5, 4], [-9, -43, 6, 4, 4]
  ];
  for (const [x, z, w, h, d] of near) {
    const fac = cityFacade(r() > 0.5 ? 'cool' : 'warm', Math.floor(r() * 5), 0.3);
    fac.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 5)));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: fac, color: 0x99a2b6 }));
    m.position.set(x, h / 2 - 0.5, z);
    scene.add(m);
  }

  // ---- river
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 55),
    new THREE.ShaderMaterial({
      fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          vec3 deep = vec3(0.08, 0.03, 0.05);
          vec3 glow = vec3(1.0, 0.35, 0.07);
          float streak = exp(-pow((vUv.x - 0.5) * 3.2, 2.0)) * exp(-pow((vUv.y - 0.5) * 2.6, 2.0));
          float ripple = sin(vUv.y * 150.0 + vUv.x * 20.0) * 0.5 + 0.5;
          vec3 col = deep + glow * streak * (1.5 + 0.3 * ripple);
          col += vec3(0.16, 0.04, 0.10) * (1.0 - vUv.y) * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.6, -24);
  scene.add(water);

  const render = () => {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(prev);
  };
  render();
  return { texture: target.texture, render, scene, camera, target };
}
