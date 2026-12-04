// ============================================================================
// HUD RENDERING, AI TELEMETRY BADGES & ACTION INSPECTOR (js/ui/hud.js)
// ============================================================================

const telemetryLayer = document.getElementById('telemetry-layer');
const colBadges = [];
const colWarnEls = [];
const colScoreEls = [];
const colNumEls = [];

const TOTAL_HUD_BADGE_COLS = typeof MAX_COLS !== 'undefined' ? MAX_COLS : 12;
for (let c = 0; c < TOTAL_HUD_BADGE_COLS; c++) {
  const badge = document.createElement('div');
  badge.className = 'telemetry-tag flex flex-col items-center';
  if (c >= COLS) badge.style.display = 'none';
  badge.innerHTML = `
    <div id="col-warn-${c}" class="hidden text-[10px] font-mono-code font-bold text-rose-300 bg-rose-950/90 border border-rose-400/50 px-1 rounded mb-0.5 animate-bounce">⚠️FLIP</div>
    <span id="col-score-${c}" class="px-1.5 py-0.5 rounded-md text-[9px] font-mono-code font-bold bg-stone-950/90 text-slate-300 border border-white/15">0</span>
    <span id="col-num-${c}" class="text-[10px] font-mono-code font-bold text-amber-400/75 mt-0.5">${c + 1}</span>
  `;
  telemetryLayer.appendChild(badge);
  colBadges.push(badge);
  colWarnEls.push(badge.querySelector(`#col-warn-${c}`));
  colScoreEls.push(badge.querySelector(`#col-score-${c}`));
  colNumEls.push(badge.querySelector(`#col-num-${c}`));
}

const DALI_DISCOUNTED_CARDS = new Set([
  'inversion',
  'lodestone',
  'transmute',
  'hydraulic_piston',
  'abyssal_upheaval',
  'fool_magnet',
  'grappling_hook',
  'centrifuge_drum',
  'mirror_shard',
  'astral_compass',
  'chronos_rewind',
  'void_singularity'
]);

const BOARD_WIDE_CARDS = new Set([
  'abyssal_upheaval',
  'sinkhole_chute',
  'leech_lancet',
  'basilisk_gaze',
  'bat_whistle',
  'seismic_tambourine',
  'vampiric_siphon',
  'chronos_rewind',
  'philosopher_stone'
]);

function getEffectiveCardCost(cardId) {
  const card = CARD_CATALOG[cardId];
  if (!card) return 0;
  if (hasGambit('dali_clock') && DALI_DISCOUNTED_CARDS.has(cardId) && !state.daliDiscountUsedThisTurn) {
    return Math.max(0, card.cost - 1);
  }
  return card.cost;
}

function updateTelemetryBadges(precomputedAnalysis = null) {
  const floorData = getFloorConfig(state.floorIdx);
  const hasDali = hasGambit('dali_clock');
  const showScores = (hasDali && !state.telemetryMutedByUser) || !!state.showTelemetry;
  const analysis = showScores
    ? (precomputedAnalysis || aiEngine.getTelemetryAnalysis(
        state.board,
        floorData.depth,
        state.enchantGrid,
        (asyncRes, asyncSig) => {
          if (state.gameOver) return;
          const curFloor = getFloorConfig(state.floorIdx);
          const curSig = aiEngine.getTelemetrySignature(state.board, curFloor.depth, state.enchantGrid);
          if (curSig === asyncSig) {
            updateTelemetryBadges(asyncRes);
          }
        }
      ))
    : null;

  const teleBtn = document.getElementById('telemetry-btn');
  if (teleBtn) {
    teleBtn.classList.toggle('hidden', !hasDali && !state.showTelemetry);
  }

  const evalBadge = document.getElementById('eval-summary-badge');
  if (!showScores || !analysis) {
    evalBadge.textContent = state.isEndless ? `∞C${state.endlessCycle || 1}` : `ACT ${Math.floor(state.floorIdx / 3) + 1}`;
    evalBadge.className = 'text-[8px] font-mono-code text-amber-200/90 leading-none mt-0.5';
  } else {
    const norm = Math.max(-99, Math.min(99, Math.round(analysis.bestScore / 15)));
    if (analysis.bestScore > 50000) {
      evalBadge.textContent = 'AI WIN';
      evalBadge.className = 'text-[8px] font-mono-code text-rose-400 font-bold leading-none mt-0.5';
    } else if (analysis.bestScore < -50000) {
      evalBadge.textContent = 'WIN!';
      evalBadge.className = 'text-[8px] font-mono-code text-amber-300 font-bold leading-none mt-0.5';
    } else {
      const sign = norm > 0 ? '+' : '';
      evalBadge.textContent = `${sign}${norm}`;
      evalBadge.className = 'text-[8px] font-mono-code text-teal-300 leading-none mt-0.5';
    }
  }
  const archId = floorData.isBoss && floorData.bossArchetype ? floorData.bossArchetype.id : null;
  const isMarkedColBoss = archId === 'chronos_dali' || archId === 'abyssal_lodestone';

  for (let c = 0; c < colBadges.length; c++) {
    if (c >= COLS) {
      if (colBadges[c]) colBadges[c].style.display = 'none';
      continue;
    }
    const scoreEl = colScoreEls[c];
    const warnEl = colWarnEls[c];

    if (warnEl) {
      const showWarn = isMarkedColBoss && c === state.bossMarkedCol;
      warnEl.classList.toggle('hidden', !showWarn);
      if (showWarn) {
        warnEl.textContent = archId === 'abyssal_lodestone' ? '🧲PULL' : '⚠️FLIP';
      }
    }

    if (!scoreEl) continue;
    if (!showScores || !analysis) {
      scoreEl.style.display = 'none';
      continue;
    }
    const s = analysis.colScores[c];
    scoreEl.style.display = 'inline-block';

    if (s === null) {
      scoreEl.textContent = 'FULL';
      scoreEl.className = 'px-1.5 py-0.5 rounded-md text-[9px] font-mono-code bg-stone-900/80 text-stone-500 border border-white/5';
    } else if (s > 50000) {
      scoreEl.textContent = 'WIN';
      scoreEl.className = 'px-1.5 py-0.5 rounded-md text-[9px] font-mono-code font-bold bg-rose-950/90 text-rose-300 border border-rose-500/50';
    } else if (s < -50000) {
      scoreEl.textContent = 'RISK';
      scoreEl.className = 'px-1.5 py-0.5 rounded-md text-[9px] font-mono-code font-bold bg-amber-950/90 text-amber-300 border border-amber-500/50';
    } else {
      const val = Math.round(s / 15);
      const sign = val > 0 ? '+' : '';
      const isBest = c === analysis.bestCol;
      scoreEl.textContent = `${sign}${val}`;
      scoreEl.className = isBest
        ? 'px-1.5 py-0.5 rounded-md text-[9px] font-mono-code font-bold bg-teal-950/95 text-teal-300 border border-teal-400'
        : 'px-1.5 py-0.5 rounded-md text-[9px] font-mono-code font-bold bg-stone-950/90 text-slate-300 border border-white/15';
    }
  }
}

