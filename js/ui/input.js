// ============================================================================
// MOBILE TOUCH, POINTER RAYCASTING & DESKTOP KEYBOARD TARGETING (js/ui/input.js)
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const TOUCH_SLOP_PX = 10;
const CYLINDER_DRAG_SENSITIVITY = 0.0085;
const POST_SPIN_DROP_LOCK_MS = 150;

let isPointerDownOnBoard = false;
let downCol = -1;
let pointerMovedSignificantly = false;
let downX = 0;
let downY = 0;
let lastPointerX = 0;
let isSpinningCylinder = false;
let lastCylinderSpinMs = 0;

function isDropLockedByCylinderSpin() {
  return isSpinningCylinder || (performance.now() - lastCylinderSpinMs) < POST_SPIN_DROP_LOCK_MS;
}

function isColCurrentlyTargetable(col) {
  if (col < 0 || col >= COLS) return false;
  if (typeof state !== 'undefined' && state && state.isCylinderPhase) {
    if (state.isCylinderLowering) return false;
    if (typeof isCylinderColumnInteractive === 'function') {
      return isCylinderColumnInteractive(col);
    }
  }
  return true;
}

const _reusableHitboxes = [];

function getColumnFromPointerEvent(e) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  _reusableHitboxes.length = 0;
  for (let i = 0; i < columnHitboxes.length; i++) {
    const hb = columnHitboxes[i];
    if (hb && hb.userData && isColCurrentlyTargetable(hb.userData.col)) {
      _reusableHitboxes.push(hb);
    }
  }
  const hits = raycaster.intersectObjects(_reusableHitboxes);
  return hits.length > 0 ? hits[0].object.userData.col : -1;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (isAnyBlockingModalOpen() || state.turn !== PLAYER || state.busy || state.gameOver) return;
  if (typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer()) return;
  downX = e.clientX;
  downY = e.clientY;
  lastPointerX = e.clientX;
  pointerMovedSignificantly = false;
  isSpinningCylinder = false;

  const col = getColumnFromPointerEvent(e);
  const canOrbitCylinder = Boolean(state.isCylinderPhase && !state.isCylinderLowering);
  if (col !== -1 || canOrbitCylinder) {
    isPointerDownOnBoard = true;
    const alreadyPreviewed = (col !== -1 && state.previewCol === col);
    downCol = (col === -1) ? -1 : ((userSettings.touchDropMode === 'confirm' && !alreadyPreviewed) ? -2 : col);
    if (col !== -1) updateColumnPreviewVisual(col);
  } else {
    isPointerDownOnBoard = false;
  }
});

window.addEventListener('pointermove', (e) => {
  if (isAnyBlockingModalOpen() || state.turn !== PLAYER || state.busy || state.gameOver) return;
  if (typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer()) return;

  if (isPointerDownOnBoard) {
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    const travelPx = Math.hypot(dx, dy);
    if (travelPx > TOUCH_SLOP_PX) pointerMovedSignificantly = true;

    const canOrbitCylinder = Boolean(state.isCylinderPhase && !state.isCylinderLowering);
    if (canOrbitCylinder && !isSpinningCylinder && travelPx > TOUCH_SLOP_PX && Math.abs(dx) > Math.abs(dy)) {
      isSpinningCylinder = true;
      downCol = -1;
    }

    if (isSpinningCylinder) {
      const deltaX = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      state.cylinderAngle = (state.cylinderAngle || 0) + deltaX * CYLINDER_DRAG_SENSITIVITY;
      lastCylinderSpinMs = performance.now();
      return;
    }

    lastPointerX = e.clientX;
    const col = getColumnFromPointerEvent(e);
    if (col !== -1 && col !== state.previewCol) updateColumnPreviewVisual(col);
  } else if (e.pointerType === 'mouse' && !e.buttons && (e.target === renderer.domElement || e.target === container)) {
    const col = getColumnFromPointerEvent(e);
    if (col !== -1 && col !== state.previewCol) updateColumnPreviewVisual(col);
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isPointerDownOnBoard) return;
  const wasSpinning = isSpinningCylinder;
  const movedBeyondSlop = pointerMovedSignificantly || Math.hypot(e.clientX - downX, e.clientY - downY) > TOUCH_SLOP_PX;
  const savedDownCol = downCol;

  isPointerDownOnBoard = false;
  isSpinningCylinder = false;
  downCol = -1;
  pointerMovedSignificantly = false;

  if (wasSpinning) {
    lastCylinderSpinMs = performance.now();
    return;
  }
  if (isDropLockedByCylinderSpin()) return;

  const releaseCol = getColumnFromPointerEvent(e);
  if (releaseCol === -1) return;

  if (userSettings.touchDropMode === 'instant') {
    if (!movedBeyondSlop) {
      commitColumnAction(releaseCol);
    } else {
      updateColumnPreviewVisual(releaseCol);
    }
  } else if (!movedBeyondSlop && savedDownCol === releaseCol) {
    commitColumnAction(releaseCol);
  } else {
    updateColumnPreviewVisual(releaseCol);
  }
});

