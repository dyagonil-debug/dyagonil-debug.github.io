// ============================================================================
// MID-RUN SAVE & RESUME PERSISTENCE ENGINE (js/state/persistence.js)
// ============================================================================
const RUN_SAVE_STORAGE_KEY = 'c4_subterranean_saved_run_v2';
const RUN_SAVE_SCHEMA_VERSION = 2;

const TRANSIENT_STATE_KEYS = new Set([
  'busy',
  'isAnimating',
  'aiThinking',
  'isAiThinking',
  'inputLocked',
  'turnLocked',
  'isSpinningRoulette',
  'rouletteSpinning',
  'activeModal',
  'previewCol',
  'hoveredCol',
  'hoverCol',
  'pendingDropCol',
  'selectedCardIdx',
  'selectedCardIndex',
  'selectedReserveIdx',
  'selectedReserveIndex',
  'winningCells',
  'winLine',
  'aiTimeoutId',
  'turnTimerId',
  '_armedSellGambitId',
  '_armedSellTimer',
  'isCarouselRotating',
  'isCylinderLowering',
  'isCavernCrumbling',
  'forceBossRetaliationThisTurn',
  'meshes'
]);

const SAFE_TRANSIENT_DEFAULTS = {
  busy: false,
  isAnimating: false,
  aiThinking: false,
  isAiThinking: false,
  inputLocked: false,
  turnLocked: false,
  isSpinningRoulette: false,
  rouletteSpinning: false,
  isCarouselRotating: false,
  isCylinderLowering: false,
  isCavernCrumbling: false,
  forceBossRetaliationThisTurn: false,
  _armedSellGambitId: null,
  _armedSellTimer: null,
  previewCol: -1,
  hoveredCol: -1,
  hoverCol: -1,
  pendingDropCol: null,
  selectedCardIdx: null,
  selectedCardIndex: null,
  selectedReserveIdx: null,
  selectedReserveIndex: null
};

let _saveGateLocked = false;
let _bootCachedPayload = null;
let _isRestoringRun = false;
let _lastSavedFingerprint = null;
let _suppressFloorStartToasts = false;

function isTutorialCurrentlyActive() {
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) return true;
  if (typeof state !== 'undefined' && state && state.duelMode && state.duelMode.active) return true;
  if (typeof window !== 'undefined' && window.tutorialActive) return true;
  if (typeof tutorialActive !== 'undefined' && tutorialActive) return true;
  const tutEl = document.getElementById('tutorial-overlay');
  return !!(tutEl && !tutEl.classList.contains('hidden') && tutEl.style.display !== 'none');
}

// ----------------------------------------------------------------------------
// 1. CATALOG LOOKUP & STATE SERIALIZATION
// ----------------------------------------------------------------------------
function buildCatalogLookupMap() {
  const map = new Map();
  const cfg = (window.C4 && window.C4.config) ? window.C4.config : {};

  function indexCollection(col, prefix) {
    if (!col || typeof col !== 'object') return;
    if (Array.isArray(col)) {
      for (const item of col) {
        if (item && typeof item === 'object') {
          const id = item.id || item.key || item.code || item.name;
          if (id) {
            map.set(`${prefix}:${id}`, item);
            map.set(`any:${id}`, item);
          }
        }
      }
    } else {
      for (const [k, item] of Object.entries(col)) {
        if (item && typeof item === 'object') {
          map.set(`${prefix}:${k}`, item);
          map.set(`any:${k}`, item);
          const id = item.id || item.key || item.code || item.name;
          if (id) {
            map.set(`${prefix}:${id}`, item);
            map.set(`any:${id}`, item);
          }
        }
      }
    }
  }

  indexCollection(cfg.BOARD_TOPOLOGIES, 'topology');
  indexCollection(cfg.CARD_CATALOG, 'card');
  indexCollection(cfg.RESERVE_CATALOG, 'reserve');
  indexCollection(cfg.GAMBIT_CATALOG, 'gambit');
  indexCollection(cfg.ENCHANT_TYPES, 'enchant');
  indexCollection(cfg.ROULETTE_WEDGES, 'wedge');
  indexCollection(cfg.DIFFICULTY_TIERS, 'difficulty');
  indexCollection(cfg.DAILY_MUTATOR_CATALOG, 'mutator');

  if (cfg.BOSS_POOLS_BY_ACT && typeof cfg.BOSS_POOLS_BY_ACT === 'object') {
    for (const pool of Object.values(cfg.BOSS_POOLS_BY_ACT)) {
      indexCollection(pool, 'boss');
    }
  }

  return map;
}

function sanitizeForSerialization(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  const t = typeof value;
  if (t === 'number' || t === 'string' || t === 'boolean') return value;
  if (t === 'function' || t === 'symbol') return undefined;

  if (t === 'object') {
    if (seen.has(value)) return undefined;
    if (
      value.nodeType ||
      value.isObject3D ||
      value.isMaterial ||
      value.isBufferGeometry ||
      value.isTexture ||
      value.isScene ||
      value.isCamera ||
      (typeof HTMLElement !== 'undefined' && value instanceof HTMLElement)
    ) {
      return undefined;
    }

    seen.add(value);

    if (Array.isArray(value)) {
      const arr = [];
      for (let i = 0; i < value.length; i++) {
        const cleaned = sanitizeForSerialization(value[i], seen);
        arr.push(cleaned === undefined ? null : cleaned);
      }
      seen.delete(value);
      return arr;
    }

    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (TRANSIENT_STATE_KEYS.has(k)) continue;
      if (k.startsWith('_three') || k.endsWith('Mesh') || k.endsWith('Group')) continue;
      const cleaned = sanitizeForSerialization(v, seen);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    seen.delete(value);
    return out;
  }
  return undefined;
}

function rehydrateFromCatalogs(value, catalogMap, parentKey = '') {
  if (!value || typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map((item) => rehydrateFromCatalogs(item, catalogMap, parentKey));
  }

  // Bazaar shopItems already carry scaled prices, custom display names & bought flags — never overwrite with raw catalog templates
  if (parentKey === 'shopItems') {
    return Object.assign({}, value);
  }

  let scopedPrefix = 'any';
  if (parentKey === 'currentTopology' || parentKey === 'topology' || parentKey === 'shuffledTopologyPool') {
    scopedPrefix = 'topology';
  } else if (parentKey === 'shuffledBossPool' || parentKey === 'bossArchetype') {
    scopedPrefix = 'boss';
  }

  const candidateId = value.id || value.key || value.code || value.topologyId || value.bossId;
  const lookupKey = `${scopedPrefix}:${candidateId}`;
  if (candidateId && (catalogMap.has(lookupKey) || (scopedPrefix === 'any' && catalogMap.has(`any:${candidateId}`)))) {
    const template = catalogMap.get(lookupKey) || catalogMap.get(`any:${candidateId}`);
    const rehydrated = Object.assign({}, template);
    for (const [k, v] of Object.entries(value)) {
      rehydrated[k] = rehydrateFromCatalogs(v, catalogMap, k);
    }
    return rehydrated;
  }

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = rehydrateFromCatalogs(v, catalogMap, k);
  }
  return out;
}

