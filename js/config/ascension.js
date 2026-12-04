// ============================================================================
// ASCENSION 1-10 LADDER & FLOOR 16+ ENDLESS ABYSS CONFIG (js/config/ascension.js)
//   • Stackable A1-A10 modifiers layered on top of HARD (Abyssal Cataclysm)
//   • Floor 16+ Endless Abyss 3-Floor Depth Cycles, Abyssal Affixes & Boons
//   • Deterministic RNG sub-streams & LocalStorage Vessel Mastery Progression
// ============================================================================

const ASCENSION_STORAGE_KEY = 'c4_subterranean_ascension_v1';

const ASCENSION_TIERS = [
  {
    level: 0,
    name: 'Standard Abyssal',
    shortLabel: 'A0',
    mod: 'Base Abyssal Cataclysm rules. Clear Floor 15 on Abyssal to unlock Ascension 1.'
  },
  {
    level: 1,
    name: 'Fractured Stratum',
    shortLabel: 'A1',
    mod: 'Act 1–4 floors spawn a symmetric pair of neutral Petrified Stone blockers on Turn 1.'
  },
  {
    level: 2,
    name: 'Weighted Satchel',
    shortLabel: 'A2',
    mod: 'Begin every run with 1 Dead Weight curse shuffled into your starter Arcane deck.'
  },
  {
    level: 3,
    name: 'Loaded Wheel',
    shortLabel: 'A3',
    mod: 'Wheel of Fate paid spin costs increase by +20% and Bazaar inflation rises +10%.'
  },
  {
    level: 4,
    name: 'Shifting Faultlines',
    shortLabel: 'A4',
    mod: 'Pre-Boss Vanguard floors spawn +1 extra Enchanted Slot hazard on warped topologies.'
  },
  {
    level: 5,
    name: 'Keen Sentinel',
    shortLabel: 'A5',
    mod: 'Vanguards and Bosses gain +1 Negamax AI search ply (capped at Depth 9).'
  },
  {
    level: 6,
    name: 'Scarce Reserves',
    shortLabel: 'A6',
    mod: 'Tactical Reserve Pouch cap reduced by 1 (min 3) and Reserve Bazaar prices +20%.'
  },
  {
    level: 7,
    name: 'Volatile Bosses',
    shortLabel: 'A7',
    mod: 'Boss abilities trigger 1 turn faster (min 2T) and Act 3–4 Bosses gain +1 Max HP.'
  },
  {
    level: 8,
    name: 'Fissured Economy',
    shortLabel: 'A8',
    mod: 'Underground Bazaar stocks 1 fewer Arcane Card choice per visit.'
  },
  {
    level: 9,
    name: 'Abyssal Toll',
    shortLabel: 'A9',
    mod: 'Each Act enforces a persistent Act Affix (Spore Seep, Tremor Tax, Vanguard Drop, Basalt Pillar, or Abyssal Veil).'
  },
  {
    level: 10,
    name: "Sovereign's Decree",
    shortLabel: 'A10',
    mod: 'Floor 15 Sovereign Tesseract locks 2 opposite Void Cells into the 12-Col Ethereal Cylinder.'
  }
];

const ABYSSAL_AFFIX_CATALOG = {
  tectonic_drift: {
    id: 'tectonic_drift',
    name: 'Tectonic Drift',
    icon: '🌋',
    desc: 'Every 4 turns, non-void tokens shift +1 column laterally (wrapping on the 12-Col Cylinder) with a stalemate safety check.'
  },
  null_seam: {
    id: 'null_seam',
    name: 'Null Seam',
    icon: '🕳️',
    desc: 'Triggered Enchanted Slots collapse into locked Void Cells when at least 4 winning lines remain.'
  },
  arcane_static: {
    id: 'arcane_static',
    name: 'Arcane Static',
    icon: '⚡',
    desc: 'Casting 3+ Arcane Cards in one turn shuffles a temporary Dead Weight into your draw pile.'
  },
  twin_crown: {
    id: 'twin_crown',
    name: 'Twin Crown',
    icon: '👑',
    desc: 'Every 5 turns, the Abyss drops an extra non-lethal pressure token (or Stone) toward the center.'
  },
  gravity_tremor: {
    id: 'gravity_tremor',
    name: 'Gravity Tremor',
    icon: '🪨',
    desc: 'Starts each Endless floor with 1 additional symmetric Petrified Stone anchor.'
  }
};

