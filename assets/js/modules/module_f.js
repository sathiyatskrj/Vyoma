/**
 * VYOMA ASTRODYNAMICS - Module F: Operations Dashboard & 3D Digital Twin (Rigorous Physics)
 * Real-Time Keplerian Orbit Propagation with J2 Nodal Regression,
 * Topocentric Ground Station Geometry (AOS/LOS/Elevation/Doppler Shift),
 * Tracking 3D Radar Dishes & Dynamic RF Uplink/Downlink Data Beam
 */

class ModuleF_Controller {
  constructor() {
    this.viz = null;
    this.timer = null;
    this.vehicleType = 'CUBESAT';
    this.epochTime = Date.now() * 0.001;

    // Cartosat-3 SSO Baseline Orbital Elements (509 km, inc = 97.45 deg)
    this.coe = {
      a: 6887.137, // km
      ecc: 0.0012,
      inc: 97.45,  // deg (retrograde Sun-Synchronous Orbit)
      raan: 75.0,  // deg
      argp: 20.0,  // deg
      nu0: 0.0     // deg at epoch
    };

    this.satState = {
      lat: 12.97,
      lon: 77.59,
      alt: 509.2,
      velocity: 7.612,
      batterySoc: 96.4,
      propellantRemainingKg: 1.84,
      solarArrayWatts: 45.2,
      rwRpm: 2450
    };

    // Real Global Ground Station Network with geographic coordinates
    this.groundStations = [
      { name: 'ISTRAC Bengaluru (ISRO)', lat: 12.97, lon: 77.59, color: '#10b981', minElevDeg: 5.0 },
      { name: 'Svalbard Satellite Station', lat: 78.22, lon: 15.65, color: '#00f0ff', minElevDeg: 5.0 },
      { name: 'Goldstone DSN (NASA)', lat: 35.42, lon: -116.89, color: '#ffb703', minElevDeg: 5.0 },
      { name: 'Madrid DSN (ESA/NASA)', lat: 40.42, lon: -4.25, color: '#9d4edd', minElevDeg: 5.0 },
      { name: 'Canberra DSN (NASA/CSIRO)', lat: -35.40, lon: 148.98, color: '#f43f5e', minElevDeg: 5.0 }
    ];

    this.activePassGS = null;
    this.tleKey = 'CARTOSAT_3';
    this.satrec = null;
    this.rocketMesh = null;
    this.gncState = {
      mrp: [0.06, -0.04, 0.03],
      omega: [0.002, -0.001, 0.0015],
      intSigma: [0, 0, 0],
      rwRpm: [2420, -1840, 960],
      batterySoc: 96.4
    };
    this.latestGNC = null;
    this.latestEclipse = { factor: 1.0, state: 'FULL_SUN' };
    this.latestTopo = null;
    this._loadSelectedTLE('CARTOSAT_3');
    this.init();
  }

  _loadSelectedTLE(key) {
    this.tleKey = key;
    if (typeof SGP4Engine !== 'undefined' && ASTRO_CONSTANTS.TLE_CATALOG && ASTRO_CONSTANTS.TLE_CATALOG[key]) {
      const entry = ASTRO_CONSTANTS.TLE_CATALOG[key];
      try {
        this.satrec = SGP4Engine.parseTLE(entry.line1, entry.line2, entry.name);
        this.coe = {
          a: this.satrec.semimajorKm,
          ecc: this.satrec.ecco,
          inc: (this.satrec.inclo * 180) / Math.PI,
          raan: (this.satrec.nodeo * 180) / Math.PI,
          argp: (this.satrec.argpo * 180) / Math.PI,
          nu0: (this.satrec.mo * 180) / Math.PI
        };
      } catch (e) {
        console.warn('SGP4 TLE parse warning:', e);
      }
    }
  }

  init() {
    // 1. Initialize dedicated 3D Digital Twin Globe
    try {
      this.viz = new SpaceVisualizer3D('modF-canvas-container', { defaultDistance: 16.0, showEarth: true });
      this.setup3DGroundStationsAndOrbit();
    } catch (e) {
      console.warn('Module F 3D Globe initialization:', e);
    }

    this.bindEvents();
    this.startLiveTelemetryStream();
    this.renderGroundTrackMap();
  }

