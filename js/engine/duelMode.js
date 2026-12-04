// ============================================================================
// BEST-OF-3 DRAFT DUEL ENGINE (LOCAL PASS-AND-PLAY + SERVERLESS WEBRTC P2P)
// (js/engine/duelMode.js — 100% Zero-Backend PvP Snake Draft & Match Loop)
// ============================================================================

const DUEL_SERIES_TARGET_WINS = 2; // Best-of-3 (First to 2 round wins)
const DUEL_CARDS_PER_PLAYER = 5;
const DUEL_RELICS_PER_PLAYER = 2;
const DUEL_RESERVES_PER_PLAYER = 1;

// Curated PvP-safe card filter (excludes pure Gold-shop / progression-only cards if any, keeps tactical board spells)
const DUEL_EXCLUDED_CARDS = new Set([
  'dead_weight',
  'croupier_jackpot',
  'gold_pan'
]);

const DUEL_EXCLUDED_GAMBITS = new Set([
  'tin_lunchbox',
  'gilded_pickaxe_head',
  'smuggler_dice',
  'quicksilver_hourglass',
  'spore_filter',
  'alkahest_vial',
  'blood_anvil_crest'
]);

let _duelPeerConn = null;
let _duelDataChannel = null;
let _duelBroadcastChannel = null;
let _duelRoomPin = '';
let _duelIsApplyingRemote = false;
let _duelRemoteActionQueue = [];
let _duelRemoteDrainTimer = null;
let _duelLocalActionSeq = 0;
let _duelLastRemoteActionSeq = 0;

function resetDuelActionSyncCounters() {
  _duelRemoteActionQueue = [];
  if (_duelRemoteDrainTimer) {
    clearTimeout(_duelRemoteDrainTimer);
    _duelRemoteDrainTimer = null;
  }
  _duelLocalActionSeq = 0;
  _duelLastRemoteActionSeq = 0;
}

function createInactiveDuelState() {
  return {
    active: false,
    connectionMode: 'local', // 'local' | 'p2p'
    localSeat: 0,            // 0 = Host / P1, 1 = Guest / P2 (ignored in 'local')
    p2pConnected: false,
    duelSeed: '',
    phase: 'lobby',          // 'lobby' | 'draft' | 'playing' | 'round_over' | 'series_over'
    roundNumber: 1,          // 1..3
    activeSeat: 0,           // 0 = Delver 1 (Amber), 1 = Delver 2 (Teal)
    roundStarterSeat: 0,
    arenas: [],
    draft: null,
    webOwnerGrid: [],
    seats: [createEmptyDuelSeat(0), createEmptyDuelSeat(1)]
  };
}

function createEmptyDuelSeat(seatIdx) {
  return {
    seatIdx,
    label: seatIdx === 0 ? 'Delver 1 (Amber)' : 'Delver 2 (Teal)',
    shortLabel: seatIdx === 0 ? '🟡 P1' : '🔵 P2',
    loadoutId: seatIdx === 0 ? 'spelunker' : 'chronomancer',
    wins: 0,
    draftedGambits: [],
    draftedCards: [],
    draftedReserves: [],
    // Live round state per player
    gold: 5,
    maxMana: 2,
    mana: 2,
    handSize: 3,
    gambits: [],
    maxGambitSlots: 3,
    masterDeck: [],
    drawPile: [],
    hand: [],
    discardPile: [],
    reservePouch: [],
    turnNumber: 1,
    catNineLivesUsed: false,
    chalkBagUsedThisFloor: false,
    auricPickUsedThisFloor: false,
    ouroborosEchoUsedThisFloor: false,
    phoenixCinderUsedThisFloor: false,
    firstCol4DropDoneThisFloor: false,
    col4GoldDropsThisFloor: 0,
    firstCardCastDoneThisFloor: false,
    shatterCounter: 0,
    shroomDropCounter: 0,
    dynamoDropCounter: 0,
    lastDroppedCols: [],
    lastDescDroppedCols: [],
    lastPlayedCell: null,
    telemetryMutedByUser: false
  };
}

function ensureDuelStateObject() {
  if (typeof state === 'undefined' || !state) return createInactiveDuelState();
  if (!state.duelMode || typeof state.duelMode !== 'object') {
    state.duelMode = createInactiveDuelState();
  }
  return state.duelMode;
}

function isDuelModeActive() {
  return !!(typeof state !== 'undefined' && state && state.duelMode && state.duelMode.active);
}

function isDuelInputLockedForLocalPeer() {
  if (!isDuelModeActive()) return false;
  const dm = state.duelMode;
  if (dm.phase !== 'playing') return true;
  if (dm.connectionMode === 'p2p' && dm.localSeat !== dm.activeSeat) {
    return true;
  }
  return false;
}

// ----------------------------------------------------------------------------
// 1. DETERMINISTIC SNAKE DRAFT POOL & ARENA GENERATOR
// ----------------------------------------------------------------------------
function buildDuelDraftPool(duelSeed) {
  const cleanSeed = (typeof normalizeSeedCode === 'function' ? normalizeSeedCode(duelSeed) : String(duelSeed || '')).trim() || 'DUEL-7777';
  const rng = typeof createLocalPrng === 'function'
    ? createLocalPrng(`C4_DUEL_DRAFT::${cleanSeed}`)
    : Math.random;

  const vessels = (typeof LOADOUT_ORDER !== 'undefined' && Array.isArray(LOADOUT_ORDER))
    ? [...LOADOUT_ORDER]
    : ['spelunker', 'bloodletter', 'croupier', 'bastion', 'chronomancer', 'paradox'];

  const allGambits = typeof GAMBIT_CATALOG !== 'undefined'
    ? Object.keys(GAMBIT_CATALOG).filter((id) => !DUEL_EXCLUDED_GAMBITS.has(id) && (GAMBIT_CATALOG[id].tier || 1) <= 4)
    : ['plumb_bob', 'obsidian_cat', 'dali_clock', 'echo_bell', 'jalapeno_overdrive', 'amber_flea'];
  const gambitPool = seededShuffleArray(allGambits, rng).slice(0, 8);

  const allCards = typeof CARD_CATALOG !== 'undefined'
    ? Object.keys(CARD_CATALOG).filter((id) => !DUEL_EXCLUDED_CARDS.has(id) && (CARD_CATALOG[id].tier || 1) <= 4)
    : ['pebble', 'petrified', 'pickaxe', 'lodestone', 'inversion', 'transmute', 'brimstone_beam', 'echo_drop', 'mimic_tooth', 'alchemy_crucible'];
  const cardPool = seededShuffleArray(allCards, rng).slice(0, 14);

  const allReserves = typeof RESERVE_CATALOG !== 'undefined'
    ? Object.keys(RESERVE_CATALOG).filter((id) => (RESERVE_CATALOG[id].tier || 1) <= 3)
    : ['anvil', 'loaded_die', 'jalapeno_bomb', 'fools_penny'];
  const reservePool = seededShuffleArray(allReserves, rng).slice(0, 4);

  // Build 3 deterministic Round Topologies (R1: Classic, R2 & R3: Symmetrical Warped Topologies)
  const symTopos = (typeof BOARD_TOPOLOGIES !== 'undefined' && Array.isArray(BOARD_TOPOLOGIES))
    ? BOARD_TOPOLOGIES.filter((t) => !t.isAsymmetrical)
    : [];
  const shuffledTopos = seededShuffleArray(symTopos.length >= 2 ? symTopos : (BOARD_TOPOLOGIES || []), rng);

  const arenas = [
    { round: 1, topoId: 'classic_grid', enchantCount: 3 },
    { round: 2, topoId: shuffledTopos[0] ? shuffledTopos[0].id : 'step_ziggurat', enchantCount: 5 },
    { round: 3, topoId: shuffledTopos[1] ? shuffledTopos[1].id : 'twin_spires', enchantCount: 7 }
  ];

  // Snake draft sequence of picks:
  // Step 0..1: Vessel (0 -> 1)
  // Step 2..5: Gambits (0 -> 1 -> 1 -> 0) [2 each]
  // Step 6..7: Reserve Token (0 -> 1) [1 each]
  // Step 8..17: Arcane Cards (0 -> 1 -> 1 -> 0 -> 0 -> 1 -> 1 -> 0 -> 0 -> 1) [5 each]
  const steps = [
    { category: 'vessel', seat: 0, label: 'Delver 1: Choose Delver Vessel' },
    { category: 'vessel', seat: 1, label: 'Delver 2: Choose Delver Vessel' },
    { category: 'gambit', seat: 0, label: 'Delver 1: Draft Relic 1/2' },
    { category: 'gambit', seat: 1, label: 'Delver 2: Draft Relic 1/2' },
    { category: 'gambit', seat: 1, label: 'Delver 2: Draft Relic 2/2' },
    { category: 'gambit', seat: 0, label: 'Delver 1: Draft Relic 2/2' },
    { category: 'reserve', seat: 0, label: 'Delver 1: Draft Tactical Reserve' },
    { category: 'reserve', seat: 1, label: 'Delver 2: Draft Tactical Reserve' },
    { category: 'card', seat: 0, label: 'Delver 1: Draft Arcane Card 1/5' },
    { category: 'card', seat: 1, label: 'Delver 2: Draft Arcane Card 1/5' },
    { category: 'card', seat: 1, label: 'Delver 2: Draft Arcane Card 2/5' },
    { category: 'card', seat: 0, label: 'Delver 1: Draft Arcane Card 2/5' },
    { category: 'card', seat: 0, label: 'Delver 1: Draft Arcane Card 3/5' },
    { category: 'card', seat: 1, label: 'Delver 2: Draft Arcane Card 3/5' },
    { category: 'card', seat: 1, label: 'Delver 2: Draft Arcane Card 4/5' },
    { category: 'card', seat: 0, label: 'Delver 1: Draft Arcane Card 4/5' },
    { category: 'card', seat: 0, label: 'Delver 1: Draft Arcane Card 5/5' },
    { category: 'card', seat: 1, label: 'Delver 2: Draft Arcane Card 5/5' }
  ];

  return {
    stepIndex: 0,
    steps,
    vessels: vessels.map((id) => ({ id, takenBy: null })),
    gambits: gambitPool.map((id) => ({ id, takenBy: null })),
    reserves: reservePool.map((id) => ({ id, takenBy: null })),
    cards: cardPool.map((id) => ({ id, takenBy: null })),
    arenas
  };
}

// ----------------------------------------------------------------------------
// 2. ZERO-BACKEND P2P SIGNALING (WEBRTC SDP CODES + SAME-DEVICE TAB SYNC)
// ----------------------------------------------------------------------------
function handleDuelPeerDisconnected(reason = '📡 P2P Peer Disconnected.') {
  const dm = ensureDuelStateObject();
  resetDuelActionSyncCounters();
  if (dm.active && dm.connectionMode === 'p2p' && dm.p2pConnected) {
    dm.p2pConnected = false;
    if (dm.phase === 'lobby' || dm.phase === 'draft') {
      renderDuelLobbyUI();
    } else {
      updateDuelStatusBanner();
      if (typeof updateHUD === 'function') updateHUD();
    }
    if (typeof showToast === 'function') {
      showToast(reason, '⚠️', 3500);
    }
  }
}

