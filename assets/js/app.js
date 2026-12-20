/**
 * VYOMA ASTRODYNAMICS - Master Application Coordinator
 * State Management, Tab Routing, Dynamic Viewport Resizing, ARIA Accessibility & Event Coordination
 */

class Application {
  constructor() {
    this.moduleA = null;
    this.moduleB = null;
    this.moduleC = null;
    this.moduleD = null;
    this.moduleE = null;
    this.moduleF = null;
    this.flightSimulator = null;

    this.currentTab = 'tab-module-a';
    this.init();
  }

  init() {
    // 1. Initialize Module Controllers & Grand Flight Simulator
    try {
      this.moduleA = new ModuleA_Controller();
    } catch (e) {
      console.error('Error initializing Module A:', e);
    }

    try {
      this.moduleB = new ModuleB_Controller();
    } catch (e) {
      console.error('Error initializing Module B:', e);
    }

    try {
      this.moduleC = new ModuleC_Controller();
    } catch (e) {
      console.error('Error initializing Module C:', e);
    }

    try {
      this.moduleD = new ModuleD_Controller();
    } catch (e) {
      console.error('Error initializing Module D:', e);
    }

    try {
      this.moduleE = new ModuleE_Controller();
    } catch (e) {
      console.error('Error initializing Module E:', e);
    }

    try {
      this.moduleF = new ModuleF_Controller();
    } catch (e) {
      console.error('Error initializing Module F:', e);
    }

    try {
      this.moduleG = (typeof ModuleG_Controller !== 'undefined') ? new ModuleG_Controller() : null;
    } catch (e) {
      console.error('Error initializing Module G:', e);
    }

    try {
      this.flightSimulator = new UnifiedFlightSimulator();
    } catch (e) {
      console.error('Error initializing Grand Flight Simulator:', e);
    }

    // 2. Bind Tab Navigation, Accessibility & Viewport Resizing
    this.bindTabNavigation();
    this.bindGlobalViewportControls();
  }