// ----------------------------------------------------------------------------
// 2. THREE.JS 3D TOKEN & ENCHANT MESH SNAPSHOTTING
// ----------------------------------------------------------------------------
function serializeThreeObject(obj) {
  if (!obj || !obj.isObject3D) return null;

  const node = {
    isMesh: !!obj.isMesh,
    name: obj.name || '',
    visible: obj.visible !== false,
    pos: [obj.position.x, obj.position.y, obj.position.z],
    rot: [obj.rotation.x, obj.rotation.y, obj.rotation.z],
    scale: [obj.scale.x, obj.scale.y, obj.scale.z],
    userData: sanitizeForSerialization(obj.userData || {}),
    children: []
  };

  if (obj.isMesh && obj.geometry && obj.material) {
    const g = obj.geometry;
    node.geom = {
      type: g.type || 'CylinderGeometry',
      params: g.parameters ? sanitizeForSerialization(g.parameters) : null
    };

    const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (m) {
      node.mat = {
        type: m.type || 'MeshStandardMaterial',
        color: (m.color && typeof m.color.getHex === 'function') ? m.color.getHex() : 0xffffff,
        emissive: (m.emissive && typeof m.emissive.getHex === 'function') ? m.emissive.getHex() : 0x000000,
        emissiveIntensity: typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 1,
        roughness: typeof m.roughness === 'number' ? m.roughness : 0.4,
        metalness: typeof m.metalness === 'number' ? m.metalness : 0.3,
        transparent: !!m.transparent,
        opacity: typeof m.opacity === 'number' ? m.opacity : 1,
        wireframe: !!m.wireframe,
        side: typeof m.side === 'number' ? m.side : 0
      };
    }
  }

  if (Array.isArray(obj.children)) {
    for (const child of obj.children) {
      const serializedChild = serializeThreeObject(child);
      if (serializedChild) node.children.push(serializedChild);
    }
  }

  return node;
}

function reconstructThreeObject(node) {
  if (!node || typeof THREE === 'undefined') return null;

  let obj3d = null;
  if (node.isMesh && node.geom && node.mat) {
    let geometry = null;
    const p = node.geom.params || {};
    const gType = node.geom.type;

    try {
      if (gType === 'CylinderGeometry' || gType === 'CylinderBufferGeometry') {
        if (typeof tokenGeo !== 'undefined' && tokenGeo) {
          geometry = tokenGeo;
        } else {
          geometry = new THREE.CylinderGeometry(
            p.radiusTop ?? 0.44,
            p.radiusBottom ?? 0.44,
            p.height ?? 0.32,
            p.radialSegments ?? 28,
            p.heightSegments ?? 1,
            p.openEnded ?? false
          );
          geometry.rotateX(Math.PI / 2);
        }
      } else if (gType === 'TorusGeometry' || gType === 'TorusBufferGeometry') {
        if (Math.abs((p.radius ?? 0) - 0.22) < 0.01 && typeof tokenInnerRingGeo !== 'undefined' && tokenInnerRingGeo) {
          geometry = tokenInnerRingGeo;
        } else if (Math.abs((p.radius ?? 0) - 0.36) < 0.01 && typeof enchantRingGeo !== 'undefined' && enchantRingGeo) {
          geometry = enchantRingGeo;
        } else {
          geometry = new THREE.TorusGeometry(
            p.radius ?? 0.38,
            p.tube ?? 0.08,
            p.radialSegments ?? 16,
            p.tubularSegments ?? 32
          );
        }
      } else if (gType === 'SphereGeometry' || gType === 'SphereBufferGeometry') {
        geometry = new THREE.SphereGeometry(p.radius ?? 0.42, p.widthSegments ?? 24, p.heightSegments ?? 16);
      } else if (gType === 'BoxGeometry' || gType === 'BoxBufferGeometry') {
        geometry = new THREE.BoxGeometry(p.width ?? 0.8, p.height ?? 0.8, p.depth ?? 0.25);
      } else if (gType === 'RingGeometry' || gType === 'RingBufferGeometry') {
        geometry = new THREE.RingGeometry(p.innerRadius ?? 0.25, p.outerRadius ?? 0.42, p.thetaSegments ?? 32);
      } else if (gType === 'OctahedronGeometry' || gType === 'OctahedronBufferGeometry') {
        geometry = new THREE.OctahedronGeometry(p.radius ?? 0.4, p.detail ?? 0);
      } else if (gType === 'IcosahedronGeometry' || gType === 'IcosahedronBufferGeometry') {
        geometry = new THREE.IcosahedronGeometry(p.radius ?? 0.4, p.detail ?? 0);
      } else if (gType === 'ConeGeometry' || gType === 'ConeBufferGeometry') {
        geometry = new THREE.ConeGeometry(p.radius ?? 0.4, p.height ?? 0.6, p.radialSegments ?? 24);
      } else if (typeof THREE[gType] === 'function') {
        geometry = new THREE[gType]();
      }
    } catch (_) {}

    if (!geometry) {
      geometry = (typeof tokenGeo !== 'undefined' && tokenGeo)
        ? tokenGeo
        : new THREE.CylinderGeometry(0.44, 0.44, 0.32, 28).rotateX(Math.PI / 2);
    }

    let material = null;
    const hexColor = node.mat.color ?? 0xffffff;
    if (!node.mat.transparent) {
      if (hexColor === 0xfbbf24 && typeof playerMat !== 'undefined' && playerMat) material = playerMat;
      else if (hexColor === 0x14b8a6 && typeof aiMat !== 'undefined' && aiMat) material = aiMat;
      else if (hexColor === 0x78716c && typeof stoneMat !== 'undefined' && stoneMat) material = stoneMat;
      else if (hexColor === 0xe879f9 && typeof wildMat !== 'undefined' && wildMat) material = wildMat;
      else if (hexColor === 0xf59e0b && typeof brassInlayMat !== 'undefined' && brassInlayMat) material = brassInlayMat;
      else if (hexColor === 0xffffff && typeof winGlowMat !== 'undefined' && winGlowMat) material = winGlowMat;
    }

    if (!material) {
      const MatClass = (typeof THREE[node.mat.type] === 'function')
        ? THREE[node.mat.type]
        : THREE.MeshStandardMaterial;

      const matConfig = {
        color: hexColor,
        transparent: !!node.mat.transparent,
        opacity: node.mat.opacity ?? 1,
        wireframe: !!node.mat.wireframe
      };
      if (MatClass !== THREE.MeshBasicMaterial) {
        matConfig.emissive = node.mat.emissive ?? 0x000000;
        matConfig.emissiveIntensity = node.mat.emissiveIntensity ?? 1;
        if ('roughness' in node.mat) matConfig.roughness = node.mat.roughness;
        if ('metalness' in node.mat) matConfig.metalness = node.mat.metalness;
      }

      material = new MatClass(matConfig);
    }
    obj3d = new THREE.Mesh(geometry, material);
    obj3d.castShadow = true;
    obj3d.receiveShadow = true;
  } else {
    obj3d = new THREE.Group();
  }

  obj3d.name = node.name || '';
  obj3d.visible = node.visible !== false;
  if (Array.isArray(node.pos)) obj3d.position.set(node.pos[0], node.pos[1], node.pos[2]);
  if (Array.isArray(node.rot)) obj3d.rotation.set(node.rot[0], node.rot[1], node.rot[2]);
  if (Array.isArray(node.scale)) obj3d.scale.set(node.scale[0], node.scale[1], node.scale[2]);
  if (node.userData && typeof node.userData === 'object') {
    obj3d.userData = Object.assign({}, node.userData);
  }

  if (Array.isArray(node.children)) {
    for (const childNode of node.children) {
      const childObj = reconstructThreeObject(childNode);
      if (childObj) obj3d.add(childObj);
    }
  }

  return obj3d;
}