function teardownDuelNetwork(notifyPeer = true) {
  resetDuelActionSyncCounters();
  if (notifyPeer) {
    const dm = (typeof state !== 'undefined' && state && state.duelMode) ? state.duelMode : null;
    if (dm && dm.connectionMode === 'p2p' && dm.p2pConnected) {
      try { sendDuelPacket({ type: 'peer_disconnect' }); } catch (_) {}
      dm.p2pConnected = false;
    }
  }
  if (_duelDataChannel) {
    try {
      _duelDataChannel.onclose = null;
      _duelDataChannel.close();
    } catch (_) {}
    _duelDataChannel = null;
  }
  if (_duelPeerConn) {
    try {
      _duelPeerConn.onconnectionstatechange = null;
      _duelPeerConn.oniceconnectionstatechange = null;
      _duelPeerConn.close();
    } catch (_) {}
    _duelPeerConn = null;
  }
  if (_duelBroadcastChannel) {
    try {
      _duelBroadcastChannel.onmessage = null;
      _duelBroadcastChannel.close();
    } catch (_) {}
    _duelBroadcastChannel = null;
  }
  _duelRoomPin = '';
}

function encodeSdpCode(prefix, descObj, duelSeed) {
  const payload = JSON.stringify({
    t: descObj.type,
    s: descObj.sdp,
    d: duelSeed || ''
  });
  let binary = '';
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(payload);
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  } else {
    binary = encodeURIComponent(payload).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
  }
  const b64 = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${prefix}-${b64}`;
}

function decodeSdpCode(codeStr) {
  try {
    const trimmed = String(codeStr || '').trim();
    if (!trimmed) throw new Error('Empty code');
    const dashIdx = trimmed.indexOf('-');
    const rawB64 = (dashIdx !== -1 && (trimmed.startsWith('C4OFFER-') || trimmed.startsWith('C4ANS-')))
      ? trimmed.slice(dashIdx + 1)
      : trimmed;
    let std = rawB64.replace(/-/g, '+').replace(/_/g, '/');
    while (std.length % 4 !== 0) std += '=';
    const bin = atob(std);
    let jsonStr = '';
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jsonStr = new TextDecoder().decode(bytes);
    } else {
      jsonStr = decodeURIComponent(Array.from(bin, (ch) => '%' + ch.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
    }
    const obj = JSON.parse(jsonStr);
    return {
      type: obj.t,
      sdp: obj.s,
      duelSeed: obj.d || ''
    };
  } catch (_) {
    throw new Error('Malformed P2P Room Code.');
  }
}

function sanitizeDuelSeedValue(rawSeed, fallbackPrefix = 'DUEL') {
  const cleaned = typeof normalizeSeedCode === 'function' ? normalizeSeedCode(rawSeed) : '';
  return cleaned || generateFreshSeedCode(fallbackPrefix);
}

function sanitizeDuelPinValue(rawPin) {
  const cleaned = String(rawPin || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8);
  return cleaned || '4829';
}

function sendDuelPacket(packet) {
  const dm = ensureDuelStateObject();
  if (dm.connectionMode !== 'p2p') return;
  const raw = JSON.stringify(packet);
  if (_duelDataChannel && _duelDataChannel.readyState === 'open') {
    try { _duelDataChannel.send(raw); return; } catch (_) {}
  }
  if (_duelBroadcastChannel && _duelRoomPin) {
    try {
      _duelBroadcastChannel.postMessage({ pin: _duelRoomPin, fromSeat: dm.localSeat, packet });
    } catch (_) {}
  }
}

function applyQueuedRemoteGameplayAction(pkt) {
  const dm = ensureDuelStateObject();
  if (!dm.active || dm.phase !== 'playing' || state.gameOver) return true;
  if (typeof pkt.roundNumber === 'number' && pkt.roundNumber !== dm.roundNumber) return true;
  if (dm.connectionMode === 'p2p' && dm.activeSeat === dm.localSeat) return true;
  if (typeof pkt.seat === 'number' && pkt.seat !== dm.activeSeat) return false;
  if (state.busy || state.turn !== PLAYER) return false;

  const col = pkt.col;
  const maxCols = typeof COLS === 'number' ? COLS : 7;
  if (!Number.isInteger(col) || col < 0 || col >= maxCols) return true;

  let cardIdx = null;
  if (Number.isInteger(pkt.cardIdx)) {
    if (pkt.cardIdx < 0 || pkt.cardIdx >= state.hand.length) return true;
    cardIdx = pkt.cardIdx;
  }
  let reserveIdx = null;
  if (cardIdx === null && Number.isInteger(pkt.reserveIdx)) {
    if (pkt.reserveIdx < 0 || pkt.reserveIdx >= state.reservePouch.length) return true;
    reserveIdx = pkt.reserveIdx;
  }

  _duelIsApplyingRemote = true;
  try {
    if (typeof pkt.rngStateBefore === 'number' && Number.isFinite(pkt.rngStateBefore)) {
      state.rngState = pkt.rngStateBefore >>> 0;
    }
    state.selectedCardIdx = cardIdx;
    state.selectedReserveIdx = reserveIdx;
    if (typeof commitColumnAction === 'function') {
      commitColumnAction(col, true);
    }
  } finally {
    _duelIsApplyingRemote = false;
  }
  return true;
}

function drainDuelRemoteActionQueue() {
  if (_duelRemoteDrainTimer) {
    clearTimeout(_duelRemoteDrainTimer);
    _duelRemoteDrainTimer = null;
  }
  while (_duelRemoteActionQueue.length > 0) {
    const head = _duelRemoteActionQueue[0];
    const consumed = applyQueuedRemoteGameplayAction(head);
    if (!consumed) {
      _duelRemoteDrainTimer = setTimeout(drainDuelRemoteActionQueue, 25);
      return;
    }
    _duelRemoteActionQueue.shift();
  }
}

function handleIncomingDuelPacket(packet) {
  if (!packet || typeof packet !== 'object') return;
  const dm = ensureDuelStateObject();

  if (packet.type === 'peer_disconnect') {
    handleDuelPeerDisconnected('📡 Opponent left the Draft Duel.');
    return;
  }

  if (packet.type === 'sync_draft_init') {
    if (!packet.duelSeed || typeof packet.duelSeed !== 'string') return;
    resetDuelActionSyncCounters();
    const safeSeed = sanitizeDuelSeedValue(packet.duelSeed);
    dm.duelSeed = safeSeed;
    state.seedCode = safeSeed;
    dm.p2pConnected = true;
    startDuelDraftPhase(safeSeed, true);
    if (typeof showToast === 'function') {
      showToast('📡 Connected to Host! Snake Draft Ready.', '⚔️', 3200);
    }
    return;
  }

  if (packet.type === 'draft_pick') {
    if (dm.phase !== 'draft' || !dm.draft) return;
    const step = dm.draft.steps[dm.draft.stepIndex];
    if (!step) return;
    if (dm.connectionMode === 'p2p' && step.seat === dm.localSeat) return;
    if (Number.isInteger(packet.stepIndex) && packet.stepIndex !== dm.draft.stepIndex) return;
    if (!Number.isInteger(packet.itemIdx)) return;
    _duelIsApplyingRemote = true;
    try {
      makeDuelDraftPick(packet.category, packet.itemIdx, true);
    } finally {
      _duelIsApplyingRemote = false;
    }
    return;
  }

  if (packet.type === 'auto_draft') {
    if (dm.phase !== 'draft') return;
    _duelIsApplyingRemote = true;
    try {
      autoCompleteDuelDraft(true);
    } finally {
      _duelIsApplyingRemote = false;
    }
    return;
  }

  if (packet.type === 'gameplay_action') {
    if (dm.phase !== 'playing') return;
    const expectedRemoteSeat = dm.localSeat === 0 ? 1 : 0;
    const pktSeat = Number.isInteger(packet.seat) ? packet.seat : expectedRemoteSeat;
    if (dm.connectionMode === 'p2p' && pktSeat === dm.localSeat) return;
    if (Number.isInteger(packet.actionSeq)) {
      if (packet.actionSeq <= _duelLastRemoteActionSeq) return;
      _duelLastRemoteActionSeq = packet.actionSeq;
    }
    _duelRemoteActionQueue.push(Object.assign({}, packet, { seat: pktSeat }));
    drainDuelRemoteActionQueue();
    return;
  }

  if (packet.type === 'next_round') {
    const targetR = Number.isInteger(packet.roundNumber) ? packet.roundNumber : (dm.roundNumber + 1);
    if (targetR < 1 || targetR > 3) return;
    if (!packet.forceRestart && dm.phase === 'playing' && dm.roundNumber === targetR) return;
    resetDuelActionSyncCounters();
    _duelIsApplyingRemote = true;
    try {
      launchDuelRound(targetR, true);
    } finally {
      _duelIsApplyingRemote = false;
    }
    return;
  }

  if (packet.type === 'rematch') {
    if (!packet.duelSeed || typeof packet.duelSeed !== 'string') return;
    resetDuelActionSyncCounters();
    _duelIsApplyingRemote = true;
    try {
      const safeRematchSeed = sanitizeDuelSeedValue(packet.duelSeed);
      openDuelLobbyModal(true, safeRematchSeed);
      dm.connectionMode = 'p2p';
      dm.p2pConnected = true;
      startDuelDraftPhase(safeRematchSeed, true);
    } finally {
      _duelIsApplyingRemote = false;
    }
  }
}

function createWebRtcConnection(onChannelOpen) {
  teardownDuelNetwork(false);
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('WebRTC is not supported in this browser.');
  }
  let pc;
  try {
    pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
  } catch (_) {
    pc = new RTCPeerConnection({ iceServers: [] });
  }
  _duelPeerConn = pc;

  const checkPcState = () => {
    const st = pc.connectionState || pc.iceConnectionState;
    if (st === 'failed' || st === 'disconnected' || st === 'closed') {
      handleDuelPeerDisconnected('📡 WebRTC Link Lost.');
    }
  };
  pc.onconnectionstatechange = checkPcState;
  pc.oniceconnectionstatechange = checkPcState;

  const bindDataChannel = (dc) => {
    _duelDataChannel = dc;
    dc.onopen = () => {
      const dm = ensureDuelStateObject();
      dm.p2pConnected = true;
      renderDuelLobbyUI();
      if (typeof onChannelOpen === 'function') onChannelOpen();
    };
    dc.onmessage = (ev) => {
      try {
        const pkt = JSON.parse(ev.data);
        handleIncomingDuelPacket(pkt);
      } catch (_) {}
    };
    dc.onclose = () => {
      handleDuelPeerDisconnected('📡 P2P Peer Disconnected.');
    };
  };

  return { pc, bindDataChannel };
}

function waitForIceGatheringComplete(pc, timeoutMs = 2200) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        done();
      }
    });
    pc.addEventListener('icecandidate', (e) => {
      if (!e.candidate) {
        clearTimeout(timer);
        done();
      }
    });
  });
}

async function hostCreateWebRtcOffer() {
  const dm = ensureDuelStateObject();
  dm.connectionMode = 'p2p';
  dm.localSeat = 0;
  dm.p2pConnected = false;
  if (!dm.duelSeed) dm.duelSeed = generateFreshSeedCode('DUEL');

  const { pc, bindDataChannel } = createWebRtcConnection(() => {
    sendDuelPacket({ type: 'sync_draft_init', duelSeed: dm.duelSeed });
    startDuelDraftPhase(dm.duelSeed, true);
    if (typeof showToast === 'function') {
      showToast('📡 Opponent Joined! Starting Snake Draft.', '⚔️', 3200);
    }
  });

  const dc = pc.createDataChannel('c4_duel_v63', { ordered: true });
  bindDataChannel(dc);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceGatheringComplete(pc, 2200);

  return encodeSdpCode('C4OFFER', pc.localDescription, dm.duelSeed);
}

async function guestAcceptWebRtcOffer(offerCode) {
  const parsed = decodeSdpCode(offerCode);
  if (!parsed || parsed.type !== 'offer' || typeof parsed.sdp !== 'string' || !parsed.sdp.trim()) {
    throw new Error('Invalid Host Invite Code.');
  }
  const { pc, bindDataChannel } = createWebRtcConnection();
  pc.ondatachannel = (ev) => {
    if (ev.channel) bindDataChannel(ev.channel);
  };

  await pc.setRemoteDescription({ type: 'offer', sdp: parsed.sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIceGatheringComplete(pc, 2200);

  const dm = ensureDuelStateObject();
  dm.connectionMode = 'p2p';
  dm.localSeat = 1;
  dm.p2pConnected = false;
  dm.duelSeed = sanitizeDuelSeedValue(parsed.duelSeed || dm.duelSeed);
  state.seedCode = dm.duelSeed;

  return encodeSdpCode('C4ANS', pc.localDescription, dm.duelSeed);
}

async function hostAcceptWebRtcAnswer(answerCode) {
  if (!_duelPeerConn) {
    throw new Error('Generate a Host Invite Code first.');
  }
  const parsed = decodeSdpCode(answerCode);
  if (!parsed || parsed.type !== 'answer' || typeof parsed.sdp !== 'string' || !parsed.sdp.trim()) {
    throw new Error('Invalid Guest Answer Code.');
  }
  await _duelPeerConn.setRemoteDescription({ type: 'answer', sdp: parsed.sdp });
  return true;
}

// Instant 2-Tab Same-Browser Link via BroadcastChannel (zero copy-paste needed for local 2-tab P2P!)
function startInstantTabChannel(pinCode, asHost = true) {
  teardownDuelNetwork();
  if (typeof BroadcastChannel === 'undefined') {
    throw new Error('BroadcastChannel unavailable; use WebRTC Offer/Answer codes above.');
  }
  const cleanPin = sanitizeDuelPinValue(pinCode);
  const dm = ensureDuelStateObject();
  dm.connectionMode = 'p2p';
  dm.localSeat = asHost ? 0 : 1;
  dm.p2pConnected = false;
  dm.duelSeed = sanitizeDuelSeedValue(dm.duelSeed);

  _duelRoomPin = cleanPin;
  _duelBroadcastChannel = new BroadcastChannel('c4_subterranean_duel_v63');
  _duelBroadcastChannel.onmessage = (ev) => {
    const msg = ev && ev.data ? ev.data : null;
    if (!msg || msg.pin !== _duelRoomPin || msg.fromSeat === dm.localSeat) return;
    if (msg.handshake === 'guest_hello' && dm.localSeat === 0) {
      dm.p2pConnected = true;
      _duelBroadcastChannel.postMessage({
        pin: _duelRoomPin,
        fromSeat: 0,
        handshake: 'host_welcome',
        duelSeed: dm.duelSeed
      });
      startDuelDraftPhase(dm.duelSeed, true);
      if (typeof showToast === 'function') showToast(`📡 Linked on Room PIN ${cleanPin}!`, '⚡', 3000);
      return;
    }
    if (msg.handshake === 'host_welcome' && dm.localSeat === 1) {
      dm.p2pConnected = true;
      dm.duelSeed = sanitizeDuelSeedValue(msg.duelSeed || dm.duelSeed);
      startDuelDraftPhase(dm.duelSeed, true);
      if (typeof showToast === 'function') showToast(`📡 Joined Room PIN ${cleanPin}!`, '⚡', 3000);
      return;
    }
    if (msg.packet) {
      handleIncomingDuelPacket(msg.packet);
    }
  };

  if (!asHost) {
    _duelBroadcastChannel.postMessage({ pin: _duelRoomPin, fromSeat: 1, handshake: 'guest_hello' });
  }
  renderDuelLobbyUI();
}

// ----------------------------------------------------------------------------
// 3. DUEL LOBBY & INTERACTIVE SNAKE DRAFT FLOW
// ----------------------------------------------------------------------------
function openDuelLobbyModal(keepNetwork = false, customSeed = null) {
  const prevDm = (keepNetwork && state && state.duelMode) ? state.duelMode : null;
  if (!keepNetwork) teardownDuelNetwork();
  if (typeof clearFloorIntroAndModalLocks === 'function') clearFloorIntroAndModalLocks();

  const introOverlay = document.getElementById('intro-sequence-overlay');
  if (introOverlay) {
    introOverlay.style.opacity = '0';
    introOverlay.style.pointerEvents = 'none';
    setTimeout(() => introOverlay.classList.add('hidden'), 380);
  }

  const dm = createInactiveDuelState();
  dm.active = true;
  if (prevDm) {
    dm.connectionMode = prevDm.connectionMode || 'local';
    dm.localSeat = prevDm.localSeat || 0;
    dm.p2pConnected = !!prevDm.p2pConnected;
  }
  dm.duelSeed = customSeed ? sanitizeDuelSeedValue(customSeed) : generateFreshSeedCode('DUEL');
  dm.phase = 'lobby';
  state.duelMode = dm;
  state.runMode = 'duel';
  state.seedCode = dm.duelSeed;
  state.activeMutators = [];
  state.showTelemetry = false;

  const modal = document.getElementById('duel-lobby-modal');
  if (modal) modal.classList.remove('hidden');
  renderDuelLobbyUI();
}

function startDuelDraftPhase(seedOverride = null, fromNetwork = false) {
  const dm = ensureDuelStateObject();
  dm.duelSeed = sanitizeDuelSeedValue(seedOverride || dm.duelSeed);
  state.seedCode = dm.duelSeed;

  dm.seats = [createEmptyDuelSeat(0), createEmptyDuelSeat(1)];
  dm.roundNumber = 1;
  dm.draft = buildDuelDraftPool(dm.duelSeed);
  dm.arenas = dm.draft.arenas;
  dm.phase = 'draft';

  if (!fromNetwork && dm.connectionMode === 'p2p' && dm.p2pConnected && dm.localSeat === 0) {
    sendDuelPacket({ type: 'sync_draft_init', duelSeed: dm.duelSeed });
  }
  renderDuelLobbyUI();
}

function makeDuelDraftPick(category, itemIdx, fromNetwork = false) {
  if (!Number.isInteger(itemIdx) || itemIdx < 0) return false;
  const dm = ensureDuelStateObject();
  if (!dm.draft || dm.phase !== 'draft') return false;
  const currentStepIdx = dm.draft.stepIndex;
  const step = dm.draft.steps[currentStepIdx];
  if (!step || step.category !== category) return false;

  if (!fromNetwork && dm.connectionMode === 'p2p' && dm.localSeat !== step.seat) {
    if (typeof showToast === 'function') {
      showToast(`Waiting for Delver ${step.seat + 1} to pick!`, '⏳', 2200);
    }
    return false;
  }

  const poolKey = category === 'vessel'
    ? 'vessels'
    : (category === 'gambit' ? 'gambits' : (category === 'reserve' ? 'reserves' : 'cards'));
  const pool = dm.draft[poolKey];
  if (!pool || !pool[itemIdx] || pool[itemIdx].takenBy !== null) return false;

  pool[itemIdx].takenBy = step.seat;
  const seatObj = dm.seats[step.seat];
  const pickedId = pool[itemIdx].id;

  if (category === 'vessel') {
    seatObj.loadoutId = pickedId;
  } else if (category === 'gambit') {
    seatObj.draftedGambits.push(pickedId);
  } else if (category === 'reserve') {
    seatObj.draftedReserves.push(pickedId);
  } else if (category === 'card') {
    seatObj.draftedCards.push(pickedId);
  }

  if (typeof sfx !== 'undefined' && sfx && typeof sfx.playCardChime === 'function') {
    sfx.playCardChime();
  }

  if (!fromNetwork && dm.connectionMode === 'p2p') {
    sendDuelPacket({ type: 'draft_pick', category, itemIdx, stepIndex: currentStepIdx });
  }

  dm.draft.stepIndex++;
  if (dm.draft.stepIndex >= dm.draft.steps.length) {
    launchDuelRound(1, true);
  } else {
    renderDuelLobbyUI();
  }
  return true;
}

function autoCompleteDuelDraft(fromNetwork = false) {
  const dm = ensureDuelStateObject();
  if (!dm.draft || dm.phase !== 'draft') return;
  if (!fromNetwork && dm.connectionMode === 'p2p') {
    sendDuelPacket({ type: 'auto_draft' });
  }

  const rng = createLocalPrng(`AUTO_DRAFT::${dm.duelSeed}::${dm.draft.stepIndex}`);
  while (dm.phase === 'draft' && dm.draft.stepIndex < dm.draft.steps.length) {
    const step = dm.draft.steps[dm.draft.stepIndex];
    const poolKey = step.category === 'vessel'
      ? 'vessels'
      : (step.category === 'gambit' ? 'gambits' : (step.category === 'reserve' ? 'reserves' : 'cards'));
    const availIndices = [];
    dm.draft[poolKey].forEach((entry, idx) => {
      if (entry.takenBy === null) availIndices.push(idx);
    });
    if (availIndices.length === 0) break;
    const chosenIdx = availIndices[Math.floor(rng() * availIndices.length)];
    makeDuelDraftPick(step.category, chosenIdx, true);
  }
}

// ----------------------------------------------------------------------------
// 4. ROUND INITIALIZATION, PERSPECTIVE SWAP & TURN ENGINE
// ----------------------------------------------------------------------------
function buildDeterministicDuelParadoxKit(duelSeed, seatIdx) {
  const pRng = createLocalPrng(`C4_DUEL_PARADOX::${duelSeed || 'DUEL'}::SEAT${seatIdx}`);
  const startingGold = 2 + Math.floor(pRng() * 5);
  const startingMaxMana = 1 + (pRng() < 0.45 ? 1 : 0);
  const startingHandSize = 2 + (pRng() < 0.45 ? 1 : 0);
  const gambitKeys = typeof GAMBIT_CATALOG !== 'undefined'
    ? Object.keys(GAMBIT_CATALOG).filter((k) => !DUEL_EXCLUDED_GAMBITS.has(k) && (GAMBIT_CATALOG[k].tier || 1) <= 2)
    : ['plumb_bob', 'amber_flea'];
  const cardKeys = typeof CARD_CATALOG !== 'undefined'
    ? Object.keys(CARD_CATALOG).filter((k) => !DUEL_EXCLUDED_CARDS.has(k) && (CARD_CATALOG[k].tier || 1) <= 2)
    : ['pebble', 'pickaxe', 'petrified'];
  const reserveKeys = typeof RESERVE_CATALOG !== 'undefined'
    ? Object.keys(RESERVE_CATALOG).filter((k) => (RESERVE_CATALOG[k].tier || 1) <= 2)
    : ['loaded_die', 'anvil'];
  const shufG = seededShuffleArray(gambitKeys, pRng);
  const shufC = seededShuffleArray(cardKeys, pRng);
  const shufR = seededShuffleArray(reserveKeys, pRng);
  return {
    startingGold,
    startingMaxMana,
    startingHandSize,
    gambits: shufG.slice(0, 1),
    deck: shufC.slice(0, 2),
    reserves: shufR.slice(0, 1)
  };
}

function hydrateDuelSeatForRound(seatObj, roundNum) {
  const duelSeed = (state && state.duelMode && state.duelMode.duelSeed) ? state.duelMode.duelSeed : 'DUEL-7777';
  const vesselKit = seatObj.loadoutId === 'paradox'
    ? buildDeterministicDuelParadoxKit(duelSeed, seatObj.seatIdx)
    : (typeof getResolvedLoadoutKit === 'function' ? getResolvedLoadoutKit(seatObj.loadoutId, 'MEDIUM') : null);

  seatObj.gold = vesselKit ? Math.max(2, vesselKit.startingGold) : 4;
  seatObj.maxMana = Math.min(4, Math.max(2, (vesselKit ? vesselKit.startingMaxMana : 1) + 1));
  seatObj.mana = seatObj.maxMana;
  seatObj.handSize = Math.min(5, Math.max(3, (vesselKit ? vesselKit.startingHandSize : 2) + 1));

  // Combine 1 PvP-eligible signature starter Gambit (if space) + 2 Drafted Gambits
  const mergedGambits = [...seatObj.draftedGambits];
  if (vesselKit && Array.isArray(vesselKit.gambits)) {
    for (const gId of vesselKit.gambits) {
      if (!DUEL_EXCLUDED_GAMBITS.has(gId) && !mergedGambits.includes(gId) && mergedGambits.length < 3) {
        mergedGambits.push(gId);
      }
    }
  }
  seatObj.gambits = mergedGambits;
  seatObj.maxGambitSlots = Math.max(3, mergedGambits.length);

  const bonusStartMana =
    (mergedGambits.includes('jalapeno_overdrive') ? 1 : 0) +
    (mergedGambits.includes('sacred_heart_prism') ? 1 : 0) +
    (mergedGambits.includes('ouroboros_signet') ? 1 : 0) +
    (mergedGambits.includes('crown_of_magnificence') ? 1 : 0);
  seatObj.mana = seatObj.maxMana + bonusStartMana;

  const extraOpeningDraws =
    (mergedGambits.includes('jeweler_loupe') ? 1 : 0) +
    (mergedGambits.includes('crown_of_magnificence') ? 1 : 0);

  // Combine 2 signature starter cards + 5 Drafted Arcane Cards = 7-card tactical duel deck refreshed each round!
  const starterSignature = (vesselKit && Array.isArray(vesselKit.deck))
    ? vesselKit.deck.slice(0, 2)
    : ['pebble', 'pickaxe'];
  seatObj.masterDeck = [...seatObj.draftedCards, ...starterSignature];

  const roundRng = createLocalPrng(`${state.duelMode.duelSeed}::R${roundNum}::SEAT${seatObj.seatIdx}`);
  seatObj.drawPile = seededShuffleArray(seatObj.masterDeck, roundRng);
  seatObj.hand = [];
  seatObj.discardPile = [];
  const openingTarget = Math.min(5, seatObj.handSize + extraOpeningDraws);
  for (let i = 0; i < openingTarget && seatObj.drawPile.length > 0; i++) {
    seatObj.hand.push(seatObj.drawPile.pop());
  }

  // Refresh drafted Reserve Token each round (+1 Vessel starter reserve on Round 3 tiebreaker!)
  seatObj.reservePouch = [...seatObj.draftedReserves];
  if (roundNum >= 3 && vesselKit && Array.isArray(vesselKit.reserves) && vesselKit.reserves[0]) {
    seatObj.reservePouch.push(vesselKit.reserves[0]);
  }

  seatObj.turnNumber = 1;
  seatObj.catNineLivesUsed = false;
  seatObj.chalkBagUsedThisFloor = false;
  seatObj.auricPickUsedThisFloor = false;
  seatObj.ouroborosEchoUsedThisFloor = false;
  seatObj.phoenixCinderUsedThisFloor = false;
  seatObj.firstCol4DropDoneThisFloor = false;
  seatObj.col4GoldDropsThisFloor = 0;
  seatObj.firstCardCastDoneThisFloor = false;
  seatObj.shatterCounter = 0;
  seatObj.shroomDropCounter = 0;
  seatObj.dynamoDropCounter = 0;
  seatObj.lastDroppedCols = [];
  seatObj.lastDescDroppedCols = [];
  seatObj.lastPlayedCell = null;
}

function saveStateIntoDuelSeat(seatIdx) {
  const dm = ensureDuelStateObject();
  const s = dm.seats[seatIdx];
  if (!s) return;
  s.gold = state.gold;
  s.maxMana = state.maxMana;
  s.mana = state.mana;
  s.handSize = state.handSize;
  s.gambits = [...state.gambits];
  s.maxGambitSlots = state.maxGambitSlots;
  s.masterDeck = [...state.masterDeck];
  s.drawPile = [...state.drawPile];
  s.hand = [...state.hand];
  s.discardPile = [...state.discardPile];
  s.reservePouch = [...state.reservePouch];
  s.turnNumber = state.turnNumber;
  s.catNineLivesUsed = state.catNineLivesUsed;
  s.chalkBagUsedThisFloor = state.chalkBagUsedThisFloor;
  s.auricPickUsedThisFloor = state.auricPickUsedThisFloor;
  s.ouroborosEchoUsedThisFloor = state.ouroborosEchoUsedThisFloor;
  s.phoenixCinderUsedThisFloor = state.phoenixCinderUsedThisFloor;
  s.firstCol4DropDoneThisFloor = state.firstCol4DropDoneThisFloor;
  s.col4GoldDropsThisFloor = state.col4GoldDropsThisFloor;
  s.firstCardCastDoneThisFloor = state.firstCardCastDoneThisFloor;
  s.shatterCounter = state.shatterCounter;
  s.shroomDropCounter = state.shroomDropCounter;
  s.dynamoDropCounter = state.dynamoDropCounter;
  s.lastDroppedCols = [...state.lastDroppedCols];
  s.lastDescDroppedCols = [...state.lastDescDroppedCols];
  s.lastPlayedCell = Array.isArray(state.lastPlayedCell) ? [...state.lastPlayedCell] : null;
  if (!(dm.connectionMode === 'p2p' && dm.localSeat !== seatIdx)) {
    s.telemetryMutedByUser = !!state.telemetryMutedByUser;
  }
}

function applyDuelSeatOntoState(seatIdx) {
  const dm = ensureDuelStateObject();
  const s = dm.seats[seatIdx];
  if (!s) return;
  dm.activeSeat = seatIdx;
  state.loadoutId = s.loadoutId;
  state.gold = s.gold;
  state.maxMana = s.maxMana;
  state.mana = s.mana;
  state.handSize = s.handSize;
  state.gambits = [...s.gambits];
  state.maxGambitSlots = s.maxGambitSlots;
  state.masterDeck = [...s.masterDeck];
  state.drawPile = [...s.drawPile];
  state.hand = [...s.hand];
  state.discardPile = [...s.discardPile];
  state.reservePouch = [...s.reservePouch];
  state.reservePouchUnlocked = true;
  state.turnNumber = s.turnNumber;
  state.catNineLivesUsed = s.catNineLivesUsed;
  state.chalkBagUsedThisFloor = s.chalkBagUsedThisFloor;
  state.auricPickUsedThisFloor = s.auricPickUsedThisFloor;
  state.ouroborosEchoUsedThisFloor = s.ouroborosEchoUsedThisFloor;
  state.phoenixCinderUsedThisFloor = s.phoenixCinderUsedThisFloor;
  state.firstCol4DropDoneThisFloor = s.firstCol4DropDoneThisFloor;
  state.col4GoldDropsThisFloor = s.col4GoldDropsThisFloor;
  state.firstCardCastDoneThisFloor = s.firstCardCastDoneThisFloor;
  state.shatterCounter = s.shatterCounter;
  state.shroomDropCounter = s.shroomDropCounter;
  state.dynamoDropCounter = s.dynamoDropCounter;
  state.lastDroppedCols = [...s.lastDroppedCols];
  state.lastDescDroppedCols = [...s.lastDescDroppedCols];
  state.lastPlayedCell = Array.isArray(s.lastPlayedCell) ? [...s.lastPlayedCell] : null;
  state.lastActionWasDrop = false;
  state.showTelemetry = false;
  const teleSeat = dm.connectionMode === 'p2p' ? dm.seats[dm.localSeat] : s;
  state.telemetryMutedByUser = teleSeat ? !!teleSeat.telemetryMutedByUser : false;

  state.cardsCastThisTurn = 0;
  state.bellowsTriggeredThisTurn = false;
  state.bloodletterHealCountThisTurn = 0;
  state.crimsonChaliceHealThisTurn = 0;
  state.daliDiscountUsedThisTurn = false;
  state.lodestoneRingUsedThisTurn = false;
  state.blastGogglesUsedThisTurn = false;

  // Tint ghost hover token to match the active Delver's team color (Amber vs Teal)
  if (typeof ghostMat !== 'undefined' && ghostMat) {
    if (seatIdx === 1) {
      ghostMat.color.setHex(0x2dd4bf);
      ghostMat.emissive.setHex(0x0d9488);
    } else {
      ghostMat.color.setHex(0xfde047);
      ghostMat.emissive.setHex(0xf59e0b);
    }
  }
}

function flipBoardPerspectiveInPlace() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (state.board[r][c] === PLAYER) state.board[r][c] = AI;
      else if (state.board[r][c] === AI) state.board[r][c] = PLAYER;
      const m = state.meshes && state.meshes[r] ? state.meshes[r][c] : null;
      if (m && m.userData) {
        m.userData.type = state.board[r][c];
      }
    }
  }
}

function syncDuelTokenMaterialsAndScales() {
  const dm = ensureDuelStateObject();
  const oppSeatIdx = dm.activeSeat === 0 ? 1 : 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[r] ? state.board[r][c] : EMPTY;
      const m = state.meshes && state.meshes[r] ? state.meshes[r][c] : null;
      if (!m) continue;
      if (typeof getTokenMaterial === 'function') {
        m.material = getTokenMaterial(cell);
      }
      if (cell === PLAYER || cell === AI) {
        const ownerSeat = cell === PLAYER ? dm.activeSeat : oppSeatIdx;
        const ownerHasShroom = !!(dm.seats[ownerSeat] && dm.seats[ownerSeat].gambits.includes('shrinking_shroom'));
        if (ownerHasShroom) m.scale.set(0.68, 0.68, 0.85);
        else m.scale.set(1, 1, 1);
      } else {
        m.scale.set(1, 1, 1);
      }
    }
  }
}

function launchDuelRound(roundNum = 1, fromNetwork = false) {
  const dm = ensureDuelStateObject();
  const wasPlayingSameRound = (dm.phase === 'playing' && dm.roundNumber === roundNum);
  resetDuelActionSyncCounters();
  dm.roundNumber = roundNum;
  dm.phase = 'playing';
  // Round 1: P1 starts; Round 2: P2 starts; Round 3: P1 starts (or loser of R2 starts!)
  dm.roundStarterSeat = roundNum % 2 === 1 ? 0 : 1;

  document.getElementById('duel-lobby-modal')?.classList.add('hidden');
  document.getElementById('duel-round-modal')?.classList.add('hidden');
  document.getElementById('gameover-modal')?.classList.add('hidden');

  if (!fromNetwork && dm.connectionMode === 'p2p') {
    sendDuelPacket({ type: 'next_round', roundNumber: roundNum, forceRestart: wasPlayingSameRound });
  }

  hydrateDuelSeatForRound(dm.seats[0], roundNum);
  hydrateDuelSeatForRound(dm.seats[1], roundNum);

  if (typeof setActiveBoardCols === 'function') setActiveBoardCols(7);
  state.activeMutators = [];
  state.showTelemetry = false;
  state.lastPlayedCell = null;
  state.lastActionWasDrop = false;
  state.difficulty = 'MEDIUM';
  state.floorIdx = Math.min(14, (roundNum - 1) * 3 + 2);
  state.isCylinderPhase = false;
  state.etherealPlaneActive = false;
  state.voidFlamePurged = false;
  state.gameOver = false;
  state.busy = false;
  state.turn = PLAYER;
  state.previewCol = -1;
  state.selectedCardIdx = null;
  state.selectedReserveIdx = null;

  reseedForStage(`duel:${dm.duelSeed}:round:${roundNum}`);

  // Build deterministic Round Arena Topology
  const arenaSpec = (dm.arenas && dm.arenas[roundNum - 1]) || { topoId: 'classic_grid', enchantCount: 4 };
  let topoObj = null;
  if (arenaSpec.topoId !== 'classic_grid' && typeof BOARD_TOPOLOGIES !== 'undefined') {
    const found = BOARD_TOPOLOGIES.find((t) => t.id === arenaSpec.topoId);
    if (found) {
      topoObj = {
        id: found.id,
        name: found.name,
        icon: found.icon,
        desc: found.desc,
        loreDesc: found.loreDesc || found.desc,
        isProcedural: true,
        isAsymmetrical: false,
        mask: found.buildMask()
      };
    }
  }
  if (!topoObj) {
    topoObj = {
      id: 'classic_grid',
      name: 'Classic 7x6 Cavern Grid',
      icon: '📐',
      desc: 'Standard 42-slot subterranean Connect 4 arena.',
      loreDesc: 'An uncarved ancestral Connect 4 frame where every column stands open.',
      isProcedural: false,
      isAsymmetrical: false,
      mask: createGrid(ROWS, COLS, true)
    };
  }

  state.currentTopology = topoObj;
  state.boardMask = topoObj.mask;
  state.persistentEnchantCount = arenaSpec.enchantCount || 4;
  state.nextFloorModifiers = createDefaultFloorModifiers();

  state._matchSessionId = (state._matchSessionId || 0) + 1;
  if (typeof clearActive3DVFX === 'function') clearActive3DVFX();
  clearThreeGroup(tokensGroup);
  state.board = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => (topoObj.mask[r][c] ? EMPTY : VOID_CELL))
  );
  state.meshes = createGrid(ROWS, COLS, null);
  rebuild3DBoardGeometry(topoObj.mask);

  dm.webOwnerGrid = createGrid(ROWS, COLS, null);
  applyDuelSeatOntoState(dm.roundStarterSeat);
  generateSlotEnchantments();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (state.enchantGrid[r][c] === ENCHANT_TYPES.WEB) {
        dm.webOwnerGrid[r][c] = dm.seats[dm.roundStarterSeat].gambits.includes('spider_brooch')
          ? dm.roundStarterSeat
          : 'arena';
      }
    }
  }

  // Ensure non-starting duelist also receives their slot-spawning Relics & Paradox Wild Amplifier upgrade!
  const otherSeatIdx = dm.roundStarterSeat === 0 ? 1 : 0;
  const otherSeat = dm.seats[otherSeatIdx];
  if (otherSeat) {
    const getOpenEnchantCoords = () => {
      const open = [];
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.boardMask[r][c] && !(r === 0 && c === 3) && state.enchantGrid[r][c] === ENCHANT_TYPES.NONE) {
            open.push([r, c]);
          }
        }
      }
      return open;
    };
    const spawnOtherRing = (eType, webOwner = null) => {
      const open = getOpenEnchantCoords();
      if (open.length === 0) return;
      const [er, ec] = open[Math.floor(gameRandom() * open.length)];
      state.enchantGrid[er][ec] = eType;
      if (eType === ENCHANT_TYPES.WEB) dm.webOwnerGrid[er][ec] = webOwner;
    };
    if (otherSeat.gambits.includes('miner_helmet')) {
      const baseTypes = [ENCHANT_TYPES.GILDED, ENCHANT_TYPES.SPICE, ENCHANT_TYPES.AMPLIFIER, ENCHANT_TYPES.WEB];
      const pickT = baseTypes[Math.floor(gameRandom() * baseTypes.length)];
      spawnOtherRing(pickT, pickT === ENCHANT_TYPES.WEB ? 'arena' : null);
    }
    if (otherSeat.gambits.includes('amber_flea')) spawnOtherRing(ENCHANT_TYPES.GILDED);
    if (otherSeat.gambits.includes('sacred_heart_prism')) spawnOtherRing(ENCHANT_TYPES.AMPLIFIER);
    if (otherSeat.gambits.includes('spider_brooch')) {
      spawnOtherRing(ENCHANT_TYPES.WEB, otherSeatIdx);
      spawnOtherRing(ENCHANT_TYPES.WEB, otherSeatIdx);
    }
    if (otherSeat.gambits.includes('crown_of_magnificence')) {
      spawnOtherRing(ENCHANT_TYPES.GILDED);
      spawnOtherRing(ENCHANT_TYPES.SPICE);
    }
    if (otherSeat.loadoutId === 'paradox') {
      const nonAmp = [];
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.boardMask[r][c] && !(r === 0 && c === 3) && state.enchantGrid[r][c] !== ENCHANT_TYPES.AMPLIFIER) {
            nonAmp.push([r, c]);
          }
        }
      }
      if (nonAmp.length > 0) {
        const [pr, pc] = nonAmp[Math.floor(gameRandom() * nonAmp.length)];
        state.enchantGrid[pr][pc] = ENCHANT_TYPES.AMPLIFIER;
        dm.webOwnerGrid[pr][pc] = null;
      }
    }
    rebuildEnchantmentRings();
  }

  // Bastion bedrock blocker support if either duelist drafted Bastion
  if (dm.seats[0].loadoutId === 'bastion' || dm.seats[1].loadoutId === 'bastion') {
    const c = 3;
    const r = aiEngine.getAvailableRow(state.board, c);
    if (r !== -1) spawnTokenMesh(r, c, STONE);
  }

  state.stability = 18;
  if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
    bgm.setMode(roundNum === 3 ? 'boss3' : 'cavern');
  }

  if (typeof clearActionSelection === 'function') clearActionSelection();
  updateHUD();
  updateDuelStatusBanner();
  updateTelemetryBadges();

  const starterVessel = LOADOUT_CATALOG[dm.seats[dm.activeSeat].loadoutId];
  if (typeof showToast === 'function') {
    showToast(
      `⚔️ Round ${roundNum}/3 • ${dm.seats[dm.activeSeat].shortLabel} (${starterVessel ? starterVessel.shortName : 'Delver'}) Leads!`,
      topoObj.icon,
      3600
    );
  }
}

function updateDuelStatusBanner() {
  if (!isDuelModeActive()) return;
  const dm = state.duelMode;
  const activeSeatObj = dm.seats[dm.activeSeat];
  const vessel = typeof LOADOUT_CATALOG !== 'undefined' ? LOADOUT_CATALOG[activeSeatObj.loadoutId] : null;
  const vName = vessel ? (vessel.shortName || vessel.name) : `Delver ${dm.activeSeat + 1}`;
  if (dm.connectionMode === 'p2p' && dm.localSeat !== dm.activeSeat) {
    setStatusBanner(false, `📡 Waiting for ${activeSeatObj.shortLabel} (${vName}) to make a move...`);
  } else {
    setStatusBanner(
      dm.activeSeat === 0,
      `${activeSeatObj.shortLabel} ${vName}'s Turn • Cast spells or drop a token!`
    );
  }
}

