/**
 * VYOMA ASTRODYNAMICS - Modular 3D Orbital Scene Visualizer (Three.js)
 * Enhanced with procedural CubeSat, Rocket, Debris & Thruster Plume models
 */

class SpaceVisualizer3D {
  constructor(containerId, options = {}) {
    this.containerId = containerId;
    this.container = document.getElementById(containerId);
    this.options = options;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.earthGroup = null;
    this.orbitLines = [];
    this.spacecraftModel = null;
    this.debrisModel = null;
    this.covarianceMesh = null;
    this.particleCloud = null;
    this.burnVectors = [];
    this.thrustPlume = null;
    this.animatedModels = [];

    this.SCALE = 1.0 / 1000.0;
    this.isPaused = false;
    this.simSpeed = 1.0;
    this.simTimeSec = 0;
    this.animationId = null;

    this.isDragging = false;
    this.prevMousePos = { x: 0, y: 0 };
    this.cameraRotation = { theta: options.initialTheta || 0.8, phi: options.initialPhi || 1.1 };
    this.cameraDistance = options.defaultDistance || 25.0;

    if (this.container) {
      this.init();
    }
  }

  init() {
    const width = this.container.clientWidth || 600;
    const height = this.container.clientHeight || 450;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010308);
    this.sunPosition = new THREE.Vector3(140, 48, 95);

    this.camera = new THREE.PerspectiveCamera(45, width / Math.max(1, height), 0.1, 2500);
    this.updateCameraPosition();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    
    while (this.container.firstChild) {
      this.container.removeChild(this.container.firstChild);
    }
    this.container.appendChild(this.renderer.domElement);

    // Subtle procedural space PMREM environment for Gold MLI / GaAs / metallic reflections
    if (typeof SpaceRealism !== 'undefined') {
      SpaceRealism.applySpaceEnvMap(this.renderer, this.scene);
    }

