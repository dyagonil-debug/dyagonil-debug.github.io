// ============================================================================
// SHAREABLE EMOJI RUN RECEIPTS, STATS TRACKER & CLIPBOARD CHALLENGE LINKS
// (js/ui/runReceipt.js — Zero-Backend Reddit / itch.io / Discord Sharing)
// ============================================================================

const PUBLIC_GAME_BASE_URL = 'https://dyagonil-debug.github.io/';

function createDefaultRunStats() {
  return {
    overkillsCount: 0,
    cardsCastTotal: 0,
    tokensShatteredTotal: 0,
    turnsTotal: 0,
    bossesCleared: 0,
    floorsCleared: 0,
    lastWinningLine: []
  };
}

function ensureRunStatsInitialized() {
  if (typeof state === 'undefined' || !state) return createDefaultRunStats();
  if (!state.runStats || typeof state.runStats !== 'object') {
    state.runStats = createDefaultRunStats();
  }
  return state.runStats;
}

function recordCardCastStat() {
  const s = ensureRunStatsInitialized();
  s.cardsCastTotal = (s.cardsCastTotal || 0) + 1;
}

function recordTokenShatterStat(count = 1) {
  const s = ensureRunStatsInitialized();
  s.tokensShatteredTotal = (s.tokensShatteredTotal || 0) + Math.max(0, Number(count) || 0);
}

function recordTurnCompletedStat() {
  const s = ensureRunStatsInitialized();
  s.turnsTotal = (s.turnsTotal || 0) + 1;
}

function recordFloorVictoryStat(isBoss = false, isOverkill = false, winLine = null) {
  const s = ensureRunStatsInitialized();
  s.floorsCleared = (s.floorsCleared || 0) + 1;
  if (isBoss) s.bossesCleared = (s.bossesCleared || 0) + 1;
  if (isOverkill) s.overkillsCount = (s.overkillsCount || 0) + 1;
  if (Array.isArray(winLine)) {
    s.lastWinningLine = winLine.map((pair) => [pair[0], pair[1]]);
  }
}

function recordLastWinLineStat(winLine = null) {
  const s = ensureRunStatsInitialized();
  if (Array.isArray(winLine)) {
    s.lastWinningLine = winLine.map((pair) => [pair[0], pair[1]]);
  } else {
    s.lastWinningLine = [];
  }
}