function broadcastDuelGameplayActionIfNeeded(col, actionOverrides = null) {
  if (!isDuelModeActive() || _duelIsApplyingRemote) return;
  const dm = state.duelMode;
  if (dm.connectionMode !== 'p2p' || dm.localSeat !== dm.activeSeat) return;
  _duelLocalActionSeq += 1;
  sendDuelPacket({
    type: 'gameplay_action',
    seat: dm.activeSeat,
    roundNumber: dm.roundNumber,
    actionSeq: _duelLocalActionSeq,
    col,
    cardIdx: (actionOverrides && actionOverrides.cardIdx !== undefined) ? actionOverrides.cardIdx : state.selectedCardIdx,
    reserveIdx: (actionOverrides && actionOverrides.reserveIdx !== undefined) ? actionOverrides.reserveIdx : state.selectedReserveIdx,
    rngStateBefore: (actionOverrides && actionOverrides.rngStateBefore !== undefined) ? actionOverrides.rngStateBefore : state.rngState
  });
}

function advanceDuelTurn() {
  const dm = ensureDuelStateObject();
  if (!dm.active || state.gameOver) return;

  // Check if active player won or accidentally created opponent Connect-4
  const pWin = aiEngine.findWinningLine(state.board, PLAYER);
  if (pWin) {
    handleDuelRoundVictory(dm.activeSeat, pWin);
    return;
  }
  const oppSeatIdx = dm.activeSeat === 0 ? 1 : 0;
  const oppWin = aiEngine.findWinningLine(state.board, AI);
  if (oppWin) {
    // Check if defending player's Nine Lives triggers!
    const activePlayerNineLives = dm.seats[dm.activeSeat];
    if (activePlayerNineLives.gambits.includes('obsidian_cat') && !activePlayerNineLives.catNineLivesUsed) {
      activePlayerNineLives.catNineLivesUsed = true;
      state.catNineLivesUsed = true;
      const [winR, winC] = oppWin[oppWin.length - 1];
      state.board[winR][winC] = EMPTY;
      applyColumnGravity(winC);
      rebuildBoardMeshes([winC]);
      sfx.playCatMeowSlash(true);
      showToast('🐈‍⬛ NINE LIVES! Obsidian Cat shattered the winning 4th token!', '🐈‍⬛', 3800);
    } else {
      handleDuelRoundVictory(oppSeatIdx, oppWin);
      return;
    }
  }

  if (aiEngine.isBoardFull(state.board)) {
    handleDuelRoundStalemate();
    return;
  }

  // Decrement shared Seismic Stability timer
  state.stability--;
  const cinderOwnerIdx = [dm.activeSeat, oppSeatIdx].find(
    (idx) => dm.seats[idx] && dm.seats[idx].gambits.includes('phoenix_cinder') && !dm.seats[idx].phoenixCinderUsedThisFloor
  );
  if (state.stability <= 0 && cinderOwnerIdx !== undefined) {
    dm.seats[cinderOwnerIdx].phoenixCinderUsedThisFloor = true;
    if (cinderOwnerIdx === dm.activeSeat) {
      state.phoenixCinderUsedThisFloor = true;
      state.gold += 3;
    } else {
      dm.seats[cinderOwnerIdx].gold += 3;
    }
    state.stability = 5;
    const targetPieceType = cinderOwnerIdx === dm.activeSeat ? AI : PLAYER;
    const foeCells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c] === targetPieceType || state.board[r][c] === STONE) foeCells.push([r, c]);
      }
    }
    const picks = seededShuffleArray(foeCells).slice(0, 2);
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
      if (typeof onTokenShattered === 'function') onTokenShattered(picks.length);
    }
    if (typeof sfx !== 'undefined' && sfx && typeof sfx.playHibachiSizzle === 'function') sfx.playHibachiSizzle();
    showToast(`🔥 PHOENIX CINDER! ${dm.seats[cinderOwnerIdx].shortLabel} prevented collapse (+5 Stab, +$3 & blasted ${picks.length} blocker(s))!`, '🔥', 4500);
  } else if (state.stability <= 0) {
    const validCols = getPlayableColumns();
    if (validCols.length > 0) {
      const collapseCol = validCols[Math.floor(gameRandom() * validCols.length)];
      const cr = aiEngine.getAvailableRow(state.board, collapseCol);
      if (cr !== -1) {
        spawn3DColumnBeam(collapseCol, 0x78716c, 0.42, 460, false);
        spawnTokenMesh(cr, collapseCol, STONE);
        showToast(`🌋 Seismic Collapse dropped Petrified Stone in Col ${collapseCol + 1}!`, '🪨', 3200);
      }
    }
    if (aiEngine.isBoardFull(state.board)) {
      handleDuelRoundStalemate();
      return;
    }
  }

  // Save outgoing seat state, swap perspective, and load incoming seat!
  saveStateIntoDuelSeat(dm.activeSeat);
  const nextSeat = dm.activeSeat === 0 ? 1 : 0;
  flipBoardPerspectiveInPlace();
  applyDuelSeatOntoState(nextSeat);

  // Incoming seat start-of-turn mana & draw
  state.turnNumber++;
  state.mana = Math.min(state.maxMana, state.mana + 1);
  drawCards(1);
  dm.seats[nextSeat].turnNumber = state.turnNumber;
  dm.seats[nextSeat].mana = state.mana;
  dm.seats[nextSeat].hand = [...state.hand];
  dm.seats[nextSeat].drawPile = [...state.drawPile];

  state.turn = PLAYER;
  state.busy = false;
  clearActionSelection();
  updateColumnPreviewVisual(-1);
  // Update token materials & per-owner Shrinking Shroom scales in place without lifting settled tokens
  syncDuelTokenMaterialsAndScales();
  updateHUD();
  updateDuelStatusBanner();
  updateTelemetryBadges();
  if (_duelRemoteActionQueue.length > 0) {
    drainDuelRemoteActionQueue();
  }
}

