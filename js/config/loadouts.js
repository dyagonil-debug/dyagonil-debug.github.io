// ============================================================================
// BINDING OF ISAAC-STYLE DELVER VESSELS & STARTING LOADOUTS (js/config/loadouts.js)
//   • 6 Asymmetrical Playable Delver Vessels ("Who Am I?"):
//       I.   The Spelunker    (Isaac — Balanced Center-Axis Explorer)
//       II.  The Bloodletter  (Judas/Azazel — High-Mana Brimstone Glass Cannon)
//       III. The Croupier     (Cain — High-Gold, Luck, Gilded Slots & Wheel Master)
//       IV.  The Bastion      (Magdalene — High-Stability Stone Fortress & Alchemist)
//       V.   The Chronomancer (Blue Baby/Keeper — Gravity Warper & Spellweaver)
//       VI.  The Paradox      (Eden — Randomized Stats, Relics, Reserves & Deck)
// ============================================================================

const LOADOUT_STORAGE_KEY = 'c4_subterranean_loadout';

const LOADOUT_ORDER = [
  'spelunker',
  'bloodletter',
  'croupier',
  'bastion',
  'chronomancer',
  'paradox'
];

const LOADOUT_CATALOG = {
  spelunker: {
    id: 'spelunker',
    numeral: 'I',
    name: 'The Spelunker',
    shortName: 'Spelunker',
    epithet: 'The Balanced Delver',
    isaacArchetype: 'Balanced All-Rounder',
    icon: '⛏️',
    accentColor: '#fbbf24',
    badgeClass: 'border-amber-500/45 bg-amber-950/75 text-amber-200',
    cardBorderClass: 'border-amber-400/60 shadow-[0_0_35px_rgba(245,158,11,0.22)]',
    pillActiveClass: 'border-amber-300 bg-amber-500/25 text-amber-100 ring-2 ring-amber-400/60',
    lore:
      'Equipped with a balanced mining kit, brass plumb line, and bone die. Reliable across every cavern topology with steady economy and center-column control.',
    passiveName: "Explorer's Equilibrium",
    passiveIcon: '🧭',
    passiveDesc:
      'Your first Bazaar Shop Reroll of each Act (Floors 1, 4, 7, 10 & 13) is FREE ($0), and your first 2 token drops into Center Col 4 on every floor mint +$1 Bonus Gold each!',
    // Stat offsets applied on top of the active Difficulty Tier baseline
    goldOffset: 1,
    maxManaOffset: 0,
    handSizeOffset: 0,
    stabilityOffset: 0,
    extraEnchantSlots: 0,
    startingGambitSlots: 2,
    // 1-5 visual pip ratings for the Isaac-style stat bars
    statPips: {
      stability: 3,
      mana: 3,
      hand: 3,
      gold: 3,
      luck: 2,
      relics: 3
    },
    starterGambits: ['plumb_bob'],
    starterReserves: ['loaded_die'],
    starterDeck: ['pebble', 'oracle_peek', 'petrified', 'pickaxe', 'tectonic_anchor']
  },

  bloodletter: {
    id: 'bloodletter',
    numeral: 'II',
    name: 'The Bloodletter',
    shortName: 'Bloodletter',
    epithet: 'Pact of Brimstone',
    isaacArchetype: 'Glass Cannon Occultist',
    icon: '🩸',
    accentColor: '#f43f5e',
    badgeClass: 'border-rose-500/50 bg-rose-950/80 text-rose-200',
    cardBorderClass: 'border-rose-500/65 shadow-[0_0_38px_rgba(244,63,94,0.28)]',
    pillActiveClass: 'border-rose-400 bg-rose-500/25 text-rose-100 ring-2 ring-rose-400/60',
    lore:
      'Traded cavern stability and coin for forbidden sulfuric firepower. Begins with a Sulfuric Brimstone Laser and +1 Max Mana, but the ceiling is ready to collapse.',
    passiveName: 'Sanguine Harvest',
    passiveIcon: '💉',
    passiveDesc:
      'Starts with +1 Max Mana and lethal Brimstone tools at the cost of -4 Seismic Stability per floor. Shattering ANY token on the board siphons +1 Seismic Stability (up to 2× per turn)!',
    goldOffset: -2,
    maxManaOffset: 1,
    handSizeOffset: 0,
    stabilityOffset: -4,
    extraEnchantSlots: 0,
    startingGambitSlots: 1,
    statPips: {
      stability: 1,
      mana: 5,
      hand: 3,
      gold: 1,
      luck: 2,
      relics: 3
    },
    starterGambits: ['jalapeno_overdrive'],
    starterReserves: ['jalapeno_bomb', 'cave_bat'],
    starterDeck: ['leech_lancet', 'leech_lancet', 'hibachi', 'brimstone_beam']
  },

  croupier: {
    id: 'croupier',
    numeral: 'III',
    name: 'The Croupier',
    shortName: 'Croupier',
    epithet: 'High-Roller Fortune',
    isaacArchetype: 'Luck & Casino Hustler',
    icon: '🎰',
    accentColor: '#10b981',
    badgeClass: 'border-emerald-500/50 bg-emerald-950/80 text-emerald-200',
    cardBorderClass: 'border-emerald-400/65 shadow-[0_0_38px_rgba(16,185,129,0.25)]',
    pillActiveClass: 'border-emerald-300 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/60',
    lore:
      'An underground Pit Boss who rigs the cavern board with Gilded Slots, loaded dice, and counterfeit coins. Thrives on high-rolling economy and Wheel of Fate spins.',
    passiveName: 'House Edge',
    passiveIcon: '🎡',
    passiveDesc:
      "Starts with +$4 Gold, +1 Enchanted Slot/floor, and 2 Gambit Slots. Grants 2 FREE Spins on the Wheel of Fate every floor (instead of 1), and boosts Fool's Penny jackpot odds to 80%!",
    goldOffset: 4,
    maxManaOffset: 0,
    handSizeOffset: 0,
    stabilityOffset: -2,
    extraEnchantSlots: 1,
    startingGambitSlots: 2,
    statPips: {
      stability: 2,
      mana: 3,
      hand: 3,
      gold: 5,
      luck: 4,
      relics: 4
    },
    starterGambits: ['amber_flea', 'lucky_rabbit_paw'],
    starterReserves: ['fools_penny', 'loaded_die'],
    starterDeck: ['loaded_knucklebones', 'loaded_knucklebones', 'divining_wishbone', 'rusty_bear_trap']
  },

  bastion: {
    id: 'bastion',
    numeral: 'IV',
    name: 'The Bastion',
    shortName: 'Bastion',
    epithet: 'Tectonic Juggernaut',
    isaacArchetype: 'Fortress Tank & Stone Alchemist',
    icon: '🛡️',
    accentColor: '#38bdf8',
    badgeClass: 'border-sky-500/50 bg-sky-950/80 text-sky-200',
    cardBorderClass: 'border-sky-400/65 shadow-[0_0_38px_rgba(56,189,248,0.25)]',
    pillActiveClass: 'border-sky-300 bg-sky-500/25 text-sky-100 ring-2 ring-sky-400/60',
    lore:
      'An unshakeable Dwarven warden who enters the cavern penniless, but commands +3 Seismic Stability, +1 Hand Size, and the Universal Alkahest Vial to dissolve stone into gold.',
    passiveName: 'Bedrock Fortitude',
    passiveIcon: '🪨',
    passiveDesc:
      'Starts with +3 Seismic Stability every floor and +1 Hand Size, but $0 Starting Gold. Pre-spawns 1 Petrified Stone each floor, and shattering tokens mints +$1 bonus Gold (up to +$2 per shatter action)!',
    goldOffset: -99, // Clamped to $0 start
    maxManaOffset: 0,
    handSizeOffset: 1,
    stabilityOffset: 3,
    extraEnchantSlots: 0,
    startingGambitSlots: 1,
    statPips: {
      stability: 5,
      mana: 3,
      hand: 4,
      gold: 1,
      luck: 2,
      relics: 3
    },
    starterGambits: ['alkahest_vial'],
    starterReserves: ['anvil', 'acid_slug'],
    starterDeck: ['petrified', 'petrified', 'pickaxe', 'tectonic_anchor', 'mimic_tooth']
  },

  chronomancer: {
    id: 'chronomancer',
    numeral: 'V',
    name: 'The Chronomancer',
    shortName: 'Chronomancer',
    epithet: 'Surrealist Savant',
    isaacArchetype: 'Gravity & Combo Tactician',
    icon: '🕰️',
    accentColor: '#c084fc',
    badgeClass: 'border-purple-500/50 bg-purple-950/80 text-purple-200',
    cardBorderClass: 'border-purple-400/65 shadow-[0_0_38px_rgba(192,132,252,0.26)]',
    pillActiveClass: 'border-purple-300 bg-purple-500/25 text-purple-100 ring-2 ring-purple-400/60',
    lore:
      'Bends column polarity, flips gravity stacks, and sees exact Grandmaster AI evaluations from Floor 1. Fragile under pressure, but deadly when chaining discounted spells.',
    passiveName: 'Temporal Weaver',
    passiveIcon: '🌀',
    passiveDesc:
      'Starts with +1 Max Mana, +1 Hand Size, and 2 Relic Slots (Dalí Clock + Copper Retort) at -3 Stability. Casting your first Arcane Card each floor restores +1 Seismic Stability!',
    goldOffset: 1,
    maxManaOffset: 1,
    handSizeOffset: 1,
    stabilityOffset: -3,
    extraEnchantSlots: 1,
    startingGambitSlots: 2,
    statPips: {
      stability: 2,
      mana: 5,
      hand: 4,
      gold: 3,
      luck: 4,
      relics: 4
    },
    starterGambits: ['dali_clock', 'copper_retort'],
    starterReserves: ['quicksilver_glob'],
    starterDeck: ['inversion', 'lodestone', 'mercury_siphon', 'oracle_peek', 'oracle_peek']
  },

  paradox: {
    id: 'paradox',
    numeral: 'VI',
    name: 'The Paradox',
    shortName: 'Paradox',
    epithet: 'Shifting Anomaly',
    isaacArchetype: 'Eden • Randomized Vessel',
    icon: '🎲',
    accentColor: '#e879f9',
    badgeClass: 'border-fuchsia-500/50 bg-fuchsia-950/80 text-fuchsia-200',
    cardBorderClass: 'border-fuchsia-400/65 shadow-[0_0_38px_rgba(232,121,249,0.28)]',
    pillActiveClass: 'border-fuchsia-300 bg-fuchsia-500/25 text-fuchsia-100 ring-2 ring-fuchsia-400/60',
    lore:
      'A shifting rift in the subterranean bedrock. Every run materializes a completely randomized stat profile, 2 random Gambit Relics, 2 Reserve Tokens, and 5 Arcane Cards.',
    passiveName: 'Prismatic Anomaly',
    passiveIcon: '✨',
    passiveDesc:
      'Every seed rolls randomized stats, 2 Tier 1–2 Relics, 2 Tier 1–2 Reserves & 5 Early-Tier Cards (1 free seed reroll per delve)! Plus, at the start of every floor, 1 Enchanted Slot upgrades into a Wild Amplifier Slot!',
    goldOffset: 0,
    maxManaOffset: 0,
    handSizeOffset: 0,
    stabilityOffset: 0,
    extraEnchantSlots: 1,
    startingGambitSlots: 2,
    statPips: {
      stability: 3,
      mana: 4,
      hand: 4,
      gold: 3,
      luck: 4,
      relics: 4
    },
    starterGambits: [],
    starterReserves: [],
    starterDeck: []
  }
};

