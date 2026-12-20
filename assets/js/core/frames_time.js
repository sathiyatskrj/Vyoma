/**
 * VYOMA ASTRODYNAMICS v2.0 - Frames, Time Scales, Ephemerides & Eclipse Engine
 * Algorithms adapted from: Orekit, ANISE, poliastro, and tudatpy
 *   - UTC / TT / Julian Date / GMST transformations (Orekit TimeScales)
 *   - WGS84 Geodetic <-> ECEF <-> ECI (GCRF) <-> Topocentric SEZ (poliastro / Orekit)
 *   - Analytical Solar & Lunar ECI Ephemerides + J2000 Heliocentric Planet States (JPL / poliastro)
 *   - Conical Umbra / Penumbra Shadow Function (Escobal / Orekit EclipseDetector)
 */

class FramesAndTime {
  /**
   * Convert JS Date (UTC) or Y/M/D/H/M/S to Julian Date
   */
  static dateToJD(date = new Date()) {
    const y = date.getUTCFullYear();
    let m = date.getUTCMonth() + 1;
    const d = date.getUTCDate() +
      (date.getUTCHours() + (date.getUTCMinutes() + (date.getUTCSeconds() + date.getUTCMilliseconds() / 1000) / 60) / 60) / 24;

    let yr = y;
    if (m <= 2) {
      yr -= 1;
      m += 12;
    }
    const A = Math.floor(yr / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (yr + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  /**
   * Julian Centuries since J2000.0 (2451545.0)
   */
  static julianCenturies(jd) {
    return (jd - 2451545.0) / 36525.0;
  }

  /**
   * Greenwich Mean Sidereal Time (GMST) in radians [0, 2pi)
   * IAU 1982 / Vallado Ch. 3 formulation
   */
  static jdToGMST(jd) {
    const T_ut1 = (jd - 2451545.0) / 36525.0;
    let thetaSec = 67310.54841 +
      (876600.0 * 3600.0 + 8640184.812866) * T_ut1 +
      0.093104 * T_ut1 * T_ut1 -
      6.2e-6 * T_ut1 * T_ut1 * T_ut1;
    thetaSec = ((thetaSec % 86400.0) + 86400.0) % 86400.0;
    return ((thetaSec / 240.0) * Math.PI) / 180.0;
  }

  /**
   * Earth-Centered Inertial (ECI) -> Earth-Centered Earth-Fixed (ECEF)
   */
  static eciToEcef(rEci, gmstRad) {
    const c = Math.cos(gmstRad);
    const s = Math.sin(gmstRad);
    return new Vector3D(
      c * rEci.x + s * rEci.y,
      -s * rEci.x + c * rEci.y,
      rEci.z
    );
  }

  /**
   * ECEF -> ECI
   */
  static ecefToEci(rEcef, gmstRad) {
    const c = Math.cos(gmstRad);
    const s = Math.sin(gmstRad);
    return new Vector3D(
      c * rEcef.x - s * rEcef.y,
      s * rEcef.x + c * rEcef.y,
      rEcef.z
    );
  }

  /**
   * WGS84 Ellipsoidal Geodetic (latDeg, lonDeg, altKm) -> ECEF (km)
   * Matches poliastro/core/events.py & Orekit OneAxisEllipsoid
   */
  static geodeticToEcef(latDeg, lonDeg, altKm = 0.0) {
    const Re = ASTRO_CONSTANTS.R_EARTH;
    const f = ASTRO_CONSTANTS.WGS84_F;
    const e2 = 2 * f - f * f;

    const phi = (latDeg * Math.PI) / 180.0;
    const lam = (lonDeg * Math.PI) / 180.0;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const N = Re / Math.sqrt(1.0 - e2 * sinP * sinP);

    return new Vector3D(
      (N + altKm) * cosP * Math.cos(lam),
      (N + altKm) * cosP * Math.sin(lam),
      (N * (1.0 - e2) + altKm) * sinP
    );
  }

  /**
   * ECEF (km) -> Geodetic { latDeg, lonDeg, altKm } via Bowring iterative method
   */
  static ecefToGeodetic(rEcef) {
    const Re = ASTRO_CONSTANTS.R_EARTH;
    const f = ASTRO_CONSTANTS.WGS84_F;
    const e2 = 2 * f - f * f;

    const p = Math.sqrt(rEcef.x * rEcef.x + rEcef.y * rEcef.y);
    const lonRad = Math.atan2(rEcef.y, rEcef.x);
    let latRad = Math.atan2(rEcef.z, p * (1.0 - e2));

    for (let i = 0; i < 4; i++) {
      const sinP = Math.sin(latRad);
      const N = Re / Math.sqrt(1.0 - e2 * sinP * sinP);
      latRad = Math.atan2(rEcef.z + e2 * N * sinP, p);
    }

    const sinP = Math.sin(latRad);
    const N = Re / Math.sqrt(1.0 - e2 * sinP * sinP);
    const altKm = p / Math.max(1e-8, Math.cos(latRad)) - N;

    return {
      latDeg: (latRad * 180.0) / Math.PI,
      lonDeg: (lonRad * 180.0) / Math.PI,
      altKm
    };
  }

  /**
   * Compute Topocentric South-East-Zenith (SEZ) Look Angles & RF Doppler
   * from Ground Station to Spacecraft (Orekit TopocentricFrame + RangeRate)
   */
  static eciToTopocentric(rSatEci, vSatEci, latDeg, lonDeg, altKm, gmstRad, rfFreqGHz = 2.25) {
    const rGsEcef = this.geodeticToEcef(latDeg, lonDeg, altKm);
    const rGsEci = this.ecefToEci(rGsEcef, gmstRad);
    const vGsEci = new Vector3D(
      -ASTRO_CONSTANTS.OMEGA_EARTH * rGsEci.y,
      ASTRO_CONSTANTS.OMEGA_EARTH * rGsEci.x,
      0
    );

    const rhoEci = rSatEci.sub(rGsEci);
    const rhoDotEci = vSatEci.sub(vGsEci);
    const rangeKm = rhoEci.norm();
    const rangeRateKmS = rhoEci.dot(rhoDotEci) / Math.max(1e-6, rangeKm);

    // Rotate rhoEci to ECEF then to local SEZ
    const rhoEcef = this.eciToEcef(rhoEci, gmstRad);
    const phi = (latDeg * Math.PI) / 180.0;
    const lam = (lonDeg * Math.PI) / 180.0;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    const sinL = Math.sin(lam), cosL = Math.cos(lam);

    const S = sinP * cosL * rhoEcef.x + sinP * sinL * rhoEcef.y - cosP * rhoEcef.z;
    const E = -sinL * rhoEcef.x + cosL * rhoEcef.y;
    const Z = cosP * cosL * rhoEcef.x + cosP * sinL * rhoEcef.y + sinP * rhoEcef.z;

    const elRad = Math.asin(Math.max(-1, Math.min(1, Z / Math.max(1e-6, rangeKm))));
    let azRad = Math.atan2(E, -S);
    if (azRad < 0) azRad += 2 * Math.PI;

    // Classical Doppler shift delta_f = -(rangeRate / c) * f0 (in kHz)
    const f0Hz = rfFreqGHz * 1e9;
    const dopplerKHz = (-(rangeRateKmS / ASTRO_CONSTANTS.SPEED_OF_LIGHT) * f0Hz) / 1000.0;

    return {
      azimuthDeg: (azRad * 180.0) / Math.PI,
      elevationDeg: (elRad * 180.0) / Math.PI,
      rangeKm,
      rangeRateKmS,
      dopplerKHz
    };
  }

  /**
   * Analytical ECI Sun Position Vector (km) - Vallado Algorithm 29
   */
  static getSunEciPosition(jd) {
    const T_ut1 = (jd - 2451545.0) / 36525.0;
    const d2r = Math.PI / 180.0;
    const lamM = 280.460 + 36000.771 * T_ut1;
    const M = (357.5291092 + 35999.05034 * T_ut1) * d2r;
    const lamEcl = (lamM + 1.914666471 * Math.sin(M) + 0.019994643 * Math.sin(2 * M)) * d2r;
    const rAU = 1.000140612 - 0.016708617 * Math.cos(M) - 0.000139589 * Math.cos(2 * M);
    const eps = (23.439291 - 0.0130042 * T_ut1) * d2r;
    const rKm = rAU * ASTRO_CONSTANTS.AU_KM;

    return new Vector3D(
      rKm * Math.cos(lamEcl),
      rKm * Math.cos(eps) * Math.sin(lamEcl),
      rKm * Math.sin(eps) * Math.sin(lamEcl)
    );
  }

  /**
   * Analytical ECI Moon Position Vector (km) - Vallado Algorithm 31
   */
  static getMoonEciPosition(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const d2r = Math.PI / 180.0;
    const lEcl = (
      218.32 + 481267.8813 * T +
      6.29 * Math.sin((134.9 + 477198.85 * T) * d2r) -
      1.27 * Math.sin((259.2 - 413335.38 * T) * d2r) +
      0.66 * Math.sin((235.7 + 890534.23 * T) * d2r) +
      0.21 * Math.sin((269.9 + 954397.70 * T) * d2r) -
      0.19 * Math.sin((357.5 + 35999.05 * T) * d2r) -
      0.11 * Math.sin((186.6 + 966404.05 * T) * d2r)
    ) * d2r;

    const phiEcl = (
      5.13 * Math.sin((93.3 + 483202.03 * T) * d2r) +
      0.28 * Math.sin((228.2 + 960400.87 * T) * d2r) -
      0.28 * Math.sin((318.3 + 6003.18 * T) * d2r) -
      0.17 * Math.sin((217.6 - 407332.20 * T) * d2r)
    ) * d2r;

    const parallax = (
      0.9508 +
      0.0518 * Math.cos((134.9 + 477198.85 * T) * d2r) +
      0.0095 * Math.cos((259.2 - 413335.38 * T) * d2r) +
      0.0078 * Math.cos((235.7 + 890534.23 * T) * d2r) +
      0.0028 * Math.cos((269.9 + 954397.70 * T) * d2r)
    ) * d2r;

    const rKm = ASTRO_CONSTANTS.R_EARTH / Math.sin(parallax);
    const eps = (23.439291 - 0.0130042 * T) * d2r;

    const l = Math.cos(phiEcl) * Math.cos(lEcl);
    const m = Math.cos(eps) * Math.cos(phiEcl) * Math.sin(lEcl) - Math.sin(eps) * Math.sin(phiEcl);
    const n = Math.sin(eps) * Math.cos(phiEcl) * Math.sin(lEcl) + Math.cos(eps) * Math.sin(phiEcl);

    return new Vector3D(rKm * l, rKm * m, rKm * n);
  }

  /**
   * JPL J2000 Mean Keplerian Planetary Ephemeris (Heliocentric Ecliptic km & km/s)
   * Matches poliastro/constants/mean_elements.py & NASA SSD approx_pos.html
   */
  static getPlanetHeliocentricState(bodyKey, jd) {
    const b = ASTRO_CONSTANTS.SOLAR_SYSTEM[bodyKey];
    if (!b || bodyKey === 'SUN') {
      return { r: new Vector3D(0, 0, 0), v: new Vector3D(0, 0, 0) };
    }
    const T = (jd - 2451545.0) / 36525.0;
    const aKm = (b.aAU + (b.aDot || 0) * T) * ASTRO_CONSTANTS.AU_KM;
    const ecc = b.ecc + (b.eccDot || 0) * T;
    const incDeg = b.incDeg + (b.incDot || 0) * T;
    const Ldeg = b.meanLonDeg + (b.meanLonDot || 0) * T;
    const wBarDeg = b.lonPeriDeg + (b.lonPeriDot || 0) * T;
    const raanDeg = b.lonNodeDeg + (b.lonNodeDot || 0) * T;
    const argpDeg = wBarDeg - raanDeg;

    let Mdeg = ((Ldeg - wBarDeg) % 360 + 360) % 360;
    const Mrad = (Mdeg * Math.PI) / 180.0;
    let E = Mrad;
    for (let k = 0; k < 6; k++) {
      E = E - (E - ecc * Math.sin(E) - Mrad) / (1.0 - ecc * Math.cos(E));
    }
    const sinNu = (Math.sqrt(1 - ecc * ecc) * Math.sin(E)) / (1 - ecc * Math.cos(E));
    const cosNu = (Math.cos(E) - ecc) / (1 - ecc * Math.cos(E));
    const nuDeg = (Math.atan2(sinNu, cosNu) * 180.0) / Math.PI;

    return OrbitalMechanics.coeToCartesian(
      { a: aKm, ecc, inc: incDeg, raan: raanDeg, argp: argpDeg, nu: nuDeg },
      ASTRO_CONSTANTS.MU_SUN
    );
  }

  /**
   * Conical Earth Umbra / Penumbra Shadow Function (Escobal / Orekit EclipseDetector)
   * Returns illumination factor in [0, 1] and state string
   */
  static computeEclipse(rSatEci, rSunEci, rBodyKm = ASTRO_CONSTANTS.R_EARTH) {
    const rSunMag = rSunEci.norm();
    const sHat = rSunEci.scale(1.0 / Math.max(1.0, rSunMag));
    const proj = rSatEci.dot(sHat);

    // If satellite is on the sunward side of Earth, it is fully sunlit
    if (proj >= 0) {
      return { factor: 1.0, state: 'FULL_SUN' };
    }

    const rPerp = rSatEci.sub(sHat.scale(proj)).norm();
    const dShadow = -proj; // distance behind Earth center along anti-sun vector

    // Apparent semi-cone angles for Umbra and Penumbra
    const rSun = ASTRO_CONSTANTS.R_SUN;
    const sinAlphaUmb = (rSun - rBodyKm) / rSunMag;
    const sinAlphaPen = (rSun + rBodyKm) / rSunMag;

    const rUmbra = Math.max(0, rBodyKm - dShadow * sinAlphaUmb);
    const rPenumbra = rBodyKm + dShadow * sinAlphaPen;

    if (rPerp <= rUmbra) {
      return { factor: 0.0, state: 'UMBRA' };
    }
    if (rPerp < rPenumbra) {
      const factor = Math.max(0.0, Math.min(1.0, (rPerp - rUmbra) / Math.max(1e-6, rPenumbra - rUmbra)));
      return { factor, state: 'PENUMBRA' };
    }
    return { factor: 1.0, state: 'FULL_SUN' };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = FramesAndTime;
}