function handleDuelRoundVictory(winningSeatIdx, winLine) {
  const dm = ensureDuelStateObject();
  if (dm.phase !== 'playing') return;

  // Check if the defending seat holds an unused Obsidian Cat (Nine Lives) Relic!
  const losingSeatIdx = winningSeatIdx === 0 ? 1 : 0;
  const losingSeat = dm.seats[losingSeatIdx];
  if (
    losingSeat &&
    Array.isArray(losingSeat.gambits) &&
    losingSeat.gambits.includes('obsidian_cat') &&
    !losingSeat.catNineLivesUsed &&
    Array.isArray(winLine) &&
    winLine.length > 0
  ) {
    losingSeat.catNineLivesUsed = true;
    if (dm.activeSeat === losingSeatIdx) {
      state.catNineLivesUsed = true;
    }
    const [winR, winC] = winLine[winLine.length - 1];
    state.board[winR][winC] = EMPTY;
    applyColumnGravity(winC);
    rebuildBoardMeshes([winC]);
    syncDuelTokenMaterialsAndScales();
    if (typeof onTokenShattered === 'function') onTokenShattered(1);
    if (typeof sfx !== 'undefined' && sfx && typeof sfx.playCatMeowSlash === 'function') {
      sfx.playCatMeowSlash(true);
    }
    spawn3DShockwaveRing(winR, winC, 0xfacc15, 2.8, 520);
    spawn3DParticleBurst(winR, winC, 0xa855f7, 20, 0.15, 540, 'cone');
    showToast(
      `🐈‍⬛ NINE LIVES! ${losingSeat.shortLabel}'s Obsidian Cat shattered the winning 4th token!`,
      '🐈‍⬛',
      4200
    );
    // Re-verify if a 5-in-a-row, dual Connect-4, or gravity cascade still forms a win!
    const residualActiveWin = aiEngine.findWinningLine(state.board, PLAYER);
    if (residualActiveWin) {
      handleDuelRoundVictory(dm.activeSeat, residualActiveWin);
      return;
    }
    const oppIdx = dm.activeSeat === 0 ? 1 : 0;
    const residualOppWin = aiEngine.findWinningLine(state.board, AI);
    if (residualOppWin) {
      handleDuelRoundVictory(oppIdx, residualOppWin);
      return;
    }
    if (aiEngine.isBoardFull(state.board)) {
      handleDuelRoundStalemate();
      return;
    }
    // If active player's drop/reserve triggered this, hand off turn to defender; if spell cast, keep turn going
    if (state.lastActionWasDrop) {
      advanceDuelTurn();
    } else {
      state.busy = false;
      updateHUD();
      updateDuelStatusBanner();
      updateTelemetryBadges();
      if (_duelRemoteActionQueue.length > 0) drainDuelRemoteActionQueue();
    }
    return;
  }

  dm.phase = 'round_over';
  state.gameOver = true;
  state.busy = true;

  if (typeof recordLastWinLineStat === 'function') {
    recordLastWinLineStat(winLine);
  }
  if (typeof highlightWinningLine === 'function' && Array.isArray(winLine)) {
    highlightWinningLine(winLine);
  }
  sfx.playResultChime(true);
  triggerHaptic([45, 30, 75]);

  dm.seats[winningSeatIdx].wins += 1;
  updateHUD();

  const p1Wins = dm.seats[0].wins;
  const p2Wins = dm.seats[1].wins;
  const winSeat = dm.seats[winningSeatIdx];
  const winVessel = LOADOUT_CATALOG[winSeat.loadoutId];
  const winName = `${winSeat.shortLabel} (${winVessel ? winVessel.shortName : 'Delver'})`;
  const duelWinEpoch = state._matchSessionId || 0;

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== duelWinEpoch || !isDuelModeActive()) return;
    if (p1Wins >= DUEL_SERIES_TARGET_WINS || p2Wins >= DUEL_SERIES_TARGET_WINS) {
      dm.phase = 'series_over';
      showGameOverModal(
        true,
        `${winName} Claims the Series (${p1Wins}–${p2Wins})!`,
        `${winName} conquered the Best-of-3 Subterranean Draft Duel across warped cavern topologies!`
      );
      return;
    }

    showDuelRoundIntermissionModal(
      `${winName} Wins Round ${dm.roundNumber}!`,
      `Series Score: 🟡 P1 (${p1Wins}) — (${p2Wins}) P2 🔵 • Prepare for Round ${dm.roundNumber + 1}!`
    );
  }, 900);
}