// Holds the currently rolled Paradox (Eden) preview/run kit and tracks the 1-reroll-per-delve lock
let activeParadoxRoll = null;
let paradoxSeedRerollsUsed = 0;
const MAX_PARADOX_REROLLS_PER_DELVE = 1;

function canRerollParadoxSeed() {
  return paradoxSeedRerollsUsed < MAX_PARADOX_REROLLS_PER_DELVE;
}

function resetParadoxRerollAllowance() {
  paradoxSeedRerollsUsed = 0;
}

function pickRandomFromArray(arr, rngFn = null) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const r = typeof rngFn === 'function' ? rngFn() : (typeof gameRandom === 'function' ? gameRandom() : Math.random());
  return arr[Math.floor(r * arr.length)];
}

function rollParadoxLoadoutSeed(consumeAllowance = false, customRng = null) {
  if (consumeAllowance) {
    if (!canRerollParadoxSeed()) return activeParadoxRoll || rollParadoxLoadoutSeed(false, customRng);
    paradoxSeedRerollsUsed += 1;
  }

  const rng = typeof customRng === 'function'
    ? customRng
    : (consumeAllowance && typeof createLocalPrng === 'function' && typeof hashSeedToUint32 === 'function'
        ? createLocalPrng(hashSeedToUint32(`${(typeof state !== 'undefined' && state && state.seedCode) || 'PARADOX'}::reroll:${paradoxSeedRerollsUsed}`))
        : (typeof gameRandom === 'function' ? gameRandom : Math.random));

  const codeChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seedCode = '';
  for (let i = 0; i < 6; i++) {
    seedCode += codeChars[Math.floor(rng() * codeChars.length)];
    if (i === 2) seedCode += '-';
  }

  // Tightened Floor 1 stat offsets so Paradox stays aligned with Act I progression
  const goldOffset = Math.floor(rng() * 7) - 2;       // -2 to +4
  const maxManaOffset = rng() < 0.40 ? 1 : 0;         // +0 or +1 (40%)
  const handSizeOffset = rng() < 0.45 ? 1 : 0;        // +0 or +1 (45%)
  const stabilityOffset = Math.floor(rng() * 6) - 2;  // -2 to +3
  const extraEnchantSlots = Math.floor(rng() * 2);    // +0 or +1

  const gambitKeys = typeof GAMBIT_CATALOG !== 'undefined'
    ? Object.keys(GAMBIT_CATALOG).filter((k) => (GAMBIT_CATALOG[k].tier || 1) <= 2)
    : ['plumb_bob', 'amber_flea'];
  const tier1Gambits = gambitKeys.filter((k) => !GAMBIT_CATALOG[k] || (GAMBIT_CATALOG[k].tier || 1) === 1);

  const reserveKeys = typeof RESERVE_CATALOG !== 'undefined'
    ? Object.keys(RESERVE_CATALOG).filter((k) => (RESERVE_CATALOG[k].tier || 1) <= 2)
    : ['loaded_die', 'anvil'];
  const tier1Reserves = reserveKeys.filter((k) => !RESERVE_CATALOG[k] || (RESERVE_CATALOG[k].tier || 1) === 1);

  const cardKeys = typeof CARD_CATALOG !== 'undefined'
    ? Object.keys(CARD_CATALOG).filter((k) => k !== 'dead_weight')
    : ['pebble', 'oracle_peek', 'petrified', 'pickaxe'];

  // Pick 1 Tier 1 Gambit + 1 distinct Tier 1-2 Gambit (never Tier 3-5 on Floor 1)
  const firstGambit = pickRandomFromArray(tier1Gambits.length > 0 ? tier1Gambits : gambitKeys, rng) || 'plumb_bob';
  const secondGambitPool = gambitKeys.filter((k) => k !== firstGambit);
  const secondGambit = pickRandomFromArray(secondGambitPool, rng) || 'amber_flea';
  const starterGambits = [firstGambit, secondGambit];

  // Pick 1 Tier 1 Reserve + 1 Tier 1-2 Reserve
  const starterReserves = [
    pickRandomFromArray(tier1Reserves.length > 0 ? tier1Reserves : reserveKeys, rng) || 'loaded_die',
    pickRandomFromArray(reserveKeys, rng) || 'anvil'
  ];

  // Pick 5 Arcane Cards gated to Tiers 1-2 (with at most a 25% chance at 1 Tier 3 anomaly card)
  const tier1Cards = cardKeys.filter((k) => !CARD_CATALOG[k] || (CARD_CATALOG[k].tier || 1) === 1);
  const tier1And2ShopCards = cardKeys.filter(
    (k) => CARD_CATALOG[k] && !CARD_CATALOG[k].starterOnly && (CARD_CATALOG[k].tier || 1) <= 2
  );
  const tier3AnomalyCards = cardKeys.filter(
    (k) => CARD_CATALOG[k] && !CARD_CATALOG[k].starterOnly && (CARD_CATALOG[k].tier || 1) === 3
  );
  const fifthPool = (rng() < 0.25 && tier3AnomalyCards.length > 0)
    ? tier3AnomalyCards
    : tier1And2ShopCards;

  const starterDeck = [
    pickRandomFromArray(tier1Cards, rng) || 'pebble',
    pickRandomFromArray(tier1Cards, rng) || 'oracle_peek',
    pickRandomFromArray(tier1And2ShopCards, rng) || 'petrified',
    pickRandomFromArray(tier1And2ShopCards, rng) || 'pickaxe',
    pickRandomFromArray(fifthPool, rng) || 'loaded_knucklebones'
  ];

  activeParadoxRoll = {
    seedCode,
    goldOffset,
    maxManaOffset,
    handSizeOffset,
    stabilityOffset,
    extraEnchantSlots,
    startingGambitSlots: 2,
    starterGambits,
    starterReserves,
    starterDeck,
    statPips: {
      stability: Math.max(1, Math.min(5, 3 + Math.round(stabilityOffset / 2))),
      mana: Math.max(2, Math.min(5, 3 + maxManaOffset * 2)),
      hand: Math.max(2, Math.min(5, 3 + handSizeOffset)),
      gold: Math.max(1, Math.min(5, 3 + Math.round(goldOffset / 2))),
      luck: Math.max(2, Math.min(5, 2 + extraEnchantSlots)),
      relics: 4
    }
  };

  if (typeof state !== 'undefined' && state) {
    state.paradoxRoll = activeParadoxRoll;
  }

  return activeParadoxRoll;
}