let _hudPipSig = '';
let _hudGambitSig = '';
let _hudPouchSig = '';
let _hudHandSig = '';
let _hudSimpSig = null;
let _hudAscSig = '';
let _hudAffixSig = '';

function updateHUD() {
  const inDuel = typeof isDuelModeActive === 'function' && isDuelModeActive();
  const simpNow = typeof isSimplifiedView === 'function' ? isSimplifiedView() : true;
  if (_hudSimpSig !== simpNow) {
    _hudSimpSig = simpNow;
    _hudHandSig = '';
  }
  const floorData = getFloorConfig(state.floorIdx);
  const floorBadge = document.getElementById('floor-num-badge');
  if (inDuel) {
    const dm = state.duelMode;
    floorBadge.textContent = `⚔️R${dm.roundNumber}`;
    const p1V = LOADOUT_CATALOG[dm.seats[0].loadoutId];
    const p2V = LOADOUT_CATALOG[dm.seats[1].loadoutId];
    document.getElementById('boss-name-label').textContent =
      `🟡 ${p1V ? p1V.shortName : 'P1'} (${dm.seats[0].wins}) vs (${dm.seats[1].wins}) ${p2V ? p2V.shortName : 'P2'} 🔵`;
  } else {
    floorBadge.textContent = floorData.isBoss
      ? `💀${floorData.floor}`
      : (floorData.isPreBoss ? `⚔️${floorData.floor}` : `F${floorData.floor}`);
    document.getElementById('boss-name-label').textContent = floorData.boss;
  }

  const hpStrip = document.getElementById('boss-hp-strip');
  if (hpStrip) {
    if (!inDuel && floorData.isBoss) {
      hpStrip.classList.remove('hidden');
      hpStrip.classList.add('inline-flex');
      let heartsHtml = '';
      for (let h = 0; h < state.bossMaxHp; h++) {
        const isAlive = h < state.bossHp;
        heartsHtml += `<span class="text-[10px] leading-none transition-transform duration-300 ${
          isAlive ? 'scale-100 drop-shadow-[0_0_4px_#f43f5e]' : 'opacity-40 scale-90 grayscale'
        }">${isAlive ? '❤️' : '🖤'}</span>`;
      }
      heartsHtml += `<span class="text-[9px] font-mono-code font-bold text-rose-200 ml-0.5">${state.bossHp}/${state.bossMaxHp}</span>`;
      hpStrip.innerHTML = heartsHtml;
    } else {
      hpStrip.classList.add('hidden');
      hpStrip.classList.remove('inline-flex');
    }
  }

  const topoEl = document.getElementById('topology-badge');
  if (topoEl && state.currentTopology) {
    topoEl.textContent = `${state.currentTopology.icon} ${state.currentTopology.name}`;
    topoEl.className = state.currentTopology.isProcedural
      ? 'text-[9px] font-mono-code text-amber-300 font-semibold truncate'
      : 'text-[9px] font-mono-code text-slate-400 truncate';
  }

  const crestEl = document.getElementById('hud-boss-crest');
  if (crestEl) {
    const bossArch = floorData && floorData.isBoss ? floorData.bossArchetype : null;
    const bossIconHtml = (bossArch && bossArch.icon)
      ? bossArch.icon
      : ((typeof renderC4IconHTML === 'function')
          ? renderC4IconHTML('bosses', 'sentinel', 'c4-item-icon', 'Sentinel')
          : '<img class="c4-item-icon" src="./assets/icons/bosses/sentinel.svg" alt="">');
    if (crestEl._lastCrestHtml !== bossIconHtml) {
      crestEl._lastCrestHtml = bossIconHtml;
      crestEl.innerHTML = bossIconHtml;
    }
  }

  const teleEl = document.getElementById('boss-telegraph-badge');
  if (inDuel) {
    const dm = state.duelMode;
    const actSeat = dm.seats[dm.activeSeat];
    const vObj = LOADOUT_CATALOG[actSeat.loadoutId];
    teleEl.textContent = `${actSeat.shortLabel} (${vObj ? vObj.shortName : 'Delver'}) Active • Best-of-3 Draft Duel`;
    teleEl.className = dm.activeSeat === 0
      ? 'text-[10px] font-mono-code text-amber-300 font-bold truncate'
      : 'text-[10px] font-mono-code text-teal-300 font-bold truncate';
  } else if (!floorData.isBoss) {
    teleEl.textContent = floorData.isPreBoss
      ? `Pre-Boss Vanguard (D${floorData.depth}) • Warped Grid`
      : `Sentinel (Depth ${floorData.depth}) • Classic 7x6 Grid`;
    teleEl.className = floorData.isPreBoss
      ? 'text-[10px] font-mono-code text-amber-300 truncate'
      : 'text-[10px] font-mono-code text-teal-300 truncate';
  } else {
    const arch = floorData.bossArchetype;
    const interval = getEffectiveBossInterval(arch);
    const rem = interval - ((state.turnNumber - 1) % interval);
    const remLabel = rem === 1 ? 'NEXT!' : `in ${rem}T`;
    if (arch.id === 'chronos_dali') {
      teleEl.textContent = `⚡ Inverts Col ${state.bossMarkedCol + 1} (${remLabel})`;
    } else if (arch.id === 'abyssal_lodestone') {
      teleEl.textContent = `🧲 Pulls into Col ${state.bossMarkedCol + 1} (${remLabel}) • Flush at 2/4❤️`;
    } else if (arch.id === 'sovereign_tesseract') {
      if (state.isCylinderPhase) {
        teleEl.textContent = `🪐 12-Col Ethereal Cylinder (Edgeless) • 2x Collapse at ≤0 Stab!`;
      } else {
        const intactCount = Array.isArray(state.tesseractBoards)
          ? state.tesseractBoards.filter((b) => b && !b.isShattered).length
          : 4;
        if (intactCount <= 1) {
          teleEl.textContent = `🌌 Final Planar Board (1/4 Intact) • Dimensional Upheaval!`;
        } else {
          const bNum = (state.activeTesseractBoardIdx || 0) + 1;
          teleEl.textContent = `🌌 Board ${bNum}/4 (${intactCount} Intact) • Rotates (${remLabel})`;
        }
      }
    } else {
      teleEl.textContent = `⚡ ${arch.shortTelegraph} (${remLabel})`;
    }
    teleEl.className = 'text-[10px] font-mono-code text-rose-300 font-bold truncate animate-pulse';
  }

  const pipBar = document.getElementById('floor-pip-bar');
  if (pipBar) {
    const nextPipSig = inDuel
      ? `duel:${state.duelMode.roundNumber}`
      : (state.isEndless ? `endless:${state.floorIdx}:${state.endlessCycle}` : `solo:${state.floorIdx}:${TOTAL_FLOORS}`);
    if (_hudPipSig !== nextPipSig) {
      _hudPipSig = nextPipSig;
      pipBar.innerHTML = '';
      if (inDuel) {
        const dm = state.duelMode;
        for (let r = 1; r <= 3; r++) {
          const pip = document.createElement('span');
          const isCur = r === dm.roundNumber;
          pip.className = `px-2 py-0.5 rounded text-[9px] font-mono-code font-bold shrink-0 ${
            isCur
              ? 'bg-amber-400 text-stone-950'
              : (r < dm.roundNumber ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30' : 'bg-stone-900/70 text-slate-400 border border-white/10')
          }`;
          pip.textContent = `⚔️ Round ${r}`;
          pipBar.appendChild(pip);
        }
      } else {
        const startIdx = state.isEndless ? TOTAL_FLOORS + (Math.max(1, state.endlessCycle || 1) - 1) * 3 : 0;
        const endIdx = state.isEndless ? startIdx + 3 : TOTAL_FLOORS;
        for (let i = startIdx; i < endIdx; i++) {
          const isBoss = isBossFloorIndex(i, state.isEndless);
          const isCurrent = i === state.floorIdx;
          const isCleared = i < state.floorIdx;
          const pip = document.createElement('span');
          pip.className = `px-1.5 py-0.5 rounded text-[9px] font-mono-code font-bold shrink-0 transition ${
            isCurrent
              ? (isBoss ? 'bg-rose-500 text-white shadow-[0_0_8px_#f43f5e]' : (state.isEndless ? 'bg-fuchsia-400 text-stone-950' : 'bg-amber-400 text-stone-950'))
              : isCleared
                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                : isBoss
                  ? 'bg-rose-950/60 text-rose-300 border border-rose-500/30'
                  : 'bg-stone-900/70 text-slate-500 border border-white/5'
          }`;
          pip.textContent = state.isEndless ? (isBoss ? `💀∞${i + 1}` : `∞${i + 1}`) : (isBoss ? `💀F${i + 1}` : `F${i + 1}`);
          pipBar.appendChild(pip);
        }
      }
    }
  }

  const mileBtn = document.getElementById('milestone-info-btn');
  if (mileBtn) {
    if (inDuel) {
      mileBtn.textContent = `🌱 ${state.duelMode.duelSeed}`;
    } else if (state.runMode === 'daily') {
      const mutIcons = typeof getActiveMutatorObjects === 'function'
        ? getActiveMutatorObjects().map((m) => m.icon).join('')
        : '';
      mileBtn.textContent = `📅 Daily ${mutIcons} • ${state.seedCode}`;
    } else if (state.runMode === 'seeded') {
      mileBtn.textContent = `🌱 Seed: ${state.seedCode}`;
    } else if (state.floorIdx < 3) {
      mileBtn.textContent = `🌱 ${state.seedCode} • F3 Boss`;
    } else if (state.floorIdx < 6) {
      mileBtn.textContent = `🌱 ${state.seedCode} • F6 Boss`;
    } else if (state.floorIdx < 9) {
      mileBtn.textContent = `🌱 ${state.seedCode} • F9 Boss`;
    } else if (state.floorIdx < 12) {
      mileBtn.textContent = `🌱 ${state.seedCode} • F12 Boss`;
    } else {
      mileBtn.textContent = `🌱 ${state.seedCode} • F15 Boss`;
    }
  }
  if (mileBtn && !inDuel && state.isEndless) {
    const nextBoss = TOTAL_FLOORS + Math.max(1, state.endlessCycle || 1) * 3;
    mileBtn.textContent = `🌌 C${state.endlessCycle || 1} • Boss ∞F${nextBoss}`;
  }

  const ascLvl = (!inDuel && state.difficulty === 'HARD') ? (state.ascensionLevel || 0) : 0;
  const nextAscSig = `${inDuel ? 1 : 0}|${ascLvl}|${state.isEndless ? (state.endlessCycle || 1) : 0}`;
  if (_hudAscSig !== nextAscSig) {
    _hudAscSig = nextAscSig;
    const ascEl = document.getElementById('ascension-hud-badge');
    if (ascEl) {
      ascEl.classList.toggle('hidden', ascLvl <= 0);
      if (ascLvl > 0) ascEl.textContent = `🌋 A${ascLvl}`;
    }
    const cycEl = document.getElementById('endless-cycle-badge');
    if (cycEl) {
      cycEl.classList.toggle('hidden', inDuel || !state.isEndless);
      if (!inDuel && state.isEndless) cycEl.textContent = `∞C${state.endlessCycle || 1}`;
    }
  }

  const affixStrip = document.getElementById('abyssal-affix-strip');
  const affixes = (!inDuel && state.isEndless && Array.isArray(state.activeAbyssalAffixes))
    ? state.activeAbyssalAffixes
    : [];
  const nextAffixSig = `${state.isEndless ? 1 : 0}|${affixes.join(',')}`;
  if (affixStrip && _hudAffixSig !== nextAffixSig) {
    _hudAffixSig = nextAffixSig;
    affixStrip.classList.toggle('hidden', affixes.length === 0);
    if (affixes.length > 0) {
      const esc = typeof escapeHtmlEntities === 'function' ? escapeHtmlEntities : (v) => String(v || '');
      affixStrip.innerHTML = `<span class="text-[9px] font-mono-code font-bold text-fuchsia-300 shrink-0">🌀 ABYSS:</span>` +
        affixes.map((id) => {
          const a = (typeof ABYSSAL_AFFIX_CATALOG !== 'undefined' && ABYSSAL_AFFIX_CATALOG[id]) || { icon: '🌀', name: id, desc: '' };
          return `<span class="px-1.5 py-0.5 rounded-md bg-fuchsia-950/75 border border-fuchsia-400/40 text-[9px] font-mono-code text-fuchsia-100 shrink-0" title="${esc(a.desc || a.name)}">${a.icon} ${esc(a.name)}</span>`;
        }).join('');
    } else {
      affixStrip.innerHTML = '';
    }
  }

  if (typeof updateDifficultyUI === 'function' && inDuel) {
    updateDifficultyUI();
  }

  document.getElementById('gold-badge').textContent = `$${state.gold}`;
  const stabEl = document.getElementById('stability-badge');
  stabEl.textContent = state.stability;
  stabEl.className = state.stability <= 4
    ? 'font-mono-code font-bold text-xs md:text-sm text-rose-400 animate-pulse'
    : 'font-mono-code font-bold text-xs md:text-sm text-orange-300';

  document.getElementById('mana-current').textContent = state.mana;
  document.getElementById('mana-max').textContent = state.maxMana;
  document.getElementById('draw-count').textContent = state.drawPile.length;

  const gambitStrip = document.getElementById('gambit-strip');
  const nextGambitSig = `${state.voidFlamePurged ? 1 : 0}|${state.maxGambitSlots}|${state.catNineLivesUsed ? 1 : 0}|${state.gambits.join(',')}`;
  if (gambitStrip && _hudGambitSig !== nextGambitSig) {
    _hudGambitSig = nextGambitSig;
    gambitStrip.innerHTML = '';
    if (state.voidFlamePurged) {
      const burnedRelics = document.createElement('span');
      burnedRelics.className = 'text-[10px] font-mono-code text-purple-300/90 px-2 py-0.5 rounded-lg bg-purple-950/50 border border-purple-500/30';
      burnedRelics.textContent = '🔥 Relics Consumed by Void Flame';
      gambitStrip.appendChild(burnedRelics);
    } else {
      if (state.gambits.length === 0) {
        const hint = document.createElement('span');
        hint.className = 'text-[10px] font-mono-code text-slate-400 mr-1';
        hint.textContent = `Gambits (0/${state.maxGambitSlots}):`;
        gambitStrip.appendChild(hint);
      }
      const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const collapseRelics = isNarrowMobile && state.gambits.length > 4;
      const visibleGambits = collapseRelics ? state.gambits.slice(0, 3) : state.gambits;
      visibleGambits.forEach((gId) => {
        const g = GAMBIT_CATALOG[gId];
        if (!g) return;
        const spentCat = (gId === 'obsidian_cat' && state.catNineLivesUsed);
        const btn = document.createElement('button');
        btn.setAttribute('data-gambit-id', gId);
        btn.title = g.name;
        btn.setAttribute('aria-label', g.name);
        btn.className = `gambit-relic-pill c4-medallion-socket shrink-0 active:translate-y-[2px] ${
          spentCat ? 'opacity-45' : ''
        }`;
        btn.innerHTML = `${g.icon}`;
        btn.addEventListener('click', () => openGambitSheet(gId));
        gambitStrip.appendChild(btn);
      });
      if (collapseRelics) {
        const moreBtn = document.createElement('button');
        moreBtn.id = 'relic-overflow-btn';
        moreBtn.type = 'button';
        moreBtn.className = 'px-2.5 py-1 border border-amber-400/60 bg-amber-950/80 text-amber-200 text-xs font-mono-code font-bold shrink-0';
        moreBtn.textContent = `+${state.gambits.length - 3} Relics`;
        moreBtn.addEventListener('click', () => {
          if (typeof openRelicDrawerSheet === 'function') openRelicDrawerSheet();
        });
        gambitStrip.appendChild(moreBtn);
      }

      for (let i = state.gambits.length; i < 5; i++) {
        const isUnlocked = i < state.maxGambitSlots;
        const slot = document.createElement('div');
        slot.className = isUnlocked
          ? 'w-6 h-6 md:w-7 md:h-7 rounded-lg border border-dashed border-amber-400/30 flex items-center justify-center text-[9px] text-amber-300/60 shrink-0'
          : 'w-6 h-6 md:w-7 md:h-7 rounded-lg border border-white/5 bg-stone-950/60 flex items-center justify-center text-[9px] text-slate-700 shrink-0';
        slot.textContent = isUnlocked ? '+' : '🔒';
        slot.title = isUnlocked ? 'Unlocked Gambit Slot' : 'Locked Gambit Slot (Defeat Bosses or Upgrade in Bazaar)';
        gambitStrip.appendChild(slot);
      }
    }
  }

  const pouchEl = document.getElementById('reserve-pouch-container');
  const selectedReserveType = state.selectedReserveIdx !== null ? state.reservePouch[state.selectedReserveIdx] : '';
  const nextPouchSig = `${state.voidFlamePurged ? 1 : 0}|${state.reservePouchUnlocked ? 1 : 0}|${selectedReserveType}|${state.reservePouch.join(',')}`;
  if (pouchEl && _hudPouchSig !== nextPouchSig) {
    _hudPouchSig = nextPouchSig;
    pouchEl.innerHTML = '';
    if (state.voidFlamePurged) {
      pouchEl.innerHTML = `<span class="text-[10px] font-mono-code text-purple-300/90 px-2 py-0.5 rounded-lg bg-purple-950/50 border border-purple-500/30">🔥 Reserves Consumed by Void Flame</span>`;
    } else if (!state.reservePouchUnlocked && state.reservePouch.length === 0) {
      pouchEl.innerHTML = `<span class="text-[10px] font-mono-code text-slate-500 px-1">🔒 Pouch unlocks Floor 3 Boss</span>`;
    } else if (state.reservePouch.length === 0) {
      pouchEl.innerHTML = `<span class="text-[10px] font-mono-code text-slate-400 px-1">Pouch Ready (0 Tokens)</span>`;
    } else {
      const groupedTokens = new Map();
      state.reservePouch.forEach((rId, idx) => {
        if (!RESERVE_CATALOG[rId]) return;
        if (!groupedTokens.has(rId)) {
          groupedTokens.set(rId, { rId, firstIdx: idx, count: 1 });
        } else {
          groupedTokens.get(rId).count += 1;
        }
      });

      groupedTokens.forEach(({ rId, firstIdx, count }) => {
        const tok = RESERVE_CATALOG[rId];
        const isSel = selectedReserveType === rId;
        const pill = document.createElement('button');
        pill.setAttribute('data-reserve-id', rId);
        pill.title = `${tok.name} (×${count})`;
        pill.setAttribute('aria-label', tok.name);
        pill.className = `reserve-token-pill c4-medallion-socket shrink-0 active:translate-y-[2px] ${
          isSel ? 'token-selected ring-2 ring-teal-300' : ''
        }`;
        const countBadgeHtml = count > 1
          ? `<span class="c4-socket-count">×${count}</span>`
          : '';
        pill.innerHTML = `${tok.icon}${countBadgeHtml}`;
        pill.addEventListener('click', () => {
          if (state.turn !== PLAYER || state.busy) return;
          if (typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer()) return;
          toggleSelectReserveToken(firstIdx);
        });
        pouchEl.appendChild(pill);
      });
    }
  }

  const handContainer = document.getElementById('hand-container');
  const totalTokensOnBoard = countTokensInPlay(state.board);
  const peerLocked = typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer();
  const nextHandSig = `${state.voidFlamePurged ? 1 : 0}|${state.drawPile.length}|${state.maxMana}|${state.mana}|${state.turn}|${state.busy ? 1 : 0}|${peerLocked ? 1 : 0}|${state.daliDiscountUsedThisTurn ? 1 : 0}|${hasGambit('dali_clock') ? 1 : 0}|${totalTokensOnBoard >= 3 ? 1 : totalTokensOnBoard}|${state.selectedCardIdx ?? -1}|${state.hand.join(',')}`;

  if (handContainer && _hudHandSig !== nextHandSig) {
    _hudHandSig = nextHandSig;
    handContainer.innerHTML = '';

    if (state.hand.length === 0) {
      const emptyMsg = document.createElement('div');
      if (state.voidFlamePurged) {
        emptyMsg.className = 'w-full flex items-center justify-center text-[10px] font-mono-code text-purple-300 py-3 px-2 border border-dashed border-purple-500/40 bg-purple-950/30 rounded-xl';
        emptyMsg.textContent = state.drawPile.length > 0
          ? `🔥 Hand Scattered by Void Flame • ${state.drawPile.length} card(s) ready to draw (Max Mana: ${state.maxMana})`
          : '🔥 Void Flame Active • All Arcane Cards Expended!';
      } else {
        emptyMsg.className = 'w-full flex items-center justify-center text-[10px] font-mono-code text-slate-400 py-3 px-2 border border-dashed border-white/10 rounded-xl';
        emptyMsg.textContent = state.drawPile.length > 0
          ? `Hand Empty • ${state.drawPile.length} consumable card(s) left in floor deck (Max Hand: ${typeof getEffectiveHandSize === 'function' ? getEffectiveHandSize() : state.handSize})`
          : 'All stockpiled consumable cards expended • Buy more in the Underground Bazaar!';
      }
      handContainer.appendChild(emptyMsg);
    } else {
      state.hand.forEach((cardId, idx) => {
        const c = CARD_CATALOG[cardId];
        if (!c) return;
        const effCost = getEffectiveCardCost(cardId);
        const meetsTokenMinimum = (cardId !== 'sinkhole_chute' || totalTokensOnBoard >= 3);
        const affordable = !peerLocked && state.mana >= effCost && meetsTokenMinimum && state.turn === PLAYER && !state.busy;
        const selected = state.selectedCardIdx === idx;
        const t = c.tier || 1;
        const tierBadgeClass = t >= 5
          ? 'bg-fuchsia-500/30 text-fuchsia-200 border-fuchsia-400/60'
          : t === 4
            ? 'bg-cyan-500/30 text-cyan-200 border-cyan-400/50'
            : t === 3
              ? 'bg-rose-500/30 text-rose-200 border-rose-400/50'
              : (t === 2 ? 'bg-teal-500/25 text-teal-200 border-teal-400/40' : 'bg-amber-500/20 text-amber-200 border-amber-400/35');

        const cardBtn = document.createElement('div');
        cardBtn.className = `arcane-card w-32 sm:w-36 md:w-44 lg:w-48 p-2 md:p-2.5 lg:p-3 rounded-xl md:rounded-2xl shrink-0 cursor-pointer flex flex-col justify-between ${
          !affordable ? 'card-disabled' : ''
        } ${selected ? 'card-selected' : ''}`;

        cardBtn.innerHTML = `
          <div class="c4-card-top-bar">
            ${t > 0 ? `<span class="px-1 py-0.5 text-[9px] font-mono-code font-bold uppercase border ${tierBadgeClass}">T${t}</span>` : '<span></span>'}
            <span class="px-1.5 py-0.5 text-[10px] font-mono-code font-bold ${
              affordable ? 'bg-amber-400 text-stone-950' : 'bg-stone-700 text-slate-300'
            }">${effCost}M</span>
          </div>
          <div class="c4-card-hero-stage">${c.icon}</div>
          <div class="c4-card-title-clean">${c.name}</div>
        `;

        cardBtn.setAttribute('data-card-id', cardId);
        cardBtn.addEventListener('click', () => {
          const curTotalTokens = countTokensInPlay(state.board);
          const curPeerLocked = typeof isDuelInputLockedForLocalPeer === 'function' && isDuelInputLockedForLocalPeer();
          const curEffCost = getEffectiveCardCost(cardId);
          if (curPeerLocked) {
            showToast("Wait for your opponent's turn!", '⏳');
            return;
          }
          if (state.turn !== PLAYER || state.busy) {
            showToast('Wait for your turn to cast Arcane Cards!', '⏳');
            return;
          }
          if (cardId === 'sinkhole_chute' && curTotalTokens < 3) {
            showToast(`Subterranean Trapdoor requires at least 3 tokens in play (${curTotalTokens}/3)!`, '🕳️');
            return;
          }
          if (state.mana < curEffCost) {
            showToast('Not enough Mana crystals!', '⚡');
            return;
          }
          toggleSelectCard(idx);
        });

        handContainer.appendChild(cardBtn);
      });
    }
  }
  if (typeof updateThreatRadarUI === 'function') {
    updateThreatRadarUI();
  }
  if (typeof syncMobileTwoBarHUD === 'function') {
    syncMobileTwoBarHUD();
  }
}