function serializeGroupChildren(group) {
  if (!group || !Array.isArray(group.children)) return [];
  const out = [];
  for (const child of group.children) {
    const serialized = serializeThreeObject(child);
    if (serialized) out.push(serialized);
  }
  return out;
}

function restoreGroupChildren(group, serializedList) {
  if (!group || !Array.isArray(serializedList)) return;
  if (typeof clearThreeGroup === 'function') {
    clearThreeGroup(group);
  } else {
    const disposedSet = new Set();
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (typeof disposeThreeObjectTree === 'function') {
        disposeThreeObjectTree(child, disposedSet);
      }
    }
  }
  for (const item of serializedList) {
    const obj = reconstructThreeObject(item);
    if (obj) group.add(obj);
  }
}

function rebuildStateMeshesGridFromScene(tGroup) {
  if (typeof state === 'undefined' || !state) return;
  const rows = typeof ROWS === 'number' ? ROWS : 6;
  const cols = typeof COLS === 'number' ? COLS : 7;

  if (
    tGroup &&
    tGroup.children.length === 0 &&
    Array.isArray(state.board) &&
    typeof spawnTokenMesh === 'function'
  ) {
    const preservedLastCell = Array.isArray(state.lastPlayedCell) ? [...state.lastPlayedCell] : null;
    state.meshes = Array.from({ length: rows }, () => Array(cols).fill(null));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = state.board[r] ? state.board[r][c] : 0;
        if (cell === PLAYER || cell === AI || cell === STONE || cell === WILD) {
          try {
            spawnTokenMesh(r, c, cell);
            if (state.meshes[r] && state.meshes[r][c] && state.meshes[r][c].userData) {
              state.meshes[r][c].position.y = state.meshes[r][c].userData.targetY ?? state.meshes[r][c].position.y;
            }
          } catch (_) {}
        }
      }
    }
    state.lastPlayedCell = preservedLastCell;
    return;
  }

  if (!tGroup || !Array.isArray(tGroup.children)) return;
  state.meshes = Array.from({ length: rows }, () => Array(cols).fill(null));

  for (const child of tGroup.children) {
    if (!child) continue;
    const ud = child.userData || {};
    if (typeof ud.row === 'number' && typeof ud.col === 'number') {
      if (state.meshes[ud.row]) {
        state.meshes[ud.row][ud.col] = child;
      }
      continue;
    }

    // Fallback spatial coordinate lookup using START_X, START_Y, CELL_SPACING
    if (typeof START_X === 'number' && typeof START_Y === 'number' && typeof CELL_SPACING === 'number') {
      const targetX = typeof ud.targetX === 'number' ? ud.targetX : child.position.x;
      const targetY = typeof ud.targetY === 'number' ? ud.targetY : child.position.y;
      const c = Math.round((targetX - START_X) / CELL_SPACING);
      const r = Math.round((targetY - START_Y) / CELL_SPACING);
      if (r >= 0 && r < rows && c >= 0 && c < cols && state.meshes[r]) {
        ud.row = r;
        ud.col = c;
        state.meshes[r][c] = child;
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 3. PROGRESS DETECTION & CHECKPOINT SAVING
// ----------------------------------------------------------------------------
function getZeroBasedFloorIndex(s) {
  if (!s) return 0;
  if (typeof s.floorIdx === 'number') return s.floorIdx;
  if (typeof s.floorIndex === 'number') return s.floorIndex;
  if (typeof s.currentFloorIndex === 'number') return s.currentFloorIndex;
  if (typeof s.floor === 'number') {
    return s.floor > 0 ? s.floor - 1 : 0;
  }
  return 0;
}

function countPlayerOrAiTokensOnBoard(s) {
  if (!s || !Array.isArray(s.board)) return 0;
  let count = 0;
  for (const row of s.board) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
      if (cell === PLAYER || cell === AI || cell === WILD) {
        count++;
      }
    }
  }
  return count;
}

function normalizeV67RunState(target) {
  if (!target || typeof target !== 'object') return target;
  const totalFloors = typeof TOTAL_FLOORS === 'number' ? TOTAL_FLOORS : 15;
  target.ascensionLevel = Math.max(0, Math.min(10, parseInt(target.ascensionLevel, 10) || 0));
  target.isEndless = Boolean(target.isEndless || (Number(target.floorIdx) || 0) >= totalFloors);
  target.endlessCycle = target.isEndless
    ? Math.max(1, parseInt(target.endlessCycle, 10) || Math.floor(((Number(target.floorIdx) || totalFloors) - totalFloors) / 3) + 1)
    : 0;
  if (!Array.isArray(target.activeAbyssalAffixes)) target.activeAbyssalAffixes = Array.isArray(target.endlessAffixes) ? [...target.endlessAffixes] : [];
  if (!Array.isArray(target.endlessAffixes)) target.endlessAffixes = [...target.activeAbyssalAffixes];
  if (!Array.isArray(target.endlessBoons)) target.endlessBoons = [];
  if (!Array.isArray(target.pendingEndlessBoonChoices)) target.pendingEndlessBoonChoices = [];
  if (!Array.isArray(target.shuffledEndlessBossPool)) target.shuffledEndlessBossPool = [];
  target.victoryLockedForAscension = Boolean(target.victoryLockedForAscension);
  target._a2CurseInjected = Boolean(target._a2CurseInjected);
  target.consecutiveBonusTurns = parseInt(target.consecutiveBonusTurns, 10) || 0;
  target._cascadeDepth = 0;
  target.arcaneStaticTriggeredThisTurn = Boolean(target.arcaneStaticTriggeredThisTurn);
  return target;
}

function isRunInIntermission(s = state) {
  return !!(s && (s.intermissionStage === 'boss_chest' || s.intermissionStage === 'endless_boon' || s.intermissionStage === 'bazaar'));
}

function isRunTerminal(s = state) {
  if (!s) return false;
  if (isRunInIntermission(s)) return false;
  if (s.runOver || s.isGameOver || s.runDefeated || s.victory || s.runComplete) {
    return true;
  }
  return false;
}

function computeFastRunFingerprint(s = state) {
  if (!s) return 0;
  // Unboxed signed 32-bit FNV-1a mix (zero HeapNumber allocations, zero JSON.stringify/join strings)
  let h = -2128831035 | 0;
  const stageCode = s.intermissionStage === 'boss_chest' ? 1 : (s.intermissionStage === 'bazaar' ? 2 : (s.intermissionStage === 'endless_boon' ? 3 : 0));
  h = Math.imul(h ^ ((s.ascensionLevel | 0) & 0x0f), 16777619);
  h = Math.imul(h ^ ((s.isEndless ? 1 : 0) | (((s.endlessCycle | 0) & 0xff) << 1)), 16777619);
  h = Math.imul(h ^ (Array.isArray(s.activeAbyssalAffixes) ? s.activeAbyssalAffixes.length : 0), 16777619);
  h = Math.imul(h ^ (Array.isArray(s.endlessBoons) ? s.endlessBoons.length : 0), 16777619);
  h = Math.imul(h ^ (getZeroBasedFloorIndex(s) | 0), 16777619);
  h = Math.imul(h ^ stageCode, 16777619);
  h = Math.imul(h ^ (s.gold | 0), 16777619);
  h = Math.imul(h ^ (s.mana | 0), 16777619);
  h = Math.imul(h ^ (s.maxMana | 0), 16777619);
  h = Math.imul(h ^ (s.stability | 0), 16777619);
  h = Math.imul(h ^ (s.turn | 0), 16777619);
  h = Math.imul(h ^ (s.turnNumber | 0), 16777619);
  h = Math.imul(h ^ (s.bossHp | 0), 16777619);
  h = Math.imul(h ^ (s.activeTesseractBoardIdx | 0), 16777619);
  h = Math.imul(h ^ ((s.tesseractPhase2ComboUsed ? 1 : 0) | (s.isCylinderPhase ? 2 : 0) | (s.voidFlamePurged ? 4 : 0)), 16777619);
  h = Math.imul(h ^ (s.bazaarRerollCountThisFloor | 0), 16777619);
  h = Math.imul(h ^ (s.freeRerollsRemaining | 0), 16777619);
  h = Math.imul(h ^ (s.rouletteSpinsThisFloor | 0), 16777619);
  h = Math.imul(h ^ (s.rngCalls | 0), 16777619);
  h = Math.imul(h ^ (Array.isArray(s.masterDeck) ? s.masterDeck.length : 0), 16777619);
  h = Math.imul(h ^ (Array.isArray(s.hand) ? s.hand.length : 0), 16777619);
  h = Math.imul(h ^ (Array.isArray(s.reservePouch) ? s.reservePouch.length : 0), 16777619);

  const gArr = s.gambits;
  if (Array.isArray(gArr)) {
    h = Math.imul(h ^ gArr.length, 16777619);
    for (let i = 0; i < gArr.length; i++) {
      const g = gArr[i];
      if (g) h = Math.imul(h ^ ((g.charCodeAt(0) << 8) | g.charCodeAt(g.length - 1) | (g.length << 16)), 16777619);
    }
  }
  const swapId = s.pendingBossSwapRelicId;
  if (swapId) {
    h = Math.imul(h ^ ((swapId.charCodeAt(0) << 8) | swapId.length), 16777619);
  }
  const shop = s.shopItems;
  if (Array.isArray(shop)) {
    let boughtMask = 0;
    for (let i = 0; i < shop.length; i++) {
      const it = shop[i];
      if (it && it.bought) boughtMask |= (1 << i);
    }
    h = Math.imul(h ^ ((shop.length << 8) | boughtMask), 16777619);
  }
  if (stageCode === 0) {
    const b = s.board;
    if (Array.isArray(b)) {
      for (let r = 0, rLen = b.length; r < rLen; r++) {
        const row = b[r];
        if (!row) continue;
        let rowPack = 0;
        for (let c = 0, cLen = row.length; c < cLen; c++) {
          rowPack = ((rowPack << 3) ^ ((row[c] | 0) + 2)) | 0;
        }
        h = Math.imul(h ^ rowPack, 16777619);
      }
    }
    const eg = s.enchantGrid;
    if (Array.isArray(eg)) {
      for (let r = 0, rLen = eg.length; r < rLen; r++) {
        const row = eg[r];
        if (!row) continue;
        let ePack = 0;
        for (let c = 0, cLen = row.length; c < cLen; c++) {
          ePack = ((ePack << 3) ^ (row[c] | 0)) | 0;
        }
        h = Math.imul(h ^ ePack, 16777619);
      }
    }
  }
  return h >>> 0;
}

function isRunSaveable() {
  if (_saveGateLocked || _isRestoringRun || isTutorialCurrentlyActive()) return false;
  if (typeof isDuelModeActive === 'function' && isDuelModeActive()) return false;
  if (typeof state === 'undefined' || !state) return false;
  if (state.duelMode && state.duelMode.active) return false;
  if (isRunTerminal(state)) {
    return false;
  }
  if (state.isCylinderLowering || state.isCavernCrumbling || state.isCarouselRotating) {
    return false;
  }
  if (typeof rouletteSim !== 'undefined' && rouletteSim && rouletteSim.isSpinning) {
    return false;
  }
  if (isRunInIntermission(state)) {
    return true;
  }
  if (state.gameOver || state.busy || state.isAnimating) {
    return false;
  }

  const floorIdx = getZeroBasedFloorIndex(state);
  const droppedTokens = countPlayerOrAiTokensOnBoard(state);

  return floorIdx > 0 || droppedTokens > 0;
}

function saveCurrentRun(force = false) {
  try {
    if (_isRestoringRun || isTutorialCurrentlyActive()) return false;
    if (typeof isDuelModeActive === 'function' && isDuelModeActive()) return false;
    if (typeof state !== 'undefined' && state && state.duelMode && state.duelMode.active) return false;
    if (!force && (_saveGateLocked || !isRunSaveable())) return false;
    if (typeof state === 'undefined' || !state) return false;

    // Keep active Floor 15 Sovereign Tesseract planar board entry synced before snapshotting
    if (
      !state.isCylinderPhase &&
      Array.isArray(state.tesseractBoards) &&
      state.tesseractBoards.length === 4 &&
      typeof saveCurrentTesseractBoardState === 'function'
    ) {
      try { saveCurrentTesseractBoardState(); } catch (_) {}
    }

    const cleanState = sanitizeForSerialization(state);
    if (!cleanState || typeof cleanState !== 'object') return false;

    for (const [k, defaultVal] of Object.entries(SAFE_TRANSIENT_DEFAULTS)) {
      cleanState[k] = defaultVal;
    }
    cleanState.cylinderDropOffsetY = 0;

    const tGroup = (typeof tokensGroup !== 'undefined' && tokensGroup)
      ? tokensGroup
      : (window.C4 && window.C4.scene3d ? window.C4.scene3d.tokensGroup : null);

    const eGroup = (typeof enchantGroup !== 'undefined' && enchantGroup)
      ? enchantGroup
      : (window.C4 && window.C4.scene3d ? window.C4.scene3d.enchantGroup : null);

    const tokensOnBoardCount = countPlayerOrAiTokensOnBoard(state);
    const payload = {
      schemaVersion: RUN_SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
      summary: {
        floorIndex: getZeroBasedFloorIndex(state),
        intermissionStage: state.intermissionStage || 'none',
        gold: Number.isFinite(state.gold) ? state.gold : 0,
        tokensOnBoard: tokensOnBoardCount,
        difficulty: state.difficulty || 'MEDIUM',
        loadoutId: state.loadoutId || 'spelunker',
        runMode: state.runMode || 'standard',
        seedCode: state.seedCode || '',
        dailyDateKey: state.dailyDateKey || '',
        activeMutators: Array.isArray(state.activeMutators) ? [...state.activeMutators] : [],
        ascensionLevel: state.ascensionLevel || 0,
        isEndless: !!state.isEndless,
        endlessCycle: state.endlessCycle || 0,
        activeAbyssalAffixes: Array.isArray(state.activeAbyssalAffixes) ? [...state.activeAbyssalAffixes] : [],
        endlessBoons: Array.isArray(state.endlessBoons) ? [...state.endlessBoons] : [],
        gambitCount: Array.isArray(state.gambits) ? state.gambits.length : 0,
        cardCount: Array.isArray(state.masterDeck) ? state.masterDeck.length : (Array.isArray(state.hand) ? state.hand.length : 0),
        reserveCount: Array.isArray(state.reservePouch) ? state.reservePouch.length : 0
      },
      stateSnapshot: cleanState,
      tokens3DSnapshot: serializeGroupChildren(tGroup),
      enchant3DSnapshot: serializeGroupChildren(eGroup)
    };

    localStorage.setItem(RUN_SAVE_STORAGE_KEY, JSON.stringify(payload));
    _bootCachedPayload = payload;
    _lastSavedFingerprint = computeFastRunFingerprint(state);
    updateCheckpointPillUI(true);
    return true;
  } catch (_) {
    return false;
  }
}

function loadSavedRunPayload() {
  try {
    const raw = localStorage.getItem(RUN_SAVE_STORAGE_KEY);
    if (!raw) return _bootCachedPayload || null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.stateSnapshot || typeof parsed.stateSnapshot !== 'object') {
      return _bootCachedPayload || null;
    }
    normalizeV67RunState(parsed.stateSnapshot);
    return parsed;
  } catch (_) {
    return _bootCachedPayload || null;
  }
}

