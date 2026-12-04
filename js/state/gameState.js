// ============================================================================
// CENTRAL RUN STATE & CONSUMABLE DECK STOCKPILE ENGINE (js/state/gameState.js)
// ============================================================================
const STARTER_DECK_IDS = ['pebble', 'petrified', 'oracle_peek', 'pickaxe'];

const state = {
  floorIdx: 0,
  difficulty: 'MEDIUM',
  loadoutId: 'spelunker',
  runMode: 'standard', // 'standard' | 'seeded' | 'daily' | 'duel'
  seedCode: '',
  rngState: null,
  rngCalls: 0,
  dailyDateKey: '',
  dailyPracticeUnranked: false,
  activeMutators: [],
  ascensionLevel: 0,
  isEndless: false,
  endlessCycle: 0,
  activeAbyssalAffixes: [],
  endlessAffixes: [],
  endlessBoons: [],
  pendingEndlessBoonChoices: [],
  victoryLockedForAscension: false,
  shuffledEndlessBossPool: [],
  _a2CurseInjected: false,
  activeActAffix: null,
  tempFloorCards: [],
  consecutiveBonusTurns: 0,
  _cascadeDepth: 0,
  arcaneStaticTriggeredThisTurn: false,
  bazaarRerollCountThisFloor: 0,
  runStats: {
    overkillsCount: 0,
    cardsCastTotal: 0,
    tokensShatteredTotal: 0,
    turnsTotal: 0,
    bossesCleared: 0,
    floorsCleared: 0,
    lastWinningLine: []
  },
  duelMode: null,
  paradoxRoll: null,
  freeRerollsRemaining: 1,
  firstCol4DropDoneThisFloor: false,
  col4GoldDropsThisFloor: 0,
  firstCardCastDoneThisFloor: false,
  bloodletterHealCountThisTurn: 0,
  crimsonChaliceHealThisTurn: 0,
  daliDiscountUsedThisTurn: false,
  activeGremlinBountyTax: 0,
  gold: 3,
  stability: 15,
  board: [],
  boardMask: [],
  currentTopology: null,
  shuffledTopologyPool: [],
  enchantGrid: [], // Stores ENCHANT_TYPES per (r, c)
  persistentEnchantCount: 1, // Starts at 1 slot on Floor 1 and scales up
  meshes: [],
  turn: PLAYER,
  turnNumber: 1,
  busy: false,
  gameOver: false,
  intermissionStage: 'none', // 'none' | 'boss_chest' | 'bazaar'
  runDefeated: false,
  runComplete: false,
  lastActionWasDrop: false,
  lastPlayedCell: null,

  previewCol: -1,
  lastDroppedCols: [],       // Tracks ascending Coaster Apex Momentum combo
  lastDescDroppedCols: [],   // Tracks descending Brass Sextant combo
  chalkBagUsedThisFloor: false,
  auricPickUsedThisFloor: false,
  ouroborosEchoUsedThisFloor: false,
  phoenixCinderUsedThisFloor: false,
  lodestoneRingUsedThisTurn: false,
  blastGogglesUsedThisTurn: false,
  shatterCounter: 0,         // Tracks Jalapeño Pepperoni Overdrive
  shroomDropCounter: 0,      // Tracks Oddly Shrinking Cave Shroom every-3rd-drop squeak
  dynamoDropCounter: 0,      // Tracks Tectonic Mana Dynamo every-3rd-drop overcharge
  cardsCastThisTurn: 0,      // Tracks Alchemical Forge Bellows 2-card spellweaver refund
  bellowsTriggeredThisTurn: false,

  // Shuffled Tiered Boss Pool (Act I Easy -> Act II Medium -> Act III Hard) & Multi-Phase Boss Health
  shuffledBossPool: [],
  bossHp: 1,
  bossMaxHp: 1,
  bossMarkedCol: 3,
  tesseractBoards: [],
  activeTesseractBoardIdx: 0,
  tesseractPhase2ComboUsed: false,
  isCarouselRotating: false,
  isCylinderPhase: false,
  isCylinderLowering: false,
  isCylinderRotationPaused: false,
  isCavernCrumbling: false,
  cylinderDropOffsetY: 0,
  cylinderAngle: 0,
  cylinderAutoRotateSpeed: 0.38,
  etherealPlaneActive: false,
  voidFlamePurged: false,
  _preVoidFlameSnapshot: null,
  pendingBossSwapRelicId: null,
  bossRelicChoices: [],
  _armedSellGambitId: null,
  _armedSellTimer: null,

  // Progression & Boss-Gated Shop Tier Unlocks
  //   • unlockedShopTier = 1 on Floors 1–3 (Act I before defeating Boss 1)
  //   • unlockedShopTier = 2 unlocked immediately upon defeating Boss 1 (Floor 3)
  //   • unlockedShopTier = 3 unlocked immediately upon defeating Boss 2 (Floor 6)
  unlockedShopTier: 1,
  maxMana: 1,
  mana: 1,
  handSize: 2,
  maxGambitSlots: 1,
  reservePouchUnlocked: false,
  highTierCardsUnlocked: false,

  // Consumable Card Stockpile
  masterDeck: [...STARTER_DECK_IDS],
  drawPile: [],
  hand: [],
  discardPile: [],
  selectedCardIdx: null,

  // Tactical Reserve Pouch
  reservePouch: [],
  selectedReserveIdx: null,

  // Active Synergistic Gambits
  gambits: [],
  catNineLivesUsed: false,

  showTelemetry: false,
  telemetryMutedByUser: false,
  rouletteSpinsThisFloor: 0,
  nextFloorModifiers: {
    bonusMana: 0,
    bonusStability: 0,
    bonusEnchantSlots: 0,
    caveInStones: 0,
    aiHeadstartTokens: 0,
    gremlinBountyTax: 0
  },
  shopItems: [],
  pendingVictoryPayout: { totalEarned: 0, speedBonus: 0, overkillBonus: 0, overkillLabel: '', gremlinTaxDeducted: 0 }
};

