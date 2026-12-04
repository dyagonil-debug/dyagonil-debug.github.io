// ============================================================================
// ANIMATION LOOP, OCCLUSION CULLING, FRAME PACING & RESPONSIVE RESIZE (js/graphics/loop.js)
// ============================================================================
const clock = new THREE.Clock();
let lastFrameElapsed = 0;
let lastRenderedMs = 0;
let lastRouletteStepMs = 0;
const projVec = new THREE.Vector3();
const _cylBadgePos = { x: 0, y: 0, z: 0, rotY: 0, cosT: 1, sinT: 0 };

const OCCLUDING_MODAL_IDS = [
  'bazaar-modal',
  'roulette-modal',
  'boss-chest-modal',
  'difficulty-modal',
  'debug-menu-modal'
];

let _cachedRouletteModal = null;
let _cachedModalEls = null;
let _lastOccludedState = null;
let _lastCamInitialized = false;
let _lastCamStateX = 0;
let _lastCamStateY = 0;
let _lastCamStateZ = 0;
let _lastLookX = 0;
let _lastLookY = 0;
let _lastBadgeProjKey = '';

function getOccludingModalEls() {
  if (!_cachedModalEls) {
    _cachedModalEls = OCCLUDING_MODAL_IDS.map((id) => document.getElementById(id));
  }
  return _cachedModalEls;
}

function isSceneOccludedByModal() {
  const els = getOccludingModalEls();
  for (let i = 0; i < els.length; i++) {
    const el = els[i] || (els[i] = document.getElementById(OCCLUDING_MODAL_IDS[i]));
    if (el && !el.classList.contains('hidden')) return true;
  }
  return false;
}

function hasActiveBoardMotion() {
  if (activeVFX.length > 0 || boardShakeState.intensity > 0.005) return true;
  if (
    Math.abs(camState.targetTheta - camState.theta) > 0.0005 ||
    Math.abs(camState.targetPhi - camState.phi) > 0.0005
  ) {
    return true;
  }
  if (typeof state !== 'undefined' && state) {
    const activeCylMotion = state.isCylinderPhase && (!state.isCylinderRotationPaused || state.isCylinderLowering);
    if (state.busy || state.isCarouselRotating || activeCylMotion || state.isCavernCrumbling) {
      return true;
    }
  }
  const tokenChildren = tokensGroup.children;
  for (let i = 0, len = tokenChildren.length; i < len; i++) {
    const m = tokenChildren[i];
    const d = m && m.userData;
    if (d && (d.freefall || m.position.y > d.targetY + 0.0001 || Math.abs(d.velY || 0) > 0.001)) {
      return true;
    }
  }
  return false;
}

