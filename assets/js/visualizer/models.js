/**
 * VYOMA ASTRODYNAMICS - 3D Spacecraft & Rocket Model Factory (Enhanced Realism)
 * Procedural Three.js geometry models: High-Detail 6U/12U CubeSat with Gold MLI,
 * Multi-Stage Rocket with RCS & Interstage, Tumbling Debris, Ion/Chemical Plumes,
 * Deployable Golden Kapton Drag Sail, Atmospheric Reentry Fireball & Tracking Ground Station Dishes
 */

class SpacecraftModels {
  /**
   * Create a photorealistic 6U CubeSat model with Gold MLI insulation,
   * triple-junction GaAs solar arrays with busbars, star trackers, and telemetry LED
   */
  static createCubeSat(scale = 1.0, colorHex = 0x00f0ff) {
    const group = new THREE.Group();

    // 1. Main 6U Bus Chassis (Anodized Aluminum 6061-T6 Frame)
    const busGeo = new THREE.BoxGeometry(0.38 * scale, 0.78 * scale, 0.28 * scale);
    const busMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.85
    });
    const bus = new THREE.Mesh(busGeo, busMat);
    group.add(bus);

    // 2. Gold MLI (Multi-Layer Insulation) Thermal Blanket (Crinkled Kapton Gold Foil)
    const mliBump = (typeof SpaceRealism !== 'undefined') ? SpaceRealism.getMLIBumpTexture() : null;
    const mliGeo = new THREE.BoxGeometry(0.388 * scale, 0.42 * scale, 0.288 * scale);
    const mliMat = new THREE.MeshStandardMaterial({
      color: 0xe6a817,
      emissive: 0x261400,
      bumpMap: mliBump,
      bumpScale: mliBump ? 0.018 * scale : 0,
      roughness: 0.28,
      metalness: 0.96
    });
    const mli = new THREE.Mesh(mliGeo, mliMat);
    mli.position.y = -0.12 * scale;
    group.add(mli);

    // 3. Chassis Corner Rails (Cal Poly P-POD standard deployer rails)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.2 });
    const railOffsets = [
      [-0.19, -0.14], [0.19, -0.14], [-0.19, 0.14], [0.19, 0.14]
    ];
    railOffsets.forEach(([rx, rz]) => {
      const railGeo = new THREE.BoxGeometry(0.02 * scale, 0.82 * scale, 0.02 * scale);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx * scale, 0, rz * scale);
      group.add(rail);
    });

    // 4. Triple-Junction GaAs Solar Arrays (Left & Right Wings with Procedural PBR Cell Map)
    const solarMaps = (typeof SpaceRealism !== 'undefined') ? SpaceRealism.getSolarCellTextures() : null;
    const createSolarWing = (isRight = false) => {
      const wingGroup = new THREE.Group();
      const sign = isRight ? 1 : -1;

      // Aluminum honeycomb backing substrate
      const backingMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
        metalness: 0.72
      });
      // Front/back iridescent GaAs solar cell face
      const cellFaceMat = new THREE.MeshStandardMaterial({
        color: solarMaps ? 0xffffff : 0x1e3a8a,
        map: solarMaps ? solarMaps.map : null,
        bumpMap: solarMaps ? solarMaps.bumpMap : null,
        bumpScale: solarMaps ? 0.008 * scale : 0,
        emissive: 0x03112b,
        roughness: 0.14,
        metalness: 0.85
      });

      const panelGeo = new THREE.BoxGeometry(0.9 * scale, 0.66 * scale, 0.018 * scale);
      const panel = new THREE.Mesh(panelGeo, [
        backingMat, backingMat, backingMat, backingMat, cellFaceMat, backingMat
      ]);
      wingGroup.add(panel);

      // Thin anodized aluminum perimeter frame
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.25 });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.92 * scale, 0.016 * scale, 0.024 * scale), frameMat);
      topBar.position.y = 0.33 * scale;
      const botBar = topBar.clone();
      botBar.position.y = -0.33 * scale;
      wingGroup.add(topBar, botBar);

      // Deployable Hinge Arm & Yoke
      const hingeGeo = new THREE.CylinderGeometry(0.02 * scale, 0.02 * scale, 0.24 * scale, 8);
      const hingeMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.88, roughness: 0.25 });
      const hinge = new THREE.Mesh(hingeGeo, hingeMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(-sign * 0.54 * scale, 0, 0);
      wingGroup.add(hinge);

      wingGroup.position.set(sign * 0.67 * scale, 0, 0);
      return wingGroup;
    };

    const leftWing = createSolarWing(false);
    const rightWing = createSolarWing(true);
    group.add(leftWing);
    group.add(rightWing);

    // 5. Optical Star Tracker Baffle & Camera Core
    const starTrackerGeo = new THREE.CylinderGeometry(0.04 * scale, 0.05 * scale, 0.12 * scale, 12);
    const starTrackerMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1 });
    const starTracker = new THREE.Mesh(starTrackerGeo, starTrackerMat);
    starTracker.position.set(0.12 * scale, 0.32 * scale, 0.14 * scale);
    starTracker.rotation.x = Math.PI / 4;
    group.add(starTracker);

    // Optical lens
    const lensGeo = new THREE.CircleGeometry(0.038 * scale, 12);
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0.12 * scale, 0.36 * scale, 0.18 * scale);
    lens.rotation.x = -Math.PI / 4;
    group.add(lens);

    // 6. Deployable UHF/VHF Whip & Patch Antenna
    const mastGeo = new THREE.CylinderGeometry(0.008 * scale, 0.012 * scale, 0.65 * scale, 8);
    const mastMat = new THREE.MeshStandardMaterial({ color: 0xc0c7d4, metalness: 0.9 });
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(-0.12 * scale, 0.65 * scale, 0);
    group.add(mast);

    const helixGeo = new THREE.TorusGeometry(0.04 * scale, 0.006 * scale, 6, 16);
    const helix = new THREE.Mesh(helixGeo, mastMat);
    helix.rotation.x = Math.PI / 2;
    helix.position.set(-0.12 * scale, 0.95 * scale, 0);
    group.add(helix);

    // 7. Busek BIT-3 Micro Ion Thruster Nozzle with Glowing Grid
    const nozzleGeo = new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, 0.14 * scale, 12);
    const nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.95,
      roughness: 0.2
    });
    const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzle.position.set(0, -0.44 * scale, 0);
    group.add(nozzle);

    const ionGridGeo = new THREE.CircleGeometry(0.048 * scale, 12);
    const ionGridMat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide });
    const ionGrid = new THREE.Mesh(ionGridGeo, ionGridMat);
    ionGrid.rotation.x = Math.PI / 2;
    ionGrid.position.set(0, -0.51 * scale, 0);
    group.add(ionGrid);

    // 8. Telemetry Status Beacon LED + Soft Glow Halo
    const ledGeo = new THREE.SphereGeometry(0.028 * scale, 8, 8);
    const ledMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0.14 * scale, 0.34 * scale, -0.14 * scale);
    group.add(led);

    if (typeof SpaceRealism !== 'undefined') {
      const beaconHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: SpaceRealism.getGlowSprite(),
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      beaconHalo.scale.set(0.42 * scale, 0.42 * scale, 1);
      beaconHalo.position.copy(led.position);
      group.add(beaconHalo);
    }

    group.userData = { type: 'cubesat', led, nozzle, ionGrid, leftWing, rightWing, scale, autoRotate: true };
    return group;
  }

  /**
   * Create an orbit transfer rocket stage with NASA/ISRO interstage truss,
   * grid fins, gimbaling bell nozzle, and RCS reaction control thruster pods
   */
  static createRocket(scale = 1.0) {
    const group = new THREE.Group();

    // 1. Stage Fuselage (Composite Tank Structure)
    const fuselageGeo = new THREE.CylinderGeometry(0.14 * scale, 0.17 * scale, 1.4 * scale, 24);
    const fuselageMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.6
    });
    const fuselage = new THREE.Mesh(fuselageGeo, fuselageMat);
    group.add(fuselage);

    // 2. Interstage Black/Orange Thermal Band
    const bandGeo = new THREE.CylinderGeometry(0.172 * scale, 0.172 * scale, 0.12 * scale, 24);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = 0.3 * scale;
    group.add(band);

    // 3. Payload Fairing / Aerodynamic Nose Cone
    const noseGeo = new THREE.ConeGeometry(0.14 * scale, 0.45 * scale, 24);
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3, metalness: 0.4 });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.y = 0.92 * scale;
    group.add(nose);

    // 4. Staging Interstage Lattice Truss Structure
    const trussMat = new THREE.MeshBasicMaterial({ color: 0x334155, wireframe: true });
    const trussGeo = new THREE.CylinderGeometry(0.165 * scale, 0.165 * scale, 0.15 * scale, 12, 2, true);
    const truss = new THREE.Mesh(trussGeo, trussMat);
    truss.position.y = -0.35 * scale;
    group.add(truss);

    // 5. Gimbaling De Laval Engine Bell Nozzle
    const bellGeo = new THREE.ConeGeometry(0.22 * scale, 0.35 * scale, 20, 1, true);
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.9,
      roughness: 0.2,
      side: THREE.DoubleSide
    });
    const bell = new THREE.Mesh(bellGeo, bellMat);
    bell.rotation.x = Math.PI;
    bell.position.y = -0.85 * scale;
    group.add(bell);

    // Engine throat glow
    const throatGeo = new THREE.CircleGeometry(0.08 * scale, 12);
    const throatMat = new THREE.MeshBasicMaterial({ color: 0xffb703, side: THREE.DoubleSide });
    const throat = new THREE.Mesh(throatGeo, throatMat);
    throat.rotation.x = Math.PI / 2;
    throat.position.y = -0.7 * scale;
    group.add(throat);

    // 6. 4 Titanium Grid Aerodynamic Steering Fins
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const finFrameGeo = new THREE.BoxGeometry(0.18 * scale, 0.14 * scale, 0.02 * scale);
      const finMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, wireframe: true });
      const fin = new THREE.Mesh(finFrameGeo, finMat);
      fin.position.set(
        Math.cos(angle) * 0.22 * scale,
        -0.55 * scale,
        Math.sin(angle) * 0.22 * scale
      );
      fin.rotation.y = angle;
      group.add(fin);
    }

    // 7. 4 RCS (Reaction Control System) Thruster Quads
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const rcsGeo = new THREE.BoxGeometry(0.04 * scale, 0.04 * scale, 0.04 * scale);
      const rcsMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
      const rcs = new THREE.Mesh(rcsGeo, rcsMat);
      rcs.position.set(
        Math.cos(angle) * 0.165 * scale,
        0.55 * scale,
        Math.sin(angle) * 0.165 * scale
      );
      group.add(rcs);
    }

    group.userData = { type: 'rocket', bell, scale };
    return group;
  }

  /**
   * Create dynamic thrust plume with shock diamonds and particle exhaust sparks
   */
  static createThrustPlume(scale = 1.0, colorHex = 0x00f0ff) {
    const group = new THREE.Group();

    // 1. High-temperature inner core (White-hot)
    const coreGeo = new THREE.ConeGeometry(0.06 * scale, 0.7 * scale, 12);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = -0.35 * scale;
    group.add(core);

    // 2. Mid-temperature supersonic gas envelope
    const midGeo = new THREE.ConeGeometry(0.12 * scale, 1.1 * scale, 12);
    const midMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65 });
    const mid = new THREE.Mesh(midGeo, midMat);
    mid.position.y = -0.55 * scale;
    group.add(mid);

    // 3. Low-temperature outer expansion fan
    const outerGeo = new THREE.ConeGeometry(0.2 * scale, 1.6 * scale, 12);
    const outerMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.25 });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.y = -0.8 * scale;
    group.add(outer);

    // 4. Shock Diamonds (Mach disks along centerline)
    const shockGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const diskGeo = new THREE.OctahedronGeometry(0.04 * scale * (1 - i * 0.2), 0);
      const diskMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      const disk = new THREE.Mesh(diskGeo, diskMat);
      disk.position.y = -(0.25 + i * 0.28) * scale;
      disk.scale.set(1, 1.8, 1);
      shockGroup.add(disk);
    }
    group.add(shockGroup);

    // 5. Exhaust Spark Particles + Soft Additive Glow Halo
    const sparkCount = 75;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount * 3; i += 3) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.14 * scale;
      sparkPositions[i] = Math.cos(angle) * r;
      sparkPositions[i + 1] = -(0.3 + Math.random() * 1.45) * scale;
      sparkPositions[i + 2] = Math.sin(angle) * r;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: colorHex,
      map: (typeof SpaceRealism !== 'undefined') ? SpaceRealism.getGlowSprite() : null,
      size: 0.16 * scale,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    group.add(sparks);

    let plumeHalo = null;
    if (typeof SpaceRealism !== 'undefined') {
      plumeHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: SpaceRealism.getGlowSprite(),
        color: colorHex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      plumeHalo.scale.set(0.95 * scale, 1.35 * scale, 1);
      plumeHalo.position.y = -0.35 * scale;
      group.add(plumeHalo);
    }

    group.userData = { type: 'plume', core, mid, outer, shockGroup, sparks, plumeHalo, scale };
    return group;
  }

  /**
   * Create realistic tumbling orbital debris fragment (faceted rocket body with solar shards)
   */
  static createDebris(scale = 1.0) {
    const group = new THREE.Group();

    // Irregular fragmented shard
    const debrisGeo = new THREE.DodecahedronGeometry(0.24 * scale, 0);
    const posAttr = debrisGeo.getAttribute('position');
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setX(i, posAttr.getX(i) * (0.6 + Math.random() * 0.8));
      posAttr.setY(i, posAttr.getY(i) * (0.6 + Math.random() * 0.8));
      posAttr.setZ(i, posAttr.getZ(i) * (0.6 + Math.random() * 0.8));
    }
    posAttr.needsUpdate = true;
    debrisGeo.computeVertexNormals();

    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.4,
      metalness: 0.85,
      flatShading: true
    });
    const debrisMesh = new THREE.Mesh(debrisGeo, debrisMat);
    group.add(debrisMesh);

    // Shattered solar panel shard sticking out
    const shardGeo = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0, 0,
      0.35 * scale, 0.15 * scale, 0,
      0.15 * scale, 0.35 * scale, 0.05 * scale
    ]);
    shardGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    shardGeo.computeVertexNormals();
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      emissive: 0x051a3d,
      side: THREE.DoubleSide,
      metalness: 0.9,
      roughness: 0.1
    });
    const shard = new THREE.Mesh(shardGeo, shardMat);
    group.add(shard);

    // Pulsing danger boundary sphere
    const ringGeo = new THREE.RingGeometry(0.32 * scale, 0.36 * scale, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);

    group.userData = { type: 'debris', debrisMesh, ring, scale };
    return group;
  }

  /**
   * Create 4-Quadrant Pyramidal Golden Kapton Drag Sail (Module D Deorbiting)
   */
  static createDragSail(scale = 1.0, deployFraction = 1.0) {
    const group = new THREE.Group();
    const df = Math.max(0.05, Math.min(1.0, deployFraction));

    // 1. Central 6U Satellite Body
    const satBody = this.createCubeSat(scale * 0.45);
    group.add(satBody);

    // 2. 4 Carbon-Fiber Composite Deployer Booms
    const boomMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const boomLength = 2.4 * scale * df;
      const boomGeo = new THREE.CylinderGeometry(0.015 * scale, 0.015 * scale, boomLength, 8);
      const boom = new THREE.Mesh(boomGeo, boomMat);
      boom.rotation.z = Math.PI / 2;
      boom.rotation.y = angle;
      boom.position.set(
        Math.cos(angle) * (boomLength / 2),
        0,
        Math.sin(angle) * (boomLength / 2)
      );
      group.add(boom);
    }

    // 3. 4-Quadrant Golden Kapton / Mylar Reflective Membrane (Crinkled foil bump)
    const kaptonBump = (typeof SpaceRealism !== 'undefined') ? SpaceRealism.getMLIBumpTexture() : null;
    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xf4b62a,
      emissive: 0x2a1800,
      bumpMap: kaptonBump,
      bumpScale: kaptonBump ? 0.025 * scale : 0,
      metalness: 0.96,
      roughness: 0.22,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92
    });

    const sailSize = 1.6 * scale * df;
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const sailGeo = new THREE.BufferGeometry();
      const s = sailSize * 0.7;
      const vertices = new Float32Array([
        0, 0, 0,
        Math.cos(angle) * s, 0, Math.sin(angle) * s,
        Math.cos(angle + Math.PI / 2) * s, 0, Math.sin(angle + Math.PI / 2) * s
      ]);
      sailGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      sailGeo.computeVertexNormals();
      const sailQuad = new THREE.Mesh(sailGeo, sailMat);
      group.add(sailQuad);
    }

    group.userData = { type: 'dragsail', satBody, scale, deployFraction: df };
    return group;
  }

  /**
   * Create Atmospheric Reentry Fireball & Plasma Ablation Shockwave (Below 120 km)
   */
  static createReentryFireball(scale = 1.0) {
    const group = new THREE.Group();

    // 1. Ablation Shock Wave Cone (High-temperature luminous plasma)
    const shockGeo = new THREE.ConeGeometry(0.4 * scale, 1.2 * scale, 16, 1, true);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xff5500,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide
    });
    const shock = new THREE.Mesh(shockGeo, shockMat);
    shock.rotation.x = Math.PI;
    shock.position.y = 0.4 * scale;
    group.add(shock);

    // 2. White-hot plasma stagnation point
    const stagGeo = new THREE.SphereGeometry(0.18 * scale, 12, 12);
    const stagMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stag = new THREE.Mesh(stagGeo, stagMat);
    stag.position.y = 0.6 * scale;
    group.add(stag);

    // 3. Ionized plasma streak particles
    const trailCount = 60;
    const trailGeo = new THREE.BufferGeometry();
    const trailPos = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount * 3; i += 3) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.25 * scale;
      trailPos[i] = Math.cos(angle) * r;
      trailPos[i + 1] = 0.5 * scale - Math.random() * 2.5 * scale;
      trailPos[i + 2] = Math.sin(angle) * r;
    }
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    const trailMat = new THREE.PointsMaterial({
      color: 0xffaa00,
      size: 4.0,
      transparent: true,
      opacity: 0.8
    });
    const trail = new THREE.Points(trailGeo, trailMat);
    group.add(trail);

    group.userData = { type: 'reentry', shock, stag, trail };
    return group;
  }

  /**
   * Create Ground Station Antenna (Az/El Gimbal Base, Dish & Pulsing RF Beacon)
   */
  static createGroundStation(scale = 1.0, colorHex = 0x10b981) {
    const group = new THREE.Group();

    // 1. Concrete Foundation Pedestal
    const baseGeo = new THREE.CylinderGeometry(0.08 * scale, 0.1 * scale, 0.08 * scale, 12);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.04 * scale;
    group.add(base);

    // 2. Azimuth Gimbal Yoke
    const yokeGeo = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.2 * scale, 8);
    const yokeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8 });
    const yoke = new THREE.Mesh(yokeGeo, yokeMat);
    yoke.position.y = 0.16 * scale;
    group.add(yoke);

    // 3. Parabolic Radar Dish Structure
    const dishGroup = new THREE.Group();
    const dishGeo = new THREE.SphereGeometry(0.18 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2.2);
    const dishMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.3,
      metalness: 0.7,
      side: THREE.DoubleSide
    });
    const dish = new THREE.Mesh(dishGeo, dishMat);
    dish.rotation.x = Math.PI;
    dishGroup.add(dish);

    // Feed Horn Support Struts & Subreflector
    const hornGeo = new THREE.ConeGeometry(0.03 * scale, 0.1 * scale, 8);
    const hornMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const horn = new THREE.Mesh(hornGeo, hornMat);
    horn.position.y = -0.15 * scale;
    dishGroup.add(horn);

    dishGroup.position.y = 0.28 * scale;
    dishGroup.rotation.x = -Math.PI / 4; // 45 deg elevation default
    group.add(dishGroup);

    // 4. RF Link Active Pulse Beacon
    const beaconGeo = new THREE.SphereGeometry(0.03 * scale, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 0.28 * scale;
    group.add(beacon);

    group.userData = { type: 'ground_station', dishGroup, beacon, scale };
    return group;
  }

  /**
   * Dynamic frame-by-frame animation updater
   */
  static animateModel(model, time) {
    if (!model || !model.userData) return;

    if (model.userData.type === 'cubesat') {
      if (model.userData.autoRotate !== false) {
        model.rotation.y += 0.004;
      }
      if (model.userData.led) {
        model.userData.led.material.opacity = 0.4 + Math.sin(time * 4) * 0.6;
      }
    }

    if (model.userData.type === 'dragsail') {
      model.rotation.y += 0.003;
    }

    if (model.userData.type === 'debris') {
      model.rotation.x += 0.018;
      model.rotation.y += 0.024;
      model.rotation.z += 0.012;
      if (model.userData.ring) {
        const s = 1.0 + Math.sin(time * 5) * 0.2;
        model.userData.ring.scale.set(s, s, 1);
        model.userData.ring.material.opacity = 0.2 + Math.sin(time * 5) * 0.3;
      }
    }

    if (model.userData.type === 'plume') {
      const sc = model.userData.scale || 1.0;
      if (model.userData.core) {
        model.userData.core.scale.y = 0.9 + Math.random() * 0.25;
      }
      if (model.userData.mid) {
        model.userData.mid.scale.y = 0.85 + Math.random() * 0.35;
        model.userData.mid.material.opacity = 0.5 + Math.random() * 0.3;
      }
      if (model.userData.plumeHalo) {
        model.userData.plumeHalo.material.opacity = 0.5 + Math.random() * 0.25;
      }
      if (model.userData.sparks) {
        const pos = model.userData.sparks.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - 0.03 * sc;
          if (y < -1.8 * sc) {
            y = -0.3 * sc;
            pos.setX(i, (Math.random() - 0.5) * 0.2 * sc);
            pos.setZ(i, (Math.random() - 0.5) * 0.2 * sc);
          }
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    if (model.userData.type === 'ground_station') {
      if (model.userData.dishGroup) {
        model.userData.dishGroup.rotation.y = Math.sin(time * 0.5) * 0.6;
        model.userData.dishGroup.rotation.x = -Math.PI / 4 + Math.sin(time * 0.3) * 0.2;
      }
      if (model.userData.beacon) {
        model.userData.beacon.material.opacity = 0.4 + Math.sin(time * 6) * 0.6;
      }
    }

    if (model.userData.type === 'reentry') {
      if (model.userData.shock) {
        model.userData.shock.scale.set(
          1.0 + Math.random() * 0.15,
          1.0 + Math.random() * 0.2,
          1.0 + Math.random() * 0.15
        );
      }
      if (model.userData.trail) {
        const pos = model.userData.trail.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - 0.05;
          if (y < -2.5) {
            y = 0.5;
            pos.setX(i, (Math.random() - 0.5) * 0.3);
            pos.setZ(i, (Math.random() - 0.5) * 0.3);
          }
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SpacecraftModels;
}
