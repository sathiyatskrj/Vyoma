/**
 * VYOMA ASTRODYNAMICS - Orbital Transfers & Lambert Solver
 */
class OrbitalTransfers {
  /**
   * Standard Coplanar Hohmann Transfer between two circular orbits
   * @param {number} r1 Initial orbit radius in km (r1 = R_earth + alt1)
   * @param {number} r2 Target orbit radius in km (r2 = R_earth + alt2)
   * @param {number} mu Gravitational parameter (default Earth)
   * @returns {Object} { dv1, dv2, dvTotal, transferTimeSec, transferTimeHours, aTransfer, v1, v2, vt1, vt2 }
   */
  static hohmannTransfer(r1, r2, mu = ASTRO_CONSTANTS.MU_EARTH) {
    const v1 = Math.sqrt(mu / r1); // initial circular velocity
    const v2 = Math.sqrt(mu / r2); // target circular velocity

    const aTransfer = 0.5 * (r1 + r2); // transfer ellipse semimajor axis
    const vt1 = Math.sqrt(mu * (2.0 / r1 - 1.0 / aTransfer)); // transfer velocity at r1
    const vt2 = Math.sqrt(mu * (2.0 / r2 - 1.0 / aTransfer)); // transfer velocity at r2

    const dv1 = Math.abs(vt1 - v1);
    const dv2 = Math.abs(v2 - vt2);
    const dvTotal = dv1 + dv2;

    const transferTimeSec = Math.PI * Math.sqrt(Math.pow(aTransfer, 3) / mu);
    const transferTimeHours = transferTimeSec / 3600.0;

    return {
      dv1: dv1,
      dv2: dv2,
      dvTotal: dvTotal,
      transferTimeSec: transferTimeSec,
      transferTimeHours: transferTimeHours,
      aTransfer: aTransfer,
      v1: v1,
      v2: v2,
      vt1: vt1,
      vt2: vt2
    };
  }

  /**
   * Bi-Elliptic Transfer with intermediate apogee radius rb (where rb > r2 >= r1)
   */
  static biEllipticTransfer(r1, r2, rb, mu = ASTRO_CONSTANTS.MU_EARTH) {
    if (rb <= r2 || rb <= r1) {
      return OrbitalTransfers.hohmannTransfer(r1, r2, mu);
    }
    const v1 = Math.sqrt(mu / r1);
    const v2 = Math.sqrt(mu / r2);

    const a1 = 0.5 * (r1 + rb);
    const a2 = 0.5 * (r2 + rb);

    const vt1 = Math.sqrt(mu * (2.0 / r1 - 1.0 / a1));
    const vt_b1 = Math.sqrt(mu * (2.0 / rb - 1.0 / a1));
    const vt_b2 = Math.sqrt(mu * (2.0 / rb - 1.0 / a2));
    const vt2 = Math.sqrt(mu * (2.0 / r2 - 1.0 / a2));

    const dv1 = Math.abs(vt1 - v1);
    const dv2 = Math.abs(vt_b2 - vt_b1);
    const dv3 = Math.abs(v2 - vt2);
    const dvTotal = dv1 + dv2 + dv3;

    const t1 = Math.PI * Math.sqrt(Math.pow(a1, 3) / mu);
    const t2 = Math.PI * Math.sqrt(Math.pow(a2, 3) / mu);
    const transferTimeSec = t1 + t2;

    return {
      dv1, dv2, dv3,
      dvTotal,
      transferTimeSec,
      transferTimeHours: transferTimeSec / 3600.0,
      a1, a2, rb
    };
  }

  /**
   * Pure Orbital Inclination Plane Change
   * @param {number} v Current orbital speed in km/s
   * @param {number} deltaIncDeg Inclination change in degrees
   */
  static planeChange(v, deltaIncDeg) {
    const deltaIncRad = MathUtils.deg2rad(deltaIncDeg);
    const dv = 2.0 * v * Math.sin(deltaIncRad / 2.0);
    return { dv: Math.abs(dv), deltaIncDeg };
  }

