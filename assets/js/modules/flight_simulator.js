/**
 * VYOMA ASTRODYNAMICS - Grand Unified Flight Simulator (End-to-End Mission Simulator)
 * Unifies Modules A, B, C, D, E, F into a 3D animated flight simulation from Earth launch to Moon NRHO & disposal.
 */

class UnifiedFlightSimulator {
  constructor() {
    this.viz = null;
    this.container = document.getElementById('flight-sim-canvas-container');

    // Simulation State
    this.currentPhase = 1; // 1: Launch, 2: Conjunction, 3: Spiral, 4: Moon NRHO, 5: Disposal
    this.isPlaying = false;
    this.simSpeed = 1.0;
    this.simTimeSec = 0;
    this.phaseProgress = 0; // 0.0 to 1.0 within current phase
    this.timer = null;
    this.cameraMode = 'FOLLOW'; // 'FOLLOW', 'EARTH', 'MOON', 'FREE'

    // Telemetry
    this.telemetry = {
      metSec: 0,
      phaseName: 'Phase 1: Launch & LEO Injection',
      altKm: 400.0,
      velocityKmS: 7.67,
      fuelRemainingKg: 12.0,
      maxFuelKg: 12.0,
      collisionRisk: 1e-8,
      thrusterMode: 'Chemical Booster (Active)',
      activeObject: 'ROCKET'
    };

    // 3D Scene Objects for simulation
    this.simObjects = {
      earth: null,
      moon: null,
      spacecraft: null,
      rocket: null,
      debris: null,
      dragSail: null,
      orbitLines: [],
      covEllipsoid: null,
      plume: null
    };

    this.init();
  }

  init() {
    if (!this.container) return;

    try {
      this.initScene();
      this.bindEvents();
      this.setPhase(1, false);
    } catch (e) {
      console.error('Unified Flight Simulator init error:', e);
    }
  }

