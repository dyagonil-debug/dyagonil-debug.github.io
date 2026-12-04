// ============================================================================
// CORE BOARD MECHANICS, CARD CASTING, RESERVE DROPS & BOSS ABILITIES (js/engine/boardLogic.js)
// ============================================================================

function runCardVFXWithCallback(vfxFn, argsWithoutCb, durationMs, onComplete) {
  let completed = false;
  const sessionEpoch = (typeof state !== 'undefined' && state) ? (state._matchSessionId || 0) : 0;
  const finish = () => {
    if (completed) return;
    completed = true;
    if (typeof state !== 'undefined' && state && (state._matchSessionId || 0) !== sessionEpoch) return;
    if (typeof onComplete === 'function') onComplete();
  };

  if (typeof vfxFn === 'function') {
    try {
      vfxFn(...argsWithoutCb, finish);
    } catch (err) {
      console.warn('[C4 VFX] Fallback triggered for card VFX:', err);
    }
    const tid = setTimeout(finish, durationMs + 120);
    if (tid === 1 && typeof navigator !== 'undefined' && String(navigator.vibrate).includes('vibrate() {}')) {
      finish();
    }
  } else {
    finish();
  }
}

function drawBonusCards(count = 1) {
  const effHand = typeof getEffectiveHandSize === 'function' ? getEffectiveHandSize() : state.handSize;
  const neededAllowance = Math.max(0, Math.min(6, state.hand.length + count) - effHand);
  drawCards(count, neededAllowance);
}

function finalizeChoreographedCard() {
  if (resolvePostCardWinState()) return;
  if (aiEngine.isBoardFull(state.board)) {
    handleDraw();
    return;
  }
  state.busy = false;
  updateHUD();
  updateTelemetryBadges();
  if (typeof isDuelModeActive === 'function' && isDuelModeActive() && typeof updateDuelStatusBanner === 'function') {
    updateDuelStatusBanner();
  } else {
    setStatusBanner(true, 'Your Turn • Drag across columns to aim');
  }
}

function getPlayableColumns(board = state.board) {
  const cols = [];
  for (let c = 0; c < COLS; c++) {
    if (aiEngine.getAvailableRow(board, c) !== -1) {
      cols.push(c);
    }
  }
  return cols;
}

function triggerSettledColumnEnchantments(col) {
  for (let r = 0; r < ROWS; r++) {
    const cell = state.board[r][col];
    if (
      (cell === PLAYER || cell === WILD || cell === AI) &&
      state.enchantGrid[r] &&
      state.enchantGrid[r][col] !== ENCHANT_TYPES.NONE
    ) {
      triggerSlotEnchantment(r, col, cell === AI ? AI : PLAYER);
    }
  }
}

function triggerSettledBoardEnchantments() {
  for (let c = 0; c < COLS; c++) {
    triggerSettledColumnEnchantments(c);
  }
}

function consumeCardAndClearSelection(handIdx, effCost) {
  state.mana -= effCost;
  consumeHandCardCopy(handIdx);
  clearActionSelection();
  updateColumnPreviewVisual(-1);
  updateHUD();
}

function resolvePostCardWinState() {
  if (typeof aiEngine.checkWinState === 'function') {
    const winState = aiEngine.checkWinState(state.board, PLAYER);
    if (winState) {
      if (winState.winner === PLAYER) {
        handleFloorVictory(winState.line, winState.combo);
        return true;
      }
      if (winState.winner === AI) {
        handleFloorDefeat(winState.line);
        return true;
      }
    }
    return false;
  }

  const pWin = aiEngine.findWinningLine(state.board, PLAYER);
  if (pWin) {
    handleFloorVictory(pWin);
    return true;
  }
  const aWin = aiEngine.findWinningLine(state.board, AI);
  if (aWin) {
    handleFloorDefeat(aWin);
    return true;
  }
  return false;
}

// Triggered whenever ANY token is shattered (cards, bombs, anvils, stalactite collapse)
function onTokenShattered(count = 1) {
  sfx.playShatterCrunch();
  state.shatterCounter += count;
  if (typeof recordTokenShatterStat === 'function') {
    recordTokenShatterStat(count);
  }
  if (typeof hasRunMutator === 'function' && hasRunMutator('petrified_canopy') && count > 0) {
    state.gold += count;
    spawnFloatingPop(`🪨 Petrified Canopy: +$${count} Gold!`, 'text-stone-200', 4400);
  }

  if (state.loadoutId === 'bloodletter' && (state.bloodletterHealCountThisTurn || 0) < 2) {
    const healCap = Math.min(count, 2 - (state.bloodletterHealCountThisTurn || 0));
    if (healCap > 0) {
      state.bloodletterHealCountThisTurn = (state.bloodletterHealCountThisTurn || 0) + healCap;
      state.stability += healCap;
      spawnFloatingPop(`🩸 Sanguine Harvest: +${healCap} Stability!`, 'text-rose-300', 4800);
    }
  }

  if (state.loadoutId === 'bastion') {
    const bastionGold = Math.min(2, Math.max(1, count));
    state.gold += bastionGold;
    sfx.playCoinDing();
    spawnFloatingPop(`🛡️ Bedrock Fortitude: +$${bastionGold} Gold!`, 'text-sky-300', 4800);
  }

  if (hasGambit('obsidian_cat')) {
    const bonus = 2;
    state.gold += bonus;
    sfx.playCatMeowSlash(false);
    pulseGambitBadgeInHUD('obsidian_cat');
    spawnFloatingPop(`🐈‍⬛ Obsidian Cat Gambit: +$${bonus} Gold!`, 'text-amber-300', 5000);
  }

  if (hasGambit('blast_goggles') && !state.blastGogglesUsedThisTurn) {
    state.blastGogglesUsedThisTurn = true;
    state.mana = Math.min(state.maxMana + 2, state.mana + 1);
    state.stability += 1;
    pulseGambitBadgeInHUD('blast_goggles');
    spawnFloatingPop('🥽 Sapper Goggles: +1 Mana & +1 Stab!', 'text-sky-300', 4800);
  }

  if (hasGambit('crimson_chalice')) {
    const remStabCap = Math.max(0, 2 - (state.crimsonChaliceHealThisTurn || 0));
    const stabGain = Math.min(count, remStabCap);
    const goldGain = Math.min(2, Math.max(1, count));
    state.crimsonChaliceHealThisTurn = (state.crimsonChaliceHealThisTurn || 0) + stabGain;
    state.stability += stabGain;
    state.gold += goldGain;
    pulseGambitBadgeInHUD('crimson_chalice');
    spawnFloatingPop(
      stabGain > 0
        ? `🍷 Crimson Chalice: +${stabGain} Stab & +$${goldGain}!`
        : `🍷 Crimson Chalice: +$${goldGain} Gold! (Stab Cap)`,
      'text-rose-300',
      5000
    );
  }

  while (hasGambit('jalapeno_overdrive') && state.shatterCounter >= 2) {
    const aiCells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === AI) aiCells.push([r, c]);
      }
    }
    if (aiCells.length === 0) break;
    state.shatterCounter -= 2;
    const [tr, tc] = aiCells[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * aiCells.length)];
    state.board[tr][tc] = PLAYER;
    rebuildBoardMeshes([tc]);
    sfx.playHibachiSizzle();
    pulseGambitBadgeInHUD('jalapeno_overdrive');
    spawn3DShockwaveRing(tr, tc, 0xf43f5e, 2.5, 500);
    spawn3DParticleBurst(tr, tc, 0xf97316, 18, 0.13, 520, 'cone');
    showToast(
      '🔥 Jalapeño Overdrive Synergy: Shattered 2 tokens & converted an AI token to your color!',
      '🌶️',
      5500,
      'border-rose-400/70 text-rose-100'
    );
  }
  updateHUD();
}

function startFloorMatch(showIntroScreen = true) {
  const isRetryingNow = !!state._isRetryingFloor;
  state._isRetryingFloor = false;
  state.bazaarRerollCountThisFloor = 0;
  if (typeof reseedForStage === 'function') {
    const varyOnRetry = isRetryingNow && state.runMode === 'standard';
    const retrySuffix = varyOnRetry ? `:retry:${(state._floorRetrySeq = (state._floorRetrySeq || 0) + 1)}` : '';
    reseedForStage(`floor:${state.floorIdx}${retrySuffix}`);
  }
  if (!Array.isArray(state.shuffledBossPool) || state.shuffledBossPool.length < 5) {
    const easyPick = shuffle(BOSS_POOLS_BY_ACT.EASY)[0];
    const mediumPick = shuffle(BOSS_POOLS_BY_ACT.MEDIUM)[0];
    const hardPick = shuffle(BOSS_POOLS_BY_ACT.HARD)[0];
    const act4Pick = shuffle(BOSS_POOLS_BY_ACT.ACT4)[0];
    const finalPick = shuffle(BOSS_POOLS_BY_ACT.FINAL)[0];
    state.shuffledBossPool = [
      (state.shuffledBossPool && state.shuffledBossPool[0]) || easyPick,
      (state.shuffledBossPool && state.shuffledBossPool[1]) || mediumPick,
      (state.shuffledBossPool && state.shuffledBossPool[2]) || hardPick,
      (state.shuffledBossPool && state.shuffledBossPool[3]) || act4Pick,
      (state.shuffledBossPool && state.shuffledBossPool[4]) || finalPick
    ];
  }
  if (!Array.isArray(state.shuffledTopologyPool) || state.shuffledTopologyPool.length < BOARD_TOPOLOGIES.length) {
    state.shuffledTopologyPool = shuffle(BOARD_TOPOLOGIES);
  }
  if (typeof setActiveBoardCols === 'function') {
    setActiveBoardCols(7);
  }
  state.isCarouselRotating = false;
  state.tesseractPhase2ComboUsed = false;
  state.isCylinderPhase = false;
  state.isCylinderLowering = false;
  state.isCylinderRotationPaused = false;
  state.cylinderDropOffsetY = 0;
  state.cylinderAngle = 0;
  state.etherealPlaneActive = false;
  if (state._preVoidFlameSnapshot) {
    state.gambits = [...state._preVoidFlameSnapshot.gambits];
    state.maxGambitSlots = state._preVoidFlameSnapshot.maxGambitSlots;
    state.reservePouch = [...state._preVoidFlameSnapshot.reservePouch];
    state.reservePouchUnlocked = state._preVoidFlameSnapshot.reservePouchUnlocked;
    state.masterDeck = [...state._preVoidFlameSnapshot.masterDeck];
    state.maxMana = state._preVoidFlameSnapshot.maxMana;
    state.handSize = state._preVoidFlameSnapshot.handSize;
    state._preVoidFlameSnapshot = null;
  }
  state.voidFlamePurged = false;
  if (typeof resetCavernFromEtherealPlane === 'function') {
    resetCavernFromEtherealPlane();
  }
  const floorData = getFloorConfig(state.floorIdx);
  const topo = getFloorTopology(state.floorIdx);
  state.currentTopology = topo;
  state.boardMask = topo.mask;
  const mods = state.nextFloorModifiers;

  state._matchSessionId = (state._matchSessionId || 0) + 1;
  if (typeof document !== 'undefined') {
    document.getElementById('gameover-modal')?.classList.add('hidden');
  }
  if (typeof clearActive3DVFX === 'function') {
    clearActive3DVFX();
  }
  clearThreeGroup(tokensGroup);

  state.board = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => (topo.mask[r][c] ? EMPTY : VOID_CELL))
  );
  state.meshes = createGrid(ROWS, COLS, null);

  rebuild3DBoardGeometry(topo.mask);

  state.bossMaxHp = floorData.isBoss ? (floorData.maxHp || 2) : 1;
  state.bossHp = state.bossMaxHp;
  state.turn = PLAYER;
  state.turnNumber = 1;
  const canaryStabBonus =
    (hasGambit('lucky_rabbit_paw') ? 2 : 0) +
    (hasGambit('miner_helmet') ? 1 : 0) +
    (hasGambit('phoenix_cinder') ? 2 : 0) +
    ((floorData.isBoss && hasGambit('blood_anvil_crest')) ? 3 : 0);
  state.stability = Math.max(4, floorData.stability + (mods.bonusStability || 0) + canaryStabBonus);
  if (hasGambit('gilded_pickaxe_head')) {
    state.gold += 2;
  }
  state.busy = false;
  state.gameOver = false;
  state.intermissionStage = 'none';
  state.runDefeated = false;
  state.runComplete = false;
  state.previewCol = -1;
  state.selectedCardIdx = null;
  state.selectedReserveIdx = null;
  state.catNineLivesUsed = false;
  state.lastDroppedCols = [];
  state.lastDescDroppedCols = [];
  state.chalkBagUsedThisFloor = false;
  state.auricPickUsedThisFloor = false;
  state.ouroborosEchoUsedThisFloor = false;
  state.phoenixCinderUsedThisFloor = false;
  state.lodestoneRingUsedThisTurn = false;
  state.blastGogglesUsedThisTurn = false;
  state.cardsCastThisTurn = 0;
  state.bellowsTriggeredThisTurn = false;
  state.firstCol4DropDoneThisFloor = false;
  state.col4GoldDropsThisFloor = 0;
  state.firstCardCastDoneThisFloor = false;
  state.bloodletterHealCountThisTurn = 0;
  state.crimsonChaliceHealThisTurn = 0;
  state.daliDiscountUsedThisTurn = false;
  const mutGremlinTax = (typeof hasRunMutator === 'function' && hasRunMutator('gremlin_syndicate')) ? 0.20 : 0;
  state.activeGremlinBountyTax = Math.min(0.75, Math.max(0, (mods.gremlinBountyTax || 0) + mutGremlinTax));
  if (state.floorIdx % 3 === 0) {
    const spelunkerFree = state.loadoutId === 'spelunker' ? 1 : 0;
    const synFree = (typeof hasRunMutator === 'function' && hasRunMutator('gremlin_syndicate')) ? 1 : 0;
    if (spelunkerFree + synFree > 0) {
      state.freeRerollsRemaining = Math.max(state.freeRerollsRemaining || 0, spelunkerFree + synFree);
    }
  }
  state.bossMarkedCol = [2, 3, 4][Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * 3)];
  state.forceBossRetaliationThisTurn = false;
  boardGroup.rotation.set(0, 0, 0);
  boardGroup.position.set(0, 0, 0);

  const bossActIdx = Math.floor(state.floorIdx / 3);
  const bossBgmModes = ['boss1', 'boss2', 'boss3', 'boss4', 'boss5'];
  const targetBgmMode = floorData.isBoss
    ? (bossBgmModes[Math.min(4, bossActIdx)] || 'boss1')
    : 'cavern';
  if (!showIntroScreen) {
    bgm.setMode(targetBgmMode);
  }

  if (typeof updateCavernAesthetics === 'function') {
    updateCavernAesthetics();
  }
  if (floorData.isBoss) {
    showToast(`💀 BOSS F${floorData.floor}: ${floorData.boss} • Board: ${topo.name}!`, topo.icon);
  } else if (floorData.isPreBoss) {
    showToast(`⚔️ PRE-BOSS VANGUARD • Warped Board: ${topo.name}!`, topo.icon);
  }

  colHighlightMesh.visible = false;
  ghostToken.visible = false;
  document.getElementById('confirm-drop-btn').classList.add('hidden');
  document.getElementById('action-inspector').classList.add('hidden');

  generateSlotEnchantments();
  if (typeof applyAscensionFloorStartRules === 'function') {
    applyAscensionFloorStartRules(floorData);
  }

  // Initialize 4 Parallel Tesseract Boards with 4 distinct procedural topologies if fighting the Act V Final Boss
  const isTesseractBoss = floorData.isBoss && floorData.bossArchetype && floorData.bossArchetype.id === 'sovereign_tesseract';
  if (isTesseractBoss) {
    const cloneGrid2D = (g) => g.map((row) => row.slice());
    state.tesseractBoards = [];
    state.activeTesseractBoardIdx = 0;
    const boardLabels = ['Board I (Alpha)', 'Board II (Beta)', 'Board III (Gamma)', 'Board IV (Omega)'];
    const topoPool = (Array.isArray(state.shuffledTopologyPool) && state.shuffledTopologyPool.length >= 4)
      ? state.shuffledTopologyPool
      : shuffle(BOARD_TOPOLOGIES);

    for (let bIdx = 0; bIdx < 4; bIdx++) {
      const pick = topoPool[bIdx % topoPool.length];
      const builtMask = pick.buildMask();
      const boardTopo = {
        id: pick.id,
        name: pick.name,
        icon: pick.icon,
        desc: pick.desc,
        loreDesc: (typeof TOPOLOGY_LORE_HINTS !== 'undefined' && TOPOLOGY_LORE_HINTS[pick.id]) || pick.loreDesc || pick.desc,
        isProcedural: true,
        isAsymmetrical: !!pick.isAsymmetrical,
        mask: cloneGrid2D(builtMask)
      };
      state.boardMask = cloneGrid2D(builtMask);
      state.board = Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (_, c) => (builtMask[r][c] ? EMPTY : VOID_CELL))
      );
      generateSlotEnchantments();
      state.tesseractBoards.push({
        originalIdx: bIdx,
        label: boardLabels[bIdx],
        isShattered: false,
        topology: boardTopo,
        boardMask: cloneGrid2D(builtMask),
        board: cloneGrid2D(state.board),
        enchantGrid: cloneGrid2D(state.enchantGrid)
      });
    }
    // Restore Board I (index 0) as the starting active board
    state.currentTopology = state.tesseractBoards[0].topology;
    state.boardMask = cloneGrid2D(state.tesseractBoards[0].boardMask);
    state.board = cloneGrid2D(state.tesseractBoards[0].board);
    state.enchantGrid = cloneGrid2D(state.tesseractBoards[0].enchantGrid);
    rebuild3DBoardGeometry(state.boardMask);
    rebuildEnchantmentRings();
  } else {
    state.tesseractBoards = [];
    state.activeTesseractBoardIdx = 0;
  }

  const diff = getActiveDifficulty();
  const bastionBonusStone = state.loadoutId === 'bastion' ? 1 : 0;
  const canopyStones = (typeof hasRunMutator === 'function' && hasRunMutator('petrified_canopy')) ? 2 : 0;
  const totalStartStones = (mods.caveInStones || 0) + (diff.preSpawnStones || 0) + bastionBonusStone + canopyStones;
  if (totalStartStones > 0) {
    for (let i = 0; i < totalStartStones; i++) {
      const validCols = getPlayableColumns();
      if (validCols.length > 0) {
        const rc = validCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * validCols.length)];
        const rr = aiEngine.getAvailableRow(state.board, rc);
        spawnTokenMesh(rr, rc, STONE);
      }
    }
    if (mods.caveInStones > 0) {
      showToast(`☄️ Cave-In Hazard dropped ${totalStartStones} Petrified Stone(s)!`, '🪨');
    }
  }

  const bossBonusHeadstart = (floorData.isBoss && state.floorIdx >= 5) ? (diff.bossHeadstartTokens || 0) : 0;
  const mutBossHeadstart = (floorData.isBoss && typeof hasRunMutator === 'function' && hasRunMutator('prismatic_convergence')) ? 1 : 0;
  const totalHeadstart = (mods.aiHeadstartTokens || 0) + bossBonusHeadstart + mutBossHeadstart;
  if (totalHeadstart > 0) {
    const safeSpreadOrder = [1, 5, 3, 0, 6, 2, 4];
    let dropped = 0;
    for (let pass = 0; pass < 2 && dropped < totalHeadstart; pass++) {
      for (const sc of safeSpreadOrder) {
        if (dropped >= totalHeadstart || sc >= COLS) break;
        const rr = aiEngine.getAvailableRow(state.board, sc);
        if (rr === -1) continue;
        state.board[rr][sc] = AI;
        const createsPreWin = !!aiEngine.findWinningLine(state.board, AI);
        const createsOpenRow0Triplet =
          rr === 0 &&
          ((sc >= 2 && state.board[0][sc - 1] === AI && state.board[0][sc - 2] === AI) ||
           (sc >= 1 && sc + 1 < COLS && state.board[0][sc - 1] === AI && state.board[0][sc + 1] === AI) ||
           (sc + 2 < COLS && state.board[0][sc + 1] === AI && state.board[0][sc + 2] === AI));
        state.board[rr][sc] = EMPTY;
        if (createsPreWin || (pass === 0 && createsOpenRow0Triplet)) continue;
        spawnTokenMesh(rr, sc, AI);
        dropped++;
      }
    }
    showToast(`🤖 Opponent Headstart: AI deployed ${dropped} opening token(s)!`, '⚠️');
  }

  if (isTesseractBoss && typeof saveCurrentTesseractBoardState === 'function') {
    saveCurrentTesseractBoardState();
  }

  state.drawPile = shuffle(state.masterDeck.slice());
  state.discardPile = [];
  state.hand = [];
  const extraOpeningDraws =
    (hasGambit('jeweler_loupe') ? 1 : 0) +
    (hasGambit('crown_of_magnificence') ? 1 : 0);
  const effHand = typeof getEffectiveHandSize === 'function' ? getEffectiveHandSize() : state.handSize;
  drawCards(effHand + extraOpeningDraws, extraOpeningDraws);

  state.shroomDropCounter = 0;
  state.dynamoDropCounter = 0;
  state.mana = Math.max(
    0,
    state.maxMana +
      (hasGambit('jalapeno_overdrive') ? 1 : 0) +
      (hasGambit('sacred_heart_prism') ? 1 : 0) +
      (hasGambit('alkahest_vial') ? 1 : 0) +
      (hasGambit('ouroboros_signet') ? 1 : 0) +
      (hasGambit('crown_of_magnificence') ? 1 : 0) +
      (mods.bonusMana || 0)
  );

  const latchedGremlinTax = state.activeGremlinBountyTax || 0;
  state.nextFloorModifiers = createDefaultFloorModifiers();
  if (latchedGremlinTax > 0) {
    showToast(`👺 Gremlin Bounty Lien Active: -${Math.round(latchedGremlinTax * 100)}% clear bounty on this floor!`, '👺');
  }

  updateHUD();
  updateTelemetryBadges();
  setStatusBanner(
    true,
    floorData.isBoss
      ? `⚠️ BOSS (${topo.name}): ${floorData.bossArchetype.shortTelegraph}`
      : (floorData.isPreBoss
        ? `⚔️ Pre-Boss Board: ${topo.name} — Aim carefully!`
        : 'Tap or slide across columns to aim • Tap again to drop')
  );

  if (showIntroScreen) {
    playFloorIntroTransition(floorData, topo, targetBgmMode);
  }
}

// Trigger Slot Enchantment when a token lands on (r, c)
function triggerSlotEnchantment(r, c, actor) {
  if (!state.enchantGrid || !state.enchantGrid[r]) return;
  const eType = state.enchantGrid[r][c];
  if (!eType) return;

  state.enchantGrid[r][c] = ENCHANT_TYPES.NONE;
  rebuildEnchantmentRings();

  const colNum = c + 1;

  if (eType === ENCHANT_TYPES.GILDED) {
    if (actor === PLAYER) {
      const gildedBonus = hasGambit('amber_flea') ? 4 : 3;
      state.gold += gildedBonus;
      sfx.playCoinDing();
      if (hasGambit('amber_flea')) pulseGambitBadgeInHUD('amber_flea');
      spawnFloatingPop(`🪙 Gilded Slot: +$${gildedBonus} Gold!`, 'text-amber-300', 5200);
      spawnSlotBonusCallout(
        r, c, '🪙', 'Gilded Slot Triggered!',
        `You gained +$${gildedBonus} Bonus Gold Coins immediately.`,
        'border-yellow-400/80', 'bg-yellow-400 text-stone-950', 4800
      );
      showToast(`Gilded Slot Acquired (Col ${colNum}): +$${gildedBonus} Bonus Gold added to your pouch!`, '🪙', 5500, 'border-yellow-400/75 text-yellow-100');
    } else {
      spawnSlotBonusCallout(
        r, c, '⚠️', 'AI Claimed Gilded Slot',
        `The opponent denied your Gilded slot in Col ${colNum}.`,
        'border-amber-500/60', 'bg-amber-500 text-stone-950', 4500
      );
      showToast(`AI looted the Gilded Slot in Col ${colNum}!`, '🪙', 5000);
    }
  } else if (eType === ENCHANT_TYPES.SPICE) {
    if (actor === PLAYER) {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      let charredMsg = 'Restored +1 Mana Crystal!';
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = state.isCylinderPhase ? ((c + dc + COLS) % COLS) : (c + dc);
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.board[nr][nc] === AI) {
          state.board[nr][nc] = EMPTY;
          applyColumnGravity(nc);
          rebuildBoardMeshes();
          onTokenShattered(1);
          charredMsg = '+1 Mana Crystal & charred an adjacent AI token!';
          break;
        }
      }
      spawnFloatingPop('🌶️ Volatile Spice: +1 Mana!', 'text-rose-300', 5200);
      spawnSlotBonusCallout(r, c, '🌶️', 'Volatile Spice Slot!', charredMsg, 'border-rose-400/85', 'bg-rose-500 text-white', 4800);
      showToast(`Volatile Spice Slot Acquired: ${charredMsg}`, '🔥', 5500, 'border-rose-400/75 text-rose-100');
    } else {
      showToast(`AI neutralized the Volatile Spice Slot in Col ${colNum}.`, '🌶️', 4800);
    }
  } else if (eType === ENCHANT_TYPES.WEB) {
    if (actor === AI) {
      state.board[r][c] = STONE;
      rebuildBoardMeshes();
      if (hasGambit('spider_brooch')) {
        state.gold += 3;
        drawBonusCards(1);
        sfx.playCoinDing();
        pulseGambitBadgeInHUD('spider_brooch');
        spawnFloatingPop('🕷️ Brood Brooch: +$3 Gold & +1 Card!', 'text-purple-300', 5000);
      }
      spawnSlotBonusCallout(
        r, c, '🕸️', 'Spider Web Trap Sprung!',
        `AI token in Col ${colNum} was petrified into neutral stone!`,
        'border-purple-400/80', 'bg-purple-500 text-white', 4800
      );
      showToast("🕸️ Spider Web Slot petrified the AI's token into neutral blocker stone!", '🪵', 5500, 'border-purple-400/75 text-purple-100');
    } else {
      state.stability += 1;
      spawnFloatingPop('🕸️ Web Slot: +1 Seismic Stability!', 'text-purple-300', 5200);
      spawnSlotBonusCallout(
        r, c, '🕸️', 'Spider Web Slot Reinforced!',
        'Restored +1 Seismic Stability turn (+$1 speed bonus).',
        'border-purple-400/80', 'bg-purple-500 text-white', 4800
      );
      showToast('Spider Web Slot Acquired: Reinforced cavern ceiling for +1 Seismic Stability!', '🕸️', 5500, 'border-purple-400/75 text-purple-100');
    }
  } else if (eType === ENCHANT_TYPES.AMPLIFIER) {
    state.board[r][c] = WILD;
    if (hasGambit('void_prism_monocle')) {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      state.gold += 2;
      pulseGambitBadgeInHUD('void_prism_monocle');
      spawnFloatingPop('🔮 Singularity Lens: +1M & +$2!', 'text-purple-200', 4800);
    }
    if (actor === PLAYER) {
      state.gold += 2;
      sfx.playCoinDing();
      spawnFloatingPop('💎 Wild Amplifier: Wild Token +$2 Gold!', 'text-sky-300', 5200);
      spawnSlotBonusCallout(
        r, c, '💎', 'Amplifier Slot Activated!',
        'Upgraded into a Wild Prismatic Token (counts for both colors) +$2 Gold!',
        'border-sky-400/85', 'bg-sky-400 text-stone-950', 4800
      );
      showToast('💎 Amplifier Slot Acquired: Token upgraded to Wild Prismatic +$2 Bonus Gold!', '💎', 5500, 'border-sky-400/75 text-sky-100');
    } else {
      spawnSlotBonusCallout(
        r, c, '💎', 'Amplifier Slot Triggered!',
        'Token became a Wild Prismatic Token (usable by both players)!',
        'border-sky-400/80', 'bg-sky-400 text-stone-950', 4800
      );
      showToast('💎 Amplifier Slot turned the dropped token into a shared Wild Token!', '💎', 5200);
    }
    rebuildBoardMeshes();
  } else if (eType === ENCHANT_TYPES.CURSED_SPORE && actor === PLAYER) {
    if (hasGambit('spore_filter')) {
      state.gold += 3;
      state.stability += 1;
      sfx.playCoinDing();
      pulseGambitBadgeInHUD('spore_filter');
      spawn3DShockwaveRing(r, c, 0x4ade80, 2.3, 460);
      spawnFloatingPop('😷 Spore Respirator: Purged for +$3 & +1 Stab!', 'text-lime-200', 5000);
      showToast('😷 Charcoal Spore Respirator neutralized the Cursed Spore into +$3 Gold & +1 Stability!', '😷', 5000);
    } else if (state.mana > 0) {
      state.mana = Math.max(0, state.mana - 1);
      spawnFloatingPop('🍄 Cursed Spore: Drained -1 Mana!', 'text-lime-300', 5200);
      spawnSlotBonusCallout(
        r, c, '🍄', 'Cursed Spore Hazard!',
        'Mycelial spores drained -1 Mana Crystal from your pool.',
        'border-lime-400/80', 'bg-lime-400 text-stone-950', 4800
      );
      showToast('🍄 Cursed Spore Hazard triggered: Drained -1 Mana Crystal!', '🍄', 5500, 'border-lime-400/75 text-lime-100');
    } else {
      state.board[r][c] = STONE;
      rebuildBoardMeshes();
      spawnSlotBonusCallout(
        r, c, '🍄', 'Cursed Spore Petrification!',
        'With 0 Mana remaining, your token was calcified into neutral stone!',
        'border-lime-400/80', 'bg-lime-400 text-stone-950', 4800
      );
      showToast('🍄 Cursed Spore petrified your token into stone (0 Mana to absorb it)!', '🍄', 5500, 'border-lime-400/75 text-lime-100');
    }
  }

  if (actor === PLAYER && eType !== ENCHANT_TYPES.CURSED_SPORE && hasGambit('sacred_heart_prism')) {
    state.mana = Math.min(state.maxMana + 2, state.mana + 1);
    drawBonusCards(1);
    sfx.playSacredHeartChoir();
    pulseGambitBadgeInHUD('sacred_heart_prism');
    spawn3DShockwaveRing(r, c, 0xf43f5e, 2.7, 520);
    spawn3DParticleBurst(r, c, 0xfde047, 16, 0.12, 540, 'octa');
    spawnFloatingPop('❤️‍🔥 Sacred Heart: +1 Mana & +1 Card!', 'text-amber-200', 5200);
  }
  if (typeof hasEndlessAffix === 'function' && hasEndlessAffix('null_seam') && !aiEngine.findWinningLine(state.board, PLAYER)) {
    const prevVal = state.board[r][c];
    state.board[r][c] = VOID_CELL;
    if (typeof countRemainingWinningLines === 'function' && countRemainingWinningLines(state.board, !!state.isCylinderPhase) >= 4) {
      state.boardMask[r][c] = false;
      applyColumnGravity(c);
      rebuild3DBoardGeometry(state.boardMask);
      rebuildBoardMeshes([c]);
      showToast(`🕳️ Null Seam collapsed triggered slot (R${r + 1}, C${c + 1}) into Void!`, '🕳️', 4000);
    } else {
      state.board[r][c] = prevVal;
    }
  }
  rebuildEnchantmentRings();
}

function applyColumnGravity(col) {
  if (col < 0 || col >= COLS) return false;
  const playableRows = [];
  const tokens = [];
  for (let r = 0; r < ROWS; r++) {
    const isPlayable = state.boardMask && state.boardMask[r]
      ? state.boardMask[r][col]
      : (state.board[r][col] !== VOID_CELL);
    if (isPlayable) {
      playableRows.push(r);
      const cell = state.board[r][col];
      if (cell !== EMPTY && cell !== VOID_CELL) {
        tokens.push(cell);
      }
    } else {
      state.board[r][col] = VOID_CELL;
    }
  }
  let shifted = false;
  for (let i = 0; i < playableRows.length; i++) {
    const r = playableRows[i];
    const nextVal = i < tokens.length ? tokens[i] : EMPTY;
    if (state.board[r][col] !== nextVal) shifted = true;
    state.board[r][col] = nextVal;
  }
  return shifted;
}

function applyBoardGravity() {
  let anyShifted = false;
  for (let c = 0; c < COLS; c++) {
    if (applyColumnGravity(c)) anyShifted = true;
  }
  return anyShifted;
}

// ============================================================================
// COLUMN DROP, RESERVE POUCH DEPLOYMENT & GAMBIT TRIGGERS
// ============================================================================
function updateColumnPreviewVisual(col) {
  if (col < 0 || col >= COLS || state.turn !== PLAYER || state.busy || state.gameOver) {
    state.previewCol = -1;
    colHighlightMesh.visible = false;
    ghostToken.visible = false;
    document.getElementById('confirm-drop-btn').classList.add('hidden');
    return;
  }

  if (state.isCylinderPhase && typeof isCylinderColumnInteractive === 'function' && !isCylinderColumnInteractive(col)) {
    state.previewCol = -1;
    colHighlightMesh.visible = false;
    ghostToken.visible = false;
    document.getElementById('confirm-drop-btn').classList.add('hidden');
    return;
  }

  if (state.previewCol !== col) sfx.playHoverTick();
  state.previewCol = col;

  if (state.isCylinderPhase && typeof getCylinderCellWorldCoords === 'function') {
    const hPos = getCylinderCellWorldCoords(0, col, 0.08);
    colHighlightMesh.position.set(hPos.x, START_Y + (BOARD_H - CELL_SPACING) / 2, hPos.z);
    colHighlightMesh.rotation.set(0, hPos.rotY, 0);
    colHighlightMesh.visible = true;

    const availRow = aiEngine.getAvailableRow(state.board, col);
    if (availRow !== -1 && state.selectedCardIdx === null) {
      const gPos = getCylinderCellWorldCoords(availRow, col, 0.08);
      ghostToken.position.set(gPos.x, gPos.y, gPos.z);
      ghostToken.rotation.y = gPos.rotY;
      ghostToken.visible = true;
    } else {
      ghostToken.visible = false;
    }
  } else {
    const colX = START_X + col * CELL_SPACING;
    colHighlightMesh.position.set(colX, START_Y + (BOARD_H - CELL_SPACING) / 2, 0);
    colHighlightMesh.rotation.set(0, 0, 0);
    colHighlightMesh.visible = true;

    const availRow = aiEngine.getAvailableRow(state.board, col);
    if (availRow !== -1 && state.selectedCardIdx === null) {
      ghostToken.position.set(colX, START_Y + availRow * CELL_SPACING, 0);
      ghostToken.rotation.y = 0;
      ghostToken.visible = true;
    } else {
      ghostToken.visible = false;
    }
  }

  const confirmBtn = document.getElementById('confirm-drop-btn');
  const confirmText = document.getElementById('confirm-drop-text');
  confirmBtn.classList.remove('hidden');
  if (state.selectedCardIdx !== null) {
    confirmText.textContent = `Cast Col ${col + 1}`;
  } else if (state.selectedReserveIdx !== null) {
    confirmText.textContent = `Deploy Col ${col + 1}`;
  } else {
    confirmText.textContent = `Drop Col ${col + 1}`;
  }
}

