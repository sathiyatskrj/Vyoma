/**
 * VYOMA ASTRODYNAMICS v2.0 - Module G: Interplanetary Solar System Orrery & GMAT/Multi-Repo Workbench
 * Combines:
 *   - NASA GMAT planetary textures (Sun, Mercury, Venus, Earth, Mars, Jupiter, Saturn) + HYG v3 Stars
 *   - poliastro / JPL J2000 planetary ephemerides & gravity-assist flybys
 *   - esa/pykep & poliastro Dario Izzo (2015) multi-rev Lambert solver & interplanetary porkchop plot
 *   - Live NASA GMAT .script mission generator & exporter (GMATBridge)
 *   - Complete integration status across all 10 cloned repositories + GMAT
 */

class ModuleG_Controller {
  constructor() {
    this.container = document.getElementById('modG-canvas-container');
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.planets = {};
    this.orbitRings = [];
    this.transferLine = null;
    this.craftMesh = null;
    this.transferSamples = [];
    this.transferProgress = 0;
    this.isAnimating = true;
    this.camRot = { theta: 0.7, phi: 1.05 };
    this.camDist = 42.0;
    this.isDragging = false;
    this.prevMouse = { x: 0, y: 0 };
    this.AU_SCALE = 10.0; // Compressed nonlinear display scale for clear inner + outer solar view
    this.baseJD = (typeof FramesAndTime !== 'undefined') ? FramesAndTime.dateToJD(new Date()) : 2461395.5;
    this.currentResult = null;
    this.init();
  }

  init() {
    if (!this.container) return;
    try {
      this._initScene();
      this._bindEvents();
      this.computeInterplanetaryTransfer();
      this.refreshGMATPreview();
    } catch (e) {
      console.warn('Module G init error:', e);
    }
  }

  // Smooth log-compressed AU scaling so Mercury..Saturn all look crisp in one viewport
  _scalePos(rKm) {
    const au = rKm.norm() / ASTRO_CONSTANTS.AU_KM;
    if (au < 1e-4) return new THREE.Vector3(0, 0, 0);
    const displayR = 4.2 * Math.pow(au, 0.72) * 2.2; // 1 AU ≈ 9.24, 1.52 AU ≈ 12.5, 5.2 AU ≈ 30.3, 9.5 AU ≈ 46.8
    const scale = displayR / rKm.norm();
    return new THREE.Vector3(rKm.x * scale, rKm.z * scale, -rKm.y * scale);
  }