window.addEventListener('pointercancel', () => {
  if (isSpinningCylinder) lastCylinderSpinMs = performance.now();
  isPointerDownOnBoard = false;
  isSpinningCylinder = false;
  downCol = -1;
  pointerMovedSignificantly = false;
});

// UI Button Listeners
document.getElementById('confirm-drop-btn').addEventListener('click', () => {
  if (state.previewCol !== -1 && isColCurrentlyTargetable(state.previewCol)) {
    commitColumnAction(state.previewCol);
  }
});

document.getElementById('cancel-action-btn').addEventListener('click', clearActionSelection);

document.getElementById('telemetry-btn').addEventListener('click', () => {
  if (!hasGambit('dali_clock') && !state.showTelemetry) {
    showToast('Requires 🕰️ Surrealist Dalí Clock Relic to read AI column scores!', '🕰️');
    return;
  }
  if (hasGambit('dali_clock')) {
    state.telemetryMutedByUser = !state.telemetryMutedByUser;
    updateTelemetryBadges();
    showToast(!state.telemetryMutedByUser ? 'Dalí Clock AI Telemetry: ON' : 'Dalí Clock AI Telemetry: OFF', '🕰️');
  } else {
    state.showTelemetry = !state.showTelemetry;
    updateTelemetryBadges();
    showToast(state.showTelemetry ? 'AI Column Telemetry: ON' : 'AI Column Telemetry: OFF', '👁️');
  }
});

document.getElementById('mute-btn').addEventListener('click', () => {
  const nextMute = !sfx.muted;
  sfx.setMuted(nextMute);
  userSettings.musicEnabled = !nextMute;
  saveUserSettings();
  if (nextMute) bgm.stop();
  else bgm.play();
  showToast(nextMute ? 'Audio & Chiptune Music Muted' : 'Audio & Chiptune Music Active', nextMute ? '🔇' : '🔊');
});

// ============================================================================
// DESKTOP & QA KEYBOARD SHORTCUTS
// ============================================================================
const BLOCKING_MODAL_IDS = [
  'intro-sequence-overlay',
  'floor-intro-overlay',
  'tutorial-overlay',
  'bazaar-modal',
  'roulette-modal',
  'boss-chest-modal',
  'gameover-modal',
  'settings-modal',
  'difficulty-modal',
  'debug-menu-modal',
  'info-sheet-modal',
  'duel-lobby-modal',
  'duel-round-modal',
  'endless-boon-modal',
  'relic-drawer-sheet',
  'mobile-run-sheet',
  'c4-resume-delve-modal'
];