  bindTabNavigation() {
    const tabButtons = document.querySelectorAll('.nav-tab-btn');
    tabButtons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        if (!targetTab) return;

        tabButtons.forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');

        const panels = document.querySelectorAll('.view-panel');
        panels.forEach(p => p.classList.remove('active'));

        const activePanel = document.getElementById(targetTab);
        if (activePanel) {
          activePanel.classList.add('active');
          this.currentTab = targetTab;

          // Allow the DOM 50ms to reflow and compute bounding box dimensions before resizing WebGL
          setTimeout(() => {
            if (targetTab === 'tab-module-a' && this.moduleA) {
              if (this.moduleA.viz && this.moduleA.viz.onWindowResize) this.moduleA.viz.onWindowResize();
              this.moduleA.computeMissionDesign();
            } else if (targetTab === 'tab-module-b' && this.moduleB) {
              if (this.moduleB.viz && this.moduleB.viz.onWindowResize) this.moduleB.viz.onWindowResize();
              this.moduleB.runUncertaintyAnalysis();
            } else if (targetTab === 'tab-module-c' && this.moduleC) {
              if (this.moduleC.viz && this.moduleC.viz.onWindowResize) this.moduleC.viz.onWindowResize();
              this.moduleC.computeCislunarTrajectory();
            } else if (targetTab === 'tab-module-d' && this.moduleD) {
              if (this.moduleD.viz && this.moduleD.viz.onWindowResize) this.moduleD.viz.onWindowResize();
              this.moduleD.computeDeorbitCompliance();
            } else if (targetTab === 'tab-module-e' && this.moduleE) {
              if (this.moduleE.viz && this.moduleE.viz.onWindowResize) this.moduleE.viz.onWindowResize();
              this.moduleE.computeLowThrustOptimization();
            } else if (targetTab === 'tab-module-f' && this.moduleF) {
              if (this.moduleF.viz && this.moduleF.viz.onWindowResize) this.moduleF.viz.onWindowResize();
              this.moduleF.setup3DGroundStationsAndOrbit();
              this.moduleF.renderGroundTrackMap();
            } else if (targetTab === 'tab-module-g' && this.moduleG) {
              if (this.moduleG.onWindowResize) this.moduleG.onWindowResize();
              if (this.moduleG.refreshGMATPreview) this.moduleG.refreshGMATPreview();
            } else if (targetTab === 'tab-flight-sim' && this.flightSimulator) {
              if (this.flightSimulator.onWindowResize) this.flightSimulator.onWindowResize();
            }
          }, 50);
        }
      });

      // Keyboard navigation support for accessibility (Arrow keys)
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const nextIndex = (index + 1) % tabButtons.length;
          tabButtons[nextIndex].focus();
          tabButtons[nextIndex].click();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prevIndex = (index - 1 + tabButtons.length) % tabButtons.length;
          tabButtons[prevIndex].focus();
          tabButtons[prevIndex].click();
        }
      });
    });
  }

  bindGlobalViewportControls() {
    // Play/Pause for active module
    const playPauseBtn = document.getElementById('btn-hud-play-pause');
    if (playPauseBtn) {
      playPauseBtn.addEventListener('click', () => {
        const activeViz = this.getActiveVisualizer();
        if (activeViz) {
          activeViz.isPaused = !activeViz.isPaused;
          playPauseBtn.innerText = activeViz.isPaused ? '▶ Play' : '⏸ Pause';
        }
      });
    }

    // Camera Focus Controls for active module
    const btnFocusLEO = document.getElementById('btn-hud-focus-leo');
    if (btnFocusLEO) {
      btnFocusLEO.addEventListener('click', () => {
        const activeViz = this.getActiveVisualizer();
        if (activeViz && activeViz.focusLEO) activeViz.focusLEO();
      });
    }

    const btnFocusGEO = document.getElementById('btn-hud-focus-geo');
    if (btnFocusGEO) {
      btnFocusGEO.addEventListener('click', () => {
        const activeViz = this.getActiveVisualizer();
        if (activeViz && activeViz.focusGEO) activeViz.focusGEO();
      });
    }

    const btnResetCam = document.getElementById('btn-hud-reset-cam');
    if (btnResetCam) {
      btnResetCam.addEventListener('click', () => {
        const activeViz = this.getActiveVisualizer();
        if (activeViz && activeViz.resetCamera) activeViz.resetCamera();
      });
    }

    // Time Scrubber Speed Slider
    const speedSlider = document.getElementById('time-speed-slider');
    const speedLabel = document.getElementById('time-speed-label');
    if (speedSlider && speedLabel) {
      speedSlider.addEventListener('input', (e) => {
        const speed = parseFloat(e.target.value);
        speedLabel.innerText = `${speed.toFixed(1)}x`;
        if (this.moduleA && this.moduleA.viz) this.moduleA.viz.simSpeed = speed;
        if (this.moduleB && this.moduleB.viz) this.moduleB.viz.simSpeed = speed;
        if (this.moduleE && this.moduleE.viz) this.moduleE.viz.simSpeed = speed;
        if (this.moduleF && this.moduleF.viz) this.moduleF.viz.simSpeed = speed;
      });
    }
  }

  getActiveVisualizer() {
    if (this.currentTab === 'tab-module-a' && this.moduleA) return this.moduleA.viz;
    if (this.currentTab === 'tab-module-b' && this.moduleB) return this.moduleB.viz;
    if (this.currentTab === 'tab-module-c' && this.moduleC) return this.moduleC.viz;
    if (this.currentTab === 'tab-module-e' && this.moduleE) return this.moduleE.viz;
    if (this.currentTab === 'tab-module-f' && this.moduleF) return this.moduleF.viz;
    return null;
  }

  showToast(message, duration = 3500) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>✨</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
}

// Boot application when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  window.App = new Application();
});