function checkPlayerDropGambits(col) {
  const landedR = Math.max(0, aiEngine.getTopOccupiedRow(state.board, col));

  if (hasGambit('shrinking_shroom')) {
    state.shroomDropCounter = (state.shroomDropCounter || 0) + 1;
    sfx.playTinySqueak();
    pulseGambitBadgeInHUD('shrinking_shroom');
    spawn3DParticleBurst(landedR, col, 0xa3e635, 8, 0.08, 380, 'octa');
    if (state.shroomDropCounter % 3 === 0) {
      state.gold += 2;
      state.stability += 1;
      spawn3DShockwaveRing(landedR, col, 0x84cc16, 2.3, 460);
      spawnFloatingPop('🍄 Tiny Shroom Squeak: +$2 Gold & +1 Stability!', 'text-lime-300', 5000);
      showToast(
        '🍄 Oddly Shrinking Cave Shroom (3rd Mini-Token): Squeaked for +$2 Gold & +1 Seismic Stability!',
        '🍄',
        5000,
        'border-lime-400/75 text-lime-100'
      );
    }
  }

  if (hasGambit('flywheel_coil')) {
    state.dynamoDropCounter = (state.dynamoDropCounter || 0) + 1;
    if (state.dynamoDropCounter % 3 === 0) {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      state.gold += 2;
      sfx.playCoinDing();
      pulseGambitBadgeInHUD('flywheel_coil');
      spawn3DShockwaveRing(landedR, col, 0x2dd4bf, 2.5, 480);
      spawnFloatingPop('⚙️ Flywheel Coil: +1 Mana & +$2 Gold!', 'text-teal-300', 5000);
      showToast('⚙️ Perpetual Flywheel Coil (3rd Drop): Generated +1 Mana Crystal & +$2 Gold!', '⚙️', 5000);
    }
  }

  if (hasGambit('butter_crust') && (col === 0 || col === COLS - 1)) {
    state.gold += 1;
    state.stability += 1;
    sfx.playButterCrustChime();
    pulseGambitBadgeInHUD('butter_crust');
    spawn3DColumnBeam(col, 0xfacc15, 0.34, 420, false);
    spawn3DParticleBurst(landedR, col, 0xfde047, 14, 0.11, 460, 'box');
    spawnFloatingPop('🍕 Golden Crust Gambit: +$1 Gold & +1 Stability!', 'text-amber-300', 5000);
    showToast(
      '🍕 Butter-Cheese Golden Crust (Edge Column): Awarded +$1 Gold & +1 Seismic Stability!',
      '🍕',
      5200,
      'border-amber-400/75 text-amber-100'
    );
  }

  if (state.loadoutId === 'spelunker' && col === 3 && (state.col4GoldDropsThisFloor || 0) < 2) {
    state.col4GoldDropsThisFloor = (state.col4GoldDropsThisFloor || 0) + 1;
    state.firstCol4DropDoneThisFloor = state.col4GoldDropsThisFloor >= 2;
    state.gold += 1;
    sfx.playCoinDing();
    spawnFloatingPop(`⛏️ Explorer's Equilibrium (${state.col4GoldDropsThisFloor}/2): +$1 Gold!`, 'text-amber-300', 4600);
  }

  if (hasGambit('plumb_bob') && col === 3) {
    state.gold += 1;
    state.stability += 1;
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('plumb_bob');
    spawn3DShockwaveRing(landedR, col, 0x38bdf8, 2.2, 440);
    spawnFloatingPop('🧭 Brass Plumb: +$1 Gold & +1 Stability!', 'text-sky-300', 5000);
    showToast("🧭 Geomancer's Brass Plumb (Center Col 4): Awarded +$1 Gold & +1 Seismic Stability!", '🧭', 4800);
  }

  if (hasGambit('lodestone_ring') && (col === 1 || col === COLS - 2)) {
    state.gold += 1;
    state.stability += 1;
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('lodestone_ring');
    spawn3DShockwaveRing(landedR, col, 0x38bdf8, 2.15, 430);
    spawnFloatingPop('💍 Lodestone Signet: +$1 Gold & +1 Stab!', 'text-sky-200', 4800);
  }

  if (hasGambit('gilded_pickaxe_head') && !state.auricPickUsedThisFloor && landedR === aiEngine.getBottomOccupiedRow(state.board, col)) {
    let otherTokensInCol = 0;
    for (let rr = 0; rr < ROWS; rr++) {
      if (rr !== landedR && state.board[rr][col] !== EMPTY && state.board[rr][col] !== VOID_CELL) otherTokensInCol++;
    }
    if (otherTokensInCol === 0) {
      state.auricPickUsedThisFloor = true;
      state.gold += 2;
      if (landedR + 1 < ROWS && state.board[landedR + 1][col] === EMPTY && state.enchantGrid && state.enchantGrid[landedR + 1]) {
        state.enchantGrid[landedR + 1][col] = ENCHANT_TYPES.GILDED;
        rebuildEnchantmentRings();
      }
      sfx.playCoinDing();
      pulseGambitBadgeInHUD('gilded_pickaxe_head');
      spawnFloatingPop('⛏️ Auric Pick-Head: Gilded Above & +$2!', 'text-amber-300', 5000);
    }
  }

  if (!Array.isArray(state.lastDescDroppedCols)) state.lastDescDroppedCols = [];
  state.lastDescDroppedCols.push(col);
  if (state.lastDescDroppedCols.length > 3) state.lastDescDroppedCols.shift();
  if (hasGambit('brass_sextant') && state.lastDescDroppedCols.length === 3) {
    const [da, db, dc] = state.lastDescDroppedCols;
    if (da > db && db > dc) {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      state.gold += 2;
      state.lastDescDroppedCols = [];
      sfx.playCoasterWhoosh();
      pulseGambitBadgeInHUD('brass_sextant');
      if (typeof playSextantDescentVFX === 'function') playSextantDescentVFX([da, db, dc]);
      spawnFloatingPop('📐 Brass Sextant: +1 Mana & +$2 Gold!', 'text-amber-200', 5200);
      showToast(`📐 Subterranean Brass Sextant (Cols ${da + 1}→${db + 1}→${dc + 1}): Awarded +1 Mana & +$2 Gold!`, '📐', 5200);
    }
  }

  state.lastDroppedCols.push(col);
  if (state.lastDroppedCols.length > 3) state.lastDroppedCols.shift();
  if (hasGambit('coaster_apex') && state.lastDroppedCols.length === 3) {
    const [a, b, c] = state.lastDroppedCols;
    if (a < b && b < c) {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      state.gold += 2;
      state.lastDroppedCols = [];
      sfx.playCoasterWhoosh();
      triggerHaptic([25, 30, 50]);
      pulseGambitBadgeInHUD('coaster_apex');
      playCoasterArcVFX([a, b, c]);
      spawnFloatingPop('🎢 Coaster Apex Combo: +1 Mana & +$2 Gold!', 'text-teal-300', 5200);
      showToast(
        `🎢 Coaster Apex Momentum (Cols ${a + 1}→${b + 1}→${c + 1}): Awarded +1 Mana & +$2 Gold!`,
        '🎢',
        5500,
        'border-teal-400/75 text-teal-100'
      );
    }
  }
}

function commitColumnAction(col, isRemoteDuelAction = false) {
  if (state.busy || state.gameOver || state.turn !== PLAYER || col < 0 || col >= COLS) return;
  if (!isRemoteDuelAction && typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer()) {
    showToast('📡 Waiting for opponent move!', '⏳', 1800);
    return;
  }

  if (state.selectedCardIdx !== null) {
    state.lastActionWasDrop = false;
    castCardOnColumn(state.selectedCardIdx, col, isRemoteDuelAction);
    return;
  }

  state.lastActionWasDrop = true;
  const r = aiEngine.getAvailableRow(state.board, col);
  if (r === -1) {
    showToast('Column is full!', '⚠️');
    return;
  }

  if (state.selectedReserveIdx !== null) {
    const rType = state.reservePouch[state.selectedReserveIdx];
    const rTok = RESERVE_CATALOG[rType];
    if (rType === 'anvil') {
      const topR = aiEngine.getTopOccupiedRow(state.board, col);
      if (topR === -1 || (state.board[topR][col] !== AI && state.board[topR][col] !== STONE)) {
        showToast(
          topR === -1
            ? 'Heavy Anvil requires a token below to crush!'
            : 'Heavy Anvil cannot crush your own token! Target an AI or Stone blocker.',
          '⚓'
        );
        return;
      }
    }
    if (!isRemoteDuelAction && typeof broadcastDuelGameplayActionIfNeeded === 'function') {
      broadcastDuelGameplayActionIfNeeded(col);
    }
    sfx.playWoodClack(true);
    state.reservePouch.splice(state.selectedReserveIdx, 1);
    clearActionSelection();
    updateColumnPreviewVisual(-1);
    state.busy = true;
    setStatusBanner(true, `✨ Deploying ${rTok ? rTok.name : 'Reserve Token'} in Col ${col + 1}...`);

    executeReserveTokenDrop(r, col, rType);
    checkPlayerDropGambits(col);
    updateHUD();

    const resEpoch = state._matchSessionId || 0;
    const finishReserveTurn = () => {
      if ((state._matchSessionId || 0) !== resEpoch || state.gameOver) return;
      if (typeof aiEngine.checkWinState === 'function') {
        const winState = aiEngine.checkWinState(state.board, PLAYER);
        if (winState) {
          if (winState.winner === PLAYER) handleFloorVictory(winState.line, winState.combo);
          else handleFloorDefeat(winState.line);
          return;
        }
      } else {
        const winLine = aiEngine.findWinningLine(state.board, PLAYER);
        if (winLine) {
          handleFloorVictory(winLine);
          return;
        }
      }
      if (aiEngine.isBoardFull(state.board)) {
        handleDraw();
        return;
      }
      triggerAITurn();
    };

    const tid = setTimeout(finishReserveTurn, 520);
    if (tid === 1 && typeof navigator !== 'undefined' && String(navigator.vibrate).includes('vibrate() {}')) {
      finishReserveTurn();
    }
    return;
  }

  if (!isRemoteDuelAction && typeof broadcastDuelGameplayActionIfNeeded === 'function') {
    broadcastDuelGameplayActionIfNeeded(col);
  }
  sfx.playWoodClack(true);
  spawnTokenMesh(r, col, PLAYER);
  triggerSlotEnchantment(r, col, PLAYER);
  checkPlayerDropGambits(col);
  updateColumnPreviewVisual(-1);

  if (typeof aiEngine.checkWinState === 'function') {
    const winState = aiEngine.checkWinState(state.board, PLAYER);
    if (winState) {
      if (winState.winner === PLAYER) handleFloorVictory(winState.line, winState.combo);
      else handleFloorDefeat(winState.line);
      return;
    }
  } else {
    const winLine = aiEngine.findWinningLine(state.board, PLAYER);
    if (winLine) {
      handleFloorVictory(winLine);
      return;
    }
  }
  if (aiEngine.isBoardFull(state.board)) {
    handleDraw();
    return;
  }

  triggerAITurn();
}

// ============================================================================
// RESERVE TOKEN DEPLOYMENT HANDLERS (11 Total across Tiers 1–5)
// ============================================================================
function triggerPlayerReserveEnchantmentSafe(r, c) {
  if (!state.enchantGrid || !state.enchantGrid[r]) return;
  const eType = state.enchantGrid[r][c];
  if (eType === ENCHANT_TYPES.NONE) return;
  if (
    eType === ENCHANT_TYPES.CURSED_SPORE &&
    state.mana <= 0 &&
    !hasGambit('spore_filter') &&
    aiEngine.findWinningLine(state.board, PLAYER)
  ) {
    return;
  }
  triggerSlotEnchantment(r, c, PLAYER);
}

const RESERVE_EFFECT_HANDLERS = {
  fools_penny(r, col, repeat) {
    const smugglerBoost = hasGambit('smuggler_dice') ? 0.15 : 0;
    const winThreshold = Math.min(0.92, (state.loadoutId === 'croupier' ? 0.80 : 0.65) + smugglerBoost);
    const luckyRoll = (typeof gameRandom === 'function' ? gameRandom() : Math.random()) < winThreshold;
    if (hasGambit('smuggler_dice')) {
      state.gold += 1;
      pulseGambitBadgeInHUD('smuggler_dice');
    }
    playFoolsPennyFlipVFX(r, col, luckyRoll);
    if (luckyRoll) {
      spawnTokenMesh(r, col, PLAYER);
      const goldGain = 5 * repeat;
      const manaGain = 1 * repeat;
      state.gold += goldGain;
      state.mana = Math.min(state.maxMana + 2, state.mana + manaGain);
      sfx.playCoinDing();
      spawn3DShockwaveRing(r, col, 0xfacc15, 2.5, 480);
      spawn3DParticleBurst(r, col, 0xfde047, 16, 0.13, 500, 'octa');
      spawnFloatingPop(`💩 Fool's Penny Jackpot: +$${goldGain} & +${manaGain}M!`, 'text-amber-300', 5000);
      triggerPlayerReserveEnchantmentSafe(r, col);
      showToast(`🪙 Fool's Counterfeit Penny passed inspection! Minted +$${goldGain} Gold & +${manaGain} Mana!`, '🪙');
    } else {
      spawnTokenMesh(r, col, STONE);
      const consolationGold = 2 * repeat;
      state.gold += consolationGold;
      sfx.playCurseBuzzer();
      triggerBoardShake(0.18);
      spawn3DParticleBurst(r, col, 0x78716c, 14, 0.11, 460, 'box');
      spawnFloatingPop(`💩 Counterfeit Dud! Turned to Stone (+$${consolationGold})`, 'text-stone-300', 5000);
      showToast(`💩 BUSTED! Fool's Counterfeit Penny was a dud and petrified into neutral Stone (+$${consolationGold} consolation)!`, '💩');
    }
  },

  loaded_die(r, col, repeat) {
    const rawRoll = 1 + Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * 6);
    const roll = Math.min(6, rawRoll + (hasGambit('smuggler_dice') ? 1 : 0));
    if (hasGambit('smuggler_dice')) {
      state.gold += 1;
      pulseGambitBadgeInHUD('smuggler_dice');
    }
    sfx.playDiceClatter(roll >= 4);
    playLoadedKnucklebonesVFX(col, roll, roll);
    triggerHaptic([20, 25, 35]);
    spawnTokenMesh(r, col, PLAYER);
    if (roll === 6) {
      const goldGain = 4 * repeat;
      const manaGain = 1 * repeat;
      const stabGain = 1 * repeat;
      state.gold += goldGain;
      state.mana = Math.min(state.maxMana + 2, state.mana + manaGain);
      state.stability += stabGain;
      drawBonusCards(repeat);
      sfx.playCoinDing();
      spawn3DShockwaveRing(r, col, 0xfde047, 2.6, 500);
      spawn3DParticleBurst(r, col, 0xfacc15, 18, 0.13, 500, 'octa');
      triggerSlotEnchantment(r, col, PLAYER);
      spawnFloatingPop(`🎲 Natural 6 Jackpot! +$${goldGain}, +${manaGain}M, +${stabGain} Stab & +${repeat} Card!`, 'text-amber-300', 5000);
      showToast(`🎲 Weighted Bone Die rolled a natural 6 JACKPOT! Awarded +$${goldGain} Gold, +${manaGain} Mana, +${stabGain} Stability & drew ${repeat} Card(s)!`, '🎲');
    } else if (roll >= 4) {
      const goldGain = 3 * repeat;
      state.gold += goldGain;
      drawBonusCards(repeat);
      spawn3DShockwaveRing(r, col, 0xfacc15, 2.3, 460);
      spawn3DParticleBurst(r, col, 0xfde047, 14, 0.11, 460, 'octa');
      triggerSlotEnchantment(r, col, PLAYER);
      spawnFloatingPop(`🎲 Rolled ${roll}: +$${goldGain} & +${repeat} Card!`, 'text-amber-300', 4800);
      showToast(`🎲 Weighted Bone Die rolled a ${roll}! Awarded +$${goldGain} Gold & drew ${repeat} Card(s)!`, '🎲');
    } else {
      const goldGain = 2 * repeat;
      const stabGain = 1 * repeat;
      state.gold += goldGain;
      state.stability += stabGain;
      spawn3DShockwaveRing(r, col, 0xfacc15, 2.1, 440);
      triggerSlotEnchantment(r, col, PLAYER);
      spawnFloatingPop(`🎲 Rolled ${roll}: +$${goldGain} & +${stabGain} Stab!`, 'text-amber-200', 4600);
      showToast(`🎲 Weighted Bone Die rolled a ${roll}! Awarded +$${goldGain} Gold & +${stabGain} Seismic Stability!`, '🎲');
    }
  },

  anvil(r, col, repeat) {
    sfx.playAnvilClang();
    playReservePropVFX(r, col, 0x94a3b8, 0xf59e0b, 'anvil');
    triggerHaptic([45, 30, 65]);
    triggerBoardShake(0.28);
    spawnTokenMesh(r, col, PLAYER);
    triggerPlayerReserveEnchantmentSafe(r, col);
    let crushedCount = 0;
    for (let i = 0; i < repeat; i++) {
      const topR = aiEngine.getTopOccupiedRow(state.board, col);
      let belowR = -1;
      for (let rr = topR - 1; rr >= 0; rr--) {
        if (state.board[rr][col] !== VOID_CELL && state.board[rr][col] !== EMPTY) {
          belowR = rr;
          break;
        }
      }
      if (
        topR !== -1 &&
        belowR !== -1 &&
        (state.board[belowR][col] === AI || state.board[belowR][col] === STONE)
      ) {
        spawn3DParticleBurst(belowR, col, 0x94a3b8, 16, 0.14, 480, 'box');
        spawn3DShockwaveRing(belowR, col, 0xf59e0b, 2.2, 420);
        state.board[belowR][col] = state.board[topR][col];
        state.board[topR][col] = EMPTY;
        applyColumnGravity(col);
        crushedCount++;
      } else {
        break;
      }
    }
    if (crushedCount > 0) {
      const bountyGold = crushedCount * 2;
      state.gold += bountyGold;
      onTokenShattered(crushedCount);
      spawnFloatingPop(`⚓ Anvil Crush: +$${bountyGold} Gold!`, 'text-amber-300', 4800);
    }
    rebuildBoardMeshes([col]);
    triggerSettledColumnEnchantments(col);
    showToast(`⚓ Heavy Anvil crushed ${crushedCount} blocker(s) beneath it for +$${crushedCount * 2} Gold!`, '⚓');
  },

  cave_bat(r, col, repeat = 1) {
    sfx.playBatEcholocation();
    playReservePropVFX(r, col, 0xc084fc, 0xe879f9, 'wings');
    triggerHaptic([20, 20, 40]);
    spawnTokenMesh(r, col, PLAYER);
    spawn3DShockwaveRing(r, col, 0xa855f7, 2.2, 460);
    let converted = 0;
    for (let rr = r - 1; rr >= 0 && converted < repeat; rr--) {
      const cell = state.board[rr][col];
      if (cell === VOID_CELL) continue;
      if (cell === AI || cell === STONE) {
        state.board[rr][col] = PLAYER;
        spawn3DShockwaveRing(rr, col, 0xfbbf24, 2.0, 440);
        spawn3DParticleBurst(rr, col, 0xc084fc, 14, 0.11, 460, 'cone');
        converted++;
      } else {
        break;
      }
    }
    if (converted > 0) {
      rebuildBoardMeshes();
      showToast(`🦇 Vampire Bat latched onto & converted ${converted} blocker(s) below!`, '🦇');
    } else {
      showToast('🦇 Vampire Bat deployed!', '🦇');
    }
    triggerSlotEnchantment(r, col, PLAYER);
  },

  jalapeno_bomb(r, col, repeat) {
    sfx.playJalapenoBlast();
    playReservePropVFX(r, col, 0xef4444, 0xf97316, 'cask');
    triggerHaptic([50, 30, 75]);
    triggerBoardShake(0.32);
    spawnTokenMesh(r, col, PLAYER);
    // Resolve impact-cell enchantment BEFORE blasting/gravity so an Amplifier/Gilded slot on row r
    // applies to the landed token rather than spawning a second floating token after gravity shifts!
    triggerSlotEnchantment(r, col, PLAYER);
    spawn3DShockwaveRing(r, col, 0xf43f5e, 3.1, 520);
    spawn3DParticleBurst(r, col, 0xf97316, 22, 0.16, 560, 'cone');

    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    const blastTargets = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = state.isCylinderPhase ? ((col + dc + COLS) % COLS) : (col + dc);
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.board[nr][nc] === AI) {
        blastTargets.push([nr, nc]);
        if (blastTargets.length >= 2 * repeat) break;
      }
    }

    const shattered = blastTargets.length;
    if (shattered > 0) {
      const affectedColsSet = new Set([col]);
      blastTargets.forEach(([nr, nc]) => {
        spawn3DParticleBurst(nr, nc, 0xef4444, 14, 0.13, 460, 'box');
        state.board[nr][nc] = EMPTY;
        affectedColsSet.add(nc);
      });
      const affectedCols = Array.from(affectedColsSet);
      affectedCols.forEach((ac) => applyColumnGravity(ac));
      rebuildBoardMeshes(affectedCols);
      onTokenShattered(shattered);
      affectedCols.forEach((ac) => triggerSettledColumnEnchantments(ac));
    }
    showToast(`🌶️ Jalapeño Bomb exploded & shattered ${shattered} AI token(s)!`, '💥');
  },

  acid_slug(r, col, repeat) {
    sfx.playAlchemyCrucible();
    playGuanoPoulticeVFX(col, r);
    triggerHaptic([30, 25, 45]);
    spawnTokenMesh(r, col, PLAYER);
    triggerPlayerReserveEnchantmentSafe(r, col);
    const stabGain = 2 * repeat;
    state.stability += stabGain;

    let dissolvedStones = 0;
    for (let rr = 0; rr < ROWS; rr++) {
      if (rr !== r && state.board[rr][col] === STONE) {
        spawn3DParticleBurst(rr, col, 0xa3e635, 12, 0.12, 460, 'octa');
        state.board[rr][col] = EMPTY;
        dissolvedStones++;
      }
    }
    const goldGain = dissolvedStones * 2 * repeat;
    if (dissolvedStones > 0) {
      state.gold += goldGain;
      applyColumnGravity(col);
      rebuildBoardMeshes([col]);
      onTokenShattered(dissolvedStones);
      triggerSettledColumnEnchantments(col);
    }
    spawn3DColumnBeam(col, 0xa3e635, 0.38, 460, false);
    showToast(`🐌 Corrosive Brine Slug dissolved ${dissolvedStones} Stone(s) for +$${goldGain} Gold & +${stabGain} Stability!`, '🐌');
  },

  parasite_egg(r, col, repeat) {
    sfx.playCardChime();
    playReservePropVFX(r, col, 0xc084fc, 0xa855f7, 'crystal');
    triggerHaptic([25, 25, 40]);
    spawnTokenMesh(r, col, PLAYER);
    const stabGain = 2 * repeat;
    state.stability += stabGain;

    let webbedCols = 0;
    (state.isCylinderPhase ? [(col - 1 + COLS) % COLS, (col + 1) % COLS] : [col - 1, col + 1]).forEach((nc) => {
      if (nc >= 0 && nc < COLS) {
        const ar = aiEngine.getAvailableRow(state.board, nc);
        if (ar !== -1 && state.enchantGrid) {
          let spawnedInCol = 0;
          for (let targetR = ar; targetR < ROWS && spawnedInCol < repeat; targetR++) {
            if (
              state.board[targetR][nc] === EMPTY &&
              state.enchantGrid[targetR] &&
              state.enchantGrid[targetR][nc] === ENCHANT_TYPES.NONE
            ) {
              state.enchantGrid[targetR][nc] = ENCHANT_TYPES.WEB;
              spawn3DShockwaveRing(targetR, nc, 0xa855f7, 2.1, 440);
              spawnedInCol++;
              webbedCols++;
            }
          }
        }
      }
    });
    if (webbedCols > 0) rebuildEnchantmentRings();
    spawn3DShockwaveRing(r, col, 0xc084fc, 2.4, 460);
    triggerSlotEnchantment(r, col, PLAYER);
    showToast(`🥚 Brood Spider Egg hatched ${webbedCols} adjacent Spider Web Slot(s) & restored +${stabGain} Stability!`, '🥚');
  },

  powder_keg(r, col, repeat) {
    sfx.playJalapenoBlast();
    playReservePropVFX(r, col, 0xb45309, 0xf97316, 'cask');
    triggerHaptic([50, 30, 75]);
    triggerBoardShake(0.32);
    spawnTokenMesh(r, col, PLAYER);
    triggerPlayerReserveEnchantmentSafe(r, col);

    let blasted = 0;
    const maxBlast = 2 * repeat;
    for (let rr = r - 1; rr >= 0 && blasted < maxBlast; rr--) {
      if (state.board[rr][col] === AI || state.board[rr][col] === STONE) {
        spawn3DParticleBurst(rr, col, 0xf97316, 14, 0.13, 460, 'octa');
        state.board[rr][col] = EMPTY;
        blasted++;
      }
    }
    if (blasted > 0) {
      state.gold += blasted * 2;
      applyColumnGravity(col);
      rebuildBoardMeshes([col]);
      onTokenShattered(blasted);
      triggerSettledColumnEnchantments(col);
    }
    const landedR = Math.max(0, aiEngine.getTopOccupiedRow(state.board, col));
    spawn3DShockwaveRing(landedR, col, 0xf97316, 2.6, 480);
    showToast(`🧨 Dwarven Nitro Cask blasted ${blasted} blocker(s) below for +$${blasted * 2} Gold!`, '🧨');
  },

  quicksilver_glob(r, col, repeat) {
    sfx.playQuicksilverFlow();
    playQuicksilverSiphonVFX(Math.min(ROWS - 1, r + 1), col, r, col);
    triggerHaptic([30, 25, 45]);
    spawnTokenMesh(r, col, PLAYER);
    state.mana = Math.min(state.maxMana + 2, state.mana + repeat);
    state.stability += 2 * repeat;

    let converted = 0;
    for (let rr = r - 1; rr >= 0 && converted < repeat; rr--) {
      const cell = state.board[rr][col];
      if (cell === VOID_CELL) continue;
      if (cell === AI || cell === STONE) {
        state.board[rr][col] = PLAYER;
        spawn3DShockwaveRing(rr, col, 0x38bdf8, 2.2, 450);
        converted++;
      } else {
        break;
      }
    }
    if (converted > 0) rebuildBoardMeshes([col]);
    spawn3DShockwaveRing(r, col, 0x38bdf8, 2.7, 500);
    triggerSlotEnchantment(r, col, PLAYER);
    showToast(`💧 Living Quicksilver deployed your token, converted ${converted} blocker(s) below, & restored +${repeat}M / +${2 * repeat} Stability!`, '💧');
  },

  midas_eye(r, col, repeat) {
    sfx.playMidasFanfare();
    playReservePropVFX(r, col, 0xfde047, 0xfacc15, 'crystal');
    triggerHaptic([35, 25, 55, 25, 45]);
    triggerBoardShake(0.24);
    spawnTokenMesh(r, col, PLAYER);
    spawn3DColumnBeam(col, 0xfacc15, 0.42, 520, true);
    spawn3DShockwaveRing(r, col, 0xfde047, 3.0, 540);
    spawn3DParticleBurst(r, col, 0xfacc15, 22, 0.15, 560, 'octa');

    let converted = 0;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = state.isCylinderPhase ? ((col + dc + COLS) % COLS) : (col + dc);
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        if (state.board[nr][nc] === AI || state.board[nr][nc] === STONE) {
          state.board[nr][nc] = PLAYER;
          spawn3DShockwaveRing(nr, nc, 0xfacc15, 2.1, 460);
          spawn3DParticleBurst(nr, nc, 0xfde047, 12, 0.11, 460, 'octa');
          converted++;
          if (converted >= 2 * repeat) break;
        }
      }
    }
    let gildedCount = 0;
    for (let upR = r + 1; upR < ROWS && gildedCount < repeat; upR++) {
      if (
        state.board[upR][col] === EMPTY &&
        state.enchantGrid &&
        state.enchantGrid[upR] &&
        state.enchantGrid[upR][col] === ENCHANT_TYPES.NONE
      ) {
        state.enchantGrid[upR][col] = ENCHANT_TYPES.GILDED;
        spawn3DShockwaveRing(upR, col, 0xfacc15, 1.9, 440);
        gildedCount++;
      }
    }
    if (gildedCount > 0) rebuildEnchantmentRings();
    rebuildBoardMeshes();
    triggerPlayerReserveEnchantmentSafe(r, col);
    showToast(`👁️‍🗨️ Golden Midas Eye deployed your token, transmuted ${converted} adjacent piece(s), & gilded ${gildedCount} slot(s) in Col ${col + 1}!`, '👁️‍🗨️');
  },

  eclipse_idol(r, col, repeat) {
    sfx.playWildPrismatic();
    playSeraphimHaloVFX(col);
    triggerHaptic([30, 25, 50]);
    spawnTokenMesh(r, col, PLAYER);
    state.mana = Math.min(state.maxMana + 3, state.mana + repeat);
    state.stability += 3 * repeat;
    drawBonusCards(repeat);
    let enchantedAbove = 0;
    for (let upR = r + 1; upR < ROWS && enchantedAbove < repeat; upR++) {
      if (state.board[upR][col] !== VOID_CELL && state.board[upR][col] === EMPTY && state.enchantGrid && state.enchantGrid[upR]) {
        state.enchantGrid[upR][col] = enchantedAbove === 0 ? ENCHANT_TYPES.AMPLIFIER : ENCHANT_TYPES.GILDED;
        enchantedAbove++;
      }
    }
    if (enchantedAbove > 0) rebuildEnchantmentRings();
    spawn3DColumnBeam(col, 0xa855f7, 0.42, 520, true);
    spawn3DShockwaveRing(r, col, 0xfde047, 2.8, 500);
    spawn3DParticleBurst(r, col, 0xc084fc, 18, 0.13, 500, 'octa');
    triggerSlotEnchantment(r, col, PLAYER);
    spawnFloatingPop(`🌑 Black Sun Idol: +${repeat}M, +${3 * repeat} Stab & Draw!`, 'text-purple-300', 5000);
    showToast(`🌑 Black Sun Idol deployed your token, spawned an Amplifier Slot above, drew ${repeat} card(s), & restored +${repeat}M / +${3 * repeat} Stability!`, '🌑');
  }
};

function executeReserveTokenDrop(r, col, rType) {
  if (hasGambit('chalk_pouch') && !state.chalkBagUsedThisFloor) {
    state.chalkBagUsedThisFloor = true;
    state.mana = Math.min(state.maxMana + 2, state.mana + 1);
    state.gold += 2;
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('chalk_pouch');
    spawnFloatingPop('👝 Rosin Chalk Bag: +1 Mana & +$2!', 'text-amber-200', 4800);
  }
  const tokEntry = (typeof RESERVE_CATALOG !== 'undefined' && rType) ? RESERVE_CATALOG[rType] : null;
  const tokTier = (tokEntry && typeof tokEntry.tier === 'number') ? tokEntry.tier : 1;
  const hasBell = hasGambit('echo_bell');
  const isApexReserve = tokTier >= 4;
  const repeat = (hasBell && !isApexReserve) ? 2 : 1;

  if (hasBell) {
    sfx.playEchoBellToll();
    pulseGambitBadgeInHUD('echo_bell');
    spawn3DShockwaveRing(r, col, 0xfde047, 2.8, 520);
    if (isApexReserve) {
      state.gold += 2;
      state.stability += 1;
      spawnFloatingPop('🔔 Echo Bell Overcharge: +$2 & +1 Stab!', 'text-amber-200', 5000);
    } else {
      state.gold += 1;
      spawnFloatingPop('🔔 Echo Bell Resonance: 2x Effect & +$1!', 'text-amber-200', 5000);
    }
  }

  const handler = RESERVE_EFFECT_HANDLERS[rType];
  if (handler) {
    handler(r, col, repeat);
  }
}

function countTokensInPlay(board = state.board) {
  if (!board || !board.length) return 0;
  let count = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = board[r] && board[r][c];
      if (cell !== undefined && cell !== EMPTY && cell !== VOID_CELL) {
        count++;
      }
    }
  }
  return count;
}

function countEnemyOrStoneTokensInPlay(board = state.board) {
  if (!board || !board.length) return 0;
  let count = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = board[r] && board[r][c];
      if (cell === AI || cell === STONE) {
        count++;
      }
    }
  }
  return count;
}

// ============================================================================
// ARCANE CARD CASTING & BOARD-WIDE SPELLS (32 Total: 31 Playable + 1 Curse)
// ============================================================================
function triggerSinkholeTrapdoor(handIdx, effCost) {
  const totalInPlay = countTokensInPlay(state.board);
  if (totalInPlay < 3) {
    showToast(`Subterranean Trapdoor requires at least 3 tokens in play (${totalInPlay}/3)!`, '🕳️');
    return;
  }

  const selectedTargets = [];
  for (let r = 0; r < ROWS && selectedTargets.length < 3; r++) {
    const rowTokens = [];
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[r][c];
      if (cell !== EMPTY && cell !== VOID_CELL) {
        rowTokens.push({ r, c, type: cell });
      }
    }
    if (rowTokens.length > 0) {
      const shuffledRow = shuffle(rowTokens);
      const needed = 3 - selectedTargets.length;
      selectedTargets.push(...shuffledRow.slice(0, needed));
    }
  }

  if (selectedTargets.length < 3) {
    showToast('Need at least 3 tokens in play!', '⚠️');
    return;
  }

  state.busy = true;
  consumeCardAndClearSelection(handIdx, effCost);

  sfx.playTrapdoorRelease();
  triggerHaptic([40, 25, 65, 25, 50]);
  triggerBoardShake(0.36);
  setStatusBanner(true, '🕳️ Subterranean Trapdoor opened! 3 bottom tokens falling out...');

  const affectedColsSet = new Set();
  selectedTargets.forEach(({ r, c }) => {
    affectedColsSet.add(c);
    if (state.meshes[r] && state.meshes[r][c]) {
      state.meshes[r][c].visible = false;
    }
  });
  const affectedCols = Array.from(affectedColsSet);

  const trapEpoch = state._matchSessionId || 0;
  playSinkholeFallingTokensVFX(selectedTargets);

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== trapEpoch) return;
    selectedTargets.forEach(({ r, c }) => {
      state.board[r][c] = EMPTY;
    });
    affectedCols.forEach((c) => applyColumnGravity(c));
    rebuildBoardMeshes(affectedCols);
    onTokenShattered(selectedTargets.length);

    const colsText = affectedCols.map((c) => c + 1).sort((a, b) => a - b).join(', ');
    showToast(`🕳️ Subterranean Trapdoor dropped 3 bottom tokens & shifted Col(s) ${colsText} down!`, '🕳️');
  }, 280);

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== trapEpoch) return;
    triggerSettledBoardEnchantments();
    if (resolvePostCardWinState()) return;

    state.busy = false;
    updateHUD();
    updateTelemetryBadges();
    if (typeof isDuelModeActive === 'function' && isDuelModeActive() && typeof updateDuelStatusBanner === 'function') {
      updateDuelStatusBanner();
    } else {
      setStatusBanner(true, 'Columns Shifted! Your Turn • Drag across columns to aim');
    }
  }, 900);
}