function handleDuelRoundStalemate() {
  const dm = ensureDuelStateObject();
  if (dm.phase !== 'playing') return;
  dm.phase = 'round_over';
  state.gameOver = true;
  state.busy = true;
  sfx.playCurseBuzzer();
  const staleEpoch = state._matchSessionId || 0;

  setTimeout(() => {
    if ((state._matchSessionId || 0) !== staleEpoch || !isDuelModeActive()) return;
    showDuelRoundIntermissionModal(
      `Round ${dm.roundNumber} Stalemate!`,
      `Every slot filled without a Connect 4! Replaying Round ${dm.roundNumber} with fresh hands.`
    );
  }, 800);
}

function showDuelRoundIntermissionModal(heading, subtext) {
  const dm = ensureDuelStateObject();
  const modal = document.getElementById('duel-round-modal');
  const titleEl = document.getElementById('duel-round-title');
  const bodyEl = document.getElementById('duel-round-body');
  const nextBtn = document.getElementById('duel-next-round-btn');
  if (titleEl) titleEl.textContent = heading;
  if (bodyEl) bodyEl.textContent = subtext;

  const targetRound = heading.includes('Stalemate') ? dm.roundNumber : (dm.roundNumber + 1);
  if (nextBtn) {
    nextBtn.textContent = `⚔️ Launch Round ${targetRound} →`;
    nextBtn.onclick = () => {
      launchDuelRound(targetRound, false);
    };
  }
  if (modal) modal.classList.remove('hidden');
}