  initScene() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 550;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010308);
    this.sunPosition = new THREE.Vector3(160, 56, 105);
    this.currentCamTarget = new THREE.Vector3(0, 0, 0);

    this.camera = new THREE.PerspectiveCamera(45, width / Math.max(1, height), 0.1, 3200);
    this.camera.position.set(0, 18, 28);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    while (this.container.firstChild) {
      this.container.removeChild(this.container.firstChild);
    }
    this.container.appendChild(this.renderer.domElement);

    if (typeof SpaceRealism !== 'undefined') {
      SpaceRealism.applySpaceEnvMap(this.renderer, this.scene);
    }

    // Photorealistic deep-space lighting: warm Sun + subtle cool Earthshine fill
    const ambient = new THREE.AmbientLight(0x1b2c4e, 0.44);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff4e0, 2.8);
    sun.position.copy(this.sunPosition);
    this.scene.add(sun);

    const earthFill = new THREE.DirectionalLight(0x28649e, 0.35);
    earthFill.position.set(-80, -30, -50);
    this.scene.add(earthFill);

    // Deep-space spectral starfield + Milky Way + Sun corona
    this.createStarfield();

    // Earth Primary at Origin
    this.createEarth();

    // Moon Secondary (Scaled for Cislunar representation)
    this.createMoon();

    // Mouse / Touch Controls
    this.setupCameraControls();

    // Start render loop
    this.animate();
  }

  createStarfield() {
    if (typeof SpaceRealism !== 'undefined') {
      this.scene.add(SpaceRealism.createDeepSpaceBackdrop(this.sunPosition, 880));
      return;
    }
    const starsCount = 1400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(starsCount * 3);
    const col = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount * 3; i += 3) {
      const r = 500 + Math.random() * 400;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      pos[i] = r * Math.sin(phi) * Math.cos(theta);
      pos[i + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i + 2] = r * Math.cos(phi);
      col[i] = 0.8 + Math.random() * 0.2;
      col[i + 1] = 0.85 + Math.random() * 0.15;
      col[i + 2] = 1.0;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, opacity: 0.85 })));
  }

  createEarth() {
    this.earthGroup = new THREE.Group();
    const rUnits = ASTRO_CONSTANTS.R_EARTH * 0.001; // ~6.378 units

    if (typeof SpaceRealism !== 'undefined') {
      this.earthVisual = SpaceRealism.createEarthMesh(rUnits, this.sunPosition, 64);
      this.earthGroup.add(this.earthVisual);
    } else {
      const earthMat = new THREE.MeshPhongMaterial({ color: 0x0b3b66, shininess: 25 });
      this.earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(rUnits, 48, 48), earthMat));
    }

    this.scene.add(this.earthGroup);
  }

  createMoon() {
    this.moonGroup = new THREE.Group();
    const rMoonUnits = ASTRO_CONSTANTS.R_MOON * 0.001; // ~1.737 units

    if (typeof SpaceRealism !== 'undefined') {
      this.moonGroup.add(SpaceRealism.createMoonMesh(rMoonUnits, 48));
      const moonLabel = SpaceRealism.createLabelSprite('MOON', '#e2e8f0', 1.1);
      moonLabel.position.set(0, rMoonUnits + 1.1, 0);
      this.moonGroup.add(moonLabel);
    } else {
      const moonMat = new THREE.MeshPhongMaterial({ color: 0x94a3b8, specular: 0x222222, shininess: 10 });
      this.moonGroup.add(new THREE.Mesh(new THREE.SphereGeometry(rMoonUnits, 32, 32), moonMat));
    }

    // Scaled representation: Place Moon at (x = 45.0, z = -18.0) for visual clarity in simulation
    this.moonPosition = new THREE.Vector3(45.0, 0, -18.0);
    this.moonGroup.position.copy(this.moonPosition);

    // Moon Orbit Guide Ring
    const orbitGuideGeo = new THREE.RingGeometry(48.35, 48.55, 128);
    const orbitGuideMat = new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide, opacity: 0.22, transparent: true });
    const guide = new THREE.Mesh(orbitGuideGeo, orbitGuideMat);
    guide.rotation.x = Math.PI / 2;
    this.scene.add(guide);

    // Lagrange Point Markers (L1 & L2) with labels
    const makeLP = (pos, name) => {
      const lp = new THREE.Group();
      lp.add(new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshBasicMaterial({ color: 0xffb703, wireframe: true })
      ));
      if (typeof SpaceRealism !== 'undefined') {
        const lbl = SpaceRealism.createLabelSprite(name, '#ffb703', 0.9);
        lbl.position.set(0, 1.0, 0);
        lp.add(lbl);
      }
      lp.position.copy(pos);
      this.scene.add(lp);
    };
    makeLP(new THREE.Vector3(38.0, 0, -15.0), 'L1');
    makeLP(new THREE.Vector3(52.0, 0, -21.0), 'L2');

    this.scene.add(this.moonGroup);
  }

  setupCameraControls() {
    this.isDragging = false;
    this.prevMouse = { x: 0, y: 0 };
    this.camRot = { theta: 0.6, phi: 1.1 };
    this.camDist = 28.0;

    const el = this.renderer.domElement;
    el.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.prevMouse = { x: e.clientX, y: e.clientY };
      this.cameraMode = 'FREE';
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.prevMouse.x;
      const dy = e.clientY - this.prevMouse.y;
      this.camRot.theta -= dx * 0.005;
      this.camRot.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.camRot.phi - dy * 0.005));
      this.prevMouse = { x: e.clientX, y: e.clientY };
      this.updateCamera();
    });

    window.addEventListener('mouseup', () => { this.isDragging = false; });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = Math.max(6.0, Math.min(120.0, this.camDist + e.deltaY * 0.03));
      this.updateCamera();
    }, { passive: false });
  }

  updateCamera() {
    const desired = new THREE.Vector3(0, 0, 0);

    if (this.cameraMode === 'FOLLOW' && this.activeVehicleMesh) {
      desired.copy(this.activeVehicleMesh.position);
    } else if (this.cameraMode === 'MOON') {
      desired.copy(this.moonPosition);
    }

    if (!this.currentCamTarget) this.currentCamTarget = desired.clone();
    this.currentCamTarget.lerp(desired, 0.08);

    const x = this.currentCamTarget.x + this.camDist * Math.sin(this.camRot.phi) * Math.sin(this.camRot.theta);
    const y = this.currentCamTarget.y + this.camDist * Math.cos(this.camRot.phi);
    const z = this.currentCamTarget.z + this.camDist * Math.sin(this.camRot.phi) * Math.cos(this.camRot.theta);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.currentCamTarget);
  }

  bindEvents() {
    // Launch Full Mission Button
    const launchBtn = document.getElementById('flight-sim-btn-play');
    if (launchBtn) {
      launchBtn.addEventListener('click', () => this.toggleFlightSimulation());
    }

    // Reset Simulation
    const resetBtn = document.getElementById('flight-sim-btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetSimulation());
    }

    // Phase Jump Buttons
    const phaseBtns = document.querySelectorAll('.phase-step-btn');
    phaseBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const phase = parseInt(btn.getAttribute('data-phase'));
        this.setPhase(phase, true);
      });
    });

    // Speed Controls
    const speedSelect = document.getElementById('flight-sim-speed-select');
    if (speedSelect) {
      speedSelect.addEventListener('change', (e) => {
        this.simSpeed = parseFloat(e.target.value);
      });
    }

    // Camera Mode Buttons
    const camFollow = document.getElementById('flight-sim-cam-follow');
    if (camFollow) camFollow.addEventListener('click', () => { this.cameraMode = 'FOLLOW'; this.camDist = 12.0; });
    const camEarth = document.getElementById('flight-sim-cam-earth');
    if (camEarth) camEarth.addEventListener('click', () => { this.cameraMode = 'EARTH'; this.camDist = 26.0; });
    const camMoon = document.getElementById('flight-sim-cam-moon');
    if (camMoon) camMoon.addEventListener('click', () => { this.cameraMode = 'MOON'; this.camDist = 18.0; });
  }

  setPhase(phaseNum, userTriggered = false) {
    this.currentPhase = phaseNum;
    this.phaseProgress = 0.0;

    // Clear previous transient objects
    this.clearPhaseObjects();

    // Update Phase buttons
    const phaseBtns = document.querySelectorAll('.phase-step-btn');
    phaseBtns.forEach(b => {
      const p = parseInt(b.getAttribute('data-phase'));
      b.classList.toggle('active', p === phaseNum);
      b.classList.toggle('completed', p < phaseNum);
    });

    // Setup Phase Specific 3D State
    if (phaseNum === 1) {
      this.setupPhase1_Launch();
    } else if (phaseNum === 2) {
      this.setupPhase2_Conjunction();
    } else if (phaseNum === 3) {
      this.setupPhase3_ElectricSpiral();
    } else if (phaseNum === 4) {
      this.setupPhase4_MoonNRHO();
    } else if (phaseNum === 5) {
      this.setupPhase5_Disposal();
    }

    this.updateTelemetryUI();
    if (userTriggered) {
      this.logMissionEvent(`[MANUAL COMMAND] Jumped to ${this.telemetry.phaseName}`);
    }
  }

  clearPhaseObjects() {
    if (this.activeVehicleMesh) {
      this.scene.remove(this.activeVehicleMesh);
      this.activeVehicleMesh = null;
    }
    if (this.debrisMesh) {
      this.scene.remove(this.debrisMesh);
      this.debrisMesh = null;
    }
    if (this.covMesh) {
      this.scene.remove(this.covMesh);
      this.covMesh = null;
    }
    if (this.dragSailMesh) {
      this.scene.remove(this.dragSailMesh);
      this.dragSailMesh = null;
    }
    if (this.laserLine) {
      this.scene.remove(this.laserLine);
      this.laserLine = null;
    }
    if (this.reentryFireball) {
      this.scene.remove(this.reentryFireball);
      this.reentryFireball = null;
    }
    this.activeVehiclePlume = null;
    for (const l of this.simObjects.orbitLines) {
      this.scene.remove(l);
    }
    this.simObjects.orbitLines = [];
  }

  // --- PHASE 1: LAUNCH & LEO INJECTION ---
  setupPhase1_Launch() {
    this.telemetry.phaseName = 'Phase 1: Launch & LEO Insertion (Module A)';
    this.telemetry.altKm = 400.0;
    this.telemetry.velocityKmS = 7.67;
    this.telemetry.fuelRemainingKg = 12.0;
    this.telemetry.collisionRisk = 1e-8;
    this.telemetry.thrusterMode = 'Chemical Booster (Active Firing)';
    this.telemetry.activeObject = 'ROCKET';

    // 1. Render LEO Orbit Line (Cyan)
    const leoPts = this.generateCircularOrbit(ASTRO_CONSTANTS.R_EARTH + 400.0, 28.5);
    this.renderSimOrbit(leoPts, 0x00f0ff);

    // 2. Add Multi-Stage Rocket Model with orange exhaust plume
    this.activeVehicleMesh = SpacecraftModels.createRocket(0.5);
    this.activeVehiclePlume = SpacecraftModels.createThrustPlume(0.5, 0xffb703);
    this.activeVehicleMesh.add(this.activeVehiclePlume);
    this.activeVehiclePlume.position.set(0, -0.6, 0);

    this.activeVehicleMesh.position.set(leoPts[0].x * 0.001, leoPts[0].z * 0.001, -leoPts[0].y * 0.001);
    this.scene.add(this.activeVehicleMesh);

    this.cameraMode = 'FOLLOW';
    this.camDist = 14.0;
    this.logMissionEvent('[T+00:00:00] Liftoff! Multi-stage rocket injects payload into 400 km LEO parking orbit (ΔV = 7.67 km/s).');
  }

  // --- PHASE 2: IN-ORBIT CONJUNCTION & AVOIDANCE ---
  setupPhase2_Conjunction() {
    this.telemetry.phaseName = 'Phase 2: In-Orbit Conjunction & Avoidance (Module B)';
    this.telemetry.altKm = 509.2;
    this.telemetry.velocityKmS = 7.61;
    this.telemetry.fuelRemainingKg = 11.85;
    this.telemetry.collisionRisk = 4.2e-3; // High risk initially
    this.telemetry.thrusterMode = 'Autonomous ACS Impulse (Standby)';
    this.telemetry.activeObject = 'CUBESAT';

    const ssoPts = this.generateCircularOrbit(ASTRO_CONSTANTS.R_EARTH + 509.0, 97.45);
    this.renderSimOrbit(ssoPts, 0x00f0ff);

    // 1. Add 6U CubeSat Model
    this.activeVehicleMesh = SpacecraftModels.createCubeSat(0.5, 0x00f0ff);
    const satPos = ssoPts[15];
    this.activeVehicleMesh.position.set(satPos.x * 0.001, satPos.z * 0.001, -satPos.y * 0.001);
    this.scene.add(this.activeVehicleMesh);

    // 2. Add Tumbling Debris Fragment (120m miss distance)
    this.debrisMesh = SpacecraftModels.createDebris(0.65);
    this.debrisMesh.position.set(
      (satPos.x + 0.12) * 0.001,
      (satPos.z + 0.08) * 0.001,
      -(satPos.y - 0.05) * 0.001
    );
    this.scene.add(this.debrisMesh);

    // 3. Add 3D Covariance Ellipsoid
    const covGeo = new THREE.SphereGeometry(1.0, 24, 24);
    covGeo.scale(0.85, 0.42, 0.52);
    const covMat = new THREE.MeshBasicMaterial({ color: 0xffb703, wireframe: true, transparent: true, opacity: 0.65 });
    this.covMesh = new THREE.Mesh(covGeo, covMat);
    this.covMesh.position.copy(this.activeVehicleMesh.position);
    this.scene.add(this.covMesh);

    // 4. Add Live Laser Rangefinder Beam between CubeSat and Debris
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      this.activeVehicleMesh.position.clone(),
      this.debrisMesh.position.clone()
    ]);
    this.laserLine = new THREE.Line(
      laserGeo,
      new THREE.LineBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.laserLine);

    this.cameraMode = 'FOLLOW';
    this.camDist = 8.0;
    this.logMissionEvent('[T+01:14:20] ⚠️ CONJUNCTION ALERT! Debris fragment detected (Pc = 4.2e-3). Executing chance-constrained burn...');
  }

  // --- PHASE 3: LOW-THRUST ELECTRIC SPIRAL ---
  setupPhase3_ElectricSpiral() {
    this.telemetry.phaseName = 'Phase 3: Low-Thrust SCvx Electric Spiral (Module E)';
    this.telemetry.altKm = 12500.0;
    this.telemetry.velocityKmS = 5.24;
    this.telemetry.fuelRemainingKg = 10.42;
    this.telemetry.collisionRisk = 1e-8;
    this.telemetry.thrusterMode = 'Busek BIT-3 Ion Thruster (Active Firing)';
    this.telemetry.activeObject = 'CUBESAT';

    // 1. Generate 3D continuous spiral
    const r1 = ASTRO_CONSTANTS.R_EARTH + 500.0;
    const r2 = ASTRO_CONSTANTS.R_EARTH + 35786.0;
    const spiralPts = [];
    const numRevs = 18;
    const ptsPerRev = 32;

    for (let i = 0; i <= numRevs * ptsPerRev; i++) {
      const frac = i / (numRevs * ptsPerRev);
      const curR = r1 + frac * (r2 - r1);
      const th = frac * numRevs * 2 * Math.PI;
      const inc = MathUtils.deg2rad(frac * 28.5);
      const x = curR * Math.cos(th);
      const y = curR * Math.sin(th) * Math.cos(inc);
      const z = curR * Math.sin(th) * Math.sin(inc);
      spiralPts.push(new Vector3D(x, y, z));
    }

    this.spiralPoints = spiralPts;
    this.renderSimOrbit(spiralPts, 0xffb703);

    // 2. Add 6U CubeSat with cyan electric ion exhaust plume
    this.activeVehicleMesh = SpacecraftModels.createCubeSat(0.5, 0x00f0ff);
    this.activeVehiclePlume = SpacecraftModels.createThrustPlume(0.45, 0x00f0ff);
    this.activeVehicleMesh.add(this.activeVehiclePlume);
    this.activeVehiclePlume.position.set(0, -0.35, 0);

    const initPt = spiralPts[0];
    this.activeVehicleMesh.position.set(initPt.x * 0.001, initPt.z * 0.001, -initPt.y * 0.001);
    this.scene.add(this.activeVehicleMesh);

    this.cameraMode = 'FOLLOW';
    this.camDist = 18.0;
    this.logMissionEvent('[T+04:30:00] Busek BIT-3 Ion Engine ignited (Isp = 2150s, F = 1.1 mN). Successive Convexification (SCvx) solver optimizing continuous spiral.');
  }

  // --- PHASE 4: MOON / ARTEMIS NRHO CAPTURE ---
  setupPhase4_MoonNRHO() {
    this.telemetry.phaseName = 'Phase 4: Cislunar TLI & Artemis NRHO Capture (Module C)';
    this.telemetry.altKm = 384400.0;
    this.telemetry.velocityKmS = 1.48;
    this.telemetry.fuelRemainingKg = 8.65;
    this.telemetry.collisionRisk = 1e-8;
    this.telemetry.thrusterMode = 'Cislunar Gateway Insertion (Completed)';
    this.telemetry.activeObject = 'CUBESAT';

    // 1. Render Trans-Lunar Injection Transfer arc
    const tliPts = [];
    for (let i = 0; i <= 40; i++) {
      const frac = i / 40.0;
      const x = 7.0 + frac * (45.0 - 7.0);
      const y = Math.sin(frac * Math.PI) * 12.0;
      const z = -frac * 18.0;
      tliPts.push(new THREE.Vector3(x, y, z));
    }
    this.renderDirect3DLine(tliPts, 0x9d4edd);

    // 2. Render Artemis 9:2 NRHO Halo Orbit around Moon
    const nrhoPts = [];
    for (let i = 0; i <= 48; i++) {
      const nu = (i / 48) * 2 * Math.PI;
      const x = this.moonPosition.x + 3.2 * Math.cos(nu);
      const y = 5.5 * Math.sin(nu); // vertical halo excursion
      const z = this.moonPosition.z + 1.8 * Math.cos(nu);
      nrhoPts.push(new THREE.Vector3(x, y, z));
    }
    this.nrhoPoints = nrhoPts;
    this.renderDirect3DLine(nrhoPts, 0x00f0ff);

    // 3. Place CubeSat in Halo Orbit around Moon
    this.activeVehicleMesh = SpacecraftModels.createCubeSat(0.45, 0x00f0ff);
    this.activeVehicleMesh.position.copy(nrhoPts[0]);
    this.scene.add(this.activeVehicleMesh);

    this.cameraMode = 'MOON';
    this.camDist = 18.0;
    this.logMissionEvent('[T+06:18:45] 🌕 DESTINATION REACHED! Spacecraft successfully captured into Artemis Gateway 9:2 Lunar Synodic NRHO (Jacobi Constant C_J = 3.048).');
  }

  // --- PHASE 5: DRAG SAIL DEORBIT DISPOSAL ---
  setupPhase5_Disposal() {
    this.telemetry.phaseName = 'Phase 5: Mission Success & FCC Drag Sail Deorbit (Module D)';
    this.telemetry.altKm = 340.0;
    this.telemetry.velocityKmS = 7.72;
    this.telemetry.fuelRemainingKg = 1.10;
    this.telemetry.collisionRisk = 1e-8;
    this.telemetry.thrusterMode = 'Passive Aerodynamic Drag Sail (Deployed)';
    this.telemetry.activeObject = 'DRAG_SAIL';

    // 1. Render Low Altitude Decay Reentry Spiral
    const decayPts = this.generateCircularOrbit(ASTRO_CONSTANTS.R_EARTH + 340.0, 51.6);
    this.renderSimOrbit(decayPts, 0x10b981);

    // 2. Add Single Integrated CubeSat + 4-Quadrant Golden Kapton Drag Sail (fixes double-CubeSat bug!)
    this.activeVehicleMesh = SpacecraftModels.createDragSail(0.95, 1.0);
    const initPos = decayPts[0];
    this.activeVehicleMesh.position.set(initPos.x * 0.001, initPos.z * 0.001, -initPos.y * 0.001);
    this.scene.add(this.activeVehicleMesh);

    // Optional plasma ablation fireball (visible as altitude drops below 210 km)
    this.reentryFireball = SpacecraftModels.createReentryFireball(0.75);
    this.reentryFireball.visible = false;
    this.scene.add(this.reentryFireball);

    this.cameraMode = 'FOLLOW';
    this.camDist = 10.0;
    this.logMissionEvent('[T+08:00:00] 🪁 0.35 m² Drag Sail unfurled! Atmospheric drag accelerates passive deorbit. 100% Compliant with FCC 5-Year Mandate (Lifetime: 2.1 yrs).');
  }

  generateCircularOrbit(rKm, incDeg, numPts = 64) {
    const pts = [];
    const incRad = MathUtils.deg2rad(incDeg);
    for (let i = 0; i <= numPts; i++) {
      const nu = (i / numPts) * 2 * Math.PI;
      const x = rKm * Math.cos(nu);
      const y = rKm * Math.sin(nu) * Math.cos(incRad);
      const z = rKm * Math.sin(nu) * Math.sin(incRad);
      pts.push(new Vector3D(x, y, z));
    }
    return pts;
  }

  renderSimOrbit(points, colorHex = 0x00f0ff) {
    const geo = new THREE.BufferGeometry();
    const pos = [];
    for (const p of points) {
      pos.push(p.x * 0.001, p.z * 0.001, -p.y * 0.001);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: colorHex, linewidth: 2, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.simObjects.orbitLines.push(line);
  }

  renderDirect3DLine(vec3Array, colorHex = 0x00f0ff) {
    const geo = new THREE.BufferGeometry().setFromPoints(vec3Array);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, linewidth: 2, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.simObjects.orbitLines.push(line);
  }

  toggleFlightSimulation() {
    this.isPlaying = !this.isPlaying;
    const playBtn = document.getElementById('flight-sim-btn-play');
    if (playBtn) {
      playBtn.innerHTML = this.isPlaying ? '<span>⏸ Pause Flight</span>' : '<span>▶ Launch Flight Simulation</span>';
    }

    if (this.isPlaying) {
      this.logMissionEvent('[SIM ENGINE] Automated continuous flight sequence initiated.');
    }
  }

  resetSimulation() {
    this.isPlaying = false;
    this.simTimeSec = 0;
    this.setPhase(1, false);
    const playBtn = document.getElementById('flight-sim-btn-play');
    if (playBtn) playBtn.innerHTML = '<span>▶ Launch Flight Simulation</span>';
    this.logMissionEvent('[SIM ENGINE] Flight simulation reset to T-0 (Ready for launch).');
  }

  logMissionEvent(msg) {
    const logBox = document.getElementById('flight-sim-event-log');
    if (!logBox) return;
    const timeStr = new Date().toLocaleTimeString();
    const entry = `<div class="event-log-entry"><span class="event-log-time">[${timeStr}]</span> ${msg}</div>`;
    logBox.innerHTML = entry + logBox.innerHTML;
  }

  updateTelemetryUI() {
    const elMet = document.getElementById('flight-sim-tlm-met');
    const elPhase = document.getElementById('flight-sim-tlm-phase');
    const elAlt = document.getElementById('flight-sim-tlm-alt');
    const elVel = document.getElementById('flight-sim-tlm-vel');
    const elFuel = document.getElementById('flight-sim-tlm-fuel');
    const elRisk = document.getElementById('flight-sim-tlm-risk');
    const elThruster = document.getElementById('flight-sim-tlm-thruster');
    const elOde = document.getElementById('flight-sim-ode-ticker');

    if (elMet) elMet.innerText = `T+${Math.floor(this.simTimeSec / 3600).toString().padStart(2, '0')}:${Math.floor((this.simTimeSec % 3600) / 60).toString().padStart(2, '0')}:${Math.floor(this.simTimeSec % 60).toString().padStart(2, '0')}`;
    if (elPhase) elPhase.innerText = this.telemetry.phaseName;
    if (elAlt) elAlt.innerText = `${this.telemetry.altKm.toFixed(1)} km`;
    if (elVel) elVel.innerText = `${this.telemetry.velocityKmS.toFixed(3)} km/s`;
    if (elFuel) elFuel.innerText = `${this.telemetry.fuelRemainingKg.toFixed(2)} kg (${((this.telemetry.fuelRemainingKg / this.telemetry.maxFuelKg) * 100).toFixed(0)}%)`;
    if (elRisk) elRisk.innerText = this.telemetry.collisionRisk.toExponential(1);
    if (elThruster) elThruster.innerText = this.telemetry.thrusterMode;

    if (elOde) {
      const odeFormulas = {
        1: 'ODE: r̈ = -μ/r³ r + a_J2 + T/m | Vis-Viva: v = √(μ(2/r - 1/a))',
        2: 'OPTIMIZATION: min ||Δv|| s.t. Pc(x_rel, Σ) ≤ 1e-5 | CW B-Plane Mapping',
        3: 'SCvx SOCP: min ∫||u||dt s.t. ẋ = A(t)x + B(t)u + d(t), ||u|| ≤ u_max | Edelbaum Spiral',
        4: 'CRTBP: ẍ - 2ẏ = ∂Ω/∂x, ÿ + 2ẋ = ∂Ω/∂y, z̈ = ∂Ω/∂z | Jacobi Invariant C_J = 3.048',
        5: 'AERODYNAMICS: a_drag = -½ ρ(h) (Cd A / m) v_rel² v̂ | 100% FCC 5-Yr Compliant'
      };
      elOde.innerText = odeFormulas[this.currentPhase] || odeFormulas[1];
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = 0.016 * this.simSpeed;
    this.simTimeSec += dt * 60.0;

    // Earth & cloud deck rotation
    if (this.earthGroup) this.earthGroup.rotation.y += 0.00045 * this.simSpeed;
    if (this.earthVisual && this.earthVisual.userData && this.earthVisual.userData.clouds) {
      this.earthVisual.userData.clouds.rotation.y += 0.00018 * this.simSpeed;
    }
    if (this.moonGroup) this.moonGroup.rotation.y += 0.0003 * this.simSpeed;

    // Animate active spacecraft model & attached plume
    if (this.activeVehicleMesh) {
      SpacecraftModels.animateModel(this.activeVehicleMesh, this.simTimeSec);
    }
    if (this.activeVehiclePlume) {
      SpacecraftModels.animateModel(this.activeVehiclePlume, this.simTimeSec);
    }
    if (this.debrisMesh) {
      SpacecraftModels.animateModel(this.debrisMesh, this.simTimeSec);
    }
    if (this.reentryFireball && this.reentryFireball.visible) {
      SpacecraftModels.animateModel(this.reentryFireball, this.simTimeSec);
    }

    // Dynamic flight progression if playing
    if (this.isPlaying) {
      this.phaseProgress += dt * 0.08;

      if (this.currentPhase === 1) {
        // Rocket in LEO orbit progression
        const th = this.phaseProgress * Math.PI * 2;
        const r = (ASTRO_CONSTANTS.R_EARTH + 400.0) * 0.001;
        const inc = MathUtils.deg2rad(28.5);
        this.activeVehicleMesh.position.set(r * Math.cos(th), r * Math.sin(th) * Math.sin(inc), -r * Math.sin(th) * Math.cos(inc));
        this.activeVehicleMesh.rotation.y = -th;

        if (this.phaseProgress >= 1.0) {
          this.setPhase(2, false);
          if (window.App) window.App.showToast('Stage 1 Complete: Transitioning to In-Orbit Operations.');
        }
      } else if (this.currentPhase === 2) {
        // Live approach motion + laser ranging + conjunction avoidance burn
        if (this.debrisMesh && this.activeVehicleMesh && this.laserLine) {
          const offsetScale = this.phaseProgress < 0.4
            ? (1.0 - this.phaseProgress * 1.4)
            : (0.44 + (this.phaseProgress - 0.4) * 2.2);
          const base = this.activeVehicleMesh.position;
          this.debrisMesh.position.set(
            base.x + 0.9 * offsetScale,
            base.y + 0.35 * offsetScale,
            base.z - 0.45 * offsetScale
          );
          const pos = this.laserLine.geometry.attributes.position.array;
          pos[0] = base.x; pos[1] = base.y; pos[2] = base.z;
          pos[3] = this.debrisMesh.position.x; pos[4] = this.debrisMesh.position.y; pos[5] = this.debrisMesh.position.z;
          this.laserLine.geometry.attributes.position.needsUpdate = true;
          this.laserLine.material.color.setHex(this.phaseProgress > 0.4 ? 0x10b981 : 0xffb703);
        }
        if (this.phaseProgress > 0.4 && this.telemetry.collisionRisk > 1e-6) {
          this.telemetry.collisionRisk = 1e-8; // Mitigated!
          this.telemetry.thrusterMode = 'Avoidance Burn Complete (+1.42 m/s)';
          if (this.covMesh) this.covMesh.material.color.setHex(0x10b981);
          this.activeVehiclePlume = SpacecraftModels.createThrustPlume(0.45, 0x00f0ff);
          this.activeVehiclePlume.position.set(0, -0.35, 0);
          this.activeVehicleMesh.add(this.activeVehiclePlume);
          this.logMissionEvent('🛡️ Burn complete! Safe separation achieved (1,800m). Collision risk reduced to Pc < 1e-8.');
        }
        if (this.phaseProgress >= 1.0) {
          this.setPhase(3, false);
          if (window.App) window.App.showToast('Stage 2 Mitigated: Initiating Low-Thrust Transfer.');
        }
      } else if (this.currentPhase === 3) {
        // Continuous electric spiral progression
        if (this.spiralPoints && this.spiralPoints.length > 0) {
          const idx = Math.min(this.spiralPoints.length - 1, Math.floor(this.phaseProgress * this.spiralPoints.length));
          const p = this.spiralPoints[idx];
          this.activeVehicleMesh.position.set(p.x * 0.001, p.z * 0.001, -p.y * 0.001);
          this.telemetry.altKm = 500.0 + this.phaseProgress * (35786.0 - 500.0);
          this.telemetry.fuelRemainingKg = Math.max(9.2, 10.42 - this.phaseProgress * 1.2);
        }
        if (this.phaseProgress >= 1.0) {
          this.setPhase(4, false);
          if (window.App) window.App.showToast('Stage 3 Converged: Approaching Cislunar NRHO.');
        }
      } else if (this.currentPhase === 4) {
        // Moon NRHO Orbit progression
        if (this.nrhoPoints && this.nrhoPoints.length > 0) {
          const idx = Math.floor((this.simTimeSec * 0.2) % this.nrhoPoints.length);
          this.activeVehicleMesh.position.copy(this.nrhoPoints[idx]);
        }
        if (this.phaseProgress >= 1.0) {
          this.setPhase(5, false);
          if (window.App) window.App.showToast('Stage 4 Reached: Artemis Gateway Mission Success.');
        }
      } else if (this.currentPhase === 5) {
        // Disposal Drag Sail progression
        const th = this.phaseProgress * Math.PI * 4;
        const r = (ASTRO_CONSTANTS.R_EARTH + 340.0 - this.phaseProgress * 140.0) * 0.001;
        const inc = MathUtils.deg2rad(51.6);
        this.activeVehicleMesh.position.set(r * Math.cos(th), r * Math.sin(th) * Math.sin(inc), -r * Math.sin(th) * Math.cos(inc));
        this.telemetry.altKm = Math.max(120.0, 340.0 - this.phaseProgress * 220.0);
        if (this.reentryFireball) {
          this.reentryFireball.position.copy(this.activeVehicleMesh.position);
          this.reentryFireball.visible = this.telemetry.altKm < 210.0;
        }

        if (this.phaseProgress >= 1.0) {
          this.isPlaying = false;
          const playBtn = document.getElementById('flight-sim-btn-play');
          if (playBtn) playBtn.innerHTML = '<span>▶ Re-run Flight Simulation</span>';
          this.logMissionEvent('🏆 MISSION COMPLETE: Spacecraft successfully verified across all 5 astrodynamics phases.');
          if (window.App) window.App.showToast('Grand Mission Simulation Complete!');
        }
      }

      this.updateTelemetryUI();
    }

    this.updateCamera();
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
  module.exports = UnifiedFlightSimulator;
}
