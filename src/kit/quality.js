import * as THREE from 'three';

// Motion-aware quality director ("fast while moving, settle when still").
//
// Static scenes do not need a continuous render loop: while the camera moves we
// render the cheapest possible pass (no post, lower DPR); once the camera has been
// still for `settleMs` we render one full-quality frame (SSAO/bloom/grade, high
// DPR) and stop. This is the single biggest win for three.js interiors: post
// processing can be 20-50x the cost of the scene itself.
//
// Notes
// - Keep lights and shadowMap constant between tiers: changing light counts or
//   shadowMap.enabled recompiles every material program (seconds, even on a GPU).
// - `renderer.shadowMap.autoUpdate = false` (set by the caller) renders the shadow
//   maps once for a static scene; the maps are still sampled in every frame.
// - Toggling SSAOPass/UnrealBloomPass .enabled is cheap (no recompiles).
export function createQualityDirector({
  renderer, scene, camera, post = null, controls = null,
  enabled = true, motionDpr = 0.75, stillDpr = null, settleMs = 220,
  onState = null
} = {}) {
  const maxDpr = stillDpr ?? Math.min(window.devicePixelRatio || 1, 2);
  let cssW = renderer.domElement.clientWidth || window.innerWidth;
  let cssH = renderer.domElement.clientHeight || window.innerHeight;
  let state = 'still';
  let raf = 0;
  let running = false;
  let lastMotion = 0;

  const dpr = () => renderer.getPixelRatio();

  function setState(s) {
    if (state === s) return;
    state = s;
    if (onState) onState(s);
  }

  function applyDpr(v) {
    if (Math.abs(renderer.getPixelRatio() - v) < 0.01) return;
    renderer.setPixelRatio(v);
    renderer.setSize(cssW, cssH, false);
    if (post) { post.composer.setPixelRatio(v); post.composer.setSize(cssW, cssH); }
  }

  function renderFast() {
    setState('moving');
    applyDpr(motionDpr);
    // keep the cheap grade/contrast passes so the image does not "pop" on settle;
    // skip the expensive ones (SSAO, bloom) -- toggling .enabled is recompile-free
    if (post) {
      if (post.ssao) post.ssao.enabled = false;
      if (post.bloom) post.bloom.enabled = false;
      post.composer.render();
    } else renderer.render(scene, camera);
  }

  function renderFull() {
    setState('still');
    applyDpr(maxDpr);
    if (post) {
      if (post.ssao) post.ssao.enabled = true;
      if (post.bloom) post.bloom.enabled = true;
      post.composer.render();
    } else renderer.render(scene, camera);
  }

  function frame() {
    raf = 0;
    const changed = controls ? controls.update() : false;
    if (changed) lastMotion = performance.now();
    const idle = performance.now() - lastMotion >= settleMs;
    if (idle) { renderFull(); running = false; return; }
    renderFast();
    raf = requestAnimationFrame(frame);
  }

  function kick(primed = false) {
    if (!enabled) return;
    if (running) return;
    running = true;
    lastMotion = primed ? 0 : performance.now();
    raf = requestAnimationFrame(frame);
  }

  // render one full frame immediately (first paint, resize, debug)
  function settle() { running = false; if (raf) cancelAnimationFrame(raf); renderFull(); }

  function resize(w, h) {
    cssW = w; cssH = h;
    renderer.setSize(w, h, false);
    if (post) { post.composer.setPixelRatio(renderer.getPixelRatio()); post.composer.setSize(w, h); }
    kick(true);
  }

  if (controls) {
    controls.addEventListener('change', () => kick());
    controls.addEventListener('start', () => kick());
  }

  // first paint: full quality
  if (enabled) kick(true);

  return {
    get state() { return state; },
    get dpr() { return dpr(); },
    get moving() { return state === 'moving'; },
    invalidate: () => kick(),
    settle,
    resize,
    setMotionDpr(v) { motionDpr = v; },
    setStillDpr(v) { maxDpr = v; },
    dispose() { if (raf) cancelAnimationFrame(raf); running = false; }
  };
}

// Static-scene shadow caching: render the shadow maps once instead of every frame.
// Returns a helper whose `dirty()` re-renders them (call when lights/objects move).
export function cacheStaticShadows(renderer) {
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return {
    dirty() { renderer.shadowMap.needsUpdate = true; },
    get autoUpdate() { return renderer.shadowMap.autoUpdate; }
  };
}