function toggleSelectCard(idx) {
  state.selectedReserveIdx = null;
  if (state.selectedCardIdx === idx) {
    clearActionSelection();
  } else {
    state.selectedCardIdx = idx;
    const cardId = state.hand[idx];
    const c = CARD_CATALOG[cardId];
    document.getElementById('inspector-icon').innerHTML = c.icon;
    document.getElementById('inspector-name').textContent = c.name;
    document.getElementById('inspector-cost').textContent = `${getEffectiveCardCost(cardId)} Mana • Tier ${c.tier || 1}`;
    document.getElementById('inspector-desc').textContent = typeof getItemDesc === 'function' ? getItemDesc(c) : c.desc;
    document.getElementById('action-inspector').classList.remove('hidden');

    colHighlightMat.color.setHex(0x2dd4bf);
    if (BOARD_WIDE_CARDS.has(cardId)) {
      setStatusBanner(true, `Tap any column on the board to unleash ${c.name}!`);
      let defaultCol = (state.previewCol !== -1 && typeof isColCurrentlyTargetable === 'function' && isColCurrentlyTargetable(state.previewCol))
        ? state.previewCol
        : -1;
      if (defaultCol === -1) {
        if (typeof isColCurrentlyTargetable === 'function' && isColCurrentlyTargetable(3)) {
          defaultCol = 3;
        } else {
          for (let colIdx = 0; colIdx < COLS; colIdx++) {
            if (typeof isColCurrentlyTargetable !== 'function' || isColCurrentlyTargetable(colIdx)) {
              defaultCol = colIdx;
              break;
            }
          }
        }
      }
      if (defaultCol !== -1) updateColumnPreviewVisual(defaultCol);
    } else {
      setStatusBanner(true, `Tap a column (1-${COLS}) to cast ${c.name}`);
      if (state.previewCol !== -1 && (typeof isColCurrentlyTargetable !== 'function' || isColCurrentlyTargetable(state.previewCol))) {
        updateColumnPreviewVisual(state.previewCol);
      }
    }
    updateHUD();
  }
}

