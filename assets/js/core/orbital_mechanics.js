/**
 * VYOMA ASTRODYNAMICS - Orbital Mechanics Core Algorithms
 */
class OrbitalMechanics {
  /**
   * Convert Classical Keplerian Orbital Elements (COEs) to Cartesian State Vector (r, v) in ECI
   * Exact analytical 3-1-3 Euler transformation (Perifocal PQW -> ECI)
   * @param {Object} coe { a (km), ecc, inc (deg), raan (deg), argp (deg), nu (deg) }
   * @param {number} mu Gravitational parameter (default Earth)
   * @returns {Object} { r: Vector3D (km), v: Vector3D (km/s) }
   */
  static coeToCartesian(coe, mu = ASTRO_CONSTANTS.MU_EARTH) {
    const a = coe.a;
    const e = Math.max(0, Math.min(0.999999, coe.ecc || 0));
    const inc = MathUtils.deg2rad(coe.inc || 0);
    const raan = MathUtils.deg2rad(coe.raan || 0);
    const argp = MathUtils.deg2rad(coe.argp || 0);
    const nu = MathUtils.deg2rad(coe.nu || 0);

    const p = a * (1.0 - e * e); // semilatus rectum
    const rMag = p / (1.0 + e * Math.cos(nu));

    // Position and velocity in the perifocal coordinate frame (PQW)
    const rPQW = new Vector3D(
      rMag * Math.cos(nu),
      rMag * Math.sin(nu),
      0
    );

    const vFactor = Math.sqrt(mu / Math.max(1e-12, p));
    const vPQW = new Vector3D(
      -vFactor * Math.sin(nu),
      vFactor * (e + Math.cos(nu)),
      0
    );

    // Direction unit vectors in ECI (columns of rotation matrix R_pqw_to_eci)
    const Px = Math.cos(raan) * Math.cos(argp) - Math.sin(raan) * Math.sin(argp) * Math.cos(inc);
    const Py = Math.sin(raan) * Math.cos(argp) + Math.cos(raan) * Math.sin(argp) * Math.cos(inc);
    const Pz = Math.sin(argp) * Math.sin(inc);

    const Qx = -Math.cos(raan) * Math.sin(argp) - Math.sin(raan) * Math.cos(argp) * Math.cos(inc);
    const Qy = -Math.sin(raan) * Math.sin(argp) + Math.cos(raan) * Math.cos(argp) * Math.cos(inc);
    const Qz = Math.cos(argp) * Math.sin(inc);

    const rECI = new Vector3D(
      rPQW.x * Px + rPQW.y * Qx,
      rPQW.x * Py + rPQW.y * Qy,
      rPQW.x * Pz + rPQW.y * Qz
    );

    const vECI = new Vector3D(
      vPQW.x * Px + vPQW.y * Qx,
      vPQW.x * Py + vPQW.y * Qy,
      vPQW.x * Pz + vPQW.y * Qz
    );

    return { r: rECI, v: vECI };
  }

  /**
   * Convert Cartesian State Vector (r, v) to Classical Keplerian Elements
   * @param {Vector3D} r Position vector in km
   * @param {Vector3D} v Velocity vector in km/s
   * @param {number} mu Gravitational parameter
   * @returns {Object} { a, ecc, inc, raan, argp, nu, period, energy, rp, ra }
   */
  static cartesianToCoe(r, v, mu = ASTRO_CONSTANTS.MU_EARTH) {
    const rMag = r.norm();
    const vMag = v.norm();
    if (rMag === 0) return null;

    // Specific angular momentum h = r x v
    const h = r.cross(v);
    const hMag = h.norm();

    // Node vector N = k x h = [-hy, hx, 0]
    const n = new Vector3D(-h.y, h.x, 0);
    const nMag = n.norm();

    // Eccentricity vector e = ((v^2 - mu/r)*r - (r.v)*v) / mu
    const v2 = vMag * vMag;
    const rDotV = r.dot(v);
    const eVec = r.scale(v2 - mu / rMag).sub(v.scale(rDotV)).scale(1 / mu);
    const ecc = eVec.norm();

    // Specific orbital energy epsilon = v^2/2 - mu/r
    const energy = 0.5 * v2 - mu / rMag;

    let a;
    if (Math.abs(1.0 - ecc) > 1e-7) {
      a = -mu / (2.0 * energy);
    } else {
      a = Infinity; // Parabolic
    }

    // Inclination: inc = acos(hz / h)
    const incRad = Math.acos(Math.max(-1, Math.min(1, h.z / Math.max(1e-12, hMag))));

    // RAAN: Omega = acos(nx / n)
    let raanRad = 0;
    if (nMag > 1e-7) {
      raanRad = Math.acos(Math.max(-1, Math.min(1, n.x / nMag)));
      if (n.y < 0) raanRad = 2 * Math.PI - raanRad;
    }

    // Argument of Periapsis: omega = acos(n . e / (n * e))
    let argpRad = 0;
    if (nMag > 1e-7 && ecc > 1e-7) {
      argpRad = Math.acos(Math.max(-1, Math.min(1, n.dot(eVec) / (nMag * ecc))));
      if (eVec.z < 0) argpRad = 2 * Math.PI - argpRad;
    } else if (ecc > 1e-7) {
      argpRad = Math.atan2(eVec.y, eVec.x);
      if (argpRad < 0) argpRad += 2 * Math.PI;
    }

    // True Anomaly: nu = acos(e . r / (e * r))
    let nuRad = 0;
    if (ecc > 1e-7) {
      nuRad = Math.acos(Math.max(-1, Math.min(1, eVec.dot(r) / (ecc * rMag))));
      if (rDotV < 0) nuRad = 2 * Math.PI - nuRad;
    } else {
      if (nMag > 1e-7) {
        nuRad = Math.acos(Math.max(-1, Math.min(1, n.dot(r) / (nMag * rMag))));
        if (r.z < 0) nuRad = 2 * Math.PI - nuRad;
      } else {
        nuRad = Math.atan2(r.y, r.x);
        if (nuRad < 0) nuRad += 2 * Math.PI;
      }
    }

    const period = a > 0 && a !== Infinity ? 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu) : Infinity;
    const rp = a * (1.0 - ecc);
    const ra = a * (1.0 + ecc);