function hasSavedRun() {
  return loadSavedRunPayload() !== null;
}

function clearSavedRun() {
  _bootCachedPayload = null;
  _saveGateLocked = false;
  _lastSavedFingerprint = null;
  try {
    localStorage.removeItem(RUN_SAVE_STORAGE_KEY);
  } catch (_) {}
  updateCheckpointPillUI(false);
}

// ----------------------------------------------------------------------------
// 4. RESTORING THE SAVED RUN & DISMISSING ALL TITLE/MODAL GATES
// ----------------------------------------------------------------------------
function dismissAnyTitleOrSplashOverlays() {
  const bootAndTitleIds = [
    'intro-sequence-overlay',
    'terminal-boot-stage',
    'dyagonil-splash-stage',
    'title-opener-stage',
    'tutorial-overlay'
  ];

  for (const id of bootAndTitleIds) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      if (id === 'intro-sequence-overlay') {
        el.style.display = 'none';
      }
    }
  }

  const reusableModalIds = [
    'difficulty-modal',
    'floor-intro-overlay',
    'gameover-modal',
    'bazaar-modal',
    'boss-chest-modal',
    'endless-boon-modal',
    'roulette-modal',
    'boss-relic-swap-prompt',
    'bazaar-swap-prompt'
  ];

  for (const id of reusableModalIds) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('floor-intro-active', 'floor-intro-fadeout', 'act-curtain-mode');
      el.style.display = '';
      el.style.opacity = '';
      el.style.pointerEvents = '';
    }
  }

  if (typeof activeFloorIntroTimers !== 'undefined' && Array.isArray(activeFloorIntroTimers)) {
    activeFloorIntroTimers.forEach((t) => clearTimeout(t));
    activeFloorIntroTimers.length = 0;
  }

  if (typeof state !== 'undefined' && state) {
    state.busy = false;
    state.gameOver = false;
  }

  document.body.classList.remove('modal-occluded');

  if (
    typeof bgm !== 'undefined' &&
    bgm &&
    typeof bgm.play === 'function' &&
    typeof userSettings !== 'undefined' &&
    userSettings.musicEnabled
  ) {
    bgm.hasStartedAfterDifficulty = true;
    bgm.isPausedForLevelIntro = false;
    bgm.isPausedForModal = false;
    try { bgm.play(); } catch (_) {}
  }
}