function toggleSelectReserveToken(idx) {
  state.selectedCardIdx = null;
  const clickedType = state.reservePouch[idx];
  const currentSelectedType = state.selectedReserveIdx !== null ? state.reservePouch[state.selectedReserveIdx] : null;
  if (state.selectedReserveIdx === idx || (clickedType && clickedType === currentSelectedType)) {
    clearActionSelection();
  } else {
    state.selectedReserveIdx = idx;
    const tok = RESERVE_CATALOG[clickedType];
    const heldCount = state.reservePouch.filter((id) => id === clickedType).length;
    document.getElementById('inspector-icon').innerHTML = tok.icon;
    document.getElementById('inspector-name').textContent = heldCount > 1 ? `${tok.name} (×${heldCount})` : tok.name;
    document.getElementById('inspector-cost').textContent = `Tier ${tok.tier || 1} Reserve`;
    document.getElementById('inspector-desc').textContent = typeof getItemDesc === 'function' ? getItemDesc(tok) : tok.desc;
    document.getElementById('action-inspector').classList.remove('hidden');

    colHighlightMat.color.setHex(0xf43f5e);
    setStatusBanner(true, `Tap a column to deploy ${tok.name}`);
    updateHUD();
    if (state.previewCol !== -1) updateColumnPreviewVisual(state.previewCol);
  }
}

