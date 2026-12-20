/**
 * VYOMA ASTRODYNAMICS - Atmospheric Deorbit & Drag Sail Compliance Engine
 */
class DeorbitEngine {
  /**
   * Assess regulatory deorbit compliance (e.g. preliminary FCC 5-Year disposal criteria)
   */
  static assessCompliance(initialAltKm, ecc = 0.001, massKg = 4.0, areaM2 = 0.03, cd = 2.2, targetYears = 5.0) {
    const b = DeorbitEngine.calculateBallisticCoeff(cd, areaM2, massKg);
    const decay = DeorbitEngine.simulateOrbitalDecay(initialAltKm, b);
    const isCompliant = decay.lifetimeYears <= targetYears;
    return {
      lifetimeYears: decay.lifetimeYears,
      lifetimeDays: decay.lifetimeDays,
      ballisticCoeff: b,
      complianceStatus: isCompliant ? 'PASS' : 'FAIL',
      isCompliant: isCompliant,
      targetYears: targetYears,
      decayHistory: decay.decayHistory
    };
  }

  /**
   * Calculate Ballistic Coefficient B = (Cd * A) / m (m^2 / kg)
   * @param {number} cd Drag coefficient (typically 2.2 for flat plates / boxes)
   * @param {number} areaM2 Cross-sectional area (m^2)
   * @param {number} massKg Spacecraft mass (kg)
   */
  static calculateBallisticCoeff(cd = 2.2, areaM2 = 0.03, massKg = 4.0) {
    return (cd * areaM2) / massKg;
  }

  /**
   * Simulate Orbital Lifetime Decay under Atmospheric Drag (King-Hele + GMAT CSSI Space Weather)
   * @param {number} initialAltKm Initial circular orbit altitude in km
   * @param {number} ballisticCoeff Ballistic coefficient (m^2 / kg)
   * @param {number} solarFluxF107 Solar 10.7cm flux (SFU) from GMAT CSSI_2004To2026.txt
   * @param {number} geomagneticAp Geomagnetic Ap index
   */
  static simulateOrbitalDecay(initialAltKm, ballisticCoeff, solarFluxF107 = 135, geomagneticAp = 15) {
    let alt = initialAltKm;
    let timeDays = 0;
    const history = [{ day: 0, altKm: alt, rho: OrbitalMechanics.atmosphericDensity(alt, solarFluxF107, geomagneticAp) }];

    const maxDays = 365.25 * 30; // 30 year cutoff

    let stepDays = 5.0;
    if (initialAltKm > 700) stepDays = 30.0;
    else if (initialAltKm < 350) stepDays = 0.5;

    while (alt > 120 && timeDays < maxDays) {
      if (alt < 250) stepDays = 0.25;
      if (alt < 180) stepDays = 0.05;

      const r = ASTRO_CONSTANTS.R_EARTH + alt; // km
      const rho = OrbitalMechanics.atmosphericDensity(alt, solarFluxF107, geomagneticAp);

      if (rho <= 1e-18) {
        timeDays += 365;
        if (timeDays > maxDays) break;
        continue;
      }

      const v = Math.sqrt((ASTRO_CONSTANTS.MU_EARTH * 1e9) / (r * 1000.0));
      const da_dt_m_s = -rho * ballisticCoeff * v * v / Math.PI;
      const deltaAltKm = (da_dt_m_s * 86400.0 * stepDays) / 1000.0;
      alt += deltaAltKm;
      timeDays += stepDays;

      if (history.length < 220 || alt <= 120) {
        history.push({
          day: Math.round(timeDays * 10) / 10,
          altKm: Math.max(0, alt),
          rho: rho
        });
      }
    }

    const lifetimeYears = timeDays / 365.25;
    const isFCCCompliant = lifetimeYears <= 5.0;

    return {
      initialAltKm,
      ballisticCoeff,
      solarFluxF107,
      geomagneticAp,
      lifetimeDays: Math.round(timeDays),
      lifetimeYears: parseFloat(lifetimeYears.toFixed(2)),
      isFCCCompliant,
      complianceStatus: isFCCCompliant ? 'COMPLIANT (< 5 Years)' : 'NON-COMPLIANT (> 5 Years)',
      decayHistory: history,
      reentryOccurred: alt <= 120
    };
  }

