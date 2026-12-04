// ============================================================================
// DETERMINISTIC SEEDED PRNG, UTC DAILY DESCENT & MUTATOR ENGINE
// (js/engine/seededRng.js — 100% Client-Side & file:// Compatible)
// ============================================================================

const DAILY_RECORDS_STORAGE_KEY = 'c4_subterranean_daily_records_v1';
const SEED_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DAILY_MUTATOR_CATALOG = {
  gilded_veins: {
    id: 'gilded_veins',
    name: 'Gilded Veins',
    icon: '🪙',
    shortBadge: '🪙 Gilded Veins',
    desc: '+2 extra Gilded Slots spawn every floor, while Underground Bazaar prices increase by +20%.',
    loreDesc: '“Glittering seams.” Rich gold veins line the board, though merchants charge a prospector’s tariff.'
  },
  volatile_strata: {
    id: 'volatile_strata',
    name: 'Volatile Strata',
    icon: '🌶️',
    shortBadge: '🌶️ Volatile Strata',
    desc: '+2 extra Volatile Spice Slots spawn every floor, and starting Seismic Stability is reduced by -2.',
    loreDesc: '“Trembling brimstone.” Spice pockets supercharge mana beneath an unstable cavern roof.'
  },
  leyline_surge: {
    id: 'leyline_surge',
    name: 'Leyline Surge',
    icon: '⚡',
    shortBadge: '⚡ Leyline Surge',
    desc: '+1 Starting Max Mana & +1 Hand Cap on Floor 1, while Boss abilities trigger 1 turn faster.',
    loreDesc: '“Overcharged arcane vein.” Spells flow freely, waking the ancient guardians early.'
  },
  gremlin_syndicate: {
    id: 'gremlin_syndicate',
    name: 'Gremlin Syndicate',
    icon: '👺',
    shortBadge: '👺 Gremlin Syndicate',
    desc: 'Start Floor 1 with +$9 Gold & +1 Free Reroll per Act, with a 20% Gremlin Bounty Lien each floor.',
    loreDesc: '“Venture capital.” Gremlin loan-sharks fund your delve for a cut of every floor bounty.'
  },
  petrified_canopy: {
    id: 'petrified_canopy',
    name: 'Petrified Canopy',
    icon: '🪨',
    shortBadge: '🪨 Petrified Canopy',
    desc: '2 Petrified Stones drop at the start of every floor, and shattering any token awards +$1 Gold.',
    loreDesc: '“Falling stalactites.” Calcified blockers clutter the grid, rewarding explosive demolition.'
  },
  arachnid_nest: {
    id: 'arachnid_nest',
    name: 'Arachnid Nest',
    icon: '🕸️',
    shortBadge: '🕸️ Arachnid Nest',
    desc: '+2 Silk Web Slots spawn every floor, and starting Seismic Stability increases by +3.',
    loreDesc: '“Woven rafters.” Thick spider silk reinforces the ceiling while snaring careless drops.'
  },
  prismatic_convergence: {
    id: 'prismatic_convergence',
    name: 'Prismatic Convergence',
    icon: '🔮',
    shortBadge: '🔮 Prismatic Convergence',
    desc: '+1 Wild Amplifier Slot spawns every floor, and Bosses deploy +1 opening headstart token.',
    loreDesc: '“Refracted crystal.” Wild prism rings empower four-in-a-row combos on both sides.'
  },
  high_roller_pit: {
    id: 'high_roller_pit',
    name: 'High-Roller Pit',
    icon: '🎡',
    shortBadge: '🎡 High-Roller Pit',
    desc: '+1 Free Wheel of Fate spin every floor, and Underground Bazaar Arcane Cards cost -$1 Gold.',
    loreDesc: '“Underground casino.” The wheel spins on the house and spell scrolls sell at clearance.'
  }
};

const DAILY_MUTATOR_ORDER = [
  'gilded_veins',
  'volatile_strata',
  'leyline_surge',
  'gremlin_syndicate',
  'petrified_canopy',
  'arachnid_nest',
  'prismatic_convergence',
  'high_roller_pit'
];

