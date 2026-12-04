// ============================================================================
// 14. PLAYABLE INTERACTIVE TUTORIAL ENGINE (js/ui/tutorial.js)
// Realistic Tactical Puzzle: AI blocks every threat; Player wins via Same-Turn Combo
// v76 Rework: Live 3D camera-projected board/column highlights, exact v70-v73 HUD
// socket/card/pill mapping, light non-obscuring scrim, post-move "Tap for Next"
// review pauses after each board action, and full pointer/touch/keyboard support.
// ============================================================================

const PLAYABLE_TUTORIAL_STEPS = [
  {
    id: 'step1_gilded_threat',
    icon: '🪙',
    badge: 'TACTICAL TRAINING • STEP 1 OF 4',
    title: 'Claim a Gilded Slot & Build Pressure',
    targetType: 'board',
    targetSelector: null,
    calloutPosition: 'top',
    promptText: '👉 Drop in Col 4',
    expectedAction: {
      type: 'DROP_STANDARD',
      col: 3, // 0-indexed Column 4 -> lands at (r=1, c=3) on Gilded Slot
      wrongColToast: 'Drop your token into Column 4 to claim the glowing Gilded Slot (+$3 Gold)!'
    },
    body: `
      <p>Two <strong>Petrified Stones</strong> in <strong>Column 3</strong> split the center of the board. A glowing <strong class="text-amber-300">🪙 Gilded Slot (+$3 Gold)</strong> sits in <strong>Column 4</strong> above your Amber token.</p>
      <p class="text-teal-300 font-semibold">🎯 Action: Tap <strong>Column 4</strong> on the board to claim <strong>+$3 Gold</strong> and stack a vertical threat!</p>
    `,
    postMoveReview: {
      badge: 'BOARD UPDATE • STEP 1 COMPLETE',
      title: 'Gilded Slot Claimed — AI Blocked Vertically!',
      promptText: 'Tap for Next →',
      body: `
        <p>You minted <strong class="text-amber-300">+$3 Gold</strong> from the Gilded Slot and took <strong>Row 2, Column 4</strong>.</p>
        <p class="text-teal-300 font-semibold">Notice how the Grandmaster AI immediately capped <strong>Column 4</strong> to stop your vertical stack—and it already holds two stacked Teal tokens in <strong>Column 5</strong>.</p>
      `
    }
  },
  {
    id: 'step2_anvil_crush',
    icon: '⚓',
    badge: 'TACTICAL TRAINING • STEP 2 OF 4',
    title: 'Crush the AI Stack with Heavy Anvil',
    targetType: 'hud_then_board',
    targetSelector: '#reserve-pouch-container [data-reserve-id="anvil"]',
    fallbackSelector: '#reserve-pouch-container',
    calloutPosition: 'top',
    promptText: '👉 Tap Heavy Anvil',
    armedPromptText: '👉 Drop Anvil: Col 5',
    expectedAction: {
      type: 'DROP_RESERVE',
      reserveId: 'anvil',
      col: 4, // 0-indexed Column 5 -> crushes AI at (r=1, c=4) and takes Row 2!
      wrongReserveToast: 'Tap the ⚓ Heavy Anvil socket in your Reserve Pouch below first!',
      wrongColToast: 'Drop the ⚓ Heavy Anvil into Column 5 to crush the AI\'s Row 2 token!'
    },
    body: `
      <p>Look at <strong>Column 5</strong>: the AI has two stacked Teal tokens guarding Row 2 and building a vertical threat.</p>
      <p class="text-rose-300 font-semibold">🎯 Action: Tap the glowing <strong>⚓ Heavy Anvil</strong> socket in your Reserve Pouch, then tap <strong>Column 5</strong> to crush the top AI token!</p>
    `,
    postMoveReview: {
      badge: 'BOARD UPDATE • STEP 2 COMPLETE',
      title: 'AI Stack Crushed — Row 2 Line Threat!',
      promptText: 'Tap for Next →',
      body: `
        <p><strong>Heavy Anvil</strong> smashed the AI's Row 2 token (<strong class="text-amber-300">+$2 Gold</strong>) and claimed <strong>Row 2, Column 5</strong>.</p>
        <p class="text-teal-300 font-semibold">The AI rushed to block <strong>Column 6</strong> on the right—so look at <strong>Row 2</strong>: you now hold <strong>Cols 2, 4, and 5</strong>, with only the Petrified Stones in <strong>Column 3</strong> between them!</p>
      `
    }
  },
  {
    id: 'step3_pickaxe_combo',
    icon: '⛏️',
    badge: 'TACTICAL TRAINING • STEP 3 OF 4',
    title: 'Execute a Same-Turn Arcane Combo!',
    targetType: 'hud_then_board',
    targetSelector: '#hand-container [data-card-id="pickaxe"]',
    fallbackSelector: '#hand-container',
    calloutPosition: 'top',
    promptText: '👉 Tap Pickaxe Card',
    armedPromptText: '👉 Cast Pickaxe: Col 3',
    expectedAction: {
      type: 'CAST_CARD',
      cardId: 'pickaxe',
      col: 2, // 0-indexed Column 3 -> shatters BOTH Stones at (0,2) & (1,2)!
      wrongCardToast: 'Tap ⛏️ Spelunker\'s Pickaxe in your Arcane Hand below!',
      wrongColToast: 'Cast ⛏️ Spelunker\'s Pickaxe on Column 3 to shatter the Petrified Stones!'
    },
    body: `
      <p>Only the two <strong>Petrified Stones</strong> in <strong>Column 3</strong> stand between your Row 2 pieces in <strong>Cols 2, 4, and 5</strong>.</p>
      <p class="text-teal-300 font-semibold">🎯 Action: Arcane Cards are <em>free actions</em>! Tap <strong>⛏️ Spelunker's Pickaxe</strong>, then tap <strong>Column 3</strong> to shatter both stones at once!</p>
    `,
    postMoveReview: {
      badge: 'BOARD UPDATE • STILL YOUR TURN!',
      title: 'Stones Shattered — Winning Gap Opened!',
      promptText: 'Tap for Next →',
      body: `
        <p>Shattering both stones triggered <strong class="text-amber-300">🐈‍⬛ Obsidian Cat (+$4 Gold)</strong> and dropped your top Column 3 token down to Row 1.</p>
        <p class="text-amber-300 font-semibold">Because casting an Arcane Card does not end your turn, <strong>Row 2, Column 3</strong> is now wide open while it is still your move!</p>
      `
    }
  },
  {
    id: 'step4_winning_drop',
    icon: '🏆',
    badge: 'TACTICAL TRAINING • STEP 4 OF 4',
    title: 'Finish the Combo Before the AI Moves!',
    targetType: 'board',
    targetSelector: null,
    calloutPosition: 'top',
    promptText: '👉 Drop in Col 3 to Win!',
    expectedAction: {
      type: 'ANY_DROP_WIN',
      col: 2, // 0-indexed Column 3 -> lands at newly opened (r=1, c=2)!
      wrongColToast: 'Drop your token into Column 3 to complete your Row 2 Connect 4!'
    },
    body: `
      <p><strong>Row 2, Column 3</strong> is wide open and the AI cannot respond until you drop a token.</p>
      <p class="text-amber-300 font-semibold">🎯 Action: Drop your token into <strong>Column 3</strong> right now to connect 4 across Row 2 (Cols 2–5) for an unstoppable win!</p>
    `,
    postMoveReview: {
      badge: 'VICTORY! • CONNECT 4 SCORED',
      title: 'Row 2 Connect 4 Completed!',
      promptText: 'Tap for Next →',
      body: `
        <p><strong>Unstoppable Same-Turn Combo!</strong> Your token landed at <strong>Row 2, Column 3</strong> to complete the 4-in-a-row across <strong>Cols 2–5</strong> before the AI could react.</p>
        <p class="text-teal-300 font-semibold">Tap below to see how your remaining Stability turns convert into bonus Gold.</p>
      `
    }
  },
  {
    id: 'tutorial_complete',
    icon: '🎉',
    badge: 'TRAINING COMPLETE • READY FOR DELVE',
    title: 'Grandmaster Outsmarted!',
    targetType: 'hud',
    targetSelector: ['#gold-info-pill', '#stability-info-btn'],
    fallbackSelector: ['#gold-badge', '#stability-info-btn'],
    calloutPosition: 'bottom',
    promptText: 'Start Real Run →',
    expectedAction: null,
    body: `
      <p><strong>Unstoppable Combo!</strong> Even when the Grandmaster AI blocks every standard threat, chaining a free-action <strong>Arcane Card</strong> into your token drop lets you open and win a line on the exact same turn.</p>
      <p class="text-teal-300 font-semibold">Your remaining <strong class="text-orange-300">🌋 Seismic Stability</strong> turns converted into <strong>+$1 Speed Bonus Gold</strong> each. Tap below to start your real run!</p>
    `
  }
];