// ----------------------------------------------------------------------------
// 1. RIGHT-SIDE-UP EMOJI BOARD SNAPSHOT GENERATOR (ROW 5 TOP -> ROW 0 BOTTOM)
// ----------------------------------------------------------------------------
function renderEmojiBoardGrid(board = null, boardMask = null, winLine = null, options = {}) {
  const activeBoard = Array.isArray(board) && board.length > 0
    ? board
    : ((typeof state !== 'undefined' && state && Array.isArray(state.board)) ? state.board : []);
  if (!activeBoard.length) return '';

  const rows = activeBoard.length;
  const cols = Array.isArray(activeBoard[0]) ? activeBoard[0].length : 7;
  const mask = Array.isArray(boardMask) && boardMask.length === rows
    ? boardMask
    : ((typeof state !== 'undefined' && state && Array.isArray(state.boardMask)) ? state.boardMask : null);

  const winSet = new Set();
  const effWinLine = Array.isArray(winLine)
    ? winLine
    : ((typeof state !== 'undefined' && state && state.runStats && Array.isArray(state.runStats.lastWinningLine))
        ? state.runStats.lastWinningLine
        : []);
  effWinLine.forEach((cell) => {
    if (Array.isArray(cell) && cell.length >= 2) {
      winSet.add(`${cell[0]},${cell[1]}`);
    }
  });

  const isDuel = !!(options.isDuel || (typeof state !== 'undefined' && state && state.duelMode && state.duelMode.active));
  const activeSeat = isDuel && state && state.duelMode ? state.duelMode.activeSeat : 0;
  const isPlayerWin = !!options.isWin;

  const lines = [];
  // Row 0 is bottom of 3D board (START_Y), Row rows-1 is top
  for (let r = rows - 1; r >= 0; r--) {
    let rowStr = '';
    for (let c = 0; c < cols; c++) {
      const rawCell = activeBoard[r][c];
      const isVoid = rawCell === -1 || (mask && mask[r] && mask[r][c] === false);
      if (isVoid) {
        rowStr += '▫️';
        continue;
      }
      if (rawCell === 0) {
        rowStr += '⬛';
        continue;
      }
      if (rawCell === 3) {
        rowStr += '🪨';
        continue;
      }
      if (rawCell === 4) {
        if (!winSet.has(`${r},${c}`)) {
          rowStr += '🟣';
        } else if (isDuel) {
          const champIdx = (state && state.duelMode && state.duelMode.seats[1].wins > state.duelMode.seats[0].wins) ? 1 : 0;
          rowStr += champIdx === 1 ? '💠' : '🌟';
        } else {
          rowStr += isPlayerWin ? '🌟' : '💀';
        }
        continue;
      }

      // Resolve canonical visual team color (1 = Amber / Delver 1, 2 = Teal / AI or Delver 2)
      let visualTeam = rawCell;
      if (isDuel && activeSeat === 1) {
        visualTeam = rawCell === 1 ? 2 : (rawCell === 2 ? 1 : rawCell);
      }

      if (winSet.has(`${r},${c}`)) {
        if (isDuel) {
          rowStr += visualTeam === 1 ? '🌟' : '💠';
        } else {
          rowStr += isPlayerWin ? '🌟' : '💀';
        }
      } else {
        rowStr += visualTeam === 1 ? '🟡' : '🔵';
      }
    }
    lines.push(rowStr);
  }
  return lines.join('\n');
}

// ----------------------------------------------------------------------------
// 2. CHALLENGE LINK & FULL SHAREABLE RECEIPT TEXT BUILDER
// ----------------------------------------------------------------------------
function buildSeedChallengeUrl() {
  if (typeof state === 'undefined' || !state) return PUBLIC_GAME_BASE_URL;
  if (state.duelMode && state.duelMode.active) {
    const dSeed = encodeURIComponent(state.duelMode.duelSeed || state.seedCode || 'DUEL');
    return `${PUBLIC_GAME_BASE_URL}?duel=${dSeed}`;
  }
  const seed = encodeURIComponent(state.seedCode || 'SUBTERRANEAN');
  if (state.runMode === 'daily') {
    return `${PUBLIC_GAME_BASE_URL}?seed=${seed}`;
  }
  const vessel = encodeURIComponent(state.loadoutId || 'spelunker');
  const tier = encodeURIComponent(state.difficulty || 'MEDIUM');
  const asc = (state.difficulty === 'HARD' && (state.ascensionLevel || 0) > 0)
    ? `&asc=${Math.min(10, Math.floor(state.ascensionLevel))}`
    : '';
  return `${PUBLIC_GAME_BASE_URL}?seed=${seed}&vessel=${vessel}&tier=${tier}${asc}`;
}

function stripHtmlTags(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/<[^>]*>/g, '').trim();
}