  bindEvents() {
    const vehicleSelect = document.getElementById('modF-vehicle-type');
    if (vehicleSelect) {
      vehicleSelect.addEventListener('change', (e) => {
        this.vehicleType = e.target.value;
        this.setup3DGroundStationsAndOrbit();
      });
    }
    const tleSelect = document.getElementById('modF-tle-select');
    if (tleSelect) {
      tleSelect.addEventListener('change', (e) => {
        this._loadSelectedTLE(e.target.value);
        this.setup3DGroundStationsAndOrbit();
        if (window.App) window.App.showToast(`SGP4 Propagator switched to ${ASTRO_CONSTANTS.TLE_CATALOG[e.target.value]?.name || e.target.value}`);
      });
    }
  }

  setup3DGroundStationsAndOrbit() {
    if (!this.viz) return;
    this.viz.clearOrbits();
    this.rocketMesh = null;

    // 1. Place 3D Ground Station Radar models + Vue-Cesium coverage rings on Earth
    for (const gs of this.groundStations) {
      this.viz.addGroundStation(gs.lat, gs.lon, gs.color === '#10b981' ? 0x10b981 : 0x00f0ff);
    }

    // 2. Render SGP4 TLE Orbit Trajectory (or Keplerian fallback)
    let orbitPts = [];
    if (this.satrec && typeof SGP4Engine !== 'undefined') {
      orbitPts = SGP4Engine.sampleOrbit(this.satrec, (this.satrec.periodMin || 95) * 1.02, 1.5);
    }
    if (orbitPts.length < 10) {
      const rKm = this.coe.a;
      const incRad = MathUtils.deg2rad(this.coe.inc);
      for (let i = 0; i <= 90; i++) {
        const nu = (i / 90) * 2 * Math.PI;
        orbitPts.push(new Vector3D(rKm * Math.cos(nu), rKm * Math.sin(nu) * Math.cos(incRad), rKm * Math.sin(nu) * Math.sin(incRad)));
      }
    }
    this.viz.renderOrbit(orbitPts, 0x00f0ff);
  }

