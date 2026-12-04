// ============================================================================
// WHEEL OF SUBTERRANEAN FATE (2D PHYSICS ROULETTE SIMULATOR) (js/engine/rouletteSim.js)
// ============================================================================

function isRouletteSpinCapReached() {
  const maxSpins = typeof MAX_ENDLESS_ROULETTE_SPINS === 'number' ? MAX_ENDLESS_ROULETTE_SPINS : 3;
  return !!(
    typeof state !== 'undefined' &&
    state &&
    state.isEndless &&
    (state.rouletteSpinsThisFloor || 0) >= maxSpins
  );
}

function getRouletteSpinCost() {
  if (isRouletteSpinCapReached()) return Infinity;
  const baseFree = (typeof state !== 'undefined' && state && state.loadoutId === 'croupier') ? 2 : 1;
  const mutFree = (typeof hasRunMutator === 'function' && hasRunMutator('high_roller_pit')) ? 1 : 0;
  const freeSpins = baseFree + mutFree;
  if (state.rouletteSpinsThisFloor < freeSpins) return 0;
  const ascWheelMult = (typeof getAscensionLevel === 'function' && getAscensionLevel() >= 3) ? 1.20 : 1.0;
  const rawCost = Math.round((state.rouletteSpinsThisFloor - freeSpins + 1) * 5 * ascWheelMult);
  return typeof getScaledPrice === 'function' ? getScaledPrice(rawCost) : rawCost;
}

function updateRouletteButtonsUI() {
  if (typeof ensureValidGold === 'function') ensureValidGold();
  const maxSpins = typeof MAX_ENDLESS_ROULETTE_SPINS === 'number' ? MAX_ENDLESS_ROULETTE_SPINS : 3;
  const capped = isRouletteSpinCapReached();
  const cost = getRouletteSpinCost();
  const openBtn = document.getElementById('open-roulette-btn');
  const chargeBtn = document.getElementById('charge-spin-btn');
  const goldDisp = document.getElementById('roulette-gold-display');
  if (goldDisp) goldDisp.textContent = `$${state.gold}`;
  if (openBtn) {
    openBtn.disabled = capped;
    openBtn.textContent = capped
      ? `Cap (${maxSpins}/${maxSpins})`
      : (cost === 0 ? 'Spin Free!' : `Spin ($${cost})`);
  }
  if (chargeBtn) {
    chargeBtn.disabled = capped;
    chargeBtn.textContent = capped
      ? `Endless Spin Cap Reached (${maxSpins}/${maxSpins})`
      : (cost === 0 ? 'Hold to Charge & Spin (FREE)' : `Hold to Charge & Spin ($${cost})`);
  }
}

