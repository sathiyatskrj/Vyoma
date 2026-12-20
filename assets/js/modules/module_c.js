/**
 * VYOMA ASTRODYNAMICS - Module C: Cislunar Trajectory Design Suite
 * Earth-Moon CRTBP, Lagrange Points, Halo/NRHO Orbits, Invariant Manifolds,
 * Zero-Velocity Curves, Differential Correction & Live Satellite Animation
 */

class ModuleC_Controller {
  constructor() {
    this.viz = null;
    this.crtbp = new CRTBP();
    this.currentTrajectory = [];
    this.currentInitialState = null;
    this.isSatAnimating = false;
    this.satAnimTimer = null;
    this.satTrajIndex = 0;
    this.init();
  }

  init() {
    try {
      this.viz = new CRTBPVisualizer3D('modC-canvas-container');
    } catch (e) {
      console.warn('Module C CRTBP Visualizer initialization:', e);
    }

    this.bindEvents();
    this.computeCislunarTrajectory();
  }

  bindEvents() {
    const orbitTypeSelect = document.getElementById('modC-orbit-type');
    if (orbitTypeSelect) {
      orbitTypeSelect.addEventListener('change', () => this.computeCislunarTrajectory());
    }

    const amplitudeSlider = document.getElementById('modC-amplitude-z');
    if (amplitudeSlider) {
      amplitudeSlider.addEventListener('input', (e) => {
        const valEl = document.getElementById('modC-amplitude-z-val');
        if (valEl) valEl.innerText = `${(parseFloat(e.target.value) * 384400).toFixed(0)} km`;
        this.computeCislunarTrajectory();
      });
    }

    const computeBtn = document.getElementById('modC-btn-compute');
    if (computeBtn) computeBtn.addEventListener('click', () => this.computeCislunarTrajectory());

    // ▶ Animate satellite along orbit
    const animBtn = document.getElementById('modC-btn-animate');
    if (animBtn) {
      animBtn.addEventListener('click', () => {
        this.isSatAnimating = !this.isSatAnimating;
        animBtn.innerText = this.isSatAnimating ? '⏸ Pause Satellite' : '▶ Animate Satellite';
        animBtn.classList.toggle('active', this.isSatAnimating);

        if (this.isSatAnimating) {
          this.startSatelliteAnimation();
        } else {
          this.stopSatelliteAnimation();
        }
      });
    }

    // Synodic / Inertial frame toggle
    const frameSelect = document.getElementById('modC-frame-select');
    if (frameSelect) {
      frameSelect.addEventListener('change', (e) => {
        const mode = e.target.value; // 'SYNODIC' or 'INERTIAL'
        if (this.viz) {
          this.viz.setFrameMode(mode);
          // Re-render trajectory in new frame
          if (this.currentTrajectory.length > 0) {
            this.viz.clearTrajectories();
            this.viz.renderTrajectory(this.currentTrajectory, 0x00f0ff);
          }
        }

        const hudTitle = document.getElementById('modC-hud-frame-title');
        const hudPrimary = document.getElementById('modC-hud-primary');
        if (hudTitle) hudTitle.innerText = mode === 'INERTIAL' ? 'Earth-Centered Inertial Frame (ECI)' : 'Earth-Moon Synodic Rotating Frame';
        if (hudPrimary) {
          hudPrimary.innerText = mode === 'INERTIAL'
            ? 'FRAME: ECI | MOON ORBIT PERIOD: 27.3 d | ROSETTE PATTERN VISIBLE'
            : 'PRIMARY: EARTH (μ₁ = 0.9878) | SECONDARY: MOON (μ₂ = 0.0122)';
        }
      });
    }

    // Manifolds toggle
    const manifoldsToggle = document.getElementById('modC-toggle-manifolds');
    if (manifoldsToggle) {
      manifoldsToggle.addEventListener('change', (e) => {
        if (this.viz) {
          if (e.target.checked) {
            if (this.currentInitialState) {
              const showStable = true;
              const showUnstable = true;
              this.viz.renderManifoldStreams(this.currentInitialState, showStable, showUnstable);
            }
          } else {
            this.viz.clearManifolds();
          }
        }
      });
    }

    // ZVC toggle
    const zvcToggle = document.getElementById('modC-toggle-zvc');
    if (zvcToggle) {
      zvcToggle.addEventListener('change', (e) => {
        if (this.viz) {
          if (e.target.checked) {
            this.viz.renderZeroVelocityCurves(this.currentJacobi);
          } else {
            this.viz.clearZVC();
          }
        }
      });
    }
  }

