// ============================================================================
// DESKTOP PERIMETER TACTICAL INSPECTOR, NESTED KEYWORDS & LETHAL THREAT RADAR
// (js/ui/tacticalInspector.js — v68 Phase 2 | Zero-CDN & file:// Compatible)
// ============================================================================

const TACTICAL_KEYWORD_GLOSSARY = {
  'Seismic Stability': 'Turns remaining before cavern collapse drops Petrified Stone blockers each turn. Unused Stability converts into bonus Gold.',
  'Overkill': 'Connecting 5+ tokens in a line or two simultaneous 4-in-a-rows awards bonus Gold and surges Boss phase damage.',
  'Petrified Stone': 'Neutral basalt blocker that occupies a cell and interrupts 4-in-a-row lines for both sides until shattered.',
  'Void Cell': 'Carved empty chasm cell where no token can rest; gravity passes around or stops above Void Cells depending on topology.',
  'Wild Amplifier': 'Enchanted slot that transmutes the dropped token into a shared Wild piece counting for both sides.',
  'Gilded': 'Enchanted slot that mints bonus Gold when claimed by a dropped token.',
  'Volatile Spice': 'Enchanted slot that restores Arcane Mana when triggered.',
  'Silk Web': 'Enchanted snare slot that restricts or slows opponent plays in that lane.',
  'Cursed Spore': 'Hazard slot that drains 1 Mana on impact, or petrifies your token into Stone if you have 0 Mana.',
  'Dead Weight': 'Unplayable Curse card that clogs your hand and draw pile until purged or discarded.',
  'Ethereal Cylinder': '12-column edgeless rotating arena where left and right edges wrap seamlessly for 4-in-a-row lines.',
  'Tectonic Drift': 'Endless Abyss affix: every 4 turns, non-void tokens shift +1 column laterally with a stalemate guard.',
  'Null Seam': 'Endless Abyss affix: triggered Enchanted Slots collapse into locked Void Cells when 4+ winning lines remain.',
  'Arcane Static': 'Endless Abyss affix: casting 3+ Arcane Cards in one turn shuffles a temporary Dead Weight into your draw pile.',
  'Twin Crown': 'Endless Abyss affix: every 5 turns, the Abyss drops a non-lethal pressure token toward the center.'
};

let _inspectorPinned = false;
let _inspectorHideTimer = null;
let _inspectorLockTimer = null;
let _inspectorLockedByTimer = false;
let _inspectorAltHeld = false;
let _lastInspectedPayload = null;
let _lastThreatSig = '';

