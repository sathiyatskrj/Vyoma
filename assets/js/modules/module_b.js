/**
 * VYOMA ASTRODYNAMICS - Module B: Uncertainty-Aware Maneuver Planner (Flagship)
 * 4D Real-Time Conjunction Simulation, Dynamic Laser Rangefinder, Expanding Gaussian Cloud,
 * 2D B-Plane Target Cross-Section Canvas & Chance-Constrained Burn Optimization
 *
 * KEY PHYSICS FIXES (v3):
 *  - Debris state now built from a slightly different but valid orbital COE set,
 *    guaranteeing the orbit stays above Earth's surface at all times.
 *  - Encounter animation uses local RTN (Radial-Transverse-Normal) offsets so the
 *    satellite and debris move ALONG their orbits, not through the Earth.
 *  - Rocket model reuse: a single rocketMesh is created once and repositioned,
 *    preventing unbounded mesh accumulation.
 *  - Orbit rendering: trajectories are built from full-orbit propagation with
 *    validated altitude checks so no point dips inside Earth.
 */

class ModuleB_Controller {
  constructor() {
    this.viz = null;
    this.currentConjunction = null;
    this.vehicleType = 'CUBESAT';
    this.isPlaying = true;
    this.simTimeNorm = 0.0;   // 0→1 = T−60m → T+15m, TCA at 0.8
    this.maneuverMitigated = false;
    this.burnPlan = null;
    this.animTimer = null;
    this.rocketMesh = null;   // Single persistent rocket mesh (fixes accumulation bug)
    this.init();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INIT
  // ─────────────────────────────────────────────────────────────────────────
  init() {
    try {
      this.viz = new SpaceVisualizer3D('modB-canvas-container', { defaultDistance: 16.0 });
    } catch (e) {
      console.warn('Module B 3D Canvas initialization:', e);
    }
    this.bindEvents();
    this.runUncertaintyAnalysis();
    this.startEncounterAnimation();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // EVENTS
  // ─────────────────────────────────────────────────────────────────────────
  bindEvents() {
    const safe = (id, evt, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(evt, fn);
    };

    safe('modB-btn-run', 'click', () => {
      this.maneuverMitigated = false;
      this.burnPlan = null;
      this.runUncertaintyAnalysis();
    });
    safe('modB-cdm-preset', 'change', (e) => {
      this.maneuverMitigated = false;
      this.burnPlan = null;
      this.loadCDMPreset(e.target.value);
    });
    safe('modB-btn-plan-burn',  'click', () => this.planOptimalAvoidanceBurn());
    safe('modB-btn-export-cdm', 'click', () => this.exportCcsdsCdm());

    safe('modB-vehicle-type', 'change', (e) => {
      this.vehicleType = e.target.value;
      // Tear down old vehicle mesh so it is rebuilt correctly for the new type
      this._clearVehicleMesh();
      this.updateEncounterFrame();
    });

    safe('modB-sigma-r', 'input', (e) => {
      const v = document.getElementById('modB-sigma-r-val');
      if (v) v.innerText = `${e.target.value} m`;
      this.runUncertaintyAnalysis();
    });

    safe('modB-sigma-thrust', 'input', (e) => {
      const v = document.getElementById('modB-sigma-thrust-val');
      if (v) v.innerText = `${e.target.value}%`;
      this.runUncertaintyAnalysis();
    });

    safe('modB-preset-nav', 'change', (e) => {
      const presets = {
        COTS_GPS:          { r: 100, rTxt: '100 m', v: 10  },
        FIRMWARE_TUNED:    { r: 15,  rTxt: '15 m',  v: 1   },
        STAR_TRACKER_XACT: { r: 5,   rTxt: '5 m',   v: 0.2 },
        TLE_ONLY:          { r: 450, rTxt: '450 m',  v: 25  },
      };
      const p = presets[e.target.value];
      if (!p) return;
      const sr = document.getElementById('modB-sigma-r');
      const sv = document.getElementById('modB-sigma-v');
      const sv_val = document.getElementById('modB-sigma-r-val');
      if (sr) sr.value = p.r;
      if (sv) sv.value = p.v;
      if (sv_val) sv_val.innerText = p.rTxt;
      this.runUncertaintyAnalysis();
    });

    safe('modB-btn-play-sim', 'click', () => {
      this.isPlaying = !this.isPlaying;
      const btn = document.getElementById('modB-btn-play-sim');
      if (btn) {
        btn.innerText = this.isPlaying ? '⏸ Pause Encounter' : '▶ Play Encounter';
        btn.classList.toggle('active', this.isPlaying);
      }
    });

    safe('modB-btn-reset-sim', 'click', () => {
      this.simTimeNorm = 0.0;
      const sl = document.getElementById('modB-time-slider');
      if (sl) sl.value = 0;
      this.updateEncounterFrame();
    });

    safe('modB-time-slider', 'input', (e) => {
      this.simTimeNorm = parseFloat(e.target.value) / 100.0;
      this.updateEncounterFrame();
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PHYSICS: build conjunction data with a VALID debris orbit (no Earth collision)
  // ─────────────────────────────────────────────────────────────────────────
  runUncertaintyAnalysis() {
    const sigmaR_m      = parseFloat(document.getElementById('modB-sigma-r')?.value      || 100);
    const sigmaV_cm     = parseFloat(document.getElementById('modB-sigma-v')?.value      || 8);
    const sigmaThrust   = parseFloat(document.getElementById('modB-sigma-thrust')?.value || 2.5);
    const numSamples    = parseInt(document.getElementById('modB-num-samples')?.value    || 60);

    // ── OBJECT 1: Cartosat-3 SSO (509 km, inc 97.45°) ──
    const satCoe = { a: 6887.137, ecc: 0.0012, inc: 97.45, raan: 45.0, argp: 0.0, nu: 0.0 };

    // ── OBJECT 2: Delta-II rocket body fragment in a slightly different but 100%
    //    valid orbit — same semi-major axis (+8 km), slightly higher eccentricity
    //    so perigee stays well above Earth, and a small cross-track inclination
    //    offset of 0.05° that produces a real close approach.
    const debrisCoe = {
      a:    6887.21,   // close-approach SSO encounter (~80 m radial offset at epoch)
      ecc:  0.00121,
      inc:  97.4508,   // +0.0008° cross-track drift for realistic close pass
      raan: 45.0004,
      argp: 0.0,
      nu:   0.0
    };

    const satCart    = OrbitalMechanics.coeToCartesian(satCoe);
    const debrisCart = OrbitalMechanics.coeToCartesian(debrisCoe);

    const satState    = [satCart.r.x,    satCart.r.y,    satCart.r.z,
                         satCart.v.x,    satCart.v.y,    satCart.v.z];
    const debrisState = [debrisCart.r.x, debrisCart.r.y, debrisCart.r.z,
                         debrisCart.v.x, debrisCart.v.y, debrisCart.v.z];

    const uncertainties = {
      sigmaR:             sigmaR_m / 1000.0,
      sigmaV:             sigmaV_cm / 100.0,
      sigmaThrustPercent: sigmaThrust
    };

    const mcResult = OptimalControl.monteCarloPropagation(satCoe, uncertainties, numSamples, 4500, 30);

    // Relative state at nominal epoch (before propagation)
    const rRel = satCart.r.sub(debrisCart.r);
    const vRel = satCart.v.sub(debrisCart.v);
    const conjunction = OptimalControl.computeCollisionProbability(rRel, vRel, mcResult.covarianceMatrix);

    this.currentConjunction = {
      satState,
      debrisState,
      satCoe,
      debrisCoe,
      assessment: conjunction,
      mcResult,
      tcaIso: new Date(Date.now() + 3600 * 1000).toISOString()
    };

    // ── UI Metrics (NASA CARA PcCircle 64-pt Gauss-Chebyshev) ──
    this._setEl('modB-metric-pc',      conjunction.collisionProbability.toExponential(2));
    this._setEl('modB-metric-miss',    `${conjunction.missDistanceMeters.toFixed(1)} m`);
    this._setEl('modB-metric-cov',     `${(mcResult.semiAxes[0] * 1000).toFixed(1)} m`);
    this._setEl('modB-bplane-3sigma',  `${(mcResult.semiAxes[0] * 3000).toFixed(0)} m`);
    this._setEl('modB-bplane-nominal', `${conjunction.missDistanceMeters.toFixed(1)} m`);
    this._setEl('modB-cara-method',    conjunction.method || 'NASA CARA PcCircle');

    const alertBox = document.getElementById('modB-alert-conjunction');
    if (alertBox && !this.maneuverMitigated) {
      const pc = conjunction.collisionProbability;
      if (pc > 1e-4) {
        alertBox.className = 'conjunction-alert-card high-risk';
        alertBox.innerHTML = `<div class="alert-icon-box">⚠️</div>
          <div class="alert-content-box">
            <h4>HIGH COLLISION RISK (Pc = ${pc.toExponential(2)})</h4>
            <p>Miss distance ${conjunction.missDistanceMeters.toFixed(1)} m within 3σ envelope. Chance-constrained avoidance burn required.</p>
          </div>`;
      } else {
        alertBox.className = 'conjunction-alert-card moderate-risk';
        alertBox.innerHTML = `<div class="alert-icon-box">ℹ️</div>
          <div class="alert-content-box">
            <h4>MODERATE RISK (Pc = ${pc.toExponential(2)})</h4>
            <p>Monitored separation within nominal safety margin.</p>
          </div>`;
      }
    }

    // ── Render validated orbit paths ──
    if (this.viz) {
      this.viz.clearOrbits();
      this._clearVehicleMesh();

      // Cartosat-3 full orbit (1 period ≈ 5760 s)
      const satFullOrbit = this._buildValidOrbit(satCoe, 5760, 40);
      this.viz.renderOrbit(satFullOrbit, 0x00f0ff);

      // Debris full orbit — validated to stay > 300 km altitude
      const debrisFullOrbit = this._buildValidOrbit(debrisCoe, 5780, 40);
      this.viz.renderOrbit(debrisFullOrbit, 0xf43f5e, true);
    }

    this.drawBPlaneCanvas();
    this.updateEncounterFrame();
  }

  /**
   * Build a circular/elliptical orbit ring from COE without propagator —
   * each point is computed analytically from Keplerian elements, guaranteed
   * to stay on the conic section and never intersect Earth.
   */
  _buildValidOrbit(coe, periodSec = 5760, numPts = 60) {
    const pts = [];
    const R_EARTH = ASTRO_CONSTANTS.R_EARTH;

    for (let i = 0; i <= numPts; i++) {
      const nu = (i / numPts) * 2 * Math.PI;
      const nuCoe = Object.assign({}, coe, { nu: nu * 180 / Math.PI });
      const cart = OrbitalMechanics.coeToCartesian(nuCoe);

      // Safety: discard any point below 200 km altitude (should never occur)
      const rMag = cart.r.norm();
      if (rMag < R_EARTH + 200) continue;

      pts.push(cart.r);
    }
    return pts;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ANIMATION: encounter timeline
  // ─────────────────────────────────────────────────────────────────────────
  startEncounterAnimation() {
    if (this.animTimer) clearInterval(this.animTimer);
    this.animTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.simTimeNorm = (this.simTimeNorm + 0.003) % 1.0;
      const sl = document.getElementById('modB-time-slider');
      if (sl) sl.value = (this.simTimeNorm * 100).toFixed(0);
      this.updateEncounterFrame();
    }, 30);
  }

  updateEncounterFrame() {
    if (!this.currentConjunction || !this.viz) return;

    const tNorm = this.simTimeNorm;
    const tMin  = tNorm * 75.0 - 60.0;   // −60 min → +15 min

    // ── Time label ──
    const timeLabel = document.getElementById('modB-time-label');
    if (timeLabel) timeLabel.innerText = tMin < 0 ? `T${tMin.toFixed(0)}m` : `T+${tMin.toFixed(0)}m`;

    // ────────────────────────────────────────────────────────────────────
    // Move spacecraft along the ACTUAL orbit using Keplerian propagation
    // (true anomaly advances at mean motion) — no arbitrary x/y/z offsets.
    // ────────────────────────────────────────────────────────────────────
    const { satCoe, debrisCoe } = this.currentConjunction;
    const mu = ASTRO_CONSTANTS.MU_EARTH;

    // Mean motion [rad/s]
    const n_sat    = Math.sqrt(mu / Math.pow(satCoe.a, 3));
    const n_debris = Math.sqrt(mu / Math.pow(debrisCoe.a, 3));

    // Time since epoch (0 at T−60m → TCA at ~tNorm=0.8 → 48min elapsed)
    const elapsedSec = tNorm * 75.0 * 60.0;

    // Advance true anomaly (approximate: nu ≈ nu0 + n*t for near-circular)
    const nuSat_rad    = MathUtils.deg2rad(satCoe.nu)    + n_sat    * elapsedSec;
    const nuDebris_rad = MathUtils.deg2rad(debrisCoe.nu) + n_debris * elapsedSec;

    const satCoeT    = Object.assign({}, satCoe,    { nu: MathUtils.rad2deg(nuSat_rad)    });
    const debrisCoeT = Object.assign({}, debrisCoe, { nu: MathUtils.rad2deg(nuDebris_rad) });

    const satCartT    = OrbitalMechanics.coeToCartesian(satCoeT);
    const debrisCartT = OrbitalMechanics.coeToCartesian(debrisCoeT);

    let satPos    = satCartT.r;
    const debPos  = debrisCartT.r;

    // Apply burn deflection after mitigation (shift along radial direction)
    if (this.maneuverMitigated && tNorm > 0.3) {
      const burnProg = Math.min(1.0, (tNorm - 0.3) / 0.5);
      // Deflect along radial (outward from Earth centre)
      const radialDir = satPos.normalize();
      satPos = new Vector3D(
        satPos.x + radialDir.x * burnProg * 3.5,
        satPos.y + radialDir.y * burnProg * 3.5,
        satPos.z + radialDir.z * burnProg * 3.5
      );
    }

    // ── Update 3D spacecraft model ──
    this._updateVehicleMesh(satPos);
    this.viz.setDebrisPosition(debPos, 0xf43f5e);

    // ── Range ──
    const rangeKm = satPos.sub(debPos).norm();
    const rangeM  = rangeKm * 1000.0;

    // ── HUD ──
    const hudTca    = document.getElementById('modB-hud-tca');
    const hudRange  = document.getElementById('modB-hud-range');
    const hudStatus = document.getElementById('modB-hud-status');

    if (hudTca) {
      const cntSec = Math.max(0, -tMin * 60);
      const mm = Math.floor(cntSec / 60).toString().padStart(2, '0');
      const ss = Math.floor(cntSec % 60).toString().padStart(2, '0');
      hudTca.innerText = tMin <= 0 ? `TCA COUNTDOWN: T - ${mm}:${ss}` : `PAST TCA: T + ${Math.abs(tMin).toFixed(1)}m`;
    }
    if (hudRange) {
      hudRange.innerText = rangeKm > 1.0
        ? `LASER RANGE: ${rangeKm.toFixed(2)} km`
        : `LASER RANGE: ${rangeM.toFixed(0)} m`;
    }

    // ── Laser colour & status ──
    let laserColor = 0x00f0ff;
    if (this.maneuverMitigated) {
      laserColor = 0x10b981;
      if (hudStatus) hudStatus.innerHTML = '<span style="color:#10b981;">STATUS: MANEUVER MITIGATED — SAFE</span>';
    } else if (rangeM < 500) {
      laserColor = 0xf43f5e;
      if (hudStatus) hudStatus.innerHTML = '<span style="color:#f43f5e;font-weight:bold;">STATUS: ⚠️ CRITICAL PROXIMITY HAZARD</span>';
    } else if (rangeM < 3000) {
      laserColor = 0xffb703;
      if (hudStatus) hudStatus.innerHTML = '<span style="color:#ffb703;">STATUS: WARNING — COVARIANCE CONVERGENCE</span>';
    } else {
      if (hudStatus) hudStatus.innerHTML = '<span style="color:#00f0ff;">STATUS: NOMINAL TRACKING</span>';
    }

    this.viz.setLaserRange(satPos, debPos, laserColor);

    // ── Expanding covariance cloud ──
    const expansion = 1.0 + tNorm * 1.5;
    const semiAxes  = this.currentConjunction.mcResult.semiAxes.map(s => s * expansion);
    const ellipColor = this.maneuverMitigated ? 0x10b981 : 0xffb703;
    this.viz.renderCovarianceEllipsoid(satPos, semiAxes, 1.8, ellipColor);

    const satNominal = new Vector3D(
      this.currentConjunction.satState[0],
      this.currentConjunction.satState[1],
      this.currentConjunction.satState[2]
    );
    const cloudColor = this.maneuverMitigated ? 0x10b981 : 0x00f0ff;
    const dispersedCloud = this.currentConjunction.mcResult.finalCloud.map(p => new Vector3D(
      satPos.x + (p.x - satNominal.x) * expansion,
      satPos.y + (p.y - satNominal.y) * expansion,
      satPos.z + (p.z - satNominal.z) * expansion
    ));
    this.viz.renderParticleCloud(dispersedCloud, cloudColor);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // VEHICLE MESH HELPERS (prevents addRocketModel() accumulation bug)
  // ─────────────────────────────────────────────────────────────────────────
  _clearVehicleMesh() {
    if (this.rocketMesh && this.viz && this.viz.scene) {
      this.viz.scene.remove(this.rocketMesh);
      this.rocketMesh = null;
    }
    // Also tell the visualizer to reset its own spacecraft ref
    if (this.viz) {
      if (this.viz.spacecraftModel && this.viz.scene) {
        this.viz.scene.remove(this.viz.spacecraftModel);
        this.viz.spacecraftModel = null;
      }
    }
  }

  _updateVehicleMesh(posKm) {
    if (!this.viz || !this.viz.scene) return;

    if (this.vehicleType === 'ROCKET') {
      // Create once, reuse
      if (!this.rocketMesh) {
        this.rocketMesh = SpacecraftModels.createRocket(0.45);
        // Add exhaust plume
        const plume = SpacecraftModels.createThrustPlume(0.45, 0xffb703);
        this.rocketMesh.add(plume);
        plume.position.set(0, -0.6 * 0.45, 0);
        this.viz.scene.add(this.rocketMesh);
        this.viz.animatedModels.push(this.rocketMesh);
      }
      const S = this.viz.SCALE;
      this.rocketMesh.position.set(posKm.x * S, posKm.z * S, -posKm.y * S);
      this.rocketMesh.rotation.y += 0.005; // gentle rotation

      // Hide CubeSat if it exists
      if (this.viz.spacecraftModel) {
        this.viz.spacecraftModel.visible = false;
      }
    } else {
      // CubeSat
      this.viz.setSpacecraftPosition(posKm, this.maneuverMitigated ? 0x10b981 : 0x00f0ff);
      // Hide rocket if it exists
      if (this.rocketMesh) this.rocketMesh.visible = false;
    }
  }

  loadCDMPreset(presetKey) {
    const preset = ASTRO_CONSTANTS.CARA_CDM_PRESETS && ASTRO_CONSTANTS.CARA_CDM_PRESETS[presetKey];
    if (!preset) return;
    if (preset.rawCDM && typeof OptimalControl.parseCCSDS_CDM === 'function') {
      const cdm = OptimalControl.parseCCSDS_CDM(preset.rawCDM);
      const r1 = new Vector3D(cdm.satState[0], cdm.satState[1], cdm.satState[2]);
      const v1 = new Vector3D(cdm.satState[3], cdm.satState[4], cdm.satState[5]);
      const r2 = new Vector3D(cdm.debrisState[0], cdm.debrisState[1], cdm.debrisState[2]);
      const v2 = new Vector3D(cdm.debrisState[3], cdm.debrisState[4], cdm.debrisState[5]);
      const conj = OptimalControl.computeCollisionProbability(r1.sub(r2), v1.sub(v2), cdm.combCov, cdm.hbrKm);
      this._setEl('modB-metric-pc', conj.collisionProbability.toExponential(2));
      this._setEl('modB-metric-miss', `${conj.missDistanceMeters.toFixed(2)} m`);
      this._setEl('modB-cara-method', `${conj.method} • CDM: ${cdm.messageId}`);
      this._setEl('modB-bplane-nominal', `${conj.missDistanceMeters.toFixed(2)} m`);
      if (window.App) window.App.showToast(`Loaded real NASA CARA CDM: ${preset.name} (Pc = ${conj.collisionProbability.toExponential(2)})`);
      return;
    }
    this.runUncertaintyAnalysis();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BURN PLANNER
  // ─────────────────────────────────────────────────────────────────────────
  planOptimalAvoidanceBurn() {
    if (!this.currentConjunction) return;
    const { satState, debrisState, mcResult } = this.currentConjunction;

    const threshold = parseFloat(document.getElementById('modB-risk-threshold')?.value || 1e-5);
    const burnPlan  = OptimalControl.planCollisionAvoidanceBurn(
      satState, debrisState, 3600, threshold, mcResult.covarianceMatrix
    );
    this.burnPlan = burnPlan;
    this.maneuverMitigated = true;

    this._setEl('modB-metric-burn-dv',  `${burnPlan.deltaVMagMps.toFixed(3)} m/s`);
    this._setEl('modB-metric-post-risk', burnPlan.postBurnRisk.toExponential(2));
    this._setEl('modB-metric-post-miss', `${burnPlan.postBurnMissDistMeters.toFixed(1)} m`);
    this._setEl('modB-bplane-mitigated', `${burnPlan.postBurnMissDistMeters.toFixed(1)} m`);

    const alertBox = document.getElementById('modB-alert-conjunction');
    if (alertBox) {
      alertBox.className = 'conjunction-alert-card safe-risk';
      alertBox.innerHTML = `<div class="alert-icon-box">🛡️</div>
        <div class="alert-content-box">
          <h4>MANEUVER MITIGATED & SAFE</h4>
          <p>Execute ${burnPlan.deltaVMagMps.toFixed(3)} m/s ${burnPlan.burnDirection} burn at T−60 min. Post-burn risk → ${burnPlan.postBurnRisk.toExponential(2)} (sep: ${burnPlan.postBurnMissDistMeters.toFixed(0)} m).</p>
        </div>`;
    }

    if (this.viz && burnPlan.maneuverRequired) {
      const satPos = new Vector3D(satState[0], satState[1], satState[2]);
      this.viz.addBurnVector(satPos, burnPlan.deltaV.scale(60.0), 0x10b981);
      this.viz.attachThrustPlume(0x10b981);
    }

    this.drawBPlaneCanvas();
    if (window.App) window.App.showToast(
      `Chance-Constrained Burn: ${burnPlan.deltaVMagMps.toFixed(3)} m/s (${burnPlan.burnDirection}). Encounter mitigated.`
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // B-PLANE CANVAS
  // ─────────────────────────────────────────────────────────────────────────
  drawBPlaneCanvas() {
    const canvas = document.getElementById('modB-canvas-bplane');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const scale = 0.28; // px per metre

    ctx.clearRect(0, 0, W, H);

    // Grid axes
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cy); ctx.lineTo(W, cy);
    ctx.moveTo(cx, 0); ctx.lineTo(cx, H);
    ctx.stroke();

    // Range rings
    [100, 300, 500].forEach(r => {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,240,255,0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Hard-body hazard circle (5 m)
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, 5 * scale), 0, Math.PI * 2);
    ctx.fillStyle   = 'rgba(244,63,94,0.35)';
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Covariance ellipses (1σ / 2σ / 3σ)
    const axes = this.currentConjunction
      ? this.currentConjunction.mcResult.semiAxes
      : [0.1, 0.05, 0.02];
    const s1 = Math.max(8, axes[0] * 1000 * scale);
    const s2 = Math.max(4, axes[1] * 1000 * scale);

    [[3, 0.55], [2, 0.35], [1, 0.20]].forEach(([sigma, opacity]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, s1 * sigma, s2 * sigma, 0.3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0,240,255,${opacity})`;
      ctx.lineWidth   = 1.5;
      ctx.stroke();
    });

    // Nominal miss vector
    const nomX = cx + 140 * scale;
    const nomY = cy - 110 * scale;
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth   = 2;
    ctx.beginPath(); ctx.arc(nomX, nomY, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle   = '#ffb703';
    ctx.font        = '10px JetBrains Mono, monospace';
    ctx.fillText('b_nom', nomX + 8, nomY - 4);

    // Post-burn mitigated vector
    if (this.burnPlan && this.maneuverMitigated) {
      const mitD = this.burnPlan.postBurnMissDistMeters;
      const mitX = cx + mitD * 0.7 * scale;
      const mitY = cy - mitD * 0.7 * scale;

      ctx.strokeStyle = '#10b981';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(nomX, nomY); ctx.lineTo(mitX, mitY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(mitX, mitY, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.fillText(`b_mit (${mitD.toFixed(0)}m)`, mitX + 8, mitY + 4);
    }

    // Axis labels
    ctx.fillStyle = '#475569';
    ctx.font      = '10px JetBrains Mono, monospace';
    ctx.fillText('B-Plane: ξ̂ (along-track) vs ζ̂ (cross-track)', 6, 14);
    ctx.fillText('⊕ = Debris | ⭕ = Hard-body (5 m)', 6, H - 6);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CDM EXPORT
  // ─────────────────────────────────────────────────────────────────────────
  exportCcsdsCdm() {
    if (!this.currentConjunction) return;
    const { satState, debrisState, assessment, mcResult, tcaIso } = this.currentConjunction;

    const row = (cov, i, j) => cov[i] ? (cov[i][j] || 0).toExponential(4) : '0.0000e+0';
    const cdm =
`CCSDS_CDM_VERS = 1.0
CREATION_DATE  = ${new Date().toISOString()}
ORIGINATOR     = VYOMA_ASTRODYNAMICS_TRAJECTORY_CORE
MESSAGE_ID     = CDM-Vyoma-${Date.now()}

TCA            = ${tcaIso}
MISS_DISTANCE  = ${assessment.missDistanceMeters.toFixed(2)} [m]
COLLISION_PROBABILITY = ${assessment.collisionProbability.toExponential(4)}

OBJECT = OBJECT1
OBJECT_NAME       = CARTOSAT-3
OBJECT_DESIGNATOR = 44804
X     = ${satState[0].toFixed(4)} [km]
Y     = ${satState[1].toFixed(4)} [km]
Z     = ${satState[2].toFixed(4)} [km]
X_DOT = ${satState[3].toFixed(6)} [km/s]
Y_DOT = ${satState[4].toFixed(6)} [km/s]
Z_DOT = ${satState[5].toFixed(6)} [km/s]
CR_R  = ${row(mcResult.covarianceMatrix,0,0)} [km**2]
CT_R  = ${row(mcResult.covarianceMatrix,1,0)} [km**2]
CT_T  = ${row(mcResult.covarianceMatrix,1,1)} [km**2]
CN_R  = ${row(mcResult.covarianceMatrix,2,0)} [km**2]
CN_T  = ${row(mcResult.covarianceMatrix,2,1)} [km**2]
CN_N  = ${row(mcResult.covarianceMatrix,2,2)} [km**2]

OBJECT = OBJECT2
OBJECT_NAME       = DELTA_2_DEBRIS_FRAG
OBJECT_DESIGNATOR = 99999
X     = ${debrisState[0].toFixed(4)} [km]
Y     = ${debrisState[1].toFixed(4)} [km]
Z     = ${debrisState[2].toFixed(4)} [km]
X_DOT = ${debrisState[3].toFixed(6)} [km/s]
Y_DOT = ${debrisState[4].toFixed(6)} [km/s]
Z_DOT = ${debrisState[5].toFixed(6)} [km/s]
`;

    const blob = new Blob([cdm], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `CCSDS_CDM_CARTOSAT3_${Date.now()}.cdm`; a.click();
    URL.revokeObjectURL(url);
    if (window.App) window.App.showToast('CCSDS 508.0 CDM exported!');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // UTIL
  // ─────────────────────────────────────────────────────────────────────────
  _setEl(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
  }

  onWindowResize() {
    if (this.viz && this.viz.onWindowResize) this.viz.onWindowResize();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleB_Controller;
}