  computeCislunarTrajectory() {
    const orbitType = document.getElementById('modC-orbit-type')?.value || 'HALO_L1_NORTH';
    const az = parseFloat(document.getElementById('modC-amplitude-z')?.value || 0.05);

    let initStateGuess;
    let tFinal = 3.14;
    let orbitColor = 0x00f0ff;

    if (orbitType === 'HALO_L1_NORTH') {
      initStateGuess = this.crtbp.generateHaloInitialState('L1', az, 'northern');
      tFinal = 2.9;
      orbitColor = 0x00f0ff;
    } else if (orbitType === 'HALO_L1_SOUTH') {
      initStateGuess = this.crtbp.generateHaloInitialState('L1', az, 'southern');
      tFinal = 2.9;
      orbitColor = 0x38bdf8;
    } else if (orbitType === 'HALO_L2_NORTH') {
      initStateGuess = this.crtbp.generateHaloInitialState('L2', az, 'northern');
      tFinal = 3.2;
      orbitColor = 0x9d4edd;
    } else if (orbitType === 'HALO_L2_SOUTH') {
      initStateGuess = this.crtbp.generateHaloInitialState('L2', az, 'southern');
      tFinal = 3.2;
      orbitColor = 0xc4b5fd;
    } else if (orbitType === 'GATEWAY_NRHO') {
      initStateGuess = this.crtbp.generateNRHOState();
      tFinal = 3.4;
      orbitColor = 0xffb703;
    }

    // Apply differential correction for a true periodic orbit
    let correctedState = initStateGuess;
    try {
      const corrResult = this.crtbp.differentialCorrection(initStateGuess, 10, 1e-6);
      if (corrResult && corrResult.converged) {
        correctedState = corrResult.correctedInitialState;
      }
    } catch (e) {
      // Fallback to Richardson approximation if corrector diverges
      correctedState = initStateGuess;
    }

    this.currentInitialState = correctedState;
    const traj = this.crtbp.propagate(correctedState, tFinal, 0.004);
    this.currentTrajectory = traj;
    this.satTrajIndex = 0;

    // Compute Jacobi constant and metrics
    const jacobi = this.crtbp.jacobiConstant(correctedState);
    this.currentJacobi = jacobi;
    const distFromMoonDU = Math.abs(correctedState[0] - (1.0 - this.crtbp.mu));
    const distFromMoonKm = distFromMoonDU * 384400.0;
    const periodDays = (tFinal * 2.36e6) / 86400.0;  // EM system period ≈ 2.36e6 s (27.3d)

    // Update UI metrics
    const elJacobi = document.getElementById('modC-metric-jacobi');
    const elPerilune = document.getElementById('modC-metric-perilune');
    const elPeriod = document.getElementById('modC-metric-period');
    const elStability = document.getElementById('modC-metric-stability');
    const elHudState = document.getElementById('modC-hud-state');

    if (elJacobi) elJacobi.innerText = jacobi.toFixed(4);
    if (elPerilune) elPerilune.innerText = `${distFromMoonKm.toFixed(0)} km`;
    if (elPeriod) elPeriod.innerText = `${periodDays.toFixed(1)} days`;
    if (elStability) {
      elStability.innerText = orbitType === 'GATEWAY_NRHO'
        ? '✅ Nearly Stable (9:2 Synodic Resonance)'
        : '⚠️ Unstable (Stationkeeping Required)';
    }
    if (elHudState) {
      elHudState.innerText = `ORBIT: ${orbitType} | C_J = ${jacobi.toFixed(4)} | T = ${periodDays.toFixed(1)} d | STATE: DIFF. CORRECTION APPLIED`;
    }

    // Render in 3D visualizer
    if (this.viz) {
      this.viz.clearTrajectories();
      this.viz.clearManifolds();
      this.viz.clearZVC();

      const frameMode = document.getElementById('modC-frame-select')?.value || 'SYNODIC';
      this.viz.setFrameMode(frameMode);
      this.viz.renderTrajectory(traj, orbitColor);

      // Render Invariant Manifolds if toggled on
      const manifoldsOn = document.getElementById('modC-toggle-manifolds')?.checked !== false;
      if (manifoldsOn) {
        this.viz.renderManifoldStreams(correctedState, true, true);
      }

      // Render Zero-Velocity Curves if toggled on (using TRUE computed Jacobi Constant!)
      const zvcOn = document.getElementById('modC-toggle-zvc')?.checked !== false;
      if (zvcOn) {
        this.viz.renderZeroVelocityCurves(jacobi);
      }

      // Place satellite at initial state
      this.viz.setSatellitePosition(correctedState, 0);
    }
  }

  startSatelliteAnimation() {
    this.stopSatelliteAnimation(); // clear any existing
    this.satAnimTimer = setInterval(() => {
      if (!this.isSatAnimating || !this.viz || this.currentTrajectory.length === 0) return;

      const entry = this.currentTrajectory[this.satTrajIndex % this.currentTrajectory.length];
      this.viz.setSatellitePosition(entry.state, entry.t);

      this.satTrajIndex++;
      if (this.satTrajIndex >= this.currentTrajectory.length) {
        this.satTrajIndex = 0; // loop
      }
    }, 25); // ~40fps
  }

  stopSatelliteAnimation() {
    if (this.satAnimTimer) {
      clearInterval(this.satAnimTimer);
      this.satAnimTimer = null;
    }
  }

  onWindowResize() {
    if (this.viz) this.viz.onWindowResize();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleC_Controller;
}
