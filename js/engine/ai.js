// Prototype Optimized js/engine/ai.js for Connect 4: Subterranean Ascension (v65)
// Fixes:
// 1. WILD simultaneous Connect-4 turn-priority inversion bug in negamax (PLAYER always resolves before AI in boardLogic.js)
// 2. Spore Respirator (spore_filter) immunity awareness on CURSED_SPORE when playerMana <= 0 + incremental Cursed Spore mana drain in search
// 3. Center-column WILD symmetry bug + SPICE & CURSED_SPORE evaluation awareness in evaluate()
// 4. Stale telemetry cache signature when playerMana / spore_filter changes around CURSED_SPORE
// 5. Dead legacy `state.gravityFlippedTurns` lookups removed across buildSearchContext, computeZobristHash, and getAvailableRow
// 6. getTopOccupiedRow / getBottomOccupiedRow dynamic row count safety + deterministic gameRandom fallback in aiRand
// 7. Worker 2500ms timeout recovery without permanently bricking _workerUnavailable or double-cloning boards
// Optimizations:
// A. Paired 32-bit Zobrist keys (Uint32Array) — zero BigInt heap allocations in minimax inner loops
// B. Pre-allocated flat TypedArray Transposition Table (262,144 entries) with O(1) generation aging, depth-preferred replacement & bestMove storage (eliminates Map, per-node object allocs, and mid-search tt.clear() cliff)
// C. Flat 1D Uint8Array(72) board/enchant buffers + O(1) incremental playable-slot stack (`colFill`/`playableSlots`/`remainingMoves`)
// D. Precomputed 12-bit L1-cached Window Score LUT (`Int16Array(4096)`) + pre-wrapped flat window index tables (`Uint8Array`) for 7x6 planar and 12x6 cylinder (zero modulo `%`, zero branches per window)
// E. Pons-style 1-ply immediate win short-circuit + Iterative Deepening + TT PV move ordering + Principal Variation Search (PVS)

function createZobristTables() {
  let seed = 0x9e3779b9;
  function nextU32() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }
  function nextNonZeroI32() {
    const v = nextU32() | 0;
    return v === 0 ? 0x13579bdf : v;
  }

  const maxCells = 6 * 12; // 72 cells
  // Piece indices: 0=EMPTY, 1=PLAYER, 2=AI, 3=STONE, 4=WILD, 5=VOID
  const pieceLo = new Int32Array(maxCells * 6);
  const pieceHi = new Int32Array(maxCells * 6);
  for (let cell = 0; cell < maxCells; cell++) {
    for (let p = 1; p < 6; p++) {
      pieceLo[cell * 6 + p] = nextNonZeroI32();
      pieceHi[cell * 6 + p] = nextNonZeroI32();
    }
  }

  const enchantLo = new Int32Array(maxCells * 6);
  const enchantHi = new Int32Array(maxCells * 6);
  for (let cell = 0; cell < maxCells; cell++) {
    for (let e = 1; e < 6; e++) {
      enchantLo[cell * 6 + e] = nextNonZeroI32();
      enchantHi[cell * 6 + e] = nextNonZeroI32();
    }
  }

  const colsLo = new Int32Array(13);
  const colsHi = new Int32Array(13);
  for (let c = 1; c <= 12; c++) {
    colsLo[c] = nextNonZeroI32();
    colsHi[c] = nextNonZeroI32();
  }

  const manaLo = new Int32Array(8);
  const manaHi = new Int32Array(8);
  for (let m = 0; m < 8; m++) {
    manaLo[m] = nextNonZeroI32();
    manaHi[m] = nextNonZeroI32();
  }

  // Precompute 12-bit 4-cell window evaluation LUTs: idx = (v0 << 9) | (v1 << 6) | (v2 << 3) | v3
  // Cell states: 0=EMPTY, 1=PLAYER, 2=AI, 3=STONE, 4=WILD, 5=VOID
  function buildWindowLut(actor, isEasy) {
    const lut = new Int16Array(4096);
    const opp = actor === 2 ? 1 : 2;
    const vs = [0, 0, 0, 0];
    for (let v0 = 0; v0 < 6; v0++) {
      vs[0] = v0;
      for (let v1 = 0; v1 < 6; v1++) {
        vs[1] = v1;
        for (let v2 = 0; v2 < 6; v2++) {
          vs[2] = v2;
          for (let v3 = 0; v3 < 6; v3++) {
            vs[3] = v3;
            const idx = (v0 << 9) | (v1 << 6) | (v2 << 3) | v3;
            if (v0 === 3 || v0 === 5 || v1 === 3 || v1 === 5 || v2 === 3 || v2 === 5 || v3 === 3 || v3 === 5) {
              lut[idx] = 0;
              continue;
            }
            let realMy = 0, realOpp = 0, wildCount = 0, emptyCount = 0;
            for (let k = 0; k < 4; k++) {
              const vk = vs[k];
              if (vk === 4) wildCount++;
              else if (vk === actor) realMy++;
              else if (vk === opp) realOpp++;
              else emptyCount++;
            }
            if (realMy > 0 && realOpp > 0) {
              lut[idx] = 0;
              continue;
            }
            const myTotal = realMy + wildCount;
            const oppTotal = realOpp + wildCount;
            let sc = 0;
            if (realMy === 0 && realOpp === 0) {
              if (wildCount === 4) sc = 10000;
              else if (wildCount === 3 && emptyCount === 1) sc = isEasy ? -10 : -25;
            } else if (realMy > 0) {
              if (myTotal === 4) sc = 10000;
              else if (myTotal === 3 && emptyCount === 1) sc = isEasy ? 55 : 140;
              else if (myTotal === 2 && emptyCount === 2) sc = isEasy ? 10 : 24;
            } else {
              if (oppTotal === 4) sc = -10000;
              else if (oppTotal === 3 && emptyCount === 1) sc = isEasy ? -50 : -165;
              else if (oppTotal === 2 && emptyCount === 2) sc = isEasy ? -8 : -28;
            }
            lut[idx] = sc;
          }
        }
      }
    }
    return lut;
  }

  function buildWindowIndexTable(rows, activeCols, wrap) {
    const indices = [];
    const maxStartCol = wrap ? (activeCols - 1) : (activeCols - 4);
    // Horizontal
    for (let r = 0; r < rows; r++) {
      const rBase = r * 12;
      for (let c = 0; c <= maxStartCol; c++) {
        indices.push(
          rBase + c,
          rBase + (wrap ? ((c + 1) % activeCols) : (c + 1)),
          rBase + (wrap ? ((c + 2) % activeCols) : (c + 2)),
          rBase + (wrap ? ((c + 3) % activeCols) : (c + 3))
        );
      }
    }
    // Vertical
    for (let c = 0; c < activeCols; c++) {
      for (let r = 0; r <= rows - 4; r++) {
        indices.push(
          r * 12 + c,
          (r + 1) * 12 + c,
          (r + 2) * 12 + c,
          (r + 3) * 12 + c
        );
      }
    }
    // Diagonal /
    for (let r = 0; r <= rows - 4; r++) {
      for (let c = 0; c <= maxStartCol; c++) {
        indices.push(
          r * 12 + c,
          (r + 1) * 12 + (wrap ? ((c + 1) % activeCols) : (c + 1)),
          (r + 2) * 12 + (wrap ? ((c + 2) % activeCols) : (c + 2)),
          (r + 3) * 12 + (wrap ? ((c + 3) % activeCols) : (c + 3))
        );
      }
    }
    // Diagonal \
    for (let r = 3; r < rows; r++) {
      for (let c = 0; c <= maxStartCol; c++) {
        indices.push(
          r * 12 + c,
          (r - 1) * 12 + (wrap ? ((c + 1) % activeCols) : (c + 1)),
          (r - 2) * 12 + (wrap ? ((c + 2) % activeCols) : (c + 2)),
          (r - 3) * 12 + (wrap ? ((c + 3) % activeCols) : (c + 3))
        );
      }
    }
    return new Uint8Array(indices);
  }

  return {
    pieceLo,
    pieceHi,
    enchantLo,
    enchantHi,
    colsLo,
    colsHi,
    manaLo,
    manaHi,
    turnAILo: nextNonZeroI32(),
    turnAIHi: nextNonZeroI32(),
    wrapLo: nextNonZeroI32(),
    wrapHi: nextNonZeroI32(),
    sporeFilterLo: nextNonZeroI32(),
    sporeFilterHi: nextNonZeroI32(),
    lutAINormal: buildWindowLut(2, false),
    lutPLNormal: buildWindowLut(1, false),
    lutAIEasy: buildWindowLut(2, true),
    lutPLEasy: buildWindowLut(1, true),
    win7x6: buildWindowIndexTable(6, 7, false),
    win12x6Cyl: buildWindowIndexTable(6, 12, true),
    buildWindowIndexTable
  };
}

const C4_ZOBRIST = createZobristTables();

class GrandmasterConnect4AI {
  constructor(options = null) {
    // Flat power-of-2 Transposition Table (262,144 buckets, zero GC pressure)
    this.ttSize = 1 << 18;
    this.ttMask = this.ttSize - 1;
    this.ttKeyLo = new Int32Array(this.ttSize);
    this.ttKeyHi = new Int32Array(this.ttSize);
    this.ttScore = new Int32Array(this.ttSize);
    this.ttDepth = new Int8Array(this.ttSize);
    this.ttFlag = new Uint8Array(this.ttSize);
    this.ttMove = new Int8Array(this.ttSize);
    this.ttGen = new Uint16Array(this.ttSize);
    this._searchGen = 1;

    // Reusable flat search buffers (zero per-move array allocation)
    this._flatBoard = new Uint8Array(72);
    this._flatEnch = new Uint8Array(72);
    this._playableSlots = new Uint8Array(72);
    this._playableCap = new Uint8Array(12);
    this._colFill = new Uint8Array(12);
    this._winTableCache = new Map();

    this.colOrder = [3, 2, 4, 1, 5, 0, 6];
    this._disableWorker = !!(options && options.disableWorker);
    this._worker = null;
    this._workerBlobUrl = null;
    this._workerUnavailable = false;
    this._workerReqSeq = 0;
    this._pendingRequests = new Map();
    this._telemetryCache = { key: null, result: null, pendingKey: null };

    if (!this._disableWorker && typeof window !== 'undefined') {
      this.initInlineWorker();
    }
  }