  /**
   * RIGOROUS KEPLERIAN PROPAGATOR + J2 NODAL REGRESSION + GROUND STATION GEOMETRY
   * Replaces synthetic Math.sin telemetry with true orbital state propagation!
   */
  startLiveTelemetryStream() {
    if (this.timer) clearInterval(this.timer);

    this.timer = setInterval(() => {
      const currentTime = Date.now() * 0.001;
      const dtSec = (currentTime - this.epochTime) * 4.0;
      const nowDate = new Date();
      const jdNow = (typeof FramesAndTime !== 'undefined') ? FramesAndTime.dateToJD(nowDate) + dtSec / 86400.0 : 2461395.5;
      const thetaG = (typeof FramesAndTime !== 'undefined') ? FramesAndTime.jdToGMST(jdNow) : ((ASTRO_CONSTANTS.OMEGA_EARTH * dtSec) % (2 * Math.PI));

      let satPosEci, satVelEci;
      if (this.satrec && typeof SGP4Engine !== 'undefined') {
        const tsinceMin = dtSec / 60.0;
        const prop = SGP4Engine.propagate(this.satrec, tsinceMin);
        if (prop) {
          satPosEci = prop.r;
          satVelEci = prop.v;
        }
      }

      if (!satPosEci) {
        const mu = ASTRO_CONSTANTS.MU_EARTH;
        const n = Math.sqrt(mu / Math.pow(this.coe.a, 3));
        const M = (MathUtils.deg2rad(this.coe.nu0) + n * dtSec) % (2 * Math.PI);
        let E = M;
        for (let k = 0; k < 5; k++) {
          E = E - (E - this.coe.ecc * Math.sin(E) - M) / (1.0 - this.coe.ecc * Math.cos(E));
        }
        const sinNu = (Math.sqrt(1.0 - this.coe.ecc * this.coe.ecc) * Math.sin(E)) / (1.0 - this.coe.ecc * Math.cos(E));
        const cosNu = (Math.cos(E) - this.coe.ecc) / (1.0 - this.coe.ecc * Math.cos(E));
        const nu = Math.atan2(sinNu, cosNu);
        const r = (this.coe.a * (1.0 - this.coe.ecc * this.coe.ecc)) / (1.0 + this.coe.ecc * Math.cos(nu));
        const p = this.coe.a * (1.0 - this.coe.ecc * this.coe.ecc);
        const j2DriftRate = -1.5 * ASTRO_CONSTANTS.J2_EARTH * Math.pow(ASTRO_CONSTANTS.R_EARTH / p, 2) * n * Math.cos(MathUtils.deg2rad(this.coe.inc));
        const currentRaan = MathUtils.deg2rad(this.coe.raan) + j2DriftRate * dtSec;
        const u = MathUtils.deg2rad(this.coe.argp) + nu;
        const incRad = MathUtils.deg2rad(this.coe.inc);
        satPosEci = new Vector3D(
          r * (Math.cos(currentRaan) * Math.cos(u) - Math.sin(currentRaan) * Math.sin(u) * Math.cos(incRad)),
          r * (Math.sin(currentRaan) * Math.cos(u) + Math.cos(currentRaan) * Math.sin(u) * Math.cos(incRad)),
          r * (Math.sin(u) * Math.sin(incRad))
        );
        const vMag = Math.sqrt(mu * (2.0 / r - 1.0 / this.coe.a));
        satVelEci = new Vector3D(-satPosEci.y, satPosEci.x, 0).unit().scale(vMag);
      }

      const rMag = satPosEci.norm();
      const geo = (typeof FramesAndTime !== 'undefined')
        ? FramesAndTime.ecefToGeodetic(FramesAndTime.eciToEcef(satPosEci, thetaG))
        : { latDeg: MathUtils.rad2deg(Math.asin(satPosEci.z / rMag)), lonDeg: MathUtils.rad2deg(Math.atan2(satPosEci.y, satPosEci.x)), altKm: rMag - ASTRO_CONSTANTS.R_EARTH };

      this.satState.lat = geo.latDeg;
      this.satState.lon = geo.lonDeg;
      this.satState.alt = geo.altKm;
      this.satState.velocity = satVelEci.norm();

      // Conical Earth Eclipse & AVS Basilisk 6-DOF GNC Step
      if (typeof FramesAndTime !== 'undefined') {
        const rSun = FramesAndTime.getSunEciPosition(jdNow);
        this.latestEclipse = FramesAndTime.computeEclipse(satPosEci, rSun, ASTRO_CONSTANTS.R_EARTH);
        const cosSun = Math.max(0.2, Math.abs(satPosEci.unit().dot(rSun.unit())));
        if (typeof OptimalControl.basiliskGNCStep === 'function') {
          this.latestGNC = OptimalControl.basiliskGNCStep(this.gncState, [0, 0, 0], this.latestEclipse.factor, cosSun, 0.25);
          this.satState.solarArrayWatts = this.latestGNC.solarWatts;
          this.satState.batterySoc = this.latestGNC.batterySoc;
          this.satState.rwRpm = Math.round(this.latestGNC.rwRpm[0]);
        }
      }

      // 3. Real Orekit-Style Topocentric Look Angles & S-Band Doppler
      this.computeGroundStationPasses(satPosEci, satVelEci, thetaG);

      // 4. Update 3D Visualizer Model Position (reuses single rocket mesh!)
      if (this.viz) {
        if (this.vehicleType === 'ROCKET') {
          if (!this.rocketMesh) {
            this.rocketMesh = this.viz.addRocketModel(satPosEci, 0.45);
          } else {
            this.rocketMesh.position.set(satPosEci.x * this.viz.SCALE, satPosEci.z * this.viz.SCALE, -satPosEci.y * this.viz.SCALE);
          }
          if (this.viz.spacecraftModel) this.viz.spacecraftModel.visible = false;
        } else {
          if (this.rocketMesh) this.rocketMesh.visible = false;
          this.viz.setSpacecraftPosition(satPosEci, 0x00f0ff);
          if (this.viz.spacecraftModel) this.viz.spacecraftModel.visible = true;
        }
      }

      this.updateTelemetryUI();
      this.renderGroundTrackMap();
    }, 80);
  }