function getActiveParadoxRoll() {
  if (typeof state !== 'undefined' && state && state.paradoxRoll && state.paradoxRoll.seedCode) {
    activeParadoxRoll = state.paradoxRoll;
    return activeParadoxRoll;
  }
  if (!activeParadoxRoll) {
    return rollParadoxLoadoutSeed();
  }
  return activeParadoxRoll;
}

function getActiveLoadoutId() {
  if (typeof state !== 'undefined' && state && state.loadoutId && LOADOUT_CATALOG[state.loadoutId]) {
    return state.loadoutId;
  }
  return 'spelunker';
}

function getActiveLoadout() {
  const id = getActiveLoadoutId();
  return LOADOUT_CATALOG[id] || LOADOUT_CATALOG.spelunker;
}

function getResolvedLoadoutKit(loadoutId = getActiveLoadoutId(), diffId = (typeof state !== 'undefined' && state ? state.difficulty : 'MEDIUM')) {
  const baseLoadout = LOADOUT_CATALOG[loadoutId] || LOADOUT_CATALOG.spelunker;
  const diff = (typeof DIFFICULTY_TIERS !== 'undefined' && DIFFICULTY_TIERS[diffId])
    ? DIFFICULTY_TIERS[diffId]
    : (typeof getActiveDifficulty === 'function' ? getActiveDifficulty() : {
        startingGold: 3,
        startingMaxMana: 1,
        startingHandSize: 2,
        stabilityOffset: 0,
        extraEnchantedSlots: 0,
        starterGambitId: null
      });

  const isParadox = baseLoadout.id === 'paradox';
  const source = isParadox ? getActiveParadoxRoll() : baseLoadout;

  const goldOffset = source.goldOffset || 0;
  const maxManaOffset = source.maxManaOffset || 0;
  const handSizeOffset = source.handSizeOffset || 0;
  const stabilityOffset = source.stabilityOffset || 0;
  const extraEnchantSlots = source.extraEnchantSlots || 0;

  // Compute concrete starting values on Floor 1
  const minGold = baseLoadout.id === 'bastion' ? 0 : (isParadox ? 0 : 1);
  const startingGold = baseLoadout.id === 'bastion'
    ? 0
    : Math.max(minGold, (diff.startingGold ?? 3) + goldOffset);

  const startingMaxMana = Math.max(1, Math.min(5, (diff.startingMaxMana ?? 1) + maxManaOffset));
  const startingHandSize = Math.max(1, Math.min(5, (diff.startingHandSize ?? 2) + handSizeOffset));
  const floor1Stability = Math.max(6, 15 + (diff.stabilityOffset || 0) + stabilityOffset);
  const startingEnchantSlots = Math.max(1, 1 + (diff.extraEnchantedSlots || 0) + extraEnchantSlots);

  // Merge starter Gambits (including Easy mode's bonus obsidian_cat if not already present)
  const gambits = Array.isArray(source.starterGambits) ? [...source.starterGambits] : [];
  if (diff.starterGambitId && !gambits.includes(diff.starterGambitId)) {
    gambits.push(diff.starterGambitId);
  }
  const startingGambitSlots = Math.max(source.startingGambitSlots || 1, gambits.length);

  const reserves = Array.isArray(source.starterReserves) ? [...source.starterReserves] : [];
  const deck = Array.isArray(source.starterDeck) && source.starterDeck.length > 0
    ? [...source.starterDeck]
    : ['pebble', 'oracle_peek', 'petrified', 'pickaxe'];

  return {
    loadout: baseLoadout,
    isParadox,
    seedCode: isParadox ? source.seedCode : null,
    goldOffset,
    maxManaOffset,
    handSizeOffset,
    stabilityOffset,
    extraEnchantSlots,
    startingGold,
    startingMaxMana,
    startingHandSize,
    floor1Stability,
    startingEnchantSlots,
    startingGambitSlots,
    gambits,
    reserves,
    deck,
    statPips: source.statPips || baseLoadout.statPips
  };
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    LOADOUT_STORAGE_KEY,
    LOADOUT_ORDER,
    LOADOUT_CATALOG,
    rollParadoxLoadoutSeed,
    canRerollParadoxSeed,
    resetParadoxRerollAllowance,
    getActiveParadoxRoll,
    getActiveLoadoutId,
    getActiveLoadout,
    getResolvedLoadoutKit
  });
}