function syncSceneAndHudAfterRestore(payload) {
  if (typeof state !== 'undefined' && state) {
    if (state.isCylinderPhase) {
      state.etherealPlaneActive = true;
      state.isCavernCrumbling = false;
      state.isCylinderLowering = false;
      state.cylinderDropOffsetY = 0;
    }
    if (typeof setActiveBoardCols === 'function') {
      setActiveBoardCols(state.isCylinderPhase ? 12 : 7);
    }
  }
  const tGroup = (typeof tokensGroup !== 'undefined' && tokensGroup)
    ? tokensGroup
    : (window.C4 && window.C4.scene3d ? window.C4.scene3d.tokensGroup : null);

  const eGroup = (typeof enchantGroup !== 'undefined' && enchantGroup)
    ? enchantGroup
    : (window.C4 && window.C4.scene3d ? window.C4.scene3d.enchantGroup : null);

  if (tGroup && payload && Array.isArray(payload.tokens3DSnapshot) && payload.tokens3DSnapshot.length > 0) {
    restoreGroupChildren(tGroup, payload.tokens3DSnapshot);
  }

  rebuildStateMeshesGridFromScene(tGroup);

  if (eGroup && payload && Array.isArray(payload.enchant3DSnapshot) && payload.enchant3DSnapshot.length > 0) {
    restoreGroupChildren(eGroup, payload.enchant3DSnapshot);
  } else if (typeof rebuildEnchantmentRings === 'function') {
    try { rebuildEnchantmentRings(); } catch (_) {}
  }

  if (typeof rebuild3DBoardGeometry === 'function' && state && state.boardMask) {
    try { rebuild3DBoardGeometry(state.boardMask); } catch (_) {}
  }
  if (typeof updateCavernAesthetics === 'function') {
    try { updateCavernAesthetics(); } catch (_) {}
  }
  if (typeof updateHUD === 'function') updateHUD();
  if (typeof updateTelemetryBadges === 'function') updateTelemetryBadges();
  if (typeof syncSettingsUI === 'function') syncSettingsUI();
}