function clearActionSelection() {
  state.selectedCardIdx = null;
  state.selectedReserveIdx = null;
  document.getElementById('action-inspector').classList.add('hidden');
  colHighlightMat.color.setHex(0xf59e0b);
  if (typeof isDuelModeActive === 'function' && isDuelModeActive() && typeof updateDuelStatusBanner === 'function') {
    updateDuelStatusBanner();
  } else {
    setStatusBanner(true, 'Tap or slide across columns to aim • Tap again to drop');
  }
  updateHUD();
  if (state.previewCol !== -1) updateColumnPreviewVisual(state.previewCol);
}

function setStatusBanner(isPlayer, msg) {
  document.getElementById('status-text').textContent = msg;
  document.getElementById('status-dot').className = isPlayer
    ? 'w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0'
    : 'w-2 h-2 rounded-full bg-teal-400 animate-ping shrink-0';
}

// ============================================================================
// MOBILE COLLAPSIBLE +N RELICS BOTTOM SHEET DRAWER (v68 Phase 3)
// ============================================================================
function ensureRelicDrawerSheetDom() {
  let sheet = document.getElementById('relic-drawer-sheet');
  if (sheet) return sheet;
  sheet = document.createElement('div');
  sheet.id = 'relic-drawer-sheet';
  sheet.className = 'hidden';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'relic-drawer-sheet-title');
  sheet.innerHTML = `
    <div class="relic-sheet-surface">
      <div class="relic-drawer-handle" aria-hidden="true"></div>
      <div class="flex items-center justify-between px-4 py-2.5 border-b border-amber-500/25 shrink-0">
        <h2 id="relic-drawer-sheet-title" class="font-display text-sm font-bold tracking-wider uppercase text-amber-300">Relics &amp; Abyssal Affixes</h2>
        <button id="relic-drawer-close-btn" type="button" aria-label="Close Relics Drawer" class="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-200 text-xl leading-none">&times;</button>
      </div>
      <div id="relic-drawer-sheet-body" class="p-4 space-y-2.5 overflow-y-auto" style="overscroll-behavior: contain; -webkit-overflow-scrolling: touch;"></div>
    </div>
  `;
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeRelicDrawerSheet();
  });
  sheet.querySelector('#relic-drawer-close-btn')?.addEventListener('click', closeRelicDrawerSheet);
  document.body.appendChild(sheet);
  return sheet;
}