    return {
      a: a,
      ecc: ecc,
      inc: MathUtils.rad2deg(incRad),
      raan: MathUtils.rad2deg(raanRad),
      argp: MathUtils.rad2deg(argpRad),
      nu: MathUtils.rad2deg(nuRad),
      period: period,
      energy: energy,
      hMag: hMag,
      rp: rp,
      ra: ra,
      alt_perigee: rp - ASTRO_CONSTANTS.R_EARTH,
      alt_apogee: ra - ASTRO_CONSTANTS.R_EARTH
    };
  }

  /**
   * Solve Kepler's Equation for Eccentric Anomaly E given Mean Anomaly M
   * M = E - e * sin(E)
   */
  static solveKepler(M, ecc, tol = 1e-10) {
    const e = Math.max(0, Math.min(0.999999, ecc));
    let E = e > 0.8 ? Math.PI : M;
    for (let i = 0; i < 50; i++) {
      const f = E - e * Math.sin(E) - M;
      const fPrime = 1.0 - e * Math.cos(E);
      const dE = f / fPrime;
      E -= dE;
      if (Math.abs(dE) < tol) break;
    }
    return E;
  }

  /**
   * Convert Mean Anomaly M to True Anomaly nu
   */
  static meanToTrueAnomaly(M, ecc) {
    const E = OrbitalMechanics.solveKepler(M, ecc);
    const sinNu = (Math.sqrt(1.0 - ecc * ecc) * Math.sin(E)) / (1.0 - ecc * Math.cos(E));
    const cosNu = (Math.cos(E) - ecc) / (1.0 - ecc * Math.cos(E));
    let nu = Math.atan2(sinNu, cosNu);
    return MathUtils.wrapTwoPi(nu);
  }

  /**
   * Compute J2 Oblateness Perturbation Acceleration
   */
  static computeJ2Accel(r, mu = ASTRO_CONSTANTS.MU_EARTH, R_eq = ASTRO_CONSTANTS.R_EARTH, J2 = ASTRO_CONSTANTS.J2_EARTH) {
    const rMag = r.norm();
    if (rMag < 100) return new Vector3D(0, 0, 0);

    const r2 = rMag * rMag;
    const z2 = r.z * r.z;
    const factor = (1.5 * J2 * mu * R_eq * R_eq) / Math.pow(rMag, 5);

    const ax = factor * r.x * ((5.0 * z2) / r2 - 1.0);
    const ay = factor * r.y * ((5.0 * z2) / r2 - 1.0);
    const az = factor * r.z * ((5.0 * z2) / r2 - 3.0);

    return new Vector3D(ax, ay, az);
  }

  /**
   * Compute J3 + J4 Zonal Harmonics Perturbation Acceleration (km/s^2)
   * Verified against poliastro/core/perturbations.py & tudatpy
   */
  static computeJ3J4Accel(r, mu = ASTRO_CONSTANTS.MU_EARTH, R_eq = ASTRO_CONSTANTS.R_EARTH) {
    const rMag = r.norm();
    if (rMag < 100) return new Vector3D(0, 0, 0);

    const J3 = ASTRO_CONSTANTS.J3_EARTH;
    const J4 = ASTRO_CONSTANTS.J4_EARTH;
    const zr = r.z / rMag;
    const zr2 = zr * zr;
    const zr3 = zr2 * zr;
    const zr4 = zr2 * zr2;

    // J3 zonal term
    const f3 = (0.5 * J3 * mu * Math.pow(R_eq, 3)) / Math.pow(rMag, 5);
    const a3x = f3 * (r.x / rMag) * (5.0 * (7.0 * zr3 - 3.0 * zr));
    const a3y = f3 * (r.y / rMag) * (5.0 * (7.0 * zr3 - 3.0 * zr));
    const a3z = f3 * (3.0 * ((35.0 / 3.0) * zr4 - 10.0 * zr2 + 1.0));

    // J4 zonal term
    const f4 = (0.625 * J4 * mu * Math.pow(R_eq, 4)) / Math.pow(rMag, 7);
    const a4x = f4 * r.x * (3.0 - 42.0 * zr2 + 63.0 * zr4);
    const a4y = f4 * r.y * (3.0 - 42.0 * zr2 + 63.0 * zr4);
    const a4z = f4 * r.z * (15.0 - 70.0 * zr2 + 63.0 * zr4);

    return new Vector3D(a3x + a4x, a3y + a4y, a3z + a4z);
  }

  /**
   * Third-Body Point-Mass Perturbation (Battin / poliastro formulation)
   */
  static computeThirdBodyAccel(rSat, rBody, muBody) {
    const rBodyMag = rBody.norm();
    if (rBodyMag < 100) return new Vector3D(0, 0, 0);
    const d = rBody.sub(rSat);
    const dMag = d.norm();
    if (dMag < 10) return new Vector3D(0, 0, 0);
    return d.scale(muBody / Math.pow(dMag, 3)).sub(rBody.scale(muBody / Math.pow(rBodyMag, 3)));
  }

  /**
   * Compute Atmospheric Density (US76 Exponential + GMAT CSSI F10.7/Ap Space Weather Scaling) in kg/m^3
   */
  static atmosphericDensity(altKm, f107 = 135.0, ap = 15.0) {
    if (altKm > 1000) return 0;
    if (altKm < 0) return ASTRO_CONSTANTS.RHO_0;

    const table = [
      { h0: 0, rho0: 1.225, H: 8.44 },
      { h0: 100, rho0: 5.297e-7, H: 5.877 },
      { h0: 150, rho0: 2.070e-9, H: 26.74 },
      { h0: 200, rho0: 2.541e-10, H: 38.59 },
      { h0: 300, rho0: 1.916e-11, H: 53.59 },
      { h0: 400, rho0: 2.803e-12, H: 58.20 },
      { h0: 500, rho0: 5.215e-13, H: 65.65 },
      { h0: 600, rho0: 1.137e-13, H: 76.38 },
      { h0: 700, rho0: 3.070e-14, H: 88.67 },
      { h0: 800, rho0: 1.136e-14, H: 124.64 },
      { h0: 900, rho0: 5.759e-15, H: 181.05 }
    ];

    let base = table[0];
    for (let i = table.length - 1; i >= 0; i--) {
      if (altKm >= table[i].h0) {
        base = table[i];
        break;
      }
    }
    const deltaH = altKm - base.h0;
    let rho = base.rho0 * Math.exp(-deltaH / base.H);

    // Thermospheric expansion coupling to Solar Radio Flux F10.7 & Geomagnetic Ap above 160 km
    if (altKm > 160.0) {
      const solarFactor = 1.0 + 0.0085 * (f107 - 135.0) * Math.min(1.0, (altKm - 160.0) / 340.0);
      const geomagFactor = 1.0 + 0.006 * (ap - 15.0) * Math.min(1.0, (altKm - 160.0) / 300.0);
      rho *= Math.max(0.25, solarFactor * geomagFactor);
    }
    return rho;
  }

  /**
   * Atmospheric Drag Acceleration in km/s^2 (Co-rotating Atmosphere + Space Weather)
   */
  static computeDragAccel(r, v, ballisticCoeff = 0.01, f107 = 135.0, ap = 15.0) {
    const rMag = r.norm();
    const altKm = rMag - ASTRO_CONSTANTS.R_EARTH;
    if (altKm <= 0 || altKm > 1000) return new Vector3D(0, 0, 0);

    const rho = OrbitalMechanics.atmosphericDensity(altKm, f107, ap);
    if (rho <= 0) return new Vector3D(0, 0, 0);

    const omegaVec = new Vector3D(0, 0, ASTRO_CONSTANTS.OMEGA_EARTH);
    const vAtm = omegaVec.cross(r);
    const vRel = v.sub(vAtm);
    const vRelMagKm = vRel.norm();
    const vRelMagM = vRelMagKm * 1000.0;

    const accelMagM = 0.5 * rho * ballisticCoeff * vRelMagM * vRelMagM;
    const accelMagKm = accelMagM / 1000.0;

    return vRel.unit().scale(-accelMagKm);
  }

  /**
   * Solar Radiation Pressure (SRP) Acceleration in km/s^2 with Conical Umbra/Penumbra Shadow
   */
  static computeSRPAccel(r, areaM2 = 0.03, massKg = 4.0, cr = 1.3, jd = ASTRO_CONSTANTS.J2000_JD) {
    let rSunEci = new Vector3D(ASTRO_CONSTANTS.AU_KM, 0, 0);
    let shadowNu = 1.0;

    if (typeof FramesAndTime !== 'undefined') {
      rSunEci = FramesAndTime.getSunEciPosition(jd);
      shadowNu = FramesAndTime.computeEclipse(r, rSunEci, ASTRO_CONSTANTS.R_EARTH).factor;
    } else {
      const rDotSun = r.x;
      if (rDotSun < 0 && (r.y * r.y + r.z * r.z) < ASTRO_CONSTANTS.R_EARTH * ASTRO_CONSTANTS.R_EARTH) {
        shadowNu = 0.0;
      }
    }

    if (shadowNu <= 0.0) return new Vector3D(0, 0, 0);

    const rSatToSun = rSunEci.sub(r);
    const distAU = rSatToSun.norm() / (ASTRO_CONSTANTS.AU_KM || 149597870.7);
    const P_srp = (ASTRO_CONSTANTS.P_SRP_1AU || 4.56e-6) / Math.max(0.1, distAU * distAU);
    const accelMagM = shadowNu * P_srp * cr * (areaM2 / massKg);
    const accelMagKm = accelMagM / 1000.0;

    return rSatToSun.unit().scale(-accelMagKm);
  }

  /**
   * Combined High-Fidelity Cowell Orbital State Derivatives: d/dt [r, v] = [v, a_total]
   * Integrates 2-Body + J2 + J3/J4 + Moon/Sun 3rd-Body + Conical SRP + Space-Weather Drag
   */
  static stateDerivatives(t, state, params = {}) {
    const r = new Vector3D(state[0], state[1], state[2]);
    const v = new Vector3D(state[3], state[4], state[5]);
    const rMag = r.norm();
    const jd = (params.jd0 || 2461000.5) + t / 86400.0;

    const mu = params.mu || ASTRO_CONSTANTS.MU_EARTH;
    let aTotal = r.scale(-mu / Math.max(1.0, Math.pow(rMag, 3)));

    if (params.useJ2) {
      aTotal = aTotal.add(OrbitalMechanics.computeJ2Accel(r, mu));
    }
    if (params.useJ3J4) {
      aTotal = aTotal.add(OrbitalMechanics.computeJ3J4Accel(r, mu));
    }
    if (params.useThirdBody && typeof FramesAndTime !== 'undefined') {
      const rMoon = FramesAndTime.getMoonEciPosition(jd);
      const rSun = FramesAndTime.getSunEciPosition(jd);
      aTotal = aTotal
        .add(OrbitalMechanics.computeThirdBodyAccel(r, rMoon, ASTRO_CONSTANTS.MU_MOON))
        .add(OrbitalMechanics.computeThirdBodyAccel(r, rSun, ASTRO_CONSTANTS.MU_SUN));
    }
    if (params.useDrag) {
      aTotal = aTotal.add(
        OrbitalMechanics.computeDragAccel(r, v, params.ballisticCoeff || 0.01, params.f107 || 135.0, params.ap || 15.0)
      );
    }
    if (params.useSRP) {
      aTotal = aTotal.add(
        OrbitalMechanics.computeSRPAccel(r, params.areaM2 || 0.03, params.massKg || 4.0, params.cr || 1.3, jd)
      );
    }
    if (params.thrustAccel) {
      aTotal = aTotal.add(params.thrustAccel);
    }

    return [v.x, v.y, v.z, aTotal.x, aTotal.y, aTotal.z];
  }

  /**
   * Convert ECI State Vector to Latitude, Longitude and Altitude at time t (seconds since epoch)
   */
  static eciToGeodetic(rECI, tSec = 0) {
    const thetaG = ASTRO_CONSTANTS.OMEGA_EARTH * tSec;
    const rMag = rECI.norm();
    const alt = rMag - ASTRO_CONSTANTS.R_EARTH;

    const latRad = Math.asin(Math.max(-1, Math.min(1, rECI.z / Math.max(1e-12, rMag))));
    let lonRad = Math.atan2(rECI.y, rECI.x) - thetaG;
    lonRad = MathUtils.wrapTwoPi(lonRad);
    if (lonRad > Math.PI) lonRad -= 2 * Math.PI;

    return {
      lat: MathUtils.rad2deg(latRad),
      lon: MathUtils.rad2deg(lonRad),
      alt: alt
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OrbitalMechanics;
}