  initInlineWorker() {
    if (this._disableWorker || this._worker || this._workerUnavailable) return false;
    if (
      typeof Worker === 'undefined' ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      this._workerUnavailable = true;
      return false;
    }

    try {
      const workerCode = [
        'const EMPTY = 0, PLAYER = 1, AI = 2, STONE = 3, WILD = 4, VOID_CELL = -1;',
        'const ROWS = 6, COLS = 7, MAX_COLS = 12;',
        'const ENCHANT_TYPES = { NONE: 0, GILDED: 1, SPICE: 2, WEB: 3, AMPLIFIER: 4, CURSED_SPORE: 5 };',
        createZobristTables.toString(),
        'const C4_ZOBRIST = createZobristTables();',
        GrandmasterConnect4AI.toString(),
        'const workerAI = new GrandmasterConnect4AI({ disableWorker: true });',
        'self.onmessage = function(e) {',
        '  const msg = (e && e.data) ? e.data : {};',
        '  if (msg.type === "analyze") {',
        '    try {',
        '      const res = workerAI.analyzeBoard(',
        '        msg.board,',
        '        msg.maxDepth,',
        '        msg.enchantGrid,',
        '        msg.applyDifficultyVariance,',
        '        msg.isBossFloor,',
        '        msg.ctx',
        '      );',
        '      self.postMessage({ type: "result", id: msg.id, result: res });',
        '    } catch (err) {',
        '      self.postMessage({ type: "error", id: msg.id, message: String(err && err.message ? err.message : err) });',
        '    }',
        '  }',
        '};'
      ].join('\n');

      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);

      worker.onmessage = (e) => {
        const data = (e && e.data) ? e.data : null;
        if (!data || typeof data.id !== 'number') return;
        const entry = this._pendingRequests.get(data.id);
        if (!entry) return;
        this._pendingRequests.delete(data.id);
        if (entry.timer) clearTimeout(entry.timer);

        if (data.type === 'result' && data.result) {
          entry.resolve(data.result);
        } else {
          entry.resolve(
            this.analyzeBoard(
              entry.args.board.map((r) => r.slice()),
              entry.args.maxDepth,
              entry.args.enchantGrid ? entry.args.enchantGrid.map((r) => r.slice()) : null,
              entry.args.applyDifficultyVariance,
              entry.args.isBossFloor,
              entry.args.ctx
            )
          );
        }
      };

      worker.onerror = (ev) => {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        this._teardownWorkerAndFallbackSync(true);
      };

      worker.onmessageerror = () => {
        this._teardownWorkerAndFallbackSync(true);
      };

      this._worker = worker;
      this._workerBlobUrl = blobUrl;
      return true;
    } catch (_) {
      this._teardownWorkerAndFallbackSync(true);
      return false;
    }
  }

  _teardownWorkerAndFallbackSync(markPermanentUnavailable = true) {
    if (markPermanentUnavailable) {
      this._workerUnavailable = true;
    }
    if (this._worker) {
      try {
        this._worker.terminate();
      } catch (_) {}
      this._worker = null;
    }
    if (this._workerBlobUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(this._workerBlobUrl);
      } catch (_) {}
      this._workerBlobUrl = null;
    }
    if (this._pendingRequests.size > 0) {
      const pending = Array.from(this._pendingRequests.values());
      this._pendingRequests.clear();
      for (let i = 0; i < pending.length; i++) {
        const entry = pending[i];
        if (entry.timer) clearTimeout(entry.timer);
        try {
          const syncRes = this.analyzeBoard(
            entry.args.board.map((r) => r.slice()),
            entry.args.maxDepth,
            entry.args.enchantGrid ? entry.args.enchantGrid.map((r) => r.slice()) : null,
            entry.args.applyDifficultyVariance,
            entry.args.isBossFloor,
            entry.args.ctx
          );
          entry.resolve(syncRes);
        } catch (err) {
          entry.reject(err);
        }
      }
    }
  }

  isWorkerActive() {
    return !!(this._worker && !this._workerUnavailable);
  }

  buildSearchContext(board, contextOverrides = null) {
    if (contextOverrides && contextOverrides._isNormalizedCtx) {
      return contextOverrides;
    }
    const rows = (board && board.length) ? board.length : (typeof ROWS === 'number' ? ROWS : 6);
    const cols = (board && board[0]) ? board[0].length : (typeof COLS === 'number' ? COLS : 7);
    const hasGlobalState = typeof state !== 'undefined' && state !== null;
    const wrap = (contextOverrides && typeof contextOverrides.wrap === 'boolean')
      ? contextOverrides.wrap
      : ((hasGlobalState && !!state.isCylinderPhase) || cols === 12);
    const playerMana = (contextOverrides && typeof contextOverrides.playerMana === 'number')
      ? contextOverrides.playerMana
      : (hasGlobalState ? (state.mana || 0) : 1);
    const hasSporeFilter = (contextOverrides && typeof contextOverrides.hasSporeFilter === 'boolean')
      ? contextOverrides.hasSporeFilter
      : !!(typeof hasGambit === 'function' && hasGlobalState && hasGambit('spore_filter'));

    const rawDiff = (contextOverrides && contextOverrides.diff !== undefined)
      ? contextOverrides.diff
      : (typeof getActiveDifficulty === 'function' ? getActiveDifficulty() : null);
    const curFloorIdx = (contextOverrides && typeof contextOverrides.floorIdx === 'number')
      ? contextOverrides.floorIdx
      : (hasGlobalState && typeof state.floorIdx === 'number' ? state.floorIdx : 0);
    const rawFloorCfg = (contextOverrides && contextOverrides.floorCfg !== undefined)
      ? contextOverrides.floorCfg
      : (typeof getFloorConfig === 'function' ? getFloorConfig(curFloorIdx) : null);

    return {
      _isNormalizedCtx: true,
      rows,
      cols,
      wrap,
      playerMana,
      hasSporeFilter,
      diff: rawDiff ? {
        id: rawDiff.id,
        centerBiasScale: typeof rawDiff.centerBiasScale === 'number' ? rawDiff.centerBiasScale : 1.0,
        ignoreEnchantSlots: !!rawDiff.ignoreEnchantSlots,
        missWinRate: typeof rawDiff.missWinRate === 'number' ? rawDiff.missWinRate : 0,
        evalNoiseRange: typeof rawDiff.evalNoiseRange === 'number' ? rawDiff.evalNoiseRange : 0
      } : null,
      rngSeed: (contextOverrides && typeof contextOverrides.rngSeed === 'number')
        ? contextOverrides.rngSeed
        : null,
      floorCfg: rawFloorCfg ? {
        floorMissWinRate: rawFloorCfg.floorMissWinRate,
        floorMissBlockRate: rawFloorCfg.floorMissBlockRate,
        floorEvalNoise: rawFloorCfg.floorEvalNoise,
        floorBlunderRate: rawFloorCfg.floorBlunderRate
      } : null
    };
  }

  analyzeBoardAsync(
    board,
    maxDepth = 4,
    enchantGrid = null,
    applyDifficultyVariance = false,
    isBossFloor = false,
    contextOverrides = null
  ) {
    const effOverrides = (applyDifficultyVariance && (!contextOverrides || typeof contextOverrides.rngSeed !== 'number') && typeof nextSeededUint32 === 'function')
      ? Object.assign({}, contextOverrides || {}, { rngSeed: nextSeededUint32() })
      : contextOverrides;
    const ctx = this.buildSearchContext(board, effOverrides);

    if (!this._disableWorker && !this._worker && !this._workerUnavailable) {
      this.initInlineWorker();
    }

    if (!this.isWorkerActive()) {
      const boardCopy = Array.isArray(board) ? board.map((row) => row.slice()) : board;
      const enchCopy = Array.isArray(enchantGrid) ? enchantGrid.map((row) => row.slice()) : null;
      const syncResult = this.analyzeBoard(
        boardCopy,
        maxDepth,
        enchCopy,
        applyDifficultyVariance,
        isBossFloor,
        ctx
      );
      return Promise.resolve(syncResult);
    }

    return new Promise((resolve, reject) => {
      const reqId = ++this._workerReqSeq;
      const args = {
        board,
        maxDepth,
        enchantGrid,
        applyDifficultyVariance,
        isBossFloor,
        ctx
      };

      const timer = setTimeout(() => {
        if (!this._pendingRequests.has(reqId)) return;
        this._pendingRequests.delete(reqId);
        // Reset worker without permanently disabling future worker spawns
        this._teardownWorkerAndFallbackSync(false);
        resolve(
          this.analyzeBoard(
            Array.isArray(args.board) ? args.board.map((r) => r.slice()) : args.board,
            args.maxDepth,
            Array.isArray(args.enchantGrid) ? args.enchantGrid.map((r) => r.slice()) : null,
            args.applyDifficultyVariance,
            args.isBossFloor,
            args.ctx
          )
        );
      }, 2500);

      this._pendingRequests.set(reqId, { resolve, reject, args, timer });

      try {
        this._worker.postMessage({
          type: 'analyze',
          id: reqId,
          board,
          maxDepth,
          enchantGrid,
          applyDifficultyVariance,
          isBossFloor,
          ctx
        });
      } catch (_) {
        clearTimeout(timer);
        this._pendingRequests.delete(reqId);
        this._teardownWorkerAndFallbackSync(true);
        resolve(
          this.analyzeBoard(
            Array.isArray(board) ? board.map((r) => r.slice()) : board,
            maxDepth,
            Array.isArray(enchantGrid) ? enchantGrid.map((r) => r.slice()) : null,
            applyDifficultyVariance,
            isBossFloor,
            ctx
          )
        );
      }
    });
  }

  getTelemetrySignature(board, maxDepth = 4, enchantGrid = null) {
    const ctx = this.buildSearchContext(board);
    const [hLo, hHi] = this.computeZobristPair(board, AI, enchantGrid, ctx);
    const diffId = (ctx.diff && ctx.diff.id) ? ctx.diff.id : 'MEDIUM';
    const manaBucket = Math.min(4, Math.max(0, ctx.playerMana | 0));
    const sfFlag = ctx.hasSporeFilter ? 1 : 0;
    return `${(hHi >>> 0).toString(16)}_${(hLo >>> 0).toString(16)}:${maxDepth}:${diffId}:m${manaBucket}:sf${sfFlag}`;
  }

  getTelemetryAnalysis(board, maxDepth = 4, enchantGrid = null, onAsyncReady = null) {
    const sig = this.getTelemetrySignature(board, maxDepth, enchantGrid);
    if (this._telemetryCache.key === sig && this._telemetryCache.result) {
      return this._telemetryCache.result;
    }

    if (this.isWorkerActive() && typeof onAsyncReady === 'function') {
      if (this._telemetryCache.pendingKey !== sig) {
        this._telemetryCache.pendingKey = sig;
        this.analyzeBoardAsync(board, maxDepth, enchantGrid, false, false).then((res) => {
          this._telemetryCache.key = sig;
          this._telemetryCache.result = res;
          if (this._telemetryCache.pendingKey === sig) {
            this._telemetryCache.pendingKey = null;
          }
          onAsyncReady(res, sig);
        });
      }
      return this._telemetryCache.result;
    }

    const boardCopy = Array.isArray(board) ? board.map((r) => r.slice()) : board;
    const enchCopy = Array.isArray(enchantGrid) ? enchantGrid.map((r) => r.slice()) : null;
    const syncRes = this.analyzeBoard(boardCopy, maxDepth, enchCopy, false, false);
    this._telemetryCache.key = sig;
    this._telemetryCache.result = syncRes;
    this._telemetryCache.pendingKey = null;
    return syncRes;
  }

  // --------------------------------------------------------------------------
  // 32-BIT PAIRED ZOBRIST HASHING (ZERO BIGINT ALLOCATION IN SEARCH)
  // --------------------------------------------------------------------------
  pieceToZobristIndex(cellVal) {
    if (cellVal === EMPTY) return 0;
    if (cellVal === VOID_CELL) return 5;
    if (cellVal >= 1 && cellVal <= 4) return cellVal;
    return 0;
  }

  computeZobristPair(board, actor, enchantGrid = null, ctx = null) {
    const rows = (ctx && ctx.rows) ? ctx.rows : ((board && board.length) ? board.length : 6);
    const activeCols = (ctx && ctx.cols) ? ctx.cols : ((board && board[0]) ? board[0].length : COLS);
    const wrap = (ctx && typeof ctx.wrap === 'boolean') ? ctx.wrap : this.isCylindricalWrapActive(board);
    const clampedCols = Math.min(12, Math.max(1, activeCols));

    let hLo = C4_ZOBRIST.colsLo[clampedCols];
    let hHi = C4_ZOBRIST.colsHi[clampedCols];
    if (actor === AI) {
      hLo ^= C4_ZOBRIST.turnAILo;
      hHi ^= C4_ZOBRIST.turnAIHi;
    }
    if (wrap) {
      hLo ^= C4_ZOBRIST.wrapLo;
      hHi ^= C4_ZOBRIST.wrapHi;
    }
    if (ctx && ctx.hasSporeFilter) {
      hLo ^= C4_ZOBRIST.sporeFilterLo;
      hHi ^= C4_ZOBRIST.sporeFilterHi;
    }

    let hasCursedSpore = false;
    for (let r = 0; r < rows; r++) {
      const rowArr = board[r];
      const enchRow = enchantGrid ? enchantGrid[r] : null;
      const rowBase = r * 12;
      for (let c = 0; c < activeCols; c++) {
        const cellIdx6 = (rowBase + c) * 6;
        const pIdx = this.pieceToZobristIndex(rowArr[c]);
        if (pIdx !== 0) {
          hLo ^= C4_ZOBRIST.pieceLo[cellIdx6 + pIdx];
          hHi ^= C4_ZOBRIST.pieceHi[cellIdx6 + pIdx];
        }
        if (enchRow) {
          const eVal = enchRow[c] | 0;
          if (eVal > 0 && eVal < 6) {
            hLo ^= C4_ZOBRIST.enchantLo[cellIdx6 + eVal];
            hHi ^= C4_ZOBRIST.enchantHi[cellIdx6 + eVal];
            if (eVal === 5) hasCursedSpore = true;
          }
        }
      }
    }
    if (hasCursedSpore && !(ctx && ctx.hasSporeFilter)) {
      const mBucket = Math.min(7, Math.max(0, ctx ? (ctx.playerMana | 0) : 1));
      hLo ^= C4_ZOBRIST.manaLo[mBucket];
      hHi ^= C4_ZOBRIST.manaHi[mBucket];
    }
    return [hLo | 0, hHi | 0];
  }

  // Backward-compatible BigInt hash helper for external callers / tests
  computeZobristHash(board, actor, enchantGrid = null, ctx = null) {
    const [lo, hi] = this.computeZobristPair(board, actor, enchantGrid, ctx);
    return (BigInt(hi >>> 0) << 32n) | BigInt(lo >>> 0);
  }

  hashBoard(board, actor, enchantGrid = null, ctx = null) {
    return this.computeZobristHash(board, actor, enchantGrid, ctx);
  }

  // --------------------------------------------------------------------------
  // BOARD TOPOLOGY, GRAVITY & INCREMENTAL WIN DETECTION
  // --------------------------------------------------------------------------
  rebuildColOrder(cols = COLS) {
    if (cols === 12) {
      this.colOrder = [6, 5, 7, 4, 8, 3, 9, 2, 10, 1, 11, 0];
    } else if (cols === 7) {
      this.colOrder = [3, 2, 4, 1, 5, 0, 6];
    } else {
      const mid = Math.floor(cols / 2);
      const order = [mid];
      for (let offset = 1; offset <= cols; offset++) {
        if (mid - offset >= 0) order.push(mid - offset);
        if (mid + offset < cols) order.push(mid + offset);
      }
      this.colOrder = order;
    }
  }

  isCylindricalWrapActive(board = null, ctx = null) {
    if (ctx && typeof ctx.wrap === 'boolean') return ctx.wrap;
    if (typeof state !== 'undefined' && state && state.isCylinderPhase) return true;
    const activeCols = (board && board[0]) ? board[0].length : COLS;
    return activeCols === 12;
  }

  getAvailableRow(board, col, ctx = null) {
    const rows = (ctx && ctx.rows) ? ctx.rows : ((board && board.length) ? board.length : ROWS);
    const activeCols = (ctx && ctx.cols) ? ctx.cols : ((board && board[0]) ? board[0].length : COLS);
    if (col < 0 || col >= activeCols) return -1;
    for (let r = 0; r < rows; r++) {
      const v = board[r][col];
      if (v === VOID_CELL) continue;
      if (v === EMPTY) return r;
    }
    return -1;
  }

  getTopOccupiedRow(board, col) {
    const rows = (board && board.length) ? board.length : ROWS;
    const activeCols = (board && board[0]) ? board[0].length : COLS;
    if (col < 0 || col >= activeCols) return -1;
    for (let r = rows - 1; r >= 0; r--) {
      const cell = board[r][col];
      if (cell !== EMPTY && cell !== VOID_CELL) return r;
    }
    return -1;
  }

  getBottomOccupiedRow(board, col) {
    const rows = (board && board.length) ? board.length : ROWS;
    const activeCols = (board && board[0]) ? board[0].length : COLS;
    if (col < 0 || col >= activeCols) return -1;
    for (let r = 0; r < rows; r++) {
      const cell = board[r][col];
      if (cell !== EMPTY && cell !== VOID_CELL) return r;
    }
    return -1;
  }

  isBoardFull(board, ctx = null) {
    const activeCols = (ctx && ctx.cols) ? ctx.cols : ((board && board[0]) ? board[0].length : COLS);
    for (let c = 0; c < activeCols; c++) {
      if (this.getAvailableRow(board, c, ctx) !== -1) return false;
    }
    return true;
  }

  matchesActor(cell, actor) {
    return cell === actor || cell === WILD;
  }

  getResolvedLandingPiece(actor, r, c, enchantGrid, ctx = null) {
    const e = (enchantGrid && enchantGrid[r]) ? enchantGrid[r][c] : 0;
    if (typeof ENCHANT_TYPES !== 'undefined' && e) {
      if (e === ENCHANT_TYPES.AMPLIFIER) return WILD;
      if (actor === AI && e === ENCHANT_TYPES.WEB) return STONE;
      if (actor === PLAYER && e === ENCHANT_TYPES.CURSED_SPORE) {
        if (ctx && ctx.hasSporeFilter) return PLAYER;
        const mana = (ctx && typeof ctx.playerMana === 'number')
          ? ctx.playerMana
          : ((typeof state !== 'undefined' && state) ? (state.mana || 0) : 1);
        if (mana <= 0) return STONE;
      }
    }
    return actor;
  }

  // O(1) flat 1D Connect-4 check centered on (r, c) inside _flatBoard (stride 12, WILD = 4)
  _hasConnect4Flat(b, r, c, actor, activeCols, wrap, rows) {
    const rBase = r * 12;
    const center = b[rBase + c];
    if (center !== actor && center !== 4) return false;

    // 1. Horizontal
    let count = 1;
    if (!wrap) {
      for (let nc = c + 1; nc < activeCols && nc <= c + 3; nc++) {
        const v = b[rBase + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let nc = c - 1; nc >= 0 && nc >= c - 3; nc--) {
        const v = b[rBase + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
    } else {
      for (let step = 1; step < 4; step++) {
        const nc = (c + step) % activeCols;
        const v = b[rBase + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let step = 1; step < 4; step++) {
        const nc = (c - step + activeCols) % activeCols;
        const v = b[rBase + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
    }

    // 2. Vertical
    count = 1;
    for (let nr = r - 1; nr >= 0 && nr >= r - 3; nr--) {
      const v = b[nr * 12 + c];
      if (v !== actor && v !== 4) break;
      if (++count >= 4) return true;
    }
    for (let nr = r + 1; nr < rows && nr <= r + 3; nr++) {
      const v = b[nr * 12 + c];
      if (v !== actor && v !== 4) break;
      if (++count >= 4) return true;
    }

    // 3. Diagonal / & 4. Diagonal \
    if (!wrap) {
      count = 1;
      for (let step = 1; step < 4; step++) {
        const nr = r + step, nc = c + step;
        if (nr >= rows || nc >= activeCols) break;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let step = 1; step < 4; step++) {
        const nr = r - step, nc = c - step;
        if (nr < 0 || nc < 0) break;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }

      count = 1;
      for (let step = 1; step < 4; step++) {
        const nr = r + step, nc = c - step;
        if (nr >= rows || nc < 0) break;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let step = 1; step < 4; step++) {
        const nr = r - step, nc = c + step;
        if (nr < 0 || nc >= activeCols) break;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
    } else {
      count = 1;
      for (let step = 1; step < 4; step++) {
        const nr = r + step;
        if (nr >= rows) break;
        const nc = (c + step) % activeCols;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let step = 1; step < 4; step++) {
        const nr = r - step;
        if (nr < 0) break;
        const nc = (c - step + activeCols) % activeCols;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }

      count = 1;
      for (let step = 1; step < 4; step++) {
        const nr = r + step;
        if (nr >= rows) break;
        const nc = (c - step + activeCols) % activeCols;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
      for (let step = 1; step < 4; step++) {
        const nr = r - step;
        if (nr < 0) break;
        const nc = (c + step) % activeCols;
        const v = b[nr * 12 + nc];
        if (v !== actor && v !== 4) break;
        if (++count >= 4) return true;
      }
    }
    return false;
  }

  hasConnect4At(board, r, c, actor, activeCols = COLS, wrap = false, rows = ROWS) {
    if (r < 0 || r >= rows || c < 0 || c >= activeCols) return false;
    const center = board[r][c];
    if (center !== actor && center !== WILD) return false;

    let count = 1;
    for (let step = 1; step < 4; step++) {
      const nc = wrap ? ((c + step) % activeCols) : (c + step);
      if (!wrap && nc >= activeCols) break;
      const v = board[r][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }
    for (let step = 1; step < 4; step++) {
      const nc = wrap ? ((c - step + activeCols) % activeCols) : (c - step);
      if (!wrap && nc < 0) break;
      const v = board[r][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }

    count = 1;
    for (let nr = r - 1; nr >= 0 && nr >= r - 3; nr--) {
      const v = board[nr][c];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }
    for (let nr = r + 1; nr < rows && nr <= r + 3; nr++) {
      const v = board[nr][c];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }

    count = 1;
    for (let step = 1; step < 4; step++) {
      const nr = r + step;
      if (nr >= rows) break;
      const nc = wrap ? ((c + step) % activeCols) : (c + step);
      if (!wrap && nc >= activeCols) break;
      const v = board[nr][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }
    for (let step = 1; step < 4; step++) {
      const nr = r - step;
      if (nr < 0) break;
      const nc = wrap ? ((c - step + activeCols) % activeCols) : (c - step);
      if (!wrap && nc < 0) break;
      const v = board[nr][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }

    count = 1;
    for (let step = 1; step < 4; step++) {
      const nr = r + step;
      if (nr >= rows) break;
      const nc = wrap ? ((c - step + activeCols) % activeCols) : (c - step);
      if (!wrap && nc < 0) break;
      const v = board[nr][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }
    for (let step = 1; step < 4; step++) {
      const nr = r - step;
      if (nr < 0) break;
      const nc = wrap ? ((c + step) % activeCols) : (c + step);
      if (!wrap && nc >= activeCols) break;
      const v = board[nr][nc];
      if (v !== actor && v !== WILD) break;
      if (++count >= 4) return true;
    }
    return false;
  }

  hasWinningLineFast(board, actor, ctx = null) {
    const rows = (ctx && ctx.rows) ? ctx.rows : ((board && board.length) ? board.length : ROWS);
    const activeCols = (ctx && ctx.cols) ? ctx.cols : ((board && board[0]) ? board[0].length : COLS);
    const wrap = this.isCylindricalWrapActive(board, ctx);
    const maxStartCol = wrap ? (activeCols - 1) : (activeCols - 4);

    for (let r = 0; r < rows; r++) {
      const rowArr = board[r];
      for (let c = 0; c <= maxStartCol; c++) {
        const v0 = rowArr[c];
        if (v0 !== actor && v0 !== WILD) continue;
        const v1 = rowArr[wrap ? ((c + 1) % activeCols) : (c + 1)];
        if (v1 !== actor && v1 !== WILD) continue;
        const v2 = rowArr[wrap ? ((c + 2) % activeCols) : (c + 2)];
        if (v2 !== actor && v2 !== WILD) continue;
        const v3 = rowArr[wrap ? ((c + 3) % activeCols) : (c + 3)];
        if (v3 === actor || v3 === WILD) return true;
      }
    }

    for (let c = 0; c < activeCols; c++) {
      for (let r = 0; r <= rows - 4; r++) {
        const v0 = board[r][c];
        if (v0 !== actor && v0 !== WILD) continue;
        const v1 = board[r + 1][c];
        if (v1 !== actor && v1 !== WILD) continue;
        const v2 = board[r + 2][c];
        if (v2 !== actor && v2 !== WILD) continue;
        const v3 = board[r + 3][c];
        if (v3 === actor || v3 === WILD) return true;
      }
    }

    for (let r = 0; r <= rows - 4; r++) {
      for (let c = 0; c <= maxStartCol; c++) {
        const v0 = board[r][c];
        if (v0 !== actor && v0 !== WILD) continue;
        const v1 = board[r + 1][wrap ? ((c + 1) % activeCols) : (c + 1)];
        if (v1 !== actor && v1 !== WILD) continue;
        const v2 = board[r + 2][wrap ? ((c + 2) % activeCols) : (c + 2)];
        if (v2 !== actor && v2 !== WILD) continue;
        const v3 = board[r + 3][wrap ? ((c + 3) % activeCols) : (c + 3)];
        if (v3 === actor || v3 === WILD) return true;
      }
    }

    for (let r = 3; r < rows; r++) {
      for (let c = 0; c <= maxStartCol; c++) {
        const v0 = board[r][c];
        if (v0 !== actor && v0 !== WILD) continue;
        const v1 = board[r - 1][wrap ? ((c + 1) % activeCols) : (c + 1)];
        if (v1 !== actor && v1 !== WILD) continue;
        const v2 = board[r - 2][wrap ? ((c + 2) % activeCols) : (c + 2)];
        if (v2 !== actor && v2 !== WILD) continue;
        const v3 = board[r - 3][wrap ? ((c + 3) % activeCols) : (c + 3)];
        if (v3 === actor || v3 === WILD) return true;
      }
    }
    return false;
  }

  findAllWinningLines(board, actor) {
    const rows = (board && board.length) ? board.length : ROWS;
    const activeCols = (board && board[0]) ? board[0].length : COLS;
    const wrap = this.isCylindricalWrapActive(board);
    const lines = [];

    if (!wrap) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < activeCols; c++) {
          if (!this.matchesActor(board[r][c], actor)) continue;
          for (const [dr, dc] of dirs) {
            const prevR = r - dr;
            const prevC = c - dc;
            if (prevR >= 0 && prevR < rows && prevC >= 0 && prevC < activeCols && this.matchesActor(board[prevR][prevC], actor)) {
              continue;
            }
            const run = [[r, c]];
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr < rows && nc >= 0 && nc < activeCols && this.matchesActor(board[nr][nc], actor)) {
              run.push([nr, nc]);
              nr += dr;
              nc += dc;
            }
            if (run.length >= 4) lines.push(run);
          }
        }
      }
      return lines;
    }

    for (let r = 0; r < rows; r++) {
      let allRowMatch = true;
      for (let c = 0; c < activeCols; c++) {
        if (!this.matchesActor(board[r][c], actor)) {
          allRowMatch = false;
          break;
        }
      }
      if (allRowMatch) {
        lines.push(Array.from({ length: activeCols }, (_, c) => [r, c]));
        continue;
      }
      for (let c = 0; c < activeCols; c++) {
        if (!this.matchesActor(board[r][c], actor)) continue;
        const prevC = (c - 1 + activeCols) % activeCols;
        if (this.matchesActor(board[r][prevC], actor)) continue;
        const run = [[r, c]];
        let step = 1;
        while (step < activeCols) {
          const nc = (c + step) % activeCols;
          if (!this.matchesActor(board[r][nc], actor)) break;
          run.push([r, nc]);
          step++;
        }
        if (run.length >= 4) lines.push(run);
      }
    }

    const nonHorizDirs = [[1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < activeCols; c++) {
        if (!this.matchesActor(board[r][c], actor)) continue;
        for (const [dr, dc] of nonHorizDirs) {
          const prevR = r - dr;
          const prevC = dc === 0 ? c : ((c - dc + activeCols) % activeCols);
          if (prevR >= 0 && prevR < rows && this.matchesActor(board[prevR][prevC], actor)) continue;
          const run = [[r, c]];
          let nr = r + dr;
          let nc = dc === 0 ? c : ((c + dc + activeCols) % activeCols);
          while (nr >= 0 && nr < rows && this.matchesActor(board[nr][nc], actor)) {
            run.push([nr, nc]);
            nr += dr;
            nc = dc === 0 ? nc : ((nc + dc + activeCols) % activeCols);
          }
          if (run.length >= 4) lines.push(run);
        }
      }
    }
    return lines;
  }

  analyzeWinningCombo(board, actor) {
    const lines = this.findAllWinningLines(board, actor);
    if (lines.length === 0) {
      return {
        won: false, isOverkill: false, line: null, lines: [], allCells: [],
        lineCount: 0, maxLen: 0, totalCells: 0, extraTokens: 0, extraLines: 0,
        overkillCount: 0, bonusGold: 0, label: ''
      };
    }
    const cellMap = new Map();
    let maxLen = 0, extraTokens = 0;
    for (let i = 0; i < lines.length; i++) {
      const run = lines[i];
      if (run.length > maxLen) maxLen = run.length;
      if (run.length > 4) extraTokens += (run.length - 4);
      for (let j = 0; j < run.length; j++) {
        const rc = run[j];
        cellMap.set(rc[0] * 16 + rc[1], rc);
      }
    }
    const allCells = Array.from(cellMap.values());
    const extraLines = Math.max(0, lines.length - 1);
    const isOverkill = maxLen > 4 || lines.length > 1 || allCells.length > 4;
    const overkillCount = extraTokens + extraLines * 2;
    const bonusGold = isOverkill ? Math.max(2, extraTokens * 2 + extraLines * 3) : 0;
    let label = 'Connect 4!';
    if (lines.length > 1 && maxLen > 4) label = `OVERKILL! ${lines.length}x Lines (${maxLen}-in-a-Row)!`;
    else if (lines.length > 1) label = `OVERKILL! ${lines.length}x Simultaneous Connect-4s!`;
    else if (maxLen > 4) label = `OVERKILL! ${maxLen}-in-a-Row Combo!`;

    return {
      won: true, isOverkill, line: allCells, primaryLine: lines[0], lines, allCells,
      lineCount: lines.length, maxLen, totalCells: allCells.length, extraTokens,
      extraLines, overkillCount, bonusGold, label
    };
  }

  hasWinningLine(board, actor) {
    return this.hasWinningLineFast(board, actor);
  }

  findWinningLine(board, actor) {
    if (!this.hasWinningLineFast(board, actor)) return null;
    const lines = this.findAllWinningLines(board, actor);
    if (lines.length === 0) return null;
    if (lines.length === 1) return lines[0];
    const seen = new Set();
    const merged = [];
    for (let i = 0; i < lines.length; i++) {
      const run = lines[i];
      for (let j = 0; j < run.length; j++) {
        const rc = run[j];
        const key = rc[0] * 16 + rc[1];
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(rc);
        }
      }
    }
    return merged;
  }

  checkWinState(board, preferredWinner = PLAYER) {
    const pCombo = this.analyzeWinningCombo(board, PLAYER);
    const aCombo = this.analyzeWinningCombo(board, AI);
    if (pCombo.won && aCombo.won) {
      return preferredWinner === PLAYER
        ? { winner: PLAYER, line: pCombo.line, combo: pCombo }
        : { winner: AI, line: aCombo.line, combo: aCombo };
    }
    if (pCombo.won) return { winner: PLAYER, line: pCombo.line, combo: pCombo };
    if (aCombo.won) return { winner: AI, line: aCombo.line, combo: aCombo };
    return null;
  }

  scoreWindow4(v0, v1, v2, v3, actor, isEasy = false) {
    const p0 = v0 === VOID_CELL ? 5 : v0;
    const p1 = v1 === VOID_CELL ? 5 : v1;
    const p2 = v2 === VOID_CELL ? 5 : v2;
    const p3 = v3 === VOID_CELL ? 5 : v3;
    const lut = actor === AI
      ? (isEasy ? C4_ZOBRIST.lutAIEasy : C4_ZOBRIST.lutAINormal)
      : (isEasy ? C4_ZOBRIST.lutPLEasy : C4_ZOBRIST.lutPLNormal);
    return lut[(p0 << 9) | (p1 << 6) | (p2 << 3) | p3];
  }

  scoreWindow(w, actor, diff = null) {
    const isEasy = !!(diff && diff.id === 'EASY');
    return this.scoreWindow4(w[0], w[1], w[2], w[3], actor, isEasy);
  }

  _getWindowTable(rows, activeCols, wrap) {
    if (rows === 6 && activeCols === 7 && !wrap) return C4_ZOBRIST.win7x6;
    if (rows === 6 && activeCols === 12 && wrap) return C4_ZOBRIST.win12x6Cyl;
    const key = (rows << 8) | (activeCols << 1) | (wrap ? 1 : 0);
    let tbl = this._winTableCache.get(key);
    if (!tbl) {
      tbl = C4_ZOBRIST.buildWindowIndexTable(rows, activeCols, wrap);
      this._winTableCache.set(key, tbl);
    }
    return tbl;
  }

  // Ultra-fast L1-LUT flat leaf evaluator (zero modulo, zero branches per window)
  _evaluateFlat(actor, hasEnchants, isEasy, centerScale, ignoreEnchants, rows, activeCols, wrap, winTbl, playerMana, hasSporeFilter) {
    const b = this._flatBoard;
    let score = 0;
    const opp = actor === 2 ? 1 : 2;

    if (!wrap && activeCols >= 4) {
      const centerCol = activeCols >> 1;
      const myBonus = Math.round(18 * centerScale);
      const oppPenalty = Math.round(14 * centerScale);
      for (let r = 0; r < rows; r++) {
        const cv = b[r * 12 + centerCol];
        if (cv === actor) score += myBonus;
        else if (cv === opp) score -= oppPenalty;
      }
    }

    if (hasEnchants && !ignoreEnchants) {
      const eGrid = this._flatEnch;
      const colFill = this._colFill;
      const playableCap = this._playableCap;
      const playableSlots = this._playableSlots;
      for (let c = 0; c < activeCols; c++) {
        const fill = colFill[c];
        if (fill < playableCap[c]) {
          const availR = playableSlots[c * 6 + fill];
          const e = eGrid[availR * 12 + c];
          if (e !== 0) {
            if (e === 1) score += (actor === 2 ? 10 : -10);       // GILDED
            else if (e === 2) score += (actor === 2 ? 14 : -14);  // SPICE (+1M & shatters AI if Player claims; AI wants to deny)
            else if (e === 3) score += (actor === 2 ? -35 : 20);  // WEB
            else if (e === 4) score += (actor === 2 ? -12 : 12);  // AMPLIFIER
            else if (e === 5) {                                   // CURSED_SPORE
              if (hasSporeFilter) score += (actor === 2 ? -14 : 14);
              else score += (playerMana <= 0 ? (actor === 2 ? 28 : -28) : (actor === 2 ? 10 : -10));
            }
          }
        }
      }
    }

    const lut = actor === 2
      ? (isEasy ? C4_ZOBRIST.lutAIEasy : C4_ZOBRIST.lutAINormal)
      : (isEasy ? C4_ZOBRIST.lutPLEasy : C4_ZOBRIST.lutPLNormal);
    const len = winTbl.length;
    for (let i = 0; i < len; i += 4) {
      score += lut[(b[winTbl[i]] << 9) | (b[winTbl[i + 1]] << 6) | (b[winTbl[i + 2]] << 3) | b[winTbl[i + 3]]];
    }
    return score;
  }

  evaluate(board, actor, enchantGrid, diff = null, ctx = null) {
    const searchCtx = ctx || this.buildSearchContext(board);
    const rows = searchCtx.rows;
    const activeCols = searchCtx.cols;
    const wrap = searchCtx.wrap;
    const activeDiff = diff || searchCtx.diff || (typeof getActiveDifficulty === 'function' ? getActiveDifficulty() : null);
    const isEasy = !!(activeDiff && activeDiff.id === 'EASY');
    const centerScale = (activeDiff && typeof activeDiff.centerBiasScale === 'number') ? activeDiff.centerBiasScale : 1.0;
    const ignoreEnchants = !!(activeDiff && activeDiff.ignoreEnchantSlots);
    const opp = actor === AI ? PLAYER : AI;

    let score = 0;
    if (!wrap && activeCols >= 4) {
      const centerCol = activeCols >> 1;
      const myBonus = Math.round(18 * centerScale);
      const oppPenalty = Math.round(14 * centerScale);
      for (let r = 0; r < rows; r++) {
        const cv = board[r][centerCol];
        if (cv === actor) score += myBonus;
        else if (cv === opp) score -= oppPenalty;
      }
    }

    if (enchantGrid && !ignoreEnchants && typeof ENCHANT_TYPES !== 'undefined') {
      for (let c = 0; c < activeCols; c++) {
        const availR = this.getAvailableRow(board, c, searchCtx);
        if (availR !== -1 && enchantGrid[availR] && enchantGrid[availR][c]) {
          const e = enchantGrid[availR][c];
          if (e === ENCHANT_TYPES.GILDED) score += (actor === AI ? 10 : -10);
          else if (e === ENCHANT_TYPES.SPICE) score += (actor === AI ? 14 : -14);
          else if (e === ENCHANT_TYPES.WEB) score += (actor === AI ? -35 : 20);
          else if (e === ENCHANT_TYPES.AMPLIFIER) score += (actor === AI ? -12 : 12);
          else if (e === ENCHANT_TYPES.CURSED_SPORE) {
            if (searchCtx.hasSporeFilter) score += (actor === AI ? -14 : 14);
            else score += (searchCtx.playerMana <= 0 ? (actor === AI ? 28 : -28) : (actor === AI ? 10 : -10));
          }
        }
      }
    }

    const lut = actor === AI
      ? (isEasy ? C4_ZOBRIST.lutAIEasy : C4_ZOBRIST.lutAINormal)
      : (isEasy ? C4_ZOBRIST.lutPLEasy : C4_ZOBRIST.lutPLNormal);
    const b = this._flatBoard;
    for (let r = 0; r < rows; r++) {
      const rowArr = board[r];
      const rBase = r * 12;
      for (let c = 0; c < activeCols; c++) {
        const v = rowArr[c];
        b[rBase + c] = v === VOID_CELL ? 5 : v;
      }
    }
    const winTbl = this._getWindowTable(rows, activeCols, wrap);
    const len = winTbl.length;
    for (let i = 0; i < len; i += 4) {
      score += lut[(b[winTbl[i]] << 9) | (b[winTbl[i + 1]] << 6) | (b[winTbl[i + 2]] << 3) | b[winTbl[i + 3]]];
    }
    return score;
  }

  _initFlatSearchState(board, enchantGrid, rows, activeCols) {
    const b = this._flatBoard;
    const eGrid = this._flatEnch;
    const slots = this._playableSlots;
    const cap = this._playableCap;
    const fill = this._colFill;
    let remainingMoves = 0;
    let hasEnchants = false;
    let allCompact = true;

    for (let c = 0; c < activeCols; c++) {
      let k = 0;
      let f = 0;
      let seenEmpty = false;
      for (let r = 0; r < rows; r++) {
        const v = board[r][c];
        const cellIdx = r * 12 + c;
        if (v === VOID_CELL) {
          b[cellIdx] = 5;
          eGrid[cellIdx] = 0;
        } else {
          b[cellIdx] = v;
          const ev = (enchantGrid && enchantGrid[r]) ? (enchantGrid[r][c] | 0) : 0;
          eGrid[cellIdx] = ev;
          if (ev !== 0) hasEnchants = true;
          slots[c * 6 + k] = r;
          k++;
          if (v === EMPTY) {
            seenEmpty = true;
          } else {
            if (seenEmpty) allCompact = false;
            f++;
          }
        }
      }
      cap[c] = k;
      fill[c] = f;
      remainingMoves += (k - f);
    }
    return { remainingMoves, hasEnchants, allCompact };
  }

  // Fast internal Negamax with PVS, TT bestMove ordering, and 1-ply immediate-win short-circuit
  _negamaxFast(
    depth,
    alpha,
    beta,
    actor,
    hasEnchants,
    isEasy,
    centerScale,
    ignoreEnchants,
    order,
    hLo,
    hHi,
    rows,
    activeCols,
    wrap,
    winTbl,
    remainingMoves,
    playerMana,
    hasSporeFilter
  ) {
    if (remainingMoves <= 0) return 0;
    if (depth <= 0) {
      return this._evaluateFlat(
        actor, hasEnchants, isEasy, centerScale, ignoreEnchants,
        rows, activeCols, wrap, winTbl, playerMana, hasSporeFilter
      );
    }

    const gen = this._searchGen;
    const ttIdx = (hLo ^ (hHi >>> 13)) & this.ttMask;
    let ttBestCol = -1;
    if (this.ttGen[ttIdx] === gen && this.ttKeyLo[ttIdx] === hLo && this.ttKeyHi[ttIdx] === hHi) {
      ttBestCol = this.ttMove[ttIdx];
      if (this.ttDepth[ttIdx] >= depth) {
        const cachedScore = this.ttScore[ttIdx];
        const flag = this.ttFlag[ttIdx];
        if (flag === 0) return cachedScore;
        if (flag === 1 && cachedScore > alpha) alpha = cachedScore;
        else if (flag === 2 && cachedScore < beta) beta = cachedScore;
        if (alpha >= beta) return cachedScore;
      }
    }

    const b = this._flatBoard;
    const eGrid = this._flatEnch;
    const slots = this._playableSlots;
    const cap = this._playableCap;
    const fill = this._colFill;
    const opp = actor === 2 ? 1 : 2;
    const winScoreNow = 90000 + (depth - 1) * 100;

    // 1. Pons-style 1-ply immediate win short-circuit:
    // Any immediate Connect-4 achieves the exact theoretical ceiling (90000 + (depth - 1) * 100)
    // without needing to expand any sibling depth-1 subtrees.
    for (let i = 0; i < activeCols; i++) {
      const c = order[i];
      const f = fill[c];
      if (f >= cap[c]) continue;
      const r = slots[c * 6 + f];
      const cellIdx = r * 12 + c;
      const prevEnch = hasEnchants ? eGrid[cellIdx] : 0;

      let landed = actor;
      if (prevEnch !== 0) {
        if (prevEnch === 4) landed = 4; // AMPLIFIER -> WILD
        else if (actor === 2 && prevEnch === 3) landed = 3; // WEB -> STONE
        else if (actor === 1 && prevEnch === 5 && !hasSporeFilter && playerMana <= 0) landed = 3; // CURSED_SPORE -> STONE
      }
      if (landed === 3) continue; // STONE can never form a Connect-4

      b[cellIdx] = landed;
      // In boardLogic.js, PLAYER wins ALWAYS resolve before AI wins when WILD completes both
      if (landed === 4 && actor === 2 && this._hasConnect4Flat(b, r, c, 1, activeCols, wrap, rows)) {
        b[cellIdx] = 0;
        continue;
      }
      if (this._hasConnect4Flat(b, r, c, actor, activeCols, wrap, rows)) {
        b[cellIdx] = 0;
        if (this.ttGen[ttIdx] !== gen || depth >= this.ttDepth[ttIdx]) {
          this.ttGen[ttIdx] = gen;
          this.ttKeyLo[ttIdx] = hLo;
          this.ttKeyHi[ttIdx] = hHi;
          this.ttDepth[ttIdx] = depth;
          this.ttScore[ttIdx] = winScoreNow;
          this.ttFlag[ttIdx] = 0;
          this.ttMove[ttIdx] = c;
        }
        return winScoreNow;
      }
      b[cellIdx] = 0;
    }

    // Cannot possibly beat alpha even with an immediate win on the next ply (mate-distance pruning)
    if (winScoreNow <= alpha) return winScoreNow;

    const origAlpha = alpha;
    let best = -1000000;
    let bestCol = -1;
    let moveCount = 0;

    // 2. Search TT PV move first (if legal), then remaining columns in activeOrder
    const totalIter = ttBestCol >= 0 ? activeCols + 1 : activeCols;
    for (let iter = 0; iter < totalIter; iter++) {
      let c;
      if (ttBestCol >= 0) {
        if (iter === 0) c = ttBestCol;
        else {
          c = order[iter - 1];
          if (c === ttBestCol) continue;
        }
      } else {
        c = order[iter];
      }

      const f = fill[c];
      if (f >= cap[c]) continue;
      const r = slots[c * 6 + f];
      const cellIdx = r * 12 + c;
      const prevEnch = hasEnchants ? eGrid[cellIdx] : 0;

      let landed = actor;
      let nextPlayerMana = playerMana;
      let manaChanged = false;
      if (prevEnch !== 0) {
        if (prevEnch === 4) landed = 4;
        else if (actor === 2 && prevEnch === 3) landed = 3;
        else if (actor === 1 && prevEnch === 5 && !hasSporeFilter) {
          if (playerMana <= 0) landed = 3;
          else {
            nextPlayerMana = playerMana - 1;
            manaChanged = true;
          }
        }
      }

      b[cellIdx] = landed;
      if (prevEnch !== 0) eGrid[cellIdx] = 0;
      fill[c] = f + 1;

      let val;
      // Check if AI's WILD placement handed PLAYER an immediate Connect-4 on AI's own turn
      if (landed === 4 && actor === 2 && this._hasConnect4Flat(b, r, c, 1, activeCols, wrap, rows)) {
        val = -(90000 + depth * 100);
      } else {
        const cellIdx6 = cellIdx * 6;
        let chLo = hLo ^ C4_ZOBRIST.turnAILo ^ C4_ZOBRIST.pieceLo[cellIdx6 + landed];
        let chHi = hHi ^ C4_ZOBRIST.turnAIHi ^ C4_ZOBRIST.pieceHi[cellIdx6 + landed];
        if (prevEnch > 0 && prevEnch < 6) {
          chLo ^= C4_ZOBRIST.enchantLo[cellIdx6 + prevEnch];
          chHi ^= C4_ZOBRIST.enchantHi[cellIdx6 + prevEnch];
        }
        if (manaChanged) {
          const oldB = Math.min(7, Math.max(0, playerMana));
          const newB = Math.min(7, Math.max(0, nextPlayerMana));
          chLo ^= C4_ZOBRIST.manaLo[oldB] ^ C4_ZOBRIST.manaLo[newB];
          chHi ^= C4_ZOBRIST.manaHi[oldB] ^ C4_ZOBRIST.manaHi[newB];
        }

        if (moveCount === 0 || depth < 2) {
          val = -this._negamaxFast(
            depth - 1, -beta, -alpha, opp, hasEnchants, isEasy, centerScale, ignoreEnchants,
            order, chLo, chHi, rows, activeCols, wrap, winTbl, remainingMoves - 1, nextPlayerMana, hasSporeFilter
          );
        } else {
          // Principal Variation Search (null-window probe)
          val = -this._negamaxFast(
            depth - 1, -alpha - 1, -alpha, opp, hasEnchants, isEasy, centerScale, ignoreEnchants,
            order, chLo, chHi, rows, activeCols, wrap, winTbl, remainingMoves - 1, nextPlayerMana, hasSporeFilter
          );
          if (val > alpha && val < beta) {
            val = -this._negamaxFast(
              depth - 1, -beta, -alpha, opp, hasEnchants, isEasy, centerScale, ignoreEnchants,
              order, chLo, chHi, rows, activeCols, wrap, winTbl, remainingMoves - 1, nextPlayerMana, hasSporeFilter
            );
          }
        }
      }

      fill[c] = f;
      b[cellIdx] = 0;
      if (prevEnch !== 0) eGrid[cellIdx] = prevEnch;
      moveCount++;

      if (val > best) {
        best = val;
        bestCol = c;
      }
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }

    if (moveCount === 0) return 0;

    let flag = 0;
    if (best <= origAlpha) flag = 2;
    else if (best >= beta) flag = 1;

    if (this.ttGen[ttIdx] !== gen || depth >= this.ttDepth[ttIdx]) {
      this.ttGen[ttIdx] = gen;
      this.ttKeyLo[ttIdx] = hLo;
      this.ttKeyHi[ttIdx] = hHi;
      this.ttDepth[ttIdx] = depth;
      this.ttScore[ttIdx] = best;
      this.ttFlag[ttIdx] = flag;
      this.ttMove[ttIdx] = bestCol;
    }
    return best;
  }

  // Public backward-compatible negamax entry point
  negamax(
    board,
    depth,
    alpha,
    beta,
    actor,
    enchantGrid,
    diff = null,
    moveOrder = null,
    hash = null,
    ctx = null,
    lastR = -1,
    lastC = -1,
    lastPiece = 0
  ) {
    const searchCtx = ctx || this.buildSearchContext(board);
    const rows = searchCtx.rows;
    const activeCols = searchCtx.cols;
    const wrap = searchCtx.wrap;
    const opp = actor === AI ? PLAYER : AI;

    if (lastR >= 0 && lastC >= 0) {
      if (lastPiece === WILD) {
        // PLAYER wins always resolve before AI wins in boardLogic.js
        const playerWon = this.hasConnect4At(board, lastR, lastC, PLAYER, activeCols, wrap, rows);
        const aiWon = !playerWon && this.hasConnect4At(board, lastR, lastC, AI, activeCols, wrap, rows);
        if (playerWon) return actor === PLAYER ? (90000 + depth * 100) : -(90000 + depth * 100);
        if (aiWon) return actor === AI ? (90000 + depth * 100) : -(90000 + depth * 100);
      } else if (lastPiece === opp) {
        if (this.hasConnect4At(board, lastR, lastC, opp, activeCols, wrap, rows)) {
          return -(90000 + depth * 100);
        }
      } else if (lastPiece === actor) {
        if (this.hasConnect4At(board, lastR, lastC, actor, activeCols, wrap, rows)) {
          return 90000 + depth * 100;
        }
      }
    } else {
      if (this.hasWinningLineFast(board, PLAYER, searchCtx)) {
        return actor === PLAYER ? (90000 + depth * 100) : -(90000 + depth * 100);
      }
      if (this.hasWinningLineFast(board, AI, searchCtx)) {
        return actor === AI ? (90000 + depth * 100) : -(90000 + depth * 100);
      }
    }

    const init = this._initFlatSearchState(board, enchantGrid, rows, activeCols);
    if (init.allCompact) {
      const activeDiff = diff || searchCtx.diff || null;
      const isEasy = !!(activeDiff && activeDiff.id === 'EASY');
      const centerScale = (activeDiff && typeof activeDiff.centerBiasScale === 'number') ? activeDiff.centerBiasScale : 1.0;
      const ignoreEnchants = !!(activeDiff && activeDiff.ignoreEnchantSlots);
      const winTbl = this._getWindowTable(rows, activeCols, wrap);
      const [hLo, hHi] = this.computeZobristPair(board, actor, enchantGrid, searchCtx);
      const order = moveOrder || this.colOrder;
      return this._negamaxFast(
        depth, alpha, beta, actor, init.hasEnchants, isEasy, centerScale, ignoreEnchants,
        order, hLo, hHi, rows, activeCols, wrap, winTbl, init.remainingMoves,
        searchCtx.playerMana | 0, !!searchCtx.hasSporeFilter
      );
    }

    if (depth <= 0) {
      return this.isBoardFull(board, searchCtx) ? 0 : this.evaluate(board, actor, enchantGrid, diff, searchCtx);
    }
    const order = moveOrder || this.colOrder;
    let best = -Infinity, hasLegalMove = false;
    for (let i = 0; i < order.length; i++) {
      const c = order[i];
      const r = this.getAvailableRow(board, c, searchCtx);
      if (r === -1) continue;
      hasLegalMove = true;
      const prevEnch = (enchantGrid && enchantGrid[r]) ? enchantGrid[r][c] : 0;
      const landedPiece = this.getResolvedLandingPiece(actor, r, c, enchantGrid, searchCtx);
      board[r][c] = landedPiece;
      if (prevEnch && enchantGrid && enchantGrid[r]) enchantGrid[r][c] = 0;
      let val;
      if (actor === AI && landedPiece === WILD && this.hasConnect4At(board, r, c, PLAYER, activeCols, wrap, rows)) {
        val = -(90000 + depth * 100);
      } else {
        val = -this.negamax(board, depth - 1, -beta, -alpha, opp, enchantGrid, diff, order, null, searchCtx, r, c, landedPiece);
      }
      board[r][c] = EMPTY;
      if (prevEnch && enchantGrid && enchantGrid[r]) enchantGrid[r][c] = prevEnch;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return hasLegalMove ? best : 0;
  }

  analyzeBoard(
    board,
    maxDepth = 4,
    enchantGrid = null,
    applyDifficultyVariance = false,
    isBossFloor = false,
    contextOverrides = null
  ) {
    // O(1) generation increment instead of O(N) Map.clear()
    this._searchGen = (this._searchGen + 1) & 0xffff;
    if (this._searchGen === 0) {
      this.ttGen.fill(0);
      this._searchGen = 1;
    }

    const searchCtx = this.buildSearchContext(board, contextOverrides);
    const rows = searchCtx.rows;
    const activeCols = searchCtx.cols;
    const wrap = searchCtx.wrap;

    if (!this.colOrder || this.colOrder.length !== activeCols) {
      this.rebuildColOrder(activeCols);
    }

    let activeOrder = this.colOrder.slice();
    let effSearchDepth = maxDepth;
    if (activeCols > 7) {
      effSearchDepth = Math.min(maxDepth, 8); // Faster engine supports up to D8 on 12x6 cylinder
      const colActivity = new Int32Array(activeCols);
      const weights = [4, 3, 2, 1];
      for (let c = 0; c < activeCols; c++) {
        for (let d = -3; d <= 3; d++) {
          const nc = (c + d + activeCols) % activeCols;
          const w = weights[Math.abs(d)];
          for (let r = 0; r < rows; r++) {
            const cell = board[r][nc];
            if (cell === PLAYER || cell === AI || cell === WILD) {
              colActivity[c] += w;
            }
          }
        }
      }
      activeOrder.sort((a, b) => colActivity[b] - colActivity[a]);
    }

    const colScores = Array(activeCols).fill(null);
    let bestCol = -1;
    let bestScore = -Infinity;

    const diff = searchCtx.diff;
    const floorCfg = searchCtx.floorCfg;
    let _aiRngS = (searchCtx && typeof searchCtx.rngSeed === 'number') ? (searchCtx.rngSeed >>> 0) : null;
    const aiRand = () => {
      if (_aiRngS === null) {
        return typeof gameRandom === 'function' ? gameRandom() : Math.random();
      }
      _aiRngS = (_aiRngS + 0x6d2b79f5) | 0;
      let t = Math.imul(_aiRngS ^ (_aiRngS >>> 15), 1 | _aiRngS);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const preExistingPlayerWin = this.hasWinningLineFast(board, PLAYER, searchCtx);
    const preExistingAiWin = this.hasWinningLineFast(board, AI, searchCtx);

    // 1. Check immediate AI 1-move wins & Amplifier suicide traps
    const missWinRate = (applyDifficultyVariance && floorCfg && typeof floorCfg.floorMissWinRate === 'number')
      ? floorCfg.floorMissWinRate
      : ((applyDifficultyVariance && diff && typeof diff.missWinRate === 'number') ? diff.missWinRate : 0);
    const ignoreImmediateWin = missWinRate > 0 && aiRand() < missWinRate;
    const aiWinningCols = [];
    const aiSuicideCols = new Set();

    for (let i = 0; i < activeOrder.length; i++) {
      const c = activeOrder[i];
      const r = this.getAvailableRow(board, c, searchCtx);
      if (r === -1) continue;
      const landedPiece = this.getResolvedLandingPiece(AI, r, c, enchantGrid, searchCtx);
      board[r][c] = landedPiece;
      const handsPlayerImmediateWin =
        preExistingPlayerWin ||
        (landedPiece === WILD && this.hasConnect4At(board, r, c, PLAYER, activeCols, wrap, rows));
      if (handsPlayerImmediateWin) {
        aiSuicideCols.add(c);
        colScores[c] = -95000;
      } else if (preExistingAiWin || this.hasConnect4At(board, r, c, AI, activeCols, wrap, rows)) {
        aiWinningCols.push(c);
        if (!ignoreImmediateWin) {
          colScores[c] = 95000;
          if (95000 > bestScore) {
            bestScore = 95000;
            bestCol = c;
          }
        }
      }
      board[r][c] = EMPTY;
    }

    // 2. Check immediate 1-move Player threats to block
    const bossBlockPenalty = (floorCfg && typeof floorCfg.floorMissBlockRate === 'number')
      ? floorCfg.floorMissBlockRate
      : 0;
    const didMissBlock = applyDifficultyVariance && bossBlockPenalty > 0 && aiRand() < bossBlockPenalty;

    const playerWinningCols = [];
    for (let i = 0; i < activeOrder.length; i++) {
      const c = activeOrder[i];
      const r = this.getAvailableRow(board, c, searchCtx);
      if (r === -1) continue;
      const pLanded = this.getResolvedLandingPiece(PLAYER, r, c, enchantGrid, searchCtx);
      board[r][c] = pLanded;
      if (preExistingPlayerWin || this.hasConnect4At(board, r, c, PLAYER, activeCols, wrap, rows)) {
        playerWinningCols.push(c);
      }
      board[r][c] = EMPTY;
    }

    // 3. Iterative-deepening flat Zobrist PVS evaluation per column
    const [rootLo, rootHi] = this.computeZobristPair(board, AI, enchantGrid, searchCtx);
    const init = this._initFlatSearchState(board, enchantGrid, rows, activeCols);
    const activeDiff = applyDifficultyVariance ? diff : null;
    const evalDiff = activeDiff || searchCtx.diff || null;
    const isEasy = !!(evalDiff && evalDiff.id === 'EASY');
    const centerScale = (evalDiff && typeof evalDiff.centerBiasScale === 'number') ? evalDiff.centerBiasScale : 1.0;
    const ignoreEnchants = !!(evalDiff && evalDiff.ignoreEnchantSlots);
    const winTbl = this._getWindowTable(rows, activeCols, wrap);

    const searchRootCols = [];
    for (let i = 0; i < activeOrder.length; i++) {
      const c = activeOrder[i];
      if (this._colFill[c] >= this._playableCap[c]) continue;
      if (colScores[c] === 95000 || colScores[c] === -95000) continue;
      searchRootCols.push(c);
    }

    const targetChildDepth = Math.max(0, effSearchDepth - 1);
    const rawRootScores = new Int32Array(activeCols);

    if (init.allCompact && searchRootCols.length > 0) {
      const b = this._flatBoard;
      const eGrid = this._flatEnch;
      const slots = this._playableSlots;
      const fill = this._colFill;
      const pMana = searchCtx.playerMana | 0;
      const hasSF = !!searchCtx.hasSporeFilter;

      // Iterative deepening warms TT PV moves and orders root columns for maximum PVS cutoffs
      const startIterD = targetChildDepth >= 3 ? 2 : targetChildDepth;
      for (let subD = startIterD; subD <= targetChildDepth; subD++) {
        for (let idx = 0; idx < searchRootCols.length; idx++) {
          const c = searchRootCols[idx];
          const f = fill[c];
          const r = slots[c * 6 + f];
          const cellIdx = r * 12 + c;
          const prevEnch = init.hasEnchants ? eGrid[cellIdx] : 0;

          let webPenalty = 0;
          if (prevEnch === 3) {
            webPenalty = (diff && diff.id === 'EASY') ? -40 : -320;
          }

          let landed = 2;
          if (prevEnch === 4) landed = 4;
          else if (prevEnch === 3) landed = 3;

          b[cellIdx] = landed;
          if (prevEnch !== 0) eGrid[cellIdx] = 0;
          fill[c] = f + 1;

          const cellIdx6 = cellIdx * 6;
          let chLo = rootLo ^ C4_ZOBRIST.turnAILo ^ C4_ZOBRIST.pieceLo[cellIdx6 + landed];
          let chHi = rootHi ^ C4_ZOBRIST.turnAIHi ^ C4_ZOBRIST.pieceHi[cellIdx6 + landed];
          if (prevEnch > 0 && prevEnch < 6) {
            chLo ^= C4_ZOBRIST.enchantLo[cellIdx6 + prevEnch];
            chHi ^= C4_ZOBRIST.enchantHi[cellIdx6 + prevEnch];
          }

          const sc = -this._negamaxFast(
            subD, -1000000, 1000000, 1, init.hasEnchants, isEasy, centerScale, ignoreEnchants,
            activeOrder, chLo, chHi, rows, activeCols, wrap, winTbl, init.remainingMoves - 1, pMana, hasSF
          ) + webPenalty;

          fill[c] = f;
          b[cellIdx] = 0;
          if (prevEnch !== 0) eGrid[cellIdx] = prevEnch;

          rawRootScores[c] = sc;
        }
        if (subD < targetChildDepth && searchRootCols.length > 1) {
          searchRootCols.sort((a, bCol) => rawRootScores[bCol] - rawRootScores[a]);
        }
      }
    } else if (searchRootCols.length > 0) {
      for (let idx = 0; idx < searchRootCols.length; idx++) {
        const c = searchRootCols[idx];
        const r = this.getAvailableRow(board, c, searchCtx);
        const prevEnch = (enchantGrid && enchantGrid[r]) ? enchantGrid[r][c] : 0;
        const webPenalty = (typeof ENCHANT_TYPES !== 'undefined' && prevEnch === ENCHANT_TYPES.WEB)
          ? ((diff && diff.id === 'EASY') ? -40 : -320)
          : 0;
        const landedPiece = this.getResolvedLandingPiece(AI, r, c, enchantGrid, searchCtx);
        board[r][c] = landedPiece;
        if (prevEnch && enchantGrid && enchantGrid[r]) enchantGrid[r][c] = 0;
        rawRootScores[c] = -this.negamax(
          board, targetChildDepth, -Infinity, Infinity, PLAYER, enchantGrid,
          activeDiff, activeOrder, null, searchCtx, r, c, landedPiece
        ) + webPenalty;
        board[r][c] = EMPTY;
        if (prevEnch && enchantGrid && enchantGrid[r]) enchantGrid[r][c] = prevEnch;
      }
    }

    const effEvalNoise = (floorCfg && typeof floorCfg.floorEvalNoise === 'number')
      ? floorCfg.floorEvalNoise
      : (diff ? (diff.evalNoiseRange || 0) : 0);
    const rankedCols = [];

    for (let i = 0; i < activeOrder.length; i++) {
      const c = activeOrder[i];
      if (this._colFill[c] >= this._playableCap[c] && this.getAvailableRow(board, c, searchCtx) === -1) continue;
      if (colScores[c] === 95000 || colScores[c] === -95000) {
        rankedCols.push({ col: c, score: colScores[c] });
        if (colScores[c] > bestScore) {
          bestScore = colScores[c];
          bestCol = c;
        }
        continue;
      }

      let score = rawRootScores[c];
      if (applyDifficultyVariance && effEvalNoise > 0) {
        score += Math.round((aiRand() * 2 - 1) * effEvalNoise);
      }
      colScores[c] = score;
      rankedCols.push({ col: c, score });
      if (score > bestScore && !(ignoreImmediateWin && aiWinningCols.includes(c))) {
        bestScore = score;
        bestCol = c;
      }
    }

    let forcedBlockCol = -1;
    if (!didMissBlock && bestScore < 90000 && playerWinningCols.length > 0) {
      const safeBlocks = rankedCols
        .filter((item) => playerWinningCols.includes(item.col) && !aiSuicideCols.has(item.col))
        .sort((a, bCol) => bCol.score - a.score);
      if (safeBlocks.length > 0) {
        forcedBlockCol = safeBlocks[0].col;
      }
    }

    if (bestScore < 90000 && forcedBlockCol !== -1) {
      bestCol = forcedBlockCol;
      const fbEntry = rankedCols.find((item) => item.col === forcedBlockCol);
      if (fbEntry) bestScore = fbEntry.score;
    } else if (applyDifficultyVariance && didMissBlock && playerWinningCols.length > 0) {
      const nonBlocking = rankedCols.filter((item) => !playerWinningCols.includes(item.col));
      if (nonBlocking.length > 0) {
        const pick = nonBlocking[Math.floor(aiRand() * nonBlocking.length)];
        bestCol = pick.col;
        bestScore = pick.score;
      }
    } else if (applyDifficultyVariance && bestScore < 50000 && rankedCols.length > 1) {
      let poolCols = rankedCols;
      if (ignoreImmediateWin && aiWinningCols.length > 0) {
        const nonWinning = rankedCols.filter((item) => !aiWinningCols.includes(item.col));
        if (nonWinning.length > 0) poolCols = nonWinning;
      }
      poolCols.sort((a, bCol) => bCol.score - a.score);
      bestCol = poolCols[0].col;
      bestScore = poolCols[0].score;

      const isEasyDiff = diff && diff.id === 'EASY';
      const blunderRate = (floorCfg && typeof floorCfg.floorBlunderRate === 'number')
        ? floorCfg.floorBlunderRate
        : 0;
      if (blunderRate > 0 && aiRand() < blunderRate && poolCols.length > 1) {
        if (isEasyDiff) {
          const subOptimal = poolCols.slice(1);
          const pick = subOptimal[Math.floor(aiRand() * subOptimal.length)];
          bestCol = pick.col;
          bestScore = pick.score;
        } else {
          const altIdx = Math.min(poolCols.length - 1, aiRand() < 0.78 ? 1 : 2);
          bestCol = poolCols[altIdx].col;
          bestScore = poolCols[altIdx].score;
        }
      }
    }

    if (bestCol === -1) {
      for (let c = 0; c < activeCols; c++) {
        if (this.getAvailableRow(board, c, searchCtx) !== -1) {
          bestCol = c;
          bestScore = colScores[c] !== null ? colScores[c] : 0;
          break;
        }
      }
    }

    return { bestCol, bestScore: bestScore === -Infinity ? 0 : bestScore, colScores };
  }
}

const aiEngine = new GrandmasterConnect4AI();

if (typeof window !== 'undefined') {
  Object.assign(window, {
    createZobristTables,
    C4_ZOBRIST,
    GrandmasterConnect4AI,
    aiEngine
  });
}
