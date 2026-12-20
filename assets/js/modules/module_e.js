/**
 * VYOMA Astrodynamics - Module E: Low-Thrust / Electric Propulsion Trajectory Optimizer
 * 3D Continuous Multi-Revolution Spiral Trajectory, Directional Thrust Vectors, Firing Electric Ion Plume,
 * Successive Convexification (SCvx) Convergence Monitor & Dynamic Orbit Playback Scrubber
 */

class ModuleE_Controller {
  constructor() {
    this.viz = null;
    this.vehicleType = 'CUBESAT';
    this.spiralPoints = [];
    this.currentTransfer = null;
    this.isSpiralPlaying = true;
    this.spiralProgress = 0.0; // 0.0 to 1.0
    this.spiralTimer = null;
    this.rocketMesh = null;
    this.init();
  }

  init() {
    try {
      this.viz = new SpaceVisualizer3D('modE-canvas-container', { defaultDistance: 65.0 });
    } catch (e) {
      console.warn('Module E 3D Canvas initialization:', e);
    }

    this.bindEvents();
    this.computeLowThrustOptimization();
    this.startSpiralLoop();
  }

  bindEvents() {
    const safe = (id, evt, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(evt, fn);
    };

    safe('modE-btn-compute', 'click', () => this.computeLowThrustOptimization());

    safe('modE-vehicle-type', 'change', (e) => {
      this.vehicleType = e.target.value;
      this._clearRocketMesh();
      this.updateSpiralFrame();
    });

    safe('modE-thrust-mn', 'input', (e) => {
      const valEl = document.getElementById('modE-thrust-mn-val');
      if (valEl) valEl.innerText = `${e.target.value} mN`;
      this.computeLowThrustOptimization();
    });

    // Hardware Presets Selector
    safe('modE-preset-thruster', 'change', (e) => {
      const key = e.target.value;
      const catalog = ASTRO_CONSTANTS.PROPULSION_CATALOG[key];
      if (catalog) {
        const thrust_mN = catalog.thrustN * 1000.0;
        const thrInput = document.getElementById('modE-thrust-mn');
        const thrVal = document.getElementById('modE-thrust-mn-val');
        const ispInput = document.getElementById('modE-isp');

        if (thrInput) thrInput.value = thrust_mN;
        if (thrVal) thrVal.innerText = `${thrust_mN.toFixed(1)} mN`;
        if (ispInput) ispInput.value = catalog.ispSec;
        
        if (window.App) window.App.showToast(`Propulsion preset applied: ${catalog.name} (Isp = ${catalog.ispSec}s)`);
        this.computeLowThrustOptimization();
      }
    });

    // CubeSat Standard Form Factor Selector
    safe('modE-preset-formfactor', 'change', (e) => {
      const key = e.target.value;
      const standard = ASTRO_CONSTANTS.CUBESAT_STANDARDS[key];
      if (standard) {
        const massInput = document.getElementById('modE-mass');
        if (massInput) massInput.value = standard.massLimitKg;
        this.computeLowThrustOptimization();
      }
    });

    // Play/Pause & Scrubber controls
    safe('modE-btn-play-sim', 'click', () => {
      this.isSpiralPlaying = !this.isSpiralPlaying;
      const btn = document.getElementById('modE-btn-play-sim');
      if (btn) {
        btn.innerText = this.isSpiralPlaying ? '⏸ Pause Spiral' : '▶ Play Spiral';
        btn.classList.toggle('active', this.isSpiralPlaying);
      }
    });

    safe('modE-btn-reset-sim', 'click', () => {
      this.spiralProgress = 0.0;
      const sl = document.getElementById('modE-time-slider');
      if (sl) sl.value = 0;
      this.updateSpiralFrame();
    });

    safe('modE-time-slider', 'input', (e) => {
      this.spiralProgress = parseFloat(e.target.value) / 100.0;
      this.updateSpiralFrame();
    });
  }