  /**
   * Combined Hohmann Transfer + Plane Change at Apogee
   * Minimizes delta-v by executing inclination change where velocity is lowest (apogee)
   */
  static combinedHohmannPlaneChange(r1, r2, deltaIncDeg, mu = ASTRO_CONSTANTS.MU_EARTH) {
    const v1 = Math.sqrt(mu / r1);
    const v2 = Math.sqrt(mu / r2);
    const aTransfer = 0.5 * (r1 + r2);

    const vt1 = Math.sqrt(mu * (2.0 / r1 - 1.0 / aTransfer));
    const vt2 = Math.sqrt(mu * (2.0 / r2 - 1.0 / aTransfer));

    const dv1 = vt1 - v1; // pure burn at perigee

    // Combined plane change + circularization burn at apogee using law of cosines:
    // dv2^2 = vt2^2 + v2^2 - 2 * vt2 * v2 * cos(deltaInc)
    const deltaIncRad = MathUtils.deg2rad(deltaIncDeg);
    const dv2 = Math.sqrt(vt2 * vt2 + v2 * v2 - 2.0 * vt2 * v2 * Math.cos(deltaIncRad));

    const dvTotal = dv1 + dv2;
    const transferTimeSec = Math.PI * Math.sqrt(Math.pow(aTransfer, 3) / mu);

    return {
      dv1,
      dv2,
      dvTotal,
      transferTimeSec,
      transferTimeHours: transferTimeSec / 3600.0,
      aTransfer
    };
  }

  /**
   * Universal Variable Stumpff Functions c2(z) and c3(z)
   */
  static stumpffC2(z) {
    if (z > 0) return (1.0 - Math.cos(Math.sqrt(z))) / z;
    if (z < 0) return (Math.cosh(Math.sqrt(-z)) - 1.0) / -z;
    return 1.0 / 2.0;
  }