const TUTORIAL_SCRIM_LIGHT = '0 0 0 9999px rgba(5, 4, 9, 0.16), 0 0 26px rgba(251, 191, 36, 0.88), inset 0 0 14px rgba(45, 212, 191, 0.30)';
const TUTORIAL_SCRIM_COMPLETE = '0 0 0 9999px rgba(5, 4, 9, 0.28), 0 0 26px rgba(251, 191, 36, 0.82), inset 0 0 14px rgba(45, 212, 191, 0.30)';

let tutorialActive = false;
window.tutorialActive = false;
let tutorialStepIdx = 0;
let tutorialAwaitingNext = false;
let tutorialHooksInstalled = false;
let _tutorialSyncRafId = null;
let _tutorialLastSpotKey = '';
let _tutorialLastColKey = '';
let _tutorialLastTargetPhaseKey = '';
let _tutorialTransitionTimer = null;

function setTutorialActiveState(isActive) {
  tutorialActive = !!isActive;
  window.tutorialActive = tutorialActive;
  if (!tutorialActive) {
    tutorialAwaitingNext = false;
    stopTutorialFrameSync();
  }
}

function stopTutorialFrameSync() {
  if (_tutorialSyncRafId !== null) {
    cancelAnimationFrame(_tutorialSyncRafId);
    _tutorialSyncRafId = null;
  }
  if (_tutorialTransitionTimer !== null) {
    clearTimeout(_tutorialTransitionTimer);
    _tutorialTransitionTimer = null;
  }
}

function triggerTutorialSpotlightTransition() {
  const spotlight = document.getElementById('tutorial-spotlight');
  const colHighlight = document.getElementById('tutorial-col-highlight');
  if (spotlight) spotlight.classList.add('tutorial-spot-transitioning');
  if (colHighlight) colHighlight.classList.add('tutorial-spot-transitioning');
  if (_tutorialTransitionTimer !== null) clearTimeout(_tutorialTransitionTimer);
  _tutorialTransitionTimer = setTimeout(() => {
    const s = document.getElementById('tutorial-spotlight');
    const c = document.getElementById('tutorial-col-highlight');
    if (s) s.classList.remove('tutorial-spot-transitioning');
    if (c) c.classList.remove('tutorial-spot-transitioning');
    _tutorialTransitionTimer = null;
  }, 380);
}