  _initScene() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 540;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010308);
    this.camera = new THREE.PerspectiveCamera(45, w / Math.max(1, h), 0.1, 2000);
    this._updateCamera();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    while (this.container.firstChild) this.container.removeChild(this.container.firstChild);
    this.container.appendChild(this.renderer.domElement);

    if (typeof SpaceRealism !== 'undefined') {
      SpaceRealism.applySpaceEnvMap(this.renderer, this.scene);
      this.scene.add(SpaceRealism.createDeepSpaceBackdrop(new THREE.Vector3(0, 0, 0), 580));
    }

    // Heliocentric lighting from the Sun at origin
    this.scene.add(new THREE.AmbientLight(0x1f2f4d, 0.55));
    const sunPt = new THREE.PointLight(0xfff1d6, 3.2, 400, 0.6);
    sunPt.position.set(0, 0, 0);
    this.scene.add(sunPt);

    // Subtle ecliptic polar reference grid
    const grid = new THREE.PolarGridHelper(50, 12, 10, 96, 0x1e3a5f, 0x0d1f33);
    grid.position.y = -0.15;
    this.scene.add(grid);

    // Build Sun + Planets from real JPL elements & GMAT textures
    const visualRadii = { SUN: 2.1, MERCURY: 0.34, VENUS: 0.54, EARTH: 0.60, MARS: 0.44, JUPITER: 1.35, SATURN: 1.12 };
    const bodyKeys = ['SUN', 'MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER', 'SATURN'];

    for (const key of bodyKeys) {
      const info = ASTRO_CONSTANTS.SOLAR_SYSTEM[key];
      const rad = visualRadii[key] || 0.5;
      const mesh = (typeof SpaceRealism !== 'undefined')
        ? SpaceRealism.createPlanetMesh(key, rad, 36)
        : new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 24), new THREE.MeshStandardMaterial({ color: info.color }));

      if (key !== 'SUN' && typeof SpaceRealism !== 'undefined') {
        const lbl = SpaceRealism.createLabelSprite(info.name.toUpperCase(), '#' + info.color.toString(16).padStart(6, '0'), 0.68);
        lbl.position.set(0, rad + 0.95, 0);
        mesh.add(lbl);
      }

      this.scene.add(mesh);
      this.planets[key] = mesh;

      // Full heliocentric orbit ellipse
      if (key !== 'SUN' && typeof FramesAndTime !== 'undefined') {
        const pts = [];
        const periodDays = 365.256 * Math.pow(info.aAU, 1.5);
        const steps = 96;
        for (let i = 0; i <= steps; i++) {
          const st = FramesAndTime.getPlanetHeliocentricState(key, this.baseJD + (i / steps) * periodDays);
          pts.push(this._scalePos(st.r));
        }
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: info.color, transparent: true, opacity: key === 'EARTH' || key === 'MARS' ? 0.5 : 0.24 })
        );
        this.scene.add(line);
        this.orbitRings.push(line);
      }
    }

    this._positionPlanetsAtJD(this.baseJD);
    this._setupControls();
    this._animate();
  }

  _positionPlanetsAtJD(jd) {
    if (typeof FramesAndTime === 'undefined') return;
    for (const key of Object.keys(this.planets)) {
      if (key === 'SUN') continue;
      const st = FramesAndTime.getPlanetHeliocentricState(key, jd);
      this.planets[key].position.copy(this._scalePos(st.r));
    }
  }

  _setupControls() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.prevMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      this.camRot.theta -= (e.clientX - this.prevMouse.x) * 0.005;
      this.camRot.phi = Math.max(0.08, Math.min(Math.PI - 0.08, this.camRot.phi - (e.clientY - this.prevMouse.y) * 0.005));
      this.prevMouse = { x: e.clientX, y: e.clientY };
      this._updateCamera();
    });
    window.addEventListener('mouseup', () => { this.isDragging = false; });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = Math.max(12.0, Math.min(130.0, this.camDist + e.deltaY * 0.04));
      this._updateCamera();
    }, { passive: false });
  }

  _updateCamera() {
    if (!this.camera) return;
    const x = this.camDist * Math.sin(this.camRot.phi) * Math.sin(this.camRot.theta);
    const y = this.camDist * Math.cos(this.camRot.phi);
    const z = this.camDist * Math.sin(this.camRot.phi) * Math.cos(this.camRot.theta);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
  }

  _bindEvents() {
    const safe = (id, evt, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(evt, fn);
    };
    safe('modG-target-planet', 'change', () => this.computeInterplanetaryTransfer());
    safe('modG-btn-solve', 'click', () => this.computeInterplanetaryTransfer());
    safe('modG-btn-play', 'click', () => {
      this.isAnimating = !this.isAnimating;
      const b = document.getElementById('modG-btn-play');
      if (b) b.innerText = this.isAnimating ? '⏸ Pause Cruise' : '▶ Play Cruise';
    });
    safe('modG-btn-gmat-download', 'click', () => {
      if (typeof GMATBridge === 'undefined') return;
      const txt = this.refreshGMATPreview();
      GMATBridge.downloadScript(`VYOMA_GMAT_MISSION_${Date.now()}.script`, txt);
      if (window.App) window.App.showToast('NASA GMAT .script file downloaded!');
    });
    safe('modG-btn-gmat-refresh', 'click', () => this.refreshGMATPreview());
  }

  computeInterplanetaryTransfer() {
    const target = document.getElementById('modG-target-planet')?.value || 'MARS';
    const windows = {
      VENUS: { span: 360, tofMin: 90, tofMax: 240 },
      MARS: { span: 540, tofMin: 130, tofMax: 340 },
      JUPITER: { span: 540, tofMin: 620, tofMax: 1200 },
      SATURN: { span: 540, tofMin: 1100, tofMax: 2300 }
    };
    const cfg = windows[target] || windows.MARS;

    const pc = OrbitalTransfers.generateInterplanetaryPorkchop(
      'EARTH', target, this.baseJD, cfg.span, cfg.tofMin, cfg.tofMax, 18, 18
    );
    if (!pc || !pc.optimal || !pc.optimal.lambert) return;

    this.currentResult = { target, porkchop: pc, opt: pc.optimal };
    const opt = pc.optimal;

    // Gravity assist bonus preview (poliastro flybys.py) at target planet
    const targetInfo = ASTRO_CONSTANTS.SOLAR_SYSTEM[target];
    const ga = OrbitalTransfers.computeGravityAssist(
      opt.lambert.v2, opt.arrState.v, targetInfo.mu, targetInfo.R * 2.2, 0.35
    );

    // Update KPI cards
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    set('modG-metric-c3', `${opt.c3.toFixed(2)} km²/s²`);
    set('modG-metric-dv', `${opt.dvTotal.toFixed(3)} km/s`);
    set('modG-metric-tof', `${opt.tofDays.toFixed(0)} days`);
    set('modG-metric-flyby', `${ga.turnAngleDeg.toFixed(1)}° (+${ga.deltaVGainKmS.toFixed(2)} km/s)`);
    set('modG-hud-summary', `EARTH → ${target} | IZZO-2015 LAMBERT | DEP +${opt.depDay.toFixed(0)}d | v∞ = ${opt.vInfDep.toFixed(2)} km/s | C3 = ${opt.c3.toFixed(1)}`);

    // Render interplanetary porkchop canvas
    PlotHelpers.renderPorkchopContour('modG-canvas-porkchop', pc);

    // Propagate heliocentric transfer trajectory via RK4
    this._renderTransferArc(opt);
    this.refreshGMATPreview();
  }

  _renderTransferArc(opt) {
    if (!this.scene) return;
    if (this.transferLine) {
      this.scene.remove(this.transferLine);
      this.transferLine.geometry.dispose();
      this.transferLine = null;
    }

    const state0 = [
      opt.depState.r.x, opt.depState.r.y, opt.depState.r.z,
      opt.lambert.v1.x, opt.lambert.v1.y, opt.lambert.v1.z
    ];
    const tofSec = opt.tofDays * 86400.0;
    const steps = 80;
    const dt = tofSec / steps;

    const traj = MathUtils.propagateRK4(
      (t, s) => {
        const r = new Vector3D(s[0], s[1], s[2]);
        const rMag = r.norm();
        const a = r.scale(-ASTRO_CONSTANTS.MU_SUN / Math.max(1.0, Math.pow(rMag, 3)));
        return [s[3], s[4], s[5], a.x, a.y, a.z];
      },
      0, state0, tofSec, dt
    );

    this.transferSamples = traj.map(p => this._scalePos(new Vector3D(p.state[0], p.state[1], p.state[2])));
    const geo = new THREE.BufferGeometry().setFromPoints(this.transferSamples);
    this.transferLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 2.5 }));
    this.scene.add(this.transferLine);

    if (!this.craftMesh) {
      this.craftMesh = SpacecraftModels.createCubeSat(0.62, 0x00f0ff);
      const plume = SpacecraftModels.createThrustPlume(0.5, 0x00f0ff);
      plume.position.set(0, -0.35, 0);
      this.craftMesh.add(plume);
      this.scene.add(this.craftMesh);
    }

    this.transferProgress = 0;
    this._positionPlanetsAtJD(opt.jdDep);
  }

  refreshGMATPreview() {
    const out = document.getElementById('modG-gmat-script-preview');
    if (typeof GMATBridge === 'undefined') return '';
    const modA = window.App && window.App.moduleA && window.App.moduleA.currentTransferResult;
    const script = GMATBridge.generateScript(
      this.currentResult ? `EARTH_TO_${this.currentResult.target}_IZZO` : 'LEO_TO_GEO_TRANSFER',
      modA ? { alt1: modA.alt1, alt2: modA.alt2, inc: modA.deltaInc, dv1: modA.hohmann.dv1, dv2: modA.hohmann.dv2 } : {}
    );
    if (out) out.value = script;
    return script;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    if (this.isAnimating && this.currentResult && this.transferSamples.length > 1) {
      this.transferProgress = (this.transferProgress + 0.0028) % 1.0;
      const idx = Math.min(this.transferSamples.length - 1, Math.floor(this.transferProgress * (this.transferSamples.length - 1)));
      if (this.craftMesh) {
        this.craftMesh.position.copy(this.transferSamples[idx]);
        SpacecraftModels.animateModel(this.craftMesh, Date.now() * 0.001);
      }
      const curJD = this.currentResult.opt.jdDep + this.transferProgress * this.currentResult.opt.tofDays;
      this._positionPlanetsAtJD(curJD);
    }

    for (const k of Object.keys(this.planets)) {
      if (k !== 'SUN' && this.planets[k]) {
        const p = this.planets[k];
        if (p.userData && p.userData.surface) p.userData.surface.rotation.y += 0.003;
        else p.rotation.y += 0.003;
      }
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  onWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleG_Controller;
}