let activeDebugTopologyOverride = null;
let activeDebugBossOverride = null;

function createDefaultFloorModifiers() {
  return {
    bonusMana: 0,
    bonusStability: 0,
    bonusEnchantSlots: 0,
    caveInStones: 0,
    aiHeadstartTokens: 0,
    gremlinBountyTax: 0
  };
}

function initNewRun(runOptions = null) {
  activeDebugTopologyOverride = null;
  activeDebugBossOverride = null;
  if (typeof setActiveBoardCols === 'function') {
    setActiveBoardCols(7);
  }

  // Configure Run Mode, Deterministic Seed & Optional Daily Mutators
  const opts = (runOptions && typeof runOptions === 'object') ? runOptions : {};
  if (opts.runMode === 'daily' && typeof getDailyDescentSpec === 'function') {
    const spec = getDailyDescentSpec(opts.dailyDateKey || getCurrentUtcDateKey());
    state.runMode = 'daily';
    state.dailyDateKey = spec.dateKey;
    state.seedCode = spec.seedCode;
    state.difficulty = spec.difficulty;
    state.loadoutId = spec.loadoutId;
    state.activeMutators = [...spec.mutatorIds];
  } else if (opts.runMode === 'seeded' && opts.seedCode) {
    state.runMode = 'seeded';
    state.dailyDateKey = '';
    state.seedCode = typeof normalizeSeedCode === 'function' ? normalizeSeedCode(opts.seedCode) : String(opts.seedCode);
    state.activeMutators = Array.isArray(opts.activeMutators) ? [...opts.activeMutators] : [];
  } else {
    state.runMode = 'standard';
    state.dailyDateKey = '';
    state.seedCode = (opts.seedCode && typeof normalizeSeedCode === 'function')
      ? normalizeSeedCode(opts.seedCode)
      : (typeof generateFreshSeedCode === 'function' ? generateFreshSeedCode() : 'OBSD-0001');
    state.activeMutators = [];
  }

  state.duelMode = typeof createInactiveDuelState === 'function' ? createInactiveDuelState() : null;
  state.runStats = typeof createDefaultRunStats === 'function'
    ? createDefaultRunStats()
    : { overkillsCount: 0, cardsCastTotal: 0, tokensShatteredTotal: 0, turnsTotal: 0, bossesCleared: 0, floorsCleared: 0, lastWinningLine: [] };
  state.rngCalls = 0;
  state.dailyPracticeUnranked = false;
  const reqAsc = Number.isFinite(Number(opts.ascensionLevel))
    ? Number(opts.ascensionLevel)
    : (Number(state.ascensionLevel) || 0);
  state.ascensionLevel = (state.runMode !== 'daily' && state.difficulty === 'HARD')
    ? Math.max(0, Math.min(10, Math.floor(reqAsc)))
    : 0;
  state.isEndless = false;
  state.endlessCycle = 0;
  state.activeAbyssalAffixes = [];
  state.endlessAffixes = [];
  state.endlessBoons = [];
  state.pendingEndlessBoonChoices = [];
  state.victoryLockedForAscension = false;
  state.shuffledEndlessBossPool = [];
  state._a2CurseInjected = false;
  state.activeActAffix = null;
  state.tempFloorCards = [];
  state.consecutiveBonusTurns = 0;
  state._cascadeDepth = 0;
  state.arcaneStaticTriggeredThisTurn = false;
  state.bazaarRerollCountThisFloor = 0;
  state._isRetryingFloor = false;

  if (typeof reseedForStage === 'function') {
    reseedForStage('run_init');
  }

  const diff = getActiveDifficulty();
  if (!state.loadoutId || (typeof LOADOUT_CATALOG !== 'undefined' && !LOADOUT_CATALOG[state.loadoutId])) {
    state.loadoutId = 'spelunker';
  }
  state.paradoxRoll = null;
  if (state.loadoutId === 'paradox' && typeof rollParadoxLoadoutSeed === 'function') {
    rollParadoxLoadoutSeed(false);
  }
  const kit = (typeof getResolvedLoadoutKit === 'function')
    ? getResolvedLoadoutKit(state.loadoutId, state.difficulty)
    : null;

  state.floorIdx = 0;
  state.gold = kit ? kit.startingGold : diff.startingGold;
  state.persistentEnchantCount = kit ? kit.startingEnchantSlots : (1 + (diff.extraEnchantedSlots || 0));
  state.unlockedShopTier = 1;
  state.maxMana = kit ? kit.startingMaxMana : diff.startingMaxMana;
  state.mana = state.maxMana;
  state.handSize = kit ? kit.startingHandSize : (diff.startingHandSize || 2);
  state.gambits = kit ? [...kit.gambits] : (diff.starterGambitId ? [diff.starterGambitId] : []);
  state.maxGambitSlots = kit ? Math.max(kit.startingGambitSlots || 1, state.gambits.length) : 1;
  state.reservePouch = kit ? [...kit.reserves] : [];
  state.reservePouchUnlocked = state.reservePouch.length > 0;
  state.highTierCardsUnlocked = false;

  state.masterDeck = kit ? [...kit.deck] : [...STARTER_DECK_IDS];
  state.freeRerollsRemaining = state.loadoutId === 'spelunker' ? 1 : 0;
  state.showTelemetry = false;
  state.telemetryMutedByUser = false;
  state.firstCol4DropDoneThisFloor = false;
  state.col4GoldDropsThisFloor = 0;
  state.firstCardCastDoneThisFloor = false;
  state.bloodletterHealCountThisTurn = 0;
  state.crimsonChaliceHealThisTurn = 0;
  state.daliDiscountUsedThisTurn = false;
  state.activeGremlinBountyTax = 0;
  state.catNineLivesUsed = false;
  state.shatterCounter = 0;
  state.shroomDropCounter = 0;
  state.dynamoDropCounter = 0;
  state.lastDroppedCols = [];
  state.lastDescDroppedCols = [];
  state.chalkBagUsedThisFloor = false;
  state.auricPickUsedThisFloor = false;
  state.ouroborosEchoUsedThisFloor = false;
  state.phoenixCinderUsedThisFloor = false;
  state.lodestoneRingUsedThisTurn = false;
  state.blastGogglesUsedThisTurn = false;
  state.rouletteSpinsThisFloor = 0;
  state.intermissionStage = 'none';
  state.runDefeated = false;
  state.runComplete = false;
  state.gameOver = false;

  const easyPick = shuffle(BOSS_POOLS_BY_ACT.EASY)[0];
  const mediumPick = shuffle(BOSS_POOLS_BY_ACT.MEDIUM)[0];
  const hardPick = shuffle(BOSS_POOLS_BY_ACT.HARD)[0];
  const act4Pick = shuffle(BOSS_POOLS_BY_ACT.ACT4)[0];
  const finalPick = shuffle(BOSS_POOLS_BY_ACT.FINAL)[0];
  state.shuffledBossPool = [easyPick, mediumPick, hardPick, act4Pick, finalPick];
  if (state._armedSellTimer) clearTimeout(state._armedSellTimer);
  state._armedSellTimer = null;
  state._armedSellGambitId = null;
  state.pendingBossSwapRelicId = null;
  state.bossRelicChoices = [];
  state.shopItems = [];
  state.lastPlayedCell = null;
  state.lastActionWasDrop = false;
  state.tesseractBoards = [];
  state.activeTesseractBoardIdx = 0;
  state.tesseractPhase2ComboUsed = false;
  state.isCarouselRotating = false;
  state.isCylinderPhase = false;
  state.isCylinderLowering = false;
  state.isCylinderRotationPaused = false;
  state.isCavernCrumbling = false;
  state.cylinderDropOffsetY = 0;
  state.cylinderAngle = 0;
  state.etherealPlaneActive = false;
  state.voidFlamePurged = false;
  state._preVoidFlameSnapshot = null;
  state.shuffledTopologyPool = shuffle(BOARD_TOPOLOGIES);

  // Apply Floor 1 Daily Mutator starting bonuses
  if (typeof hasRunMutator === 'function') {
    if (hasRunMutator('leyline_surge')) {
      state.maxMana = Math.min(5, state.maxMana + 1);
      state.mana = state.maxMana;
      state.handSize = Math.min(5, state.handSize + 1);
    }
    if (hasRunMutator('gremlin_syndicate')) {
      state.gold += 9;
      state.freeRerollsRemaining = (state.freeRerollsRemaining || 0) + 1;
    }
  }

  if (state.runMode === 'daily' && typeof markDailyDescentStarted === 'function') {
    markDailyDescentStarted(state.dailyDateKey, state.seedCode);
  }

  state.nextFloorModifiers = createDefaultFloorModifiers();
  if (typeof resetCavernFromEtherealPlane === 'function') {
    resetCavernFromEtherealPlane();
  }
  if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
    bgm.setMode('cavern');
  }
  if (typeof updateDifficultyUI === 'function') {
    updateDifficultyUI();
  }
}