function _escInspector(raw) {
  if (typeof escapeHtmlEntities === 'function') return escapeHtmlEntities(raw);
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function highlightNestedKeywords(plainText) {
  let html = _escInspector(plainText || '');
  const keys = Object.keys(TACTICAL_KEYWORD_GLOSSARY).sort((a, b) => b.length - a.length);
  for (let i = 0; i < keys.length; i++) {
    const kw = keys[i];
    const re = new RegExp(`\\b(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'gi');
    html = html.replace(re, `<span class="kw-chip" data-kw="${_escInspector(kw)}">$1</span>`);
  }
  return html;
}

function ensureTacticalInspectorDock() {
  let dock = document.getElementById('tactical-inspector-dock');
  if (dock) return dock;
  dock = document.createElement('aside');
  dock.id = 'tactical-inspector-dock';
  dock.className = 'hidden';
  dock.setAttribute('aria-live', 'polite');
  document.body.appendChild(dock);
  return dock;
}

function renderTacticalInspector(payload) {
  if (!payload) return;
  if (typeof window !== 'undefined' && window.innerWidth < 900) return;
  const dock = ensureTacticalInspectorDock();
  _lastInspectedPayload = payload;

  const badgeText = payload.category ? _escInspector(payload.category) : 'INSPECTOR';
  const titleText = _escInspector(payload.title || 'Unknown');
  const descHtml = highlightNestedKeywords(payload.desc || '');
  const metaHtml = (_inspectorAltHeld && payload.verboseMeta)
    ? `<div class="mt-2 pt-2 border-t border-amber-500/25 text-[11px] font-mono-code text-teal-300">${_escInspector(payload.verboseMeta)}</div>`
    : `<div class="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between text-[10px] font-mono-code text-stone-400"><span>Right-click: ${_inspectorPinned ? 'Pinned' : 'Pin'}</span><span>Hold Alt: Math</span></div>`;

  const crestHtml = payload.iconHtml ? `<div class="c4-inspector-crest shrink-0">${payload.iconHtml}</div>` : '';
  dock.innerHTML = `
    <div class="flex items-start justify-between gap-2.5 mb-2">
      <div class="flex items-center gap-2.5 min-w-0">
        ${crestHtml}
        <div class="min-w-0">
          <div class="text-[10px] font-mono-code uppercase tracking-wider text-amber-400/90">${badgeText}</div>
          <div class="inspector-title font-display font-bold text-sm leading-tight">${titleText}</div>
        </div>
      </div>
      ${_inspectorPinned ? '<button type="button" id="tactical-inspector-unpin" class="px-1.5 py-0.5 text-xs font-mono-code text-amber-200 border border-amber-500/40 bg-stone-900 hover:bg-stone-800" title="Unpin Inspector">&times;</button>' : ''}
    </div>
    <p class="inspector-meta leading-relaxed">${descHtml}</p>
    <div id="tactical-inspector-kw-drawer" class="hidden mt-2 p-2 bg-stone-950/90 border border-amber-500/35 text-[11px] text-amber-100/90 leading-snug"></div>
    ${metaHtml}
  `;

  dock.classList.remove('hidden');

  const unpinBtn = dock.querySelector('#tactical-inspector-unpin');
  if (unpinBtn) {
    unpinBtn.addEventListener('click', () => {
      _inspectorPinned = false;
      hideTacticalInspector(true);
    });
  }

  const kwDrawer = dock.querySelector('#tactical-inspector-kw-drawer');
  dock.querySelectorAll('.kw-chip').forEach((chip) => {
    const showKw = () => {
      const kw = chip.getAttribute('data-kw');
      const def = TACTICAL_KEYWORD_GLOSSARY[kw];
      if (kwDrawer && def) {
        kwDrawer.innerHTML = `<strong class="text-amber-300">${_escInspector(kw)}:</strong> ${_escInspector(def)}`;
        kwDrawer.classList.remove('hidden');
      }
    };
    chip.addEventListener('mouseenter', showKw);
    chip.addEventListener('click', showKw);
  });
}

function showTacticalInspectorForItem(kind, id, pin = false) {
  if (typeof window !== 'undefined' && window.innerWidth < 900) return;
  let payload = null;
  if (kind === 'card' && typeof CARD_CATALOG !== 'undefined' && CARD_CATALOG[id]) {
    const c = CARD_CATALOG[id];
    const echoLabel = (typeof isCardEchoEligible === 'function' && !isCardEchoEligible(id)) ? 'Echo: Immune' : 'Echo: Eligible';
    payload = {
      iconHtml: c.icon || '',
      category: `Arcane Card • Tier ${c.tier || 1} • ${c.cost ?? 0} Mana`,
      title: c.name,
      desc: c.desc || c.shortDesc || '',
      verboseMeta: `Base Price: $${c.price ?? 0} • ${echoLabel}`
    };
  } else if (kind === 'gambit' && typeof GAMBIT_CATALOG !== 'undefined' && GAMBIT_CATALOG[id]) {
    const g = GAMBIT_CATALOG[id];
    payload = {
      iconHtml: g.icon || '',
      category: `Gambit Relic • Tier ${g.tier || 1}`,
      title: g.name,
      desc: g.desc || g.shortDesc || '',
      verboseMeta: `Base Price: $${g.price ?? 0} • Resale: $${typeof getGambitResaleValue === 'function' ? getGambitResaleValue(id) : 3}`
    };
  } else if (kind === 'reserve' && typeof RESERVE_CATALOG !== 'undefined' && RESERVE_CATALOG[id]) {
    const r = RESERVE_CATALOG[id];
    payload = {
      iconHtml: r.icon || '',
      category: `Reserve Token • Tier ${r.tier || 1}`,
      title: r.name,
      desc: r.desc || r.shortDesc || '',
      verboseMeta: `Base Price: $${r.price ?? 0} • 0 Mana Free Action`
    };
  } else if (kind === 'boss' && typeof getFloorConfig === 'function' && typeof state !== 'undefined') {
    const f = getFloorConfig(state.floorIdx);
    payload = {
      category: `Floor ${f.floor} Encounter • AI Depth ${f.depth}`,
      title: f.boss,
      desc: f.fullRule || f.telegraph || '',
      verboseMeta: `AI Precision: ${f.aiPrecisionPct}% • Stability: ${state.stability} • Ascension: A${typeof getAscensionLevel === 'function' ? getAscensionLevel() : 0}`
    };
  }
  if (!payload) return;
  if (_inspectorHideTimer) { clearTimeout(_inspectorHideTimer); _inspectorHideTimer = null; }
  if (pin) _inspectorPinned = true;
  if (_inspectorLockTimer) clearTimeout(_inspectorLockTimer);
  _inspectorLockedByTimer = false;
  _inspectorLockTimer = setTimeout(() => { _inspectorLockedByTimer = true; }, 320);
  renderTacticalInspector(payload);
}

function hideTacticalInspector(force = false) {
  if (!force && _inspectorPinned) return;
  if (_inspectorLockTimer) { clearTimeout(_inspectorLockTimer); _inspectorLockTimer = null; }
  const delay = force ? 0 : (_inspectorLockedByTimer ? 220 : 90);
  if (_inspectorHideTimer) clearTimeout(_inspectorHideTimer);
  _inspectorHideTimer = setTimeout(() => {
    if (!force && _inspectorPinned) return;
    const dock = document.getElementById('tactical-inspector-dock');
    if (dock) dock.classList.add('hidden');
    _inspectorLockedByTimer = false;
  }, delay);
}

function resolveHoverTargetPayload(el) {
  if (!el || typeof el.closest !== 'function') return null;
  const cardEl = el.closest('[data-card-id]');
  if (cardEl) return { kind: 'card', id: cardEl.getAttribute('data-card-id') };
  const gambitEl = el.closest('[data-gambit-id]');
  if (gambitEl) return { kind: 'gambit', id: gambitEl.getAttribute('data-gambit-id') };
  const resEl = el.closest('[data-reserve-id]');
  if (resEl) return { kind: 'reserve', id: resEl.getAttribute('data-reserve-id') };
  if (el.closest('#boss-info-btn')) return { kind: 'boss', id: 'active' };
  return null;
}

// ============================================================================
// LIVE PRE-COMMIT 3-IN-A-ROW & 12-COL CYLINDER LETHAL THREAT SCANNER
// ============================================================================
function scanBoardLethalThreats() {
  const result = { playerWins: [], aiThreats: [] };
  if (
    typeof state === 'undefined' ||
    !state ||
    !Array.isArray(state.board) ||
    state.board.length === 0 ||
    typeof aiEngine === 'undefined' ||
    !aiEngine ||
    typeof aiEngine.getAvailableRow !== 'function' ||
    typeof aiEngine.findWinningLine !== 'function'
  ) {
    return result;
  }

  const cols = state.board[0] ? state.board[0].length : (typeof COLS === 'number' ? COLS : 7);
  for (let c = 0; c < cols; c++) {
    const r = aiEngine.getAvailableRow(state.board, c);
    if (r === -1) continue;

    state.board[r][c] = PLAYER;
    if (aiEngine.findWinningLine(state.board, PLAYER)) {
      result.playerWins.push(c + 1);
    }
    state.board[r][c] = AI;
    if (aiEngine.findWinningLine(state.board, AI)) {
      result.aiThreats.push(c + 1);
    }
    state.board[r][c] = EMPTY;
  }
  return result;
}

function updateThreatRadarUI() {
  const pill = document.getElementById('threat-radar-pill');
  if (!pill) return;
  if (typeof state === 'undefined' || !state || state.gameOver) {
    if (_lastThreatSig !== 'hidden') {
      _lastThreatSig = 'hidden';
      pill.classList.add('hidden');
    }
    return;
  }

  const { playerWins, aiThreats } = scanBoardLethalThreats();
  const sig = `W:${playerWins.join(',')}|T:${aiThreats.join(',')}`;
  if (_lastThreatSig === sig) return;
  _lastThreatSig = sig;

  if (playerWins.length > 0) {
    pill.setAttribute('data-threat', 'win');
    pill.textContent = playerWins.length === 1
      ? `Win in 1: Col ${playerWins[0]}`
      : `Win in 1: Cols ${playerWins.slice(0, 2).join(', ')}`;
    pill.classList.remove('hidden');
  } else if (aiThreats.length > 0) {
    pill.setAttribute('data-threat', 'lethal');
    pill.textContent = aiThreats.length === 1
      ? `Threat: Block Col ${aiThreats[0]}`
      : `Double Threat: Cols ${aiThreats.slice(0, 2).join(', ')}`;
    pill.classList.remove('hidden');
  } else {
    pill.removeAttribute('data-threat');
    pill.classList.add('hidden');
  }
}

function initTacticalInspector() {
  const dock = ensureTacticalInspectorDock();
  dock.addEventListener('mouseenter', () => {
    if (_inspectorHideTimer) { clearTimeout(_inspectorHideTimer); _inspectorHideTimer = null; }
  });
  dock.addEventListener('mouseleave', () => hideTacticalInspector(false));

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || window.innerWidth < 900) return;
    const hit = resolveHoverTargetPayload(e.target);
    if (hit) showTacticalInspectorForItem(hit.kind, hit.id, false);
  });

  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse' || window.innerWidth < 900) return;
    const hit = resolveHoverTargetPayload(e.target);
    if (hit) hideTacticalInspector(false);
  });

  document.addEventListener('contextmenu', (e) => {
    if (window.innerWidth < 900) return;
    const hit = resolveHoverTargetPayload(e.target);
    if (hit) {
      e.preventDefault();
      showTacticalInspectorForItem(hit.kind, hit.id, true);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Alt' && !_inspectorAltHeld) {
      _inspectorAltHeld = true;
      if (_lastInspectedPayload && !dock.classList.contains('hidden')) {
        renderTacticalInspector(_lastInspectedPayload);
      }
    } else if (e.key === 'Escape' && _inspectorPinned) {
      _inspectorPinned = false;
      hideTacticalInspector(true);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'Alt' && _inspectorAltHeld) {
      _inspectorAltHeld = false;
      if (_lastInspectedPayload && !dock.classList.contains('hidden')) {
        renderTacticalInspector(_lastInspectedPayload);
      }
    }
  });
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    TACTICAL_KEYWORD_GLOSSARY,
    initTacticalInspector,
    scanBoardLethalThreats,
    updateThreatRadarUI,
    showTacticalInspectorForItem,
    hideTacticalInspector
  });
}