function setupPlayableTutorialBoard() {
  setTutorialActiveState(true);
  initNewRun();
  state.floorIdx = 0;
  state.gold = 6;
  state.maxMana = 2;
  state.mana = 2;
  state.handSize = 3;
  state.maxGambitSlots = 2;
  state.gambits = ['obsidian_cat', 'butter_crust'];
  state.reservePouchUnlocked = true;
  state.reservePouch = ['anvil', 'loaded_die'];
  state.masterDeck = ['pickaxe', 'pebble'];

  startFloorMatch(false);
  state.stability = 14;
  state.turn = PLAYER;
  state.busy = false;
  state.gameOver = false;
  state.hand = ['pickaxe', 'pebble'];
  state.drawPile = [];
  state.selectedCardIdx = null;
  state.selectedReserveIdx = null;

  if (typeof clearThreeGroup === 'function') {
    clearThreeGroup(tokensGroup);
  } else {
    while (tokensGroup.children.length > 0) {
      tokensGroup.remove(tokensGroup.children[0]);
    }
  }
  state.board = Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
  state.meshes = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

  // Realistic Mid-Game Setup:
  // • Col 1 (c=0): (0,0)=AI, (1,0)=AI
  // • Col 2 (c=1): (0,1)=PLAYER, (1,1)=PLAYER
  // • Col 3 (c=2): (0,2)=STONE, (1,2)=STONE, (2,2)=PLAYER  <-- Pickaxe shatters both Stones, dropping (2,2) to (0,2)!
  // • Col 4 (c=3): (0,3)=PLAYER                           <-- Step 1 drops at (1,3) Gilded; AI caps at (2,3)!
  // • Col 5 (c=4): (0,4)=AI, (1,4)=AI                     <-- Step 2 Anvil crushes (1,4) -> Player claims (1,4)!
  // • Col 6 (c=5): (0,5)=PLAYER                           <-- After Step 2, AI blocks Row 2 right side at (1,5)!
  const initialPieces = [
    [0, 0, AI],
    [1, 0, AI],
    [0, 1, PLAYER],
    [1, 1, PLAYER],
    [0, 2, STONE],
    [1, 2, STONE],
    [2, 2, PLAYER],
    [0, 3, PLAYER],
    [0, 4, AI],
    [1, 4, AI],
    [0, 5, PLAYER]
  ];

  initialPieces.forEach(([r, c, type]) => {
    spawnTokenMesh(r, c, type);
    if (state.meshes[r] && state.meshes[r][c]) {
      state.meshes[r][c].position.y = state.meshes[r][c].userData.targetY;
      state.meshes[r][c].userData.velY = 0;
    }
  });

  state.enchantGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(ENCHANT_TYPES.NONE));
  state.enchantGrid[1][3] = ENCHANT_TYPES.GILDED;    // Step 1 target in Col 4
  state.enchantGrid[3][4] = ENCHANT_TYPES.SPICE;
  state.enchantGrid[2][1] = ENCHANT_TYPES.AMPLIFIER;
  rebuildEnchantmentRings();

  updateHUD();
  updateTelemetryBadges();
  updateColumnPreviewVisual(3); // Highlight Column 4 for Step 1
  setStatusBanner(true, "TRAINING STEP 1: Drop your token into Column 4 (Gilded Slot)!");
}

// ============================================================================
// 3D CAMERA-PROJECTED BOARD & COLUMN RECT HELPERS (Aligned with v71 Centering)
// ============================================================================
function project3DBoxToScreenRect(minX, maxX, minY, maxY, minZ = -0.45, maxZ = 0.45, pad = 6) {
  if (
    typeof THREE === 'undefined' ||
    typeof camera === 'undefined' ||
    !camera ||
    typeof renderer === 'undefined' ||
    !renderer ||
    !renderer.domElement
  ) {
    return null;
  }

  const canvasRect = renderer.domElement.getBoundingClientRect();
  const viewW = canvasRect.width || window.innerWidth;
  const viewH = canvasRect.height || window.innerHeight;
  if (viewW <= 0 || viewH <= 0) return null;

  if (typeof camera.updateMatrixWorld === 'function') camera.updateMatrixWorld();
  const offsetY = (typeof boardGroup !== 'undefined' && boardGroup && boardGroup.position)
    ? boardGroup.position.y
    : 0;
  const offsetX = (typeof boardGroup !== 'undefined' && boardGroup && boardGroup.position)
    ? boardGroup.position.x
    : 0;

  const corners = [
    [minX, minY, minZ], [maxX, minY, minZ], [minX, maxY, minZ], [maxX, maxY, minZ],
    [minX, minY, maxZ], [maxX, minY, maxZ], [minX, maxY, maxZ], [maxX, maxY, maxZ]
  ];

  let sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity;
  const v = new THREE.Vector3();

  for (let i = 0; i < corners.length; i++) {
    v.set(corners[i][0] + offsetX, corners[i][1] + offsetY, corners[i][2]);
    v.project(camera);
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return null;
    const sx = canvasRect.left + (v.x * 0.5 + 0.5) * viewW;
    const sy = canvasRect.top + (-v.y * 0.5 + 0.5) * viewH;
    if (sx < sMinX) sMinX = sx;
    if (sy < sMinY) sMinY = sy;
    if (sx > sMaxX) sMaxX = sx;
    if (sy > sMaxY) sMaxY = sy;
  }

  if (!Number.isFinite(sMinX) || sMaxX <= sMinX || sMaxY <= sMinY) return null;

  const left = Math.max(4, sMinX - pad);
  const top = Math.max(4, sMinY - pad);
  const right = Math.min(window.innerWidth - 4, sMaxX + pad);
  const bottom = Math.min(window.innerHeight - 4, sMaxY + pad);
  return {
    left,
    top,
    width: Math.max(28, right - left),
    height: Math.max(28, bottom - top)
  };
}

function project3DBoardRect() {
  if (
    typeof START_X === 'number' &&
    typeof START_Y === 'number' &&
    typeof CELL_SPACING === 'number' &&
    typeof COLS === 'number' &&
    typeof ROWS === 'number'
  ) {
    const half = CELL_SPACING * 0.56;
    const minX = START_X - half;
    const maxX = START_X + (COLS - 1) * CELL_SPACING + half;
    const minY = START_Y - half;
    const maxY = START_Y + (ROWS - 1) * CELL_SPACING + half;
    const projected = project3DBoxToScreenRect(minX, maxX, minY, maxY, -0.45, 0.45, 8);
    if (projected) return projected;
  }

  // Fallback if 3D scene has not mounted yet
  const headerEl = document.querySelector('header');
  const footerEl = document.querySelector('footer');
  const hBottom = headerEl ? headerEl.getBoundingClientRect().bottom : 72;
  const fTop = footerEl ? footerEl.getBoundingClientRect().top : (window.innerHeight - 200);
  const openH = Math.max(180, fTop - hBottom - 16);
  const w = Math.min(window.innerWidth - 20, Math.max(300, openH * 1.18));
  const h = Math.min(openH, w / 1.15);
  return {
    left: (window.innerWidth - w) / 2,
    top: hBottom + Math.max(8, (fTop - hBottom - h) / 2),
    width: w,
    height: h
  };
}