function exitDuelModeToTitle() {
  teardownDuelNetwork();
  if (typeof state !== 'undefined' && state) {
    state.duelMode = createInactiveDuelState();
    state.runMode = 'standard';
  }
  if (typeof ghostMat !== 'undefined' && ghostMat) {
    ghostMat.color.setHex(0xfde047);
    ghostMat.emissive.setHex(0xf59e0b);
  }
  document.getElementById('duel-lobby-modal')?.classList.add('hidden');
  document.getElementById('duel-round-modal')?.classList.add('hidden');
  document.getElementById('gameover-modal')?.classList.add('hidden');
  if (typeof returnToTitleScreen === 'function') {
    returnToTitleScreen();
  }
}

// ----------------------------------------------------------------------------
// 5. DUEL LOBBY & SNAKE DRAFT DOM RENDERER
// ----------------------------------------------------------------------------
function renderDuelLobbyUI() {
  const container = document.getElementById('duel-lobby-content');
  if (!container) return;
  const dm = ensureDuelStateObject();

  if (dm.phase === 'lobby') {
    const isP2P = dm.connectionMode === 'p2p';
    container.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="grid grid-cols-2 gap-2">
          <button type="button" id="duel-tab-local" class="py-2.5 px-3 rounded-2xl font-display font-bold text-xs border transition ${
            !isP2P
              ? 'bg-amber-400 text-stone-950 border-amber-200 shadow-md'
              : 'bg-stone-900/90 text-slate-300 border-white/10'
          }">🛋️ Local Pass &amp; Play</button>
          <button type="button" id="duel-tab-p2p" class="py-2.5 px-3 rounded-2xl font-display font-bold text-xs border transition ${
            isP2P
              ? 'bg-teal-400 text-stone-950 border-teal-200 shadow-md'
              : 'bg-stone-900/90 text-slate-300 border-white/10'
          }">📡 P2P Room Code</button>
        </div>

        <div class="p-3 rounded-2xl bg-stone-950/90 border border-amber-400/35 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-mono-code uppercase tracking-wider text-amber-300 font-bold">Shared Draft Seed</span>
            <button type="button" id="duel-reroll-seed-btn" class="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-mono-code text-[10px] font-bold active:scale-95">🎲 Random Seed</button>
          </div>
          <input id="duel-seed-input" type="text" value="${escapeHtmlEntities(sanitizeDuelSeedValue(dm.duelSeed))}" maxlength="24"
            class="w-full px-3 py-2 rounded-xl bg-stone-900 border border-white/15 font-mono-code font-bold text-xs text-amber-200 uppercase tracking-wider focus:outline-none focus:border-amber-400" />
          <p class="text-[10px] text-slate-400 leading-snug">
            Both Delvers snake-draft 1 Vessel, 2 Gambit Relics, 1 Tactical Reserve, and 5 Arcane Cards for a Best-of-3 Cavern Series.
          </p>
        </div>

        ${!isP2P ? `
          <button type="button" id="duel-begin-local-draft-btn" class="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-teal-400 text-stone-950 font-display font-bold text-xs sm:text-sm uppercase tracking-wider shadow-lg active:scale-[0.98] transition">
            ⚔️ Begin Local Snake Draft →
          </button>
        ` : `
          <div class="p-3 rounded-2xl bg-stone-950/90 border border-teal-400/40 space-y-2.5">
            <div class="text-[10px] font-mono-code uppercase tracking-wider text-teal-300 font-bold">
              ⚡ Option A: Same-Browser 2-Tab Instant Link
            </div>
            ${window.location && window.location.protocol === 'file:' ? `
              <p class="text-[9px] font-mono-code text-amber-300/90 bg-amber-950/50 border border-amber-400/30 rounded-lg px-2 py-1 leading-snug">
                ⚠️ Local file:// mode isolates tabs in some browsers—if PIN link doesn't connect, use Option B (WebRTC Codes) below.
              </p>
            ` : ''}
            <div class="flex items-center gap-1.5">
              <input id="duel-pin-input" type="text" value="${escapeHtmlEntities(sanitizeDuelPinValue(_duelRoomPin || '4829'))}" maxlength="8" placeholder="PIN"
                class="w-24 px-2.5 py-1.5 rounded-xl bg-stone-900 border border-white/15 font-mono-code font-bold text-xs text-teal-200 text-center uppercase" />
              <button type="button" id="duel-tab-host-btn" class="flex-1 py-1.5 px-2.5 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-200 font-mono-code font-bold text-[10px] active:scale-95">Host PIN (P1)</button>
              <button type="button" id="duel-tab-join-btn" class="flex-1 py-1.5 px-2.5 rounded-xl bg-teal-500/25 border border-teal-400/50 text-teal-200 font-mono-code font-bold text-[10px] active:scale-95">Join PIN (P2)</button>
            </div>

            <div class="border-t border-white/10 pt-2.5 space-y-2">
              <div class="text-[10px] font-mono-code uppercase tracking-wider text-amber-300 font-bold">
                🌐 Option B: Cross-Device Serverless WebRTC Codes
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" id="duel-rtc-create-offer-btn" class="py-2 px-2.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono-code font-bold text-[10px] active:scale-95">1. Host: Create Invite</button>
                <button type="button" id="duel-rtc-copy-code-btn" class="py-2 px-2.5 rounded-xl bg-stone-800 border border-white/15 text-slate-200 font-mono-code font-bold text-[10px] active:scale-95">📋 Copy My Code</button>
              </div>
              <textarea id="duel-rtc-my-code" rows="2" readonly placeholder="Your generated Invite or Answer code will appear here..."
                class="w-full p-2 rounded-xl bg-stone-900/90 border border-white/10 font-mono-code text-[9px] text-teal-200 resize-none"></textarea>

              <textarea id="duel-rtc-remote-code" rows="2" placeholder="Paste friend's C4OFFER-... or C4ANS-... code here..."
                class="w-full p-2 rounded-xl bg-stone-900 border border-teal-500/35 font-mono-code text-[9px] text-amber-100 resize-none"></textarea>
              <div class="grid grid-cols-2 gap-1.5">
                <button type="button" id="duel-rtc-guest-join-btn" class="py-2 px-2.5 rounded-xl bg-teal-500/25 border border-teal-400/50 text-teal-200 font-mono-code font-bold text-[10px] active:scale-95">2. Guest: Paste Invite</button>
                <button type="button" id="duel-rtc-host-link-btn" class="py-2 px-2.5 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-mono-code font-bold text-[10px] active:scale-95">3. Host: Paste Answer</button>
              </div>
              <div id="duel-rtc-status" class="text-[10px] font-mono-code text-slate-400 text-center">
                Status: ${dm.p2pConnected ? '🟢 Connected!' : '⏳ Awaiting Peer Handshake'}
              </div>
            </div>
          </div>
        `}
      </div>
    `;

    document.getElementById('duel-tab-local')?.addEventListener('click', () => {
      teardownDuelNetwork();
      dm.connectionMode = 'local';
      renderDuelLobbyUI();
    });
    document.getElementById('duel-tab-p2p')?.addEventListener('click', () => {
      dm.connectionMode = 'p2p';
      renderDuelLobbyUI();
    });
    document.getElementById('duel-seed-input')?.addEventListener('input', (e) => {
      dm.duelSeed = normalizeSeedCode(e.target.value) || 'DUEL-7777';
    });
    document.getElementById('duel-reroll-seed-btn')?.addEventListener('click', () => {
      dm.duelSeed = generateFreshSeedCode('DUEL');
      if (typeof sfx !== 'undefined' && sfx) sfx.playDiceClatter(true);
      renderDuelLobbyUI();
    });
    document.getElementById('duel-begin-local-draft-btn')?.addEventListener('click', () => {
      const inp = document.getElementById('duel-seed-input');
      if (inp && inp.value) dm.duelSeed = normalizeSeedCode(inp.value) || dm.duelSeed;
      startDuelDraftPhase(dm.duelSeed, false);
    });

    // Same-browser 2-tab BroadcastChannel handlers
    document.getElementById('duel-tab-host-btn')?.addEventListener('click', () => {
      const cleanPin = sanitizeDuelPinValue(document.getElementById('duel-pin-input')?.value || '4829');
      try {
        startInstantTabChannel(cleanPin, true);
        const st = document.getElementById('duel-rtc-status');
        if (st) st.textContent = `🟡 Hosting Room PIN ${cleanPin} — Open another tab & click Join PIN!`;
      } catch (err) {
        if (typeof showToast === 'function') showToast(err.message, '⚠️');
      }
    });
    document.getElementById('duel-tab-join-btn')?.addEventListener('click', () => {
      const cleanPin = sanitizeDuelPinValue(document.getElementById('duel-pin-input')?.value || '4829');
      try {
        startInstantTabChannel(cleanPin, false);
        const st = document.getElementById('duel-rtc-status');
        if (st) st.textContent = `🔵 Searching for Host on PIN ${cleanPin}...`;
      } catch (err) {
        if (typeof showToast === 'function') showToast(err.message, '⚠️');
      }
    });

    // Serverless WebRTC handlers
    document.getElementById('duel-rtc-create-offer-btn')?.addEventListener('click', async () => {
      const st = document.getElementById('duel-rtc-status');
      const outBox = document.getElementById('duel-rtc-my-code');
      if (st) st.textContent = '⏳ Gathering WebRTC ICE candidates...';
      try {
        const code = await hostCreateWebRtcOffer();
        if (outBox) outBox.value = code;
        if (st) st.textContent = '✅ Invite created! Copy & send to Guest, then paste their Answer.';
      } catch (err) {
        if (st) st.textContent = `⚠️ ${err.message}`;
      }
    });
    document.getElementById('duel-rtc-copy-code-btn')?.addEventListener('click', async () => {
      const outBox = document.getElementById('duel-rtc-my-code');
      if (outBox && outBox.value) {
        const ok = await copyTextToClipboard(outBox.value);
        if (ok && typeof showToast === 'function') showToast('📋 P2P Room Code copied!', '📡', 2500);
      }
    });
    document.getElementById('duel-rtc-guest-join-btn')?.addEventListener('click', async () => {
      const rem = document.getElementById('duel-rtc-remote-code')?.value || '';
      const outBox = document.getElementById('duel-rtc-my-code');
      const st = document.getElementById('duel-rtc-status');
      if (st) st.textContent = '⏳ Accepting Invite & generating Answer...';
      try {
        const ans = await guestAcceptWebRtcOffer(rem);
        if (outBox) outBox.value = ans;
        if (st) st.textContent = '✅ Answer ready! Copy "My Code" above and send it back to Host.';
      } catch (err) {
        if (st) st.textContent = `⚠️ ${err.message}`;
      }
    });
    document.getElementById('duel-rtc-host-link-btn')?.addEventListener('click', async () => {
      const rem = document.getElementById('duel-rtc-remote-code')?.value || '';
      const st = document.getElementById('duel-rtc-status');
      try {
        await hostAcceptWebRtcAnswer(rem);
        if (st) st.textContent = '🟢 Handshake accepted! Opening DataChannel...';
      } catch (err) {
        if (st) st.textContent = `⚠️ ${err.message}`;
      }
    });
    return;
  }

  // Phase: Snake Draft
  const draft = dm.draft;
  const step = draft.steps[draft.stepIndex];
  if (!step) return;

  const isP1Turn = step.seat === 0;
  const p1 = dm.seats[0];
  const p2 = dm.seats[1];
  const p1V = LOADOUT_CATALOG[p1.loadoutId];
  const p2V = LOADOUT_CATALOG[p2.loadoutId];
  const waitingForPeer = dm.connectionMode === 'p2p' && dm.localSeat !== step.seat;

  const poolKey = step.category === 'vessel'
    ? 'vessels'
    : (step.category === 'gambit' ? 'gambits' : (step.category === 'reserve' ? 'reserves' : 'cards'));
  const pool = draft[poolKey];

  const itemsHtml = pool.map((entry, idx) => {
    let meta = null;
    if (step.category === 'vessel') meta = LOADOUT_CATALOG[entry.id];
    else if (step.category === 'gambit') meta = GAMBIT_CATALOG[entry.id];
    else if (step.category === 'reserve') meta = RESERVE_CATALOG[entry.id];
    else meta = CARD_CATALOG[entry.id];
    if (!meta) return '';

    const taken = entry.takenBy !== null;
    const ownerBadge = entry.takenBy === 0
      ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 text-[9px] font-mono-code font-bold">🟡 P1</span>'
      : (entry.takenBy === 1
          ? '<span class="px-1.5 py-0.5 rounded bg-teal-500/30 text-teal-200 text-[9px] font-mono-code font-bold">🔵 P2</span>'
          : (step.category === 'card'
              ? `<span class="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 text-[9px] font-mono-code font-bold">${meta.cost}M</span>`
              : `<span class="px-1.5 py-0.5 rounded bg-white/10 text-slate-300 text-[9px] font-mono-code">T${meta.tier || 1}</span>`));

    const descText = step.category === 'vessel'
      ? (meta.lorePassiveDesc || meta.passiveDesc || '')
      : (typeof getItemDesc === 'function' ? getItemDesc(meta) : (meta.shortDesc || meta.desc || ''));

    return `
      <button type="button" data-draft-idx="${idx}" ${taken || waitingForPeer ? 'disabled' : ''}
        class="duel-draft-item text-left p-2.5 rounded-2xl border transition flex flex-col justify-between gap-1 ${
          taken
            ? 'bg-stone-950/50 border-white/5 opacity-45 cursor-not-allowed'
            : (isP1Turn
                ? 'bg-stone-900/95 border-amber-400/40 hover:border-amber-300 active:scale-[0.98]'
                : 'bg-stone-900/95 border-teal-400/40 hover:border-teal-300 active:scale-[0.98]')
        }">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-base shrink-0">${meta.icon || '✨'}</span>
            <span class="font-display font-bold text-xs text-white truncate">${meta.shortName || meta.name}</span>
          </div>
          ${ownerBadge}
        </div>
        <p class="text-[10px] text-slate-300 leading-snug line-clamp-2">${descText}</p>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="space-y-3 text-xs">
      <!-- Live Turn Banner -->
      <div class="p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
        isP1Turn
          ? 'bg-amber-950/65 border-amber-400/60 text-amber-100'
          : 'bg-teal-950/65 border-teal-400/60 text-teal-100'
      }">
        <div class="min-w-0">
          <div class="text-[9px] font-mono-code uppercase tracking-wider opacity-85">
            Pick ${draft.stepIndex + 1} of ${draft.steps.length} • Seed ${escapeHtmlEntities(sanitizeDuelSeedValue(dm.duelSeed))}
          </div>
          <div class="font-display font-bold text-xs sm:text-sm truncate">
            ${isP1Turn ? '🟡' : '🔵'} ${step.label} ${waitingForPeer ? '(Opponent Picking...)' : ''}
          </div>
        </div>
        <button type="button" id="duel-auto-draft-btn" class="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-mono-code font-bold text-[10px] text-white shrink-0 active:scale-95">
          ⚡ Auto-Draft Rest
        </button>
      </div>

      <!-- P1 vs P2 Drafted Summary Strip -->
      <div class="grid grid-cols-2 gap-2 text-[10px] font-mono-code">
        <div class="p-2 rounded-xl bg-amber-950/30 border border-amber-500/30">
          <div class="font-bold text-amber-300 truncate">🟡 P1: ${p1V ? p1V.shortName : 'Selecting...'}</div>
          <div class="text-slate-300 mt-0.5">🏺 ${p1.draftedGambits.length}/2 • 🪙 ${p1.draftedReserves.length}/1 • 🃏 ${p1.draftedCards.length}/5</div>
        </div>
        <div class="p-2 rounded-xl bg-teal-950/30 border border-teal-500/30">
          <div class="font-bold text-teal-300 truncate">🔵 P2: ${p2V ? p2V.shortName : 'Selecting...'}</div>
          <div class="text-slate-300 mt-0.5">🏺 ${p2.draftedGambits.length}/2 • 🪙 ${p2.draftedReserves.length}/1 • 🃏 ${p2.draftedCards.length}/5</div>
        </div>
      </div>

      <!-- Draftable Pool Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[46dvh] overflow-y-auto no-scrollbar pr-0.5">
        ${itemsHtml}
      </div>
    </div>
  `;

  container.querySelectorAll('.duel-draft-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-draft-idx'), 10);
      if (Number.isInteger(idx)) {
        makeDuelDraftPick(step.category, idx, false);
      }
    });
  });

  document.getElementById('duel-auto-draft-btn')?.addEventListener('click', () => {
    autoCompleteDuelDraft(false);
  });
}

(function installDuelEngineHooks() {
  if (typeof window === 'undefined') return;

  // 1. Track Web trap ownership & resolve PvP Web/Gilded/Spore slot symmetry
  function syncDuelWebOwnersFromGrid(defaultOwner) {
    if (!isDuelModeActive() || !state.enchantGrid) return;
    const dm = state.duelMode;
    if (!Array.isArray(dm.webOwnerGrid) || dm.webOwnerGrid.length !== ROWS) {
      dm.webOwnerGrid = createGrid(ROWS, COLS, null);
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.enchantGrid[r] && state.enchantGrid[r][c] === ENCHANT_TYPES.WEB) {
          if (dm.webOwnerGrid[r][c] === null || dm.webOwnerGrid[r][c] === undefined) {
            dm.webOwnerGrid[r][c] = defaultOwner;
          }
        } else if (dm.webOwnerGrid[r]) {
          dm.webOwnerGrid[r][c] = null;
        }
      }
    }
  }

  if (typeof window.triggerSlotEnchantment === 'function' && !window.triggerSlotEnchantment._duelWrapped) {
    const origTriggerSlot = window.triggerSlotEnchantment;
    const wrappedSlot = function (r, c, actor) {
      if (!isDuelModeActive() || !state.enchantGrid || !state.enchantGrid[r]) {
        return origTriggerSlot.apply(this, arguments);
      }
      const dm = state.duelMode;
      const eType = state.enchantGrid[r][c];
      if (!eType) return;
      const activeSeatIdx = dm.activeSeat;
      const oppSeatIdx = activeSeatIdx === 0 ? 1 : 0;
      const landingSeatIdx = actor === AI ? oppSeatIdx : activeSeatIdx;

      if (eType === ENCHANT_TYPES.WEB) {
        const webOwner = (dm.webOwnerGrid && dm.webOwnerGrid[r]) ? dm.webOwnerGrid[r][c] : null;
        const isSnared = (webOwner === 0 || webOwner === 1)
          ? (webOwner !== landingSeatIdx)
          : (actor === AI);
        if (dm.webOwnerGrid && dm.webOwnerGrid[r]) dm.webOwnerGrid[r][c] = null;

        if (isSnared) {
          state.enchantGrid[r][c] = ENCHANT_TYPES.NONE;
          rebuildEnchantmentRings();
          state.board[r][c] = STONE;
          rebuildBoardMeshes();
          syncDuelTokenMaterialsAndScales();

          const trapOwnerIdx = (webOwner === 0 || webOwner === 1) ? webOwner : activeSeatIdx;
          const trapOwnerSeat = dm.seats[trapOwnerIdx];
          if (trapOwnerSeat && trapOwnerSeat.gambits.includes('spider_brooch')) {
            if (trapOwnerIdx === activeSeatIdx) {
              state.gold += 3;
              drawCards(1);
            } else {
              trapOwnerSeat.gold += 3;
              if (trapOwnerSeat.drawPile.length > 0 && trapOwnerSeat.hand.length < 6) {
                trapOwnerSeat.hand.push(trapOwnerSeat.drawPile.pop());
              }
            }
            if (typeof sfx !== 'undefined' && sfx) sfx.playCoinDing();
          }
          if (typeof showToast === 'function') {
            showToast(`🕸️ Silk Web Trap snared ${dm.seats[landingSeatIdx].shortLabel}'s token into neutral Stone!`, '🕸️', 4200);
          }
          updateHUD();
          return;
        }
        return origTriggerSlot.call(this, r, c, PLAYER);
      }

      if (actor === AI && eType === ENCHANT_TYPES.GILDED) {
        state.enchantGrid[r][c] = ENCHANT_TYPES.NONE;
        rebuildEnchantmentRings();
        const oppSeat = dm.seats[oppSeatIdx];
        const bonus = (oppSeat && oppSeat.gambits.includes('amber_flea')) ? 4 : 3;
        if (oppSeat) oppSeat.gold += bonus;
        if (typeof sfx !== 'undefined' && sfx) sfx.playCoinDing();
        if (typeof showToast === 'function') {
          showToast(`🪙 ${oppSeat ? oppSeat.shortLabel : 'Opponent'} claimed Gilded Slot (+$${bonus} Gold)!`, '🪙', 3800);
        }
        return;
      }

      if (actor === AI && eType === ENCHANT_TYPES.CURSED_SPORE) {
        state.enchantGrid[r][c] = ENCHANT_TYPES.NONE;
        rebuildEnchantmentRings();
        const oppSeat = dm.seats[oppSeatIdx];
        if (oppSeat && oppSeat.mana > 0) {
          oppSeat.mana = Math.max(0, oppSeat.mana - 1);
        } else {
          state.board[r][c] = STONE;
          rebuildBoardMeshes();
          syncDuelTokenMaterialsAndScales();
        }
        return;
      }

      return origTriggerSlot.apply(this, arguments);
    };
    wrappedSlot._duelWrapped = true;
    window.triggerSlotEnchantment = wrappedSlot;
    triggerSlotEnchantment = wrappedSlot;
  }

  // 2. Ensure newly spawned Webs from spells/reserves bind to activeSeat, check post-spell board-full stalemates, and drain remote P2P queue
  if (typeof window.finalizeChoreographedCard === 'function' && !window.finalizeChoreographedCard._duelWrapped) {
    const origFinalize = window.finalizeChoreographedCard;
    const wrappedFinalize = function (...args) {
      if (isDuelModeActive()) {
        syncDuelWebOwnersFromGrid(state.duelMode.activeSeat);
        syncDuelTokenMaterialsAndScales();
      }
      const res = origFinalize.apply(this, args);
      if (isDuelModeActive() && !state.gameOver && aiEngine.isBoardFull(state.board)) {
        handleDuelRoundStalemate();
        return res;
      }
      if (isDuelModeActive() && !state.busy && _duelRemoteActionQueue.length > 0) {
        drainDuelRemoteActionQueue();
      }
      return res;
    };
    wrappedFinalize._duelWrapped = true;
    window.finalizeChoreographedCard = wrappedFinalize;
    finalizeChoreographedCard = wrappedFinalize;
  }

  if (typeof window.executeReserveTokenDrop === 'function' && !window.executeReserveTokenDrop._duelWrapped) {
    const origExecReserve = window.executeReserveTokenDrop;
    const wrappedReserve = function (...args) {
      const res = origExecReserve.apply(this, args);
      if (isDuelModeActive()) {
        syncDuelWebOwnersFromGrid(state.duelMode.activeSeat);
        syncDuelTokenMaterialsAndScales();
      }
      return res;
    };
    wrappedReserve._duelWrapped = true;
    window.executeReserveTokenDrop = wrappedReserve;
    executeReserveTokenDrop = wrappedReserve;
  }

  if (typeof window.rebuildBoardMeshes === 'function' && !window.rebuildBoardMeshes._duelWrapped) {
    const origRebuildMeshes = window.rebuildBoardMeshes;
    const wrappedRebuild = function (...args) {
      const res = origRebuildMeshes.apply(this, args);
      if (isDuelModeActive()) syncDuelTokenMaterialsAndScales();
      return res;
    };
    wrappedRebuild._duelWrapped = true;
    window.rebuildBoardMeshes = wrappedRebuild;
    rebuildBoardMeshes = wrappedRebuild;
  }

  // 3. Scope Dalí Clock AI evaluation telemetry strictly to the local peer in P2P Duel Mode
  if (typeof window.updateTelemetryBadges === 'function' && !window.updateTelemetryBadges._duelWrapped) {
    const origUpdateTelemetry = window.updateTelemetryBadges;
    const wrappedTelemetry = function (...args) {
      if (isDuelModeActive() && state.duelMode.connectionMode === 'p2p') {
        const dm = state.duelMode;
        const localSeatObj = dm.seats[dm.localSeat];
        const savedGambits = state.gambits;
        const savedMuted = state.telemetryMutedByUser;
        try {
          state.gambits = localSeatObj ? localSeatObj.gambits : [];
          state.telemetryMutedByUser = localSeatObj ? !!localSeatObj.telemetryMutedByUser : false;
          return origUpdateTelemetry.apply(this, args);
        } finally {
          state.gambits = savedGambits;
          state.telemetryMutedByUser = savedMuted;
        }
      }
      return origUpdateTelemetry.apply(this, args);
    };
    wrappedTelemetry._duelWrapped = true;
    window.updateTelemetryBadges = wrappedTelemetry;
    updateTelemetryBadges = wrappedTelemetry;
  }

  window.addEventListener('pagehide', () => teardownDuelNetwork(true));
  window.addEventListener('beforeunload', () => teardownDuelNetwork(true));
})();

if (typeof window !== 'undefined') {
  Object.assign(window, {
    DUEL_SERIES_TARGET_WINS,
    createInactiveDuelState,
    ensureDuelStateObject,
    isDuelModeActive,
    isDuelInputLockedForLocalPeer,
    openDuelLobbyModal,
    startDuelDraftPhase,
    makeDuelDraftPick,
    autoCompleteDuelDraft,
    launchDuelRound,
    advanceDuelTurn,
    broadcastDuelGameplayActionIfNeeded,
    handleDuelRoundVictory,
    handleDuelRoundStalemate,
    sendDuelPacket,
    teardownDuelNetwork,
    exitDuelModeToTitle,
    renderDuelLobbyUI,
    updateDuelStatusBanner,
    syncDuelTokenMaterialsAndScales
  });
}