const ABYSSAL_AFFIX_ORDER = [
  'tectonic_drift',
  'null_seam',
  'arcane_static',
  'twin_crown',
  'gravity_tremor'
];

const TRANSCENDENT_BOON_CATALOG = {
  overclock_gambit: {
    id: 'overclock_gambit',
    icon: '⚡',
    name: 'Overclock Gambit',
    accent: 'border-amber-400/55 bg-amber-950/45 text-amber-200',
    desc: '+1 Max Mana (up to 6) and +1 Gambit Relic Slot (up to 6).'
  },
  echo_forge: {
    id: 'echo_forge',
    icon: '🪞',
    name: 'Echo Forge',
    accent: 'border-teal-400/55 bg-teal-950/45 text-teal-200',
    desc: '+1 Hand Size (up to 6) and +2 Free Bazaar Rerolls for the next Cycle.'
  },
  stratum_ward: {
    id: 'stratum_ward',
    icon: '🛡️',
    name: 'Stratum Ward',
    accent: 'border-fuchsia-400/55 bg-fuchsia-950/45 text-fuchsia-200',
    desc: '+4 Seismic Stability on the next floor and +$12 instant Gold.'
  }
};

// Backwards-friendly aliases
const ENDLESS_AFFIX_CATALOG = ABYSSAL_AFFIX_CATALOG;
const ENDLESS_BOON_CATALOG = TRANSCENDENT_BOON_CATALOG;

function loadAscensionProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(ASCENSION_STORAGE_KEY) || '{}');
    return {
      maxClearedByVessel: (raw && typeof raw.maxClearedByVessel === 'object' && raw.maxClearedByVessel) || {},
      bestEndlessFloorByVessel: (raw && typeof raw.bestEndlessFloorByVessel === 'object' && raw.bestEndlessFloorByVessel) || {},
      sandboxUnlockAll: !!raw.sandboxUnlockAll,
      selectedLevel: Math.max(0, Math.min(10, parseInt(raw.selectedLevel, 10) || 0))
    };
  } catch (_) {
    return {
      maxClearedByVessel: {},
      bestEndlessFloorByVessel: {},
      sandboxUnlockAll: false,
      selectedLevel: 0
    };
  }
}

function saveAscensionProgress(prog) {
  try {
    localStorage.setItem(ASCENSION_STORAGE_KEY, JSON.stringify(prog));
  } catch (_) {}
}

function getVesselMaxAscension(loadoutId = (typeof state !== 'undefined' && state ? state.loadoutId : 'spelunker')) {
  const prog = loadAscensionProgress();
  const val = prog.maxClearedByVessel[loadoutId];
  return Number.isInteger(val) ? val : -1;
}

function getMaxUnlockedAscension(loadoutId = (typeof state !== 'undefined' && state ? state.loadoutId : 'spelunker')) {
  const prog = loadAscensionProgress();
  if (prog.sandboxUnlockAll) return 10;
  // Unlock globally based on highest clear across any Vessel (or this Vessel) to avoid tedious per-vessel grinding
  let bestGlobal = -1;
  for (const v of Object.values(prog.maxClearedByVessel || {})) {
    if (Number.isInteger(v) && v > bestGlobal) bestGlobal = v;
  }
  const vesselCleared = prog.maxClearedByVessel[loadoutId];
  const effectiveBest = Number.isInteger(vesselCleared) ? Math.max(bestGlobal, vesselCleared) : bestGlobal;
  return effectiveBest >= 0 ? Math.min(10, effectiveBest + 1) : 0;
}

function setAscensionSandboxUnlockAll(enabled) {
  const prog = loadAscensionProgress();
  prog.sandboxUnlockAll = !!enabled;
  saveAscensionProgress(prog);
  return prog.sandboxUnlockAll;
}