function project3DColumnRect(col) {
  if (
    typeof col !== 'number' ||
    col < 0 ||
    typeof START_X !== 'number' ||
    typeof START_Y !== 'number' ||
    typeof CELL_SPACING !== 'number' ||
    typeof ROWS !== 'number'
  ) {
    return null;
  }
  const colX = START_X + col * CELL_SPACING;
  const halfW = CELL_SPACING * 0.48;
  const halfH = CELL_SPACING * 0.52;
  const minY = START_Y - halfH;
  const maxY = START_Y + (ROWS - 1) * CELL_SPACING + halfH;
  return project3DBoxToScreenRect(colX - halfW, colX + halfW, minY, maxY, -0.42, 0.42, 3);
}

function computeDomSelectorsRect(selectorSpec, pad = 8) {
  const selectors = Array.isArray(selectorSpec) ? selectorSpec : [selectorSpec];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  selectors.forEach((sel) => {
    if (!sel) return;
    const el = document.querySelector(sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    minX = Math.min(minX, r.left);
    minY = Math.min(minY, r.top);
    maxX = Math.max(maxX, r.right);
    maxY = Math.max(maxY, r.bottom);
  });

  if (minX === Infinity) return null;

  const left = Math.max(6, minX - pad);
  const top = Math.max(6, minY - pad);
  const right = Math.min(window.innerWidth - 6, maxX + pad);
  const bottom = Math.min(window.innerHeight - 6, maxY + pad);
  return {
    left,
    top,
    width: Math.max(24, right - left),
    height: Math.max(24, bottom - top)
  };
}

function isCurrentStepSubActionArmed(step) {
  if (!step || !step.expectedAction) return false;
  const exp = step.expectedAction;
  if (exp.type === 'DROP_RESERVE') {
    return (
      state.selectedReserveIdx !== null &&
      Array.isArray(state.reservePouch) &&
      state.reservePouch[state.selectedReserveIdx] === exp.reserveId
    );
  }
  if (exp.type === 'CAST_CARD') {
    return (
      state.selectedCardIdx !== null &&
      Array.isArray(state.hand) &&
      state.hand[state.selectedCardIdx] === exp.cardId
    );
  }
  return false;
}

function resolveTutorialVisualTarget(step) {
  if (!step) return { mode: 'board', rect: project3DBoardRect(), colRect: null, highlightCol: -1, phaseKey: 'none' };

  // During post-move review pause, frame the full 3D board cleanly with no column reticle
  if (tutorialAwaitingNext) {
    return {
      mode: 'board',
      rect: project3DBoardRect(),
      colRect: null,
      highlightCol: -1,
      phaseKey: `${step.id}:review`
    };
  }

  const armed = isCurrentStepSubActionArmed(step);
  const needsBoardNow =
    step.targetType === 'board' ||
    (step.targetType === 'hud_then_board' && armed);

  if (needsBoardNow) {
    const col = step.expectedAction && typeof step.expectedAction.col === 'number'
      ? step.expectedAction.col
      : -1;
    return {
      mode: 'board',
      rect: project3DBoardRect(),
      colRect: col >= 0 ? project3DColumnRect(col) : null,
      highlightCol: col,
      phaseKey: `${step.id}:board:${col}`
    };
  }

  let rect = computeDomSelectorsRect(step.targetSelector, 8);
  if (!rect && step.fallbackSelector) {
    rect = computeDomSelectorsRect(step.fallbackSelector, 8);
  }
  if (!rect) {
    rect = { left: 24, top: 80, width: window.innerWidth - 48, height: 80 };
  }
  return {
    mode: 'hud',
    rect,
    colRect: null,
    highlightCol: -1,
    phaseKey: `${step.id}:hud`
  };
}

function placeTutorialCalloutNonOverlapping(step, visual) {
  const card = document.getElementById('tutorial-callout-card');
  if (!card || !visual || !visual.rect) return;

  const rect = visual.rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = 12;
  const margin = 10;

  const cardW = Math.min(vw - 20, vw >= 1024 ? 340 : 384);
  card.style.width = `${Math.round(cardW)}px`;

  // On wide desktop viewports (>= 1024px) during board steps or board reviews, dock neatly beside the 3D board
  if (vw >= 1024 && visual.mode === 'board') {
    const rightSpace = vw - (rect.left + rect.width) - margin;
    const leftSpace = rect.left - margin;
    const cardH = card.offsetHeight || 180;
    const headerEl = document.querySelector('header');
    const footerEl = document.querySelector('footer');
    const safeTop = headerEl ? Math.max(margin, headerEl.getBoundingClientRect().bottom + 8) : 90;
    const safeBottom = footerEl ? Math.min(vh - margin, footerEl.getBoundingClientRect().top - 8) : (vh - 160);
    const idealTop = rect.top + (rect.height - cardH) * 0.5;
    const clampedTop = Math.max(safeTop, Math.min(Math.max(safeTop, safeBottom - cardH), idealTop));

    if (rightSpace >= cardW + gap) {
      card.style.left = `${Math.round(rect.left + rect.width + gap)}px`;
      card.style.transform = 'none';
      card.style.top = `${Math.round(clampedTop)}px`;
      card.style.bottom = 'auto';
      return;
    }
    if (leftSpace >= cardW + gap) {
      card.style.left = `${Math.round(rect.left - cardW - gap)}px`;
      card.style.transform = 'none';
      card.style.top = `${Math.round(clampedTop)}px`;
      card.style.bottom = 'auto';
      return;
    }
  }

  // Standard centered horizontal layout (mobile, tablet, or HUD-target steps)
  card.style.left = '50%';
  card.style.transform = 'translateX(-50%)';
  const cardH = card.offsetHeight || 175;
  const spotTop = rect.top;
  const spotBottom = rect.top + rect.height;
  const spaceAbove = spotTop - margin;
  const spaceBelow = vh - spotBottom - margin;

  let chosenTop;
  if (step.calloutPosition === 'bottom' && !tutorialAwaitingNext) {
    if (spaceBelow >= cardH + gap) {
      chosenTop = spotBottom + gap;
    } else if (spaceAbove >= cardH + gap) {
      chosenTop = spotTop - cardH - gap;
    } else {
      chosenTop = Math.min(vh - cardH - margin, spotBottom + 8);
    }
  } else {
    if (spaceAbove >= cardH + gap) {
      chosenTop = Math.max(margin, spotTop - cardH - gap);
    } else if (spaceBelow >= cardH + gap) {
      chosenTop = spotBottom + gap;
    } else if (visual.mode === 'board') {
      chosenTop = margin;
    } else if (spaceAbove >= spaceBelow) {
      chosenTop = margin;
    } else {
      chosenTop = Math.max(margin, vh - cardH - margin);
    }
  }

  chosenTop = Math.max(margin, Math.min(vh - cardH - margin, chosenTop));
  card.style.top = `${Math.round(chosenTop)}px`;
  card.style.bottom = 'auto';
}

function syncTutorialHighlightGeometry(forceTransition = false) {
  if (!tutorialActive) return;
  const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
  if (!step) return;

  const spotlight = document.getElementById('tutorial-spotlight');
  const colHighlight = document.getElementById('tutorial-col-highlight');
  const colBadge = document.getElementById('tutorial-col-badge');
  const nextPrompt = document.getElementById('tutorial-next-prompt');
  if (!spotlight) return;

  const isPlayableStep = !!step.expectedAction && !tutorialAwaitingNext;
  const visual = resolveTutorialVisualTarget(step);

  if (forceTransition || visual.phaseKey !== _tutorialLastTargetPhaseKey) {
    _tutorialLastTargetPhaseKey = visual.phaseKey;
    triggerTutorialSpotlightTransition();

    if (nextPrompt && isPlayableStep) {
      const armed = isCurrentStepSubActionArmed(step);
      nextPrompt.textContent = (armed && step.armedPromptText)
        ? step.armedPromptText
        : (step.promptText || 'Next →');
    }
  }

  const isBusyWait = isPlayableStep && state.busy;
  spotlight.style.opacity = isBusyWait ? '0.25' : '1';

  const r = visual.rect;
  const spotKey = `${Math.round(r.left)}:${Math.round(r.top)}:${Math.round(r.width)}:${Math.round(r.height)}`;
  if (spotKey !== _tutorialLastSpotKey) {
    _tutorialLastSpotKey = spotKey;
    spotlight.style.left = `${Math.round(r.left)}px`;
    spotlight.style.top = `${Math.round(r.top)}px`;
    spotlight.style.width = `${Math.round(r.width)}px`;
    spotlight.style.height = `${Math.round(r.height)}px`;
    placeTutorialCalloutNonOverlapping(step, visual);
  }

  if (colHighlight) {
    if (visual.colRect && visual.highlightCol >= 0 && !isBusyWait && !tutorialAwaitingNext) {
      const cr = visual.colRect;
      const colKey = `${visual.highlightCol}:${Math.round(cr.left)}:${Math.round(cr.top)}:${Math.round(cr.width)}:${Math.round(cr.height)}`;
      colHighlight.classList.remove('hidden');
      if (colKey !== _tutorialLastColKey) {
        _tutorialLastColKey = colKey;
        colHighlight.style.left = `${Math.round(cr.left)}px`;
        colHighlight.style.top = `${Math.round(cr.top)}px`;
        colHighlight.style.width = `${Math.round(cr.width)}px`;
        colHighlight.style.height = `${Math.round(cr.height)}px`;
      }
      if (colBadge) {
        colBadge.textContent = `COL ${visual.highlightCol + 1}`;
      }
    } else {
      colHighlight.classList.add('hidden');
      _tutorialLastColKey = '';
    }
  }
}

function startTutorialFrameSync() {
  stopTutorialFrameSync();
  const tick = () => {
    if (!tutorialActive) {
      _tutorialSyncRafId = null;
      return;
    }
    syncTutorialHighlightGeometry(false);
    _tutorialSyncRafId = requestAnimationFrame(tick);
  };
  _tutorialSyncRafId = requestAnimationFrame(tick);
}

function renderTutorialStep() {
  if (!tutorialActive) return;
  const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
  if (!step) return;

  const tutOverlay = document.getElementById('tutorial-overlay');
  const spotlight = document.getElementById('tutorial-spotlight');
  const card = document.getElementById('tutorial-callout-card');
  const iconEl = document.getElementById('tutorial-step-icon');
  const counterEl = document.getElementById('tutorial-step-counter');
  const titleEl = document.getElementById('tutorial-step-title');
  const bodyEl = document.getElementById('tutorial-step-body');
  const prevBtn = document.getElementById('tutorial-prev-btn');
  const dotsEl = document.getElementById('tutorial-progress-dots');
  const nextPrompt = document.getElementById('tutorial-next-prompt');

  const review = tutorialAwaitingNext ? step.postMoveReview : null;
  const isPlayableStep = !!step.expectedAction && !tutorialAwaitingNext;

  if (tutOverlay) {
    tutOverlay.style.pointerEvents = isPlayableStep ? 'none' : 'auto';
  }
  if (card) {
    card.style.pointerEvents = 'auto';
  }

  if (spotlight) {
    spotlight.style.boxShadow = (!step.expectedAction)
      ? TUTORIAL_SCRIM_COMPLETE
      : TUTORIAL_SCRIM_LIGHT;
  }

  iconEl.textContent = step.icon;
  counterEl.textContent = review ? review.badge : step.badge;
  titleEl.textContent = review ? review.title : step.title;
  bodyEl.innerHTML = review ? review.body : step.body;

  if (prevBtn) {
    prevBtn.classList.add('hidden');
  }

  dotsEl.innerHTML = PLAYABLE_TUTORIAL_STEPS.map((_, i) => `
    <span class="w-1.5 h-1.5 rounded-full transition-all ${
      i === tutorialStepIdx
        ? 'w-4 bg-amber-400 shadow-[0_0_6px_#fbbf24]'
        : (i < tutorialStepIdx ? 'bg-teal-400/70' : 'bg-white/20')
    }"></span>
  `).join('');

  if (review) {
    nextPrompt.textContent = review.promptText || 'Tap for Next →';
  } else if (isPlayableStep) {
    const armed = isCurrentStepSubActionArmed(step);
    nextPrompt.textContent = (armed && step.armedPromptText)
      ? step.armedPromptText
      : (step.promptText || 'Next →');
  } else {
    nextPrompt.textContent = step.promptText || 'Start Real Run →';
  }

  nextPrompt.className = isPlayableStep
    ? 'px-3 py-1.5 rounded-xl bg-teal-500/25 border border-teal-400/60 text-teal-200 font-mono-code font-bold text-[10px] uppercase tracking-wider shadow-md cursor-pointer'
    : 'px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950 font-mono-code font-bold text-[10px] uppercase tracking-wider shadow-md animate-pulse cursor-pointer';

  _tutorialLastSpotKey = '';
  _tutorialLastColKey = '';
  syncTutorialHighlightGeometry(true);
  requestAnimationFrame(() => {
    _tutorialLastSpotKey = '';
    syncTutorialHighlightGeometry(false);
  });
}

function enterTutorialReviewPause() {
  if (!tutorialActive) return;
  const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
  if (!step || !step.postMoveReview) {
    advanceTutorialStep();
    return;
  }
  tutorialAwaitingNext = true;
  sfx.playHoverTick();
  setStatusBanner(true, "Inspect the board state, then tap 'Tap for Next →' to continue.");
  renderTutorialStep();
}

function runRealisticTutorialAIBlock(aiTargetCol, blockReasonToast, nextStepDelayMs = 720) {
  state.turn = AI;
  state.busy = true;
  clearActionSelection();
  updateColumnPreviewVisual(-1);
  setStatusBanner(false, "Grandmaster AI is calculating optimal block...");
  syncTutorialHighlightGeometry(false);

  setTimeout(() => {
    if (!tutorialActive) return;
    const r = aiEngine.getAvailableRow(state.board, aiTargetCol);
    if (r !== -1) {
      sfx.playWoodClack(false);
      spawnTokenMesh(r, aiTargetCol, AI);
      spawn3DShockwaveRing(r, aiTargetCol, 0x14b8a6, 2.0, 420);
    }
    if (blockReasonToast) {
      showToast(blockReasonToast, "🤖", 4200, "border-teal-400/70 text-teal-100");
    }
    state.stability = Math.max(1, state.stability - 1);

    setTimeout(() => {
      if (!tutorialActive) return;
      state.turn = PLAYER;
      state.turnNumber++;
      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
      enterTutorialReviewPause();
    }, nextStepDelayMs);
  }, 520);
}

function installPlayableTutorialHooksOnce() {
  if (tutorialHooksInstalled) return;
  tutorialHooksInstalled = true;

  const _origClearActionSelection = window.clearActionSelection || clearActionSelection;
  window.clearActionSelection = clearActionSelection = function() {
    const res = _origClearActionSelection();
    if (tutorialActive && !state.busy && !tutorialAwaitingNext) {
      _tutorialLastSpotKey = '';
      syncTutorialHighlightGeometry(true);
    }
    return res;
  };

  const _origToggleSelectCard = window.toggleSelectCard || toggleSelectCard;
  window.toggleSelectCard = toggleSelectCard = function(idx) {
    if (tutorialActive) {
      if (tutorialAwaitingNext) return;
      const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
      const exp = step && step.expectedAction;
      if (!exp || exp.type !== 'CAST_CARD') {
        showToast("Save your Arcane Cards for Step 3's combo!", "🃏");
        return;
      }
      const clickedCardId = state.hand[idx];
      if (clickedCardId !== exp.cardId) {
        showToast(exp.wrongCardToast || "Tap ⛏️ Spelunker's Pickaxe for this combo!", "⛏️");
        return;
      }
      _origToggleSelectCard(idx);
      if (state.selectedCardIdx !== null) {
        updateColumnPreviewVisual(exp.col);
        setStatusBanner(true, "Now tap Column 3 on the 3D board to shatter both Petrified Stones!");
      } else {
        setStatusBanner(true, "Tap ⛏️ Spelunker's Pickaxe in your Arcane Hand below!");
      }
      _tutorialLastSpotKey = '';
      syncTutorialHighlightGeometry(true);
      return;
    }
    return _origToggleSelectCard(idx);
  };

  const _origToggleSelectReserve = window.toggleSelectReserveToken || toggleSelectReserveToken;
  window.toggleSelectReserveToken = toggleSelectReserveToken = function(idx) {
    if (tutorialActive) {
      if (tutorialAwaitingNext) return;
      const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
      const exp = step && step.expectedAction;
      if (!exp || (exp.type !== 'DROP_RESERVE' && exp.type !== 'ANY_DROP_WIN')) {
        showToast("Follow the current training step first!", "🎒");
        return;
      }
      const clickedReserveId = state.reservePouch[idx];
      if (exp.type === 'DROP_RESERVE' && clickedReserveId !== exp.reserveId) {
        showToast(exp.wrongReserveToast || "Select the ⚓ Heavy Anvil Token first!", "⚓");
        return;
      }
      _origToggleSelectReserve(idx);
      if (state.selectedReserveIdx !== null) {
        updateColumnPreviewVisual(exp.col);
        setStatusBanner(true, `Now tap Column ${exp.col + 1} on the board to crush the AI's token!`);
      } else {
        setStatusBanner(true, "Tap the ⚓ Heavy Anvil socket in your Reserve Pouch below!");
      }
      _tutorialLastSpotKey = '';
      syncTutorialHighlightGeometry(true);
      return;
    }
    return _origToggleSelectReserve(idx);
  };

  const _origCommitColumnAction = window.commitColumnAction || commitColumnAction;
  window.commitColumnAction = commitColumnAction = function(col) {
    if (!tutorialActive) {
      return _origCommitColumnAction(col);
    }
    if (tutorialAwaitingNext) return;

    const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
    const exp = step && step.expectedAction;
    if (!exp) return;

    if (exp.type === 'DROP_RESERVE') {
      if (state.selectedReserveIdx === null || state.reservePouch[state.selectedReserveIdx] !== exp.reserveId) {
        sfx.playHoverTick();
        showToast(exp.wrongReserveToast, "⚓");
        return;
      }
    }
    if (exp.type === 'CAST_CARD') {
      if (state.selectedCardIdx === null || state.hand[state.selectedCardIdx] !== exp.cardId) {
        sfx.playHoverTick();
        showToast(exp.wrongCardToast, "⛏️");
        return;
      }
    }

    if (col !== exp.col) {
      sfx.playHoverTick();
      showToast(exp.wrongColToast || `Aim for Column ${exp.col + 1}!`, "🎯");
      updateColumnPreviewVisual(exp.col);
      return;
    }

    // STEP 1: Drop in Col 4 (c=3) -> hits Gilded Slot at (1, 3).
    // AI immediately blocks on top of your vertical stack at Col 4 (r=2, c=3)!
    if (exp.type === 'DROP_STANDARD') {
      if (state.selectedCardIdx !== null || state.selectedReserveIdx !== null) {
        clearActionSelection();
      }
      const r = aiEngine.getAvailableRow(state.board, col);
      sfx.playWoodClack(true);
      spawnTokenMesh(r, col, PLAYER);
      triggerSlotEnchantment(r, col, PLAYER);
      checkPlayerDropGambits(col);
      updateColumnPreviewVisual(-1);

      runRealisticTutorialAIBlock(
        3, // Col 4 (r=2, c=3) — AI immediately caps your vertical stack in Col 4!
        "🤖 AI capped Column 4 to block your vertical stack!",
        750
      );
      return;
    }

    // STEP 2: Deploy Heavy Anvil in Col 5 (c=4) -> crushes AI at (1, 4), placing Player at (1, 4).
    // AI sees you building on Row 2 ((1,3) & (1,4)) and immediately blocks at Col 6 (r=1, c=5)!
    if (exp.type === 'DROP_RESERVE') {
      const r = aiEngine.getAvailableRow(state.board, col);
      const rType = state.reservePouch[state.selectedReserveIdx];
      state.reservePouch.splice(state.selectedReserveIdx, 1);
      clearActionSelection();
      sfx.playWoodClack(true);
      executeReserveTokenDrop(r, col, rType);
      checkPlayerDropGambits(col);
      updateColumnPreviewVisual(-1);

      runRealisticTutorialAIBlock(
        5, // Col 6 (r=1, c=5) — AI immediately blocks your Row 2 expansion on the right!
        "🤖 AI blocked Column 6 to cut off your Row 2 line!",
        750
      );
      return;
    }

    // STEP 3: Cast Spelunker's Pickaxe on Column 3 (c=2) -> shatters BOTH Stones at (0,2) & (1,2),
    // compacting Player's (2,2) token down to (0,2) and leaving (1,2) wide open on the SAME turn!
    if (exp.type === 'CAST_CARD') {
      castCardOnColumn(state.selectedCardIdx, col);
      const waitPickaxeDone = () => {
        if (!tutorialActive) return;
        if (state.busy) {
          setTimeout(waitPickaxeDone, 80);
          return;
        }
        enterTutorialReviewPause();
      };
      setTimeout(waitPickaxeDone, 820);
      return;
    }

    // STEP 4: Winning Drop in Column 3 (c=2) -> lands at (1, 2) to connect Row 2: (1,1)-(1,2)-(1,3)-(1,4)!
    if (exp.type === 'ANY_DROP_WIN') {
      const r = aiEngine.getAvailableRow(state.board, col);
      sfx.playWoodClack(true);
      if (state.selectedReserveIdx !== null) {
        const rType = state.reservePouch[state.selectedReserveIdx];
        state.reservePouch.splice(state.selectedReserveIdx, 1);
        clearActionSelection();
        executeReserveTokenDrop(r, col, rType);
      } else {
        spawnTokenMesh(r, col, PLAYER);
        triggerSlotEnchantment(r, col, PLAYER);
      }
      checkPlayerDropGambits(col);
      updateColumnPreviewVisual(-1);

      const winLine = aiEngine.findWinningLine(state.board, PLAYER);
      if (winLine) {
        highlightWinningLine(winLine);
      }
      state.busy = true;
      const speedBonus = Math.max(0, state.stability);
      const totalEarned = 3 + speedBonus;
      state.gold += totalEarned;
      sfx.playResultChime(true);
      triggerHaptic([40, 30, 70]);
      spawnFloatingPop(`🏆 Training Clear! +$${totalEarned} Gold!`, 'text-amber-300', 5000);
      updateHUD();
      setStatusBanner(true, `🎉 Connect 4! Earned +$${totalEarned} Gold ($3 Base + $${speedBonus} Stability Bonus)!`);

      setTimeout(() => {
        if (!tutorialActive) return;
        state.busy = false;
        enterTutorialReviewPause();
      }, 720);
    }
  };
}

function startTutorialSequence() {
  installPlayableTutorialHooksOnce();

  const wasInDuel = typeof isDuelModeActive === 'function' && isDuelModeActive();
  if (wasInDuel) {
    if (typeof teardownDuelNetwork === 'function') teardownDuelNetwork();
    if (typeof state !== 'undefined' && state) {
      state.duelMode = typeof createInactiveDuelState === 'function' ? createInactiveDuelState() : null;
      if (state.runMode === 'duel') state.runMode = 'standard';
    }
    if (typeof ghostMat !== 'undefined' && ghostMat) {
      ghostMat.color.setHex(0xfde047);
      ghostMat.emissive.setHex(0xf59e0b);
    }
  } else if (
    !tutorialActive &&
    typeof runPersistence !== 'undefined' &&
    runPersistence &&
    typeof runPersistence.saveRun === 'function'
  ) {
    try { runPersistence.saveRun(); } catch (_) {}
  }

  setTutorialActiveState(true);
  tutorialStepIdx = 0;
  tutorialAwaitingNext = false;
  _tutorialLastSpotKey = '';
  _tutorialLastColKey = '';
  _tutorialLastTargetPhaseKey = '';

  if (typeof clearFloorIntroAndModalLocks === 'function') {
    clearFloorIntroAndModalLocks();
  }
  [
    'bazaar-modal',
    'boss-chest-modal',
    'roulette-modal',
    'gameover-modal',
    'info-sheet-modal',
    'duel-lobby-modal',
    'duel-round-modal',
    'difficulty-modal',
    'settings-modal',
    'mobile-run-sheet',
    'relic-drawer-sheet'
  ].forEach((id) => document.getElementById(id)?.classList.add('hidden'));

  // Preserve & lock any existing saved run before setupPlayableTutorialBoard() resets state
  if (
    typeof runPersistence !== 'undefined' &&
    runPersistence &&
    typeof runPersistence.captureBootCheckpointBeforeInit === 'function'
  ) {
    runPersistence.captureBootCheckpointBeforeInit();
  }

  sfx.playCardChime();
  triggerHaptic([20, 25]);

  const introOverlay = document.getElementById('intro-sequence-overlay');
  if (introOverlay) {
    introOverlay.style.opacity = '0';
    introOverlay.style.pointerEvents = 'none';
    setTimeout(() => introOverlay.classList.add('hidden'), 420);
  }

  dismissAllActiveNotifications();
  setupPlayableTutorialBoard();

  const tutOverlay = document.getElementById('tutorial-overlay');
  tutOverlay.classList.remove('hidden');
  renderTutorialStep();
  startTutorialFrameSync();
}

function advanceTutorialStep() {
  if (!tutorialActive) return;
  tutorialAwaitingNext = false;
  if (tutorialStepIdx < PLAYABLE_TUTORIAL_STEPS.length - 1) {
    tutorialStepIdx++;
    const nextStep = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
    const isFinal = tutorialStepIdx === PLAYABLE_TUTORIAL_STEPS.length - 1;
    sfx.playTutorialStepBlip(tutorialStepIdx, isFinal);
    triggerHaptic(18);
    renderTutorialStep();

    if (nextStep && nextStep.expectedAction && typeof nextStep.expectedAction.col === 'number') {
      if (nextStep.targetType === 'board') {
        updateColumnPreviewVisual(nextStep.expectedAction.col);
        if (nextStep.id === 'step4_winning_drop') {
          setStatusBanner(true, "TRAINING STEP 4: It's still your turn! Drop in Column 3 to score Connect 4!");
        }
      }
    }
  } else {
    sfx.playTutorialStepBlip(tutorialStepIdx, true);
    triggerHaptic([25, 30, 45]);
    finishTutorialSequence(false);
  }
}

function stepBackTutorial() {
  if (!tutorialActive) return;
}

function finishTutorialSequence(returnToTitle = false) {
  setTutorialActiveState(false);
  const tutOverlay = document.getElementById('tutorial-overlay');
  const colHighlight = document.getElementById('tutorial-col-highlight');
  if (colHighlight) colHighlight.classList.add('hidden');
  if (tutOverlay) {
    tutOverlay.classList.add('hidden');
    tutOverlay.style.pointerEvents = 'auto';
  }

  dismissAllActiveNotifications();

  // If a saved run exists when hitting "Start Real Run ->", show the Continue
  // Saved Delve prompt first before opening the Difficulty Modal!
  if (
    typeof runPersistence !== 'undefined' &&
    runPersistence &&
    typeof runPersistence.hasSavedRun === 'function' &&
    runPersistence.hasSavedRun()
  ) {
    if (typeof runPersistence.dismissAnyTitleOrSplashOverlays === 'function') {
      runPersistence.dismissAnyTitleOrSplashOverlays();
    }
    runPersistence.promptResumeIfAvailable(() => {
      initNewRun();
      startFloorMatch(false);
      openDifficultyModal(false);
    });
    return;
  }

  initNewRun();
  startFloorMatch(false);

  if (returnToTitle) {
    if (typeof returnToTitleScreen === 'function') {
      returnToTitleScreen();
    } else {
      const introOverlay = document.getElementById('intro-sequence-overlay');
      if (introOverlay) {
        introOverlay.classList.remove('hidden');
        requestAnimationFrame(() => {
          introOverlay.style.opacity = '1';
          introOverlay.style.pointerEvents = 'auto';
        });
      }
    }
  } else {
    openDifficultyModal(false);
  }
}

(function bindTutorialEvents() {
  const tutOverlay = document.getElementById('tutorial-overlay');
  const card = document.getElementById('tutorial-callout-card');
  const nextPrompt = document.getElementById('tutorial-next-prompt');
  const skipBtn = document.getElementById('tutorial-skip-btn');

  if (tutOverlay) {
    tutOverlay.addEventListener('click', (e) => {
      if (e.target.closest('#tutorial-skip-btn')) return;
      const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
      if (tutorialAwaitingNext || (step && !step.expectedAction)) {
        advanceTutorialStep();
      }
    });
  }

  if (nextPrompt) {
    nextPrompt.addEventListener('click', (e) => {
      e.stopPropagation();
      const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
      if (tutorialAwaitingNext || (step && !step.expectedAction)) {
        advanceTutorialStep();
      } else if (step && step.expectedAction) {
        const exp = step.expectedAction;
        const armed = isCurrentStepSubActionArmed(step);
        if (exp.type === 'DROP_RESERVE' && !armed) {
          showToast(exp.wrongReserveToast || 'Tap the glowing Heavy Anvil socket below!', '⚓');
        } else if (exp.type === 'CAST_CARD' && !armed) {
          showToast(exp.wrongCardToast || "Tap Spelunker's Pickaxe in your Arcane Hand below!", '⛏️');
        } else {
          updateColumnPreviewVisual(exp.col);
          showToast(exp.wrongColToast || `Tap Column ${exp.col + 1} on the 3D board!`, '🎯');
        }
      }
    });
  }

  if (card) {
    card.addEventListener('click', (e) => {
      if (e.target.closest('#tutorial-skip-btn')) return;
      const step = PLAYABLE_TUTORIAL_STEPS[tutorialStepIdx];
      if (tutorialAwaitingNext || (step && !step.expectedAction)) {
        advanceTutorialStep();
      }
    });
  }

  if (skipBtn) {
    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.playHoverTick();
      finishTutorialSequence(false);
    });
  }

  window.addEventListener('resize', () => {
    if (tutorialActive) {
      _tutorialLastSpotKey = '';
      _tutorialLastColKey = '';
      syncTutorialHighlightGeometry(false);
    }
  });
})();