function openRelicDrawerSheet() {
  const sheet = ensureRelicDrawerSheetDom();
  const body = document.getElementById('relic-drawer-sheet-body');
  if (!body) return;
  const esc = typeof escapeHtmlEntities === 'function' ? escapeHtmlEntities : (v) => String(v || '');
  const gambits = (Array.isArray(state.gambits) ? state.gambits : [])
    .map((id) => (typeof GAMBIT_CATALOG !== 'undefined' && GAMBIT_CATALOG[id]) ? Object.assign({ id }, GAMBIT_CATALOG[id]) : null)
    .filter(Boolean);
  const affixes = (state.isEndless && Array.isArray(state.activeAbyssalAffixes))
    ? state.activeAbyssalAffixes.map((id) => (typeof ABYSSAL_AFFIX_CATALOG !== 'undefined' && ABYSSAL_AFFIX_CATALOG[id]) || { id, icon: '🌀', name: id, desc: '' })
    : [];

  let html = `<div class="text-xs font-mono-code uppercase tracking-wider text-amber-400">Equipped Gambits (${gambits.length}/${state.maxGambitSlots || 1})</div>`;
  html += gambits.map((g) => `
    <div class="p-3 bg-stone-950/90 border border-amber-500/30">
      <div class="flex items-center justify-between gap-2 mb-1">
        <span class="font-display font-bold text-sm text-amber-100">${g.icon || '🪨'} ${esc(g.name)}</span>
        <span class="text-[11px] font-mono-code text-amber-300">Tier ${g.tier || 1}</span>
      </div>
      <p class="text-xs text-stone-300 leading-relaxed">${esc(g.desc || g.shortDesc || '')}</p>
    </div>
  `).join('');

  if (affixes.length > 0) {
    html += `<div class="pt-2 border-t border-amber-500/20 text-xs font-mono-code uppercase tracking-wider text-rose-300">Active Abyssal Affixes (${affixes.length})</div>`;
    html += affixes.map((a) => `
      <div class="p-3 bg-rose-950/35 border border-rose-500/35">
        <div class="font-display font-bold text-sm text-rose-200 mb-0.5">${a.icon || '🌀'} ${esc(a.name)}</div>
        <p class="text-xs text-rose-100/85 leading-relaxed">${esc(a.desc || '')}</p>
      </div>
    `).join('');
  }
  body.innerHTML = html;
  sheet.classList.remove('hidden');
}