  /**
   * Topocentric Elevation, Azimuth, Slant Range & S-Band Doppler (Orekit / FramesAndTime)
   */
  computeGroundStationPasses(satPosEci, satVelEci, thetaG) {
    let highestElev = -90.0;
    let activeStation = null;
    let bestTopo = null;

    for (const gs of this.groundStations) {
      const topo = (typeof FramesAndTime !== 'undefined')
        ? FramesAndTime.eciToTopocentric(satPosEci, satVelEci, gs.lat, gs.lon, 0.0, thetaG, 2.25)
        : { azimuthDeg: 0, elevationDeg: -20, rangeKm: 2000, dopplerKHz: 0 };

      if (topo.elevationDeg > highestElev) {
        highestElev = topo.elevationDeg;
        bestTopo = { gs, ...topo };
      }
      if (topo.elevationDeg >= gs.minElevDeg) {
        activeStation = { gs, elevDeg: topo.elevationDeg, slantRangeKm: topo.rangeKm, azDeg: topo.azimuthDeg, dopplerKHz: topo.dopplerKHz };
      }
    }
    this.latestTopo = activeStation || bestTopo;

    if (activeStation && this.viz) {
      this.activePassGS = activeStation;
      this.viz.setRfDataLink(activeStation.gs.lat, activeStation.gs.lon, satPosEci, 0x10b981);
    } else if (this.viz) {
      this.activePassGS = null;
      this.viz.clearRfDataLink();
    }
  }

  updateTelemetryUI() {
    const elLat = document.getElementById('modF-tlm-lat');
    const elLon = document.getElementById('modF-tlm-lon');
    const elAlt = document.getElementById('modF-tlm-alt');
    const elVel = document.getElementById('modF-tlm-vel');
    const elPwr = document.getElementById('modF-tlm-pwr');
    const elProp = document.getElementById('modF-tlm-prop');

    if (elLat) elLat.innerText = `${this.satState.lat >= 0 ? '+' : ''}${this.satState.lat.toFixed(2)}°`;
    if (elLon) elLon.innerText = `${this.satState.lon >= 0 ? '+' : ''}${this.satState.lon.toFixed(2)}°`;
    if (elAlt) elAlt.innerText = `${this.satState.alt.toFixed(1)} km`;
    if (elVel) elVel.innerText = `${this.satState.velocity.toFixed(3)} km/s`;
    if (elPwr) elPwr.innerText = `${this.satState.solarArrayWatts.toFixed(1)} W`;
    if (elProp) elProp.innerText = `${this.satState.propellantRemainingKg.toFixed(2)} kg`;

    const elEcl = document.getElementById('modF-tlm-eclipse');
    const elSoc = document.getElementById('modF-tlm-soc');
    const elMrp = document.getElementById('modF-tlm-mrp');
    const elDop = document.getElementById('modF-tlm-doppler');
    if (elEcl && this.latestEclipse) elEcl.innerText = this.latestEclipse.state;
    if (elSoc) elSoc.innerText = `${this.satState.batterySoc.toFixed(1)}%`;
    if (elMrp && this.latestGNC) elMrp.innerText = `${this.latestGNC.mrpNorm.toFixed(4)} | RW ${this.satState.rwRpm} rpm`;
    if (elDop && this.latestTopo) {
      const dop = this.latestTopo.dopplerKHz !== undefined ? this.latestTopo.dopplerKHz : 0;
      const elv = this.latestTopo.elevDeg !== undefined ? this.latestTopo.elevDeg : this.latestTopo.elevationDeg;
      elDop.innerText = `El ${elv.toFixed(1)}° | Δf ${dop >= 0 ? '+' : ''}${dop.toFixed(1)} kHz`;
    }
  }