function buildShareableRunReceipt(isWin = false) {
  if (typeof state === 'undefined' || !state) return '';

  // Case A: Draft Duel Mode Series Receipt
  if (state.duelMode && state.duelMode.active) {
    const dm = state.duelMode;
    const p1 = dm.seats[0];
    const p2 = dm.seats[1];
    const p1Vessel = (typeof LOADOUT_CATALOG !== 'undefined' && LOADOUT_CATALOG[p1.loadoutId])
      ? LOADOUT_CATALOG[p1.loadoutId].shortName || LOADOUT_CATALOG[p1.loadoutId].name
      : 'Delver 1';
    const p2Vessel = (typeof LOADOUT_CATALOG !== 'undefined' && LOADOUT_CATALOG[p2.loadoutId])
      ? LOADOUT_CATALOG[p2.loadoutId].shortName || LOADOUT_CATALOG[p2.loadoutId].name
      : 'Delver 2';
    const champIdx = p1.wins >= p2.wins ? 0 : 1;
    const champLabel = champIdx === 0 ? `🟡 P1 (${p1Vessel})` : `🔵 P2 (${p2Vessel})`;
    const grid = renderEmojiBoardGrid(state.board, state.boardMask, state.runStats ? state.runStats.lastWinningLine : [], {
      isDuel: true,
      isWin: true
    });
    const modeTag = dm.connectionMode === 'p2p' ? '📡 P2P Room Duel' : '🛋️ Local Draft Duel';

    return [
      `⚔️ CONNECT 4: SUBTERRANEAN ASCENSION`,
      `🏆 ${champLabel} WINS (${p1.wins}–${p2.wins}) • ${modeTag}`,
      `🟡 P1: ${p1Vessel} vs 🔵 P2: ${p2Vessel}`,
      `🌱 Duel Seed: ${dm.duelSeed || state.seedCode || 'DUEL'}`,
      grid,
      `▶ Play: ${PUBLIC_GAME_BASE_URL}`
    ].filter(Boolean).join('\n');
  }

  // Case B: Solo Ascension (Daily Descent, Custom Seed, or Standard Seeded Run)
  const stats = ensureRunStatsInitialized();
  const vesselObj = typeof getActiveLoadout === 'function' ? getActiveLoadout() : null;
  const vesselName = vesselObj ? (vesselObj.name || vesselObj.shortName || 'The Spelunker') : 'The Spelunker';
  const diffObj = typeof getActiveDifficulty === 'function' ? getActiveDifficulty() : null;
  const diffLabel = diffObj ? stripHtmlTags(diffObj.shortBadge || diffObj.name || state.difficulty) : state.difficulty;

  const rawFloor = Math.max(1, (state.floorIdx || 0) + 1);
  const inEndless = Boolean(state.isEndless || rawFloor > TOTAL_FLOORS);
  const cycleNum = inEndless ? Math.max(1, state.endlessCycle || Math.ceil((rawFloor - TOTAL_FLOORS) / 3)) : 0;
  const floorNum = inEndless ? rawFloor : Math.min(TOTAL_FLOORS, rawFloor);
  const ascLvl = (state.difficulty === 'HARD' && (state.ascensionLevel || 0) > 0)
    ? Math.min(10, Math.floor(state.ascensionLevel))
    : 0;

  const statusHeadline = inEndless
    ? (isWin
        ? `🌌 ENDLESS ABYSS CLEAR • ∞ FLOOR ${floorNum} (CYCLE ${cycleNum})`
        : `💀 FELL IN ENDLESS ABYSS • ∞ FLOOR ${floorNum} (CYCLE ${cycleNum})`)
    : (isWin
        ? `🏆 ASCENSION VICTORY (15/${TOTAL_FLOORS})`
        : `💀 FELL ON FLOOR ${floorNum}/${TOTAL_FLOORS}`);

  const isDaily = state.runMode === 'daily';
  const unrankedSuffix = (isDaily && state.dailyPracticeUnranked) ? ' [UNRANKED PRACTICE]' : '';
  const seedLine = isDaily
    ? `📅 DAILY DESCENT: ${state.dailyDateKey || (typeof getCurrentUtcDateKey === 'function' ? getCurrentUtcDateKey() : '')} (${state.seedCode})${unrankedSuffix}`
    : `🌱 SEED: ${state.seedCode || 'OBSD-0001'}`;

  const mutObjs = typeof getActiveMutatorObjects === 'function' ? getActiveMutatorObjects() : [];
  const mutLine = mutObjs.length > 0
    ? `🧬 Mutators: ${mutObjs.map((m) => `${m.icon} ${m.name}`).join(' + ')}`
    : '';

  const affixList = (inEndless && Array.isArray(state.activeAbyssalAffixes) && state.activeAbyssalAffixes.length > 0)
    ? state.activeAbyssalAffixes
    : [];
  const affixLine = affixList.length > 0
    ? `🌀 Affixes: ${affixList.map((id) => (typeof ABYSSAL_AFFIX_CATALOG !== 'undefined' && ABYSSAL_AFFIX_CATALOG[id]) ? `${ABYSSAL_AFFIX_CATALOG[id].icon} ${ABYSSAL_AFFIX_CATALOG[id].name}` : id).join(' + ')}`
    : '';

  const ascBadge = ascLvl > 0 ? ` • 🌋 A${ascLvl}` : '';
  const statsLine1 = `🕯️ ${vesselName} • ${diffLabel}${ascBadge}`;
  const bossText = inEndless ? `💀 Bosses: ${stats.bossesCleared || 0}` : `💀 Bosses: ${stats.bossesCleared || 0}/5`;
  const boonText = (inEndless && Array.isArray(state.endlessBoons) && state.endlessBoons.length > 0)
    ? ` • ✨ Boons: ${state.endlessBoons.length}`
    : '';
  const statsLine2 = `${bossText}${boonText} • ⚡ Overkills: ${stats.overkillsCount || 0} • 🪙 $${state.gold || 0}`;
  const statsLine3 = `🃏 Spells: ${stats.cardsCastTotal || 0} • 💥 Shattered: ${stats.tokensShatteredTotal || 0} • ⏳ Turns: ${(stats.turnsTotal || 0) + (state.turnNumber || 1)}`;

  const grid = renderEmojiBoardGrid(state.board, state.boardMask, stats.lastWinningLine, {
    isDuel: false,
    isWin
  });

  const shareUrl = buildSeedChallengeUrl();

  return [
    `⛏️ CONNECT 4: SUBTERRANEAN ASCENSION`,
    statusHeadline,
    seedLine,
    statsLine1,
    mutLine,
    affixLine,
    statsLine2,
    statsLine3,
    grid,
    `▶ Challenge Seed: ${shareUrl}`
  ].filter(Boolean).join('\n');
}