    // Photorealistic Orbital Lighting: sharp warm Sun + subtle cool Earthshine fill
    const ambientLight = new THREE.AmbientLight(0x1b2c4e, 0.42);
    this.scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.8);
    sunLight.position.copy(this.sunPosition);
    this.scene.add(sunLight);

    // Subtle cool Earthshine rim-fill so dark-side spacecraft hardware stays readable
    const earthShine = new THREE.DirectionalLight(0x28649e, 0.38);
    earthShine.position.set(-60, -25, -45);
    this.scene.add(earthShine);

    this.createStarfield();

    if (this.options.showEarth !== false) {
      this.createEarth();
    }

    this.setupControls();
    this.animate();
  }

  createStarfield() {
    if (typeof SpaceRealism !== 'undefined') {
      this.scene.add(SpaceRealism.createDeepSpaceBackdrop(this.sunPosition, 760));
      return;
    }
    const starsCount = 1200;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starsCount * 3);
    const colors = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount; i++) {
      const r = 400 + Math.random() * 400;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      colors[i * 3] = 0.8 + Math.random() * 0.2;
      colors[i * 3 + 1] = 0.85 + Math.random() * 0.15;
      colors[i * 3 + 2] = 1.0;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ size: 1.5, vertexColors: true, transparent: true, opacity: 0.85 })));
  }

  createEarth() {
    this.earthGroup = new THREE.Group();
    const rEarthUnits = ASTRO_CONSTANTS.R_EARTH * this.SCALE;

    if (typeof SpaceRealism !== 'undefined') {
      this.earthVisual = SpaceRealism.createEarthMesh(rEarthUnits, this.sunPosition, 64);
      this.earthGroup.add(this.earthVisual);
    } else {
      const earthGeo = new THREE.SphereGeometry(rEarthUnits, 48, 48);
      const earthMat = new THREE.MeshPhongMaterial({ color: 0x0b3b66, shininess: 25 });
      this.earthGroup.add(new THREE.Mesh(earthGeo, earthMat));
    }

    // Ultra-subtle equatorial reference ring for astrodynamics readability
    const ringGeo = new THREE.RingGeometry(rEarthUnits * 1.015, rEarthUnits * 1.022, 96);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, opacity: 0.14, transparent: true });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    this.earthGroup.add(ring);

    // Subtle North/South spin axis markers
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -rEarthUnits * 1.28, 0),
      new THREE.Vector3(0, rEarthUnits * 1.28, 0)
    ]);
    const axisMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18 });
    this.earthGroup.add(new THREE.Line(axisGeo, axisMat));

    this.scene.add(this.earthGroup);
  }

  setupControls() {
    if (!this.renderer) return;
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
      this.updateCameraPosition();
    });

    window.addEventListener('mouseup', () => { this.isDragging = false; });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cameraDistance = Math.max(7.0, Math.min(180.0, this.cameraDistance + e.deltaY * 0.03));
      this.updateCameraPosition();
    }, { passive: false });

    // Touch support for mobile
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this.isDragging = true;
        this.prevMousePos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
      if (!this.isDragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - this.prevMousePos.x;
      const dy = e.touches[0].clientY - this.prevMousePos.y;
      this.cameraRotation.theta -= dx * 0.005;
      this.cameraRotation.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.cameraRotation.phi - dy * 0.005));
      this.prevMousePos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.updateCameraPosition();
    }, { passive: true });

    el.addEventListener('touchend', () => { this.isDragging = false; }, { passive: true });
  }

  updateCameraPosition() {
    if (!this.camera) return;
    const x = this.cameraDistance * Math.sin(this.cameraRotation.phi) * Math.sin(this.cameraRotation.theta);
    const y = this.cameraDistance * Math.cos(this.cameraRotation.phi);
    const z = this.cameraDistance * Math.sin(this.cameraRotation.phi) * Math.cos(this.cameraRotation.theta);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
  }

  resetCamera() {
    this.cameraRotation = { theta: 0.8, phi: 1.1 };
    this.cameraDistance = this.options.defaultDistance || 25.0;
    this.updateCameraPosition();
  }

  focusLEO() { this.cameraDistance = 14.0; this.updateCameraPosition(); }
  focusGEO() { this.cameraDistance = 75.0; this.updateCameraPosition(); }

  /**
   * Render orbit trajectory
   */
  renderOrbit(points, colorHex = 0x00f0ff, isDashed = false) {
    if (!this.scene) return null;
    const geometry = new THREE.BufferGeometry();
    const positions = [];

    for (const p of points) {
      const x = (p.x !== undefined ? p.x : p[0]) * this.SCALE;
      const y = (p.z !== undefined ? p.z : p[2]) * this.SCALE;
      const z = -(p.y !== undefined ? p.y : p[1]) * this.SCALE;
      positions.push(x, y, z);
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    let material;
    if (isDashed) {
      material = new THREE.LineDashedMaterial({
        color: colorHex, dashSize: 0.4, gapSize: 0.2, linewidth: 1.5,
        transparent: true, opacity: 0.5
      });
    } else {
      material = new THREE.LineBasicMaterial({
        color: colorHex, linewidth: 2, transparent: true, opacity: 0.85
      });
    }

    const line = new THREE.Line(geometry, material);
    if (isDashed) line.computeLineDistances();
    this.scene.add(line);
    this.orbitLines.push(line);
    return line;
  }

  /**
   * Clear all transient scene objects
   */
  clearOrbits() {
    if (!this.scene) return;
    for (const line of this.orbitLines) {
      this.scene.remove(line);
      if (line.geometry) line.geometry.dispose();
      if (line.material) line.material.dispose();
    }
    this.orbitLines = [];

    if (this.spacecraftModel) { this.scene.remove(this.spacecraftModel); this.spacecraftModel = null; }
    if (this.debrisModel) { this.scene.remove(this.debrisModel); this.debrisModel = null; }
    if (this.covarianceMesh) { this.scene.remove(this.covarianceMesh); this.covarianceMesh = null; }
    if (this.particleCloud) { this.scene.remove(this.particleCloud); this.particleCloud = null; }
    if (this.thrustPlume) { this.scene.remove(this.thrustPlume); this.thrustPlume = null; }
    for (const b of this.burnVectors) { this.scene.remove(b); }
    this.burnVectors = [];

    // Clear extra animated models
    for (const m of this.animatedModels) { this.scene.remove(m); }
    this.animatedModels = [];
  }

  /**
   * Place 3D CubeSat spacecraft model at position
   */
  setSpacecraftPosition(rKm, colorHex = 0x00f0ff) {
    if (!this.scene) return;
    const x = rKm.x * this.SCALE;
    const y = rKm.z * this.SCALE;
    const z = -rKm.y * this.SCALE;

    if (!this.spacecraftModel) {
      this.spacecraftModel = SpacecraftModels.createCubeSat(0.5, colorHex);
      this.scene.add(this.spacecraftModel);
      this.animatedModels.push(this.spacecraftModel);
    }
    this.spacecraftModel.position.set(x, y, z);

    // Orient solar panels toward sun
    this.spacecraftModel.lookAt(100, 40, 80);
  }

  /**
   * Place 3D debris model at position
   */
  setDebrisPosition(rKm, colorHex = 0xf43f5e) {
    if (!this.scene) return;
    const x = rKm.x * this.SCALE;
    const y = rKm.z * this.SCALE;
    const z = -rKm.y * this.SCALE;

    if (!this.debrisModel) {
      this.debrisModel = SpacecraftModels.createDebris(0.6);
      this.scene.add(this.debrisModel);
      this.animatedModels.push(this.debrisModel);
    }
    this.debrisModel.position.set(x, y, z);
  }

  /**
   * Attach a thruster exhaust plume to the spacecraft
   */
  attachThrustPlume(colorHex = 0x00f0ff) {
    if (!this.spacecraftModel || !this.scene) return;
    if (this.thrustPlume) { this.scene.remove(this.thrustPlume); }
    this.thrustPlume = SpacecraftModels.createThrustPlume(0.5, colorHex);
    this.spacecraftModel.add(this.thrustPlume);
    this.thrustPlume.position.set(0, -0.25, 0);
    this.animatedModels.push(this.thrustPlume);
  }

  /**
   * Place a rocket model at position
   */
  addRocketModel(rKm, scale = 0.4) {
    if (!this.scene) return;
    const rocket = SpacecraftModels.createRocket(scale);
    const x = rKm.x * this.SCALE;
    const y = rKm.z * this.SCALE;
    const z = -rKm.y * this.SCALE;
    rocket.position.set(x, y, z);
    this.scene.add(rocket);
    this.animatedModels.push(rocket);

    // Add exhaust plume
    const plume = SpacecraftModels.createThrustPlume(scale, 0xffb703);
    rocket.add(plume);
    plume.position.set(0, -0.6 * scale, 0);
    this.animatedModels.push(plume);

    return rocket;
  }

  /**
   * Set dynamic laser rangefinder line between two 3D positions (In-place buffer update)
   */
  setLaserRange(rA, rB, colorHex = 0xffb703) {
    if (!this.scene) return;
    const xA = rA.x * this.SCALE, yA = rA.z * this.SCALE, zA = -rA.y * this.SCALE;
    const xB = rB.x * this.SCALE, yB = rB.z * this.SCALE, zB = -rB.y * this.SCALE;

    if (!this.laserLine) {
      const geo = new THREE.BufferGeometry();
      const posArray = new Float32Array([xA, yA, zA, xB, yB, zB]);
      geo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        linewidth: 2,
        transparent: true,
        opacity: 0.85
      });
      this.laserLine = new THREE.Line(geo, mat);
      this.scene.add(this.laserLine);
    } else {
      const pos = this.laserLine.geometry.attributes.position.array;
      pos[0] = xA; pos[1] = yA; pos[2] = zA;
      pos[3] = xB; pos[4] = yB; pos[5] = zB;
      this.laserLine.geometry.attributes.position.needsUpdate = true;
      if (this.laserLine.material.color.getHex() !== colorHex) {
        this.laserLine.material.color.setHex(colorHex);
      }
      this.laserLine.visible = true;
    }
  }

  clearLaserRange() {
    if (this.laserLine) {
      this.laserLine.visible = false;
    }
  }

  /**
   * Render covariance ellipsoid (In-place transform update)
   */
  renderCovarianceEllipsoid(centerKm, semiAxesKm, scaleSigma = 1.0, colorHex = 0xffb703) {
    if (!this.scene) return;

    const rx = Math.max(0.1, (semiAxesKm[0] || 0.1) * this.SCALE * scaleSigma * 30);
    const ry = Math.max(0.1, (semiAxesKm[1] || 0.1) * this.SCALE * scaleSigma * 30);
    const rz = Math.max(0.1, (semiAxesKm[2] || 0.1) * this.SCALE * scaleSigma * 30);

    const cx = centerKm.x * this.SCALE;
    const cy = centerKm.z * this.SCALE;
    const cz = -centerKm.y * this.SCALE;

    if (!this.covarianceMesh) {
      const geo = new THREE.SphereGeometry(1.0, 24, 24);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        wireframe: true,
        transparent: true,
        opacity: 0.65
      });
      this.covarianceMesh = new THREE.Mesh(geo, mat);
      this.scene.add(this.covarianceMesh);
    }

    this.covarianceMesh.position.set(cx, cy, cz);
    this.covarianceBaseScale = { x: rx, y: rz, z: ry };
    this.covarianceMesh.scale.set(rx, rz, ry);
    if (this.covarianceMesh.material.color.getHex() !== colorHex) {
      this.covarianceMesh.material.color.setHex(colorHex);
    }
    this.covarianceMesh.visible = true;
  }

  /**
   * Render Monte Carlo particle cloud (In-place buffer update)
   */
  renderParticleCloud(particles, colorHex = 0x00f0ff) {
    if (!this.scene || !particles || !particles.length) return;

    const count = particles.length;
    if (!this.particleCloud || this.particleCloud.geometry.attributes.position.count !== count) {
      if (this.particleCloud) {
        this.scene.remove(this.particleCloud);
        if (this.particleCloud.geometry) this.particleCloud.geometry.dispose();
      }
      const geo = new THREE.BufferGeometry();
      const posArray = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        posArray[i * 3] = p.x * this.SCALE;
        posArray[i * 3 + 1] = p.z * this.SCALE;
        posArray[i * 3 + 2] = -p.y * this.SCALE;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      const mat = new THREE.PointsMaterial({
        color: colorHex, size: 2.5, transparent: true, opacity: 0.75
      });
      this.particleCloud = new THREE.Points(geo, mat);
      this.scene.add(this.particleCloud);
    } else {
      const pos = this.particleCloud.geometry.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        pos[i * 3] = p.x * this.SCALE;
        pos[i * 3 + 1] = p.z * this.SCALE;
        pos[i * 3 + 2] = -p.y * this.SCALE;
      }
      this.particleCloud.geometry.attributes.position.needsUpdate = true;
      if (this.particleCloud.material.color.getHex() !== colorHex) {
        this.particleCloud.material.color.setHex(colorHex);
      }
      this.particleCloud.visible = true;
    }
  }

  /**
   * Add burn impulse arrow
   */
  addBurnVector(rKm, dvVecKmS, colorHex = 0x10b981) {
    if (!this.scene) return;
    const origin = new THREE.Vector3(rKm.x * this.SCALE, rKm.z * this.SCALE, -rKm.y * this.SCALE);
    const dir = new THREE.Vector3(dvVecKmS.x, dvVecKmS.z, -dvVecKmS.y).normalize();
    const length = Math.max(1.2, dvVecKmS.norm() * 2.0);

    const arrow = new THREE.ArrowHelper(dir, origin, length, colorHex, 0.6, 0.4);
    this.scene.add(arrow);
    this.burnVectors.push(arrow);
  }

  /**
   * Add a ground station model on Earth's surface
   */
  addGroundStation(latDeg, lonDeg, colorHex = 0x10b981) {
    if (!this.scene) return null;
    const rE = ASTRO_CONSTANTS.R_EARTH * this.SCALE;
    const latRad = MathUtils.deg2rad(latDeg);
    const lonRad = MathUtils.deg2rad(lonDeg);

    const x = rE * Math.cos(latRad) * Math.cos(lonRad);
    const y = rE * Math.sin(latRad);
    const z = -rE * Math.cos(latRad) * Math.sin(lonRad);

    const gs = SpacecraftModels.createGroundStation(0.35, colorHex);
    gs.position.set(x, y, z);
    gs.lookAt(0, 0, 0);
    gs.rotateX(Math.PI / 2);
    this.scene.add(gs);
    this.animatedModels.push(gs);

    if (typeof SpaceRealism !== 'undefined') {
      const covRing = SpaceRealism.createGroundCoverageRing(latDeg, lonDeg, rE, 19.0, colorHex);
      this.scene.add(covRing);
      this.animatedModels.push(covRing);
    }
    return gs;
  }

  /**
   * Set active RF data link beam between ground station and satellite
   */
  setRfDataLink(latDeg, lonDeg, satRKm, colorHex = 0x10b981) {
    if (!this.scene) return;
    if (this.rfLinkLine) {
      this.scene.remove(this.rfLinkLine);
      if (this.rfLinkLine.geometry) this.rfLinkLine.geometry.dispose();
      if (this.rfLinkLine.material) this.rfLinkLine.material.dispose();
      this.rfLinkLine = null;
    }

    const rE = ASTRO_CONSTANTS.R_EARTH * this.SCALE;
    const latRad = MathUtils.deg2rad(latDeg);
    const lonRad = MathUtils.deg2rad(lonDeg);

    const pGS = new THREE.Vector3(
      rE * Math.cos(latRad) * Math.cos(lonRad),
      rE * Math.sin(latRad),
      -rE * Math.cos(latRad) * Math.sin(lonRad)
    );
    const pSat = new THREE.Vector3(satRKm.x * this.SCALE, satRKm.z * this.SCALE, -satRKm.y * this.SCALE);

    const geo = new THREE.BufferGeometry().setFromPoints([pGS, pSat]);
    const mat = new THREE.LineDashedMaterial({
      color: colorHex,
      dashSize: 0.2,
      gapSize: 0.1,
      linewidth: 2,
      transparent: true,
      opacity: 0.9
    });
    this.rfLinkLine = new THREE.Line(geo, mat);
    this.rfLinkLine.computeLineDistances();
    this.scene.add(this.rfLinkLine);
  }

  clearRfDataLink() {
    if (this.rfLinkLine && this.scene) {
      this.scene.remove(this.rfLinkLine);
      this.rfLinkLine = null;
    }
  }

  /**
   * Place or update 3D Deployable Drag Sail model
   */
  setDragSail(rKm, deployFraction = 1.0, scale = 0.5) {
    if (!this.scene) return;
    const x = rKm.x * this.SCALE;
    const y = rKm.z * this.SCALE;
    const z = -rKm.y * this.SCALE;

    if (this.dragSailModel) {
      this.scene.remove(this.dragSailModel);
      this.animatedModels = this.animatedModels.filter(m => m !== this.dragSailModel);
    }

    this.dragSailModel = SpacecraftModels.createDragSail(scale, deployFraction);
    this.dragSailModel.position.set(x, y, z);
    this.scene.add(this.dragSailModel);
    this.animatedModels.push(this.dragSailModel);
  }

  /**
   * Place or update atmospheric reentry fireball
   */
  setReentryFireball(rKm, scale = 0.6) {
    if (!this.scene) return;
    const x = rKm.x * this.SCALE;
    const y = rKm.z * this.SCALE;
    const z = -rKm.y * this.SCALE;

    if (!this.reentryFireballModel) {
      this.reentryFireballModel = SpacecraftModels.createReentryFireball(scale);
      this.scene.add(this.reentryFireballModel);
      this.animatedModels.push(this.reentryFireballModel);
    }
    this.reentryFireballModel.position.set(x, y, z);
    this.reentryFireballModel.visible = true;
  }

  clearReentryFireball() {
    if (this.reentryFireballModel) {
      this.reentryFireballModel.visible = false;
    }
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());

    if (!this.isPaused) {
      this.simTimeSec += 0.016 * this.simSpeed;

      if (this.earthGroup) {
        this.earthGroup.rotation.y += 0.00045 * this.simSpeed;
      }
      if (this.earthVisual && this.earthVisual.userData && this.earthVisual.userData.clouds) {
        this.earthVisual.userData.clouds.rotation.y += 0.00018 * this.simSpeed;
      }

      // Animate all procedural models
      const time = this.simTimeSec;
      for (const model of this.animatedModels) {
        SpacecraftModels.animateModel(model, time);
      }

      // Pulse covariance ellipsoid relative to its TRUE semi-axis base scale
      if (this.covarianceMesh && this.covarianceBaseScale) {
        const s = 1.0 + Math.sin(time * 2.2) * 0.04;
        this.covarianceMesh.scale.set(
          this.covarianceBaseScale.x * s,
          this.covarianceBaseScale.y * s,
          this.covarianceBaseScale.z * s
        );
      }
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  onWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SpaceVisualizer3D;
}