// ----------------------------------------------------------------------------
// 1. 32-BIT FNV-1A + MURMUR3 AVALANCHE HASH & MULBERRY32 PRNG
// ----------------------------------------------------------------------------
function hashSeedToUint32(input) {
  const str = String(input || 'SUBTERRANEAN-ASCENSION');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  const out = h >>> 0;
  return out === 0 ? 0x9e3779b9 : out;
}

function createLocalPrng(seedInput) {
  let s = typeof seedInput === 'number'
    ? ((seedInput >>> 0) || 0x9e3779b9)
    : hashSeedToUint32(seedInput);

  return function nextFloat() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateFreshSeedCode(prefix = '') {
  let raw = '';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 8; i++) {
      raw += SEED_CODE_ALPHABET[bytes[i] % SEED_CODE_ALPHABET.length];
      if (i === 3 && !prefix) raw += '-';
    }
  } else {
    for (let i = 0; i < 8; i++) {
      raw += SEED_CODE_ALPHABET[Math.floor(Math.random() * SEED_CODE_ALPHABET.length)];
      if (i === 3 && !prefix) raw += '-';
    }
  }
  return prefix ? `${prefix}-${raw.slice(0, 4)}` : raw;
}

function normalizeSeedCode(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  const cleaned = rawInput
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 28);
  return cleaned;
}

function isDailySeedString(seedCode) {
  if (!seedCode || typeof seedCode !== 'string') return false;
  return /^DLY-\d{8}$/.test(seedCode.trim().toUpperCase());
}