function resumeSavedRun() {
  const payload = loadSavedRunPayload();
  if (!payload || !payload.stateSnapshot) return false;

  _isRestoringRun = true;
  _saveGateLocked = false;
  if (typeof window !== 'undefined') window.tutorialActive = false;

  try {
    const catalogMap = buildCatalogLookupMap();
    const restoredPhase1 = rehydrateFromCatalogs(payload.stateSnapshot, catalogMap);

    // 1. Apply floor/topology/boss state first
    Object.assign(state, restoredPhase1);

    // 2. Build the 3D cavern board geometry & lighting for this floor without intro banner or floor-start toast spam
    if (typeof startFloorMatch === 'function') {
      const origShowToast = typeof window.showToast === 'function' ? window.showToast : null;
      _suppressFloorStartToasts = true;
      if (origShowToast) window.showToast = function () {};
      try {
        startFloorMatch(false);
      } catch (_) {
      } finally {
        _suppressFloorStartToasts = false;
        if (origShowToast) window.showToast = origShowToast;
      }
    }

    // 3. Re-apply the exact mid-floor snapshot (board matrix, hand, reserves, gambits, turn)
    const restoredPhase2 = rehydrateFromCatalogs(payload.stateSnapshot, catalogMap);
    if (state._armedSellTimer) {
      clearTimeout(state._armedSellTimer);
    }
    Object.assign(state, restoredPhase2);

    for (const [k, defaultVal] of Object.entries(SAFE_TRANSIENT_DEFAULTS)) {
      state[k] = defaultVal;
    }
    state.cylinderDropOffsetY = 0;
    if (Array.isArray(state.reservePouch) && typeof RESERVE_CATALOG !== 'undefined') {
      state.reservePouch = state.reservePouch.filter((id) => !!RESERVE_CATALOG[id]);
    }
    if (typeof CARD_CATALOG !== 'undefined') {
      ['masterDeck', 'hand', 'drawPile', 'discardPile'].forEach((deckKey) => {
        if (Array.isArray(state[deckKey])) {
          state[deckKey] = state[deckKey].filter((id) => !!CARD_CATALOG[id]);
        }
      });
    }
    if (Array.isArray(state.gambits) && typeof GAMBIT_CATALOG !== 'undefined') {
      state.gambits = state.gambits.filter((id) => !!GAMBIT_CATALOG[id]);
    }
    if (state.duelMode && state.duelMode.active) {
      state.duelMode = typeof createInactiveDuelState === 'function' ? createInactiveDuelState() : null;
    }
    if (state.runMode === 'duel') {
      state.runMode = 'standard';
    }
    const restoredStage = restoredPhase2.intermissionStage || 'none';
    state.intermissionStage = restoredStage;
    state.runDefeated = false;
    state.runComplete = false;
    state.gameOver = restoredStage !== 'none';
    state.busy = restoredStage !== 'none';

    // 4. Reconstruct 3D token meshes, enchantment slots, and HUD, and dismiss Title Screen
    syncSceneAndHudAfterRestore(payload);
    dismissAnyTitleOrSplashOverlays();

    // Re-apply intermission flags after dismissAnyTitleOrSplashOverlays resets gameOver/busy
    if (restoredStage === 'boss_chest') {
      state.intermissionStage = 'boss_chest';
      state.gameOver = true;
      state.busy = true;
      if (typeof renderBossVictoryChest === 'function') {
        try { renderBossVictoryChest(); } catch (_) {}
      }
      if (
        state.pendingBossSwapRelicId &&
        Array.isArray(state.gambits) &&
        state.gambits.length >= (state.maxGambitSlots || 1) &&
        typeof openBossRelicSwapPrompt === 'function'
      ) {
        try { openBossRelicSwapPrompt(state.pendingBossSwapRelicId); } catch (_) {}
      }
      document.getElementById('boss-chest-modal')?.classList.remove('hidden');
      if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
        try { bgm.setMode('bazaar'); } catch (_) {}
      }
    } else if (restoredStage === 'endless_boon') {
      state.intermissionStage = 'endless_boon';
      state.gameOver = true;
      state.busy = true;
      if (typeof openEndlessBoonModal === 'function') {
        try { openEndlessBoonModal(true); } catch (_) {}
      }
      if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
        try { bgm.setMode('bazaar'); } catch (_) {}
      }
    } else if (restoredStage === 'bazaar') {
      state.intermissionStage = 'bazaar';
      state.gameOver = true;
      state.busy = true;
      if (typeof updateRouletteButtonsUI === 'function') {
        try { updateRouletteButtonsUI(); } catch (_) {}
      }
      if (typeof renderBazaarStock === 'function') {
        try { renderBazaarStock(); } catch (_) {}
      }
      document.getElementById('bazaar-modal')?.classList.remove('hidden');
      if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
        try { bgm.setMode('bazaar'); } catch (_) {}
      }
    } else if (typeof bgm !== 'undefined' && bgm && typeof bgm.setMode === 'function') {
      const fIdx = getZeroBasedFloorIndex(state);
      const isBoss = typeof isBossFloorIndex === 'function' ? isBossFloorIndex(fIdx) : ((fIdx + 1) % 3 === 0);
      try {
        bgm.setMode(isBoss ? 'boss' : 'cavern');
      } catch (_) {}
    }

    localStorage.setItem(RUN_SAVE_STORAGE_KEY, JSON.stringify(payload));
    _bootCachedPayload = payload;
    _lastSavedFingerprint = computeFastRunFingerprint(state);
    updateCheckpointPillUI(true);

    // 5. Set active turn status banner or trigger AI move if saved mid-match
    if (restoredStage !== 'none') {
      if (typeof setStatusBanner === 'function') {
        try {
          setStatusBanner(
            true,
            restoredStage === 'boss_chest'
              ? 'Boss Chest Checkpoint Restored — Claim your Boss Relic!'
              : 'Underground Bazaar Checkpoint Restored — Ready to shop!'
          );
        } catch (_) {}
      }
    } else if (state.turn === AI || state.currentTurn === AI) {
      const aiTriggerFns = ['triggerAITurn', 'triggerAiTurn', 'executeAiTurn', 'runAiTurn', 'scheduleAiMove', 'aiMove'];
      setTimeout(() => {
        for (const fnName of aiTriggerFns) {
          if (typeof window[fnName] === 'function') {
            try {
              window[fnName]();
              break;
            } catch (_) {}
          }
        }
      }, 450);
    } else if (typeof setStatusBanner === 'function') {
      try {
        setStatusBanner(true, 'Checkpoint restored — Your Turn! Drag across columns to aim.');
      } catch (_) {}
    }

    if (typeof showToast === 'function') {
      try {
        showToast('CHECKPOINT RESTORED');
      } catch (_) {}
    }
  } finally {
    _isRestoringRun = false;
  }

  return true;
}