function animate() {
  requestAnimationFrame(animate);

  // 1. Always step & render the 2D Physics Roulette Simulator with real wall-clock dt when open
  const rouletteModal = _cachedRouletteModal || (_cachedRouletteModal = document.getElementById('roulette-modal'));
  if (rouletteModal && !rouletteModal.classList.contains('hidden')) {
    const rNowMs = performance.now();
    const rDt = lastRouletteStepMs > 0
      ? Math.min(0.05, Math.max(0.001, (rNowMs - lastRouletteStepMs) / 1000))
      : (1 / 60);
    lastRouletteStepMs = rNowMs;
    rouletteSim.updatePhysics(rDt);
    rouletteSim.render();
  } else {
    lastRouletteStepMs = 0;
  }

  // 2. Pause 3D WebGL rendering & HUD blur overdraw when an opaque modal covers the board
  const occluded = isSceneOccludedByModal();
  if (occluded !== _lastOccludedState) {
    _lastOccludedState = occluded;
    document.body.classList.toggle('modal-occluded', occluded);
  }
  if (occluded) {
    return;
  }

  // 3. Smart Frame-Rate Pacing (prevents 120Hz ProMotion overheat & throttles idle frames in Performance Mode)
  const nowMs = performance.now();
  const perf = typeof isPerformanceMode === 'function' && isPerformanceMode();
  const minIntervalMs = perf
    ? (hasActiveBoardMotion() ? 21.0 : 32.5) // ~45 FPS active / ~30 FPS idle in Performance Mode
    : 15.5;                                  // ~60 FPS cap in Fancy Mode (prevents 120Hz thermal drain)

  if (nowMs - lastRenderedMs < minIntervalMs) {
    return;
  }
  lastRenderedMs = nowMs;

  const elapsed = clock.getElapsedTime();
  const dt = Math.min(0.1, Math.max(0, elapsed - lastFrameElapsed));
  lastFrameElapsed = elapsed;
  const frameScale = dt > 0 ? Math.min(3.0, dt * 60) : 1.0;

  const lerpFactor = 1 - Math.pow(0.9, frameScale);
  camState.theta += (camState.targetTheta - camState.theta) * lerpFactor;
  camState.phi += (camState.targetPhi - camState.phi) * lerpFactor;

  let shakeX = 0;
  let shakeY = 0;
  if (boardShakeState.intensity > 0.005) {
    shakeX = (Math.random() - 0.5) * boardShakeState.intensity;
    shakeY = (Math.random() - 0.5) * boardShakeState.intensity;
    boardShakeState.intensity *= Math.pow(boardShakeState.decay, frameScale);
  } else {
    boardShakeState.intensity = 0;
  }

  // v71: Dynamically center the 3D board in the open space between <header> and <footer>
  if (typeof window._v71LastUiMeasureMs !== 'number' || (nowMs - window._v71LastUiMeasureMs) > 120) {
    window._v71LastUiMeasureMs = nowMs;
    const hdrEl = document.querySelector('header');
    const ftrEl = document.querySelector('footer');
    const winHNow = (typeof cachedWinH === 'number' && cachedWinH > 0) ? cachedWinH : (window.innerHeight || 812);
    const topPx = hdrEl ? Math.max(0, hdrEl.getBoundingClientRect().bottom) : 0;
    const ftrTop = ftrEl ? Math.min(winHNow, ftrEl.getBoundingClientRect().top) : winHNow;
    const bottomPx = Math.max(0, winHNow - ftrTop);
    const deltaPx = (bottomPx - topPx) * 0.5;
    const fovRad = ((camera.fov || 48) * Math.PI) / 180;
    const visibleWorldH = 2 * camState.baseRadius * Math.tan(fovRad * 0.5);
    // Shift camera & look target down in world Y so the 3D board shifts UP to the open-space midpoint
    const rawOffsetY = -(deltaPx / Math.max(300, winHNow)) * visibleWorldH;
    window._v71TargetUiOffsetY = Math.max(-3.6, Math.min(2.2, rawOffsetY));
  }
  if (typeof window._v71SmoothUiOffsetY !== 'number') {
    window._v71SmoothUiOffsetY = window._v71TargetUiOffsetY || 0;
  } else {
    window._v71SmoothUiOffsetY += ((window._v71TargetUiOffsetY || 0) - window._v71SmoothUiOffsetY) * Math.min(1, lerpFactor * 1.4);
  }
  const uiCenterOffsetY = window._v71SmoothUiOffsetY;

  const sinPhi = Math.sin(camState.phi);
  const camX = camState.baseRadius * sinPhi * Math.sin(camState.theta) + shakeX;
  const camY = camState.baseRadius * Math.cos(camState.phi) + 0.35 + uiCenterOffsetY + shakeY;
  const camZ = camState.baseRadius * sinPhi * Math.cos(camState.theta);
  const lookX = shakeX * 0.35;
  const lookY = 0.25 + uiCenterOffsetY + shakeY * 0.35;

  let camDirty = false;
  if (
    !_lastCamInitialized ||
    Math.abs(camX - _lastCamStateX) > 1e-6 ||
    Math.abs(camY - _lastCamStateY) > 1e-6 ||
    Math.abs(camZ - _lastCamStateZ) > 1e-6 ||
    Math.abs(lookX - _lastLookX) > 1e-6 ||
    Math.abs(lookY - _lastLookY) > 1e-6
  ) {
    camera.position.set(camX, camY, camZ);
    camera.lookAt(lookX, lookY, 0);
    if (typeof camera.updateMatrixWorld === 'function') {
      camera.updateMatrixWorld();
    }
    _lastCamInitialized = true;
    _lastCamStateX = camX;
    _lastCamStateY = camY;
    _lastCamStateZ = camZ;
    _lastLookX = lookX;
    _lastLookY = lookY;
    camDirty = true;
  }

  // Step active 3D Arcane Card, Reserve Token & Gambit VFX (re-entrancy safe)
  let vfxDisposedSet = null;
  const stepSnapshot = activeVFX.slice();
  for (let i = stepSnapshot.length - 1; i >= 0; i--) {
    const v = stepSnapshot[i];
    if (!v || v._disposedByClear) continue;
    const p = Math.min(1, (nowMs - v.startTime) / v.duration);
    if (p >= 1) {
      const liveIdx = activeVFX.indexOf(v);
      if (liveIdx !== -1) activeVFX.splice(liveIdx, 1);
      v._disposedByClear = true;
      if (v.onUpdate) v.onUpdate(1);
      if (v.mesh && v.mesh.parent === vfxGroup) {
        vfxGroup.remove(v.mesh);
      }
      if (typeof disposeThreeObjectTree === 'function' && v.mesh) {
        if (!vfxDisposedSet) vfxDisposedSet = new Set();
        disposeThreeObjectTree(v.mesh, vfxDisposedSet);
      }
    } else if (v.onUpdate) {
      v.onUpdate(p);
    }
  }
  if (typeof vfxKeyLight !== 'undefined' && vfxKeyLight) {
    vfxKeyLight.intensity = (!perf && activeVFX.length > 0) ? 0.95 : 0.0;
  }

  const tokenChildren = tokensGroup.children;
  for (let i = 0, len = tokenChildren.length; i < len; i++) {
    const mesh = tokenChildren[i];
    const d = mesh.userData;
    if (!d || d.vfxControlled) continue;
    if (d.freefall) {
      d.velY -= 0.028 * frameScale;
      mesh.position.x += (d.velX || 0) * frameScale;
      mesh.position.y += d.velY * frameScale;
      mesh.position.z += (d.velZ || 0) * frameScale;
      if (d.rotSpeedX) mesh.rotation.x += d.rotSpeedX * frameScale;
      if (d.rotSpeedZ) mesh.rotation.z += d.rotSpeedZ * frameScale;
      continue;
    }
    if (mesh.position.y > d.targetY || d.velY > 0.0001 || d.velY < -0.0001) {
      d.velY -= 0.035 * frameScale;
      mesh.position.y += d.velY * frameScale;
      if (d.rotSpeedX) mesh.rotation.x += d.rotSpeedX * frameScale;
      if (mesh.position.y <= d.targetY) {
        mesh.position.y = d.targetY;
        if (Math.abs(d.velY) > 0.12) {
          d.velY = -d.velY * 0.26;
        } else {
          d.velY = 0;
        }
      }
    }
  }

  // Pulse Enchanted Slot Rings (throttled in Performance Mode)
  if (!perf || (Math.floor(nowMs / 32) % 2 === 0)) {
    const rings = enchantGroup.children;
    for (let i = 0, len = rings.length; i < len; i++) {
      const s = 1.0 + Math.sin(elapsed * 4.0 + i) * 0.08;
      rings[i].scale.set(s, s, 1);
    }
  }

  if (ghostToken.visible) {
    ghostToken.rotation.z = elapsed * 1.6;
    ghostMat.opacity = 0.48 + Math.sin(elapsed * 5.5) * 0.18;
  }

  if (typeof updateCavernAnimation === 'function') {
    updateCavernAnimation(elapsed);
  }
  if (typeof updateCylindricalBoardTransforms === 'function') {
    updateCylindricalBoardTransforms(dt);
  }

  const winW = (typeof cachedWinW === 'number' && cachedWinW > 0) ? cachedWinW : window.innerWidth;
  const winH = (typeof cachedWinH === 'number' && cachedWinH > 0) ? cachedWinH : window.innerHeight;
  const dropOffY = (typeof state !== 'undefined' && state && state.cylinderDropOffsetY) || 0;
  const topY = START_Y + BOARD_H + 0.35 + dropOffY;
  const isCyl = typeof state !== 'undefined' && state && !!state.isCylinderPhase;
  const cylAngleKey = isCyl ? Math.round((state.cylinderAngle || 0) * 10000) : 0;
  const badgeProjKey = `${winW}x${winH}:${Math.round((camera.fov || 45) * 100)}:${COLS}:${isCyl ? 1 : 0}:${cylAngleKey}:${Math.round(topY * 1000)}:${isCyl && state.isCylinderLowering ? 1 : 0}`;
  const needProjRecompute = camDirty || badgeProjKey !== _lastBadgeProjKey;
  _lastBadgeProjKey = badgeProjKey;

  for (let c = 0; c < colBadges.length; c++) {
    const badge = colBadges[c];
    if (!badge) continue;
    if (c >= COLS) {
      if (badge._lastDisplay !== 'none') {
        badge.style.display = 'none';
        badge._lastDisplay = 'none';
      }
      continue;
    }
    if (needProjRecompute) {
      if (isCyl) {
        if (typeof isCylinderColumnInteractive === 'function' && !isCylinderColumnInteractive(c)) {
          if (badge._lastDisplay !== 'none') {
            badge.style.display = 'none';
            badge._lastDisplay = 'none';
          }
          continue;
        }
        if (badge._lastDisplay !== 'flex') {
          badge.style.display = 'flex';
          badge._lastDisplay = 'flex';
        }
        const pos = getCylinderCellWorldCoords(0, c, 0, _cylBadgePos);
        projVec.set(pos.x, topY, pos.z);
      } else {
        if (badge._lastDisplay !== 'flex') {
          badge.style.display = 'flex';
          badge._lastDisplay = 'flex';
        }
        const colX = START_X + c * CELL_SPACING;
        projVec.set(colX, topY, 0);
      }
      projVec.project(camera);

      const sx = Math.round((projVec.x * 0.5 + 0.5) * winW * 2) / 2;
      const sy = Math.round((-(projVec.y * 0.5) + 0.5) * winH * 2) / 2;

      if (badge._lastSx !== sx || badge._lastSy !== sy) {
        badge.style.left = `${sx}px`;
        badge.style.top = `${sy}px`;
        badge._lastSx = sx;
        badge._lastSy = sy;
      }
    }

    const numEl = (typeof colNumEls !== 'undefined' && colNumEls[c]) || (badge._numEl || (badge._numEl = document.getElementById(`col-num-${c}`)));
    if (numEl) {
      const isPreview = c === state.previewCol;
      if (numEl._lastPreview !== isPreview) {
        numEl._lastPreview = isPreview;
        numEl.className = isPreview
          ? 'text-xs font-mono-code font-bold text-amber-300 scale-125 transition'
          : 'text-[10px] font-mono-code font-bold text-amber-400/75 mt-0.5';
      }
    }
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', updateCameraAspect);
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => updateCameraAspect());
  ro.observe(container);
}