  computeLowThrustOptimization() {
    const r1Alt = parseFloat(document.getElementById('modE-r1-alt')?.value || 500);
    const r2Alt = parseFloat(document.getElementById('modE-r2-alt')?.value || 35786);
    const deltaInc = parseFloat(document.getElementById('modE-delta-inc')?.value || 28.5);
    const thrust_mN = parseFloat(document.getElementById('modE-thrust-mn')?.value || 13);
    const isp_sec = parseFloat(document.getElementById('modE-isp')?.value || 1390);
    const wetMass_kg = parseFloat(document.getElementById('modE-mass')?.value || 12.0);

    const r1 = ASTRO_CONSTANTS.R_EARTH + r1Alt;
    const r2 = ASTRO_CONSTANTS.R_EARTH + r2Alt;
    const thrustN = thrust_mN / 1000.0;

    // 1. Edelbaum analytical low-thrust transfer
    const edelbaum = OptimalControl.edelbaumLowThrust(r1, r2, deltaInc, thrustN, isp_sec, wetMass_kg);

    // 2. Mathematical SCvx Solver (Successive Convexification)
    const scvx = OptimalControl.solveSCvxTransfer(r1, r2, 8);

    this.currentTransfer = { edelbaum, scvx, r1, r2, deltaInc, thrustN, isp_sec, wetMass_kg };

    // Update UI Metrics
    const elDv = document.getElementById('modE-metric-dv');
    const elFuel = document.getElementById('modE-metric-fuel');
    const elDuration = document.getElementById('modE-metric-duration');
    const elRevs = document.getElementById('modE-metric-revs');

    if (elDv) elDv.innerText = `${(edelbaum.deltaVTotalKmS || edelbaum.deltaVKmSec).toFixed(3)} km/s`;
    if (elFuel) {
      const fuel = edelbaum.propellantMassKg || edelbaum.fuelMassKg;
      elFuel.innerText = `${fuel.toFixed(2)} kg (${((fuel / wetMass_kg) * 100).toFixed(1)}%)`;
    }
    if (elDuration) elDuration.innerText = `${(edelbaum.transferDurationDays || edelbaum.durationDays).toFixed(1)} Days`;
    if (elRevs) elRevs.innerText = `${(edelbaum.numRevolutions || edelbaum.totalRevolutions).toFixed(0)} Revs`;

    // Render SCvx Convergence Chart & Table
    PlotHelpers.renderSCvxConvergence('modE-chart-scvx', scvx.history);
    this.populateSCvxTable(scvx.history);

    // Build 3D Multi-Revolution Spiral Trajectory
    if (this.viz) {
      this.viz.clearOrbits();
      this._clearRocketMesh();

      this.spiralPoints = [];
      const numDisplayRevs = 14;
      const ptsPerRev = 36;
      const totalPts = numDisplayRevs * ptsPerRev;

      for (let i = 0; i <= totalPts; i++) {
        const frac = i / totalPts;
        const r = r1 + (r2 - r1) * Math.pow(frac, 1.2);
        const theta = frac * numDisplayRevs * 2 * Math.PI;
        const currentInc = MathUtils.deg2rad(deltaInc * (1.0 - frac));

        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta) * Math.cos(currentInc);
        const z = r * Math.sin(theta) * Math.sin(currentInc);
        this.spiralPoints.push(new Vector3D(x, y, z));
      }

      this.viz.renderOrbit(this.spiralPoints, 0x00f0ff);

      // Add directional thrust acceleration vector arrows along the spiral
      for (let s = 1; s < this.spiralPoints.length - 1; s += 28) {
        const p1 = this.spiralPoints[s];
        const p2 = this.spiralPoints[s + 1];
        const thrustDir = p2.sub(p1).normalize().scale(3.5);
        this.viz.addBurnVector(p1, thrustDir, 0x10b981);
      }
    }