function closeRelicDrawerSheet() {
  const sheet = document.getElementById('relic-drawer-sheet');
  if (sheet) sheet.classList.add('hidden');
}

// ============================================================================
// v69 2-BAR MOBILE PORTRAIT SYNC & RUN MENU SHEET (js/ui/hud.js)
// ============================================================================
let _lastMobileContextSig = '';

function isMobilePortraitChrome() {
  return typeof window !== 'undefined' && window.innerWidth < 768;
}

function syncMobileConfirmDropLocation() {
  const btn = document.getElementById('confirm-drop-btn');
  const tray = document.getElementById('mobile-action-tray');
  const row2 = document.getElementById('hud-row2-bar');
  if (!btn || !tray || !row2) return;
  const targetParent = isMobilePortraitChrome() ? tray : row2;
  if (btn.parentElement !== targetParent) {
    targetParent.appendChild(btn);
  }
}

function syncMobileTwoBarHUD() {
  syncMobileConfirmDropLocation();
  const mobile = isMobilePortraitChrome();

  // 1. Auto-hide locked/empty Reserve Pouch on mobile (eliminates "Pouch unlocks Floor 3" clutter)
  const pouchEl = document.getElementById('reserve-pouch-container');
  if (pouchEl) {
    const hasReserves = Array.isArray(state.reservePouch) && state.reservePouch.length > 0;
    const hidePouch = mobile && (!state.reservePouchUnlocked || !hasReserves) && !state.voidFlamePurged;
    pouchEl.classList.toggle('hidden', hidePouch);
  }

  // 2. Keep #threat-radar-pill in the slim Top Bar on mobile (or status banner on desktop)
  const threatPill = document.getElementById('threat-radar-pill');
  const topBar = document.getElementById('hud-top-bar');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const legendBtn = document.getElementById('legend-btn');
  if (threatPill && topBar && mobileMenuBtn && legendBtn && legendBtn.parentElement) {
    if (mobile && threatPill.parentElement !== mobileMenuBtn.parentElement) {
      mobileMenuBtn.parentElement.insertBefore(threatPill, mobileMenuBtn);
    } else if (!mobile && threatPill.parentElement !== legendBtn.parentElement) {
      legendBtn.parentElement.insertBefore(threatPill, legendBtn);
    }
  }

  if (!mobile) return;

  // 4. Contextual Sub-Pill Row (untruncated, hides completely when empty)
  const ctxRow = document.getElementById('mobile-context-row');
  if (!ctxRow) return;
  const floorData = typeof getFloorConfig === 'function' ? getFloorConfig(state.floorIdx) : null;
  const topoName = state.currentTopology && state.currentTopology.name ? state.currentTopology.name : '';
  const showEncounterPill = !!(floorData && (floorData.isBoss || floorData.isPreBoss || state.isEndless || state.isCylinderPhase));
  const gambits = (!state.voidFlamePurged && Array.isArray(state.gambits)) ? state.gambits : [];
  const affixes = (state.isEndless && Array.isArray(state.activeAbyssalAffixes)) ? state.activeAbyssalAffixes : [];

  const sig = `${state.floorIdx}|${showEncounterPill ? 1 : 0}|${topoName}|${gambits.join(',')}|${affixes.join(',')}`;
  if (_lastMobileContextSig === sig) return;
  _lastMobileContextSig = sig;

  const esc = typeof escapeHtmlEntities === 'function' ? escapeHtmlEntities : (v) => String(v || '');
  const parts = [];

  if (showEncounterPill && floorData) {
    const label = floorData.isBoss ? floorData.boss : (topoName || floorData.boss);
    parts.push(`<button type="button" data-ctx-action="boss" class="px-2.5 py-1 bg-stone-950/95 border border-amber-400/45 text-amber-200 font-medium">${esc(label)}</button>`);
  }

  if (gambits.length > 0) {
    const shown = gambits.slice(0, 3);
    shown.forEach((gId) => {
      const g = (typeof GAMBIT_CATALOG !== 'undefined' && GAMBIT_CATALOG[gId]) ? GAMBIT_CATALOG[gId] : null;
      if (!g) return;
      parts.push(`<button type="button" data-ctx-gambit="${esc(gId)}" title="${esc(g.name)}" aria-label="${esc(g.name)}" class="c4-medallion-socket">${g.icon || ''}</button>`);
    });
    if (gambits.length > 3) {
      parts.push(`<button type="button" data-ctx-action="relics" class="px-2.5 py-1 bg-amber-900/80 border border-amber-300/60 text-amber-100 font-bold">+${gambits.length - 3} Relics</button>`);
    }
  }

  affixes.forEach((aId) => {
    const a = (typeof ABYSSAL_AFFIX_CATALOG !== 'undefined' && ABYSSAL_AFFIX_CATALOG[aId]) ? ABYSSAL_AFFIX_CATALOG[aId] : { icon: '🌀', name: aId };
    parts.push(`<span class="px-2 py-1 bg-fuchsia-950/80 border border-fuchsia-400/45 text-fuchsia-200">${a.icon} ${esc(a.name)}</span>`);
  });

  ctxRow.innerHTML = parts.join('');
  ctxRow.querySelectorAll('[data-ctx-action="boss"]').forEach((b) => {
    b.addEventListener('click', () => document.getElementById('boss-info-btn')?.click());
  });
  ctxRow.querySelectorAll('[data-ctx-action="relics"]').forEach((b) => {
    b.addEventListener('click', () => { if (typeof openRelicDrawerSheet === 'function') openRelicDrawerSheet(); });
  });
  ctxRow.querySelectorAll('[data-ctx-gambit]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-ctx-gambit');
      if (typeof openGambitSheet === 'function') openGambitSheet(id);
    });
  });
}