function isAnyBlockingModalOpen() {
  return BLOCKING_MODAL_IDS.some((id) => {
    const el = document.getElementById(id);
    if (!el) return false;
    if (id === 'intro-sequence-overlay' && el.style.pointerEvents === 'none') return false;
    if (id === 'tutorial-overlay' && el.style.pointerEvents === 'none') return false;
    return !el.classList.contains('hidden');
  });
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = document.activeElement ? document.activeElement.tagName : '';
  const isFormField = (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA');

  if (e.key === 'Escape') {
    if (isFormField && document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
      return;
    }
    const debugModal = document.getElementById('debug-menu-modal');
    if (debugModal && !debugModal.classList.contains('hidden')) {
      if (typeof closeDebugMenuModal === 'function') closeDebugMenuModal();
      else debugModal.classList.add('hidden');
      return;
    }
    const runSheet = document.getElementById('mobile-run-sheet');
    if (runSheet && !runSheet.classList.contains('hidden')) {
      if (typeof closeMobileRunSheet === 'function') closeMobileRunSheet();
      else runSheet.classList.add('hidden');
      return;
    }
    const relicSheet = document.getElementById('relic-drawer-sheet');
    if (relicSheet && !relicSheet.classList.contains('hidden')) {
      if (typeof closeRelicDrawerSheet === 'function') closeRelicDrawerSheet();
      else relicSheet.classList.add('hidden');
      return;
    }
    const infoSheet = document.getElementById('info-sheet-modal');
    if (infoSheet && !infoSheet.classList.contains('hidden')) {
      infoSheet.classList.add('hidden');
      return;
    }
    const tutorialOverlay = document.getElementById('tutorial-overlay');
    if (tutorialOverlay && !tutorialOverlay.classList.contains('hidden')) {
      if (typeof finishTutorialSequence === 'function') finishTutorialSequence(false);
      else tutorialOverlay.classList.add('hidden');
      return;
    }
    const duelLobby = document.getElementById('duel-lobby-modal');
    if (duelLobby && !duelLobby.classList.contains('hidden')) {
      if (typeof exitDuelModeToTitle === 'function') exitDuelModeToTitle();
      else duelLobby.classList.add('hidden');
      return;
    }
    const settingsModal = document.getElementById('settings-modal');
    if (settingsModal && !settingsModal.classList.contains('hidden')) {
      if (typeof closeSettingsModal === 'function') closeSettingsModal();
      else settingsModal.classList.add('hidden');
      return;
    }
    const rouletteModal = document.getElementById('roulette-modal');
    if (rouletteModal && !rouletteModal.classList.contains('hidden')) {
      if (typeof closeRouletteModal === 'function') closeRouletteModal();
      else rouletteModal.classList.add('hidden');
      return;
    }
    const bazaarSwap = document.getElementById('bazaar-swap-prompt');
    if (bazaarSwap && !bazaarSwap.classList.contains('hidden')) {
      bazaarSwap.classList.add('hidden');
      return;
    }
    const bossSwap = document.getElementById('boss-relic-swap-prompt');
    if (bossSwap && !bossSwap.classList.contains('hidden')) {
      state.pendingBossSwapRelicId = null;
      bossSwap.classList.add('hidden');
      return;
    }
    const diffModal = document.getElementById('difficulty-modal');
    const cancelDiffBtn = document.getElementById('cancel-difficulty-modal-btn');
    if (diffModal && !diffModal.classList.contains('hidden') && cancelDiffBtn && !cancelDiffBtn.classList.contains('hidden')) {
      cancelDiffBtn.click();
      return;
    }
    if (state.selectedCardIdx !== null || state.selectedReserveIdx !== null || state.previewCol !== -1) {
      clearActionSelection();
      updateColumnPreviewVisual(-1);
    }
    return;
  }

  if (isFormField) return;

  // Allow Enter / Space to advance non-playable tutorial completion screen
  if (e.key === 'Enter' || e.key === ' ') {
    const tutorialOverlay = document.getElementById('tutorial-overlay');
    if (
      tutorialOverlay &&
      !tutorialOverlay.classList.contains('hidden') &&
      tutorialOverlay.style.pointerEvents !== 'none' &&
      typeof advanceTutorialStep === 'function'
    ) {
      e.preventDefault();
      advanceTutorialStep();
      return;
    }
  }

  if (isAnyBlockingModalOpen() || state.turn !== PLAYER || state.busy || state.gameOver) {
    return;
  }
  if (typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer()) {
    return;
  }

  // 1. Number Keys 1-9, 0 (Col 10), - (Col 11), = (Col 12): Aim or Drop in Targetable Column
  const cylKeyMap = { '0': 9, '-': 10, '=': 11 };
  const numCol = (e.key >= '1' && e.key <= '9')
    ? (parseInt(e.key, 10) - 1)
    : (Object.prototype.hasOwnProperty.call(cylKeyMap, e.key) ? cylKeyMap[e.key] : -1);
  if (numCol !== -1) {
    const col = numCol;
    if (col < COLS && isColCurrentlyTargetable(col)) {
      e.preventDefault();
      if (userSettings.touchDropMode === 'instant' || state.previewCol === col) {
        commitColumnAction(col);
      } else {
        updateColumnPreviewVisual(col);
      }
      return;
    }
  }

  // 2. ArrowLeft / ArrowRight (or A / D): Step Column Aim across currently targetable columns
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    const isRight = (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D');
    const visibleCols = [];
    for (let c = 0; c < COLS; c++) {
      if (isColCurrentlyTargetable(c)) visibleCols.push(c);
    }
    if (visibleCols.length === 0) return;
    if (state.isCylinderPhase && typeof getCylinderColumnScreenXOrder === 'function') {
      const ordered = getCylinderColumnScreenXOrder(visibleCols);
      const curPos = ordered.indexOf(state.previewCol);
      const nextPos = curPos === -1
        ? Math.floor(ordered.length / 2)
        : (isRight ? Math.min(ordered.length - 1, curPos + 1) : Math.max(0, curPos - 1));
      updateColumnPreviewVisual(ordered[nextPos]);
    } else {
      const nextCol = isRight
        ? ((state.previewCol < 0 || state.previewCol >= COLS - 1) ? 0 : state.previewCol + 1)
        : (state.previewCol <= 0 ? COLS - 1 : state.previewCol - 1);
      updateColumnPreviewVisual(nextCol);
    }
    return;
  }

  // 3. Enter or Space: Confirm Action on Previewed Column
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    let fallbackCol = 3;
    if (state.isCylinderPhase) {
      for (let c = 0; c < COLS; c++) {
        if (isColCurrentlyTargetable(c)) {
          fallbackCol = c;
          break;
        }
      }
    }
    const targetCol = (state.previewCol !== -1 && isColCurrentlyTargetable(state.previewCol))
      ? state.previewCol
      : fallbackCol;
    if (state.previewCol === -1 || !isColCurrentlyTargetable(state.previewCol)) {
      updateColumnPreviewVisual(targetCol);
    } else {
      commitColumnAction(targetCol);
    }
    return;
  }

  // 4. Q, W, E, R, T: Quick-Select Arcane Cards 1-5 in Hand
  const cardHotkeys = ['q', 'w', 'e', 'r', 't'];
  const cardIdx = cardHotkeys.indexOf(e.key.toLowerCase());
  if (cardIdx !== -1 && cardIdx < state.hand.length) {
    e.preventDefault();
    const cardId = state.hand[cardIdx];
    const effCost = getEffectiveCardCost(cardId);
    const totalInPlay = typeof countTokensInPlay === 'function' ? countTokensInPlay(state.board) : 99;
    if (cardId === 'sinkhole_chute' && totalInPlay < 3) {
      showToast(`Subterranean Trapdoor requires at least 3 tokens in play (${totalInPlay}/3)!`, '🕳️');
    } else if (state.mana >= effCost) {
      toggleSelectCard(cardIdx);
    } else {
      showToast('Not enough Mana crystals!', '⚡');
    }
    return;
  }

  // 5. Z, X, C, V: Quick-Select Tactical Reserve Tokens 1-4 (matching grouped HUD order)
  const reserveHotkeys = ['z', 'x', 'c', 'v'];
  const resGroupIdx = reserveHotkeys.indexOf(e.key.toLowerCase());
  if (resGroupIdx !== -1 && Array.isArray(state.reservePouch) && state.reservePouch.length > 0) {
    const uniqueFirstIndices = [];
    const seenTypes = new Set();
    state.reservePouch.forEach((rId, idx) => {
      if (RESERVE_CATALOG[rId] && !seenTypes.has(rId)) {
        seenTypes.add(rId);
        uniqueFirstIndices.push(idx);
      }
    });
    if (resGroupIdx < uniqueFirstIndices.length) {
      e.preventDefault();
      toggleSelectReserveToken(uniqueFirstIndices[resGroupIdx]);
    }
  }
});