function triggerAbyssalBoardFlip(handIdx, effCost) {
  if (countTokensInPlay(state.board) === 0) {
    showToast('Place at least 1 token before flipping the board!', '⚠️');
    return;
  }

  state.busy = true;
  consumeCardAndClearSelection(handIdx, effCost);

  sfx.playBoardFlipWhoosh();
  triggerHaptic([35, 30, 65, 30, 45]);
  setStatusBanner(true, '🔄 Abyssal Upheaval! Flipping cavern board 180°...');

  const BOARD_CENTER_Y = START_Y + ((ROWS - 1) * CELL_SPACING) / 2;
  const flipDuration = 560;
  const startTime = performance.now();
  const flipEpoch = state._matchSessionId || 0;

  function stepBoardFlip(now) {
    if ((state._matchSessionId || 0) !== flipEpoch) {
      boardGroup.rotation.set(0, state.isCylinderPhase ? (state.cylinderAngle || 0) : 0, 0);
      boardGroup.position.set(0, state.isCylinderPhase ? (state.cylinderDropOffsetY || 0) : 0, 0);
      return;
    }
    const rawP = Math.min(1, (now - startTime) / flipDuration);
    const ease = rawP < 0.5
      ? 4 * rawP * rawP * rawP
      : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

    const angle = ease * Math.PI;
    boardGroup.rotation.x = angle;
    boardGroup.position.y = BOARD_CENTER_Y * (1 - Math.cos(angle));
    boardGroup.position.z = -BOARD_CENTER_Y * Math.sin(angle) - Math.sin(rawP * Math.PI) * 2.5;
    boardGroup.rotation.z = Math.sin(rawP * Math.PI) * 0.21;

    if (rawP < 1) {
      requestAnimationFrame(stepBoardFlip);
      return;
    }

    boardGroup.rotation.set(0, state.isCylinderPhase ? (state.cylinderAngle || 0) : 0, 0);
    boardGroup.position.set(0, state.isCylinderPhase ? (state.cylinderDropOffsetY || 0) : 0, 0);

    const invertedMask = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => {
        const srcR = ROWS - 1 - r;
        return state.boardMask && state.boardMask[srcR]
          ? !!state.boardMask[srcR][c]
          : (state.board[srcR][c] !== VOID_CELL);
      })
    );
    state.boardMask = invertedMask;
    if (state.currentTopology) {
      state.currentTopology.mask = invertedMask;
    }

    state.enchantGrid = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => {
        const srcR = ROWS - 1 - r;
        if (!invertedMask[r][c]) return ENCHANT_TYPES.NONE;
        return (state.enchantGrid[srcR] && state.enchantGrid[srcR][c]) || ENCHANT_TYPES.NONE;
      })
    );

    const nextBoard = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => (invertedMask[r][c] ? EMPTY : VOID_CELL))
    );
    const dropStartRowsByCol = Array.from({ length: COLS }, () => []);

    for (let c = 0; c < COLS; c++) {
      const playableDestRows = [];
      for (let r = 0; r < ROWS; r++) {
        if (invertedMask[r][c]) playableDestRows.push(r);
      }

      const fallingTokens = [];
      for (let oldR = ROWS - 1; oldR >= 0; oldR--) {
        const cell = state.board[oldR][c];
        if (cell !== EMPTY && cell !== VOID_CELL) {
          fallingTokens.push({ type: cell, startRow: ROWS - 1 - oldR });
        }
      }

      for (let i = 0; i < playableDestRows.length; i++) {
        const destR = playableDestRows[i];
        if (i < fallingTokens.length) {
          nextBoard[destR][c] = fallingTokens[i].type;
          dropStartRowsByCol[c][destR] = fallingTokens[i].startRow;
        } else {
          nextBoard[destR][c] = EMPTY;
        }
      }
    }

    state.board = nextBoard;

    rebuild3DBoardGeometry(state.boardMask);
    rebuildEnchantmentRings();
    rebuildBoardMeshes();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const mesh = state.meshes[r] && state.meshes[r][c];
        if (mesh) {
          const startR = (dropStartRowsByCol[c] && dropStartRowsByCol[c][r] !== undefined)
            ? dropStartRowsByCol[c][r]
            : r;
          const startY = START_Y + Math.max(r, startR) * CELL_SPACING + 0.55;
          mesh.position.y = Math.max(mesh.userData.targetY + 0.45, startY);
          mesh.userData.velY = -0.02;
        }
      }
    }

    sfx.playWoodClack(true);
    showToast('🔄 Abyssal Upheaval flipped the board 180° & inverted all columns!', '🔄');

    setTimeout(() => {
      if ((state._matchSessionId || 0) !== flipEpoch) return;
      triggerSettledBoardEnchantments();
      if (resolvePostCardWinState()) return;

      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
      if (typeof isDuelModeActive === 'function' && isDuelModeActive() && typeof updateDuelStatusBanner === 'function') {
        updateDuelStatusBanner();
      } else {
        setStatusBanner(true, 'Board Inverted! Your Turn • Drag across columns to aim');
      }
    }, 420);
  }

  requestAnimationFrame(stepBoardFlip);
}