// ----------------------------------------------------------------------------
// 5. RESUME MODAL & HUD CHECKPOINT PILL
// ----------------------------------------------------------------------------
function formatRelativeSaveTime(timestamp) {
  if (!timestamp) return 'Recently';
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function promptResumeIfAvailable(onAbandonCallback = null) {
  const payload = loadSavedRunPayload();
  if (!payload) return false;

  const existing = document.getElementById('c4-resume-delve-modal');
  if (existing) existing.remove();

  const summary = payload.summary || {};
  const snap = payload.stateSnapshot || {};
  const rawFloorIdx = typeof summary.floorIndex === 'number'
    ? summary.floorIndex
    : getZeroBasedFloorIndex(snap);
  const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rawFloorNum = Math.max(1, (Number(rawFloorIdx) || 0) + 1);
  const savedIsEndless = Boolean(summary.isEndless || snap.isEndless || rawFloorNum > TOTAL_FLOORS);
  const savedCycle = savedIsEndless
    ? Math.max(1, parseInt(summary.endlessCycle ?? snap.endlessCycle, 10) || Math.ceil((rawFloorNum - TOTAL_FLOORS) / 3))
    : 0;
  const displayFloor = savedIsEndless ? rawFloorNum : Math.min(TOTAL_FLOORS, rawFloorNum);
  const actNum = Math.ceil(displayFloor / 3);
  const savedAsc = Math.max(0, Math.min(10, parseInt(summary.ascensionLevel ?? snap.ascensionLevel, 10) || 0));
  const depthHtml = savedIsEndless
    ? `<strong style="color: #e879f9;">∞ FLOOR ${displayFloor} (CYCLE ${savedCycle})</strong>`
    : `<strong style="color: #2dd4bf;">FLOOR ${displayFloor}/${TOTAL_FLOORS} (ACT ${actNum})</strong>`;
  const ascSuffix = savedAsc > 0 ? ` • 🌋 A${savedAsc}` : '';
  const rawDiff = String(summary.difficulty || snap.difficulty || 'MEDIUM').toUpperCase();
  const diffLabel = escHtml((typeof DIFFICULTY_TIERS !== 'undefined' && DIFFICULTY_TIERS[rawDiff]) ? rawDiff : 'MEDIUM');
  const savedLoadoutId = summary.loadoutId || snap.loadoutId || 'spelunker';
  const savedLoadoutName = escHtml((typeof LOADOUT_CATALOG !== 'undefined' && LOADOUT_CATALOG[savedLoadoutId])
    ? LOADOUT_CATALOG[savedLoadoutId].shortName.toUpperCase()
    : 'SPELUNKER');
  const tokensCount = Math.max(0, parseInt(summary.tokensOnBoard ?? countPlayerOrAiTokensOnBoard(snap), 10) || 0);
  const safeCardCount = Math.max(0, parseInt(summary.cardCount, 10) || 0);
  const safeGambitCount = Math.max(0, parseInt(summary.gambitCount, 10) || 0);
  const safeReserveCount = Math.max(0, parseInt(summary.reserveCount, 10) || 0);
  const timeAgo = escHtml(formatRelativeSaveTime(payload.savedAt));

  const overlay = document.createElement('div');
  overlay.id = 'c4-resume-delve-modal';
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'z-index: 2147483647',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'padding: 1.25rem',
    'background: rgba(7, 6, 9, 0.86)',
    'backdrop-filter: blur(12px)',
    '-webkit-backdrop-filter: blur(12px)',
    'opacity: 0',
    'transition: opacity 0.22s ease-out',
    'pointer-events: auto'
  ].join(';');

  overlay.innerHTML = `
    <div class="cavern-panel" style="
      width: 100%;
      max-width: 390px;
      border-radius: 1rem;
      padding: 1.35rem 1.25rem;
      border: 1px solid rgba(45, 212, 191, 0.55);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.92), 0 0 28px rgba(45, 212, 191, 0.18);
      color: #f8fafc;
      text-align: center;
    ">
      <div class="font-mono-code" style="
        font-size: 0.7rem;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #2dd4bf;
        margin-bottom: 0.35rem;
      ">// CHECKPOINT TELEMETRY DETECTED //</div>

      <h2 class="font-display" style="
        margin: 0 0 0.4rem 0;
        font-size: 1.32rem;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: #f8fafc;
      ">RESUME SAVED DELVE?</h2>

      <p style="
        margin: 0 0 1rem 0;
        font-size: 0.82rem;
        color: #94a3b8;
        line-height: 1.45;
      ">Checkpoint recorded ${timeAgo} (${
        (summary.intermissionStage || snap.intermissionStage) === 'boss_chest'
          ? 'Boss Spoils Chest'
          : ((summary.intermissionStage || snap.intermissionStage) === 'endless_boon'
              ? 'Transcendent Boon Altar'
              : ((summary.intermissionStage || snap.intermissionStage) === 'bazaar'
                  ? 'Underground Bazaar'
                  : `${tokensCount} tokens on board`))
      }).</p>

      <div class="font-mono-code" style="
        background: rgba(7, 6, 9, 0.78);
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 0.65rem;
        padding: 0.75rem;
        margin-bottom: 1.15rem;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 0.55rem;
        font-size: 0.75rem;
        text-align: left;
      ">
        <div>
          <span style="color: #64748b; display: block; font-size: 0.65rem;">DEPTH</span>
          ${depthHtml}
        </div>
        <div>
          <span style="color: #64748b; display: block; font-size: 0.65rem;">VESSEL &amp; TIER</span>
          <strong style="color: #fbbf24;">${savedLoadoutName} • ${diffLabel}${ascSuffix}</strong>
        </div>
        <div>
          <span style="color: #64748b; display: block; font-size: 0.65rem;">ARCANE HAND</span>
          <strong style="color: #e2e8f0;">${safeCardCount} CARDS</strong>
        </div>
        <div>
          <span style="color: #64748b; display: block; font-size: 0.65rem;">RELICS & RESERVES</span>
          <strong style="color: #f43f5e;">${safeGambitCount}G / ${safeReserveCount}R</strong>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.6rem;">
        <button id="c4-btn-resume-delve" class="font-display" style="
          width: 100%;
          padding: 0.8rem 1rem;
          border-radius: 0.65rem;
          border: 1px solid #2dd4bf;
          background: linear-gradient(135deg, rgba(13, 148, 136, 0.45), rgba(15, 118, 110, 0.75));
          color: #f0fdfa;
          font-size: 0.92rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          cursor: pointer;
          box-shadow: 0 6px 20px rgba(45, 212, 191, 0.28);
        ">CONTINUE SAVED DELVE</button>

        <button id="c4-btn-abandon-delve" class="font-mono-code" style="
          width: 100%;
          padding: 0.62rem 1rem;
          border-radius: 0.65rem;
          border: 1px solid rgba(244, 63, 94, 0.35);
          background: rgba(30, 20, 26, 0.75);
          color: #fda4af;
          font-size: 0.75rem;
          letter-spacing: 0.06em;
          cursor: pointer;
        ">ABANDON &amp; START FLOOR 1</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.style.opacity = '1';
  });

  const closePrompt = () => {
    overlay.style.opacity = '0';
    setTimeout(() => overlay.remove(), 220);
  };

  const resumeBtn = document.getElementById('c4-btn-resume-delve');
  const abandonBtn = document.getElementById('c4-btn-abandon-delve');

  if (resumeBtn) {
    resumeBtn.addEventListener('click', () => {
      if (typeof sfx !== 'undefined' && sfx && typeof sfx.playCardChime === 'function') {
        try { sfx.playCardChime(); } catch (_) {}
      }
      closePrompt();
      resumeSavedRun();
    });
  }

  if (abandonBtn) {
    abandonBtn.addEventListener('click', () => {
      if (typeof sfx !== 'undefined' && sfx && typeof sfx.playHoverTick === 'function') {
        try { sfx.playHoverTick(); } catch (_) {}
      }
      clearSavedRun();
      closePrompt();
      if (typeof onAbandonCallback === 'function') {
        try { onAbandonCallback(); } catch (_) {}
      } else {
        if (typeof bgm !== 'undefined' && bgm) bgm.hasStartedAfterDifficulty = true;
        dismissAnyTitleOrSplashOverlays();
        if (typeof initNewRun === 'function') initNewRun();
        if (typeof startFloorMatch === 'function') startFloorMatch(false);
      }
    });
  }

  return true;
}

function mountCheckpointPillUI() {
  const existing = document.getElementById('c4-checkpoint-pill');
  if (existing) existing.remove();
}

function updateCheckpointPillUI() {
  // Bottom-right checkpoint indicator removed per design preference
}

// ----------------------------------------------------------------------------
// 6. LIFECYCLE & AUTO-SAVE HOOKS
// ----------------------------------------------------------------------------
function captureBootCheckpointBeforeInit() {
  const existing = loadSavedRunPayload();
  if (existing && existing.stateSnapshot) {
    _bootCachedPayload = existing;
    _saveGateLocked = true;
    return true;
  }
  return false;
}

function installAutoSaveHooks() {
  if (installAutoSaveHooks.installed) return;
  installAutoSaveHooks.installed = true;

  mountCheckpointPillUI();

  // 1. Intercept `#title-start-game-btn` ("Start Game") on the Title Screen.
  const startBtn = document.getElementById('title-start-game-btn');
  if (startBtn && !startBtn._c4ResumeInterceptAttached) {
    startBtn._c4ResumeInterceptAttached = true;
    startBtn.addEventListener(
      'click',
      (e) => {
        if (hasSavedRun() && !_isRestoringRun && !isTutorialCurrentlyActive()) {
          e.stopImmediatePropagation();
          e.preventDefault();
          promptResumeIfAvailable(() => {
            startBtn.click();
          });
        }
      },
      true
    );
  }

  // 2. Clear saved run automatically when a run finishes in defeat or final victory
  const terminalFunctionsToClearOn = [
    'handleFloorDefeat',
    'showGameOverModal'
  ];

  for (const fnName of terminalFunctionsToClearOn) {
    if (typeof window[fnName] === 'function' && !window[fnName]._c4ClearWrapped) {
      const originalFn = window[fnName];
      const wrapped = function (...args) {
        if (!(typeof isDuelModeActive === 'function' && isDuelModeActive())) {
          clearSavedRun();
        }
        return originalFn.apply(this, args);
      };
      wrapped._c4ClearWrapped = true;
      window[fnName] = wrapped;
    }
  }

  // 3. Poll every 750ms using zero-allocation 32-bit FNV-1a integer hash (skipped when hidden or in Tutorial)
  setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof state === 'undefined' || !state) return;
    if (_saveGateLocked || _isRestoringRun || isTutorialCurrentlyActive()) return;

    if (isRunTerminal(state)) {
      if (_lastSavedFingerprint !== 'TERMINAL') {
        clearSavedRun();
        _lastSavedFingerprint = 'TERMINAL';
      }
      return;
    }

    const inIntermission = isRunInIntermission(state);
    if (!inIntermission && (state.busy || state.isAnimating || state.aiThinking || state.isAiThinking)) return;
    if (!isRunSaveable()) return;

    const fp = computeFastRunFingerprint(state);
    if (fp !== _lastSavedFingerprint) {
      saveCurrentRun();
    }
  }, 750);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && !isTutorialCurrentlyActive()) {
      saveCurrentRun();
    }
  });
  window.addEventListener('pagehide', () => {
    if (!isTutorialCurrentlyActive()) saveCurrentRun();
  });
  window.addEventListener('beforeunload', () => {
    if (!isTutorialCurrentlyActive()) saveCurrentRun();
  });
}

const runPersistence = {
  STORAGE_KEY: RUN_SAVE_STORAGE_KEY,
  captureBootCheckpointBeforeInit,
  computeFastRunFingerprint,
  saveRun: saveCurrentRun,
  loadRun: loadSavedRunPayload,
  hasSavedRun,
  clearSavedRun,
  resumeSavedRun,
  promptResumeIfAvailable,
  dismissAnyTitleOrSplashOverlays,
  installAutoSaveHooks
};

window.runPersistence = runPersistence;
