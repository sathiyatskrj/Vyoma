/**
 * VYOMA ASTRODYNAMICS - Cislunar CRTBP 3D Visualizer (Three.js)
 * Earth-Moon Synodic & Inertial Frames, Lagrange Points (L1-L5), Halo/NRHO Orbits,
 * Zero-Velocity Curves (Hill's Regions) & Invariant Manifold Tubes (W^S / W^U)
 */

class CRTBPVisualizer3D {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.crtbp = new CRTBP();
    this.trajectoryLines = [];
    this.manifoldLines = [];
    this.zvcLines = [];
    this.lpMarkers = [];
    this.satelliteModel = null;
    this.earthMesh = null;
    this.moonMesh = null;
    this.grid = null;

    this.frameMode = 'SYNODIC'; // 'SYNODIC' or 'INERTIAL'
    this.SCALE = 20.0; // 1 dimensionless unit = 20 scene units
    this.cameraRotation = { theta: 0.5, phi: 1.0 };
    this.cameraDistance = 35.0;
    this.isDragging = false;
    this.prevMousePos = { x: 0, y: 0 };
    this.simTime = 0.0;
    this.currentTrajectory = [];

    this.init();
  }

  init() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 550;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010308);
    this.sunPosition = new THREE.Vector3(120, 42, 85);

    this.camera = new THREE.PerspectiveCamera(45, width / Math.max(1, height), 0.1, 1800);
    this.updateCamera();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Clear any existing children
    while (this.container.firstChild) {
      this.container.removeChild(this.container.firstChild);
    }
    this.container.appendChild(this.renderer.domElement);

    if (typeof SpaceRealism !== 'undefined') {
      SpaceRealism.applySpaceEnvMap(this.renderer, this.scene);
      this.scene.add(SpaceRealism.createDeepSpaceBackdrop(this.sunPosition, 520));
    }

    // Crisp space lighting for Earth-Moon system
    const ambient = new THREE.AmbientLight(0x1b2c4e, 0.45);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfff4e0, 2.75);
    dirLight.position.copy(this.sunPosition);
    this.scene.add(dirLight);

    // Subtle cool Earthshine bounce light so lunar dark side shows faint maria detail
    const earthBounce = new THREE.DirectionalLight(0x28649e, 0.25);
    earthBounce.position.set(-40, 10, -20);
    this.scene.add(earthBounce);

    // Subtle Polar Synodic Reference Grid & Moon Orbit Circle
    this.grid = new THREE.Group();
    const polarGrid = new THREE.PolarGridHelper(28, 12, 8, 96, 0x1e3a5f, 0x0f2238);
    polarGrid.position.y = -0.02;
    this.grid.add(polarGrid);

    // Rotating Earth-Moon syzygy axis line
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-24, 0, 0),
      new THREE.Vector3(26, 0, 0)
    ]);
    this.syzygyLine = new THREE.Line(
      axisGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 })
    );
    this.scene.add(this.syzygyLine);
    this.scene.add(this.grid);

    // Lunar orbit guide ring (radius ≈ 1.0 DU = this.SCALE)
    const moonOrbitPts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      moonOrbitPts.push(new THREE.Vector3(
        (1.0 - this.crtbp.mu) * this.SCALE * Math.cos(a),
        0,
        -(1.0 - this.crtbp.mu) * this.SCALE * Math.sin(a)
      ));
    }
    const moonOrbitGeo = new THREE.BufferGeometry().setFromPoints(moonOrbitPts);
    this.moonOrbitRing = new THREE.Line(
      moonOrbitGeo,
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.22 })
    );
    this.scene.add(this.moonOrbitRing);

    // Create Photorealistic Earth and Moon
    this.createPrimaries();

    // Create Lagrange Point Markers (L1 - L5) with crisp labels
    this.createLagrangePointMarkers();

    this.setupControls();
    this.animate();
  }

  createPrimaries() {
    // Earth at (-mu, 0, 0)
    const xEarth = -this.crtbp.mu * this.SCALE;
    if (typeof SpaceRealism !== 'undefined') {
      this.earthMesh = SpaceRealism.createEarthMesh(1.45, this.sunPosition, 48);
      this.earthLabel = SpaceRealism.createLabelSprite('EARTH', '#38bdf8', 0.9);
      this.earthLabel.position.set(0, 2.25, 0);
      this.earthMesh.add(this.earthLabel);
    } else {
      const earthGeo = new THREE.SphereGeometry(1.4, 32, 32);
      const earthMat = new THREE.MeshPhongMaterial({ color: 0x0ea5e9, emissive: 0x001e3d, shininess: 25 });
      this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    }
    this.earthMesh.position.set(xEarth, 0, 0);
    this.scene.add(this.earthMesh);

    // Moon at (1-mu, 0, 0)
    const xMoon = (1.0 - this.crtbp.mu) * this.SCALE;
    if (typeof SpaceRealism !== 'undefined') {
      this.moonMesh = SpaceRealism.createMoonMesh(0.62, 48);
      this.moonLabel = SpaceRealism.createLabelSprite('MOON', '#e2e8f0', 0.8);
      this.moonLabel.position.set(0, 1.35, 0);
      this.moonMesh.add(this.moonLabel);
    } else {
      const moonGeo = new THREE.SphereGeometry(0.55, 32, 32);
      const moonMat = new THREE.MeshPhongMaterial({ color: 0xd1d5db, emissive: 0x1e293b, shininess: 10 });
      this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    }
    this.moonMesh.position.set(xMoon, 0, 0);
    this.scene.add(this.moonMesh);
  }

  createLagrangePointMarkers() {
    const lps = this.crtbp.lagrangePoints;
    const lpKeys = ['L1', 'L2', 'L3', 'L4', 'L5'];

    for (const k of lpKeys) {
      const p = lps[k];
      const baseX = p.x * this.SCALE;
      const baseY = p.z * this.SCALE;
      const baseZ = -p.y * this.SCALE;
      const isCollinear = k === 'L1' || k === 'L2';
      const hexColor = isCollinear ? 0xffb703 : 0xa855f7;
      const cssColor = isCollinear ? '#ffb703' : '#c084fc';

      const holder = new THREE.Group();
      const geo = new THREE.OctahedronGeometry(isCollinear ? 0.28 : 0.22, 0);
      const mat = new THREE.MeshBasicMaterial({ color: hexColor, wireframe: true });
      const marker = new THREE.Mesh(geo, mat);
      holder.add(marker);

      if (typeof SpaceRealism !== 'undefined') {
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: SpaceRealism.getGlowSprite(),
          color: hexColor,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        halo.scale.set(1.1, 1.1, 1);
        holder.add(halo);

        const label = SpaceRealism.createLabelSprite(k, cssColor, 0.72);
        label.position.set(0, 0.78, 0);
        holder.add(label);
      }

      holder.position.set(baseX, baseY, baseZ);
      this.scene.add(holder);
      this.lpMarkers.push({ mesh: marker, holder, name: k, basePos: p });
    }
  }

  setFrameMode(mode) {
    this.frameMode = mode;
    if (this.grid) {
      this.grid.visible = (mode === 'SYNODIC');
    }
  }

  clearTrajectories() {
    for (const l of this.trajectoryLines) {
      this.scene.remove(l);
      if (l.geometry) l.geometry.dispose();
      if (l.material) l.material.dispose();
    }
    this.trajectoryLines = [];
  }

  clearManifolds() {
    for (const l of this.manifoldLines) {
      this.scene.remove(l);
      if (l.geometry) l.geometry.dispose();
      if (l.material) l.material.dispose();
    }
    this.manifoldLines = [];
  }

  clearZVC() {
    for (const l of this.zvcLines) {
      this.scene.remove(l);
      if (l.geometry) l.geometry.dispose();
      if (l.material) l.material.dispose();
    }
    this.zvcLines = [];
  }

  renderTrajectory(trajectory, colorHex = 0x00f0ff) {
    this.currentTrajectory = trajectory;
    const pts = [];

    for (let i = 0; i < trajectory.length; i++) {
      const s = trajectory[i].state;
      let x = s[0];
      let y = s[1];
      let z = s[2];

      if (this.frameMode === 'INERTIAL') {
        const t = trajectory[i].t;
        const cosT = Math.cos(t);
        const sinT = Math.sin(t);
        const xi = x * cosT - y * sinT;
        const yi = x * sinT + y * cosT;
        x = xi;
        y = yi;
      }

      pts.push(new THREE.Vector3(x * this.SCALE, z * this.SCALE, -y * this.SCALE));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, linewidth: 2.5 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.trajectoryLines.push(line);
  }

  renderManifoldStreams(haloState, showStable = true, showUnstable = true) {
    this.clearManifolds();
    if (!haloState) return;

    const eps = 1e-4;
    // Generate manifold perturbations
    const numStreams = 8;
    for (let i = 0; i < numStreams; i++) {
      const phase = (i / numStreams) * 2 * Math.PI;
      const pertState = [
        haloState[0] + Math.cos(phase) * eps,
        haloState[1] + Math.sin(phase) * eps,
        haloState[2] + Math.cos(phase) * eps * 0.5,
        haloState[3] + Math.cos(phase) * eps * 0.1,
        haloState[4] + Math.sin(phase) * eps * 0.1,
        haloState[5]
      ];

      // Unstable departure stream (Red/Orange)
      if (showUnstable) {
        const uTraj = this.crtbp.propagate(pertState, 2.5, 0.02);
        const uPts = uTraj.map(p => new THREE.Vector3(p.state[0] * this.SCALE, p.state[2] * this.SCALE, -p.state[1] * this.SCALE));
        const uGeo = new THREE.BufferGeometry().setFromPoints(uPts);
        const uMat = new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.35 });
        const uLine = new THREE.Line(uGeo, uMat);
        this.scene.add(uLine);
        this.manifoldLines.push(uLine);
      }

      // Stable arrival stream (Emerald Green)
      if (showStable) {
        const sState = [...pertState];
        sState[3] = -sState[3]; sState[4] = -sState[4]; sState[5] = -sState[5];
        const sTraj = this.crtbp.propagate(sState, 2.5, 0.02);
        const sPts = sTraj.map(p => new THREE.Vector3(p.state[0] * this.SCALE, p.state[2] * this.SCALE, -p.state[1] * this.SCALE));
        const sGeo = new THREE.BufferGeometry().setFromPoints(sPts);
        const sMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.35 });
        const sLine = new THREE.Line(sGeo, sMat);
        this.scene.add(sLine);
        this.manifoldLines.push(sLine);
      }
    }
  }

  renderZeroVelocityCurves(cjTarget) {
    this.clearZVC();
    const cj = (typeof cjTarget === 'number' && !isNaN(cjTarget)) ? cjTarget : 3.12;

    if (typeof SpaceRealism !== 'undefined') {
      // Authentic Hill's Forbidden Realm iso-contours via Marching Squares on 2Ω(x,y) = C_J
      const segments = SpaceRealism.computeZVCContours(
        this.crtbp.mu,
        cj,
        { xMin: -1.45, xMax: 1.45, yMin: -1.35, yMax: 1.35 },
        96, 88
      );
      if (segments.length > 0) {
        const verts = new Float32Array(segments.length * 6);
        for (let i = 0; i < segments.length; i++) {
          const s = segments[i];
          verts[i * 6 + 0] = s[0] * this.SCALE;
          verts[i * 6 + 1] = 0;
          verts[i * 6 + 2] = -s[1] * this.SCALE;
          verts[i * 6 + 3] = s[2] * this.SCALE;
          verts[i * 6 + 4] = 0;
          verts[i * 6 + 5] = -s[3] * this.SCALE;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        const mat = new THREE.LineBasicMaterial({
          color: 0xffb703,
          transparent: true,
          opacity: 0.42
        });
        const lines = new THREE.LineSegments(geo, mat);
        this.scene.add(lines);
        this.zvcLines.push(lines);
        return;
      }
    }
  }

  setSatellitePosition(state, t = 0) {
    let x = state[0];
    let y = state[1];
    let z = state[2];

    if (this.frameMode === 'INERTIAL') {
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);
      const xi = x * cosT - y * sinT;
      const yi = x * sinT + y * cosT;
      x = xi;
      y = yi;
    }

    const posX = x * this.SCALE;
    const posY = z * this.SCALE;
    const posZ = -y * this.SCALE;

    if (!this.satelliteModel) {
      this.satelliteModel = SpacecraftModels.createCubeSat(0.6, 0x00f0ff);
      this.scene.add(this.satelliteModel);
    }
    this.satelliteModel.position.set(posX, posY, posZ);
  }

  setupControls() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.prevMousePos = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.prevMousePos.x;
      const dy = e.clientY - this.prevMousePos.y;

      this.cameraRotation.theta -= dx * 0.005;
      this.cameraRotation.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.cameraRotation.phi - dy * 0.005));

      this.prevMousePos = { x: e.clientX, y: e.clientY };
      this.updateCamera();
    });

    window.addEventListener('mouseup', () => { this.isDragging = false; });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cameraDistance = Math.max(5.0, Math.min(90.0, this.cameraDistance + e.deltaY * 0.02));
      this.updateCamera();
    }, { passive: false });
  }

  updateCamera() {
    const x = this.cameraDistance * Math.sin(this.cameraRotation.phi) * Math.sin(this.cameraRotation.theta);
    const y = this.cameraDistance * Math.cos(this.cameraRotation.phi);
    const z = this.cameraDistance * Math.sin(this.cameraRotation.phi) * Math.cos(this.cameraRotation.theta);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(10, 0, 0); // Focus near Moon / L1 / L2 region
  }

  onWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 550;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    if (this.frameMode === 'INERTIAL') {
      this.simTime += 0.008;
      const t = this.simTime;
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);

      // Both Earth AND Moon orbit the Earth-Moon barycenter
      const xEarth = -this.crtbp.mu * this.SCALE;
      if (this.earthMesh) this.earthMesh.position.set(xEarth * cosT, 0, -xEarth * sinT);

      const xMoon = (1.0 - this.crtbp.mu) * this.SCALE;
      if (this.moonMesh) this.moonMesh.position.set(xMoon * cosT, 0, -xMoon * sinT);

      if (this.syzygyLine) this.syzygyLine.rotation.y = t;

      for (const m of this.lpMarkers) {
        if (m.holder && m.basePos) {
          const xi = m.basePos.x * cosT - m.basePos.y * sinT;
          const yi = m.basePos.x * sinT + m.basePos.y * cosT;
          m.holder.position.set(xi * this.SCALE, m.basePos.z * this.SCALE, -yi * this.SCALE);
        }
      }
    } else {
      if (this.earthMesh) this.earthMesh.position.set(-this.crtbp.mu * this.SCALE, 0, 0);
      if (this.moonMesh) this.moonMesh.position.set((1.0 - this.crtbp.mu) * this.SCALE, 0, 0);
      if (this.syzygyLine) this.syzygyLine.rotation.y = 0;

      for (const m of this.lpMarkers) {
        if (m.holder && m.basePos) {
          m.holder.position.set(m.basePos.x * this.SCALE, m.basePos.z * this.SCALE, -m.basePos.y * this.SCALE);
        }
      }
    }

    // Gentle planetary spin & cloud drift
    if (this.earthMesh && this.earthMesh.userData && this.earthMesh.userData.surface) {
      this.earthMesh.userData.surface.rotation.y += 0.0012;
      if (this.earthMesh.userData.clouds) {
        this.earthMesh.userData.clouds.rotation.y += 0.0016;
      }
    }
    if (this.moonMesh) this.moonMesh.rotation.y += 0.0005;

    if (this.renderer && this.scene && this.camera) {
      for (const m of this.lpMarkers) {
        m.mesh.rotation.y += 0.02;
      }
      if (this.satelliteModel) {
        SpacecraftModels.animateModel(this.satelliteModel, Date.now() * 0.001);
      }
      this.renderer.render(this.scene, this.camera);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CRTBPVisualizer3D;
}