  static stumpffC3(z) {
    if (z > 0) return (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / Math.pow(z, 1.5);
    if (z < 0) return (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / Math.pow(-z, 1.5);
    return 1.0 / 6.0;
  }

  /**
   * Battin/Izzo Hypergeometric Series 2F1(3, 1; 5/2; x) for near-parabolic Lambert TOF
   */
  static _hyp2f1b(x) {
    let res = 1.0;
    let term = 1.0;
    for (let ii = 0; ii < 40; ii++) {
      term = (term * (3.0 + ii) * (1.0 + ii) / (2.5 + ii)) * x / (ii + 1);
      res += term;
      if (Math.abs(term) < 1e-12) break;
    }
    return res;
  }

  /**
   * Dario Izzo (2015) Multi-Revolution Lambert Solver (Ported from esa/pykep & poliastro iod.py)
   * Supports 0-rev and multi-rev (M >= 0), prograde/retrograde, lowpath/highpath via Quartic Householder
   */
  static solveLambertIzzo(r1, r2, tofSec, M = 0, prograde = true, lowpath = true, mu = ASTRO_CONSTANTS.MU_EARTH) {
    const r1Mag = r1.norm();
    const r2Mag = r2.norm();
    if (r1Mag <= 0 || r2Mag <= 0 || tofSec <= 0) return null;

    const cVec = r2.sub(r1);
    const cNorm = cVec.norm();
    const s = 0.5 * (r1Mag + r2Mag + cNorm);
    const ir1 = r1.scale(1.0 / r1Mag);
    const ir2 = r2.scale(1.0 / r2Mag);
    const hRaw = ir1.cross(ir2);
    const hMag = hRaw.norm();
    if (hMag < 1e-10) return null;
    const ih = hRaw.scale(1.0 / hMag);

    let ll = Math.sqrt(Math.max(0.0, 1.0 - Math.min(1.0, cNorm / s)));
    let it1, it2;
    if (ih.z < 0) {
      ll = -ll;
      it1 = ir1.cross(ih);
      it2 = ir2.cross(ih);
    } else {
      it1 = ih.cross(ir1);
      it2 = ih.cross(ir2);
    }
    if (!prograde) {
      ll = -ll;
      it1 = it1.scale(-1);
      it2 = it2.scale(-1);
    }
    if (Math.abs(ll) >= 0.999999) return null;

    const T = Math.sqrt((2.0 * mu) / Math.pow(s, 3)) * tofSec;
    const computeY = (x) => Math.sqrt(Math.max(1e-12, 1.0 - ll * ll * (1.0 - x * x)));
    const computePsi = (x, y) => {
      if (x >= -1.0 && x < 1.0) {
        return Math.acos(Math.max(-1.0, Math.min(1.0, x * y + ll * (1.0 - x * x))));
      }
      if (x > 1.0) {
        return Math.asinh((y - x * ll) * Math.sqrt(x * x - 1.0));
      }
      return 0.0;
    };
    const tofEq = (x, T0) => {
      const y = computeY(x);
      let Tval;
      if (M === 0 && x > Math.sqrt(0.6) && x < Math.sqrt(1.4)) {
        const eta = y - ll * x;
        const S1 = (1.0 - ll - x * eta) * 0.5;
        const Q = (4.0 / 3.0) * this._hyp2f1b(S1);
        Tval = (eta * eta * eta * Q + 4.0 * ll * eta) * 0.5;
      } else {
        const psi = computePsi(x, y);
        const omx2 = 1.0 - x * x;
        Tval = ((psi + M * Math.PI) / Math.sqrt(Math.max(1e-12, Math.abs(omx2))) - x + ll * y) / omx2;
      }
      return Tval - T0;
    };
    const tofDerivs = (x, y, Tval) => {
      const omx2 = 1.0 - x * x;
      const dT = (3.0 * Tval * x - 2.0 + (2.0 * Math.pow(ll, 3) * x) / y) / omx2;
      const ddT = (3.0 * Tval + 5.0 * x * dT + (2.0 * (1.0 - ll * ll) * Math.pow(ll, 3)) / Math.pow(y, 3)) / omx2;
      const dddT = (7.0 * x * ddT + 8.0 * dT - (6.0 * (1.0 - ll * ll) * Math.pow(ll, 5) * x) / Math.pow(y, 5)) / omx2;
      return { dT, ddT, dddT };
    };

    let x0;
    if (M === 0) {
      const T0 = Math.acos(ll) + ll * Math.sqrt(1.0 - ll * ll);
      const T1 = (2.0 * (1.0 - ll * ll * ll)) / 3.0;
      if (T >= T0) {
        x0 = Math.pow(T0 / T, 2.0 / 3.0) - 1.0;
      } else if (T < T1) {
        x0 = 2.5 * (T1 / T) * ((T1 - T) / (1.0 - Math.pow(ll, 5))) + 1.0;
      } else {
        x0 = Math.exp(Math.log(2.0) * Math.log(T / T0) / Math.log(T1 / T0)) - 1.0;
      }
    } else {
      const termL = Math.pow((M * Math.PI + Math.PI) / (8.0 * T), 2.0 / 3.0);
      const termR = Math.pow((8.0 * T) / (M * Math.PI), 2.0 / 3.0);
      const x0l = (termL - 1.0) / (termL + 1.0);
      const x0r = (termR - 1.0) / (termR + 1.0);
      x0 = lowpath ? Math.max(x0l, x0r) : Math.min(x0l, x0r);
    }

    let x = x0;
    for (let it = 0; it < 35; it++) {
      const y = computeY(x);
      const fval = tofEq(x, T);
      const { dT, ddT, dddT } = tofDerivs(x, y, fval + T);
      const denom = dT * (dT * dT - fval * ddT) + (dddT * fval * fval) / 6.0;
      if (Math.abs(denom) < 1e-16) break;
      const pNext = x - fval * ((dT * dT - 0.5 * fval * ddT) / denom);
      if (Math.abs(pNext - x) < 1e-10) {
        x = pNext;
        break;
      }
      x = pNext;
    }

    const y = computeY(x);
    if (isNaN(x) || isNaN(y)) return null;

    const gamma = Math.sqrt(0.5 * mu * s);
    const rho = (r1Mag - r2Mag) / cNorm;
    const sigma = Math.sqrt(Math.max(0.0, 1.0 - rho * rho));
    const Vr1 = gamma * ((ll * y - x) - rho * (ll * y + x)) / r1Mag;
    const Vr2 = -gamma * ((ll * y - x) + rho * (ll * y + x)) / r2Mag;
    const Vt1 = (gamma * sigma * (y + ll * x)) / r1Mag;
    const Vt2 = (gamma * sigma * (y + ll * x)) / r2Mag;

    const v1 = ir1.scale(Vr1).add(it1.scale(Vt1));
    const v2 = ir2.scale(Vr2).add(it2.scale(Vt2));

    return { v1, v2, x, y, dtSec: tofSec, revolutions: M, solver: 'Izzo-2015' };
  }

  /**
   * Solve Lambert's Problem (Uses Izzo Householder Solver with Universal-Variable fallback)
   */
  static solveLambert(r1, r2, dtSec, prograde = true, mu = ASTRO_CONSTANTS.MU_EARTH, M = 0, lowpath = true) {
    const izzoRes = OrbitalTransfers.solveLambertIzzo(r1, r2, dtSec, M, prograde, lowpath, mu);
    if (izzoRes && !isNaN(izzoRes.v1.x) && !isNaN(izzoRes.v2.x)) {
      return izzoRes;
    }
    if (M > 0) return null;

    const r1Mag = r1.norm();
    const r2Mag = r2.norm();
    if (r1Mag === 0 || r2Mag === 0 || dtSec <= 0) return null;

    const crossR1R2 = r1.cross(r2);
    let cosDeltaNu = r1.dot(r2) / (r1Mag * r2Mag);
    cosDeltaNu = Math.max(-1.0, Math.min(1.0, cosDeltaNu));
    const sinDeltaNu = crossR1R2.norm() / (r1Mag * r2Mag);

    let dNu = Math.atan2(sinDeltaNu, cosDeltaNu);
    if (!prograde) dNu = 2 * Math.PI - dNu;

    const A = Math.sin(dNu) * Math.sqrt((r1Mag * r2Mag) / (1.0 - Math.cos(dNu)));
    if (Math.abs(A) < 1e-7) return null;

    const calcY = (z) => r1Mag + r2Mag + A * (z * OrbitalTransfers.stumpffC3(z) - 1.0) / Math.sqrt(OrbitalTransfers.stumpffC2(z));
    const calcTOF = (z) => {
      const c2 = OrbitalTransfers.stumpffC2(z);
      const c3 = OrbitalTransfers.stumpffC3(z);
      const y = calcY(z);
      if (y <= 0) return Infinity;
      const chi = Math.sqrt(y / c2);
      return (Math.pow(chi, 3) * c3 + A * Math.sqrt(y)) / Math.sqrt(mu);
    };

    let zLow = -4 * Math.PI * Math.PI, zHigh = 4 * Math.PI * Math.PI, z = 0;
    for (let iter = 0; iter < 100; iter++) {
      const tof = calcTOF(z);
      if (Math.abs(tof - dtSec) < 1e-4) break;
      if (tof < dtSec) zLow = z; else zHigh = z;
      z = 0.5 * (zLow + zHigh);
    }

    const y = calcY(z);
    const f = 1.0 - y / r1Mag;
    const g = A * Math.sqrt(y / mu);
    const gDot = 1.0 - y / r2Mag;
    const v1 = r2.sub(r1.scale(f)).scale(1 / g);
    const v2 = r2.scale(gDot).sub(r1).scale(1 / g);
    return { v1, v2, z, y, dtSec, revolutions: 0, solver: 'Universal-Variable' };
  }

  /**
   * Patched-Conic Gravity Assist Flyby (Ported from poliastro/core/flybys.py)
   * Returns { vOut, turnAngleDeg, bPlaneKm, vInfKmS, deltaVGainKmS }
   */
  static computeGravityAssist(vSpacecraft, vBody, muBody, rpKm, thetaRad = 0.0) {
    const vInfIn = vSpacecraft.sub(vBody);
    const vInfMag = vInfIn.norm();
    const ecc = 1.0 + (rpKm * vInfMag * vInfMag) / muBody;
    const deltaRad = 2.0 * Math.asin(Math.min(1.0, 1.0 / ecc));
    const bKm = (muBody / (vInfMag * vInfMag)) * Math.sqrt(Math.max(0.0, ecc * ecc - 1.0));

    const sVec = vInfIn.unit();
    const cVec = new Vector3D(0, 0, 1);
    const tVec = sVec.cross(cVec).unit();
    const rVec = sVec.cross(tVec).unit();
    const bVec = tVec.scale(bKm * Math.cos(thetaRad)).add(rVec.scale(bKm * Math.sin(thetaRad)));
    const rotV = bVec.scale(1.0 / Math.max(1e-6, bKm)).cross(sVec);
    const vDir = rotV.cross(vInfIn).unit();

    const vInfOut = sVec.scale(vInfMag * Math.cos(deltaRad)).add(vDir.scale(vInfMag * Math.sin(deltaRad)));
    const vOut = vInfOut.add(vBody);
    const deltaVGainKmS = vOut.sub(vSpacecraft).norm();

    return {
      vOut,
      turnAngleDeg: MathUtils.rad2deg(deltaRad),
      bPlaneKm: bKm,
      vInfKmS: vInfMag,
      deltaVGainKmS
    };
  }

  /**
   * Interplanetary Patched-Conic Porkchop Plot Solver (Earth -> Mars / Venus / Jupiter / Saturn)
   * Uses real JPL J2000 planetary ephemerides + Izzo Lambert Solver
   */
  static generateInterplanetaryPorkchop(depBody = 'EARTH', arrBody = 'MARS', jdStart = 2461395.5, depSpanDays = 360, tofMinDays = 100, tofMaxDays = 360, numDepSteps = 18, numTofSteps = 18) {
    if (typeof FramesAndTime === 'undefined') return null;

    const depInfo = ASTRO_CONSTANTS.SOLAR_SYSTEM[depBody];
    const arrInfo = ASTRO_CONSTANTS.SOLAR_SYSTEM[arrBody];
    if (!depInfo || !arrInfo) return null;

    const depRadiusKm = depInfo.R + 400.0;
    const depMu = depInfo.mu;
    const arrRadiusKm = arrInfo.R + 300.0;
    const arrMu = arrInfo.mu;

    const grid = [];
    const dDep = depSpanDays / Math.max(1, numDepSteps - 1);
    const dTof = (tofMaxDays - tofMinDays) / Math.max(1, numTofSteps - 1);

    let best = { dvTotal: 999, c3: 999, depDay: 0, tofDays: tofMinDays, lambert: null };

    for (let i = 0; i < numDepSteps; i++) {
      const depDay = i * dDep;
      const jdDep = jdStart + depDay;
      const depState = FramesAndTime.getPlanetHeliocentricState(depBody, jdDep);
      const row = [];

      for (let j = 0; j < numTofSteps; j++) {
        const tofDays = tofMinDays + j * dTof;
        const jdArr = jdDep + tofDays;
        const arrState = FramesAndTime.getPlanetHeliocentricState(arrBody, jdArr);

        const sol = OrbitalTransfers.solveLambertIzzo(
          depState.r, arrState.r, tofDays * 86400.0, 0, true, true, ASTRO_CONSTANTS.MU_SUN
        );

        if (sol) {
          const vInfDep = sol.v1.sub(depState.v).norm();
          const vInfArr = sol.v2.sub(arrState.v).norm();
          const c3 = vInfDep * vInfDep;
          const vParkDep = Math.sqrt(depMu / depRadiusKm);
          const dvDep = Math.sqrt(c3 + 2 * depMu / depRadiusKm) - vParkDep;
          const vCapArr = Math.sqrt(arrMu / arrRadiusKm);
          const dvArr = Math.sqrt(vInfArr * vInfArr + 2 * arrMu / arrRadiusKm) - vCapArr;
          const dvTotal = dvDep + dvArr;

          if (dvTotal < best.dvTotal) {
            best = { dvTotal, c3, vInfDep, vInfArr, dvDep, dvArr, depDay, tofDays, jdDep, jdArr, depState, arrState, lambert: sol };
          }
          row.push({ depDay, tofDays, dvDep, dvArr, c3, dvTotal: Math.min(25, dvTotal) });
        } else {
          row.push({ depDay, tofDays, dvDep: 99, dvArr: 99, c3: 999, dvTotal: 99 });
        }
      }
      grid.push(row);
    }

    return {
      grid,
      depDaysRange: [0, depSpanDays],
      tofDaysRange: [tofMinDays, tofMaxDays],
      numDepSteps,
      numTofSteps,
      optimal: best,
      isInterplanetary: true
    };
  }

  /**
   * Generate Porkchop Plot Data Grid (Departure Date vs Time of Flight)
   * Computes departure and arrival delta-v for intercept/transfer scenarios
   */
  static generatePorkchopGrid(r1Initial, r2Target, depDaysRange, tofDaysRange, numDepSteps = 20, numTofSteps = 20) {
    const grid = [];
    const minDep = depDaysRange[0];
    const maxDep = depDaysRange[1];
    const minTof = tofDaysRange[0];
    const maxTof = tofDaysRange[1];

    const dDep = (maxDep - minDep) / (numDepSteps - 1);
    const dTof = (maxTof - minTof) / (numTofSteps - 1);

    for (let i = 0; i < numDepSteps; i++) {
      const depDay = minDep + i * dDep;
      const row = [];
      for (let j = 0; j < numTofSteps; j++) {
        const tofDays = minTof + j * dTof;
        const tofSec = tofDays * 86400;

        // Model orbital motion of targets over departure & arrival
        const meanMotion1 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / Math.pow(r1Initial.norm(), 3));
        const theta1 = meanMotion1 * (depDay * 86400);
        const r1AtDep = new Vector3D(
          r1Initial.norm() * Math.cos(theta1),
          r1Initial.norm() * Math.sin(theta1),
          0
        );

        const meanMotion2 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / Math.pow(r2Target.norm(), 3));
        const theta2 = meanMotion2 * ((depDay + tofDays) * 86400);
        const r2AtArr = new Vector3D(
          r2Target.norm() * Math.cos(theta2),
          r2Target.norm() * Math.sin(theta2),
          0
        );

        const lambert = OrbitalTransfers.solveLambert(r1AtDep, r2AtArr, tofSec, true);
        if (lambert) {
          const vCircular1 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / r1Initial.norm());
          const vDepMag = lambert.v1.norm();
          const dvDep = Math.abs(vDepMag - vCircular1);

          const vCircular2 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / r2Target.norm());
          const vArrMag = lambert.v2.norm();
          const dvArr = Math.abs(vArrMag - vCircular2);

          const dvTotal = dvDep + dvArr;
          row.push({ depDay, tofDays, dvDep, dvArr, dvTotal: Math.min(25, dvTotal) });
        } else {
          row.push({ depDay, tofDays, dvDep: 99, dvArr: 99, dvTotal: 99 });
        }
      }
      grid.push(row);
    }
    return { grid, depDaysRange, tofDaysRange, numDepSteps, numTofSteps };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OrbitalTransfers;
}