  renderGroundTrackMap() {
    const canvas = document.getElementById('modF-canvas-groundtrack');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // 1. High-Res World Coastlines + Live UTC Day/Night Solar Terminator
    if (typeof SpaceRealism !== 'undefined') {
      SpaceRealism.drawWorldMap2D(ctx, w, h);
    } else {
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, w, h);
    }

    // 1b. Sinusoidal Ground-Track Curve (1 full orbit ahead & behind with Earth rotation!)
    const mu = ASTRO_CONSTANTS.MU_EARTH;
    const n = Math.sqrt(mu / Math.pow(this.coe.a, 3)); // rad/s
    const incRad = MathUtils.deg2rad(this.coe.inc);
    const omegaEarth = 7.2921159e-5; // rad/s
    const periodSec = (2 * Math.PI) / n;

    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let prevX = null;
    const samples = 140;
    const curLatRad = MathUtils.deg2rad(this.satState.lat);
    const u0 = Math.asin(Math.max(-1, Math.min(1, Math.sin(curLatRad) / Math.sin(incRad))));
    for (let i = -samples / 2; i <= samples / 2; i++) {
      const dt = (i / samples) * periodSec * 1.1;
      const u = u0 + n * dt;
      const lat = Math.asin(Math.sin(incRad) * Math.sin(u));
      const lonOffset = Math.atan2(Math.cos(incRad) * Math.sin(u), Math.cos(u)) - Math.atan2(Math.cos(incRad) * Math.sin(u0), Math.cos(u0));
      let lonDeg = this.satState.lon + MathUtils.rad2deg(lonOffset - omegaEarth * dt);
      lonDeg = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
      const px = ((lonDeg + 180) / 360) * w;
      const py = ((90 - MathUtils.rad2deg(lat)) / 180) * h;
      if (prevX === null || Math.abs(px - prevX) > w * 0.5) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
      prevX = px;
    }
    ctx.stroke();
    ctx.restore();

    // 2. Ground Station Markers & Visibility Footprint Masks (Coverage Cones)
    for (const gs of this.groundStations) {
      const gsX = ((gs.lon + 180) / 360) * w;
      const gsY = ((90 - gs.lat) / 180) * h;

      // Visibility footprint circle (~2200 km radius for 509 km SSO)
      const footprintRadiusPx = (2200 / 40075) * w;
      ctx.beginPath();
      ctx.arc(gsX, gsY, footprintRadiusPx, 0, Math.PI * 2);
      ctx.fillStyle = gs.color === '#10b981' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(0, 240, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = gs.color;
      ctx.stroke();

      // Station center dot
      ctx.fillStyle = gs.color;
      ctx.beginPath(); ctx.arc(gsX, gsY, 4, 0, Math.PI * 2); ctx.fill();

      // Label
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.fillText(gs.name, gsX + 6, gsY - 3);
    }

    // 3. Current Sub-Satellite Point Marker
    const satX = ((this.satState.lon + 180) / 360) * w;
    const satY = ((90 - this.satState.lat) / 180) * h;

    // Sat footprint
    const satFootprintPx = (2200 / 40075) * w;
    ctx.beginPath();
    ctx.arc(satX, satY, satFootprintPx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sat Icon
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath(); ctx.arc(satX, satY, 5, 0, Math.PI * 2); ctx.fill();

    // RF Link line if active pass
    if (this.activePassGS) {
      const gsX = ((this.activePassGS.gs.lon + 180) / 360) * w;
      const gsY = ((90 - this.activePassGS.gs.lat) / 180) * h;

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(satX, satY); ctx.lineTo(gsX, gsY); ctx.stroke();

      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 10px JetBrains Mono, monospace';
      ctx.fillText(`UPLINK ACTIVE (${this.activePassGS.elevDeg.toFixed(1)}° El)`, satX + 8, satY + 12);
    } else {
      ctx.fillStyle = '#00f0ff';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText('CARTOSAT-3', satX + 8, satY - 4);
    }
  }

  onWindowResize() {
    if (this.viz && this.viz.onWindowResize) this.viz.onWindowResize();
    this.renderGroundTrackMap();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleF_Controller;
}
