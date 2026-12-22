import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

export function createPost(renderer, scene, camera, opts = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // screen-space ambient occlusion: contact shadows / depth in the room
  let ssao = null;
  if (opts.ssao !== false) {
    // ssaoScale < 1 renders the AO at lower resolution (upscaled by sampling):
    // a big win on mobile/integrated GPUs at almost no visible cost in a still.
    const sc = Math.max(0.25, Math.min(1, opts.ssaoScale ?? 1));
    if ((opts.ao ?? 'ssao') === 'gtao') {
      // ground-truth AO: broader, more stable contact shadows than SSAO
      ssao = new GTAOPass(scene, camera, Math.round(size.x * sc), Math.round(size.y * sc));
      if (sc !== 1) {
        const orig = ssao.setSize.bind(ssao);
        ssao.setSize = (w, h) => orig(Math.round(w * sc), Math.round(h * sc));
      }
      ssao.output = GTAOPass.OUTPUT.Default;
      ssao.blendIntensity = opts.aoStrength ?? 1;
    } else {
      ssao = new SSAOPass(scene, camera, Math.round(size.x * sc), Math.round(size.y * sc), opts.aoRadius ?? 8);
      if (sc !== 1) {
        const orig = ssao.setSize.bind(ssao);
        ssao.setSize = (w, h) => orig(Math.round(w * sc), Math.round(h * sc));
      }
      // room-scale AO: the default 2 mm/8 cm range only darkens tight contacts
      ssao.kernelRadius = opts.aoRadius ?? 8;
      ssao.minDistance = opts.aoMin ?? 0.001;
      ssao.maxDistance = opts.aoMax ?? 0.35;
    }
    composer.addPass(ssao);
  }

  const bloom = opts.bloom === false ? null : new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.62, 0.62, 0.8);
  if (bloom) composer.addPass(bloom);

  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uBarrel: { value: opts.barrel ?? 0.13 },
      uVignette: { value: 0.34 },
      uAberration: { value: 0.0035 },
      uSat: { value: 1.1 },
      uContrast: { value: 1.05 },
      uLift: { value: new THREE.Vector3(0.022, 0.028, 0.05) },
      uTint: { value: new THREE.Vector3(0.02, 0.0, 0.012) },
      uSharpen: { value: opts.sharpen ?? 0.18 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uBarrel, uVignette, uAberration, uSat, uContrast, uSharpen;
      uniform vec3 uLift, uTint;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = vUv - 0.5;
        float r2 = dot(p, p);
        vec2 uvR = 0.5 + p * (1.0 - (uBarrel + uAberration) * r2);
        vec2 uvG = 0.5 + p * (1.0 - uBarrel * r2);
        vec2 uvB = 0.5 + p * (1.0 - (uBarrel - uAberration) * r2);
        vec3 col;
        col.r = texture2D(tDiffuse, uvR).r;
        col.g = texture2D(tDiffuse, uvG).g;
        col.b = texture2D(tDiffuse, uvB).b;

        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col += uLift * (1.0 - smoothstep(0.0, 0.4, luma));
        col += uTint * smoothstep(0.4, 1.0, luma);
        col = (col - 0.5) * uContrast + 0.5;
        col = mix(vec3(luma), col, uSat);

        float vig = smoothstep(0.92, 0.2, length(p) * 1.25);
        col *= mix(1.0, vig, uVignette);

        // unsharp mask for a crisper, less software-flat look
        vec2 px = vec2(1.0 / 1024.0, 1.0 / 768.0);
        vec3 blur = (texture2D(tDiffuse, uvG + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uvG - vec2(px.x, 0.0)).rgb +
                     texture2D(tDiffuse, uvG + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uvG - vec2(0.0, px.y)).rgb) * 0.25;
        col += (col - blur) * uSharpen;
        col += (hash(vUv * 1024.0) - 0.5) * 0.012;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  });
  composer.addPass(grade);

  const output = new OutputPass();
  composer.addPass(output);

  return { composer, bloom, grade, output, renderPass, ssao };
}