function recordAscensionVictory(
  loadoutId = (typeof state !== 'undefined' && state ? state.loadoutId : 'spelunker'),
  ascLevel = (typeof state !== 'undefined' && state ? state.ascensionLevel : 0),
  floorReached = 15
) {
  if (typeof state !== 'undefined' && state) {
    if (state.runMode === 'daily' || (state.duelMode && state.duelMode.active)) return null;
  }
  const prog = loadAscensionProgress();
  const cleanFloor = Math.max(1, parseInt(floorReached, 10) || 15);
  const prevBestFloor = parseInt(prog.bestEndlessFloorByVessel[loadoutId], 10) || 0;
  if (cleanFloor > prevBestFloor) {
    prog.bestEndlessFloorByVessel[loadoutId] = cleanFloor;
  }

  let newlyUnlocked = null;
  if (typeof state === 'undefined' || !state || (state.difficulty === 'HARD' && !state.victoryLockedForAscension)) {
    if (typeof state !== 'undefined' && state) state.victoryLockedForAscension = true;
    const prevCleared = Number.isInteger(prog.maxClearedByVessel[loadoutId]) ? prog.maxClearedByVessel[loadoutId] : -1;
    const lvl = Math.max(0, Math.min(10, parseInt(ascLevel, 10) || 0));
    if (lvl > prevCleared) {
      prog.maxClearedByVessel[loadoutId] = lvl;
      if (lvl < 10) newlyUnlocked = lvl + 1;
    }
  }
  saveAscensionProgress(prog);
  return newlyUnlocked;
}

function getAscensionLevel() {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) return 0;
  if (typeof state === 'undefined' || !state || state.difficulty !== 'HARD' || state.runMode === 'daily') return 0;
  const raw = Number.isFinite(Number(state.ascensionLevel)) ? Math.floor(Number(state.ascensionLevel)) : 0;
  return Math.max(0, Math.min(10, raw));
}

function isAscensionActive(minLevel = 1) {
  return getAscensionLevel() >= minLevel;
}

function getEndlessCycleForFloorIdx(floorIdx = (typeof state !== 'undefined' && state ? state.floorIdx : 0)) {
  const f = Math.max(0, Number(floorIdx) || 0);
  const total = typeof TOTAL_FLOORS === 'number' ? TOTAL_FLOORS : 15;
  return f >= total ? Math.floor((f - total) / 3) + 1 : 0;
}

function rollEndlessCycleAffixes(cycle = 1, seedCode = (typeof state !== 'undefined' && state ? state.seedCode : 'ENDLESS')) {
  const cleanCycle = Math.max(1, parseInt(cycle, 10) || 1);
  const count = Math.min(3, cleanCycle); // Cycle 1 = 1 affix, Cycle 2 = 2 affixes, Cycle 3+ = 3 affixes
  const prng = typeof createLocalPrng === 'function'
    ? createLocalPrng(`${seedCode || 'ENDLESS'}::endless_cycle_${cleanCycle}`)
    : Math.random;
  const shuffled = typeof seededShuffleArray === 'function'
    ? seededShuffleArray(ABYSSAL_AFFIX_ORDER, prng)
    : ABYSSAL_AFFIX_ORDER.slice();
  const picked = shuffled.slice(0, count);
  if (typeof state !== 'undefined' && state) {
    state.activeAbyssalAffixes = picked;
    state.endlessAffixes = picked;
  }
  return picked;
}

function getEndlessBossHpBonus(cycle = 1) {
  const cleanCycle = Math.max(1, parseInt(cycle, 10) || 1);
  return Math.min(4, Math.floor(cleanCycle / 2));
}

function getEffectiveReservePouchCap() {
  const baseCap = 5;
  const asc = getAscensionLevel();
  if (asc < 6) return baseCap;
  // Guardrail: Bastion keeps 4 minimum so stone-alchemist starter kit isn't crushed
  const loadoutId = (typeof state !== 'undefined' && state && state.loadoutId) ? state.loadoutId : 'spelunker';
  return loadoutId === 'bastion' ? 4 : Math.max(3, baseCap - 1);
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    ASCENSION_STORAGE_KEY,
    ASCENSION_TIERS,
    ABYSSAL_AFFIX_CATALOG,
    ABYSSAL_AFFIX_ORDER,
    ENDLESS_AFFIX_CATALOG,
    TRANSCENDENT_BOON_CATALOG,
    ENDLESS_BOON_CATALOG,
    loadAscensionProgress,
    saveAscensionProgress,
    getVesselMaxAscension,
    getMaxUnlockedAscension,
    setAscensionSandboxUnlockAll,
    recordAscensionVictory,
    getAscensionLevel,
    isAscensionActive,
    getEndlessCycleForFloorIdx,
    rollEndlessCycleAffixes,
    getEndlessBossHpBonus,
    getEffectiveReservePouchCap
  });
}