// ----------------------------------------------------------------------------
// 3. ROBUST CLIPBOARD HELPER (HTTPS + SANDBOX + LOCAL file:// FALLBACK)
// ----------------------------------------------------------------------------
async function copyTextToClipboard(text) {
  if (!text) return false;
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return !!ok;
  } catch (_) {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 4. GAMEOVER / VICTORY RECEIPT PANEL HYDRATION
// ----------------------------------------------------------------------------
function populateGameOverReceiptUI(isWin = false) {
  const panelEl = document.getElementById('gameover-receipt-panel');
  const preEl = document.getElementById('gameover-receipt-preview');
  const metaBadgeEl = document.getElementById('gameover-receipt-meta');
  const copyReceiptBtn = document.getElementById('copy-run-receipt-btn');
  const copySeedBtn = document.getElementById('copy-seed-link-btn');

  // Record Daily Descent outcome if in Daily mode
  if (
    typeof state !== 'undefined' &&
    state &&
    state.runMode === 'daily' &&
    !state.dailyPracticeUnranked &&
    !(state.duelMode && state.duelMode.active) &&
    typeof recordDailyDescentFinish === 'function'
  ) {
    const stats = ensureRunStatsInitialized();
    recordDailyDescentFinish({
      dateKey: state.dailyDateKey || getCurrentUtcDateKey(),
      isWin,
      floorReached: Math.min(TOTAL_FLOORS, (state.floorIdx || 0) + 1),
      gold: state.gold || 0,
      overkills: stats.overkillsCount || 0,
      turns: (stats.turnsTotal || 0) + (state.turnNumber || 1)
    });
    if (typeof syncTitleDailyBadgeUI === 'function') {
      syncTitleDailyBadgeUI();
    }
  }

  const receiptText = buildShareableRunReceipt(isWin);
  const challengeUrl = buildSeedChallengeUrl();

  if (preEl) {
    preEl.textContent = receiptText;
  }

  if (metaBadgeEl && typeof state !== 'undefined' && state) {
    if (state.duelMode && state.duelMode.active) {
      metaBadgeEl.textContent = `DUEL SEED: ${state.duelMode.duelSeed || state.seedCode}`;
    } else if (state.runMode === 'daily' && typeof getDailyStreakStats === 'function') {
      const st = getDailyStreakStats(state.dailyDateKey);
      metaBadgeEl.textContent = `🔥 STREAK: ${st.playStreak}D (${st.winStreak}W) • ${state.seedCode}`;
    } else {
      const ascMeta = (state.difficulty === 'HARD' && (state.ascensionLevel || 0) > 0) ? ` • 🌋 A${state.ascensionLevel}` : '';
      metaBadgeEl.textContent = `SEED: ${state.seedCode || 'RANDOM'}${ascMeta}`;
    }
  }

  if (panelEl) {
    panelEl.classList.remove('hidden');
  }
  const receiptBodyEl = document.getElementById('gameover-receipt-body');
  const receiptToggleEl = document.getElementById('gameover-receipt-toggle');
  const receiptChevEl = document.getElementById('gameover-receipt-chevron');
  if (receiptBodyEl) {
    receiptBodyEl.classList.add('hidden');
  }
  if (receiptToggleEl) {
    receiptToggleEl.setAttribute('aria-expanded', 'false');
    if (receiptChevEl) receiptChevEl.textContent = '▾';
    receiptToggleEl.onclick = () => {
      if (!receiptBodyEl) return;
      const nowHidden = receiptBodyEl.classList.toggle('hidden');
      receiptToggleEl.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
      if (receiptChevEl) receiptChevEl.textContent = nowHidden ? '▾' : '▴';
    };
  }

  if (copyReceiptBtn) {
    copyReceiptBtn.textContent = '📋 Copy Run Receipt';
    copyReceiptBtn.onclick = async () => {
      if (typeof sfx !== 'undefined' && sfx && typeof sfx.playCardChime === 'function') sfx.playCardChime();
      const ok = await copyTextToClipboard(receiptText);
      if (ok) {
        copyReceiptBtn.textContent = '✅ Receipt Copied!';
        if (typeof showToast === 'function') {
          showToast('📋 Shareable Run Receipt copied! Ready to paste on Reddit or itch.io.', '📋', 3400);
        }
        setTimeout(() => {
          copyReceiptBtn.textContent = '📋 Copy Run Receipt';
        }, 2400);
      } else if (typeof showToast === 'function') {
        showToast('Select the receipt box above to copy manually.', '📋', 3000);
      }
    };
  }

  if (copySeedBtn) {
    const rawCode = (typeof state !== 'undefined' && state)
      ? ((state.duelMode && state.duelMode.active) ? state.duelMode.duelSeed : state.seedCode)
      : '';
    copySeedBtn.textContent = '🔗 Copy Seed Link';
    copySeedBtn.onclick = async () => {
      if (typeof sfx !== 'undefined' && sfx && typeof sfx.playHoverTick === 'function') sfx.playHoverTick();
      const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
      const payload = isFileProto ? (rawCode || challengeUrl) : challengeUrl;
      const ok = await copyTextToClipboard(payload);
      if (ok) {
        copySeedBtn.textContent = isFileProto ? `✅ Copied ${rawCode}!` : '✅ Link Copied!';
        if (typeof showToast === 'function') {
          showToast(
            isFileProto
              ? `🌱 Seed Code "${rawCode}" copied to clipboard!`
              : '🔗 Direct Seed Challenge URL copied to clipboard!',
            '🌱',
            3200
          );
        }
        setTimeout(() => {
          copySeedBtn.textContent = '🔗 Copy Seed Link';
        }, 2400);
      }
    };
  }
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    PUBLIC_GAME_BASE_URL,
    createDefaultRunStats,
    ensureRunStatsInitialized,
    recordCardCastStat,
    recordTokenShatterStat,
    recordTurnCompletedStat,
    recordFloorVictoryStat,
    recordLastWinLineStat,
    renderEmojiBoardGrid,
    buildSeedChallengeUrl,
    buildShareableRunReceipt,
    copyTextToClipboard,
    populateGameOverReceiptUI
  });
}