function hasGambit(id) {
  return state.gambits.includes(id);
}

function shuffle(arr) {
  const rng = typeof gameRandom === 'function' ? gameRandom : Math.random;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ============================================================================
// BOSS-GATED SHOP TIER SYSTEM & CONSUMABLE DECK STOCKPILE ENGINE
//   • Act I (Before Boss 1 is defeated): Max Tier = 1
//   • Act II (After Boss 1 on Floor 3 is defeated): Max Tier = 2
//   • Act III (After Boss 2 on Floor 6 is defeated): Max Tier = 3
// ============================================================================
function isStackableCurseCard(cardId) {
  return cardId === 'dead_weight';
}

function playerOwnsCard(cardId) {
  return Array.isArray(state.masterDeck) && state.masterDeck.includes(cardId);
}

function countCardCopiesInInventory(cardId) {
  if (!cardId || !Array.isArray(state.masterDeck)) return 0;
  return state.masterDeck.filter((id) => id === cardId).length;
}

function getExplicitItemTier(entry, fallback = 1) {
  return (entry && typeof entry.tier === 'number') ? entry.tier : fallback;
}

function getMaxAllowedShopTier() {
  // 5-Act Shop Tier Gating:
  // Act I (Floors 1-3, idx 0..2) -> Tier 1
  // Act II (Floors 4-6, idx 3..5, Post-Boss 1) -> Tier 2
  // Act III (Floors 7-9, idx 6..8, Post-Boss 2) -> Tier 3
  // Act IV (Floors 10-12, idx 9..11, Post-Boss 3) -> Tier 4
  // Act V (Floors 13-15, idx 12..14, Post-Boss 4) -> Tier 5
  const floorMinTier = Math.min(5, Math.floor((state.floorIdx || 0) / 3) + 1);
  const explicitTier = typeof state.unlockedShopTier === 'number' ? state.unlockedShopTier : 1;
  return Math.min(5, Math.max(1, floorMinTier, explicitTier));
}

function addCardToStockpile(cardId) {
  if (!cardId || !CARD_CATALOG[cardId]) return false;
  state.masterDeck.push(cardId);
  return true;
}

function consumeHandCardCopy(handIdx) {
  if (!Number.isInteger(handIdx) || handIdx < 0 || handIdx >= state.hand.length) return null;
  const [usedCardId] = state.hand.splice(handIdx, 1);
  if (usedCardId && Array.isArray(state.masterDeck)) {
    const masterIdx = state.masterDeck.indexOf(usedCardId);
    if (masterIdx !== -1) {
      state.masterDeck.splice(masterIdx, 1);
    }
  }
  return usedCardId;
}

function getEffectiveHandSize() {
  const monocleBonus = (typeof hasGambit === 'function' && hasGambit('void_prism_monocle')) ? 1 : 0;
  return Math.min(6, Math.max(1, (state.handSize || 2) + monocleBonus));
}

function drawCards(count, extraCapAllowance = 0) {
  const maxHandCap = Math.min(6, Math.max(1, getEffectiveHandSize() + (extraCapAllowance || 0)));
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= maxHandCap || state.drawPile.length === 0) break;
    const cardId = state.drawPile.pop();
    if (cardId) state.hand.push(cardId);
  }
  if (typeof updateHUD === 'function') {
    updateHUD();
  }
}