const LOADOUT_LORE_OVERRIDES = {
  spelunker: {
    loreSummary: 'A steady, well-rounded delver carrying a brass plumb line, bone die, keystone anchor, and two relic sockets.',
    lorePassiveDesc: '“True north.” First shop reroll each Act is free, and your first two center-column drops each floor mint bonus gold.'
  },
  bloodletter: {
    loreSummary: 'A fragile occultist who traded ceiling stability and coin for blood-magic and a Brimstone laser.',
    lorePassiveDesc: '“Blood for stone.” Starts with extra mana under a fragile ceiling; shattering pieces siphons stability back.'
  },
  croupier: {
    loreSummary: 'A high-rolling underground pit boss who enters with deep pockets, lucky charms, and rigged dice.',
    lorePassiveDesc: '“House advantage.” Grants two free Wheel of Fate spins per floor and tips counterfeit coin flips in your favor.'
  },
  bastion: {
    loreSummary: 'An unshakeable stone-warden who enters penniless, but commands a massive ceiling and alchemical stone-solvent.',
    lorePassiveDesc: '“Heart of bedrock.” Begins each floor with a stone blocker on the board and mints gold whenever any piece shatters.'
  },
  chronomancer: {
    loreSummary: 'A surrealist time-weaver who bends column gravity, chains spells, and reads the opponent’s mind.',
    lorePassiveDesc: '“Borrowed time.” Discounts spatial-warp spells and steadies the cavern roof on your first spell each floor.'
  },
  paradox: {
    loreSummary: 'A shifting anomaly in the dark—every delve materializes an unpredictable body, relics, and spellbook.',
    lorePassiveDesc: '“Ever-changing vessel.” Rolls random gifts each seed and blesses one board ring per floor into a Wild Amplifier.'
  }
};
for (const [id, data] of Object.entries(LOADOUT_LORE_OVERRIDES)) {
  if (LOADOUT_CATALOG[id]) Object.assign(LOADOUT_CATALOG[id], data);
}