function extractDateKeyFromDailySeed(seedCode) {
  const norm = normalizeSeedCode(seedCode);
  const m = /^DLY-(\d{4})(\d{2})(\d{2})$/.exec(norm);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function gameRandom() {
  if (typeof state === 'undefined' || !state) {
    return Math.random();
  }
  if (typeof state.rngState !== 'number' || !Number.isFinite(state.rngState)) {
    state.rngState = hashSeedToUint32(state.seedCode || 'SUBTERRANEAN');
  }
  let s = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = s >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.rngCalls = (state.rngCalls || 0) + 1;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function nextSeededUint32() {
  return (Math.floor(gameRandom() * 4294967296) >>> 0) || 0x9e3779b9;
}

function seededShuffleArray(arr, customRng = null) {
  const rng = typeof customRng === 'function' ? customRng : gameRandom;
  const a = Array.isArray(arr) ? arr.slice() : [];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function reseedForStage(stageTag) {
  if (typeof state === 'undefined' || !state) return;
  if (!state.seedCode) {
    state.seedCode = generateFreshSeedCode();
  }
  const compositeKey = `${state.seedCode}::${stageTag}`;
  state.rngState = hashSeedToUint32(compositeKey);
}

// ----------------------------------------------------------------------------
// 2. UTC DAILY DESCENT GENERATOR & MUTATOR HELPERS
// ----------------------------------------------------------------------------
function getCurrentUtcDateKey(nowDate = new Date()) {
  const y = nowDate.getUTCFullYear();
  const m = String(nowDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(nowDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDailySeedCode(dateKey = getCurrentUtcDateKey()) {
  return `DLY-${String(dateKey).replace(/-/g, '')}`;
}

function getUtcResetCountdownText(nowDate = new Date()) {
  const nextUtcMidnight = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate() + 1,
    0, 0, 0
  );
  const diffMs = Math.max(0, nextUtcMidnight - nowDate.getTime());
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m UTC`;
}

function getDailyDescentSpec(dateKey = getCurrentUtcDateKey()) {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey))
    ? String(dateKey)
    : getCurrentUtcDateKey();
  const seedCode = getDailySeedCode(cleanDate);
  const prng = createLocalPrng(`C4_DAILY_V63::${cleanDate}`);

  const vessels = (typeof LOADOUT_ORDER !== 'undefined' && Array.isArray(LOADOUT_ORDER) && LOADOUT_ORDER.length > 0)
    ? LOADOUT_ORDER
    : ['spelunker', 'bloodletter', 'croupier', 'bastion', 'chronomancer', 'paradox'];

  // Use epoch day count + deterministic offset so consecutive days always rotate Delver Vessels
  const parts = cleanDate.split('-').map((n) => parseInt(n, 10));
  const epochDay = Math.floor(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1) / 86400000);
  const vesselIdx = ((epochDay % vessels.length) + vessels.length) % vessels.length;
  const loadoutId = vessels[vesselIdx];

  // Pick 2 distinct Daily Mutators deterministically
  const shuffledMutators = seededShuffleArray(DAILY_MUTATOR_ORDER, prng);
  const mutatorIds = shuffledMutators.slice(0, 2);
  const mutators = mutatorIds.map((id) => DAILY_MUTATOR_CATALOG[id]).filter(Boolean);

  return {
    dateKey: cleanDate,
    seedCode,
    loadoutId,
    difficulty: 'MEDIUM',
    mutatorIds,
    mutators
  };
}

function hasRunMutator(mutatorId) {
  if (typeof state === 'undefined' || !state || !Array.isArray(state.activeMutators)) return false;
  return state.activeMutators.includes(mutatorId);
}

function getActiveMutatorObjects() {
  if (typeof state === 'undefined' || !state || !Array.isArray(state.activeMutators)) return [];
  return state.activeMutators.map((id) => DAILY_MUTATOR_CATALOG[id]).filter(Boolean);
}

function getMutatorDisplayDesc(mut) {
  if (!mut) return '';
  const useSimple = (typeof userSettings !== 'undefined' && userSettings && userSettings.simplifiedViewEnabled !== false);
  return useSimple && mut.loreDesc ? mut.loreDesc : mut.desc;
}

// ----------------------------------------------------------------------------
// 3. DAILY DESCENT LOCAL LEADERBOARD & STREAK PERSISTENCE
// ----------------------------------------------------------------------------
function loadDailyDescentRecords() {
  try {
    const raw = localStorage.getItem(DAILY_RECORDS_STORAGE_KEY);
    if (!raw) return { byDate: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.byDate && typeof parsed.byDate === 'object') {
      return parsed;
    }
  } catch (_) {}
  return { byDate: {} };
}

function saveDailyDescentRecords(records) {
  try {
    localStorage.setItem(DAILY_RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch (_) {}
}

function getTodayDailyRecord(dateKey = getCurrentUtcDateKey()) {
  const records = loadDailyDescentRecords();
  return records.byDate[dateKey] || null;
}

function markDailyDescentStarted(dateKey = getCurrentUtcDateKey(), seedCode = '') {
  const records = loadDailyDescentRecords();
  const prev = records.byDate[dateKey];
  if (!prev) {
    records.byDate[dateKey] = {
      dateKey,
      seedCode: seedCode || getDailySeedCode(dateKey),
      attempts: 1,
      completed: false,
      won: false,
      firstAttemptFloor: 1,
      firstAttemptWon: false,
      bestFloor: 1,
      bestGold: 0,
      bestOverkills: 0,
      updatedAt: Date.now()
    };
  } else {
    prev.attempts = (prev.attempts || 1) + 1;
    prev.updatedAt = Date.now();
  }
  saveDailyDescentRecords(records);
  return records.byDate[dateKey];
}

function recordDailyDescentFinish({ dateKey, isWin, floorReached, gold, overkills, turns }) {
  if (!dateKey) return null;
  const records = loadDailyDescentRecords();
  const cur = records.byDate[dateKey] || {
    dateKey,
    seedCode: getDailySeedCode(dateKey),
    attempts: 1,
    completed: false,
    won: false,
    firstAttemptFloor: floorReached,
    firstAttemptWon: !!isWin,
    bestFloor: 1,
    bestGold: 0,
    bestOverkills: 0
  };

  if (!cur.completed) {
    cur.firstAttemptFloor = floorReached;
    cur.firstAttemptWon = !!isWin;
  }
  cur.completed = true;
  cur.won = !!(cur.won || isWin);
  cur.bestFloor = Math.max(cur.bestFloor || 1, floorReached || 1);
  cur.bestGold = Math.max(cur.bestGold || 0, gold || 0);
  cur.bestOverkills = Math.max(cur.bestOverkills || 0, overkills || 0);
  cur.lastTurns = turns || 0;
  cur.updatedAt = Date.now();

  records.byDate[dateKey] = cur;
  saveDailyDescentRecords(records);
  return cur;
}

function getDailyStreakStats(todayKey = getCurrentUtcDateKey()) {
  const records = loadDailyDescentRecords();
  const byDate = records.byDate || {};
  let playStreak = 0;
  let winStreak = 0;
  let totalWins = 0;
  let totalPlayed = 0;

  for (const rec of Object.values(byDate)) {
    if (rec && rec.completed) {
      totalPlayed++;
      if (rec.won) totalWins++;
    }
  }

  const parts = todayKey.split('-').map((n) => parseInt(n, 10));
  let cursorMs = Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  // If today isn't completed yet, count streak starting from yesterday so active streaks stay visible
  if (!byDate[todayKey] || !byDate[todayKey].completed) {
    cursorMs -= 86400000;
  }

  for (let d = 0; d < 365; d++) {
    const dt = new Date(cursorMs - d * 86400000);
    const k = getCurrentUtcDateKey(dt);
    const entry = byDate[k];
    if (entry && entry.completed) {
      playStreak++;
    } else {
      break;
    }
  }

  for (let d = 0; d < 365; d++) {
    const dt = new Date(cursorMs - d * 86400000);
    const k = getCurrentUtcDateKey(dt);
    const entry = byDate[k];
    if (entry && entry.completed && entry.won) {
      winStreak++;
    } else {
      break;
    }
  }

  return { playStreak, winStreak, totalWins, totalPlayed };
}

// ----------------------------------------------------------------------------
// 4. ZERO-BACKEND URL CHALLENGE QUERY PARSER (?seed=... / ?daily=1 / ?duel=1)
// ----------------------------------------------------------------------------
function escapeHtmlEntities(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseStartupUrlChallenge() {
  try {
    if (typeof window === 'undefined' || !window.location) return null;
    const params = new URLSearchParams(window.location.search || '');
    const duelParam = params.get('duel');
    if (duelParam) {
      const cleanDuelSeed = normalizeSeedCode(duelParam) || generateFreshSeedCode('DUEL');
      return { mode: 'duel', roomOrOffer: cleanDuelSeed };
    }
    const dailyParam = params.get('daily');
    if (dailyParam === '1' || dailyParam === 'true') {
      const spec = getDailyDescentSpec();
      return { mode: 'daily', spec };
    }
    const rawSeed = params.get('seed');
    if (rawSeed) {
      const norm = normalizeSeedCode(rawSeed);
      if (!norm) return null;
      if (isDailySeedString(norm)) {
        const dKey = extractDateKeyFromDailySeed(norm) || getCurrentUtcDateKey();
        return { mode: 'daily', spec: getDailyDescentSpec(dKey) };
      }
      const vesselParam = (params.get('vessel') || '').trim().toLowerCase();
      const diffParam = (params.get('tier') || '').trim().toUpperCase();
      const rawAsc = parseInt(params.get('asc') || '0', 10);
      const ascParam = Number.isFinite(rawAsc) ? Math.max(0, Math.min(10, rawAsc)) : 0;
      return {
        mode: 'seeded',
        seedCode: norm,
        loadoutId: vesselParam || null,
        difficulty: diffParam || null,
        ascensionLevel: ascParam
      };
    }
  } catch (_) {}
  return null;
}

if (typeof window !== 'undefined') {
  Object.assign(window, {
    DAILY_RECORDS_STORAGE_KEY,
    DAILY_MUTATOR_CATALOG,
    DAILY_MUTATOR_ORDER,
    escapeHtmlEntities,
    hashSeedToUint32,
    createLocalPrng,
    generateFreshSeedCode,
    normalizeSeedCode,
    isDailySeedString,
    extractDateKeyFromDailySeed,
    gameRandom,
    nextSeededUint32,
    seededShuffleArray,
    reseedForStage,
    getCurrentUtcDateKey,
    getDailySeedCode,
    getUtcResetCountdownText,
    getDailyDescentSpec,
    hasRunMutator,
    getActiveMutatorObjects,
    getMutatorDisplayDesc,
    loadDailyDescentRecords,
    getTodayDailyRecord,
    markDailyDescentStarted,
    recordDailyDescentFinish,
    getDailyStreakStats,
    parseStartupUrlChallenge
  });
}
