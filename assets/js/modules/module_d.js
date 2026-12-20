/**
 * VYOMA ASTRODYNAMICS - Module D: Regulatory Deorbit Compliance & Differential Drag Guidance
 * 3D Orbital Decay Simulation, 4-Quadrant Golden Kapton Drag Sail Deployment in 3D,
 * Reentry Fireball & Plasma Ablation, NRLMSISE-00 Atmospheric Density & FCC 5-Year Mandate Sizing
 */

class ModuleD_Controller {
  constructor() {
    this.viz = null;
    this.decayResult = null;
    this.sailPlan = null;
    this.isDecaying = false;
    this.decayProgress = 0.0; // 0.0 to 1.0
    this.decayTimer = null;
    this.isSailDeployed = false;
    this.init();
  }

  init() {
    try {
      this.viz = new SpaceVisualizer3D('modD-canvas-container', { defaultDistance: 20.0 });
    } catch (e) {
      console.warn('Module D 3D Canvas initialization:', e);
    }

    this.bindEvents();
    this.computeDeorbitCompliance();
    this.startDecayLoop();
  }

  bindEvents() {
    const computeBtn = document.getElementById('modD-btn-compute');
    if (computeBtn) computeBtn.addEventListener('click', () => {
      this.isSailDeployed = false;
      this.computeDeorbitCompliance();
    });

    const altSlider = document.getElementById('modD-initial-alt');
    if (altSlider) {
      altSlider.addEventListener('input', (e) => {
        const valEl = document.getElementById('modD-initial-alt-val');
        if (valEl) valEl.innerText = `${e.target.value} km`;
        this.computeDeorbitCompliance();
      });
    }

    const massInput = document.getElementById('modD-mass');
    if (massInput) massInput.addEventListener('input', () => this.computeDeorbitCompliance());

    const areaInput = document.getElementById('modD-area');
    if (areaInput) areaInput.addEventListener('input', () => this.computeDeorbitCompliance());

    const cdInput = document.getElementById('modD-cd');
    if (cdInput) cdInput.addEventListener('input', () => this.computeDeorbitCompliance());

    const wxSelect = document.getElementById('modD-weather-preset');
    if (wxSelect) wxSelect.addEventListener('change', () => this.computeDeorbitCompliance());

    const sailBtn = document.getElementById('modD-btn-size-sail');
    if (sailBtn) sailBtn.addEventListener('click', () => this.sizeAndDeployDragSail());

    const playBtn = document.getElementById('modD-btn-play-decay');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        this.isDecaying = !this.isDecaying;
        playBtn.innerText = this.isDecaying ? '⏸ Pause Decay' : '▶ Play Spiral Decay';
        playBtn.classList.toggle('active', this.isDecaying);
      });
    }

    const resetBtn = document.getElementById('modD-btn-reset-decay');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.decayProgress = 0.0;
        const slider = document.getElementById('modD-decay-slider');
        if (slider) slider.value = 0;
        this.updateDecayFrame();
      });
    }

    const slider = document.getElementById('modD-decay-slider');
    if (slider) {
      slider.addEventListener('input', (e) => {
        this.decayProgress = parseFloat(e.target.value) / 100.0;
        this.updateDecayFrame();
      });
    }
  }

  computeDeorbitCompliance() {
    const altKm = parseFloat(document.getElementById('modD-initial-alt')?.value || 550);
    const massKg = parseFloat(document.getElementById('modD-mass')?.value || 4.0);
    const cd = parseFloat(document.getElementById('modD-cd')?.value || 2.2);
    const areaM2 = parseFloat(document.getElementById('modD-area')?.value || 0.03);

    const bCoeff = DeorbitEngine.calculateBallisticCoeff(cd, areaM2, massKg);
    const wxKey = document.getElementById('modD-weather-preset')?.value || 'NOMINAL';
    const wx = (ASTRO_CONSTANTS.SPACE_WEATHER_PRESETS && ASTRO_CONSTANTS.SPACE_WEATHER_PRESETS[wxKey]) || { f107: 135, ap: 15 };
    const decayResult = DeorbitEngine.simulateOrbitalDecay(altKm, bCoeff, wx.f107, wx.ap);
    this.decayResult = decayResult;

    // Update UI Metrics
    const elLifetime = document.getElementById('modD-metric-lifetime');
    const elCompliance = document.getElementById('modD-metric-compliance');
    const elBallistic = document.getElementById('modD-metric-ballistic');
    const banner = document.getElementById('modD-banner-compliance');

    if (elLifetime) elLifetime.innerText = `${decayResult.lifetimeYears} Years`;
    if (elCompliance) elCompliance.innerText = decayResult.isFCCCompliant ? 'PASS' : 'FAIL';
    if (elBallistic) elBallistic.innerText = `${bCoeff.toFixed(4)} m²/kg`;

    if (banner) {
      if (decayResult.isFCCCompliant) {
        banner.className = 'compliance-status-banner pass';
        banner.innerHTML = `
          <div class="compliance-headline">
            <div class="compliance-icon">✓</div>
            <div>
              <div class="compliance-title">FCC 5-YEAR RULE COMPLIANT</div>
              <div class="compliance-desc">Predicted natural decay lifetime is ${decayResult.lifetimeYears} years (< 5.0 yr mandate). Safe post-mission disposal guaranteed.</div>
            </div>
          </div>
        `;
      } else {
        banner.className = 'compliance-status-banner fail';
        banner.innerHTML = `
          <div class="compliance-headline">
            <div class="compliance-icon">✕</div>
            <div>
              <div class="compliance-title">NON-COMPLIANT: ${decayResult.lifetimeYears} YEARS LIFETIME</div>
              <div class="compliance-desc">Exceeds the FCC 5-year post-mission disposal limit. Deployable drag sail or propulsive disposal required.</div>
            </div>
          </div>
        `;
      }
    }

    // Render Altitude Decay Curve
    PlotHelpers.renderDecayChart('modD-chart-decay', decayResult.decayHistory, 5.0);

    // Build 3D Decaying Spiral Orbit
    if (this.viz) {
      this.viz.clearOrbits();

      const spiralPts = [];
      const numRevs = 8;
      const ptsPerRev = 36;
      const totalPts = numRevs * ptsPerRev;

      for (let i = 0; i <= totalPts; i++) {
        const frac = i / totalPts;
        const currentAlt = altKm * (1.0 - Math.pow(frac, 1.8) * 0.85); // steepening decay
        const r = ASTRO_CONSTANTS.R_EARTH + currentAlt;
        const theta = frac * numRevs * 2 * Math.PI;

        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta) * Math.cos(MathUtils.deg2rad(51.6));
        const z = r * Math.sin(theta) * Math.sin(MathUtils.deg2rad(51.6));
        spiralPts.push(new Vector3D(x, y, z));
      }

      this.viz.renderOrbit(spiralPts, this.isSailDeployed ? 0xffb703 : 0x00f0ff);
    }

    this.updateDecayFrame();
  }

  sizeAndDeployDragSail() {
    const altKm = parseFloat(document.getElementById('modD-initial-alt')?.value || 550);
    const massKg = parseFloat(document.getElementById('modD-mass')?.value || 4.0);

    const sailPlan = DeorbitEngine.planDragSailRequirement(altKm, massKg, 4.5);
    this.sailPlan = sailPlan;
    this.isSailDeployed = true;

    const elSailArea = document.getElementById('modD-metric-sail-area');
    const elSailDim = document.getElementById('modD-metric-sail-dim');

    if (elSailArea) elSailArea.innerText = `${sailPlan.recommendedSailAreaM2} m²`;
    if (elSailDim) elSailDim.innerText = `${sailPlan.sailSideLengthMeters}m × ${sailPlan.sailSideLengthMeters}m`;

    const hudState = document.getElementById('modD-hud-state');
    if (hudState) {
      hudState.innerHTML = '<span style="color: #ffb703; font-weight: bold;">SAIL STATUS: 4-QUADRANT KAPTON DEPLOYED (0.35 m²)</span>';
    }

    if (sailPlan.deployedDecay) {
      PlotHelpers.renderDecayChart('modD-chart-decay', sailPlan.deployedDecay.decayHistory, 5.0);
      if (window.App) window.App.showToast(`Drag sail sized & deployed: ${sailPlan.recommendedSailAreaM2} m² Kapton sail ensures ${sailPlan.deployedLifetimeYears} yr deorbit.`);
    }

    this.computeDeorbitCompliance();
  }

  startDecayLoop() {
    if (this.decayTimer) clearInterval(this.decayTimer);

    this.decayTimer = setInterval(() => {
      if (!this.isDecaying) return;

      this.decayProgress += 0.003;
      if (this.decayProgress > 1.0) this.decayProgress = 0.0;

      const slider = document.getElementById('modD-decay-slider');
      if (slider) slider.value = (this.decayProgress * 100).toFixed(0);

      this.updateDecayFrame();
    }, 30);
  }

  updateDecayFrame() {
    if (!this.viz) return;

    const frac = this.decayProgress; // 0.0 to 1.0
    const altKm = parseFloat(document.getElementById('modD-initial-alt')?.value || 550);
    const currentAlt = Math.max(80.0, altKm * (1.0 - Math.pow(frac, 1.8) * 0.86));
    const r = ASTRO_CONSTANTS.R_EARTH + currentAlt;

    const numRevs = 8;
    const theta = frac * numRevs * 2 * Math.PI;

    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta) * Math.cos(MathUtils.deg2rad(51.6));
    const z = r * Math.sin(theta) * Math.sin(MathUtils.deg2rad(51.6));
    const satPos = new Vector3D(x, y, z);

    // Calculate dynamic pressure q = 0.5 * rho * v^2
    const rho = DeorbitEngine.exponentialAtmosphereDensity(currentAlt);
    const v = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / r) * 1000.0; // m/s
    const q_Pa = 0.5 * rho * v * v;

    // Update HUD
    const hudAlt = document.getElementById('modD-hud-alt');
    const hudQ = document.getElementById('modD-hud-q');
    const decayLabel = document.getElementById('modD-decay-label');
    const hudState = document.getElementById('modD-hud-state');

    if (decayLabel) decayLabel.innerText = `${(frac * 100).toFixed(0)}%`;
    if (hudAlt) hudAlt.innerText = `ALTITUDE: ${currentAlt.toFixed(1)} km`;
    if (hudQ) hudQ.innerText = `DYNAMIC PRESSURE: ${q_Pa < 0.01 ? q_Pa.toExponential(2) : q_Pa.toFixed(2)} N/m²`;

    // Render Reentry Fireball if altitude is below 140 km!
    if (currentAlt < 140.0) {
      this.viz.setReentryFireball(satPos, 0.5);
      if (hudState) {
        hudState.innerHTML = '<span style="color: #f43f5e; font-weight: bold;">🔥 REENTRY REGIME: ATMOSPHERIC ABLATION ACTIVE</span>';
      }
    } else {
      this.viz.clearReentryFireball();
      if (hudState) {
        hudState.innerHTML = this.isSailDeployed
          ? '<span style="color: #ffb703; font-weight: bold;">SAIL STATUS: 4-QUADRANT KAPTON DEPLOYED (0.35 m²)</span>'
          : '<span style="color: #00f0ff;">SAIL STATUS: STOWED (NATURAL DECAY)</span>';
      }
    }

    // Render Drag Sail or CubeSat model
    if (this.isSailDeployed) {
      this.viz.setDragSail(satPos, 1.0, 0.4);
    } else {
      this.viz.setSpacecraftPosition(satPos, 0x00f0ff);
    }
  }

  onWindowResize() {
    if (this.viz && this.viz.onWindowResize) this.viz.onWindowResize();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleD_Controller;
}