const CARD_EFFECT_HANDLERS = {
  abyssal_upheaval(handIdx, col, effCost) {
    triggerAbyssalBoardFlip(handIdx, effCost);
    return true;
  },

  sinkhole_chute(handIdx, col, effCost) {
    triggerSinkholeTrapdoor(handIdx, effCost);
    return true;
  },

  pebble(handIdx, col, effCost) {
    const card = CARD_CATALOG.pebble;
    const baseR = Math.max(0, aiEngine.getBottomOccupiedRow(state.board, col));
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPebbleTamp();
    triggerHaptic(20);
    setStatusBanner(true, '🪨 Cavern Pebble Nudge tamping column footing...');

    runCardVFXWithCallback(playPebbleNudgeVFX, [baseR, col], 740, () => {
      state.stability += 1;
      state.gold += 2;
      spawnFloatingPop('🪨 Pebble +$2 & +1 Stab!', 'text-amber-300');
      showToast(`Cavern Pebble reinforced Col ${col + 1} (+1 Stability & +$2)!`, '🪨');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  oracle_peek(handIdx, col, effCost) {
    const card = CARD_CATALOG.oracle_peek;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playOracleLantern();
    triggerHaptic([15, 25, 30]);
    setStatusBanner(true, "🏮 Oracle's Lantern illuminating cavern columns...");

    for (let cc = 0; cc < COLS; cc++) {
      setTimeout(() => {
        spawn3DShockwaveRing(Math.min(ROWS - 1, 3), cc, 0xfde047, 1.85, 420);
      }, cc * 35);
    }

    runCardVFXWithCallback(playOracleLanternVFX, [col], 800, () => {
      state.stability += 1;
      drawCards(1);
      showToast("🏮 Oracle's Lantern illuminated the cavern, drew 1 card & restored +1 Stability!", '🏮');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  loaded_knucklebones(handIdx, col, effCost) {
    const card = CARD_CATALOG.loaded_knucklebones;
    const d1 = 1 + Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * 6);
    const d2 = Math.min(6, (1 + Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * 6)) + (hasGambit('smuggler_dice') ? 1 : 0));
    const total = d1 + d2;
    if (hasGambit('smuggler_dice')) {
      state.gold += 1;
      pulseGambitBadgeInHUD('smuggler_dice');
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playDiceClatter(total >= 8);
    triggerHaptic([20, 25, 35]);
    setStatusBanner(true, `🎲 Rolling Loaded Knucklebones above Col ${col + 1}...`);

    runCardVFXWithCallback(playLoadedKnucklebonesVFX, [col, d1, d2], 820, () => {
      const availR = aiEngine.getAvailableRow(state.board, col);
      if (total >= 11 && availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        state.gold += 3;
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
        spawnFloatingPop(`🎲 High Roll (${total})! Free Drop & +$3!`, 'text-amber-300', 5000);
        showToast(`🎲 Loaded Knucklebones rolled ${d1}+${d2}=${total}! Dropped a free Player token in Col ${col + 1} & minted +$3 Gold!`, '🎲');
      } else if (total >= 8 && availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
        spawnFloatingPop(`🎲 Rolled ${total}! Free Token Drop!`, 'text-amber-200', 4800);
        showToast(`🎲 Loaded Knucklebones rolled ${d1}+${d2}=${total}! Dropped a free Player token into Col ${col + 1}!`, '🎲');
      } else {
        state.gold += 2;
        state.stability += 1;
        spawnFloatingPop(`🎲 Rolled ${total}: +$2 Gold & +1 Stab!`, 'text-amber-300', 4600);
        showToast(`🎲 Loaded Knucklebones rolled ${d1}+${d2}=${total}: awarded +$2 Gold & +1 Seismic Stability!`, '🎲');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  leech_lancet(handIdx, col, effCost) {
    const card = CARD_CATALOG.leech_lancet;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playLancetSiphon();
    triggerHaptic([25, 20, 40]);
    setStatusBanner(true, "💉 Bloodletter's Lancet siphoning arcane mana...");

    runCardVFXWithCallback(playBloodletterLancetVFX, [col], 780, () => {
      state.stability = Math.max(1, state.stability - 2);
      state.gold += 2;
      state.mana = Math.min(state.maxMana + 3, state.mana + 1);
      drawCards(1);
      spawnFloatingPop("💉 Lancet Pact: +1M, +1 Card & +$2!", 'text-rose-300', 4800);
      showToast("💉 Bloodletter's Lancet drained 2 Stability to grant +1 Mana, +1 Card, & +$2 Gold!", '💉');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  petrified(handIdx, col, effCost) {
    const card = CARD_CATALOG.petrified;
    const r = aiEngine.getAvailableRow(state.board, col);
    if (r === -1) {
      showToast('Column is full!', '⚠️');
      return true;
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPetrifiedSeal();
    triggerHaptic(30);
    setStatusBanner(true, `🪵 Sealing Col ${col + 1} with Petrified Wood...`);

    runCardVFXWithCallback(playPetrifiedBlockVFX, [r, col], 740, () => {
      spawnTokenMesh(r, col, STONE);
      showToast(`🪵 Petrified Wood Blocker sealed slot in Col ${col + 1}!`, '🪵');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  jar_of_flies(handIdx, col, effCost) {
    const card = CARD_CATALOG.jar_of_flies;
    const aiTargets = [];
    for (let rr = 0; rr < ROWS; rr++) {
      for (let cc = 0; cc < COLS; cc++) {
        if (state.board[rr][cc] === AI) aiTargets.push([rr, cc]);
      }
    }
    const goodRoll = (typeof gameRandom === 'function' ? gameRandom() : Math.random()) < 0.50;
    const pickedTarget = (goodRoll && aiTargets.length > 0)
      ? aiTargets[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * aiTargets.length)]
      : [Math.max(0, aiEngine.getAvailableRow(state.board, col)), col];

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playFlyBuzz(goodRoll);
    triggerHaptic([15, 15, 20, 15, 35]);
    setStatusBanner(true, '🪰 Uncorking Suspicious Jar of Cave Flies...');

    runCardVFXWithCallback(playCaveFliesSwarmVFX, [pickedTarget[0], pickedTarget[1], goodRoll], 780, () => {
      if (goodRoll && aiTargets.length > 0) {
        const [tr, tc] = pickedTarget;
        spawn3DParticleBurst(tr, tc, 0xa3e635, 16, 0.12, 480, 'octa');
        state.board[tr][tc] = EMPTY;
        applyColumnGravity(tc);
        rebuildBoardMeshes([tc]);
        state.gold += 2;
        onTokenShattered(1);
        triggerSettledColumnEnchantments(tc);
        spawnFloatingPop('🪰 Good Flies! Ate AI Token & +$2 Gold!', 'text-amber-300', 5000);
        showToast(`🪰 BZZT! The Cave Flies devoured an AI token in Col ${tc + 1} and coughed up +$2 Gold!`, '🪰');
      } else if (goodRoll) {
        state.gold += 2;
        sfx.playCoinDing();
        spawnFloatingPop('🪰 No AI Tokens—Flies found +$2 Gold!', 'text-amber-300', 4800);
        showToast('🪰 No AI tokens to eat, so the Cave Flies scavenged +$2 Gold for you!', '🪙');
      } else {
        const availR = aiEngine.getAvailableRow(state.board, col);
        if (availR !== -1) {
          spawnTokenMesh(availR, col, STONE);
          spawn3DParticleBurst(availR, col, 0x78716c, 14, 0.11, 460, 'box');
          spawnFloatingPop('🪰 Bad Flies! Dropped Petrified Stone!', 'text-stone-400', 5000);
          showToast(`🪰 BACKFIRE! The confused Cave Flies dropped a Petrified Stone into Col ${col + 1}!`, '🪨');
        } else {
          showToast(`🪰 The Cave Flies buzzed around Col ${col + 1} harmlessly (Column full)!`, '🪰');
        }
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  pickaxe(handIdx, col, effCost) {
    const card = CARD_CATALOG.pickaxe;
    const stoneRows = [];
    for (let rr = 0; rr < ROWS; rr++) {
      if (state.board[rr][col] === STONE) {
        stoneRows.push(rr);
      }
    }
    if (stoneRows.length === 0) {
      showToast(`No Petrified Stone tokens in Col ${col + 1} to mine!`, '⛏️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPickaxeStrike(stoneRows.length);
    triggerHaptic([30, 20, 55]);
    setStatusBanner(true, `⛏️ Swinging Spelunker's Pickaxe down Col ${col + 1}...`);

    runCardVFXWithCallback(playPickaxeSwingVFX, [col, stoneRows], 760, () => {
      stoneRows.forEach((sr) => {
        state.board[sr][col] = EMPTY;
      });
      applyColumnGravity(col);
      rebuildBoardMeshes([col]);
      onTokenShattered(stoneRows.length);
      triggerSettledColumnEnchantments(col);

      showToast(
        `⛏️ Spelunker's Pickaxe shattered ${stoneRows.length} Petrified Stone(s) in Col ${col + 1}!`,
        '⛏️'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  guano_fertilizer(handIdx, col, effCost) {
    const card = CARD_CATALOG.guano_fertilizer;
    const availR = aiEngine.getAvailableRow(state.board, col);
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAlchemyCrucible();
    triggerHaptic([20, 25]);
    setStatusBanner(true, `🧪 Pouring Volatile Guano Poultice into Col ${col + 1}...`);

    runCardVFXWithCallback(playGuanoPoulticeVFX, [col, availR], 760, () => {
      state.stability += 1;
      let purgedSpores = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.CURSED_SPORE) {
          state.enchantGrid[r][col] = ENCHANT_TYPES.SPICE;
          purgedSpores++;
        }
      }
      if (availR !== -1 && state.enchantGrid && state.enchantGrid[availR]) {
        state.enchantGrid[availR][col] = ENCHANT_TYPES.SPICE;
        spawn3DShockwaveRing(availR, col, 0xa3e635, 2.5, 460);
        spawn3DParticleBurst(availR, col, 0xf97316, 16, 0.13, 460, 'octa');
      }
      rebuildEnchantmentRings();
      spawnFloatingPop('🧪 Guano Poultice: Spice Slot & +1 Stab!', 'text-lime-300', 4800);
      showToast(
        `🧪 Volatile Guano Poultice fermented Col ${col + 1} with a Volatile Spice Slot${purgedSpores > 0 ? ` (purged ${purgedSpores} Spore)` : ''} & +1 Stability!`,
        '🧪'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  rusty_bear_trap(handIdx, col, effCost) {
    const card = CARD_CATALOG.rusty_bear_trap;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const isSnapKill = topR !== -1 && state.board[topR][col] === AI;
    const availR = aiEngine.getAvailableRow(state.board, col);
    const vfxR = isSnapKill ? topR : (availR !== -1 ? availR : 2);

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBearTrapSnap(isSnapKill);
    triggerHaptic([35, 25, 55]);
    setStatusBanner(true, `🪤 Clamping Rusted Bear Trap onto Col ${col + 1}...`);

    runCardVFXWithCallback(playRustyBearTrapVFX, [vfxR, col, isSnapKill], 760, () => {
      if (isSnapKill) {
        state.board[topR][col] = EMPTY;
        state.gold += 2;
        rebuildBoardMeshes([col]);
        onTokenShattered(1);
        spawnFloatingPop('🪤 Bear Trap Snap: AI Shattered & +$2!', 'text-amber-300', 4800);
        showToast(`🪤 Rusted Bear Trap amputated the top AI token in Col ${col + 1} & paid +$2 Bounty Gold!`, '🪤');
      } else {
        state.stability += 1;
        if (availR !== -1 && state.enchantGrid && state.enchantGrid[availR]) {
          state.enchantGrid[availR][col] = ENCHANT_TYPES.WEB;
          rebuildEnchantmentRings();
        }
        spawnFloatingPop('🪤 Bear Trap Rigged: Web Slot & +1 Stab!', 'text-purple-300', 4800);
        showToast(`🪤 Rusted Bear Trap rigged a Spider Web Slot in Col ${col + 1} & restored +1 Stability!`, '🪤');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  divining_wishbone(handIdx, col, effCost) {
    const card = CARD_CATALOG.divining_wishbone;
    const centerCol = Math.floor(COLS / 2);
    if (col === centerCol) {
      showToast(`Target a non-center column to compare against Col ${centerCol + 1}!`, '🦴');
      return true;
    }
    let targetCount = 0;
    let centerCount = 0;
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== EMPTY && state.board[r][col] !== VOID_CELL) targetCount++;
      if (state.board[r][centerCol] !== EMPTY && state.board[r][centerCol] !== VOID_CELL) centerCount++;
    }
    const matched = targetCount === centerCount;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playWishboneSnap(matched);
    triggerHaptic([20, 30]);
    setStatusBanner(true, `🦴 Snapping Split Wishbone across Col ${col + 1} & Col 4...`);

    runCardVFXWithCallback(playSplitWishboneVFX, [col, matched], 780, () => {
      const availR = aiEngine.getAvailableRow(state.board, col);
      if (matched && availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        state.gold += 2;
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
        spawnFloatingPop('🦴 Wishbone Match: Free Drop & +$2!', 'text-amber-300', 4800);
        showToast(`🦴 Split Wishbone matched Col 4 height! Dropped a free Player token in Col ${col + 1} & +$2 Gold!`, '🦴');
      } else {
        state.gold += 3;
        state.stability += 2;
        spawnFloatingPop('🦴 Wishbone Snap: +$3 Gold & +2 Stab!', 'text-amber-300', 4800);
        showToast('🦴 Split Wishbone snapped unevenly: awarded +$3 Gold & +2 Seismic Stability!', '🦴');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  tar_bubble(handIdx, col, effCost) {
    const card = CARD_CATALOG.tar_bubble;
    let topAiIdx = -1;
    let topAiRow = -1;
    const occupiedRows = [];
    const tokens = [];
    for (let r = 0; r < ROWS; r++) {
      const cell = state.board[r][col];
      if (cell !== EMPTY && cell !== VOID_CELL) {
        occupiedRows.push(r);
        tokens.push(cell);
        if (cell === AI) {
          topAiIdx = tokens.length - 1;
          topAiRow = r;
        }
      }
    }
    const fromR = topAiRow !== -1 ? topAiRow : (occupiedRows.length > 0 ? occupiedRows[occupiedRows.length - 1] : 1);
    const toR = occupiedRows.length > 0 ? occupiedRows[0] : 0;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playTarBubbleGurgle();
    triggerHaptic([30, 25, 45]);
    setStatusBanner(true, `🛢️ Boiling Tar Pitch dragging Col ${col + 1} downward...`);

    const hasNonAiBelow = topAiIdx > 0 && tokens.slice(0, topAiIdx).some((t) => t !== AI);
    runCardVFXWithCallback(playBoilingTarPitchVFX, [col, fromR, toR], 800, () => {
      state.stability += 1;
      if (topAiIdx > 0 && hasNonAiBelow && tokens.length >= 2) {
        const [pulledAi] = tokens.splice(topAiIdx, 1);
        tokens.unshift(pulledAi);
        occupiedRows.forEach((rr, i) => {
          state.board[rr][col] = tokens[i];
        });
        rebuildBoardMeshes([col]);
        triggerSettledColumnEnchantments(col);
        spawnFloatingPop('🛢️ Tar Pitch: Dragged AI to Bottom!', 'text-purple-300', 4800);
        showToast(`🛢️ Boiling Tar Pitch dragged the top AI token in Col ${col + 1} to the bottom & floated your tokens up!`, '🛢️');
      } else {
        const availR = aiEngine.getAvailableRow(state.board, col);
        state.gold += 2;
        if (availR !== -1) {
          spawnTokenMesh(availR, col, STONE);
        }
        showToast(`🛢️ Boiling Tar Pitch coagulated into a Stone Blocker in Col ${col + 1} & yielded +$2 Gold (+1 Stability)!`, '🛢️');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  tectonic_anchor(handIdx, col, effCost) {
    const card = CARD_CATALOG.tectonic_anchor;
    const availR = aiEngine.getAvailableRow(state.board, col);
    const anchorRow = availR !== -1 ? availR : Math.max(0, aiEngine.getTopOccupiedRow(state.board, col));
    const upgradedToAmplifier = availR !== -1 && state.enchantGrid && state.enchantGrid[availR] && state.enchantGrid[availR][col] === ENCHANT_TYPES.GILDED;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playTectonicAnchor(upgradedToAmplifier);
    triggerHaptic([30, 20, 45]);
    setStatusBanner(true, `⏳ Clamping Tectonic Anchor onto Col ${col + 1}...`);

    runCardVFXWithCallback(playTectonicAnchorVFX, [col, anchorRow, upgradedToAmplifier], 760, () => {
      state.stability += 3;
      if (availR !== -1 && state.enchantGrid && state.enchantGrid[availR]) {
        if (upgradedToAmplifier) {
          state.enchantGrid[availR][col] = ENCHANT_TYPES.AMPLIFIER;
          rebuildEnchantmentRings();
          spawnFloatingPop('⏳ +3 Stability & Amplifier Slot!', 'text-sky-300', 4800);
          showToast(`⏳ Tectonic Anchor added +3 Stability & upgraded Col ${col + 1} to a Wild Amplifier Slot!`, '💎');
        } else {
          state.enchantGrid[availR][col] = ENCHANT_TYPES.GILDED;
          rebuildEnchantmentRings();
          spawnFloatingPop('⏳ +3 Stability & Gilded Slot!', 'text-amber-300', 4800);
          showToast(`⏳ Tectonic Anchor reinforced +3 Stability & gilded the next slot in Col ${col + 1}!`, '⏳');
        }
      } else {
        spawnFloatingPop('⏳ +3 Seismic Stability!', 'text-amber-300', 4800);
        showToast('⏳ Tectonic Anchor reinforced the cavern ceiling for +3 Seismic Stability!', '⏳');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  lodestone(handIdx, col, effCost) {
    const card = CARD_CATALOG.lodestone;
    const occupiedRows = [];
    const playerTokens = [];
    const blockerTokens = [];
    const playerFromRows = [];
    const blockerFromRows = [];

    for (let r = 0; r < ROWS; r++) {
      const cell = state.board[r][col];
      if (cell !== EMPTY && cell !== VOID_CELL) {
        occupiedRows.push(r);
        if (cell === PLAYER || cell === WILD) {
          playerTokens.push(cell);
          playerFromRows.push(r);
        } else {
          blockerTokens.push(cell);
          blockerFromRows.push(r);
        }
      }
    }

    if (occupiedRows.length < 2 || playerTokens.length === 0 || blockerTokens.length === 0) {
      showToast(`Col ${col + 1} needs both your tokens and AI/Stone pieces to polarize!`, '🧲');
      return true;
    }

    const polarizedStack = [...blockerTokens, ...playerTokens];
    const anyChanged = occupiedRows.some((r, i) => state.board[r][col] !== polarizedStack[i]);
    if (!anyChanged) {
      showToast(`Your tokens are already at the top of Col ${col + 1}!`, '🧲');
      return true;
    }

    const orderedFromRows = [...blockerFromRows, ...playerFromRows];
    const transitions = orderedFromRows.map((fromR, i) => ({
      fromR,
      toR: occupiedRows[i],
      isPlayerType: i >= blockerFromRows.length
    }));

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playLodestonePolarity();
    triggerHaptic([25, 25, 45]);
    spawn3DColumnBeam(col, 0x38bdf8, 0.42, 560, true);
    setStatusBanner(true, `🧲 Lodestone Polarity levitating tokens in Col ${col + 1}...`);

    runCardVFXWithCallback(playLodestonePolarityVFX, [col, transitions], 780, () => {
      for (let i = 0; i < occupiedRows.length; i++) {
        state.board[occupiedRows[i]][col] = polarizedStack[i];
      }
      const highestR = occupiedRows[occupiedRows.length - 1];
      state.lastPlayedCell = [highestR, col];

      rebuildBoardMeshes([col]);
      occupiedRows.forEach((rr) => {
        if (state.meshes[rr] && state.meshes[rr][col]) {
          const isRising = state.board[rr][col] === PLAYER || state.board[rr][col] === WILD;
          state.meshes[rr][col].position.y = state.meshes[rr][col].userData.targetY + (isRising ? -0.32 : 0.36);
          state.meshes[rr][col].userData.velY = 0;
        }
        if (
          (state.board[rr][col] === PLAYER || state.board[rr][col] === WILD) &&
          state.enchantGrid[rr][col] !== ENCHANT_TYPES.NONE
        ) {
          triggerSlotEnchantment(rr, col, PLAYER);
        }
      });

      spawn3DShockwaveRing(highestR, col, 0x2dd4bf, 2.5, 480);
      spawn3DParticleBurst(highestR, col, 0xfbbf24, 16, 0.13, 480, 'octa');
      spawnFloatingPop('🧲 Polarity Pulled Tokens Up!', 'text-teal-300', 4800);
      showToast(`🧲 Lodestone Polarity pulled your tokens to the top of Col ${col + 1}!`, '🧲');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  hibachi(handIdx, col, effCost) {
    const card = CARD_CATALOG.hibachi;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const hasAi = topR !== -1 && state.board[topR][col] === AI;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playHibachiSizzle();
    triggerHaptic([35, 25, 50]);
    setStatusBanner(true, `🍜 Spicy Miso Hibachi Flare searing Col ${col + 1}...`);

    runCardVFXWithCallback(playHibachiFlareVFX, [topR !== -1 ? topR : 2, col, hasAi], 780, () => {
      state.stability += 2;
      if (hasAi) {
        state.board[topR][col] = EMPTY;
        rebuildBoardMeshes([col]);
        onTokenShattered(1);
        showToast(`🍜 Hibachi Flare seared AI token in Col ${col + 1} & restored +2 Stability!`, '🔥');
      } else {
        showToast('🍜 Hibachi Flare warmed the cavern for +2 Seismic Stability!', '🍜');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  alchemy_crucible(handIdx, col, effCost) {
    const card = CARD_CATALOG.alchemy_crucible;
    let targetR = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI || state.board[r][col] === STONE) {
        targetR = r;
        break;
      }
    }
    if (targetR === -1) {
      showToast('Pick a column containing an AI or Petrified Stone token to smelt!', '⚗️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAlchemyCrucible();
    triggerHaptic([35, 25, 55]);
    spawn3DColumnBeam(col, 0xe879f9, 0.42, 540, true);
    setStatusBanner(true, `⚗️ Alchemical Crucible dissolving blocker in Col ${col + 1}...`);

    runCardVFXWithCallback(playAlchemyCrucibleVFX, [targetR, targetR, col], 780, () => {
      state.board[targetR][col] = EMPTY;
      state.gold += 2;
      applyColumnGravity(col);
      rebuildBoardMeshes([col]);
      onTokenShattered(1);

      const enchantRow = aiEngine.getAvailableRow(state.board, col);
      const slotRow = enchantRow !== -1 ? enchantRow : targetR;
      if (state.enchantGrid && state.enchantGrid[slotRow]) {
        state.enchantGrid[slotRow][col] = ENCHANT_TYPES.AMPLIFIER;
        rebuildEnchantmentRings();
      }

      triggerSettledColumnEnchantments(col);
      spawnFloatingPop('⚗️ Smelted: +$2 & Wild Slot!', 'text-sky-300', 5000);
      showToast(
        `⚗️ Alchemical Crucible smelted blocker in Col ${col + 1} for +$2 Gold & spawned a Wild Amplifier Slot!`,
        '⚗️'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  guillotine_blade(handIdx, col, effCost) {
    const card = CARD_CATALOG.guillotine_blade;
    const spanCols = [col];
    if (state.isCylinderPhase) { spanCols.push((col - 1 + COLS) % COLS, (col + 1) % COLS); } else { if (col > 0) spanCols.push(col - 1); if (col < COLS - 1) spanCols.push(col + 1); }

    let bestCol = -1;
    let bestTopR = -1;
    let bestPriority = -1;
    for (const c of spanCols) {
      const topR = aiEngine.getTopOccupiedRow(state.board, c);
      if (topR !== -1 && (state.board[topR][c] === AI || state.board[topR][c] === STONE)) {
        const isAiPiece = state.board[topR][c] === AI ? 1 : 0;
        const isTargetCol = c === col ? 1 : 0;
        const prio = topR * 100 + isAiPiece * 10 + isTargetCol;
        if (prio > bestPriority) {
          bestPriority = prio;
          bestCol = c;
          bestTopR = topR;
        }
      }
    }
    if (bestCol === -1) {
      showToast('Pick a 3-column span with at least 1 exposed AI or Stone token on top to decapitate!', '🪓');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playGuillotineSlice();
    triggerHaptic([40, 25, 65]);
    setStatusBanner(true, `🪓 Dropping Weighted Guillotine down Col ${bestCol + 1}...`);

    runCardVFXWithCallback(playGuillotineBladeVFX, [bestCol, bestTopR], 800, () => {
      state.board[bestTopR][bestCol] = EMPTY;
      state.gold += 2;
      rebuildBoardMeshes([bestCol]);
      onTokenShattered(1);
      spawnFloatingPop('🪓 Guillotine: Decapitated & +$2!', 'text-rose-300', 4800);
      showToast(`🪓 Weighted Guillotine decapitated the tallest stack (Col ${bestCol + 1}) & minted +$2 Gold!`, '🪓');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  mercury_siphon(handIdx, col, effCost) {
    const card = CARD_CATALOG.mercury_siphon;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    if (topR === -1) {
      showToast(`Col ${col + 1} is empty!`, '🌡️');
      return true;
    }
    const candidates = (state.isCylinderPhase ? [(col - 1 + COLS) % COLS, (col + 1) % COLS] : [col - 1, col + 1]).filter((nc) => nc >= 0 && nc < COLS && aiEngine.getAvailableRow(state.board, nc) !== -1);
    if (candidates.length === 0) {
      showToast('Adjacent columns are full!', '⚠️');
      return true;
    }
    const origCell = state.board[topR][col];
    let movingType = origCell;
    if (movingType === STONE || movingType === AI) movingType = PLAYER;
    let destCol = candidates[0];
    if (candidates.length > 1) {
      let bestCandScore = -Infinity;
      for (const nc of candidates) {
        const nr = aiEngine.getAvailableRow(state.board, nc);
        state.board[topR][col] = EMPTY;
        state.board[nr][nc] = movingType;
        const wins = !!aiEngine.findWinningLine(state.board, PLAYER);
        const ench = (state.enchantGrid && state.enchantGrid[nr]) ? state.enchantGrid[nr][nc] : ENCHANT_TYPES.NONE;
        const enchBonus = (ench === ENCHANT_TYPES.GILDED || ench === ENCHANT_TYPES.SPICE || ench === ENCHANT_TYPES.WEB) ? 50 : 0;
        const centerBonus = 10 - Math.abs(nc - 3) * 2;
        const candScore = (wins ? 10000 : 0) + enchBonus + centerBonus;
        state.board[nr][nc] = EMPTY;
        state.board[topR][col] = origCell;
        if (candScore > bestCandScore) {
          bestCandScore = candScore;
          destCol = nc;
        }
      }
    }
    const destR = aiEngine.getAvailableRow(state.board, destCol);

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playQuicksilverFlow();
    triggerHaptic([25, 25, 40]);
    setStatusBanner(true, `🌡️ Quicksilver Siphon flowing from Col ${col + 1} to Col ${destCol + 1}...`);

    if (state.meshes[topR] && state.meshes[topR][col]) {
      state.meshes[topR][col].visible = false;
    }

    runCardVFXWithCallback(playQuicksilverSiphonVFX, [topR, col, destR, destCol], 780, () => {
      state.board[topR][col] = EMPTY;
      state.board[destR][destCol] = movingType;
      state.stability += 1;
      rebuildBoardMeshes([col, destCol]);
      triggerSlotEnchantment(destR, destCol, movingType === AI ? AI : PLAYER);
      spawnFloatingPop(`🌡️ Siphoned to Col ${destCol + 1} & +1 Stab!`, 'text-sky-300', 4800);
      showToast(`🌡️ Quicksilver Siphon slid the top of Col ${col + 1} into Col ${destCol + 1} & restored +1 Stability!`, '🌡️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  mimic_tooth(handIdx, col, effCost) {
    const card = CARD_CATALOG.mimic_tooth;
    const stoneRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] === STONE) stoneRows.push(r);
    }
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const vfxRows = stoneRows.length > 0 ? stoneRows : [Math.max(0, topR)];

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playMimicChomp();
    triggerHaptic([35, 25, 55]);
    setStatusBanner(true, `🦷 Ravenous Mimic Tooth chomping Col ${col + 1}...`);

    runCardVFXWithCallback(playMimicToothVFX, [col, vfxRows], 800, () => {
      if (stoneRows.length > 0) {
        stoneRows.forEach((sr) => {
          state.board[sr][col] = EMPTY;
        });
        const goldGain = stoneRows.length * 3;
        state.gold += goldGain;
        sfx.playCoinDing();
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        onTokenShattered(stoneRows.length);
        triggerSettledColumnEnchantments(col);
        spawnFloatingPop(`🦷 Mimic Chomp: +$${goldGain} Gold!`, 'text-amber-300', 5000);
        showToast(`🦷 Ravenous Mimic Tooth devoured ${stoneRows.length} Stone(s) in Col ${col + 1} for +$${goldGain} Gold!`, '🦷');
      } else if (topR !== -1 && state.board[topR][col] === AI) {
        state.board[topR][col] = EMPTY;
        if (state.enchantGrid && state.enchantGrid[topR]) {
          state.enchantGrid[topR][col] = ENCHANT_TYPES.GILDED;
          rebuildEnchantmentRings();
        }
        rebuildBoardMeshes([col]);
        onTokenShattered(1);
        showToast(`🦷 Ravenous Mimic Tooth chomped the top AI token in Col ${col + 1} & left a Gilded Slot!`, '🦷');
      } else {
        const ar = aiEngine.getAvailableRow(state.board, col);
        state.gold += 2;
        if (ar !== -1 && state.enchantGrid && state.enchantGrid[ar]) {
          state.enchantGrid[ar][col] = ENCHANT_TYPES.GILDED;
          rebuildEnchantmentRings();
        }
        showToast(`🦷 Ravenous Mimic Tooth gilded Col ${col + 1} & coughed up +$2 Gold!`, '🦷');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  inversion(handIdx, col, effCost) {
    const card = CARD_CATALOG.inversion;
    const occupiedRows = [];
    const stack = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== EMPTY && state.board[r][col] !== VOID_CELL) {
        occupiedRows.push(r);
        stack.push(state.board[r][col]);
      }
    }
    if (stack.length < 2) {
      showToast('Need at least 2 tokens to invert!', '⚠️');
      return true;
    }

    state.busy = true;
    sfx.playGravityVortex();
    triggerHaptic([25, 30, 45]);
    consumeCardAndClearSelection(handIdx, effCost);
    setStatusBanner(true, `🌀 Gravity Inversion flipping Col ${col + 1} upside down...`);

    runCardVFXWithCallback(playColumnInversionVFX, [col], 760, () => {
      stack.reverse();
      for (let i = 0; i < occupiedRows.length; i++) {
        state.board[occupiedRows[i]][col] = stack[i];
      }
      triggerSettledColumnEnchantments(col);
      rebuildBoardMeshes([col]);
      showToast(`🌀 Gravity Inversion flipped Col ${col + 1} upside down!`, '🌀');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  pendulum_scythe(handIdx, col, effCost) {
    const card = CARD_CATALOG.pendulum_scythe;
    let targetRow = aiEngine.getTopOccupiedRow(state.board, col);
    if (targetRow === -1) {
      for (let r = ROWS - 1; r >= 0; r--) {
        if (state.board[r].some((cell) => cell === AI || cell === STONE)) {
          targetRow = r;
          break;
        }
      }
    }
    if (targetRow === -1) {
      showToast('No tokens on the board for Pendulum Scythe to sweep!', '⚔️');
      return true;
    }

    const hitCols = [];
    const colOrder = [col, ...Array.from({ length: COLS }, (_, i) => i).filter((i) => i !== col)];
    for (const c of colOrder) {
      if (hitCols.length >= 2) break;
      if (state.board[targetRow][c] === AI || state.board[targetRow][c] === STONE) {
        hitCols.push(c);
      }
    }
    if (hitCols.length === 0) {
      showToast(`No AI or Stone tokens on Row ${targetRow + 1} to slice!`, '⚔️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPendulumWhoosh();
    triggerHaptic([35, 25, 55]);
    setStatusBanner(true, `⚔️ Swinging Pendulum Scythe across Row ${targetRow + 1}...`);

    runCardVFXWithCallback(playPendulumScytheVFX, [targetRow, hitCols], 820, () => {
      hitCols.forEach((c) => {
        state.board[targetRow][c] = EMPTY;
        applyColumnGravity(c);
      });
      rebuildBoardMeshes(hitCols);
      onTokenShattered(hitCols.length);
      hitCols.forEach((c) => triggerSettledColumnEnchantments(c));
      spawnFloatingPop(`⚔️ Pendulum Scythe: Sliced ${hitCols.length} Token(s)!`, 'text-teal-300', 4800);
      showToast(`⚔️ Swinging Pendulum Scythe swept Row ${targetRow + 1} & shattered ${hitCols.length} blocker(s)!`, '⚔️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  wax_effigy(handIdx, col, effCost) {
    const card = CARD_CATALOG.wax_effigy;
    let aiRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI) {
        aiRow = r;
        break;
      }
    }
    if (aiRow === -1) {
      for (let c = 0; c < COLS; c++) {
        const topR = aiEngine.getTopOccupiedRow(state.board, c);
        if (topR !== -1 && state.board[topR][c] === AI) {
          col = c;
          aiRow = topR;
          break;
        }
      }
    }
    if (aiRow === -1) {
      showToast('No AI token available to hex with Pins & Wax Effigy!', '🪡');
      return true;
    }
    const neighborCol = state.isCylinderPhase ? ((col + 1) % COLS) : (col < COLS - 1 ? col + 1 : col - 1);

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playWaxEffigyPierce();
    triggerHaptic([25, 30, 45]);
    setStatusBanner(true, `🪡 Piercing Pins & Wax Effigy on Col ${col + 1}...`);

    runCardVFXWithCallback(playWaxEffigyVFX, [aiRow, col, neighborCol], 800, () => {
      state.board[aiRow][col] = PLAYER;
      state.lastPlayedCell = [aiRow, col];
      state.stability += 1;

      const ar = aiEngine.getAvailableRow(state.board, neighborCol);
      if (ar !== -1 && state.enchantGrid && state.enchantGrid[ar]) {
        state.enchantGrid[ar][neighborCol] = ENCHANT_TYPES.WEB;
        rebuildEnchantmentRings();
      }
      rebuildBoardMeshes([col]);
      spawnFloatingPop('🪡 Wax Effigy: Stole AI Token & Hexed Web!', 'text-purple-300', 4800);
      showToast(`🪡 Pins & Wax Effigy converted the top AI token in Col ${col + 1} & hexed Col ${neighborCol + 1} with a Web Slot!`, '🪡');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  transmute(handIdx, col, effCost) {
    const card = CARD_CATALOG.transmute;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    if (topR === -1 || (state.board[topR][col] !== AI && state.board[topR][col] !== STONE)) {
      showToast('Pick a column topped by an AI or Stone token!', '⚠️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSurrealTransmute();
    triggerHaptic([20, 35, 30]);
    setStatusBanner(true, `✨ Surrealist Transmute warping top of Col ${col + 1}...`);

    runCardVFXWithCallback(playSurrealTransmuteVFX, [topR, col], 760, () => {
      state.board[topR][col] = PLAYER;
      state.gold += 2;
      state.lastPlayedCell = [topR, col];
      rebuildBoardMeshes();
      if (state.enchantGrid[topR][col] !== ENCHANT_TYPES.NONE) {
        triggerSlotEnchantment(topR, col, PLAYER);
      }
      showToast(`✨ Surrealist Transmute warped top of Col ${col + 1} into your Amber token (+$2 Gold)!`, '✨');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  echo_drop(handIdx, col, effCost) {
    const card = CARD_CATALOG.echo_drop;
    const r1 = aiEngine.getAvailableRow(state.board, col);
    if (r1 === -1) {
      showToast('Column is full!', '⚠️');
      return true;
    }
    const r2 = r1 + 1 < ROWS && (!state.boardMask || state.boardMask[r1 + 1][col]) ? r1 + 1 : -1;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playEchoTwinDrop();
    triggerHaptic([25, 35, 45]);
    setStatusBanner(true, `♊ Subterranean Echo Drop resonating in Col ${col + 1}...`);

    runCardVFXWithCallback(playEchoTwinDropVFX, [r1, r2, col], 760, () => {
      spawnTokenMesh(r1, col, PLAYER);
      state.lastPlayedCell = [r1, col];
      triggerSlotEnchantment(r1, col, PLAYER);
      checkPlayerDropGambits(col);
      const nextR = aiEngine.getAvailableRow(state.board, col);
      if (nextR !== -1) {
        spawnTokenMesh(nextR, col, PLAYER);
        state.lastPlayedCell = [nextR, col];
        if (state.meshes[nextR] && state.meshes[nextR][col]) {
          state.meshes[nextR][col].position.y += CELL_SPACING * 0.85;
        }
        triggerSlotEnchantment(nextR, col, PLAYER);
        checkPlayerDropGambits(col);
      }
      showToast(`♊ Echo Drop stacked 2 tokens in Col ${col + 1}!`, '♊');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  hydraulic_piston(handIdx, col, effCost) {
    const card = CARD_CATALOG.hydraulic_piston;
    const neighborCol = state.isCylinderPhase ? ((col + 1) % COLS) : (col < COLS - 1 ? col + 1 : col - 1);
    const stackA = [];
    const stackB = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== EMPTY && state.board[r][col] !== VOID_CELL) stackA.push(state.board[r][col]);
      if (state.board[r][neighborCol] !== EMPTY && state.board[r][neighborCol] !== VOID_CELL) stackB.push(state.board[r][neighborCol]);
    }
    if (stackA.length === 0 && stackB.length === 0) {
      showToast('Both columns are empty!', '⚠️');
      return true;
    }
    let capA = 0, capB = 0;
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== VOID_CELL) capA++;
      if (state.board[r][neighborCol] !== VOID_CELL) capB++;
    }
    if (stackA.length > capB || stackB.length > capA) {
      showToast('Carved cavern ceiling blocks swapping unequal column heights!', '⚠️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSteamPistonHiss();
    triggerHaptic([30, 30, 45]);
    setStatusBanner(true, `🔩 Steam Hydraulic Piston swapping Col ${col + 1} & Col ${neighborCol + 1}...`);

    runCardVFXWithCallback(playSteamHydraulicPistonVFX, [col, neighborCol], 820, () => {
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][col] !== VOID_CELL) state.board[r][col] = EMPTY;
        if (state.board[r][neighborCol] !== VOID_CELL) state.board[r][neighborCol] = EMPTY;
      }
      let idxA = 0;
      let idxB = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][col] !== VOID_CELL && idxB < stackB.length) {
          state.board[r][col] = stackB[idxB++];
        }
        if (state.board[r][neighborCol] !== VOID_CELL && idxA < stackA.length) {
          state.board[r][neighborCol] = stackA[idxA++];
        }
      }
      state.stability += 2;
      rebuildBoardMeshes([col, neighborCol]);
      triggerSettledColumnEnchantments(col);
      triggerSettledColumnEnchantments(neighborCol);
      showToast(`🔩 Steam Hydraulic Piston swapped Col ${col + 1} & Col ${neighborCol + 1} (+2 Stability)!`, '🔩');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  ouroboros_fang(handIdx, col, effCost) {
    const card = CARD_CATALOG.ouroboros_fang;
    const spanCols = [col];
    if (state.isCylinderPhase) { spanCols.push((col - 1 + COLS) % COLS, (col + 1) % COLS); } else { if (col > 0) spanCols.push(col - 1); if (col < COLS - 1) spanCols.push(col + 1); }

    const hasAnyToken = spanCols.some((c) => aiEngine.getBottomOccupiedRow(state.board, c) !== -1);
    if (!hasAnyToken) {
      showToast('No tokens in target columns for Ouroboros World-Eater!', '🐍');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playOuroborosDevour();
    triggerHaptic([35, 30, 55]);
    setStatusBanner(true, '🐍 Ouroboros World-Eater cycling bottom row to the top...');

    runCardVFXWithCallback(playOuroborosWorldEaterVFX, [col, spanCols], 860, () => {
      let digested = 0;
      let cycled = 0;
      const touchedCols = [];

      for (const c of spanCols) {
        const botR = aiEngine.getBottomOccupiedRow(state.board, c);
        if (botR !== -1) {
          const botType = state.board[botR][c];
          state.board[botR][c] = EMPTY;
          applyColumnGravity(c);
          touchedCols.push(c);
          if (botType === AI || botType === STONE) {
            digested++;
            spawn3DParticleBurst(botR, c, 0x4ade80, 14, 0.13, 460, 'octa');
          } else {
            const topAvail = aiEngine.getAvailableRow(state.board, c);
            if (topAvail !== -1) {
              state.board[topAvail][c] = botType;
              cycled++;
              spawn3DShockwaveRing(topAvail, c, 0xfde047, 2.4, 460);
            }
          }
        }
      }
      if (digested > 0) {
        state.gold += digested * 2;
        onTokenShattered(digested);
      }
      rebuildBoardMeshes(touchedCols);
      touchedCols.forEach((c) => triggerSettledColumnEnchantments(c));
      spawnFloatingPop(`🐍 Ouroboros: ${digested} Digested (+$${digested * 2}) / ${cycled} Cycled!`, 'text-emerald-300', 5000);
      showToast(`🐍 Ouroboros World-Eater digested ${digested} enemy/stone piece(s) (+$${digested * 2}) & looped ${cycled} of yours to the top!`, '🐍');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  croupier_jackpot(handIdx, col, effCost) {
    const card = CARD_CATALOG.croupier_jackpot;
    const previewR = aiEngine.getAvailableRow(state.board, col);
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    if (previewR === -1 && (topR === -1 || (state.board[topR][col] !== AI && state.board[topR][col] !== STONE))) {
      showToast('Column is already full of your tokens!', '⚠️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playMidasFanfare();
    triggerHaptic([35, 25, 55]);
    setStatusBanner(true, `🎰 Spinning Croupier's Rigged Jackpot on Col ${col + 1}...`);

    runCardVFXWithCallback(playCroupierJackpotVFX, [col, previewR], 860, () => {
      let r = aiEngine.getAvailableRow(state.board, col);
      if (r !== -1) {
        spawnTokenMesh(r, col, PLAYER);
        triggerSlotEnchantment(r, col, PLAYER);
        checkPlayerDropGambits(col);
      } else if (topR !== -1 && (state.board[topR][col] === AI || state.board[topR][col] === STONE)) {
        state.board[topR][col] = PLAYER;
        state.lastPlayedCell = [topR, col];
        rebuildBoardMeshes([col]);
      }

      let gildedAdded = 0;
      for (let rr = 0; rr < ROWS && gildedAdded < 2; rr++) {
        if (
          state.board[rr][col] === EMPTY &&
          state.enchantGrid &&
          state.enchantGrid[rr] &&
          state.enchantGrid[rr][col] === ENCHANT_TYPES.NONE
        ) {
          state.enchantGrid[rr][col] = ENCHANT_TYPES.GILDED;
          gildedAdded++;
        }
      }
      rebuildEnchantmentRings();

      let totalEnchants = 0;
      for (let rr = 0; rr < ROWS; rr++) {
        for (let cc = 0; cc < COLS; cc++) {
          if (state.enchantGrid && state.enchantGrid[rr] && state.enchantGrid[rr][cc] !== ENCHANT_TYPES.NONE) {
            totalEnchants++;
          }
        }
      }
      const payout = Math.max(3, totalEnchants);
      state.gold += payout;
      spawnFloatingPop(`🎰 Croupier Jackpot: Token & +$${payout} Gold!`, 'text-amber-300', 5000);
      showToast(`🎰 Croupier's Rigged Jackpot dropped your token in Col ${col + 1}, gilded ${gildedAdded} slot(s), & paid +$${payout} Gold!`, '🎰');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  brimstone_beam(handIdx, col, effCost) {
    const card = CARD_CATALOG.brimstone_beam;
    const targetRows = [];
    for (let rr = 0; rr < ROWS; rr++) {
      if (state.board[rr][col] === AI || state.board[rr][col] === STONE) {
        targetRows.push(rr);
      }
    }
    if (targetRows.length === 0) {
      showToast('Pick a column containing at least 1 AI or Petrified Stone token to vaporize!', '⚠️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBrimstoneLaser();
    triggerHaptic([60, 30, 90, 30, 70]);
    setStatusBanner(true, `🩸 Charging Sulfuric Brimstone Laser over Col ${col + 1}...`);

    runCardVFXWithCallback(playBrimstoneLaserVFX, [col, targetRows], 840, () => {
      targetRows.forEach((rr) => {
        state.board[rr][col] = EMPTY;
      });
      applyColumnGravity(col);
      rebuildBoardMeshes([col]);
      onTokenShattered(targetRows.length);
      triggerSettledColumnEnchantments(col);

      spawnFloatingPop(`🩸 BRIMSTONE! Vaporized ${targetRows.length} Piece(s)!`, 'text-rose-400', 5200);
      showToast(`🩸 Sulfuric Brimstone Laser obliterated ${targetRows.length} AI/Stone token(s) in Col ${col + 1}!`, '🩸');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  basilisk_gaze(handIdx, col, effCost) {
    const card = CARD_CATALOG.basilisk_gaze;
    const colOrder = [col, ...Array.from({ length: COLS }, (_, i) => i).filter((i) => i !== col)];
    const calcifiedTargets = [];
    for (const c of colOrder) {
      if (calcifiedTargets.length >= 2) break;
      const topR = aiEngine.getTopOccupiedRow(state.board, c);
      if (topR !== -1 && state.board[topR][c] === AI) {
        calcifiedTargets.push([topR, c]);
      }
    }
    if (calcifiedTargets.length === 0) {
      showToast('No top AI tokens on the board for Petrifying Basilisk Gaze!', '🦎');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBasiliskHiss();
    triggerHaptic([40, 30, 65]);
    setStatusBanner(true, '🦎 Petrifying Basilisk Gaze sweeping the cavern...');

    runCardVFXWithCallback(playBasiliskGazeVFX, [calcifiedTargets], 860, () => {
      calcifiedTargets.forEach(([tr, tc]) => {
        state.board[tr][tc] = STONE;
      });
      const [sr, sc] = calcifiedTargets[0];
      state.board[sr][sc] = EMPTY;
      applyColumnGravity(sc);
      state.gold += 4;
      state.stability += 3;

      rebuildBoardMeshes(calcifiedTargets.map(([, c]) => c));
      onTokenShattered(1);
      spawnFloatingPop('🦎 Basilisk Gaze: Calcified, +$4 & +3 Stab!', 'text-lime-300', 5000);
      showToast(`🦎 Petrifying Basilisk Gaze calcified ${calcifiedTargets.length} AI token(s), shattered 1 for +$4 Gold, & restored +3 Stability!`, '🦎');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  seraphim_halo(handIdx, col, effCost) {
    const card = CARD_CATALOG.seraphim_halo;
    const availCheck = aiEngine.getAvailableRow(state.board, col);
    let hasBlockerInCol = false;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI || state.board[r][col] === STONE) {
        hasBlockerInCol = true;
        break;
      }
    }
    if (availCheck === -1 && !hasBlockerInCol) {
      showToast('Column is already full of your tokens!', '⚠️');
      return true;
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSacredHeartChoir();
    triggerHaptic([35, 30, 60]);
    setStatusBanner(true, `🪽 Six-Winged Seraphim Halo descending upon Col ${col + 1}...`);

    runCardVFXWithCallback(playSeraphimHaloVFX, [col], 860, () => {
      state.stability += 3;
      let sanctifiedR = -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (state.board[r][col] === AI || state.board[r][col] === STONE) {
          state.board[r][col] = PLAYER;
          state.lastPlayedCell = [r, col];
          sanctifiedR = r;
          break;
        }
      }
      const availR = aiEngine.getAvailableRow(state.board, col);
      if (availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
      }
      rebuildBoardMeshes([col]);
      const effR = Math.max(0, aiEngine.getTopOccupiedRow(state.board, col));
      spawn3DShockwaveRing(effR, col, 0xfacc15, 2.8, 520);
      spawn3DParticleBurst(effR, col, 0xfde047, 20, 0.15, 540, 'octa');
      spawnFloatingPop('🪽 Seraphim Halo: Sanctified, Drop & +3 Stab!', 'text-amber-200', 5000);
      showToast(
        sanctifiedR !== -1
          ? `🪽 Six-Winged Seraphim Halo sanctified a blocker in Col ${col + 1} to your color, dropped a token, & restored +3 Stability!`
          : `🪽 Six-Winged Seraphim Halo blessed Col ${col + 1} with a token drop & +3 Seismic Stability!`,
        '🪽'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },


  // ==========================================================================
  // DOUBLE ARSENAL EXPANSION: 31 NEW ARCANE CARD HANDLERS + DEAD WEIGHT (32 Bespoke VFX)
  // ==========================================================================
  chalk_line(handIdx, col, effCost) {
    const card = CARD_CATALOG.chalk_line;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const availR = aiEngine.getAvailableRow(state.board, col);
    const isEmptyGild = topR === -1 && availR !== -1;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPebbleTamp();
    triggerHaptic(18);
    setStatusBanner(true, "📏 Snapping Surveyor's Chalk Line...");

    runCardVFXWithCallback(playChalkLineSnapVFX, [col, Math.max(0, availR), isEmptyGild], 720, () => {
      state.stability += 1;
      if (isEmptyGild && state.enchantGrid && state.enchantGrid[availR]) {
        state.enchantGrid[availR][col] = ENCHANT_TYPES.GILDED;
        rebuildEnchantmentRings();
        spawnFloatingPop('📏 Chalk Line: Gilded Base & +1 Stab!', 'text-amber-300');
        showToast(`📏 Surveyor's Chalk Line gilded the base of empty Col ${col + 1} & restored +1 Stability!`, '📏');
      } else {
        state.gold += 2;
        sfx.playCoinDing();
        spawnFloatingPop('📏 Chalk Line: +$2 Gold & +1 Stab!', 'text-amber-300');
        showToast(`📏 Surveyor's Chalk Line plumbed Col ${col + 1} for +$2 Gold & +1 Stability!`, '📏');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  miner_canary(handIdx, col, effCost) {
    const card = CARD_CATALOG.miner_canary;
    const wasLowStab = state.stability <= 6;
    const sporeRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.CURSED_SPORE) {
        sporeRows.push(r);
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playOracleLantern();
    triggerHaptic([15, 25, 20]);
    setStatusBanner(true, "🐤 Caged Miner's Canary testing cavern air...");

    runCardVFXWithCallback(playMinerCanaryCageVFX, [col, sporeRows], 760, () => {
      let purgedSpores = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.CURSED_SPORE) {
          state.enchantGrid[r][col] = ENCHANT_TYPES.NONE;
          purgedSpores++;
        }
      }
      if (purgedSpores > 0) rebuildEnchantmentRings();
      state.stability += 2;
      drawCards(1);
      const bonusGold = (purgedSpores > 0 || wasLowStab) ? 2 : 0;
      if (bonusGold > 0) {
        state.gold += bonusGold;
        sfx.playCoinDing();
      }
      showToast(
        bonusGold > 0
          ? `🐤 Miner's Canary cleansed Col ${col + 1}, drew 1 card, & granted +2 Stability +$${bonusGold} Gold!`
          : `🐤 Miner's Canary drew 1 card & restored +2 Seismic Stability!`,
        '🐤'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  flint_striker(handIdx, col, effCost) {
    const card = CARD_CATALOG.flint_striker;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const hasStone = topR !== -1 && state.board[topR][col] === STONE;
    const sparkRow = hasStone ? topR : Math.max(0, aiEngine.getAvailableRow(state.board, col));
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playHibachiSizzle();
    triggerHaptic([25, 20, 35]);
    setStatusBanner(true, '🔥 Striking Pyrite Flint above column...');

    runCardVFXWithCallback(playFlintStrikerSparkVFX, [col, sparkRow, hasStone], 720, () => {
      if (hasStone) {
        state.board[topR][col] = EMPTY;
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        state.gold += 3;
        state.mana = Math.min(state.maxMana + 2, state.mana + 1);
        onTokenShattered(1);
        showToast(`🔥 Pyrite Flint Striker cracked Stone in Col ${col + 1} for +$3 Gold & +1 Mana!`, '🔥');
      } else {
        const availR = aiEngine.getAvailableRow(state.board, col);
        state.gold += 1;
        if (availR !== -1 && state.enchantGrid && state.enchantGrid[availR]) {
          state.enchantGrid[availR][col] = ENCHANT_TYPES.SPICE;
          rebuildEnchantmentRings();
        }
        showToast(`🔥 Pyrite Flint Striker sparked a Volatile Spice Slot in Col ${col + 1} (+$1 Gold)!`, '🌶️');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  piton_spike(handIdx, col, effCost) {
    const card = CARD_CATALOG.piton_spike;
    const availR = aiEngine.getAvailableRow(state.board, col);
    if (availR === -1) {
      showToast('Column is already full!', '⚠️');
      return true;
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAnvilClang();
    triggerHaptic([30, 25]);
    setStatusBanner(true, '🔩 Hammering Iron Climbing Piton...');

    runCardVFXWithCallback(playClimbingPitonHammerVFX, [col, availR], 760, () => {
      spawnTokenMesh(availR, col, STONE);
      state.stability += 1;
      const nextOpen = aiEngine.getAvailableRow(state.board, col);
      if (nextOpen !== -1 && state.enchantGrid && state.enchantGrid[nextOpen]) {
        state.enchantGrid[nextOpen][col] = ENCHANT_TYPES.GILDED;
        rebuildEnchantmentRings();
      }
      showToast(`🔩 Iron Climbing Piton anchored a Stone foothold in Col ${col + 1}, gilded above it, & restored +1 Stability!`, '🔩');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  copper_diviner(handIdx, col, effCost) {
    const card = CARD_CATALOG.copper_diviner;
    const span = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, col, (col + 1) % COLS]
      : [col - 1, col, col + 1].filter((c) => c >= 0 && c < COLS);
    const ringCells = [];
    let targetHasRing = false;
    span.forEach((cc) => {
      for (let r = 0; r < ROWS; r++) {
        if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][cc] !== ENCHANT_TYPES.NONE) {
          ringCells.push([r, cc]);
          if (cc === col) targetHasRing = true;
        }
      }
    });
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playOracleLantern();
    triggerHaptic([18, 25]);
    setStatusBanner(true, '🥢 Sweeping Forked Dowsing Rod across veins...');

    runCardVFXWithCallback(playCopperDowsingRodVFX, [col, span, ringCells], 760, () => {
      const ringCount = ringCells.length;
      const payout = Math.min(5, 2 + ringCount);
      state.gold += payout;
      if (!targetHasRing) {
        const availR = aiEngine.getAvailableRow(state.board, col);
        if (availR !== -1 && state.enchantGrid && state.enchantGrid[availR]) {
          state.enchantGrid[availR][col] = ENCHANT_TYPES.GILDED;
          rebuildEnchantmentRings();
        }
      }
      sfx.playCoinDing();
      showToast(`🥢 Forked Dowsing Rod detected ${ringCount} ring(s) & paid out +$${payout} Gold!`, '🥢');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  bat_whistle(handIdx, col, effCost) {
    const card = CARD_CATALOG.bat_whistle;
    let pCount = 0;
    let aCount = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === PLAYER) pCount++;
        else if (state.board[r][c] === AI) aCount++;
      }
    }
    const rallied = aCount >= pCount;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCardChime();
    triggerHaptic([15, 20, 25]);
    setStatusBanner(true, '🦇 Ultrasonic Bat Whistle echoing across the cavern...');

    runCardVFXWithCallback(playUltrasonicBatWhistleVFX, [rallied], 740, () => {
      drawCards(1);
      state.gold += 1;
      const stabGain = rallied ? 2 : 0;
      state.stability += stabGain;
      showToast(
        stabGain > 0
          ? '🦇 Ultrasonic Bat Whistle drew 1 card, minted +$1 Gold & rallied +2 Stability!'
          : '🦇 Ultrasonic Bat Whistle drew 1 card & minted +$1 Gold!',
        '🦇'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  shale_wedge(handIdx, col, effCost) {
    const card = CARD_CATALOG.shale_wedge;
    const botR = aiEngine.getBottomOccupiedRow(state.board, col);
    const botType = botR !== -1 ? state.board[botR][col] : EMPTY;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playPickaxeClang ? sfx.playPickaxeClang() : sfx.playAnvilClang();
    triggerHaptic([30, 25, 40]);
    setStatusBanner(true, '🪨 Driving Split Shale Wedge under column footing...');

    runCardVFXWithCallback(playSplitShaleWedgeVFX, [col, Math.max(0, botR), botType], 760, () => {
      if (botR !== -1 && (botType === AI || botType === STONE)) {
        state.board[botR][col] = EMPTY;
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        state.gold += 2;
        onTokenShattered(1);
        triggerSettledColumnEnchantments(col);
        showToast(`🪨 Split Shale Wedge knocked out the base blocker of Col ${col + 1} (+$2 Gold)!`, '🪨');
      } else {
        state.gold += 2;
        state.stability += 2;
        sfx.playCoinDing();
        showToast(`🪨 Split Shale Wedge shored up Col ${col + 1} for +$2 Gold & +2 Stability!`, '🪨');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  cobweb_spindle(handIdx, col, effCost) {
    const card = CARD_CATALOG.cobweb_spindle;
    const candidates = state.isCylinderPhase
      ? [col, (col - 1 + COLS) % COLS, (col + 1) % COLS]
      : [col, col - 1, col + 1].filter((c) => c >= 0 && c < COLS);
    const targetCells = [];
    for (const cc of candidates) {
      if (targetCells.length >= 2) break;
      const ar = aiEngine.getAvailableRow(state.board, cc);
      if (ar !== -1 && state.enchantGrid && state.enchantGrid[ar]) {
        targetCells.push([ar, cc]);
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCardChime();
    triggerHaptic([20, 25]);
    setStatusBanner(true, '🕸️ Spinning Arachnid Silk Spindle snares...');

    runCardVFXWithCallback(playCobwebSpindleWeaveVFX, [col, targetCells], 740, () => {
      let spun = 0;
      for (const [ar, cc] of targetCells) {
        if (state.enchantGrid && state.enchantGrid[ar]) {
          state.enchantGrid[ar][cc] = ENCHANT_TYPES.WEB;
          spawn3DShockwaveRing(ar, cc, 0xa855f7, 2.1, 420);
          spun++;
        }
      }
      if (spun > 0) rebuildEnchantmentRings();
      state.stability += 1;
      showToast(`🕸️ Arachnid Silk Spindle wove ${spun} Spider Web Slot(s) & restored +1 Stability!`, '🕸️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  fool_magnet(handIdx, col, effCost) {
    const card = CARD_CATALOG.fool_magnet;
    const destR = aiEngine.getAvailableRow(state.board, col);
    const neighbors = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, (col + 1) % COLS]
      : [col - 1, col + 1].filter((c) => c >= 0 && c < COLS);
    let srcCol = -1;
    let srcR = -1;
    if (destR !== -1) {
      for (const nc of neighbors) {
        const topR = aiEngine.getTopOccupiedRow(state.board, nc);
        if (topR !== -1 && state.board[topR][nc] === AI) {
          srcCol = nc;
          srcR = topR;
          break;
        }
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playLodestoneHum ? sfx.playLodestoneHum() : sfx.playCardChime();
    triggerHaptic([25, 30]);
    setStatusBanner(true, "🧲 Pyrite Fool's Magnet yanking neighbor blocker...");

    runCardVFXWithCallback(playFoolsMagnetYankVFX, [srcCol, srcR, col, destR], 760, () => {
      if (srcCol !== -1 && destR !== -1 && state.board[srcR][srcCol] === AI) {
        state.board[srcR][srcCol] = EMPTY;
        applyColumnGravity(srcCol);
        state.board[destR][col] = STONE;
        rebuildBoardMeshes([srcCol, col]);
        state.gold += 2;
        state.stability += 1;
        sfx.playCoinDing();
        showToast(`🧲 Fool's Magnet yanked top AI from Col ${srcCol + 1} onto Col ${col + 1} as Stone (+$2 & +1 Stab)!`, '🧲');
      } else {
        state.gold += 3;
        state.stability += 2;
        sfx.playCoinDing();
        showToast(`🧲 Fool's Magnet hummed with pyrite charge (+$3 Gold & +2 Stability)!`, '🧲');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  lantern_oil(handIdx, col, effCost) {
    const card = CARD_CATALOG.lantern_oil;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const hasBlocker = topR !== -1 && (state.board[topR][col] === AI || state.board[topR][col] === STONE);
    const splashRow = hasBlocker ? topR : Math.max(0, aiEngine.getAvailableRow(state.board, col));
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playHibachiSizzle();
    triggerHaptic([30, 25, 40]);
    setStatusBanner(true, '🪔 Splashing Whale-Oil Lamp flare...');

    runCardVFXWithCallback(playWhaleOilSplashVFX, [col, splashRow, hasBlocker], 760, () => {
      let burned = false;
      if (hasBlocker) {
        state.board[topR][col] = EMPTY;
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        onTokenShattered(1);
        burned = true;
      }
      const openR = aiEngine.getAvailableRow(state.board, col);
      if (openR !== -1 && state.enchantGrid && state.enchantGrid[openR]) {
        state.enchantGrid[openR][col] = ENCHANT_TYPES.SPICE;
        rebuildEnchantmentRings();
      }
      state.stability += 1;
      showToast(
        burned
          ? `🪔 Whale-Oil Splash incinerated top blocker in Col ${col + 1} & ignited a Spice Slot (+1 Stab)!`
          : `🪔 Whale-Oil Splash ignited a Volatile Spice Slot in Col ${col + 1} (+1 Stab)!`,
        '🪔'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  seismic_tambourine(handIdx, col, effCost) {
    const card = CARD_CATALOG.seismic_tambourine;
    const stones = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === STONE) stones.push([r, c]);
      }
    }
    const picks = shuffle(stones).slice(0, 2);
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAnvilClang();
    triggerHaptic([35, 25, 45]);
    triggerBoardShake(0.26);
    setStatusBanner(true, '🥁 Brass Seismic Tambourine shaking brittle stone...');

    runCardVFXWithCallback(playSeismicTambourineQuakeVFX, [picks], 760, () => {
      if (picks.length > 0) {
        const colsHit = new Set();
        picks.forEach(([sr, sc]) => {
          state.board[sr][sc] = EMPTY;
          colsHit.add(sc);
        });
        const colsArr = Array.from(colsHit);
        colsArr.forEach((cc) => applyColumnGravity(cc));
        rebuildBoardMeshes(colsArr);
        state.gold += picks.length * 2;
        onTokenShattered(picks.length);
        triggerSettledBoardEnchantments();
        showToast(`🥁 Seismic Tambourine shattered ${picks.length} Stone(s) for +$${picks.length * 2} Gold!`, '🥁');
      } else {
        state.stability += 3;
        state.gold += 2;
        sfx.playCoinDing();
        showToast('🥁 Seismic Tambourine resonated across clean stone (+3 Stability & +$2 Gold)!', '🥁');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  mushroom_ring(handIdx, col, effCost) {
    const card = CARD_CATALOG.mushroom_ring;
    const openR = aiEngine.getAvailableRow(state.board, col);
    const purgedRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.CURSED_SPORE) {
        purgedRows.push(r);
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCardChime();
    triggerHaptic([18, 22, 28]);
    setStatusBanner(true, '🍄 Sprouting Bioluminescent Fairy Ring...');

    runCardVFXWithCallback(playFairyRingSproutVFX, [col, Math.max(0, openR), purgedRows], 760, () => {
      for (let r = 0; r < ROWS; r++) {
        if (state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.CURSED_SPORE) {
          state.enchantGrid[r][col] = ENCHANT_TYPES.NONE;
        }
      }
      if (openR !== -1 && state.enchantGrid && state.enchantGrid[openR]) {
        state.enchantGrid[openR][col] = ENCHANT_TYPES.GILDED;
      }
      rebuildEnchantmentRings();
      drawCards(1);
      state.stability += 2;
      showToast(`🍄 Bioluminescent Fairy Ring gilded Col ${col + 1}, drew 1 card, & restored +2 Stability!`, '🍄');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  slag_ladle(handIdx, col, effCost) {
    const card = CARD_CATALOG.slag_ladle;
    let highestStoneR = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === STONE) {
        highestStoneR = r;
        break;
      }
    }
    const pourRow = highestStoneR !== -1 ? highestStoneR : Math.max(0, aiEngine.getAvailableRow(state.board, col));
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAlchemyCrucible ? sfx.playAlchemyCrucible() : sfx.playHibachiSizzle();
    triggerHaptic([28, 25, 35]);
    setStatusBanner(true, '🥄 Pouring Molten Slag Ladle...');

    runCardVFXWithCallback(playMoltenSlagPourVFX, [col, pourRow, highestStoneR !== -1], 780, () => {
      if (highestStoneR !== -1) {
        state.board[highestStoneR][col] = PLAYER;
        rebuildBoardMeshes([col]);
        state.gold += 2;
        sfx.playCoinDing();
        showToast(`🥄 Molten Slag Ladle smelted Stone in Col ${col + 1} into your Amber Token (+$2 Gold)!`, '🥄');
      } else {
        const openR = aiEngine.getAvailableRow(state.board, col);
        if (openR !== -1) spawnTokenMesh(openR, col, STONE);
        state.mana = Math.min(state.maxMana + 2, state.mana + 1);
        state.gold += 2;
        sfx.playCoinDing();
        showToast(`🥄 Molten Slag Ladle poured a Stone plug in Col ${col + 1} & refunded +1 Mana +$2 Gold!`, '🥄');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  grappling_hook(handIdx, col, effCost) {
    const card = CARD_CATALOG.grappling_hook;
    const playableRows = [];
    const stack = [];
    let fromR = -1;
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== VOID_CELL) {
        playableRows.push(r);
        if (state.board[r][col] !== EMPTY) {
          if (state.board[r][col] === PLAYER && fromR === -1) fromR = r;
          stack.push(state.board[r][col]);
        }
      }
    }
    const toR = stack.length > 0 ? playableRows[stack.length - 1] : 0;
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCoasterWhoosh();
    triggerHaptic([25, 30, 35]);
    setStatusBanner(true, '🪝 Winching Clockwork Grappling Hook...');

    runCardVFXWithCallback(playGrapplingHookWinchVFX, [col, fromR, toR], 780, () => {
      const lowestPlayerIdx = stack.indexOf(PLAYER);
      if (lowestPlayerIdx !== -1 && lowestPlayerIdx < stack.length - 1) {
        const [pulled] = stack.splice(lowestPlayerIdx, 1);
        stack.push(pulled);
        playableRows.forEach((rr, idx) => {
          state.board[rr][col] = idx < stack.length ? stack[idx] : EMPTY;
        });
        rebuildBoardMeshes([col]);
        triggerSettledColumnEnchantments(col);
      }
      state.stability += 2;
      state.gold += 1;
      showToast(`🪝 Clockwork Grappling Hook hoisted your buried token to the top of Col ${col + 1} (+2 Stab & +$1)!`, '🪝');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  prism_lens(handIdx, col, effCost) {
    const card = CARD_CATALOG.prism_lens;
    const openR = aiEngine.getAvailableRow(state.board, col);
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSacredHeartChoir ? sfx.playSacredHeartChoir() : sfx.playCardChime();
    triggerHaptic([20, 25, 35]);
    setStatusBanner(true, '💎 Refracting Prism Lens focusing Wild beam...');

    runCardVFXWithCallback(playRefractingPrismBeamVFX, [col, Math.max(0, openR)], 760, () => {
      if (openR !== -1 && state.enchantGrid && state.enchantGrid[openR]) {
        state.enchantGrid[openR][col] = ENCHANT_TYPES.AMPLIFIER;
        rebuildEnchantmentRings();
      } else {
        state.gold += 3;
      }
      drawCards(1);
      state.stability += 1;
      showToast(`💎 Refracting Prism Lens planted a Wild Amplifier Slot in Col ${col + 1}, drew 1 card & +1 Stab!`, '💎');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  centrifuge_drum(handIdx, col, effCost) {
    const card = CARD_CATALOG.centrifuge_drum;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const hasBlocker = topR !== -1 && (state.board[topR][col] === AI || state.board[topR][col] === STONE);
    const neighbors = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, (col + 1) % COLS]
      : [col - 1, col + 1].filter((c) => c >= 0 && c < COLS);
    const openNeighbors = neighbors.filter((nc) => aiEngine.getAvailableRow(state.board, nc) !== -1);
    const destC = openNeighbors.length > 0 ? openNeighbors[0] : -1;
    const destR = destC !== -1 ? aiEngine.getAvailableRow(state.board, destC) : -1;

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCoasterWhoosh();
    triggerHaptic([30, 25, 40]);
    setStatusBanner(true, '⚙️ Spinning Dwarven Ore Centrifuge...');

    runCardVFXWithCallback(playOreCentrifugeFlingVFX, [col, Math.max(0, topR), destC, destR, hasBlocker], 780, () => {
      if (hasBlocker) {
        state.board[topR][col] = EMPTY;
        applyColumnGravity(col);
        const affected = [col];
        if (destC !== -1 && destR !== -1) {
          state.board[destR][destC] = STONE;
          affected.push(destC);
        } else {
          onTokenShattered(1);
        }
        rebuildBoardMeshes(affected);
      }
      state.gold += 3;
      state.stability += 1;
      sfx.playCoinDing();
      showToast(`⚙️ Dwarven Ore Centrifuge flung Col ${col + 1}'s blocker aside (+$3 Gold & +1 Stab)!`, '⚙️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  leech_jar(handIdx, col, effCost) {
    const card = CARD_CATALOG.leech_jar;
    let targetR = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI) {
        targetR = r;
        break;
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playLancetSiphon ? sfx.playLancetSiphon() : sfx.playCardChime();
    triggerHaptic([25, 25, 35]);
    setStatusBanner(true, '🩸 Uncorking Jar of Medicinal Leeches...');

    runCardVFXWithCallback(playMedicinalLeechDrainVFX, [col, Math.max(0, targetR), targetR !== -1], 760, () => {
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      state.stability += 2;
      if (targetR !== -1) {
        state.board[targetR][col] = STONE;
        rebuildBoardMeshes([col]);
        showToast(`🩸 Medicinal Leeches drained AI in Col ${col + 1} to Stone (+1 Mana & +2 Stability)!`, '🩸');
      } else {
        state.gold += 2;
        showToast(`🩸 Medicinal Leeches distilled +1 Mana, +2 Stability & +$2 Gold!`, '🩸');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  powder_charge(handIdx, col, effCost) {
    const card = CARD_CATALOG.powder_charge;
    const playableRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] !== VOID_CELL) playableRows.push(r);
    }
    const bottomHalfRows = playableRows.slice(0, Math.ceil(playableRows.length / 2));
    const blastedRows = [];
    for (const r of bottomHalfRows) {
      if ((state.board[r][col] === AI || state.board[r][col] === STONE) && blastedRows.length < 2) {
        blastedRows.push(r);
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playJalapenoBlast();
    triggerHaptic([45, 30, 65]);
    triggerBoardShake(0.30);
    setStatusBanner(true, "🧨 Detonating Sapper's Satchel Charge at column base...");

    runCardVFXWithCallback(playSatchelChargeBlastVFX, [col, blastedRows], 780, () => {
      let blasted = 0;
      blastedRows.forEach((r) => {
        if (state.board[r][col] === AI || state.board[r][col] === STONE) {
          state.board[r][col] = EMPTY;
          blasted++;
        }
      });
      if (blasted > 0) {
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        state.gold += blasted * 2;
        onTokenShattered(blasted);
        triggerSettledColumnEnchantments(col);
        showToast(`🧨 Satchel Charge demolished ${blasted} base blocker(s) in Col ${col + 1} (+$${blasted * 2} Gold)!`, '🧨');
      } else {
        state.stability += 2;
        state.gold += 2;
        showToast(`🧨 Satchel Charge cleared loose rubble in Col ${col + 1} (+$2 Gold & +2 Stability)!`, '🧨');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  mirror_shard(handIdx, col, effCost) {
    const card = CARD_CATALOG.mirror_shard;
    const mirrorCol = state.isCylinderPhase
      ? ((col + Math.floor(COLS / 2)) % COLS)
      : (COLS - 1 - col);
    const hasStoneInCol = state.board.some((row) => row[col] === STONE);
    if (mirrorCol === col && !hasStoneInCol) {
      showToast('Center column mirrors itself—pick a side column or a column with Stone!', '🪞');
      return true;
    }
    if (mirrorCol !== col) {
      let capA = 0, capB = 0, lenA = 0, lenB = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][col] !== VOID_CELL) {
          capA++;
          if (state.board[r][col] !== EMPTY) lenA++;
        }
        if (state.board[r][mirrorCol] !== VOID_CELL) {
          capB++;
          if (state.board[r][mirrorCol] !== EMPTY) lenB++;
        }
      }
      if (lenA > capB || lenB > capA) {
        showToast('Carved cavern geometry blocks mirroring into a shorter column!', '⚠️');
        return true;
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBoardFlipWhoosh ? sfx.playBoardFlipWhoosh() : sfx.playCardChime();
    triggerHaptic([30, 25, 45]);
    setStatusBanner(true, `🪞 Silvered Mirror Shard reflecting Col ${col + 1} ↔ Col ${mirrorCol + 1}...`);

    runCardVFXWithCallback(playSilveredMirrorSwapVFX, [col, mirrorCol], 800, () => {
      if (mirrorCol !== col) {
        const colATokens = [];
        const colBTokens = [];
        for (let r = 0; r < ROWS; r++) {
          if (state.board[r][col] !== EMPTY && state.board[r][col] !== VOID_CELL) colATokens.push(state.board[r][col]);
          if (state.board[r][mirrorCol] !== EMPTY && state.board[r][mirrorCol] !== VOID_CELL) colBTokens.push(state.board[r][mirrorCol]);
        }
        const fillCol = (cc, toks) => {
          let idx = 0;
          for (let r = 0; r < ROWS; r++) {
            if (state.board[r][cc] === VOID_CELL) continue;
            state.board[r][cc] = idx < toks.length ? toks[idx++] : EMPTY;
          }
        };
        fillCol(col, colBTokens);
        fillCol(mirrorCol, colATokens);
      }
      for (let r = ROWS - 1; r >= 0; r--) {
        if (state.board[r][col] === STONE) {
          state.board[r][col] = PLAYER;
          state.lastPlayedCell = [r, col];
          break;
        }
      }
      rebuildBoardMeshes(mirrorCol !== col ? [col, mirrorCol] : [col]);
      triggerSettledColumnEnchantments(col);
      if (mirrorCol !== col) triggerSettledColumnEnchantments(mirrorCol);
      state.stability += 2;
      showToast(
        mirrorCol !== col
          ? `🪞 Silvered Mirror Shard swapped Col ${col + 1} ↔ Col ${mirrorCol + 1} & restored +2 Stability!`
          : `🪞 Silvered Mirror Shard purified Col ${col + 1} Stone & restored +2 Stability!`,
        '🪞'
      );
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  gold_pan(handIdx, col, effCost) {
    const card = CARD_CATALOG.gold_pan;
    const stoneRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] === STONE) stoneRows.push(r);
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCoinDing();
    triggerHaptic([20, 25, 35]);
    setStatusBanner(true, "🪙 Swirling Prospector's Sluice Pan...");

    runCardVFXWithCallback(playProspectorSluicePanVFX, [col, stoneRows], 760, () => {
      let sifted = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][col] === STONE) {
          state.board[r][col] = EMPTY;
          sifted++;
        }
      }
      if (sifted > 0) {
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        onTokenShattered(sifted);
        triggerSettledColumnEnchantments(col);
      }
      let gilded = 0;
      for (let r = 0; r < ROWS && gilded < 2; r++) {
        if (state.board[r][col] === EMPTY && state.enchantGrid && state.enchantGrid[r] && state.enchantGrid[r][col] === ENCHANT_TYPES.NONE) {
          state.enchantGrid[r][col] = ENCHANT_TYPES.GILDED;
          gilded++;
        }
      }
      if (gilded > 0) rebuildEnchantmentRings();
      state.gold += 2;
      showToast(`🪙 Sluice Pan sifted ${sifted} Stone(s), spawned ${gilded} Gilded Slot(s) in Col ${col + 1}, & minted +$2!`, '🪙');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  tesla_pylon(handIdx, col, effCost) {
    const card = CARD_CATALOG.tesla_pylon;
    let primaryR = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI) {
        primaryR = r;
        break;
      }
    }
    const neighbors = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, (col + 1) % COLS]
      : [col - 1, col + 1].filter((c) => c >= 0 && c < COLS);
    let secondaryCol = -1;
    let secondaryR = -1;
    for (const nc of neighbors) {
      const tr = aiEngine.getTopOccupiedRow(state.board, nc);
      if (tr !== -1 && state.board[tr][nc] === AI) {
        secondaryCol = nc;
        secondaryR = tr;
        break;
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBrimstoneLaser ? sfx.playBrimstoneLaser() : sfx.playJalapenoBlast();
    triggerHaptic([35, 20, 50]);
    triggerBoardShake(0.24);
    setStatusBanner(true, '⚡ Voltaic Arc Pylon discharging chain lightning...');

    runCardVFXWithCallback(playVoltaicArcPylonVFX, [col, primaryR, secondaryCol, secondaryR], 800, () => {
      const affected = [];
      let zapped = 0;
      if (primaryR !== -1 && state.board[primaryR][col] === AI) {
        state.board[primaryR][col] = EMPTY;
        spawn3DParticleBurst(primaryR, col, 0x38bdf8, 16, 0.14, 460, 'octa');
        affected.push(col);
        zapped++;
      }
      if (secondaryCol !== -1 && secondaryR !== -1 && state.board[secondaryR][secondaryCol] === AI) {
        state.board[secondaryR][secondaryCol] = EMPTY;
        spawn3DParticleBurst(secondaryR, secondaryCol, 0xfde047, 16, 0.14, 460, 'octa');
        affected.push(secondaryCol);
        zapped++;
      }
      affected.forEach((cc) => applyColumnGravity(cc));
      if (affected.length > 0) {
        rebuildBoardMeshes(affected);
        onTokenShattered(zapped);
        affected.forEach((cc) => triggerSettledColumnEnchantments(cc));
      }
      state.mana = Math.min(state.maxMana + 2, state.mana + 1);
      showToast(`⚡ Voltaic Arc Pylon chain-shattered ${zapped} AI token(s) & refunded +1 Mana!`, '⚡');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  sandworm_lure(handIdx, col, effCost) {
    const card = CARD_CATALOG.sandworm_lure;
    const span = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, col, (col + 1) % COLS]
      : [col - 1, col, col + 1].filter((c) => c >= 0 && c < COLS);
    const eatenCells = [];
    span.forEach((cc) => {
      const br = aiEngine.getBottomOccupiedRow(state.board, cc);
      if (br !== -1 && (state.board[br][cc] === AI || state.board[br][cc] === STONE)) {
        eatenCells.push([br, cc]);
      }
    });
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playTrapdoorRelease();
    triggerHaptic([45, 30, 65]);
    triggerBoardShake(0.32);
    setStatusBanner(true, '🪱 Thumping Tremor Lure awakening tunnel wyrm...');

    runCardVFXWithCallback(playSandwormTremorLureVFX, [col, span, eatenCells], 860, () => {
      let eaten = 0;
      const affected = [];
      eatenCells.forEach(([br, cc]) => {
        if (state.board[br][cc] === AI || state.board[br][cc] === STONE) {
          state.board[br][cc] = EMPTY;
          applyColumnGravity(cc);
          affected.push(cc);
          eaten++;
        }
      });
      if (affected.length > 0) {
        rebuildBoardMeshes(affected);
        state.gold += eaten * 2;
        onTokenShattered(eaten);
        affected.forEach((cc) => triggerSettledColumnEnchantments(cc));
        showToast(`🪱 Tunnel Wyrm devoured ${eaten} base blocker(s) across 3 columns (+$${eaten * 2} Gold)!`, '🪱');
      } else {
        state.stability += 3;
        state.gold += 2;
        showToast('🪱 Tremor Lure settled the bedrock (+3 Stability & +$2 Gold)!', '🪱');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  astral_compass(handIdx, col, effCost) {
    const card = CARD_CATALOG.astral_compass;
    const availR = aiEngine.getAvailableRow(state.board, col);
    if (availR === -1) {
      showToast('Target column is full!', '⚠️');
      return true;
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSacredHeartChoir ? sfx.playSacredHeartChoir() : sfx.playCardChime();
    triggerHaptic([25, 25, 40]);
    setStatusBanner(true, '🧭 Aligning Astrolabe of Convergence...');

    runCardVFXWithCallback(playAstrolabeConvergenceVFX, [col, availR], 780, () => {
      const rNow = aiEngine.getAvailableRow(state.board, col);
      if (rNow !== -1) {
        spawnTokenMesh(rNow, col, PLAYER);
        triggerSlotEnchantment(rNow, col, PLAYER);
        checkPlayerDropGambits(col);
        const aboveR = aiEngine.getAvailableRow(state.board, col);
        if (aboveR !== -1 && state.enchantGrid && state.enchantGrid[aboveR]) {
          state.enchantGrid[aboveR][col] = ENCHANT_TYPES.GILDED;
          rebuildEnchantmentRings();
        }
      }
      drawBonusCards(2);
      showToast(`🧭 Astrolabe of Convergence dropped your token in Col ${col + 1}, gilded above it, & drew 2 cards!`, '🧭');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  vampiric_siphon(handIdx, col, effCost) {
    const card = CARD_CATALOG.vampiric_siphon;
    let bestCell = null;
    for (let r = ROWS - 1; r >= 0 && !bestCell; r--) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === AI) {
          bestCell = [r, c];
          break;
        }
      }
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playLancetSiphon ? sfx.playLancetSiphon() : sfx.playCardChime();
    triggerHaptic([30, 25, 45]);
    setStatusBanner(true, '🦇 Crimson Soul Siphon draining highest enemy spire...');

    const vfxCol = bestCell ? bestCell[1] : col;
    const vfxRow = bestCell ? bestCell[0] : Math.max(0, aiEngine.getAvailableRow(state.board, col));
    runCardVFXWithCallback(playCrimsonSoulSiphonVFX, [vfxRow, vfxCol, !!bestCell], 780, () => {
      state.stability += 2;
      state.gold += 2;
      if (bestCell) {
        const [tr, tc] = bestCell;
        state.board[tr][tc] = PLAYER;
        rebuildBoardMeshes([tc]);
        sfx.playCoinDing();
        showToast(`🦇 Crimson Soul Siphon converted the AI token at Col ${tc + 1} into yours (+$2 & +2 Stab)!`, '🦇');
      } else {
        const openR = aiEngine.getAvailableRow(state.board, col);
        if (openR !== -1) {
          spawnTokenMesh(openR, col, PLAYER);
          triggerSlotEnchantment(openR, col, PLAYER);
          checkPlayerDropGambits(col);
        }
        showToast('🦇 Crimson Soul Siphon manifested an Amber Token (+$2 & +2 Stability)!', '🦇');
      }
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  tectonic_press(handIdx, col, effCost) {
    const card = CARD_CATALOG.tectonic_press;
    const span = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, col, (col + 1) % COLS]
      : [col - 1, col, col + 1].filter((c) => c >= 0 && c < COLS);
    const crushedCells = [];
    span.forEach((cc) => {
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][cc] === STONE) crushedCells.push([r, cc]);
      }
    });
    if (crushedCells.length < 2) {
      const topR = aiEngine.getTopOccupiedRow(state.board, col);
      if (topR !== -1 && state.board[topR][col] === AI) crushedCells.push([topR, col]);
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAnvilClang();
    triggerHaptic([50, 30, 70]);
    triggerBoardShake(0.34);
    setStatusBanner(true, '🔨 Dropping Dwarven Stamp Mill across 3 columns...');

    runCardVFXWithCallback(playDwarvenStampMillVFX, [col, span, crushedCells], 840, () => {
      let stonesCrushed = 0;
      let aiCrushed = 0;
      const affected = new Set();
      span.forEach((cc) => {
        for (let r = 0; r < ROWS; r++) {
          if (state.board[r][cc] === STONE) {
            state.board[r][cc] = EMPTY;
            stonesCrushed++;
            affected.add(cc);
          }
        }
      });
      if (stonesCrushed < 2) {
        const topR = aiEngine.getTopOccupiedRow(state.board, col);
        if (topR !== -1 && state.board[topR][col] === AI) {
          state.board[topR][col] = EMPTY;
          aiCrushed++;
          affected.add(col);
        }
      }
      const colsArr = Array.from(affected);
      colsArr.forEach((cc) => applyColumnGravity(cc));
      if (colsArr.length > 0) {
        rebuildBoardMeshes(colsArr);
        onTokenShattered(stonesCrushed + aiCrushed);
        colsArr.forEach((cc) => triggerSettledColumnEnchantments(cc));
      }
      const goldGain = Math.min(6, stonesCrushed * 2 + aiCrushed * 2);
      state.gold += goldGain;
      state.stability += 2;
      showToast(`🔨 Dwarven Stamp Mill pulverized ${stonesCrushed + aiCrushed} blocker(s) (+$${goldGain} Gold & +2 Stab)!`, '🔨');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  twin_eclipse(handIdx, col, effCost) {
    const card = CARD_CATALOG.twin_eclipse;
    const r1 = aiEngine.getAvailableRow(state.board, col);
    const neighbors = state.isCylinderPhase
      ? [(col + 1) % COLS, (col - 1 + COLS) % COLS]
      : [col + 1, col - 1].filter((c) => c >= 0 && c < COLS);
    const partnerCol = neighbors.find((nc) => aiEngine.getAvailableRow(state.board, nc) !== -1);
    const r2 = partnerCol !== undefined ? aiEngine.getAvailableRow(state.board, partnerCol) : -1;
    if (r1 === -1 && partnerCol === undefined) {
      showToast('Both target & adjacent columns are full!', '⚠️');
      return true;
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSacredHeartChoir ? sfx.playSacredHeartChoir() : sfx.playCardChime();
    triggerHaptic([30, 25, 50]);
    setStatusBanner(true, '🌗 Syzygy Twin Eclipse aligning adjacent columns...');

    runCardVFXWithCallback(playSyzygyTwinEclipseVFX, [col, r1, partnerCol !== undefined ? partnerCol : -1, r2], 800, () => {
      const droppedCols = [];
      const curR1 = aiEngine.getAvailableRow(state.board, col);
      if (curR1 !== -1) {
        spawnTokenMesh(curR1, col, PLAYER);
        triggerSlotEnchantment(curR1, col, PLAYER);
        checkPlayerDropGambits(col);
        droppedCols.push(col + 1);
      }
      if (partnerCol !== undefined && !aiEngine.findWinningLine(state.board, PLAYER)) {
        const curR2 = aiEngine.getAvailableRow(state.board, partnerCol);
        if (curR2 !== -1) {
          spawnTokenMesh(curR2, partnerCol, PLAYER);
          triggerSlotEnchantment(curR2, partnerCol, PLAYER);
          checkPlayerDropGambits(partnerCol);
          droppedCols.push(partnerCol + 1);
        }
      }
      state.stability += 2;
      showToast(`🌗 Syzygy Twin Eclipse dropped Amber Tokens in Col(s) ${droppedCols.join(' & ')} (+2 Stability)!`, '🌗');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  chronos_rewind(handIdx, col, effCost) {
    const card = CARD_CATALOG.chronos_rewind;
    const aiTargets = [];
    for (let r = ROWS - 1; r >= 0 && aiTargets.length < 2; r--) {
      const rowMatches = [];
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === AI) rowMatches.push([r, c]);
      }
      shuffle(rowMatches).forEach((pair) => {
        if (aiTargets.length < 2) aiTargets.push(pair);
      });
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playDaliClockTick ? sfx.playDaliClockTick() : sfx.playCardChime();
    triggerHaptic([35, 25, 55]);
    triggerBoardShake(0.28);
    setStatusBanner(true, '⌛ Chronos Hourglass Shatter unwinding enemy turns...');

    runCardVFXWithCallback(playChronosHourglassRewindVFX, [aiTargets], 820, () => {
      const affected = new Set();
      aiTargets.forEach(([tr, tc]) => {
        if (state.board[tr][tc] === AI) {
          state.board[tr][tc] = EMPTY;
          affected.add(tc);
          spawn3DParticleBurst(tr, tc, 0x2dd4bf, 16, 0.14, 480, 'octa');
        }
      });
      const colsArr = Array.from(affected);
      colsArr.forEach((cc) => applyColumnGravity(cc));
      if (colsArr.length > 0) {
        rebuildBoardMeshes(colsArr);
        onTokenShattered(aiTargets.length);
        colsArr.forEach((cc) => triggerSettledColumnEnchantments(cc));
      }
      drawCards(1);
      state.stability += 3;
      showToast(`⌛ Chronos Hourglass erased ${aiTargets.length} AI token(s), drew 1 card & restored +3 Stability!`, '⌛');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  philosopher_stone(handIdx, col, effCost) {
    const card = CARD_CATALOG.philosopher_stone;
    const stones = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === STONE) stones.push([r, c]);
      }
    }
    const chosen = stones.slice(0, 2);
    if (chosen.length < 2) {
      let bestExposedAI = null;
      for (let c = 0; c < COLS; c++) {
        const topR = aiEngine.getTopOccupiedRow(state.board, c);
        if (topR !== -1 && state.board[topR][c] === AI) {
          if (!bestExposedAI || topR > bestExposedAI[0]) {
            bestExposedAI = [topR, c];
          }
        }
      }
      if (bestExposedAI) chosen.push(bestExposedAI);
    }
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAlchemyCrucible ? sfx.playAlchemyCrucible() : sfx.playCardChime();
    triggerHaptic([35, 30, 55]);
    setStatusBanner(true, "♦️ Invoking Rubedo Philosopher's Stone...");

    runCardVFXWithCallback(playPhilosopherStoneRubedoVFX, [chosen], 820, () => {
      const affected = new Set();
      chosen.forEach(([tr, tc]) => {
        state.board[tr][tc] = PLAYER;
        state.lastPlayedCell = [tr, tc];
        affected.add(tc);
        spawn3DShockwaveRing(tr, tc, 0xfde047, 2.5, 480);
      });
      if (affected.size > 0) rebuildBoardMeshes(Array.from(affected));
      state.gold += 4;
      sfx.playCoinDing();
      showToast(`♦️ Rubedo Philosopher's Stone transmuted ${chosen.length} piece(s) into Amber & minted +$4 Gold!`, '♦️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  void_singularity(handIdx, col, effCost) {
    const card = CARD_CATALOG.void_singularity;
    const topR = aiEngine.getTopOccupiedRow(state.board, col);
    const hasCrush = topR !== -1 && (state.board[topR][col] === AI || state.board[topR][col] === STONE);
    // Preview neighbor allied tokens that will spiral into col!
    const pulledSources = [];
    let simOpenCount = 0;
    for (let r = 0; r < ROWS; r++) {
      if (state.board[r][col] === EMPTY) simOpenCount++;
    }
    if (hasCrush) simOpenCount++;
    let nextDestR = Math.max(0, hasCrush ? topR : aiEngine.getAvailableRow(state.board, col));
    const offsets = [-1, 1, -2, 2];
    for (const d of offsets) {
      if (pulledSources.length >= 2 || pulledSources.length >= simOpenCount) break;
      const nc = state.isCylinderPhase ? ((col + d + COLS) % COLS) : (col + d);
      if (nc < 0 || nc >= COLS || nc === col) continue;
      const nTop = aiEngine.getTopOccupiedRow(state.board, nc);
      if (nTop !== -1 && (state.board[nTop][nc] === PLAYER || state.board[nTop][nc] === WILD)) {
        pulledSources.push({ r: nTop, c: nc, piece: state.board[nTop][nc], destR: Math.min(ROWS - 1, nextDestR++) });
      }
    }

    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playBoardFlipWhoosh ? sfx.playBoardFlipWhoosh() : sfx.playJalapenoBlast();
    triggerHaptic([45, 30, 65]);
    triggerBoardShake(0.32);
    setStatusBanner(true, '🕳️ Pocket Event Horizon bending neighboring columns inward...');

    runCardVFXWithCallback(playPocketEventHorizonVFX, [col, hasCrush ? topR : -1, pulledSources], 840, () => {
      const affected = new Set([col]);
      if (hasCrush && (state.board[topR][col] === AI || state.board[topR][col] === STONE)) {
        state.board[topR][col] = EMPTY;
        applyColumnGravity(col);
        onTokenShattered(1);
      }
      let pulled = 0;
      for (const src of pulledSources) {
        const destR = aiEngine.getAvailableRow(state.board, col);
        if (destR === -1) break;
        if (state.board[src.r][src.c] === PLAYER || state.board[src.r][src.c] === WILD) {
          const piece = state.board[src.r][src.c];
          state.board[src.r][src.c] = EMPTY;
          applyColumnGravity(src.c);
          state.board[destR][col] = piece;
          affected.add(src.c);
          pulled++;
        }
      }
      const colsArr = Array.from(affected);
      rebuildBoardMeshes(colsArr);
      colsArr.forEach((cc) => triggerSettledColumnEnchantments(cc));
      state.stability += 2;
      showToast(`🕳️ Pocket Event Horizon pulled ${pulled} allied token(s) onto Col ${col + 1} (+2 Stability)!`, '🕳️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  ophanim_wheel(handIdx, col, effCost) {
    const card = CARD_CATALOG.ophanim_wheel;
    let convertR = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (state.board[r][col] === AI || state.board[r][col] === STONE) {
        convertR = r;
        break;
      }
    }
    const neighbors = state.isCylinderPhase
      ? [(col - 1 + COLS) % COLS, (col + 1) % COLS]
      : [col - 1, col + 1].filter((c) => c >= 0 && c < COLS);
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playSacredHeartChoir ? sfx.playSacredHeartChoir() : sfx.playCardChime();
    triggerHaptic([40, 30, 60]);
    setStatusBanner(true, '☸️ Blazing Ophanim Chariot descending...');

    runCardVFXWithCallback(playBlazingOphanimChariotVFX, [col, convertR !== -1 ? convertR : 2, neighbors], 840, () => {
      if (convertR !== -1 && (state.board[convertR][col] === AI || state.board[convertR][col] === STONE)) {
        state.board[convertR][col] = WILD;
      }
      rebuildBoardMeshes([col]);
      const availR = aiEngine.getAvailableRow(state.board, col);
      if (availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
      }
      let gilded = 0;
      neighbors.forEach((nc) => {
        const nr = aiEngine.getAvailableRow(state.board, nc);
        if (nr !== -1 && state.enchantGrid && state.enchantGrid[nr]) {
          state.enchantGrid[nr][nc] = ENCHANT_TYPES.GILDED;
          gilded++;
        }
      });
      if (gilded > 0) rebuildEnchantmentRings();
      showToast(`☸️ Blazing Ophanim sanctified Col ${col + 1} to Wild, dropped your token, & gilded ${gilded} neighbor(s)!`, '☸️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  ragnarok_anvil(handIdx, col, effCost) {
    const card = CARD_CATALOG.ragnarok_anvil;
    const smashedRows = [];
    for (let r = ROWS - 1; r >= 0 && smashedRows.length < 2; r--) {
      if (state.board[r][col] === AI || state.board[r][col] === STONE) {
        smashedRows.push(r);
      }
    }
    const previewLandR = Math.max(0, aiEngine.getTopOccupiedRow(state.board, col) - smashedRows.length + 1);
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playAnvilClang();
    triggerHaptic([55, 30, 80]);
    triggerBoardShake(0.38);
    setStatusBanner(true, '⚒️ World-Breaker Forge Hammer striking column...');

    runCardVFXWithCallback(playRagnarokForgeHammerVFX, [col, smashedRows, previewLandR], 840, () => {
      let smashed = 0;
      smashedRows.forEach((r) => {
        if (state.board[r][col] === AI || state.board[r][col] === STONE) {
          state.board[r][col] = EMPTY;
          smashed++;
        }
      });
      if (smashed > 0) {
        applyColumnGravity(col);
        rebuildBoardMeshes([col]);
        onTokenShattered(smashed);
        triggerSettledColumnEnchantments(col);
      }
      const availR = aiEngine.getAvailableRow(state.board, col);
      if (availR !== -1) {
        spawnTokenMesh(availR, col, PLAYER);
        triggerSlotEnchantment(availR, col, PLAYER);
        checkPlayerDropGambits(col);
      }
      state.gold += 3;
      state.stability += 3;
      sfx.playCoinDing();
      showToast(`⚒️ World-Breaker Forge Hammer crushed ${smashed} blocker(s), dropped your token, & granted +$3 / +3 Stab!`, '⚒️');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  },

  dead_weight(handIdx, col, effCost) {
    const card = CARD_CATALOG.dead_weight;
    const effR = Math.max(0, aiEngine.getTopOccupiedRow(state.board, col));
    state.busy = true;
    consumeCardAndClearSelection(handIdx, effCost);
    sfx.playCurseBanish();
    triggerHaptic([25, 20, 35]);
    setStatusBanner(true, '🪨 Pulverizing Dead Weight Curse Stone...');

    runCardVFXWithCallback(playDeadWeightBanishVFX, [effR, col], 760, () => {
      spawn3DShockwaveRing(effR, col, 0xa855f7, 2.5, 480);
      spawn3DParticleBurst(effR, col, 0xe2e8f0, 16, 0.13, 480, 'octa');
      showToast('🪨 Dead Weight Stone pulverized & permanently banished from your deck!', '✨');
      finalizeChoreographedCard(card, effCost);
    });
    return true;
  }
};

function triggerPostCardCastGambits(card, effCost) {
  if (!card || card.id === 'dead_weight') return;

  if (state.loadoutId === 'chronomancer' && !state.firstCardCastDoneThisFloor) {
    state.firstCardCastDoneThisFloor = true;
    state.stability += 1;
    spawnFloatingPop('⏳ Temporal Weaver: +1 Stability!', 'text-purple-300', 4600);
  }

  // Gilded Canary Cage Gambit: +$1 Gold whenever you cast a 0M or 1M card
  if (hasGambit('lucky_rabbit_paw') && effCost <= 1) {
    state.gold += 1;
    pulseGambitBadgeInHUD('lucky_rabbit_paw');
    spawnFloatingPop('🐾 Lucky Paw: +$1 Gold!', 'text-amber-300', 4000);
  }

  // Grandmaster's Monocle Gambit: +$2 Gold whenever you cast a Tier 3 card
  if (hasGambit('jeweler_loupe') && (card.tier || 1) >= 3) {
    state.gold += 2;
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('jeweler_loupe');
    spawnFloatingPop("🔍 Jeweler's Loupe: +$2 Gold!", 'text-sky-300', 4400);
  }

  // Eternal Ouroboros Torc Gambit: First spell cast each floor echoes back into your deck/drawPile +$2 Gold
  if (hasGambit('ouroboros_signet') && !state.ouroborosEchoUsedThisFloor) {
    state.ouroborosEchoUsedThisFloor = true;
    const canEcho = typeof isCardEchoEligible === 'function' ? isCardEchoEligible(card.id) : true;
    if (canEcho) {
      const insIdx = Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * (state.drawPile.length + 1));
      state.drawPile.splice(insIdx, 0, card.id);
      state.gold += 2;
      spawnFloatingPop(`🐍 Ouroboros Torc: Echoed ${card.name} & +$2!`, 'text-emerald-300', 5000);
    } else {
      state.gold += 4;
      spawnFloatingPop(`🐍 Ouroboros Torc: ${card.name} immune to Echo (+$4 Gold)!`, 'text-amber-300', 5000);
    }
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('ouroboros_signet');
  }

  // Alchemical Forge Bellows Gambit: Casting 2 cards in the same turn refunds +1 Mana & +$1 Gold
  state.cardsCastThisTurn = (state.cardsCastThisTurn || 0) + 1;
  if (hasGambit('copper_retort') && state.cardsCastThisTurn >= 2 && !state.bellowsTriggeredThisTurn) {
    state.bellowsTriggeredThisTurn = true;
    state.mana = Math.min(state.maxMana + 2, state.mana + 1);
    state.gold += 1;
    sfx.playCoinDing();
    pulseGambitBadgeInHUD('copper_retort');
    spawnFloatingPop('🏺 Copper Retort: +1 Mana & +$1 Gold!', 'text-amber-300', 4800);
    showToast('🏺 Copper Retort Flask (2nd Spell This Turn): Distilled +1 Mana & +$1 Gold!', '⚗️', 4500);
  }

  // Endless Affix: Arcane Static (3+ cards/turn adds 1 temporary Dead Weight to drawPile)
  if (typeof hasEndlessAffix === 'function' && hasEndlessAffix('arcane_static') && state.cardsCastThisTurn >= 3 && !state.arcaneStaticTriggeredThisTurn) {
    state.arcaneStaticTriggeredThisTurn = true;
    const insIdx = Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * (state.drawPile.length + 1));
    state.drawPile.splice(insIdx, 0, 'dead_weight');
    state.tempFloorCards = state.tempFloorCards || [];
    state.tempFloorCards.push('dead_weight');
    showToast('⚡ Arcane Static (3+ spells): Shuffled a temporary Dead Weight into draw pile!', '⚡', 4200);
  }
}

function castCardOnColumn(handIdx, col, isRemoteDuelAction = false) {
  const cardId = state.hand[handIdx];
  const card = CARD_CATALOG[cardId];
  const wasDiscountedByDali = hasGambit('dali_clock') && DALI_DISCOUNTED_CARDS.has(cardId) && !state.daliDiscountUsedThisTurn;
  const effCost = getEffectiveCardCost(cardId);
  if (!card || state.mana < effCost) return;

  const preRngState = state.rngState;
  const markDaliDiscountConsumed = () => {
    if (!wasDiscountedByDali) return;
    state.daliDiscountUsedThisTurn = true;
    sfx.playDaliClockTick();
    pulseGambitBadgeInHUD('dali_clock');
    spawnFloatingPop('🕰️ Dalí Clock: -1 Mana Discount!', 'text-teal-300', 4200);
  };

  const prevDeckLen = state.masterDeck.length;
  const handler = CARD_EFFECT_HANDLERS[cardId];
  if (handler) {
    const handledManaAndCompletion = handler(handIdx, col, effCost);
    if (handledManaAndCompletion) {
      if (state.masterDeck.length < prevDeckLen) {
        if (!isRemoteDuelAction && typeof broadcastDuelGameplayActionIfNeeded === 'function') {
          broadcastDuelGameplayActionIfNeeded(col, { cardIdx: handIdx, reserveIdx: null, rngStateBefore: preRngState });
        }
        if (typeof recordCardCastStat === 'function' && card.id !== 'dead_weight') {
          recordCardCastStat();
        }
        markDaliDiscountConsumed();
        triggerPostCardCastGambits(card, effCost);
        updateHUD();
      }
      return;
    }
  }

  if (!isRemoteDuelAction && typeof broadcastDuelGameplayActionIfNeeded === 'function') {
    broadcastDuelGameplayActionIfNeeded(col, { cardIdx: handIdx, reserveIdx: null, rngStateBefore: preRngState });
  }
  consumeCardAndClearSelection(handIdx, effCost);
  if (typeof recordCardCastStat === 'function' && card.id !== 'dead_weight') {
    recordCardCastStat();
  }
  markDaliDiscountConsumed();
  triggerPostCardCastGambits(card, effCost);
  if (resolvePostCardWinState()) return;
  updateHUD();
  updateTelemetryBadges();
}

// ============================================================================
// AI TURN, TELEGRAPHED BOSS RULES & STALACTITE COLLAPSE
// ============================================================================
function triggerAITurn() {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) {
    advanceDuelTurn();
    return;
  }
  state.lastActionWasDrop = false;
  state.turn = AI;
  state.busy = true;
  clearActionSelection();
  updateColumnPreviewVisual(-1);
  setStatusBanner(false, 'Opponent AI is calculating minimax response...');

  const sessionEpoch = state._matchSessionId || 0;
  const floorEpoch = state.floorIdx;
  const turnEpoch = state.turnNumber;

  setTimeout(async () => {
    if (
      state.gameOver ||
      state.turn !== AI ||
      (state._matchSessionId || 0) !== sessionEpoch ||
      state.floorIdx !== floorEpoch ||
      state.turnNumber !== turnEpoch
    ) {
      return;
    }

    const prePlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
    if (prePlayerWin) {
      handleFloorVictory(prePlayerWin);
      return;
    }

    const floorData = getFloorConfig(state.floorIdx);
    let decision;
    try {
      decision = await aiEngine.analyzeBoardAsync(
        state.board,
        floorData.depth,
        state.enchantGrid,
        true,
        floorData.isBoss
      );
    } catch (_) {
      decision = aiEngine.analyzeBoard(
        state.board.map((r) => r.slice()),
        Math.min(4, floorData.depth || 4),
        state.enchantGrid ? state.enchantGrid.map((r) => r.slice()) : null,
        true,
        floorData.isBoss
      );
    }
    if (
      state.gameOver ||
      state.turn !== AI ||
      (state._matchSessionId || 0) !== sessionEpoch ||
      state.floorIdx !== floorEpoch ||
      state.turnNumber !== turnEpoch
    ) {
      return;
    }
    let col = decision.bestCol;

    if (col === -1) {
      const validCols = getPlayableColumns();
      if (validCols.length > 0) col = validCols[0];
    }

    let aiPlacedCell = null;
    if (col !== -1) {
      const r = aiEngine.getAvailableRow(state.board, col);
      if (r !== -1) {
        sfx.playWoodClack(false);
        spawnTokenMesh(r, col, AI);
        triggerSlotEnchantment(r, col, AI);
        aiPlacedCell = [r, col];
      }
    }

    // Check if the AI's standard token drop immediately ended the floor before firing Boss abilities
    const immediatePlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
    if (immediatePlayerWin) {
      handleFloorVictory(immediatePlayerWin);
      return;
    }

    const checkAndResolveAIWin = () => {
      let aiWin = aiEngine.findWinningLine(state.board, AI);
      if (!aiWin) return false;
      if (hasGambit('obsidian_cat') && !state.catNineLivesUsed) {
        state.catNineLivesUsed = true;
        sfx.playCatMeowSlash(true);
        triggerHaptic([45, 25, 70]);
        triggerBoardShake(0.30);
        pulseGambitBadgeInHUD('obsidian_cat');

        const touchedCols = new Set();
        let shatteredCount = 0;
        let preferCell = (aiPlacedCell && aiWin.some(([wr, wc]) => wr === aiPlacedCell[0] && wc === aiPlacedCell[1]))
          ? aiPlacedCell
          : aiWin[Math.floor(aiWin.length / 2)];

        while (aiWin && shatteredCount < 4) {
          const [winR, winC] = preferCell || aiWin[Math.floor(aiWin.length / 2)];
          preferCell = null;
          spawn3DShockwaveRing(winR, winC, 0xfacc15, 2.8, 520);
          spawn3DParticleBurst(winR, winC, 0xa855f7, 20, 0.15, 540, 'cone');
          state.board[winR][winC] = EMPTY;
          applyColumnGravity(winC);
          touchedCols.add(winC);
          shatteredCount++;
          aiWin = aiEngine.findWinningLine(state.board, AI);
        }
        const touchedArr = Array.from(touchedCols);
        rebuildBoardMeshes(touchedArr);
        onTokenShattered(shatteredCount);
        touchedArr.forEach((cc) => triggerSettledColumnEnchantments(cc));
        showToast("🐈‍⬛ NINE LIVES! Obsidian Cat clawed & shattered the AI's winning formation!", '🐈‍⬛');
        return false;
      }
      handleFloorDefeat(aiWin);
      return true;
    };

    if (checkAndResolveAIWin()) {
      return;
    }

    const finalizeAITurn = () => {
      if (state.gameOver) return;

      const bossShiftPlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
      if (bossShiftPlayerWin) {
        handleFloorVictory(bossShiftPlayerWin);
        return;
      }

      if (checkAndResolveAIWin()) {
        return;
      }

      state.stability--;
      if (state.stability <= 0 && hasGambit('phoenix_cinder') && !state.phoenixCinderUsedThisFloor) {
        state.phoenixCinderUsedThisFloor = true;
        state.stability = 5;
        state.gold += 3;
        const foeCells = [];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (state.board[r][c] === AI || state.board[r][c] === STONE) foeCells.push([r, c]);
          }
        }
        const picks = shuffle(foeCells).slice(0, 2);
        const hitCols = new Set();
        picks.forEach(([pr, pc]) => {
          state.board[pr][pc] = EMPTY;
          hitCols.add(pc);
          spawn3DParticleBurst(pr, pc, 0xf97316, 18, 0.14, 520, 'cone');
        });
        const hitArr = Array.from(hitCols);
        hitArr.forEach((cc) => applyColumnGravity(cc));
        if (hitArr.length > 0) {
          rebuildBoardMeshes(hitArr);
          onTokenShattered(picks.length);
          hitArr.forEach((cc) => triggerSettledColumnEnchantments(cc));
          const postCinderPlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
          if (postCinderPlayerWin) {
            handleFloorVictory(postCinderPlayerWin);
            return;
          }
          if (checkAndResolveAIWin()) return;
        }
        sfx.playHibachiSizzle();
        pulseGambitBadgeInHUD('phoenix_cinder');
        showToast('🔥 PHOENIX CINDER REBIRTH! Prevented Cavern Collapse, restored 5 Stability, blasted 2 blockers & +$3!', '🔥', 5500);
      } else if (state.stability <= 0) {
        const stonesToDrop = state.isCylinderPhase ? 2 : 1;
        const collapsedCols = [];
        for (let sIdx = 0; sIdx < stonesToDrop; sIdx++) {
          const validCols = getPlayableColumns();
          if (validCols.length > 0) {
            const collapseCol = validCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * validCols.length)];
            const cr = aiEngine.getAvailableRow(state.board, collapseCol);
            if (cr !== -1) {
              spawn3DColumnBeam(collapseCol, 0x78716c, 0.42, 460, false);
              spawn3DShockwaveRing(cr, collapseCol, 0xf97316, 2.4, 460);
              spawnTokenMesh(cr, collapseCol, STONE);
              collapsedCols.push(collapseCol + 1);
            }
          }
        }
        if (collapsedCols.length > 0) {
          showToast(
            collapsedCols.length > 1
              ? `🌋 Ethereal Collapse (≤0 Stab) dropped 2 Stones in Cols ${collapsedCols.join(' & ')}!`
              : `🌋 Cavern Collapse dropped Stone in Col ${collapsedCols[0]}!`,
            '🪨'
          );
        }
      }

      if (typeof applyEndlessTurnEndAffixes === 'function') {
        applyEndlessTurnEndAffixes();
      }
      if (aiEngine.isBoardFull(state.board)) {
        handleDraw();
        return;
      }

      if (typeof recordTurnCompletedStat === 'function') {
        recordTurnCompletedStat();
      }
      state.turn = PLAYER;
      state.turnNumber++;
      state.cardsCastThisTurn = 0;
      state.arcaneStaticTriggeredThisTurn = false;
      state.consecutiveBonusTurns = 0;
      state.bellowsTriggeredThisTurn = false;
      state.bloodletterHealCountThisTurn = 0;
      state.crimsonChaliceHealThisTurn = 0;
      state.daliDiscountUsedThisTurn = false;
      state.lodestoneRingUsedThisTurn = false;
      state.blastGogglesUsedThisTurn = false;
      if (!state.isCarouselRotating) {
        state.busy = false;
      }

      const diff = getActiveDifficulty();
      const regenInterval = diff.manaRegenInterval || 1;
      if (state.turnNumber % regenInterval === 0) {
        const regenAmt = diff.manaRegenPerTurn || 1;
        state.mana = Math.min(state.maxMana, state.mana + regenAmt);
      }

      const drawInterval = diff.drawRateInterval || 1;
      if (state.turnNumber % drawInterval === 0) {
        let cardsToDraw = diff.cardsPerTurn || 1;
        if (diff.bonusDrawEveryNTurns && state.turnNumber % diff.bonusDrawEveryNTurns === 1) {
          cardsToDraw += 1;
        }
        drawCards(cardsToDraw);
      }

      if (hasGambit('quicksilver_hourglass') && state.turnNumber % 4 === 0) {
        state.mana = Math.min(state.maxMana + 2, state.mana + 1);
        state.stability += 2;
        drawCards(1, 1);
        sfx.playDaliClockTick ? sfx.playDaliClockTick() : sfx.playCardChime();
        pulseGambitBadgeInHUD('quicksilver_hourglass');
        spawnFloatingPop(`⏳ Quicksilver Turn ${state.turnNumber}: +1M, +1 Card & +2 Stab!`, 'text-sky-300', 5000);
      }

      updateHUD();
      updateTelemetryBadges();
      setStatusBanner(true, 'Your Turn • Drag across columns to aim');
    };

    const arch = floorData.isBoss ? floorData.bossArchetype : null;
    const isTesseractSwapDisabled = arch && arch.id === 'sovereign_tesseract' && (
      state.isCylinderPhase || getIntactTesseractBoardIndices().length <= 1
    );
    const isBossAbilityDue = arch && !isTesseractSwapDisabled && (state.turnNumber % getEffectiveBossInterval(arch) === 0);
    if (isBossAbilityDue) {
      setStatusBanner(false, `⚡ ${floorData.boss} is unleashing its Boss Ability...`);
      setTimeout(() => {
        if (state.gameOver || (state._matchSessionId || 0) !== sessionEpoch) return;
        executeRandomizedBossAbility(arch, finalizeAITurn);
      }, 540);
    } else {
      finalizeAITurn();
    }
  }, 460);
}

const BOSS_ABILITY_HANDLERS = {
  petrifier_archon(onComplete) {
    let bestCol = -1;
    let maxCount = 0;
    let targetRow = -1;
    for (let c = 0; c < COLS; c++) {
      let count = 0;
      let topPlayerR = -1;
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][c] !== EMPTY && state.board[r][c] !== VOID_CELL) count++;
        if (state.board[r][c] === PLAYER) topPlayerR = r;
      }
      if (topPlayerR !== -1 && count >= maxCount) {
        maxCount = count;
        bestCol = c;
        targetRow = topPlayerR;
      }
    }

    // Fallback if no player token is currently on the board: drop/calcify a Stone in an open column
    let isFallbackDrop = false;
    if (bestCol === -1 || targetRow === -1) {
      const openCols = getPlayableColumns();
      if (openCols.length > 0) {
        bestCol = openCols.includes(3) ? 3 : openCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * openCols.length)];
        targetRow = aiEngine.getAvailableRow(state.board, bestCol);
        isFallbackDrop = true;
      } else {
        bestCol = 3;
        targetRow = 2;
      }
    }

    if (typeof playBossPetrifierArchonVFX === 'function') {
      playBossPetrifierArchonVFX(
        targetRow,
        bestCol,
        () => {
          if (isFallbackDrop && targetRow >= 0 && targetRow < ROWS) {
            spawnTokenMesh(targetRow, bestCol, STONE);
            showToast(`🗿 Petrifier Archon summoned a Petrified Stone in Col ${bestCol + 1}!`, '🗿');
          } else if (targetRow >= 0 && targetRow < ROWS) {
            state.board[targetRow][bestCol] = STONE;
            rebuildBoardMeshes();
            showToast(`🗿 Petrifier Archon turned your Col ${bestCol + 1} token into Stone!`, '🗿');
          }
          updateHUD();
        },
        onComplete
      );
      return;
    }

    if (targetRow >= 0 && targetRow < ROWS) {
      state.board[targetRow][bestCol] = STONE;
      rebuildBoardMeshes();
      showToast(`🗿 Petrifier Archon turned your Col ${bestCol + 1} token into Stone!`, '🗿');
    }
    if (typeof onComplete === 'function') onComplete();
  },

  chronos_dali(onComplete) {
    let mc = state.bossMarkedCol;
    const getColOccupied = (c) => {
      const rows = [];
      const vals = [];
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][c] !== EMPTY && state.board[r][c] !== VOID_CELL) {
          rows.push(r);
          vals.push(state.board[r][c]);
        }
      }
      return { rows, vals };
    };

    let { rows: occupiedRows, vals: stack } = getColOccupied(mc);

    // If bossMarkedCol has < 2 tokens, lock onto the column with the most tokens (preferring mixed colors)
    if (stack.length < 2) {
      let bestC = mc;
      let bestScore = -1;
      for (let c = 0; c < COLS; c++) {
        const info = getColOccupied(c);
        if (info.vals.length >= 2) {
          const hasMixed = new Set(info.vals).size > 1 ? 10 : 0;
          const score = info.vals.length + hasMixed;
          if (score > bestScore) {
            bestScore = score;
            bestC = c;
          }
        }
      }
      if (bestScore > -1) {
        mc = bestC;
        state.bossMarkedCol = mc;
        const info = getColOccupied(mc);
        occupiedRows = info.rows;
        stack = info.vals;
      } else {
        // Turn 1 fallback when no column has 2 tokens yet: pick an occupied column and materialize a Temporal Stone at the next open slot so a 2-token stack visibly inverts!
        for (const prefC of [mc, 3, 2, 4, 1, 5, 0, 6]) {
          const info = getColOccupied(prefC);
          const availR = aiEngine.getAvailableRow(state.board, prefC);
          if (info.vals.length >= 1 && availR !== -1) {
            mc = prefC;
            state.bossMarkedCol = mc;
            spawnTokenMesh(availR, mc, STONE);
            if (state.meshes[availR] && state.meshes[availR][mc]) {
              state.meshes[availR][mc].position.y = START_Y + availR * CELL_SPACING;
              state.meshes[availR][mc].userData.velY = 0;
            }
            const updated = getColOccupied(mc);
            occupiedRows = updated.rows;
            stack = updated.vals;
            break;
          }
        }
      }
    }

    const selectNextMarkedCol = () => {
      const multiCols = [];
      const popCols = [];
      for (let c = 0; c < COLS; c++) {
        const info = getColOccupied(c);
        if (info.vals.length >= 2) multiCols.push(c);
        else if (info.vals.length >= 1) popCols.push(c);
      }
      const pool = multiCols.length > 0 ? multiCols : (popCols.length > 0 ? popCols : [2, 3, 4]);
      state.bossMarkedCol = pool[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * pool.length)];
    };

    if (typeof playBossChronosDaliVFX === 'function') {
      playBossChronosDaliVFX(
        mc,
        occupiedRows,
        () => {
          if (stack.length >= 2) {
            stack.reverse();
            for (let i = 0; i < occupiedRows.length; i++) {
              state.board[occupiedRows[i]][mc] = stack[i];
            }
            rebuildBoardMeshes([mc]);
            triggerSettledColumnEnchantments(mc);
            showToast(`🕰️ Chronos Dalí Warden inverted Col ${mc + 1} upside down!`, '🌀');
          } else {
            showToast(`🕰️ Chronos Dalí Warden warped time in Col ${mc + 1}!`, '🌀');
          }
          selectNextMarkedCol();
          updateHUD();
          updateTelemetryBadges();
        },
        onComplete
      );
      return;
    }

    if (stack.length >= 2) {
      stack.reverse();
      for (let i = 0; i < occupiedRows.length; i++) {
        state.board[occupiedRows[i]][mc] = stack[i];
      }
      rebuildBoardMeshes();
      showToast(`🕰️ Chronos Dalí Warden inverted Col ${mc + 1}!`, '🌀');
    }
    selectNextMarkedCol();
    if (typeof onComplete === 'function') onComplete();
  },

  magma_leviathan(onComplete) {
    const stackedCols = [];
    const anyPopCols = [];
    for (let c = 0; c < COLS; c++) {
      let count = 0;
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][c] !== EMPTY && state.board[r][c] !== VOID_CELL) count++;
      }
      if (count >= 2) stackedCols.push(c);
      if (count >= 1) anyPopCols.push(c);
    }
    const pool = stackedCols.length > 0 ? stackedCols : anyPopCols;
    const tc = pool.length > 0 ? pool[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * pool.length)] : 3;
    const botR = Math.max(0, aiEngine.getBottomOccupiedRow(state.board, tc));

    if (typeof playBossMagmaLeviathanVFX === 'function') {
      playBossMagmaLeviathanVFX(
        botR,
        tc,
        () => {
          if (pool.length > 0 && state.board[botR] && state.board[botR][tc] !== EMPTY && state.board[botR][tc] !== VOID_CELL) {
            state.board[botR][tc] = EMPTY;
            applyColumnGravity(tc);
            onTokenShattered(1);
            rebuildBoardMeshes([tc]);
            triggerSettledColumnEnchantments(tc);
            showToast(`🌋 Magma Leviathan melted the base of Col ${tc + 1} & shifted the stack down!`, '🔥');
          } else {
            showToast(`🌋 Magma Leviathan erupted molten magma through Col ${tc + 1}!`, '🔥');
          }
          updateHUD();
        },
        onComplete
      );
      return;
    }

    if (pool.length > 0) {
      state.board[botR][tc] = EMPTY;
      applyColumnGravity(tc);
      onTokenShattered(1);
      rebuildBoardMeshes([tc]);
      showToast(`🌋 Magma Leviathan melted the base of Col ${tc + 1} & shifted the stack down!`, '🔥');
    }
    if (typeof onComplete === 'function') onComplete();
  },

  spore_queen(onComplete) {
    const emptyCoords = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === EMPTY && state.enchantGrid[r][c] === ENCHANT_TYPES.NONE) {
          emptyCoords.push([r, c]);
        }
      }
    }
    if (emptyCoords.length === 0) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.board[r][c] === EMPTY && state.enchantGrid[r][c] !== ENCHANT_TYPES.CURSED_SPORE) {
            emptyCoords.push([r, c]);
          }
        }
      }
    }
    const picked = emptyCoords.length > 0 ? shuffle(emptyCoords).slice(0, 2) : [[2, 2], [2, 4]];

    if (typeof playBossSporeQueenVFX === 'function') {
      playBossSporeQueenVFX(
        picked,
        () => {
          picked.forEach(([r, c]) => {
            if (state.enchantGrid && state.enchantGrid[r] && state.board[r][c] === EMPTY) {
              state.enchantGrid[r][c] = ENCHANT_TYPES.CURSED_SPORE;
            }
          });
          rebuildEnchantmentRings();
          showToast(`🍄 Spore Queen infected ${picked.length} slots with Cursed Spores!`, '🍄');
          updateHUD();
        },
        onComplete
      );
      return;
    }

    picked.forEach(([r, c]) => {
      if (state.enchantGrid && state.enchantGrid[r] && state.board[r][c] === EMPTY) {
        state.enchantGrid[r][c] = ENCHANT_TYPES.CURSED_SPORE;
      }
    });
    rebuildEnchantmentRings();
    showToast(`🍄 Spore Queen infected ${picked.length} slots with Cursed Spores!`, '🍄');
    if (typeof onComplete === 'function') onComplete();
  },

  mirror_virtuoso(onComplete) {
    const playerTops = [];
    const aiTops = [];
    const allPlayerCells = [];
    const allAiCells = [];

    for (let c = 0; c < COLS; c++) {
      const topR = aiEngine.getTopOccupiedRow(state.board, c);
      if (topR !== -1) {
        if (state.board[topR][c] === PLAYER) playerTops.push([topR, c]);
        else if (state.board[topR][c] === AI) aiTops.push([topR, c]);
      }
      for (let r = 0; r < ROWS; r++) {
        if (state.board[r][c] === PLAYER) allPlayerCells.push([r, c]);
        else if (state.board[r][c] === AI) allAiCells.push([r, c]);
      }
    }

    const pPool = playerTops.length > 0 ? playerTops : allPlayerCells;
    const aPool = aiTops.length > 0 ? aiTops : allAiCells;

    let pr = 0;
    let pc = 2;
    let ar = 0;
    let ac = 4;
    let hasValidPair = false;

    if (pPool.length > 0 && aPool.length > 0) {
      const maxPR = Math.max(...pPool.map((item) => item[0]));
      const topPPool = pPool.filter((item) => item[0] === maxPR);
      [pr, pc] = topPPool[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * topPPool.length)];
      [ar, ac] = aPool[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * aPool.length)];
      hasValidPair = true;
    }

    if (typeof playBossMirrorVirtuosoVFX === 'function') {
      playBossMirrorVirtuosoVFX(
        pr,
        pc,
        ar,
        ac,
        () => {
          if (hasValidPair) {
            state.board[pr][pc] = AI;
            state.board[ar][ac] = PLAYER;
            rebuildBoardMeshes();
            showToast(`🎭 Mirror Virtuoso swapped tokens in Col ${pc + 1} & Col ${ac + 1}!`, '🎭');
          } else {
            showToast(`🎭 Mirror Virtuoso cast a Prismatic Reflection across the board!`, '🎭');
          }
          updateHUD();
        },
        onComplete
      );
      return;
    }

    if (hasValidPair) {
      state.board[pr][pc] = AI;
      state.board[ar][ac] = PLAYER;
      rebuildBoardMeshes();
      showToast(`🎭 Mirror Virtuoso swapped tokens in Col ${pc + 1} & Col ${ac + 1}!`, '🎭');
    }
    if (typeof onComplete === 'function') onComplete();
  },

  tectonic_behemoth(onComplete) {
    const openCols = getPlayableColumns();
    const sc = openCols.length > 0 ? openCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * openCols.length)] : 3;
    const sr = openCols.length > 0 ? aiEngine.getAvailableRow(state.board, sc) : 2;

    if (typeof playBossTectonicBehemothVFX === 'function') {
      playBossTectonicBehemothVFX(
        sr,
        sc,
        () => {
          state.stability = Math.max(0, state.stability - 1);
          if (openCols.length > 0 && sr !== -1) {
            spawnTokenMesh(sr, sc, STONE);
          }
          showToast(`🦖 Tectonic Behemoth quaked -1 Stability & dropped Stone in Col ${sc + 1}!`, '🦖');
          updateHUD();
        },
        onComplete
      );
      return;
    }

    state.stability = Math.max(0, state.stability - 1);
    if (openCols.length > 0 && sr !== -1) {
      spawnTokenMesh(sr, sc, STONE);
    }
    showToast(`🦖 Tectonic Behemoth quaked -1 Stability & dropped Stone in Col ${sc + 1}!`, '🦖');
    if (typeof onComplete === 'function') onComplete();
  },

  abyssal_lodestone(onComplete) {
    const computePullMovesForCol = (colIdx) => {
      const adj = [colIdx - 1, colIdx + 1].filter((c) => c >= 0 && c < COLS);
      const moves = [];
      let simDestR = aiEngine.getAvailableRow(state.board, colIdx);
      adj.forEach((nc) => {
        const topR = aiEngine.getTopOccupiedRow(state.board, nc);
        if (topR !== -1 && simDestR !== -1 && simDestR < ROWS && (!state.boardMask || state.boardMask[simDestR][colIdx])) {
          const piece = state.board[topR][nc];
          moves.push({ fromR: topR, fromC: nc, toR: simDestR, toC: colIdx, piece });
          let nextAvail = -1;
          for (let r = simDestR + 1; r < ROWS; r++) {
            if (state.board[r][colIdx] === VOID_CELL) continue;
            if (state.board[r][colIdx] === EMPTY) {
              nextAvail = r;
              break;
            }
          }
          simDestR = nextAvail;
        }
      });
      return { moves, neighbors: adj };
    };

    let mc = state.bossMarkedCol;
    let { moves: pullMoves, neighbors } = computePullMovesForCol(mc);

    // If bossMarkedCol has no pullable neighbor tokens, lock onto a column that DOES have pullable neighbor tokens!
    if (pullMoves.length === 0) {
      for (const candidateC of [3, 2, 4, 1, 5, 0, 6]) {
        const test = computePullMovesForCol(candidateC);
        if (test.moves.length > 0) {
          mc = candidateC;
          state.bossMarkedCol = mc;
          pullMoves = test.moves;
          neighbors = test.neighbors;
          break;
        }
      }
    }

    let condensedStoneCell = null;
    if (pullMoves.length === 0) {
      const openCols = getPlayableColumns();
      if (openCols.length > 0) {
        const sc = openCols.includes(mc) ? mc : openCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * openCols.length)];
        const sr = aiEngine.getAvailableRow(state.board, sc);
        if (sr !== -1) condensedStoneCell = [sr, sc];
      }
    }

    const applyLodestoneOutcome = () => {
      if (pullMoves.length > 0) {
        pullMoves.forEach((mv) => {
          state.board[mv.fromR][mv.fromC] = EMPTY;
          applyColumnGravity(mv.fromC);
          const actualDestR = aiEngine.getAvailableRow(state.board, mc);
          if (actualDestR !== -1) {
            state.board[actualDestR][mc] = mv.piece;
          }
        });
        rebuildBoardMeshes([mc, ...neighbors]);
        [mc, ...neighbors].forEach((cc) => triggerSettledColumnEnchantments(cc));
        showToast(`🧲 Abyssal Lodestone pulled ${pullMoves.length} neighbor token(s) into Singularity Col ${mc + 1}!`, '🧲');
      } else if (condensedStoneCell) {
        const [sr, sc] = condensedStoneCell;
        spawnTokenMesh(sr, sc, STONE);
        showToast(`🧲 Abyssal Lodestone condensed a Magnetic Stone in Col ${sc + 1}!`, '🧲');
      }

      const validMarkCols = [1, 2, 3, 4, 5].filter((c) => aiEngine.getAvailableRow(state.board, c) !== -1);
      state.bossMarkedCol = validMarkCols.length > 0
        ? validMarkCols[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * validMarkCols.length)]
        : Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * COLS);
      updateHUD();
      updateTelemetryBadges();
    };

    if (typeof playBossAbyssalLodestoneVFX === 'function') {
      playBossAbyssalLodestoneVFX(mc, pullMoves, condensedStoneCell, applyLodestoneOutcome, onComplete);
      return;
    }

    applyLodestoneOutcome();
    if (typeof onComplete === 'function') onComplete();
  },

  void_weaver(onComplete) {
    // 1. Pick up to 2 empty slots for Cursed Spore + Web snares
    const emptyCoords = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === EMPTY && state.enchantGrid[r][c] === ENCHANT_TYPES.NONE) {
          emptyCoords.push([r, c]);
        }
      }
    }
    const picked = emptyCoords.length > 0 ? shuffle(emptyCoords).slice(0, 2) : [[2, 2], [2, 4]];

    // 2. Select a surface token to drag sideways into an adjacent column (prefer exposed PLAYER, fallback to any exposed token)
    const playerCols = [];
    const anyTopCols = [];
    for (let c = 0; c < COLS; c++) {
      const topR = aiEngine.getTopOccupiedRow(state.board, c);
      if (topR !== -1) {
        if (state.board[topR][c] === PLAYER) playerCols.push([topR, c, PLAYER]);
        else if (state.board[topR][c] !== VOID_CELL) anyTopCols.push([topR, c, state.board[topR][c]]);
      }
    }
    const rawDragPool = playerCols.length > 0 ? playerCols : anyTopCols;
    const orderedDragPool = [...shuffle(rawDragPool)].sort((a, b) => b[0] - a[0]);
    let dragMove = null;
    for (const [pr, pc, pieceType] of orderedDragPool) {
      const adjOpen = [pc - 1, pc + 1].filter((ac) => ac >= 0 && ac < COLS && aiEngine.getAvailableRow(state.board, ac) !== -1);
      if (adjOpen.length > 0) {
        const destC = adjOpen[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * adjOpen.length)];
        const destR = aiEngine.getAvailableRow(state.board, destC);
        dragMove = { fromR: pr, fromC: pc, toR: destR, toC: destC, pieceType };
        break;
      }
    }

    const applyVoidWeaverOutcome = () => {
      picked.forEach(([r, c], idx) => {
        if (state.enchantGrid && state.enchantGrid[r] && state.board[r][c] === EMPTY) {
          state.enchantGrid[r][c] = idx === 0 ? ENCHANT_TYPES.CURSED_SPORE : ENCHANT_TYPES.WEB;
        }
      });
      let draggedMsg = '';
      if (dragMove) {
        const { fromR, fromC, toR, toC, pieceType } = dragMove;
        state.board[fromR][fromC] = EMPTY;
        if (state.enchantGrid && state.enchantGrid[fromR]) {
          state.enchantGrid[fromR][fromC] = ENCHANT_TYPES.WEB;
        }
        applyColumnGravity(fromC);
        const actualDestR = aiEngine.getAvailableRow(state.board, toC);
        if (actualDestR !== -1) {
          state.board[actualDestR][toC] = pieceType || PLAYER;
        }
        rebuildBoardMeshes([fromC, toC]);
        triggerSettledColumnEnchantments(fromC);
        triggerSettledColumnEnchantments(toC);
        draggedMsg = ` & dragged Col ${fromC + 1} token into Col ${toC + 1}`;
      }
      rebuildEnchantmentRings();
      showToast(`🕸️ Void Weaver spun ${picked.length} Silk Snares${draggedMsg}!`, '🕸️');
      updateHUD();
    };

    if (typeof playBossVoidWeaverVFX === 'function') {
      playBossVoidWeaverVFX(picked, dragMove, applyVoidWeaverOutcome, onComplete);
      return;
    }

    applyVoidWeaverOutcome();
    if (typeof onComplete === 'function') onComplete();
  },

  sovereign_tesseract(onComplete) {
    if (state.isCylinderPhase) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    const intactIndices = getIntactTesseractBoardIndices();
    if (intactIndices.length <= 1) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    // Do not rotate away if either side already connected 4 on this board
    if (aiEngine.findWinningLine(state.board, PLAYER) || aiEngine.findWinningLine(state.board, AI)) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    const nextIdx = getNextIntactTesseractBoardIndex(state.activeTesseractBoardIdx);
    const nextLabel = (state.tesseractBoards[nextIdx] && state.tesseractBoards[nextIdx].label) || `Board ${nextIdx + 1}`;
    triggerFinalBossBoardRotation(
      nextIdx,
      `🌌 Sovereign Tesseract rotated to ${nextLabel} (${intactIndices.length}/4 Intact)!`,
      () => {
        if (typeof onComplete === 'function') {
          onComplete();
        } else if (!state.gameOver && state.turn === PLAYER) {
          state.busy = false;
          updateHUD();
          updateTelemetryBadges();
        }
      }
    );
  }
};

function getIntactTesseractBoardIndices() {
  if (!Array.isArray(state.tesseractBoards)) return [];
  const out = [];
  for (let i = 0; i < state.tesseractBoards.length; i++) {
    if (state.tesseractBoards[i] && !state.tesseractBoards[i].isShattered) {
      out.push(i);
    }
  }
  return out;
}

function getNextIntactTesseractBoardIndex(fromIdx = state.activeTesseractBoardIdx) {
  const intact = getIntactTesseractBoardIndices();
  if (intact.length === 0) return -1;
  if (intact.length === 1) return intact[0];
  for (let step = 1; step <= 4; step++) {
    const cand = ((fromIdx || 0) + step) % 4;
    if (intact.includes(cand)) return cand;
  }
  return intact[0];
}

function countEmptyPlayableCells(boardGrid) {
  let emptyCount = 0;
  const cols = (boardGrid && boardGrid[0]) ? boardGrid[0].length : COLS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      if (boardGrid[r][c] === EMPTY) emptyCount++;
    }
  }
  return emptyCount;
}

function saveCurrentTesseractBoardState() {
  if (state.isCylinderPhase) return;
  if (!Array.isArray(state.tesseractBoards) || state.tesseractBoards.length < 4) return;
  const idx = state.activeTesseractBoardIdx || 0;
  const entry = state.tesseractBoards[idx];
  if (!entry || entry.isShattered) return;
  if (Array.isArray(state.boardMask) && state.boardMask.length === ROWS) {
    entry.boardMask = state.boardMask.map((row) => row.slice());
  }
  if (state.currentTopology) {
    entry.topology = {
      ...state.currentTopology,
      mask: entry.boardMask ? entry.boardMask.map((row) => row.slice()) : state.currentTopology.mask
    };
  }
  entry.board = state.board.map((row) => row.slice());
  entry.enchantGrid = state.enchantGrid.map((row) => row.slice());
}

function triggerFinalBossBoardRotation(targetIdx, toastMessage, onComplete = null, saveOutgoing = true) {
  if (!Array.isArray(state.tesseractBoards) || state.tesseractBoards.length < 4) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  state.busy = true;
  state.isCarouselRotating = true;
  if (saveOutgoing) {
    saveCurrentTesseractBoardState();
  }
  const nextIdx = ((targetIdx % 4) + 4) % 4;
  const carouselEpoch = state._matchSessionId || 0;
  const startMs = performance.now();
  const durationMs = 1150;
  let swappedAtMidpoint = false;

  sfx.playBoardFlipWhoosh();
  triggerBoardShake(0.32);
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(0.85);
  }
  if (typeof playBossSovereignTesseractVFX === 'function') {
    playBossSovereignTesseractVFX();
  }
  spawn3DShockwaveRing(2, 3, 0xc084fc, 3.8, 680);

  function stepCarouselRotation() {
    if ((state._matchSessionId || 0) !== carouselEpoch) {
      boardGroup.rotation.set(0, 0, 0);
      boardGroup.position.set(0, 0, 0);
      state.isCarouselRotating = false;
      return;
    }
    const elapsed = performance.now() - startMs;
    const p = Math.min(1, elapsed / durationMs);

    if (p < 0.5) {
      const t = p / 0.5;
      const easeIn = t * t;
      boardGroup.rotation.y = easeIn * (Math.PI * 0.52);
      boardGroup.position.x = -easeIn * 2.8;
      boardGroup.position.z = -easeIn * 2.4;
    } else {
      if (!swappedAtMidpoint) {
        swappedAtMidpoint = true;
        if (saveOutgoing) {
          saveCurrentTesseractBoardState();
        }
        state.activeTesseractBoardIdx = nextIdx;
        const nextEntry = state.tesseractBoards[nextIdx];

        if (baseMesh) {
          baseMesh.visible = true;
          baseMesh.position.set(0, START_Y - 1.0, 0);
          baseMesh.rotation.set(0, 0, 0);
        }

        if (nextEntry && Array.isArray(nextEntry.boardMask) && nextEntry.boardMask.length === ROWS) {
          state.boardMask = nextEntry.boardMask.map((row) => row.slice());
          if (nextEntry.topology) {
            state.currentTopology = {
              ...nextEntry.topology,
              mask: state.boardMask
            };
          } else if (state.currentTopology) {
            state.currentTopology.mask = state.boardMask;
          }
          rebuild3DBoardGeometry(state.boardMask);
        }

        // Ensure incoming board has ample room (if < 6 empty cells remain, flush it clean!)
        if (nextEntry && countEmptyPlayableCells(nextEntry.board) < 6) {
          nextEntry.board = Array.from({ length: ROWS }, (_, r) =>
            Array.from({ length: COLS }, (_, c) => (state.boardMask[r][c] ? EMPTY : VOID_CELL))
          );
        }

        if (nextEntry) {
          state.board = nextEntry.board.map((row) => row.slice());
          state.enchantGrid = nextEntry.enchantGrid.map((row) => row.slice());
        }
        rebuildEnchantmentRings();
        rebuildBoardMeshes();
        if (typeof updateCavernAesthetics === 'function') {
          updateCavernAesthetics();
        }
        updateHUD();
        updateTelemetryBadges();
        if (toastMessage) {
          showToast(toastMessage, '🌌', 3800);
        }
      }
      const t = (p - 0.5) / 0.5;
      const easeOut = 1 - Math.pow(1 - t, 3);
      boardGroup.rotation.y = -(1 - easeOut) * (Math.PI * 0.52);
      boardGroup.position.x = (1 - easeOut) * 2.8;
      boardGroup.position.z = -(1 - easeOut) * 2.4;
    }

    if (p < 1) {
      requestAnimationFrame(stepCarouselRotation);
    } else {
      boardGroup.rotation.set(0, 0, 0);
      boardGroup.position.set(0, 0, 0);
      state.isCarouselRotating = false;
      updateHUD();
      updateTelemetryBadges();
      if (typeof onComplete === 'function') {
        onComplete();
      } else if (!state.gameOver && state.turn === PLAYER) {
        state.busy = false;
      }
    }
  }

  requestAnimationFrame(stepCarouselRotation);
}

// ============================================================================
// SOVEREIGN TESSERACT REDESIGNED CINEMATIC PHASE SEQUENCES
//   1. Planar Board Shatter & Falling Tokens (Phases 1 & 2)
//   2. Phase 2 One-Time Opener: 50% Token Glow-Shatter + Safe 4D Upheaval Flip
//   3. Phase 3 Transition: Cavern Crumble to Ethereal Plane + 12-Col Cylinder Descent
//   4. Phase 3 Final Victory: Multi-Stage 4D Hypercube & Cylinder Destruction
// ============================================================================
function triggerTesseractPlanarBoardShatter(winLine, shatteredBoardIdx, onComplete) {
  state.busy = true;
  if (Array.isArray(state.tesseractBoards) && state.tesseractBoards[shatteredBoardIdx]) {
    state.tesseractBoards[shatteredBoardIdx].isShattered = true;
  }

  sfx.playBossPhaseShatter();
  if (typeof sfx.playPlanarBoardShatter === 'function') {
    sfx.playPlanarBoardShatter();
  }
  triggerHaptic([65, 35, 95, 35, 85]);
  triggerBoardShake(0.55);
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(1.15);
  }
  if (typeof updateCavernAesthetics === 'function') {
    updateCavernAesthetics();
  }

  if (Array.isArray(winLine)) {
    winLine.forEach(([r, c]) => {
      spawn3DShockwaveRing(r, c, 0xf43f5e, 2.8, 560);
      spawn3DParticleBurst(r, c, 0xfde047, 18, 0.16, 620, 'octa');
    });
  }

  if (typeof playPlanarBoardShatterVFX === 'function') {
    playPlanarBoardShatterVFX(1350);
  }

  // Drop all tokens in tokensGroup to the ground
  tokensGroup.children.forEach((mesh) => {
    const d = mesh.userData;
    if (!d) return;
    d.vfxControlled = false;
    d.targetY = START_Y - 15.0 - Math.random() * 4.0;
    d.velY = -0.07 - Math.random() * 0.15;
    d.rotSpeedX = (Math.random() - 0.5) * 0.28;
  });

  // Animate the board frame struts fracturing and falling apart
  dynamicFrameGroup.children.forEach((strut, idx) => {
    strut.userData = {
      origX: strut.position.x,
      origY: strut.position.y,
      origZ: strut.position.z,
      vx: (strut.position.x * 0.03) + (Math.random() - 0.5) * 0.11,
      vy: 0.04 + (idx % 4) * 0.025,
      vz: (Math.random() - 0.5) * 0.12,
      rx: (Math.random() - 0.5) * 0.24,
      ry: (Math.random() - 0.5) * 0.24,
      rz: (Math.random() - 0.5) * 0.24
    };
  });

  enchantGroup.children.forEach((ring) => {
    ring.visible = false;
  });

  const shatterEpoch = state._matchSessionId || 0;
  const startMs = performance.now();
  const durationMs = 1320;

  function stepBoardShatter(now) {
    if ((state._matchSessionId || 0) !== shatterEpoch) {
      if (baseMesh) {
        baseMesh.position.set(0, START_Y - 1.0, 0);
        baseMesh.rotation.set(0, 0, 0);
      }
      return;
    }
    const p = Math.min(1, (now - startMs) / durationMs);
    dynamicFrameGroup.children.forEach((strut) => {
      const u = strut.userData;
      if (!u) return;
      strut.position.x += u.vx;
      strut.position.y += u.vy;
      strut.position.z += u.vz;
      u.vy -= 0.011;
      strut.rotation.x += u.rx;
      strut.rotation.y += u.ry;
      strut.rotation.z += u.rz;
    });

    if (baseMesh) {
      baseMesh.position.y = (START_Y - 1.0) - (p * p) * 12.0;
      baseMesh.rotation.z = p * 0.35;
      baseMesh.rotation.x = p * 0.28;
    }

    if (p < 1) {
      requestAnimationFrame(stepBoardShatter);
    } else {
      clearThreeGroup(dynamicFrameGroup);
      clearThreeGroup(tokensGroup);
      clearThreeGroup(enchantGroup);
      if (baseMesh) {
        baseMesh.position.set(0, START_Y - 1.0, 0);
        baseMesh.rotation.set(0, 0, 0);
      }
      if (typeof onComplete === 'function') {
        onComplete();
      }
    }
  }

  requestAnimationFrame(stepBoardShatter);
}

function ensurePhase2BoardHasTokensForCombo() {
  let tokenCount = countTokensInPlay(state.board);
  if (tokenCount >= 4) return;

  // Seed a balanced set of dimensional echo tokens if the 4th board had fewer than 4 pieces
  const validCols = getPlayableColumns();
  const seedTypes = [PLAYER, AI, PLAYER, AI, STONE, PLAYER, AI, STONE];
  let idx = 0;
  while (countTokensInPlay(state.board) < 6 && idx < seedTypes.length && validCols.length > 0) {
    const c = validCols[idx % validCols.length];
    const r = aiEngine.getAvailableRow(state.board, c);
    const tType = seedTypes[idx];
    idx++;
    if (r === -1) continue;
    state.board[r][c] = tType;
    if (aiEngine.findWinningLine(state.board, PLAYER) || aiEngine.findWinningLine(state.board, AI)) {
      state.board[r][c] = STONE;
    }
  }
  saveCurrentTesseractBoardState();
  rebuildBoardMeshes();
}

function triggerTesseractPhase2OpenerCombo(onComplete = null) {
  const phase2Epoch = state._matchSessionId || 0;
  state.busy = true;
  state.tesseractPhase2ComboUsed = true;

  ensurePhase2BoardHasTokensForCombo();

  // Gather all occupied token cells on the final planar board
  const occupiedCells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[r][c];
      if (cell !== EMPTY && cell !== VOID_CELL) {
        occupiedCells.push([r, c]);
      }
    }
  }

  const pickCount = Math.max(1, Math.round(occupiedCells.length * 0.5));
  const chosenToShatter = shuffle(occupiedCells).slice(0, pickCount);

  // Action 1: Summon 3D Sovereign Tesseract Model + 50% Token Growing Glow -> Shatter -> Gravity Drop
  sfx.playBossAlarm();
  if (typeof sfx.playTokenGlowCharge === 'function') {
    sfx.playTokenGlowCharge();
  }
  if (typeof playBossSovereignTesseractVFX === 'function') {
    playBossSovereignTesseractVFX();
  }
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(1.0);
  }

  setStatusBanner(false, `🌌 FINAL PLANAR BOARD (2/5 ❤️): Charging 50% of tokens to shatter...`);
  showToast(
    `🌌 Last Planar Board! Sovereign Tesseract is overloading ${chosenToShatter.length} token(s) to shatter!`,
    '💥',
    4500,
    'border-amber-400/80 text-amber-100'
  );

  const executeTokenShatterAndThenFlip = () => {
    if ((state._matchSessionId || 0) !== phase2Epoch) return;
    // Shatter the 50% glowing tokens simultaneously
    const affectedColsSet = new Set();
    chosenToShatter.forEach(([r, c]) => {
      state.board[r][c] = EMPTY;
      affectedColsSet.add(c);
      spawn3DShockwaveRing(r, c, 0xf43f5e, 2.1, 460);
      spawn3DParticleBurst(r, c, 0xfde047, 14, 0.14, 520, 'octa');
    });

    onTokenShattered(chosenToShatter.length);
    triggerBoardShake(0.38);
    triggerHaptic([50, 30, 80]);

    // Apply gravity so remaining 50% tokens fall to fill the gaps
    const affectedCols = Array.from(affectedColsSet);
    applyBoardGravity();
    rebuildBoardMeshes(affectedCols);
    sfx.playWoodClack(true);

    // Neutralize any accidental Connect-4 formed purely by the 50% shatter before flipping
    let preFlipAiLine = aiEngine.findWinningLine(state.board, AI);
    while (preFlipAiLine) {
      const [ar, ac] = preFlipAiLine[preFlipAiLine.length - 1];
      state.board[ar][ac] = STONE;
      preFlipAiLine = aiEngine.findWinningLine(state.board, AI);
    }

    // Action 2 (after remaining tokens fall & settle): Summon 3D Tesseract Model + Custom 4D Board Upheaval Flip
    setTimeout(() => {
      if ((state._matchSessionId || 0) !== phase2Epoch) return;
      if (typeof playBossSovereignTesseractVFX === 'function') {
        playBossSovereignTesseractVFX();
      }
      if (typeof playTesseractUpheavalCageVFX === 'function') {
        playTesseractUpheavalCageVFX(960);
      }
      if (typeof sfx.playTesseractUpheavalFlip === 'function') {
        sfx.playTesseractUpheavalFlip();
      } else {
        sfx.playBoardFlipWhoosh();
      }
      triggerHaptic([45, 30, 75, 30, 55]);
      setStatusBanner(false, `🌌 Tesseract Upheaval! Inverting the final planar board across 4D space...`);

      const BOARD_CENTER_Y = START_Y + ((ROWS - 1) * CELL_SPACING) / 2;
      const flipDuration = 940;
      const flipStart = performance.now();

      function stepTesseractUpheavalFlip(now) {
        if ((state._matchSessionId || 0) !== phase2Epoch) {
          boardGroup.rotation.set(0, 0, 0);
          boardGroup.position.set(0, 0, 0);
          return;
        }
        const rawP = Math.min(1, (now - flipStart) / flipDuration);
        const ease = rawP < 0.5
          ? 4 * rawP * rawP * rawP
          : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

        // Custom Tesseract-themed 4D diagonal gimbal inversion (distinct from player's Abyssal Upheaval)
        const angleX = ease * Math.PI;
        const gimY = Math.sin(rawP * Math.PI) * (Math.PI * 0.38);
        const gimZ = Math.sin(rawP * Math.PI * 2) * 0.32;

        boardGroup.rotation.set(angleX, gimY, gimZ);
        boardGroup.position.y = BOARD_CENTER_Y * (1 - Math.cos(angleX)) + Math.sin(rawP * Math.PI) * 0.65;
        boardGroup.position.z = -BOARD_CENTER_Y * Math.sin(angleX) - Math.sin(rawP * Math.PI) * 3.1;

        if (rawP < 1) {
          requestAnimationFrame(stepTesseractUpheavalFlip);
          return;
        }

        boardGroup.rotation.set(0, 0, 0);
        boardGroup.position.set(0, 0, 0);

        // Safe Effect of Abyssal Upheaval: invert boardMask, enchantGrid, and column stacks 180 degrees
        const invertedMask = Array.from({ length: ROWS }, (_, r) =>
          Array.from({ length: COLS }, (_, c) => {
            const srcR = ROWS - 1 - r;
            return state.boardMask && state.boardMask[srcR]
              ? !!state.boardMask[srcR][c]
              : (state.board[srcR][c] !== VOID_CELL);
          })
        );
        state.boardMask = invertedMask;
        if (state.currentTopology) {
          state.currentTopology.mask = invertedMask;
        }

        state.enchantGrid = Array.from({ length: ROWS }, (_, r) =>
          Array.from({ length: COLS }, (_, c) => {
            const srcR = ROWS - 1 - r;
            if (!invertedMask[r][c]) return ENCHANT_TYPES.NONE;
            return (state.enchantGrid[srcR] && state.enchantGrid[srcR][c]) || ENCHANT_TYPES.NONE;
          })
        );

        const nextBoard = Array.from({ length: ROWS }, (_, r) =>
          Array.from({ length: COLS }, (_, c) => (invertedMask[r][c] ? EMPTY : VOID_CELL))
        );
        const dropStartRowsByCol = Array.from({ length: COLS }, () => []);

        for (let c = 0; c < COLS; c++) {
          const playableDestRows = [];
          for (let r = 0; r < ROWS; r++) {
            if (invertedMask[r][c]) playableDestRows.push(r);
          }

          const fallingTokens = [];
          for (let oldR = ROWS - 1; oldR >= 0; oldR--) {
            const cell = state.board[oldR][c];
            if (cell !== EMPTY && cell !== VOID_CELL) {
              fallingTokens.push({ type: cell, startRow: ROWS - 1 - oldR });
            }
          }

          for (let i = 0; i < playableDestRows.length; i++) {
            const destR = playableDestRows[i];
            if (i < fallingTokens.length) {
              nextBoard[destR][c] = fallingTokens[i].type;
              dropStartRowsByCol[c][destR] = fallingTokens[i].startRow;
            } else {
              nextBoard[destR][c] = EMPTY;
            }
          }
        }

        state.board = nextBoard;

        // Safety guard: neutralize any accidental Connect-4 created directly by the boss flip
        let accidentalAiWin = aiEngine.findWinningLine(state.board, AI);
        while (accidentalAiWin) {
          const [ar, ac] = accidentalAiWin[accidentalAiWin.length - 1];
          state.board[ar][ac] = STONE;
          accidentalAiWin = aiEngine.findWinningLine(state.board, AI);
        }
        let accidentalPlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
        while (accidentalPlayerWin) {
          const [pr, pc] = accidentalPlayerWin[accidentalPlayerWin.length - 1];
          state.board[pr][pc] = STONE;
          accidentalPlayerWin = aiEngine.findWinningLine(state.board, PLAYER);
        }

        saveCurrentTesseractBoardState();
        rebuild3DBoardGeometry(state.boardMask);
        rebuildEnchantmentRings();
        rebuildBoardMeshes();

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const mesh = state.meshes[r] && state.meshes[r][c];
            if (mesh) {
              const startR = (dropStartRowsByCol[c] && dropStartRowsByCol[c][r] !== undefined)
                ? dropStartRowsByCol[c][r]
                : r;
              const startY = START_Y + Math.max(r, startR) * CELL_SPACING + 0.55;
              mesh.position.y = Math.max(mesh.userData.targetY + 0.45, startY);
              mesh.userData.velY = -0.02;
            }
          }
        }

        sfx.playWoodClack(true);
        spawn3DShockwaveRing(2, 3, 0xfde047, 3.6, 560);
        showToast(
          '🌌 Phase 2 Dimensional Upheaval! 50% of tokens shattered & the final planar board flipped 180°!',
          '🔄',
          5200,
          'border-purple-400/80 text-purple-100'
        );

        setTimeout(() => {
          if ((state._matchSessionId || 0) !== phase2Epoch) return;
          state.turn = PLAYER;
          state.busy = false;
          updateHUD();
          updateTelemetryBadges();
          setStatusBanner(true, `🌌 Final Planar Board (2/5 ❤️) • Shatter this board to breach the Tesseract Core!`);
          if (typeof onComplete === 'function') onComplete();
        }, 460);
      }

      requestAnimationFrame(stepTesseractUpheavalFlip);
    }, 780);
  };

  if (typeof playPhase2TokenGlowAndShatterVFX === 'function' && chosenToShatter.length > 0) {
    playPhase2TokenGlowAndShatterVFX(chosenToShatter, 1080, executeTokenShatterAndThenFlip);
  } else {
    setTimeout(executeTokenShatterAndThenFlip, 950);
  }
}


function triggerPhase3VoidFlamePurge(onComplete = null) {
  const purgeEpoch = state._matchSessionId || 0;
  state.busy = true;

  // Save a pre-burn snapshot so if the player loses in Phase 3 and clicks "Retry Floor",
  // their full deck, reserves, relics, and maxMana are restored for the fresh Floor 15 attempt!
  state._preVoidFlameSnapshot = {
    gambits: Array.isArray(state.gambits) ? [...state.gambits] : [],
    maxGambitSlots: state.maxGambitSlots || 1,
    reservePouch: Array.isArray(state.reservePouch) ? [...state.reservePouch] : [],
    reservePouchUnlocked: !!state.reservePouchUnlocked,
    masterDeck: Array.isArray(state.masterDeck) ? [...state.masterDeck] : [],
    maxMana: state.maxMana || 1,
    handSize: state.handSize || 2
  };

  clearActionSelection();
  updateHUD();

  if (typeof sfx.playVoidFlameIncineration === 'function') {
    sfx.playVoidFlameIncineration();
  } else {
    sfx.playBossAlarm();
  }
  if (typeof playBossSovereignTesseractVFX === 'function') {
    playBossSovereignTesseractVFX();
  }
  triggerBoardShake(0.45);
  triggerHaptic([60, 30, 90, 30, 75]);

  // Spawn violet/crimson void fire shockwaves across the 3D cylinder
  for (let c = 0; c < COLS; c += 2) {
    spawn3DShockwaveRing(2, c, 0xa855f7, 2.6, 720);
    spawn3DParticleBurst(2, c, 0xf43f5e, 12, 0.14, 760, 'octa');
  }

  setStatusBanner(false, `🔥 VOID FLAME PURGE! Burning Relics & Reserves, scattering Hand into Deck, and draining Mana to 0/3!`);
  showToast(
    '🔥 VOID FLAME PURGE! Relics & Reserves burned — Hand scattered back into Deck & Mana drained to 0/3!',
    '🔥',
    4500,
    'border-purple-400/90 text-purple-100'
  );

  // Collect all UI elements in the Gambit Strip, Reserve Pouch, and active Hand cards to ignite with Void Flames
  const gambitStrip = document.getElementById('gambit-strip');
  const pouchEl = document.getElementById('reserve-pouch-container');
  const handEl = document.getElementById('hand-container');

  const uiTargets = [];
  if (gambitStrip && gambitStrip.children) {
    Array.from(gambitStrip.children).forEach((el) => uiTargets.push({ el, delay: 0 }));
  }
  if (pouchEl && pouchEl.children) {
    Array.from(pouchEl.children).forEach((el) => uiTargets.push({ el, delay: 140 }));
  }
  if (handEl && handEl.children && state.hand.length > 0) {
    Array.from(handEl.children).forEach((el, idx) => uiTargets.push({ el, delay: 260 + idx * 75 }));
  }

  uiTargets.forEach(({ el, delay }) => {
    setTimeout(() => {
      if (!el || (state._matchSessionId || 0) !== purgeEpoch) return;
      el.classList.add('void-flame-incinerating');
      if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const flameOverlay = document.createElement('div');
        flameOverlay.className = 'void-flame-overlay';
        el.appendChild(flameOverlay);
      }
    }, delay);
  });

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== purgeEpoch) return;
    state.voidFlamePurged = true;
    state.gambits = [];
    state.maxGambitSlots = 0;
    state.reservePouch = [];

    // Scatter current hand cards back into drawPile instead of permanently destroying thin decks!
    const scatteredHand = Array.isArray(state.hand) ? [...state.hand] : [];
    state.hand = [];
    let nextDrawPile = [
      ...(Array.isArray(state.drawPile) ? state.drawPile : []),
      ...scatteredHand
    ];

    // If a streamlined deck already expended its spells across the 4 planar boards,
    // reconstitute up to 3 Astral Echo cards from the floor-start deck so the 0/3 Mana pool stays active!
    if (nextDrawPile.length < 3) {
      const sourceDeck = (state.floorStartSnapshot && Array.isArray(state.floorStartSnapshot.masterDeck) && state.floorStartSnapshot.masterDeck.length > 0)
        ? state.floorStartSnapshot.masterDeck
        : ((state._preVoidFlameSnapshot && Array.isArray(state._preVoidFlameSnapshot.masterDeck) && state._preVoidFlameSnapshot.masterDeck.length > 0)
            ? state._preVoidFlameSnapshot.masterDeck
            : ['pebble', 'oracle_peek', 'pickaxe']);
      const validEchoes = shuffle(sourceDeck.filter((id) => id && id !== 'dead_weight' && CARD_CATALOG[id]));
      while (nextDrawPile.length < 3 && validEchoes.length > 0) {
        const echoCardId = validEchoes.pop();
        nextDrawPile.push(echoCardId);
        if (Array.isArray(state.masterDeck)) {
          state.masterDeck.push(echoCardId);
        }
      }
    }
    state.drawPile = shuffle(nextDrawPile);

    // Drain Max Mana to 3 (and clamp current Mana to 0/3)
    state.maxMana = 3;
    state.mana = 0;

    clearActionSelection();
    updateHUD();
    updateTelemetryBadges();

    if (typeof onComplete === 'function') {
      onComplete();
    }
  }, 1750);
}

function triggerPhase3EtherealCylinderTransition() {
  const cylTransEpoch = state._matchSessionId || 0;
  state.busy = true;
  setStatusBanner(false, `🌌 All 4 Planar Boards Shattered (1/5 ❤️)! The subterranean cavern is collapsing into the Ethereal Plane...`);
  showToast(
    '🌌 ALL 4 BOARDS SHATTERED (1/5 ❤️)! The cavern is crumbling into the Ethereal Plane!',
    '🌌',
    5200,
    'border-cyan-400/80 text-cyan-100'
  );

  const startCylinderDescent = () => {
    if ((state._matchSessionId || 0) !== cylTransEpoch) return;
    if (typeof setActiveBoardCols === 'function') {
      setActiveBoardCols(12);
    }
    state.isCylinderPhase = true;
    state.isCylinderLowering = true;
    state.isCylinderRotationPaused = false;
    state.cylinderDropOffsetY = 15.5;
    state.cylinderAngle = 0;

    const cleanFullMask = createGrid(ROWS, 12, true);
    state.boardMask = cleanFullMask;
    state.currentTopology = {
      id: 'ethereal_cylinder',
      name: '12-Col Ethereal Cylinder (Edgeless)',
      icon: (typeof renderC4IconHTML === 'function') ? renderC4IconHTML('bosses', 'sovereign_tesseract', 'c4-item-icon-sm', '12-Col Ethereal Cylinder') : '🪐',
      desc: '12-column rotating cylindrical Connect-4 arena with seamless left/right wrap-around.',
      loreDesc: 'An edgeless 12-column astral cylinder rotating in the heart of the tesseract.',
      isProcedural: true,
      isAsymmetrical: false,
      mask: cleanFullMask
    };

    state.board = createGrid(ROWS, 12, EMPTY);
    state.meshes = createGrid(ROWS, 12, null);

    generateSlotEnchantments();
    if (typeof applyA10CylinderVoidCells === 'function') {
      applyA10CylinderVoidCells();
    }
    rebuild3DBoardGeometry(state.boardMask);
    rebuildEnchantmentRings();
    updateHUD();
    updateTelemetryBadges();

    if (typeof sfx.playCylinderDescentLock === 'function') {
      sfx.playCylinderDescentLock();
    }
    if (typeof playBossSovereignTesseractVFX === 'function') {
      playBossSovereignTesseractVFX();
    }
    setStatusBanner(false, `🪐 A 12-Column Cylindrical Board is lowering over you across the Ethereal Plane...`);

    const descentStart = performance.now();
    const descentDuration = 2200;

    function stepCylinderDescent(now) {
      if ((state._matchSessionId || 0) !== cylTransEpoch) {
        state.isCylinderLowering = false;
        return;
      }
      const p = Math.min(1, (now - descentStart) / descentDuration);
      const easeOut = 1 - Math.pow(1 - p, 3);

      state.cylinderDropOffsetY = 15.5 * (1 - easeOut);
      state.cylinderAngle = (1 - easeOut) * Math.PI * 0.85;

      if (p < 1) {
        requestAnimationFrame(stepCylinderDescent);
      } else {
        state.cylinderDropOffsetY = 0;
        state.isCylinderLowering = false;
        boardGroup.position.set(0, 0, 0);
        boardGroup.rotation.set(0, 0, 0);
        triggerBoardShake(0.36);
        triggerHaptic([50, 30, 75]);

        // Trigger the Void Flame UI Incineration after the cylindrical board has lowered in,
        // burning all Arcane Cards, Reserve Tokens, and Relics before starting the Phase 3 duel!
        triggerPhase3VoidFlamePurge(() => {
          if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
            bgm.hasStartedAfterDifficulty = true;
            bgm.isPausedForLevelIntro = false;
            bgm.isPausedForModal = false;
            bgm.setMode('boss5_final');
          }

          state.turn = PLAYER;
          state.busy = false;
          updateHUD();
          updateTelemetryBadges();
          showToast(
            `🪐 FINAL PHASE (1/5 ❤️): 12-Column Rotating Cylinder! Relics & Reserves Burned • ${state.drawPile.length} Spells in Deck • Mana 0/3!`,
            '🪐',
            6200,
            'border-amber-300/90 text-amber-100'
          );
          setStatusBanner(true, `🪐 Ethereal Cylinder Active (1/5 ❤️) • Mana: 0/3 • Wait for columns to rotate & Connect 4!`);
        });
      }
    }

    requestAnimationFrame(stepCylinderDescent);
  };

  if (typeof triggerCavernCrumbleToEtherealPlane === 'function') {
    triggerCavernCrumbleToEtherealPlane(startCylinderDescent);
  } else {
    setTimeout(startCylinderDescent, 1500);
  }
}

function triggerSovereignTesseractFinalDeathSequence(winLine, floorData, winCombo = null) {
  const deathSeqEpoch = state._matchSessionId || 0;
  state.busy = true;
  if (typeof recordFloorVictoryStat === 'function') {
    recordFloorVictoryStat(true, !!(winCombo && winCombo.isOverkill), winLine);
  }
  state.intermissionStage = state.isEndless ? 'endless_boon' : 'none';
  state.runComplete = !state.isEndless;
  state.gameOver = true;
  state.bossHp = 0;
  state.isCylinderRotationPaused = true;

  // Stop the Phase 3 boss track immediately before the final destruction cinematic begins
  if (typeof bgm !== 'undefined' && bgm && typeof bgm.stop === 'function') {
    bgm.stop();
  }

  const clearedBossNum = Math.floor(state.floorIdx / 3) + 1;
  state.unlockedShopTier = Math.min(5, Math.max(state.unlockedShopTier || 1, clearedBossNum + 1));
  state.highTierCardsUnlocked = true;

  let philosopherBonus = 0;
  if (hasGambit('alkahest_vial')) {
    let stoneCount = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === STONE) stoneCount++;
      }
    }
    philosopherBonus = Math.max(2, stoneCount * 2);
    pulseGambitBadgeInHUD('alkahest_vial');
  }

  const rawOverkill = (winCombo && winCombo.isOverkill) ? (winCombo.bonusGold || 0) : 0;
  const crestBonus = hasGambit('blood_anvil_crest') ? (rawOverkill > 0 ? rawOverkill : 2) : 0;
  const lunchboxBonus = hasGambit('tin_lunchbox') ? 3 : 0;
  const overkillBonus = rawOverkill + (rawOverkill > 0 ? crestBonus : 0);
  const overkillLabel = (winCombo && winCombo.isOverkill) ? (winCombo.label || '') : '';
  const baseReward = 7;
  const speedBonus = Math.max(0, state.stability);
  const totalEarned = baseReward + speedBonus + philosopherBonus + lunchboxBonus + (rawOverkill === 0 ? crestBonus : 0) + overkillBonus;
  state.gold += totalEarned;
  state.pendingVictoryPayout = { totalEarned, speedBonus, overkillBonus, overkillLabel };
  if (overkillBonus > 0) {
    spawnFloatingPop(`⚡ ${overkillLabel} +$${overkillBonus} Gold!`, 'text-amber-200', 5400);
  }
  updateHUD();

  // Stage 1 (0.0s - 1.6s): Resonance Overload & Colossal 4D Hypercube Manifestation
  sfx.playBossPhaseShatter();
  triggerHaptic([80, 40, 100, 40, 120]);
  triggerBoardShake(0.55);
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(1.6);
  }
  if (typeof playSovereignFinalDestructionVFX === 'function') {
    playSovereignFinalDestructionVFX(6200);
  }

  if (Array.isArray(winLine)) {
    winLine.forEach(([r, c]) => {
      spawn3DShockwaveRing(r, c, 0xfde047, 3.2, 750);
      spawn3DParticleBurst(r, c, 0xffffff, 22, 0.16, 780, 'octa');
    });
  }

  setStatusBanner(true, `💥 FINAL CONNECT-4 SCORED (0/5 ❤️)! Sovereign Tesseract Core Destabilizing...`);
  showToast(
    '💥 SOVEREIGN TESSERACT BREACHED! Dimensional Cylinder Overload Initiated!',
    '🌌',
    5800,
    'border-amber-300/90 text-amber-100'
  );

  // Stage 2 (1.6s - 3.5s): Sequential 12-Column Chain Detonation & Zero-Gravity Token Freefall
  const totalCols = COLS;
  for (let c = 0; c < totalCols; c++) {
    setTimeout(() => {
      if ((state._matchSessionId || 0) !== deathSeqEpoch) return;
      sfx.playShatterCrunch();
      triggerBoardShake(0.32);
      const midR = Math.floor(ROWS / 2);
      const waveColors = [0xfde047, 0xf43f5e, 0x38bdf8, 0xc084fc];
      const colColor = waveColors[c % waveColors.length];
      spawn3DColumnBeam(c, colColor, 0.52, 680, true);
      spawn3DShockwaveRing(midR, c, colColor, 3.0, 620);
      spawn3DParticleBurst(midR, c, 0xfde047, 16, 0.17, 680, 'octa');

      // Launch tokens in column c into cosmic freefall
      for (let r = 0; r < ROWS; r++) {
        const tMesh = state.meshes[r] && state.meshes[r][c];
        if (tMesh && tMesh.userData) {
          const theta = typeof getCylinderColumnAngle === 'function' ? getCylinderColumnAngle(c) : 0;
          tMesh.userData.vfxControlled = false;
          tMesh.userData.freefall = true;
          tMesh.userData.velX = Math.sin(theta) * (0.06 + Math.random() * 0.08);
          tMesh.userData.velZ = -Math.cos(theta) * (0.06 + Math.random() * 0.08);
          tMesh.userData.velY = 0.08 + Math.random() * 0.12;
          tMesh.userData.rotSpeedX = (Math.random() - 0.5) * 0.32;
          tMesh.userData.rotSpeedZ = (Math.random() - 0.5) * 0.32;
        }
      }

      // Hide/fracture this column's frame group
      if (typeof cylinderColFrameGroups !== 'undefined' && cylinderColFrameGroups[c]) {
        cylinderColFrameGroups[c].visible = false;
      }
    }, 1550 + c * 145);
  }

  // Stage 3A (3.4s): Singularity Implosion
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== deathSeqEpoch) return;
    clearThreeGroup(dynamicFrameGroup);
    clearThreeGroup(enchantGroup);
    if (typeof sfx.playPlanarBoardShatter === 'function') {
      sfx.playPlanarBoardShatter();
    }
    triggerBoardShake(0.72);
    setStatusBanner(true, `✨ Fourfold Hypercube Imploding into Astral Supernova...`);
  }, 3400);

  // Stage 3B (4.0s): Fourfold Supernova Eruption & Victory Fanfare
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== deathSeqEpoch) return;
    clearThreeGroup(tokensGroup);
    if (typeof sfx.playSovereignVictoryFanfare === 'function') {
      sfx.playSovereignVictoryFanfare();
    } else {
      sfx.playResultChime(true);
    }
    triggerHaptic([90, 45, 130, 45, 160]);
    triggerBoardShake(0.85);
    if (typeof triggerCavernBossEnragePulse === 'function') {
      triggerCavernBossEnragePulse(2.0);
    }
    spawnFloatingPop(`🏆 SOVEREIGN TESSERACT VANQUISHED! +$${totalEarned} Gold!`, 'text-amber-300', 6000);
    setStatusBanner(true, `🏆 THE SOVEREIGN TESSERACT IS SHATTERED! Earned +$${totalEarned} Gold!`);
  }, 4000);

  // Stage 4 (6.3s): Open Final Ascension Victory Modal (or Endless Transcendent Boon Altar)
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== deathSeqEpoch) return;
    if (state.isEndless) {
      if (typeof openEndlessBoonModal === 'function') {
        openEndlessBoonModal(false);
      } else {
        openBossVictoryChest(floorData);
      }
      return;
    }
    showGameOverModal(
      true,
      'Subterranean Ascension Mastered!',
      `You shattered all 4 parallel warped boards, survived the Dimensional Upheaval, conquered the 12-Column Ethereal Cylinder, and vanquished The Sovereign Tesseract with $${state.gold} Gold!`
    );
  }, 6300);
}

function triggerAct4MidpointBoardFlush(shouldAdvanceToAI, floorData) {
  const flushEpoch = state._matchSessionId || 0;
  sfx.playTrapdoorRelease();
  triggerHaptic([60, 40, 90, 40, 80]);
  triggerBoardShake(0.55);
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(1.25);
  }

  const archId = floorData && floorData.bossArchetype ? floorData.bossArchetype.id : null;
  if (archId === 'void_weaver' && typeof playBossVoidWeaverVFX === 'function') {
    playBossVoidWeaverVFX([[2, 2], [2, 4]], null, null, null);
  } else if (typeof playBossAbyssalLodestoneVFX === 'function') {
    playBossAbyssalLodestoneVFX(3, [], null, null, null);
  }

  for (let c = 0; c < COLS; c++) {
    spawn3DShockwaveRing(0, c, 0x38bdf8, 2.0, 560);
    spawn3DParticleBurst(0, c, 0xf43f5e, 10, 0.14, 560, 'octa');
  }

  tokensGroup.children.forEach((mesh) => {
    const d = mesh.userData;
    if (d) d.vfxControlled = false;
    d.targetY = START_Y - 12.5 - Math.random() * 3.0;
    d.velY = -0.06 - Math.random() * 0.14;
    d.rotSpeedX = (Math.random() - 0.5) * 0.22;
  });

  const startMs = performance.now();
  const flushDuration = 1150;
  function stepBoardShakeTilt() {
    if ((state._matchSessionId || 0) !== flushEpoch) {
      boardGroup.rotation.set(0, 0, 0);
      boardGroup.position.set(0, 0, 0);
      return;
    }
    const p = Math.min(1, (performance.now() - startMs) / flushDuration);
    boardGroup.rotation.z = Math.sin(p * Math.PI * 6) * 0.085 * (1 - p);
    boardGroup.position.y = Math.sin(p * Math.PI * 4) * 0.22 * (1 - p);
    if (p < 1) {
      requestAnimationFrame(stepBoardShakeTilt);
    } else {
      boardGroup.rotation.set(0, 0, 0);
      boardGroup.position.set(0, 0, 0);
    }
  }
  requestAnimationFrame(stepBoardShakeTilt);

  spawnFloatingPop('🌪️ MIDPOINT CATACLYSM! Board Shaken Clean!', 'text-cyan-300', 5200);
  showToast(
    `🌪️ HALF-HEALTH CATACLYSM (2/4 ❤️)! ${floorData.boss} shook ALL pieces out of the board for a clean arena!`,
    '🌪️',
    5400,
    'border-cyan-400/80 text-cyan-100'
  );
  setStatusBanner(true, `🌪️ Midpoint Cataclysm (2/4 ❤️)! Shaking all tokens out for a clean board...`);

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== flushEpoch) return;
    state.board = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => (state.boardMask[r][c] ? EMPTY : VOID_CELL))
    );
    clearThreeGroup(tokensGroup);
    state.meshes = createGrid(ROWS, COLS, null);
    generateSlotEnchantments();

    if (shouldAdvanceToAI) {
      triggerAITurn();
    } else {
      state.turn = PLAYER;
      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
      setStatusBanner(true, `⚔️ Boss at ${state.bossHp}/${state.bossMaxHp} ❤️ on a Clean Board • Continue Your Turn!`);
    }
  }, 1180);
}

function executeBossAbilityNow(arch, onComplete = null) {
  if (!arch) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  sfx.playBossAlarm();
  if (typeof triggerCavernBossEnragePulse === 'function') {
    triggerCavernBossEnragePulse(0.75);
  }
  const handler = BOSS_ABILITY_HANDLERS[arch.id];
  if (handler) {
    handler(onComplete);
  } else if (typeof onComplete === 'function') {
    onComplete();
  }
}

function executeRandomizedBossAbility(arch, onComplete = null) {
  const interval = getEffectiveBossInterval(arch);
  if (state.turnNumber % interval !== 0) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  executeBossAbilityNow(arch, onComplete);
}

// ============================================================================
// FLOOR VICTORY, DEFEAT & BOSS CHEST MILESTONES
// ============================================================================
function highlightWinningLine(winLine) {
  if (!winLine) return;
  winLine.forEach(([r, c]) => {
    const m = state.meshes[r] && state.meshes[r][c];
    if (m) m.material = winGlowMat;
  });
}

function handleFloorVictory(winLine, precomputedCombo = null) {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) {
    handleDuelRoundVictory(state.duelMode.activeSeat, winLine);
    return;
  }
  state.busy = true;
  const winCombo = (precomputedCombo && precomputedCombo.won)
    ? precomputedCombo
    : ((typeof aiEngine.analyzeWinningCombo === 'function')
        ? aiEngine.analyzeWinningCombo(state.board, PLAYER)
        : null);
  const effectiveWinLine = (winCombo && winCombo.won && Array.isArray(winCombo.allCells) && winCombo.allCells.length >= 4)
    ? winCombo.allCells
    : winLine;
  winLine = effectiveWinLine;
  highlightWinningLine(winLine);
  const overkillBonus = (winCombo && winCombo.isOverkill) ? (winCombo.bonusGold || 0) : 0;
  const overkillLabel = (winCombo && winCombo.isOverkill) ? (winCombo.label || '') : '';
  const floorData = getFloorConfig(state.floorIdx);
  const isTesseractBoss = floorData.isBoss && floorData.bossArchetype && floorData.bossArchetype.id === 'sovereign_tesseract';

  // Special Multi-Phase Board-Shattering Logic for Floor 15 Final Boss (The Sovereign Tesseract)
  if (isTesseractBoss) {
    state.lastActionWasDrop = false;

    if (Array.isArray(winLine)) {
      winLine.forEach(([r, c]) => {
        spawn3DShockwaveRing(r, c, 0xfde047, 1.85, 520);
      });
    }
    sfx.playCoinDing();

    if (state.bossHp > 1) {
      const nextRemHp = state.bossHp - 1;
      const shatteredIdx = state.activeTesseractBoardIdx || 0;
      const shatteredLabel = (state.tesseractBoards[shatteredIdx] && state.tesseractBoards[shatteredIdx].label) || `Board ${shatteredIdx + 1}`;
      setStatusBanner(true, `✨ Connect 4 on ${shatteredLabel}! Fracturing dimensional board...`);

      const tessHeartEpoch = state._matchSessionId || 0;
      // Give 780ms for the winning token to physically drop into its slot and highlight the 4-in-a-row before shattering the board!
      setTimeout(() => {
        if ((state._matchSessionId || 0) !== tessHeartEpoch) return;
        state.bossHp = nextRemHp;
        const crestMult = hasGambit('blood_anvil_crest') ? 2 : 1;
        const crestFlat = (hasGambit('blood_anvil_crest') && overkillBonus === 0) ? 2 : 0;
        const phaseGold = 2 + overkillBonus * crestMult + crestFlat;
        state.gold += phaseGold;
        const remHp = state.bossHp;

        const hpStrip = document.getElementById('boss-hp-strip');
        if (hpStrip) {
          hpStrip.classList.add('ring-2', 'ring-amber-300', 'scale-110');
          setTimeout(() => hpStrip.classList.remove('ring-2', 'ring-amber-300', 'scale-110'), 700);
        }
        updateHUD();

        spawnFloatingPop(
          overkillBonus > 0
            ? `⚡ ${overkillLabel} • ${shatteredLabel} Shattered! +$${phaseGold}`
            : `💥 ${shatteredLabel} Shattered! (${remHp}/${state.bossMaxHp} ❤️ Left) +$2`,
          overkillBonus > 0 ? 'text-amber-200' : 'text-rose-300',
          5000
        );
        setStatusBanner(true, `💥 ${shatteredLabel} Shattered (${remHp}/${state.bossMaxHp} ❤️ Left)! Removing board from rotation...`);

        // If the 4th planar board just shattered (dropping Boss to 1/5 HP), stop the normal boss BGM immediately
        // so the board shatter, cavern crumble, and cylinder descent play out before the Phase 3 track starts!
        if (remHp === 1 && typeof bgm !== 'undefined' && bgm && typeof bgm.stop === 'function') {
          bgm.stop();
        }

        triggerTesseractPlanarBoardShatter(winLine, shatteredIdx, () => {
          const intactIndices = getIntactTesseractBoardIndices();

          // Phase 1 Continues (2 or 3 intact planar boards remain: 4/5 or 3/5 HP)
          if (remHp >= 3 && intactIndices.length >= 2) {
            const nextIdx = getNextIntactTesseractBoardIndex(shatteredIdx);
            const nextLabel = (state.tesseractBoards[nextIdx] && state.tesseractBoards[nextIdx].label) || `Board ${nextIdx + 1}`;
            triggerFinalBossBoardRotation(
              nextIdx,
              `💥 ${shatteredLabel} Destroyed! ${intactIndices.length} Boards Remain — Sliding ${nextLabel} into play!`,
              () => {
                state.turn = PLAYER;
                state.busy = false;
                updateHUD();
                updateTelemetryBadges();
                setStatusBanner(true, `🌌 ${nextLabel} Active (${intactIndices.length}/4 Intact • ${remHp}/${state.bossMaxHp} ❤️) • Your Turn!`);
              },
              false
            );
            return;
          }

          // Phase 2 Begins (3 boards shattered, 1 planar board remains at 2/5 HP -> Trigger One-Time Opener Combo!)
          if (remHp === 2 && intactIndices.length >= 1) {
            const lastIdx = intactIndices[0];
            const lastLabel = (state.tesseractBoards[lastIdx] && state.tesseractBoards[lastIdx].label) || `Board ${lastIdx + 1}`;
            triggerFinalBossBoardRotation(
              lastIdx,
              `🌌 3 Boards Shattered! Only ${lastLabel} Remains — Sovereign Tesseract Unleashes Dimensional Upheaval!`,
              () => {
                triggerTesseractPhase2OpenerCombo();
              },
              false
            );
            return;
          }

          // Phase 3 Transition (All 4 planar boards shattered at 1/5 HP -> Cavern Crumbles & 12-Col Cylinder Lowers!)
          triggerPhase3EtherealCylinderTransition();
        });
      }, 780);
      return;
    }

    // Final Phase 3 Cylinder Beaten (1/5 HP -> 0/5 HP): Let the winning token drop into the cylinder slot (780ms), then cut BGM & launch Final Destruction!
    const tessFinalEpoch = state._matchSessionId || 0;
    setStatusBanner(true, `✨ Final Connect 4 Connected! Breaching Sovereign Tesseract Core...`);
    setTimeout(() => {
      if ((state._matchSessionId || 0) !== tessFinalEpoch) return;
      triggerSovereignTesseractFinalDeathSequence(winLine, floorData, winCombo);
    }, 780);
    return;
  }

  // Standard Multi-HP Bosses (Acts I - IV)
  if (floorData.isBoss && state.bossHp > 1) {
    const shouldAdvanceToAI = !!state.lastActionWasDrop;
    state.lastActionWasDrop = false;

    state.bossHp -= 1;
    const crestMult = hasGambit('blood_anvil_crest') ? 2 : 1;
    const crestFlat = (hasGambit('blood_anvil_crest') && overkillBonus === 0) ? 2 : 0;
    const phaseGold = 2 + overkillBonus * crestMult + crestFlat;
    state.gold += phaseGold;
    sfx.playBossPhaseShatter();
    triggerHaptic([50, 35, 80, 35, 60]);
    triggerBoardShake(0.34);
    if (typeof triggerCavernBossEnragePulse === 'function') {
      triggerCavernBossEnragePulse(0.95);
    }
    if (typeof updateCavernAesthetics === 'function') {
      updateCavernAesthetics();
    }

    winLine.forEach(([r, c]) => {
      spawn3DShockwaveRing(r, c, 0xf43f5e, 2.5, 520);
      spawn3DParticleBurst(r, c, 0xfacc15, 16, 0.14, 540, 'octa');
    });

    let targetCell = null;
    if (state.lastPlayedCell) {
      const [lr, lc] = state.lastPlayedCell;
      targetCell = winLine.find(([r, c]) => r === lr && c === lc);
    }
    if (!targetCell) {
      targetCell = winLine.reduce((best, cur) => (cur[0] >= best[0] ? cur : best), winLine[0]);
    }
    const [stoneR, stoneC] = targetCell;

    const hpStrip = document.getElementById('boss-hp-strip');
    if (hpStrip) {
      hpStrip.classList.add('ring-2', 'ring-amber-300', 'scale-110');
      setTimeout(() => hpStrip.classList.remove('ring-2', 'ring-amber-300', 'scale-110'), 700);
    }

    updateHUD();
    const remHp = state.bossHp;

    // ACT IV BOSS SPECIAL: After 2 hearts of damage (at 2/4 HP), shake all pieces out of the board!
    if (state.bossMaxHp === 4 && remHp === 2) {
      triggerAct4MidpointBoardFlush(shouldAdvanceToAI, floorData);
      return;
    }

    spawnFloatingPop(
      overkillBonus > 0
        ? `⚡ ${overkillLabel} • -1 Boss HP! +$${phaseGold}`
        : `💔 -1 Boss HP! (${remHp}/${state.bossMaxHp} ❤️ Left) +$2`,
      overkillBonus > 0 ? 'text-amber-200' : 'text-rose-300',
      5000
    );
    showToast(
      overkillBonus > 0
        ? `⚡ ${overkillLabel} (+$${overkillBonus} Bonus)! Depleted 1 Boss HP (${remHp}/${state.bossMaxHp} ❤️ Left) — Winning piece calcified to Stone!`
        : `💥 Depleted 1 Boss HP (${remHp}/${state.bossMaxHp} ❤️ Left)! Your winning piece in Col ${stoneC + 1} turned into Petrified Stone — Battle Continues!`,
      overkillBonus > 0 ? '⚡' : '🪨',
      5200,
      overkillBonus > 0 ? 'border-amber-300/85 text-amber-100' : 'border-rose-400/80 text-rose-100'
    );
    setStatusBanner(true, `💥 Boss HP Depleted (${remHp}/${state.bossMaxHp} ❤️ Left)! Winning piece calcified to Stone...`);

    const bossHeartEpoch = state._matchSessionId || 0;
    setTimeout(() => {
      if ((state._matchSessionId || 0) !== bossHeartEpoch) return;
      state.board[stoneR][stoneC] = STONE;
      let extraLine = aiEngine.findWinningLine(state.board, PLAYER);
      while (extraLine) {
        const [er, ec] = extraLine[extraLine.length - 1];
        state.board[er][ec] = STONE;
        extraLine = aiEngine.findWinningLine(state.board, PLAYER);
      }

      sfx.playPetrifiedSeal();
      spawn3DShockwaveRing(stoneR, stoneC, 0xa8a29e, 2.4, 480);
      spawn3DParticleBurst(stoneR, stoneC, 0x78716c, 16, 0.12, 480, 'box');
      rebuildBoardMeshes();

      if (aiEngine.isBoardFull(state.board)) {
        handleDraw();
        return;
      }

      if (shouldAdvanceToAI) {
        triggerAITurn();
      } else {
        state.turn = PLAYER;
        state.busy = false;
        updateHUD();
        updateTelemetryBadges();
        setStatusBanner(true, `⚔️ Boss at ${state.bossHp}/${state.bossMaxHp} ❤️ • Continue Your Turn!`);
      }
    }, 850);
    return;
  }

  if (floorData.isBoss) {
    state.bossHp = 0;
    const clearedBossNum = Math.floor(state.floorIdx / 3) + 1;
    state.unlockedShopTier = Math.min(5, Math.max(state.unlockedShopTier || 1, clearedBossNum + 1));
    if (state.unlockedShopTier >= 3) {
      state.highTierCardsUnlocked = true;
    }
    if (typeof triggerCavernBossEnragePulse === 'function') {
      triggerCavernBossEnragePulse(1.35);
    }
    if (typeof updateCavernAesthetics === 'function') {
      updateCavernAesthetics();
    }
  }
  if (typeof recordFloorVictoryStat === 'function') {
    recordFloorVictoryStat(!!floorData.isBoss, !!(winCombo && winCombo.isOverkill), winLine);
  }
  const isFinalFloorWin = (state.floorIdx === TOTAL_FLOORS - 1) && !state.isEndless;
  state.intermissionStage = isFinalFloorWin
    ? 'none'
    : (floorData.isBoss ? (state.isEndless ? 'endless_boon' : 'boss_chest') : 'bazaar');
  state.runComplete = isFinalFloorWin;
  state.gameOver = true;
  sfx.playResultChime(true);
  triggerHaptic([40, 30, 70]);

  let philosopherBonus = 0;
  if (hasGambit('alkahest_vial')) {
    let stoneCount = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === STONE) stoneCount++;
      }
    }
    philosopherBonus = Math.max(2, stoneCount * 2);
    pulseGambitBadgeInHUD('alkahest_vial');
    spawnFloatingPop(`🧪 Alkahest Vial: +$${philosopherBonus} Gold!`, 'text-purple-300', 5000);
  }

  let relicClearBonus = 0;
  let effectiveOverkillBonus = overkillBonus;
  if (hasGambit('tin_lunchbox')) {
    relicClearBonus += 3;
    pulseGambitBadgeInHUD('tin_lunchbox');
    spawnFloatingPop('🍱 Tin Lunchbox: +$3 Gold!', 'text-amber-200', 4800);
  }
  if (hasGambit('blood_anvil_crest')) {
    if (effectiveOverkillBonus > 0) {
      effectiveOverkillBonus *= 2;
    } else {
      relicClearBonus += 2;
    }
    pulseGambitBadgeInHUD('blood_anvil_crest');
  }

  if (typeof resetParadoxRerollAllowance === 'function') {
    resetParadoxRerollAllowance();
  }

  const baseReward = floorData.isBoss ? 7 : 3;
  const speedBonus = Math.max(0, state.stability);
  const rawTotalEarned = baseReward + speedBonus + philosopherBonus + relicClearBonus + effectiveOverkillBonus;
  const gremlinTaxRate = Math.min(0.75, Math.max(0, state.activeGremlinBountyTax || 0));
  const gremlinTaxDeducted = gremlinTaxRate > 0 ? Math.max(1, Math.floor(rawTotalEarned * gremlinTaxRate)) : 0;
  const totalEarned = Math.max(1, rawTotalEarned - gremlinTaxDeducted);
  state.activeGremlinBountyTax = 0;
  state.gold += totalEarned;
  state.pendingVictoryPayout = { totalEarned, speedBonus, overkillBonus: effectiveOverkillBonus, overkillLabel, gremlinTaxDeducted };
  if (gremlinTaxDeducted > 0) {
    spawnFloatingPop(`👺 Gremlin Lien: -$${gremlinTaxDeducted} Gold!`, 'text-rose-300', 5000);
  }
  if (effectiveOverkillBonus > 0) {
    spawnFloatingPop(`⚡ ${overkillLabel} +$${effectiveOverkillBonus} Gold!`, 'text-amber-200', 5400);
    showToast(`⚡ ${overkillLabel} Awarded +$${effectiveOverkillBonus} Overkill Bonus Gold!`, '⚡', 5400, 'border-amber-300/85 text-amber-100');
  }
  updateHUD();

  setStatusBanner(
    true,
    overkillBonus > 0
      ? `⚡ ${overkillLabel} Floor ${floorData.floor} Cleared! Earned +$${totalEarned} Gold!`
      : `🎉 Floor ${floorData.floor} Cleared! Earned +$${totalEarned} Gold!`
  );

  const vicEpoch = state._matchSessionId || 0;
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== vicEpoch) return;
    if (isFinalFloorWin) {
      showGameOverModal(
        true,
        'Subterranean Ascension Mastered!',
        `You conquered all ${TOTAL_FLOORS} cavern floors, vanquished all 5 multi-phase Bosses across warped procedural topologies, and amassed $${state.gold} Gold!`
      );
      return;
    }

    if (floorData.isBoss) {
      if (state.isEndless && typeof openEndlessBoonModal === 'function') {
        openEndlessBoonModal(false);
      } else {
        openBossVictoryChest(floorData);
      }
    } else {
      openUndergroundBazaar(totalEarned, speedBonus);
    }
  }, 950);
}

function handleFloorDefeat(aiWinLine) {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) {
    const oppSeat = state.duelMode.activeSeat === 0 ? 1 : 0;
    handleDuelRoundVictory(oppSeat, aiWinLine);
    return;
  }
  if (typeof recordLastWinLineStat === 'function') {
    recordLastWinLineStat(aiWinLine);
  }
  if (typeof resetParadoxRerollAllowance === 'function') {
    resetParadoxRerollAllowance();
  }
  state.intermissionStage = 'none';
  state.runDefeated = true;
  state.gameOver = true;
  state.busy = true;
  highlightWinningLine(aiWinLine);
  sfx.playResultChime(false);
  triggerHaptic([80, 40, 100]);

  const floorData = getFloorConfig(state.floorIdx);
  setStatusBanner(false, `💀 Defeated by ${floorData.boss} on Floor ${floorData.floor}`);

  const defEpoch = state._matchSessionId || 0;
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== defEpoch) return;
    showGameOverModal(
      false,
      `Outmaneuvered on Floor ${floorData.floor}`,
      `${floorData.boss} connected 4 tokens across the ${state.currentTopology ? state.currentTopology.name : 'cavern board'}. Retry this floor or begin a fresh Ascension!`
    );
  }, 950);
}

function handleDraw() {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) {
    handleDuelRoundStalemate();
    return;
  }
  const floorData = getFloorConfig(state.floorIdx);
  if (floorData.isBoss && floorData.bossArchetype && floorData.bossArchetype.id === 'sovereign_tesseract') {
    state.board = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => (state.boardMask[r][c] ? EMPTY : VOID_CELL))
    );
    if (state.isCylinderPhase) {
      rebuildBoardMeshes();
      showToast('🪐 Cylinder Full! Ethereal grid flushed clean for final convergence!', '🪐', 4200);
      state.turn = PLAYER;
      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
      return;
    }
    saveCurrentTesseractBoardState();
    const intact = getIntactTesseractBoardIndices();
    if (intact.length <= 1) {
      rebuildBoardMeshes();
      showToast('🌌 Board Full! Final Planar Board flushed clean!', '🌌', 3800);
      state.turn = PLAYER;
      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
      return;
    }
    const nextIdx = getNextIntactTesseractBoardIndex(state.activeTesseractBoardIdx);
    triggerFinalBossBoardRotation(nextIdx, '🌌 Board Full! Tesseract flushed & rotated to next intact Parallel Board!', () => {
      state.turn = PLAYER;
      state.busy = false;
      updateHUD();
      updateTelemetryBadges();
    });
    return;
  }
  state.intermissionStage = 'none';
  state.runDefeated = true;
  state.gameOver = true;
  state.busy = true;
  sfx.playCurseBuzzer();
  setStatusBanner(false, '⚖️ Cavern Grid Stalemate — Board Full!');
  const drawEpoch = state._matchSessionId || 0;
  setTimeout(() => {
    if ((state._matchSessionId || 0) !== drawEpoch) return;
    showGameOverModal(
      false,
      'Subterranean Stalemate',
      'Every playable slot on this cavern topology has been filled without a Connect 4. Retry the floor to break the deadlock!'
    );
  }, 850);
}

// ============================================================================
// ASCENSION 1-10 FLOOR RULES, ENDLESS ABYSS AFFIXES & LOOP-SAFETY GUARDRAILS (v67)
// ============================================================================
function hasEndlessAffix(affixId) {
  if (!state || !state.isEndless) return false;
  const list = Array.isArray(state.activeAbyssalAffixes) && state.activeAbyssalAffixes.length > 0
    ? state.activeAbyssalAffixes
    : (Array.isArray(state.endlessAffixes) ? state.endlessAffixes : []);
  return list.includes(affixId);
}

function countRemainingWinningLines(board, wrapCols = false) {
  if (!Array.isArray(board) || board.length === 0) return 0;
  const cols = board[0].length || COLS;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  let count = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      for (let d = 0; d < dirs.length; d++) {
        const dr = dirs[d][0];
        const dc = dirs[d][1];
        let valid = true;
        for (let k = 0; k < 4; k++) {
          const nr = r + dr * k;
          let nc = c + dc * k;
          if (wrapCols) {
            nc = ((nc % cols) + cols) % cols;
          } else if (nc < 0 || nc >= cols) {
            valid = false;
            break;
          }
          if (nr < 0 || nr >= ROWS) {
            valid = false;
            break;
          }
          const cell = board[nr][nc];
          if (cell === VOID_CELL || cell === STONE || cell === AI) {
            valid = false;
            break;
          }
        }
        if (valid) count++;
      }
    }
  }
  return count;
}

function applyAscensionFloorStartRules(floorData) {
  const asc = typeof getAscensionLevel === 'function' ? getAscensionLevel() : 0;
  state.activeActAffix = null;
  state.consecutiveBonusTurns = 0;
  state._cascadeDepth = 0;
  state.arcaneStaticTriggeredThisTurn = false;
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) return;

  const rng = typeof gameRandom === 'function' ? gameRandom : Math.random;

  // Endless Affix: Gravity Tremor adds 1 symmetric Petrified Stone anchor
  if (hasEndlessAffix('gravity_tremor')) {
    const c = Math.floor(COLS / 2);
    const rr = aiEngine.getAvailableRow(state.board, c);
    if (rr !== -1) spawnTokenMesh(rr, c, STONE);
  }

  if (asc <= 0) return;

  // A1: Symmetric neutral Petrified Stone pair on Act 1-4 floors
  if (asc >= 1 && state.floorIdx < 12) {
    const mid = Math.floor(COLS / 2);
    const pairs = [];
    for (let c = 1; c < mid; c++) {
      const mirrorC = COLS - 1 - c;
      if (aiEngine.getAvailableRow(state.board, c) !== -1 && aiEngine.getAvailableRow(state.board, mirrorC) !== -1) {
        pairs.push([c, mirrorC]);
      }
    }
    if (pairs.length > 0) {
      const [cL, cR] = pairs[Math.floor(rng() * pairs.length)];
      const rL = aiEngine.getAvailableRow(state.board, cL);
      const rR = aiEngine.getAvailableRow(state.board, cR);
      if (rL !== -1) spawnTokenMesh(rL, cL, STONE);
      if (rR !== -1) spawnTokenMesh(rR, cR, STONE);
    }
  }

  // A2: Starter Dead Weight curse injected once on Floor 1
  if (asc >= 2 && state.floorIdx === 0 && !state._a2CurseInjected) {
    state._a2CurseInjected = true;
    if (typeof addCardToStockpile === 'function') addCardToStockpile('dead_weight');
    showToast('🪨 Ascension 2: A Dead Weight curse was shuffled into your starter deck!', '💀', 4500);
  }

  // A4: Pre-Boss Vanguards gain +1 extra Enchanted Slot hazard
  if (asc >= 4 && floorData && floorData.isPreBoss && state.enchantGrid) {
    const candidates = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.boardMask[r][c] && state.board[r][c] === EMPTY && state.enchantGrid[r][c] === ENCHANT_TYPES.NONE) {
          candidates.push([r, c]);
        }
      }
    }
    if (candidates.length > 0) {
      const [er, ec] = candidates[Math.floor(rng() * candidates.length)];
      const pool = [ENCHANT_TYPES.GILDED, ENCHANT_TYPES.SPICE, ENCHANT_TYPES.WEB, ENCHANT_TYPES.AMPLIFIER];
      state.enchantGrid[er][ec] = pool[Math.floor(rng() * pool.length)];
      rebuildEnchantmentRings();
    }
  }

  // A9: Persistent Act-scoped Affix
  if (asc >= 9) {
    const actIdx = Math.floor(state.floorIdx / 3) % 5;
    const actAffixes = ['spore_seep', 'tremor_tax', 'sentinel_vanguard', 'basalt_pillar', 'abyssal_veil'];
    const affix = actAffixes[actIdx];
    state.activeActAffix = affix;

    if (affix === 'spore_seep' && state.enchantGrid) {
      const open = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.boardMask[r][c] && state.board[r][c] === EMPTY && state.enchantGrid[r][c] === ENCHANT_TYPES.NONE) {
            open.push([r, c]);
          }
        }
      }
      if (open.length > 0) {
        const [sr, sc] = open[Math.floor(rng() * open.length)];
        state.enchantGrid[sr][sc] = ENCHANT_TYPES.CURSED_SPORE;
        rebuildEnchantmentRings();
      }
    } else if (affix === 'tremor_tax') {
      const stabFloor = (floorData && floorData.isEndlessFloor) ? 6 : 5;
      state.stability = Math.max(stabFloor, state.stability - 1);
    } else if (affix === 'sentinel_vanguard' || affix === 'abyssal_veil') {
      const safeCol = [1, COLS - 2, 2, COLS - 3].find((c) => c >= 0 && c < COLS && aiEngine.getAvailableRow(state.board, c) !== -1);
      if (safeCol !== undefined) {
        const rr = aiEngine.getAvailableRow(state.board, safeCol);
        state.board[rr][safeCol] = AI;
        const preWin = !!aiEngine.findWinningLine(state.board, AI);
        state.board[rr][safeCol] = EMPTY;
        if (!preWin) spawnTokenMesh(rr, safeCol, AI);
      }
    } else if (affix === 'basalt_pillar') {
      const centerCol = Math.floor(COLS / 2);
      const rr = aiEngine.getAvailableRow(state.board, centerCol);
      if (rr !== -1) spawnTokenMesh(rr, centerCol, STONE);
    }
  }
}

function applyA10CylinderVoidCells() {
  if ((typeof getAscensionLevel === 'function' ? getAscensionLevel() : 0) < 10) return;
  if (!state.isCylinderPhase || COLS !== CYLINDER_COLS) return;
  const lockedCells = [[2, 2], [2, 8]];
  lockedCells.forEach(([r, c]) => {
    state.boardMask[r][c] = false;
    state.board[r][c] = VOID_CELL;
    if (state.enchantGrid && state.enchantGrid[r]) {
      state.enchantGrid[r][c] = ENCHANT_TYPES.NONE;
    }
  });
  showToast('🌌 Ascension 10: Sovereign Tesseract locked 2 Void Cells into the Cylinder!', '🕳️', 5000);
}

function applyEndlessTurnEndAffixes() {
  if (!state.isEndless || state.gameOver) return;

  // 1. Tectonic Drift (every 4 turns): shift non-void tokens +1 column with stalemate guard
  if (hasEndlessAffix('tectonic_drift') && state.turnNumber > 0 && state.turnNumber % 4 === 0) {
    const prevBoard = state.board.map((row) => row.slice());
    const nextBoard = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => (state.boardMask[r][c] ? EMPTY : VOID_CELL))
    );
    const wrap = !!state.isCylinderPhase;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = prevBoard[r][c];
        if (val === EMPTY || val === VOID_CELL) continue;
        let targetC = c;
        for (let step = 1; step <= COLS; step++) {
          const candC = wrap ? ((c + step) % COLS) : (c + step);
          if (!wrap && candC >= COLS) break;
          if (state.boardMask[r][candC] && nextBoard[r][candC] === EMPTY) {
            targetC = candC;
            break;
          }
        }
        if (nextBoard[r][targetC] === EMPTY) {
          nextBoard[r][targetC] = val;
        } else {
          nextBoard[r][c] = val;
        }
      }
    }
    state.board = nextBoard;
    applyBoardGravity();
    if (countRemainingWinningLines(state.board, wrap) < 4) {
      state.board = prevBoard;
      showToast('🌋 Tectonic Drift stabilized (< 4 winning lines would remain)!', '🛡️', 4000);
    } else {
      rebuildBoardMeshes();
      triggerBoardShake(0.24);
      showToast(
        wrap ? '🌀 Tectonic Drift rotated Cylinder tokens +1 column!' : '🌋 Tectonic Drift shifted board tokens rightward!',
        '🌋',
        4200
      );
    }
  }

  // 2. Twin Crown (every 5 turns): non-lethal AI pressure drop toward center
  if (hasEndlessAffix('twin_crown') && state.turnNumber > 0 && state.turnNumber % 5 === 0) {
    const openCols = typeof getPlayableColumns === 'function' ? getPlayableColumns() : [];
    if (openCols.length > 0) {
      const center = Math.floor(COLS / 2);
      openCols.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
      let chosenCol = -1;
      for (const c of openCols) {
        const r = aiEngine.getAvailableRow(state.board, c);
        if (r === -1) continue;
        state.board[r][c] = AI;
        const causesInstantWin = !!aiEngine.findWinningLine(state.board, AI);
        state.board[r][c] = EMPTY;
        if (!causesInstantWin) {
          chosenCol = c;
          break;
        }
      }
      if (chosenCol !== -1) {
        const rr = aiEngine.getAvailableRow(state.board, chosenCol);
        spawnTokenMesh(rr, chosenCol, AI);
        showToast(`👑 Twin Crown dropped an AI pressure token in Col ${chosenCol + 1}!`, '👑', 4200);
      } else {
        const fallbackC = openCols[0];
        const rr = aiEngine.getAvailableRow(state.board, fallbackC);
        if (rr !== -1) {
          spawnTokenMesh(rr, fallbackC, STONE);
          showToast(`👑 Twin Crown dropped a Petrified Stone in Col ${fallbackC + 1}!`, '🪨', 4200);
        }
      }
    }
  }
}

function tryGrantPlayerBonusTurn(sourceLabel = 'Bonus Turn') {
  const cap = typeof MAX_CONSECUTIVE_BONUS_TURNS === 'number' ? MAX_CONSECUTIVE_BONUS_TURNS : 2;
  state.consecutiveBonusTurns = (state.consecutiveBonusTurns || 0) + 1;
  if (state.consecutiveBonusTurns > cap) {
    showToast(`⏳ ${sourceLabel} capped (${cap} consecutive bonus turns max)!`, '⏳', 4000);
    return false;
  }
  return true;
}

function runGuardedCascade(fn) {
  const cap = typeof MAX_CASCADE_DEPTH === 'number' ? MAX_CASCADE_DEPTH : 8;
  state._cascadeDepth = (state._cascadeDepth || 0) + 1;
  if (state._cascadeDepth > cap) {
    state._cascadeDepth--;
    return false;
  }
  try {
    fn();
    return true;
  } finally {
    state._cascadeDepth = Math.max(0, (state._cascadeDepth || 1) - 1);
  }
}