  /**
   * Plan Deployable Drag Sail Sizing to achieve FCC 5-Year Compliance
   * @param {number} initialAltKm Current orbit altitude (e.g., 600 km)
   * @param {number} massKg Satellite mass (e.g., 4 kg 3U CubeSat)
   * @param {number} targetYears Target deorbit lifetime (default 4.5 years)
   */
  static planDragSailRequirement(initialAltKm, massKg, targetYears = 4.5) {
    const cd = 2.2;
    // Check stowed decay first (standard 3U face ~ 0.01 m^2)
    const stowedArea = 0.01;
    const stowedB = DeorbitEngine.calculateBallisticCoeff(cd, stowedArea, massKg);
    const stowedDecay = DeorbitEngine.simulateOrbitalDecay(initialAltKm, stowedB);

    if (stowedDecay.lifetimeYears <= targetYears) {
      return {
        dragSailRequired: false,
        stowedLifetimeYears: stowedDecay.lifetimeYears,
        recommendedSailAreaM2: 0,
        deployedLifetimeYears: stowedDecay.lifetimeYears,
        stowedDecay
      };
    }

    // Binary search for required deployed sail area
    let minArea = 0.05;
    let maxArea = 4.0; // up to 4 m^2 drag sail
    let bestArea = maxArea;
    let bestDecay = null;

    for (let iter = 0; iter < 12; iter++) {
      const testArea = 0.5 * (minArea + maxArea);
      const testB = DeorbitEngine.calculateBallisticCoeff(cd, testArea, massKg);
      const decay = DeorbitEngine.simulateOrbitalDecay(initialAltKm, testB);

      if (decay.lifetimeYears <= targetYears) {
        bestArea = testArea;
        bestDecay = decay;
        maxArea = testArea; // try smaller
      } else {
        minArea = testArea; // need larger
      }
    }

    return {
      dragSailRequired: true,
      stowedLifetimeYears: stowedDecay.lifetimeYears,
      recommendedSailAreaM2: parseFloat(bestArea.toFixed(3)),
      sailSideLengthMeters: parseFloat(Math.sqrt(bestArea).toFixed(2)),
      deployedLifetimeYears: bestDecay ? bestDecay.lifetimeYears : 5.0,
      stowedDecay,
      deployedDecay: bestDecay
    };
  }

  /**
   * Differential Drag Profile for Relative Phasing / In-Plane Rendezvous
   * @param {number} initialSeparationKm Along-track separation (e.g. 50 km)
   * @param {number} altKm Orbit altitude (e.g. 450 km)
   * @param {number} bMax High drag ballistic coeff (deployed sail)
   * @param {number} bMin Low drag ballistic coeff (stowed sail)
   */
  static differentialDragPhasing(initialSeparationKm, altKm, bMax = 0.25, bMin = 0.01) {
    const rho = OrbitalMechanics.atmosphericDensity(altKm);
    const r = ASTRO_CONSTANTS.R_EARTH + altKm;
    const n = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / Math.pow(r, 3)); // mean motion (rad/s)
    const v = n * r; // orbital speed (km/s)

    // Differential acceleration delta_a_drag = 0.5 * rho * (bMax - bMin) * v^2
    const deltaB = bMax - bMin;
    const deltaAccMps2 = 0.5 * rho * deltaB * Math.pow(v * 1000.0, 2);
    const deltaAccKmS2 = deltaAccMps2 / 1000.0;

    // Along-track drift rate acceleration: ddot_x = 3 * n * delta_a_drag
    const driftAccKmS2 = 3.0 * n * deltaAccKmS2;

    // Time to close separation x = 0.5 * driftAcc * t^2 => t = sqrt(2 * separation / driftAcc)
    const timeToCloseSec = Math.sqrt((2.0 * initialSeparationKm) / Math.max(1e-12, driftAccKmS2));
    const timeToCloseDays = timeToCloseSec / 86400.0;

    return {
      initialSeparationKm,
      differentialBallisticCoeff: deltaB,
      driftAccKmS2,
      timeToCloseDays: parseFloat(timeToCloseDays.toFixed(1)),
      maxDecayAltitudeLossKm: parseFloat((deltaAccKmS2 * timeToCloseSec * 0.1).toFixed(2))
    };
  }

  /**
   * Exponential atmospheric density model (kg/m^3)
   */
  static exponentialAtmosphereDensity(altKm) {
    return OrbitalMechanics.atmosphericDensity(altKm);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DeorbitEngine;
}