function ensureMobileRunSheetDom() {
  let sheet = document.getElementById('mobile-run-sheet');
  if (sheet) return sheet;
  sheet = document.createElement('div');
  sheet.id = 'mobile-run-sheet';
  sheet.className = 'hidden';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = `
    <div class="run-sheet-surface">
      <div class="relic-drawer-handle" aria-hidden="true"></div>
      <div class="flex items-center justify-between px-4 py-2.5 border-b border-amber-500/25 shrink-0">
        <h2 class="font-display text-sm font-bold tracking-wider uppercase text-amber-300">Run Status &amp; Menu</h2>
        <button id="mobile-run-sheet-close" type="button" aria-label="Close Run Menu" class="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-200 text-xl">&times;</button>
      </div>
      <div id="mobile-run-sheet-body" class="p-4 space-y-3 overflow-y-auto" style="overscroll-behavior: contain; -webkit-overflow-scrolling: touch;"></div>
    </div>
  `;
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeMobileRunSheet();
  });
  sheet.querySelector('#mobile-run-sheet-close')?.addEventListener('click', closeMobileRunSheet);
  document.body.appendChild(sheet);
  return sheet;
}

function openMobileRunSheet() {
  const sheet = ensureMobileRunSheetDom();
  const body = document.getElementById('mobile-run-sheet-body');
  if (!body) return;
  const esc = typeof escapeHtmlEntities === 'function' ? escapeHtmlEntities : (v) => String(v || '');
  const vessel = typeof getActiveLoadout === 'function' ? getActiveLoadout() : { name: 'Spelunker' };
  const diff = typeof getActiveDifficulty === 'function' ? getActiveDifficulty() : { name: state.difficulty };
  const asc = typeof getAscensionLevel === 'function' ? getAscensionLevel() : 0;
  const floorNum = (state.floorIdx || 0) + 1;
  const floorLabel = state.isEndless ? `Endless Floor ${floorNum} (Cycle ${state.endlessCycle || 1})` : `Floor ${floorNum} of ${TOTAL_FLOORS} (Act ${Math.floor((state.floorIdx || 0) / 3) + 1})`;
  const floorData = typeof getFloorConfig === 'function' ? getFloorConfig(state.floorIdx) : null;
  const topoName = state.currentTopology ? state.currentTopology.name : 'Classic 7x6';

  const pips = [];
  const startIdx = state.isEndless ? TOTAL_FLOORS + (Math.max(1, state.endlessCycle || 1) - 1) * 3 : 0;
  const endIdx = state.isEndless ? startIdx + 3 : TOTAL_FLOORS;
  for (let i = startIdx; i < endIdx; i++) {
    const isBoss = isBossFloorIndex(i, state.isEndless);
    const cur = i === state.floorIdx;
    const clr = i < state.floorIdx;
    const cls = cur
      ? 'bg-amber-400 text-stone-950 font-bold'
      : (clr ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' : (isBoss ? 'bg-rose-950 text-rose-300 border border-rose-500/40' : 'bg-stone-900 text-stone-400 border border-white/10'));
    pips.push(`<span class="px-2 py-1 text-xs font-mono-code ${cls}">${isBoss ? '💀' : ''}F${i + 1}</span>`);
  }

  body.innerHTML = `
    <div class="p-3 bg-stone-950/90 border border-amber-500/30 space-y-1.5">
      <div class="text-xs font-mono-code uppercase text-amber-400">${esc(floorLabel)}</div>
      <div class="font-display text-sm font-bold text-white">${esc(vessel.name)} • ${esc(diff.name)}${asc > 0 ? ` • A${asc}` : ''}</div>
      <div class="text-xs text-stone-300">Board: ${esc(topoName)}${floorData ? ` • ${esc(floorData.boss)}` : ''}</div>
      <div class="text-xs font-mono-code text-teal-300">Seed: ${esc(state.seedCode || 'STANDARD')}</div>
    </div>
    <div class="space-y-1.5">
      <div class="text-xs font-mono-code uppercase text-amber-400">Cavern Map</div>
      <div class="flex flex-wrap gap-1.5">${pips.join('')}</div>
    </div>
    <div class="grid grid-cols-2 gap-2 pt-1">
      <button type="button" data-run-action="boss" class="min-h-[44px] px-3 py-2 bg-stone-900 border border-amber-400/35 text-xs font-semibold text-amber-200">Boss &amp; Board Info</button>
      <button type="button" data-run-action="relics" class="min-h-[44px] px-3 py-2 bg-stone-900 border border-amber-400/35 text-xs font-semibold text-amber-200">Relics (${(state.gambits || []).length})</button>
      <button type="button" data-run-action="slots" class="min-h-[44px] px-3 py-2 bg-stone-900 border border-teal-400/35 text-xs font-semibold text-teal-200">Enchanted Slots</button>
      <button type="button" data-run-action="mute" class="min-h-[44px] px-3 py-2 bg-stone-900 border border-white/15 text-xs font-semibold text-stone-200">${(typeof sfx !== 'undefined' && sfx && sfx.muted) ? 'Unmute Audio' : 'Mute Audio'}</button>
      <button type="button" data-run-action="settings" class="min-h-[44px] px-3 py-2 bg-stone-900 border border-white/15 text-xs font-semibold text-stone-200">Settings</button>
      <button type="button" data-run-action="restart" class="min-h-[44px] px-3 py-2 bg-rose-950/70 border border-rose-500/40 text-xs font-semibold text-rose-200">Restart Run</button>
    </div>
  `;

  body.querySelectorAll('[data-run-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-run-action');
      closeMobileRunSheet();
      if (act === 'boss') document.getElementById('boss-info-btn')?.click();
      else if (act === 'relics') { if (typeof openRelicDrawerSheet === 'function') openRelicDrawerSheet(); }
      else if (act === 'slots') document.getElementById('legend-btn')?.click();
      else if (act === 'mute') document.getElementById('mute-btn')?.click();
      else if (act === 'settings') document.getElementById('settings-btn')?.click();
      else if (act === 'restart') document.getElementById('restart-btn')?.click();
    });
  });

  sheet.classList.remove('hidden');
}

function closeMobileRunSheet() {
  const sheet = document.getElementById('mobile-run-sheet');
  if (sheet) sheet.classList.add('hidden');
}

document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileRunSheet);
window.addEventListener('resize', () => {
  _lastMobileContextSig = '';
  syncMobileTwoBarHUD();
});