class SubterraneanRouletteSimulator {
  constructor() {
    this.canvas = document.getElementById('roulette-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.wedges = ROULETTE_WEDGES;
    this.numWedges = this.wedges.length;
    this.arc = (Math.PI * 2) / this.numWedges;

    // Physics state
    this.wheelAngle = 0;
    this.wheelOmega = 0.008;
    this.isSpinning = false;
    this.isCharging = false;
    this.chargePower = 0;
    this.chargeDir = 1;

    // Ball physics state (polar coordinates relative to wheel center)
    this.ballPhase = 'IDLE'; // 'IDLE' | 'RIM_ORBIT' | 'DROP_DEFLECT' | 'POCKET_BOUNCE' | 'SETTLED'
    this.ballAngle = 0;
    this.ballOmega = 0;
    this.ballRadius = 128;
    this.ballRadialVel = 0;
    this.settledWedgeIndex = 0;
    this.lastFretIndex = -1;
    this.lastDeflectorHitTime = 0;

    // 8 brass canoe-shaped deflectors on the outer bowl track
    this.deflectorAngles = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

    // Visual particle sparks when ball strikes brass frets
    this.sparks = [];
    this._lastPhysicsMs = 0;

    this.populateLegend();
    this.bindEvents();
  }

  populateLegend() {
    const grid = document.getElementById('roulette-legend-grid');
    if (!grid) return;
    grid.innerHTML = '';
    this.wedges.forEach((w) => {
      const pill = document.createElement('div');
      pill.className = `px-1.5 py-1 rounded-lg border flex items-center gap-1 truncate ${
        w.isCurse
          ? 'bg-rose-950/50 border-rose-500/30 text-rose-200'
          : 'bg-stone-900/80 border-amber-500/25 text-amber-100'
      }`;
      pill.innerHTML = `<span>${w.icon}</span><span class="truncate font-medium">${w.shortLabel}</span>`;
      grid.appendChild(pill);
    });
  }

  startCharging(e) {
    if (e) e.preventDefault();
    if (this.isSpinning || this.isCharging) return;
    if (isRouletteSpinCapReached()) {
      const maxSpins = typeof MAX_ENDLESS_ROULETTE_SPINS === 'number' ? MAX_ENDLESS_ROULETTE_SPINS : 3;
      showToast(`🎡 Endless Wheel capped at ${maxSpins} spins per floor!`, '🎡');
      return;
    }
    const cost = getRouletteSpinCost();
    if (state.gold < cost) {
      showToast(`Need $${cost} Gold for an extra spin!`, '🪙');
      return;
    }
    this.isCharging = true;
    this.chargePower = 0.15;
    this.chargeDir = 1;
    sfx.playHoverTick();
  }

  releaseAndSpin(e) {
    if (e) e.preventDefault();
    if (!this.isCharging) return;
    this.isCharging = false;
    this.launchSpin(this.chargePower);
  }

  bindEvents() {
    const chargeBtn = document.getElementById('charge-spin-btn');
    if (chargeBtn) {
      chargeBtn.addEventListener('pointerdown', (e) => this.startCharging(e));
    }
    window.addEventListener('pointerup', (e) => this.releaseAndSpin(e));
    window.addEventListener('pointercancel', () => {
      this.isCharging = false;
      document.getElementById('roulette-power-bar')?.style.setProperty('width', '0%');
      const lbl = document.getElementById('roulette-power-label');
      if (lbl) lbl.textContent = '0%';
    });

    // Require intentional rim drag (>10px tangential arc) on touch before arming wheel spin so vertical scroll gestures don't spend Gold
    let dragStartAngle = null;
    let wheelDownX = 0;
    let wheelDownY = 0;
    let wheelArmed = false;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.isSpinning) return;
      const rect = this.canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      dragStartAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
      wheelDownX = e.clientX;
      wheelDownY = e.clientY;
      wheelArmed = (e.pointerType === 'mouse');
      if (wheelArmed) this.startCharging(e);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isSpinning || dragStartAngle === null) return;
      if (!wheelArmed) {
        const dx = Math.abs(e.clientX - wheelDownX);
        const dy = Math.abs(e.clientY - wheelDownY);
        if (dy > 14 && dy > dx * 1.4) {
          dragStartAngle = null;
          return;
        }
        if (dx + dy > 10) {
          wheelArmed = true;
          this.startCharging(e);
        } else {
          return;
        }
      }
      if (!this.isCharging) return;
      const rect = this.canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const curAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
      const delta = Math.abs(curAngle - dragStartAngle);
      this.chargePower = Math.min(1.0, Math.max(0.25, delta / 1.8));
    });

    window.addEventListener('pointerup', () => {
      dragStartAngle = null;
      wheelArmed = false;
    });
  }

  launchSpin(power) {
    const cost = getRouletteSpinCost();
    if (state.gold < cost) return;
    if (cost > 0) {
      state.gold -= cost;
      sfx.playCoinDing();
    }
    state.rouletteSpinsThisFloor++;
    updateRouletteButtonsUI();
    if (typeof renderBazaarStock === 'function') renderBazaarStock();
    updateHUD();

    const p = Math.max(0.25, Math.min(1.0, power));
    this.isSpinning = true;
    this.ballPhase = 'RIM_ORBIT';

    this._spinRng =
      typeof createLocalPrng === 'function' && typeof nextSeededUint32 === 'function'
        ? createLocalPrng(nextSeededUint32())
        : (typeof gameRandom === 'function' ? gameRandom : Math.random);
    this._simTimeMs = 0;
    this.lastDeflectorHitTime = -1000;

    // Rotor spins clockwise; silver ball is hurled counter-clockwise along the upper wooden rim
    this.wheelOmega = 0.045 + p * 0.045 + this._spinRng() * 0.015;
    this.ballAngle = this._spinRng() * Math.PI * 2;
    this.ballOmega = -(0.22 + p * 0.16 + this._spinRng() * 0.04);
    this.ballRadius = 136;
    this.ballRadialVel = 0;
    this.lastFretIndex = -1;

    triggerHaptic([25, 40, 20]);
    document.getElementById('roulette-result-title').textContent = 'Ball in Orbit...';
    document.getElementById('roulette-result-desc').textContent =
      'Watch the silver ball lose centripetal momentum, strike the brass deflectors, and bounce into a pocket!';
  }

  spawnSparks(x, y, color = '#fde047', count = 7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1.0,
        color
      });
    }
  }

  getWedgeIndexAtAngle(worldAngle) {
    let rel = (worldAngle - this.wheelAngle) % (Math.PI * 2);
    if (rel < 0) rel += Math.PI * 2;
    return Math.floor(rel / this.arc) % this.numWedges;
  }

  stepSparks(step60) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * step60;
      sp.y += sp.vy * step60;
      sp.life -= 0.06 * step60;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }

  updatePhysics(dt = null) {
    let clampedDt = 1 / 60;
    if (typeof dt === 'number' && Number.isFinite(dt) && dt > 0) {
      clampedDt = Math.min(0.05, Math.max(0.0005, dt));
      this._lastPhysicsMs = typeof performance !== 'undefined' ? performance.now() : 0;
    } else if (typeof performance !== 'undefined') {
      const nowMs = performance.now();
      if (this._lastPhysicsMs > 0 && nowMs > this._lastPhysicsMs) {
        clampedDt = Math.min(0.05, Math.max(0.0005, (nowMs - this._lastPhysicsMs) / 1000));
      }
      this._lastPhysicsMs = nowMs;
    }

    // Normalized 60Hz reference timestep (1.0 at 60 FPS, 0.5 at 120 FPS, 2.0 at 30 FPS)
    const step60 = clampedDt * 60;
    this._simTimeMs = (this._simTimeMs || 0) + clampedDt * 1000;
    this.stepSparks(step60);

    if (this.isCharging) {
      this.chargePower += 0.022 * this.chargeDir * step60;
      while (this.chargePower > 1.0 || this.chargePower < 0.15) {
        if (this.chargePower > 1.0) {
          this.chargePower = 1.0 - (this.chargePower - 1.0);
          this.chargeDir = -1;
        } else if (this.chargePower < 0.15) {
          this.chargePower = 0.15 + (0.15 - this.chargePower);
          this.chargeDir = 1;
        }
      }
      this.chargePower = Math.max(0.15, Math.min(1.0, this.chargePower));
      const pct = Math.round(this.chargePower * 100);
      document.getElementById('roulette-power-bar').style.width = `${pct}%`;
      document.getElementById('roulette-power-label').textContent = `${pct}%`;
    }

    if (!this.isSpinning) {
      this.wheelOmega = 0.006;
      this.wheelAngle = (this.wheelAngle + this.wheelOmega * step60) % (Math.PI * 2);
      if (this.ballPhase === 'SETTLED') {
        this.ballAngle = this.wheelAngle + (this.settledWedgeIndex + 0.5) * this.arc;
        this.ballRadius = 86;
      }
      return;
    }

    // Second-order trapezoidal angular integration for frame-rate invariance
    const prevWheelOmega = this.wheelOmega;
    this.wheelOmega = Math.max(0.006, prevWheelOmega * Math.pow(0.996, step60));
    this.wheelAngle = (this.wheelAngle + 0.5 * (prevWheelOmega + this.wheelOmega) * step60) % (Math.PI * 2);

    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;

    if (this.ballPhase === 'RIM_ORBIT') {
      const prevBallOmega = this.ballOmega;
      this.ballOmega = prevBallOmega * Math.pow(0.989, step60);
      this.ballAngle += 0.5 * (prevBallOmega + this.ballOmega) * step60;

      const speed = Math.abs(this.ballOmega);
      const tickProbPer60 = Math.min(0.95, speed * 1.4);
      const scaledTickProb = 1 - Math.pow(1 - tickProbPer60, step60);
      if (Math.random() < scaledTickProb) {
        sfx.playRouletteTick(speed * 1.2);
      }
      if (speed < 0.115) {
        this.ballPhase = 'DROP_DEFLECT';
        this.ballRadialVel = -0.55;
      }
    } else if (this.ballPhase === 'DROP_DEFLECT') {
      const prevBallOmega = this.ballOmega;
      this.ballOmega = prevBallOmega * Math.pow(0.985, step60);
      this.ballAngle += 0.5 * (prevBallOmega + this.ballOmega) * step60;

      const prevRadVel = this.ballRadialVel;
      this.ballRadialVel -= 0.048 * step60;
      this.ballRadius += 0.5 * (prevRadVel + this.ballRadialVel) * step60;

      if (this.ballRadius > 107 && this.ballRadius < 121) {
        const normBall = ((this.ballAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        for (let i = 0; i < this.deflectorAngles.length; i++) {
          const da = this.deflectorAngles[i];
          const diff = Math.abs(Math.atan2(Math.sin(normBall - da), Math.cos(normBall - da)));
          const now = this._simTimeMs || 0;
          const srng = this._spinRng || (typeof gameRandom === 'function' ? gameRandom : Math.random);
          if (diff < 0.11 && now - this.lastDeflectorHitTime > 90) {
            this.lastDeflectorHitTime = now;
            this.ballRadialVel = 0.65 + srng() * 0.5;
            this.ballOmega = -this.ballOmega * (0.55 + srng() * 0.35) + (srng() - 0.5) * 0.08;
            const bx = cx + Math.cos(this.ballAngle) * this.ballRadius;
            const by = cy + Math.sin(this.ballAngle) * this.ballRadius;
            this.spawnSparks(bx, by, '#fbbf24', 9);
            sfx.playFretPing();
            triggerHaptic(18);
            break;
          }
        }
      }

      if (this.ballRadius <= 96) {
        this.ballRadius = 96;
        this.ballPhase = 'POCKET_BOUNCE';
        this.ballRadialVel = Math.abs(this.ballRadialVel) * 0.45;
        sfx.playRouletteTick(0.9);
        triggerHaptic(25);
      }
    } else if (this.ballPhase === 'POCKET_BOUNCE') {
      const prevRelOmega = this.ballOmega - this.wheelOmega;
      const relOmega = prevRelOmega * Math.pow(0.945, step60);
      const avgOmega = this.wheelOmega + 0.5 * (prevRelOmega + relOmega);
      this.ballAngle += avgOmega * step60;
      this.ballOmega = this.wheelOmega + relOmega;

      const prevRadVel = this.ballRadialVel;
      this.ballRadialVel -= 0.09 * step60;
      this.ballRadius += 0.5 * (prevRadVel + this.ballRadialVel) * step60;
      if (this.ballRadius < 85) {
        this.ballRadius = 85;
        this.ballRadialVel = Math.abs(this.ballRadialVel) > 0.25 ? -this.ballRadialVel * 0.48 : 0;
      } else if (this.ballRadius > 98) {
        this.ballRadius = 98;
        this.ballRadialVel = -Math.abs(this.ballRadialVel) * 0.5;
      }

      const curWedge = this.getWedgeIndexAtAngle(this.ballAngle);
      if (this.lastFretIndex !== -1 && curWedge !== this.lastFretIndex) {
        const relSpd = Math.abs(relOmega);
        sfx.playRouletteTick(Math.min(1, relSpd * 8));
        triggerHaptic(12);

        const w = this.wedges[curWedge];
        document.getElementById('roulette-center-icon').textContent = w.icon;
        document.getElementById('roulette-center-label').textContent = w.name;

        const srng = this._spinRng || (typeof gameRandom === 'function' ? gameRandom : Math.random);
        if (relSpd > 0.018 && srng() < 0.45) {
          this.ballRadialVel = Math.max(this.ballRadialVel, 0.45);
          const bx = cx + Math.cos(this.ballAngle) * this.ballRadius;
          const by = cy + Math.sin(this.ballAngle) * this.ballRadius;
          this.spawnSparks(bx, by, '#fde047', 4);
        }
      }
      this.lastFretIndex = curWedge;

      const relAngle = ((this.ballAngle - this.wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const targetPocketCenter = (curWedge + 0.5) * this.arc;
      const angleErr = targetPocketCenter - relAngle;
      this.ballOmega += angleErr * 0.012 * step60;

      if (Math.abs(relOmega) < 0.0022 && Math.abs(angleErr) < 0.08 && Math.abs(this.ballRadialVel) < 0.08) {
        this.ballPhase = 'SETTLED';
        this.isSpinning = false;
        this.settledWedgeIndex = curWedge;
        document.getElementById('roulette-power-bar').style.width = '0%';
        document.getElementById('roulette-power-label').textContent = '0%';
        this.onWedgeResolved(this.wedges[curWedge]);
      }
    }
  }

  onWedgeResolved(wedge) {
    document.getElementById('roulette-center-icon').textContent = wedge.icon;
    document.getElementById('roulette-center-label').textContent = wedge.name;

    const box = document.getElementById('roulette-result-box');
    const titleEl = document.getElementById('roulette-result-title');
    const descEl = document.getElementById('roulette-result-desc');

    titleEl.textContent = `${wedge.icon} ${wedge.name}`;
    descEl.textContent = typeof getItemDesc === 'function' ? getItemDesc(wedge) : wedge.desc;

    if (wedge.isCurse) {
      box.className = 'w-full px-3 py-2.5 rounded-2xl bg-rose-950/70 border border-rose-500/60 text-center space-y-0.5';
      titleEl.className = 'font-display font-bold text-xs text-rose-300';
      sfx.playCurseBuzzer();
      triggerHaptic([60, 50, 90]);
    } else {
      box.className = 'w-full px-3 py-2.5 rounded-2xl bg-emerald-950/70 border border-emerald-400/60 text-center space-y-0.5';
      titleEl.className = 'font-display font-bold text-xs text-amber-300';
      sfx.playResultChime(true);
      triggerHaptic([30, 40, 60]);
    }

    switch (wedge.id) {
      case 'jackpot_hoard': {
        const maxTier = typeof getMaxAllowedShopTier === 'function' ? getMaxAllowedShopTier() : 1;
        const jackpotGold = maxTier >= 4 ? 15 : 12;
        const tierPrizeMap = {
          1: 'loaded_die',
          2: 'jalapeno_bomb',
          3: 'parasite_egg',
          4: 'quicksilver_glob',
          5: 'midas_eye'
        };
        const prizeReserveId = tierPrizeMap[Math.min(5, Math.max(1, maxTier))] || 'loaded_die';
        const prizeTok = (typeof RESERVE_CATALOG !== 'undefined' && RESERVE_CATALOG[prizeReserveId])
          ? RESERVE_CATALOG[prizeReserveId]
          : { name: 'Prize Reserve Token', icon: '👑' };
        state.gold += jackpotGold;
        state.reservePouchUnlocked = true;
        state.reservePouch.push(prizeReserveId);
        showToast(`👑 JACKPOT! +$${jackpotGold} Gold & +1 ${prizeTok.name}!`, '👑');
        break;
      }

      case 'relic_vault': {
        const maxTier = typeof getMaxAllowedShopTier === 'function' ? getMaxAllowedShopTier() : 1;
        const unowned = Object.keys(GAMBIT_CATALOG).filter(
          (id) => !state.gambits.includes(id) && getExplicitItemTier(GAMBIT_CATALOG[id], 1) <= maxTier
        );
        if (unowned.length > 0 && state.gambits.length < state.maxGambitSlots) {
          const gId = unowned[Math.floor((typeof gameRandom === 'function' ? gameRandom() : Math.random()) * unowned.length)];
          state.gambits.push(gId);
          showToast(`🏺 Relic Vault unlocked ${GAMBIT_CATALOG[gId].name}!`, GAMBIT_CATALOG[gId].icon);
        } else {
          state.gold += 10;
          showToast('🏺 Relic slots full—awarded +$10 Gold!', '🪙');
        }
        break;
      }

      case 'arcane_surge':
        state.nextFloorModifiers.bonusMana += 1;
        state.reservePouchUnlocked = true;
        state.reservePouch.push('jalapeno_bomb');
        showToast('⚡ Arcane Surge! +1 Starting Mana next floor & +1 Jalapeño Bomb!', '🌶️');
        break;

      case 'gilded_blessing':
        state.nextFloorModifiers.bonusEnchantSlots += 3;
        showToast('✨ Gilded Blessing! +3 Enchanted Board Slots next floor!', '✨');
        break;

      case 'tectonic_reinforce':
        state.nextFloorModifiers.bonusStability += 4;
        showToast('🛡️ Tectonic Shield! +4 Seismic Stability next floor!', '🌋');
        break;

      case 'pickpocket_gremlin': {
        if (state.gold >= 6) {
          const lost = Math.ceil(state.gold * 0.5);
          state.gold = Math.max(0, state.gold - lost);
          showToast(`👺 Pickpocket Gremlin stole $${lost} Gold!`, '👺');
        } else {
          state.nextFloorModifiers.gremlinBountyTax = Math.min(
            0.75,
            (state.nextFloorModifiers.gremlinBountyTax || 0) + 0.5
          );
          showToast(
            `👺 Pouch under $6! Pickpocket Gremlin slapped a 50% Bounty Lien on next floor's clear reward!`,
            '👺'
          );
        }
        break;
      }

      case 'cave_in_hazard':
        state.nextFloorModifiers.caveInStones += 3;
        state.nextFloorModifiers.bonusStability -= 2;
        showToast('☄️ Cave-In Hazard! 3 Stones & -2 Stability next floor!', '🪨');
        break;

      case 'hex_of_abyss': {
        state.nextFloorModifiers.bonusMana -= 1;
        addCardToStockpile('dead_weight');
        const totalCurses = countCardCopiesInInventory('dead_weight');
        showToast(
          `💀 Hex of the Abyss! Added Dead Weight Stone (${totalCurses} in deck) & -1 Mana next floor!`,
          '💀'
        );
        break;
      }

      case 'ai_headstart':
        state.nextFloorModifiers.aiHeadstartTokens += 2;
        showToast('🤖 AI Headstart! Boss drops 2 tokens on Turn 1 next floor!', '🤖');
        break;
    }

    document.getElementById('roulette-bazaar-summary').innerHTML =
      `Last Spin: <strong class="${wedge.isCurse ? 'text-rose-300' : 'text-amber-300'}">${wedge.icon} ${wedge.name}</strong>`;

    updateRouletteButtonsUI();
    if (typeof renderBazaarStock === 'function') renderBazaarStock();
    updateHUD();
    if (typeof runPersistence !== 'undefined' && runPersistence && typeof runPersistence.saveRun === 'function') {
      runPersistence.saveRun();
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    // 1. Outer Carved Mahogany/Obsidian Bowl Rim
    const outerGrad = ctx.createRadialGradient(cx, cy, 118, cx, cy, 158);
    outerGrad.addColorStop(0, '#1c1412');
    outerGrad.addColorStop(0.55, '#432012');
    outerGrad.addColorStop(0.88, '#29130b');
    outerGrad.addColorStop(1, '#120d0e');
    ctx.beginPath();
    ctx.arc(cx, cy, 156, 0, Math.PI * 2);
    ctx.fillStyle = outerGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#b45309';
    ctx.stroke();

    // Ball Track Groove Ring
    ctx.beginPath();
    ctx.arc(cx, cy, 136, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.lineWidth = 8;
    ctx.stroke();

    // 2. Stationary Brass Diamond Deflectors on Sloped Apron (Radius 114)
    this.deflectorAngles.forEach((a) => {
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });

    // 3. Spinning Inner Rotor (Pockets, Fret Dividers, Icons)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.wheelAngle);

    for (let i = 0; i < this.numWedges; i++) {
      const wedge = this.wedges[i];
      const a0 = i * this.arc;
      const a1 = a0 + this.arc;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 102, a0, a1);
      ctx.closePath();
      ctx.fillStyle = wedge.color;
      ctx.fill();

      if (this.ballPhase === 'SETTLED' && this.settledWedgeIndex === i && !this.isSpinning) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, 96, a0 + 0.04, a1 - 0.04);
      ctx.arc(0, 0, 74, a1 - 0.04, a0 + 0.04, true);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.fill();
      ctx.strokeStyle = wedge.accent;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * 48, Math.sin(a0) * 48);
      ctx.lineTo(Math.cos(a0) * 102, Math.sin(a0) * 102);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(Math.cos(a0) * 98, Math.sin(a0) * 98, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();

      const mid = a0 + this.arc / 2;
      ctx.save();
      ctx.translate(Math.cos(mid) * 63, Math.sin(mid) * 63);
      ctx.rotate(mid + Math.PI / 2);
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wedge.icon, 0, -3);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();

    // 4. Render Sparks (kinematics & lifetime stepped with dt in updatePhysics)
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      if (sp.life <= 0) continue;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2 * sp.life, 0, Math.PI * 2);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = sp.life;
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    // 5. Render the Physics Silver/Ivory Roulette Ball
    const bx = cx + Math.cos(this.ballAngle) * this.ballRadius;
    const by = cy + Math.sin(this.ballAngle) * this.ballRadius;

    ctx.beginPath();
    ctx.arc(bx + 2, by + 3, 7.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    const ballGrad = ctx.createRadialGradient(bx - 2.5, by - 2.5, 1, bx, by, 7.5);
    ballGrad.addColorStop(0, '#ffffff');
    ballGrad.addColorStop(0.55, '#e2e8f0');
    ballGrad.addColorStop(1, '#64748b');
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fillStyle = ballGrad;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
  }
}

const rouletteSim = new SubterraneanRouletteSimulator();
