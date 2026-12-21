import * as THREE from 'three';
import { cityFacade } from './textures.js';

// A tiny pure-3D "sunset over the city" scene rendered into the TV screen.
export function createTVScene(renderer) {
  const W = 768, H = 432;
  const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 500);
  camera.position.set(0, 2.4, 16);
  camera.lookAt(0, 2.4, -20);

  const r = (() => { let s = 99; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

  // ---- sky
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 100),
    new THREE.ShaderMaterial({
      depthWrite: false, fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          float h = vUv.y;
          vec3 top = vec3(0.02, 0.04, 0.14);
          vec3 mid = vec3(0.32, 0.08, 0.20);
          vec3 hor = vec3(0.95, 0.34, 0.07);
          vec3 col = mix(hor, mid, smoothstep(0.30, 0.58, h));
          col = mix(col, top, smoothstep(0.52, 1.0, h));
          float d = length(vec2((vUv.x - 0.38) * 1.0, (vUv.y - 0.40) * 1.6));
          col += vec3(0.9, 0.35, 0.08) * exp(-d * 9.0) * 0.45;
          col += vec3(0.8, 0.18, 0.03) * exp(-d * 3.0) * 0.22;
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  );
  sky.position.set(0, 35, -70);
  scene.add(sky);

  // ---- sun + glow
  const sun = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.52, 0.14).multiplyScalar(2.0), toneMapped: false, fog: false }));
  sun.position.set(0, 9, -44);
  scene.add(sun);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv - 0.5); gl_FragColor = vec4(1.0, 0.35, 0.06, exp(-d*9.0)*0.5); }`
  }));
  glow.position.set(0, 9, -44.5);
  scene.add(glow);

  // ---- far skyline (dark silhouettes)
  const far = new THREE.Group(); scene.add(far);
  for (let layer = 0; layer < 2; layer++) {
    const z = -56 + layer * 8;
    const mat = new THREE.MeshBasicMaterial({ color: layer ? 0x2a1424 : 0x1a0e1c, fog: false });
    for (let i = 0; i < 30; i++) {
      const w = 3 + r() * 7, h = 2 + r() * 15;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), mat);
      b.position.set(-55 + i * 3.8 + r() * 2, h / 2 - 1, z + r() * 5);
      far.add(b);
      if (r() > 0.4) {
        const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(r() > 0.5 ? 0xffc070 : 0xff7040).multiplyScalar(1.6), toneMapped: false, fog: false });
        for (let k = 0; k < 6; k++) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.35), winMat);
          win.position.set(b.position.x - w * 0.35 + r() * w * 0.7, 0.5 + r() * (h - 1), z + 1.6);
          far.add(win);
        }
      }
    }
  }

  // ---- near towers with window grids (sides, leaving the centre for the sunset)
  const near = [
    [-24, -32, 6, 16, 5], [-16, -36, 5, 11, 4], [17, -33, 6, 13, 5], [24, -38, 7, 18, 5], [10, -40, 5, 9, 4], [-8, -42, 6, 8, 4]
  ];
  for (const [x, z, w, h, d] of near) {
    const fac = cityFacade(r() > 0.5 ? 'cool' : 'warm', Math.floor(r() * 5), 0.32);
    fac.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 6)));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: fac, color: 0x7a8098 }));
    m.position.set(x, h / 2 - 1, z);
    scene.add(m);
    // rooftop light
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(r() > 0.5 ? 0xff3fa4 : 0x37e6ff).multiplyScalar(2), toneMapped: false, fog: false }));
    roof.position.set(x, h - 0.8, z);
    scene.add(roof);
  }

  // ---- river
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 55),
    new THREE.ShaderMaterial({
      fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          vec3 deep = vec3(0.015, 0.008, 0.02);
          vec3 glow = vec3(1.0, 0.32, 0.06);
          float streak = exp(-pow((vUv.x - 0.38) * 4.0, 2.0)) * exp(-pow((vUv.y - 0.42) * 3.0, 2.0));
          float ripple = sin(vUv.y * 160.0 + vUv.x * 20.0) * 0.5 + 0.5;
          vec3 col = deep + glow * streak * (0.55 + 0.2 * ripple);
          col += vec3(0.12, 0.03, 0.08) * (1.0 - vUv.y) * 0.2;
          gl_FragColor = vec4(col, 1.0);
        }`
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -1.0, -28);
  scene.add(water);

  // ---- warm haze at the horizon
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(200, 12), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  haze.position.set(0, 0.5, -50);
  scene.add(haze);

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