    this.updateSpiralFrame();
  }

  startSpiralLoop() {
    if (this.spiralTimer) clearInterval(this.spiralTimer);

    this.spiralTimer = setInterval(() => {
      if (!this.isSpiralPlaying || !this.spiralPoints.length) return;

      this.spiralProgress += 0.0025;
      if (this.spiralProgress > 1.0) this.spiralProgress = 0.0;

      const sl = document.getElementById('modE-time-slider');
      if (sl) sl.value = (this.spiralProgress * 100).toFixed(0);

      this.updateSpiralFrame();
    }, 30);
  }

  _clearRocketMesh() {
    if (this.rocketMesh && this.viz && this.viz.scene) {
      this.viz.scene.remove(this.rocketMesh);
      this.rocketMesh = null;
    }
  }

  updateSpiralFrame() {
    if (!this.viz || !this.spiralPoints.length || !this.currentTransfer) return;

    const frac = this.spiralProgress;
    const idx = Math.min(this.spiralPoints.length - 1, Math.floor(frac * (this.spiralPoints.length - 1)));
    const pos = this.spiralPoints[idx];

    // Compute live instantaneous speed, altitude, and fuel consumed
    const rKm = pos.norm();
    const altKm = rKm - ASTRO_CONSTANTS.R_EARTH;
    const currentVel = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / rKm);
    const fuelMass = this.currentTransfer.edelbaum.propellantMassKg || this.currentTransfer.edelbaum.fuelMassKg;
    const fuelUsedKg = fuelMass * frac;

    // Update HUD & Time Label
    const timeLabel = document.getElementById('modE-time-label');
    if (timeLabel) timeLabel.innerText = `${(frac * 100).toFixed(0)}%`;

    const hudAlt = document.getElementById('modE-hud-alt');
    const hudVel = document.getElementById('modE-hud-vel');
    const hudFuel = document.getElementById('modE-hud-fuel');

    if (hudAlt) hudAlt.innerText = `ALTITUDE: ${altKm.toFixed(1)} km`;
    if (hudVel) hudVel.innerText = `VELOCITY: ${currentVel.toFixed(3)} km/s`;
    if (hudFuel) hudFuel.innerText = `FUEL CONSUMED: ${fuelUsedKg.toFixed(2)} kg`;

    // Place 3D model (CubeSat or Rocket) with electric ion thruster plume firing
    if (this.vehicleType === 'ROCKET') {
      if (!this.rocketMesh) {
        this.rocketMesh = SpacecraftModels.createRocket(0.45);
        const plume = SpacecraftModels.createThrustPlume(0.45, 0x00f0ff);
        this.rocketMesh.add(plume);
        plume.position.set(0, -0.6 * 0.45, 0);
        this.viz.scene.add(this.rocketMesh);
        this.viz.animatedModels.push(this.rocketMesh);
      }
      const S = this.viz.SCALE;
      this.rocketMesh.position.set(pos.x * S, pos.z * S, -pos.y * S);
      this.rocketMesh.visible = true;

      if (this.viz.spacecraftModel) {
        this.viz.spacecraftModel.visible = false;
      }
    } else {
      this.viz.setSpacecraftPosition(pos, 0x00f0ff);
      this.viz.attachThrustPlume(0x00f0ff); // Cyan-blue ion plume
      if (this.viz.spacecraftModel) this.viz.spacecraftModel.visible = true;
      if (this.rocketMesh) this.rocketMesh.visible = false;
    }
  }

  populateSCvxTable(history) {
    const tbody = document.getElementById('modE-table-scvx-body');
    if (!tbody || !history) return;

    tbody.innerHTML = '';
    history.forEach((h) => {
      const iter = h.iter !== undefined ? h.iter : h.iteration;
      const costVal = typeof h.cost === 'number' ? `${h.cost.toFixed(3)} km/s` : (h.costDeltaV ? `${parseFloat(h.costDeltaV).toFixed(3)} km/s` : '--');
      const defectVal = typeof h.defect === 'number' ? h.defect : parseFloat(h.constraintViolation || '1e-1');
      const defectStr = typeof h.defect === 'number' ? h.defect.toExponential(2) : (h.constraintViolation || '--');
      const trustStr = typeof h.trustRegion === 'number' ? h.trustRegion.toFixed(3) : (h.trustRegionRadius || '--');
      const status = h.status || 'ITERATING';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>Iter ${iter}</td>
        <td>${costVal}</td>
        <td style="color: ${defectVal < 1e-4 ? '#10b981' : '#ffb703'}; font-family: var(--font-mono);">${defectStr}</td>
        <td>${trustStr}</td>
        <td><span class="status-pill status-${status.toLowerCase()}">${status}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  onWindowResize() {
    if (this.viz && this.viz.onWindowResize) this.viz.onWindowResize();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleE_Controller;
}
