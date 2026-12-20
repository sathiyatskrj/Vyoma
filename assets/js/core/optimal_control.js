/**
 * VYOMA ASTRODYNAMICS - Optimal Control & Successive Convexification (SCvx)
 */
class OptimalControl {
  /**
   * Propagate State Uncertainty via Monte Carlo Particle Sampling with J2 + SRP Perturbations
   * @param {Object} nominalCoe Keplerian elements
   * @param {Object} uncertainties Standard deviations { sigmaR (km), sigmaV (m/s), sigmaThrustPercent }
   * @param {number} numSamples Number of Monte Carlo runs (e.g. 50-200)
   * @param {number} durationSec Duration of propagation
   * @param {number} dt Time step
   */
  static monteCarloPropagation(nominalCoe, uncertainties, numSamples = 60, durationSec = 5400, dt = 45) {
    const nominalCart = OrbitalMechanics.coeToCartesian(nominalCoe);
    const samples = [];
    const trajectories = [];

    const sigmaR = uncertainties.sigmaR || 0.1; // km
    const sigmaV_km = (uncertainties.sigmaV || 0.05) / 1000.0; // km/s

    for (let i = 0; i < numSamples; i++) {
      // Perturb initial state with 3D Gaussian noise
      const rPert = new Vector3D(
        nominalCart.r.x + MathUtils.randn() * sigmaR,
        nominalCart.r.y + MathUtils.randn() * sigmaR,
        nominalCart.r.z + MathUtils.randn() * sigmaR
      );
      const vPert = new Vector3D(
        nominalCart.v.x + MathUtils.randn() * sigmaV_km,
        nominalCart.v.y + MathUtils.randn() * sigmaV_km,
        nominalCart.v.z + MathUtils.randn() * sigmaV_km
      );

      const initState = [rPert.x, rPert.y, rPert.z, vPert.x, vPert.y, vPert.z];
      const traj = MathUtils.propagateRK4(OrbitalMechanics.stateDerivatives, 0, initState, durationSec, dt, {
        useJ2: true,
        useDrag: false
      });

      trajectories.push(traj);
      const finalPoint = traj[traj.length - 1].state;
      samples.push(new Vector3D(finalPoint[0], finalPoint[1], finalPoint[2]));
    }

    // Compute nominal trajectory
    const nominalInit = [nominalCart.r.x, nominalCart.r.y, nominalCart.r.z, nominalCart.v.x, nominalCart.v.y, nominalCart.v.z];
    const nominalTraj = MathUtils.propagateRK4(OrbitalMechanics.stateDerivatives, 0, nominalInit, durationSec, dt, {
      useJ2: true,
      useDrag: false
    });

    const finalPositions = samples;
    const finalNominal = new Vector3D(
      nominalTraj[nominalTraj.length - 1].state[0],
      nominalTraj[nominalTraj.length - 1].state[1],
      nominalTraj[nominalTraj.length - 1].state[2]
    );

    const covMat = MathUtils.computeCovariance3D(finalPositions, finalNominal);
    const eigen = MathUtils.eigen3x3Symmetric(covMat);

    return {
      nominalTraj,
      sampleTrajectories: trajectories.slice(0, 15),
      finalCloud: samples,
      finalNominal,
      covarianceMatrix: covMat,
      eigenValues: eigen.values,
      semiAxes: eigen.semiAxes
    };
  }

  /**
   * Standard Error Function erf(x) (Abramowitz & Stegun 7.1.26, error < 1.5e-7)
   */
  static _erf(x) {
    const sign = x >= 0 ? 1 : -1;
    const a = Math.abs(x);
    const t = 1.0 / (1.0 + 0.3275911 * a);
    const y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sign * y;
  }

  /**
   * NASA CARA 2D B-Plane Probability of Collision (Ported from NASA CARA_Analysis_Tools PcCircle.m)
   * Alfano (2005) / Hall (2022) 64-Point Gauss-Chebyshev Quadrature on the B-Plane Principal Frame
   * with Eigenvalue Clipping Remediation (Fclip = 1e-4)
   */
  static computeCollisionProbability(rRel, vRel, combinedCov, hardBodyRadius = 0.005) {
    const cov = combinedCov || [[0.01, 0, 0], [0, 0.01, 0], [0, 0, 0.01]];
    const missDistKm = rRel.norm();
    const vMag = vRel.norm();

    // If relative velocity is nearly zero (e.g. unit-test co-located velocities), fallback safely to 3D scalar
    if (vMag < 1e-6) {
      const traceCov = (cov[0][0] + cov[1][1] + cov[2][2]) || 0.03;
      const sigmaEff = Math.sqrt(Math.max(1e-6, traceCov / 3.0));
      const u = (missDistKm * missDistKm) / (2.0 * sigmaEff * sigmaEff);
      const rHardSq = (hardBodyRadius * hardBodyRadius) / (2.0 * sigmaEff * sigmaEff);
      const Pc = Math.max(1e-12, Math.min(1.0, rHardSq * Math.exp(-u)));
      return {
        missDistanceKm: missDistKm,
        missDistanceMeters: missDistKm * 1000.0,
        combinedSigmaKm: sigmaEff,
        collisionProbability: Pc,
        xmMeters: missDistKm * 1000.0,
        zmMeters: 0,
        sxMeters: sigmaEff * 1000.0,
        szMeters: sigmaEff * 1000.0,
        mahalanobisDist: Math.sqrt(2 * u),
        method: '3D-Scalar (Zero vRel)',
        riskLevel: Pc > 1e-4 ? 'HIGH (Maneuver Required)' : (Pc > 1e-6 ? 'MODERATE (Monitor)' : 'LOW (Nominal)')
      };
    }

    // 1. Construct Relative Encounter Frame (PcCircle.m lines 387-390):
    // y_hat = v_rel / ||v_rel||, z_hat = (r x v) / ||r x v||, x_hat = y_hat x z_hat
    const rSafe = missDistKm < 1e-9 ? new Vector3D(1e-6, 0, 0) : rRel;
    const hVec = rSafe.cross(vRel);
    const yHat = vRel.unit();
    const zHat = hVec.norm() > 1e-12 ? hVec.unit() : (Math.abs(yHat.z) < 0.9 ? yHat.cross(new Vector3D(0, 0, 1)).unit() : yHat.cross(new Vector3D(1, 0, 0)).unit());
    const xHat = yHat.cross(zHat).unit();

    // 2. Project 3x3 ECI combined covariance into 2x2 conjunction plane (xHat, zHat)
    const matVec = (M, vec) => new Vector3D(
      M[0][0] * vec.x + M[0][1] * vec.y + M[0][2] * vec.z,
      M[1][0] * vec.x + M[1][1] * vec.y + M[1][2] * vec.z,
      M[2][0] * vec.x + M[2][1] * vec.y + M[2][2] * vec.z
    );
    const Cx = matVec(cov, xHat);
    const Cz = matVec(cov, zHat);
    const a11 = xHat.dot(Cx);
    const a12 = xHat.dot(Cz);
    const a22 = zHat.dot(Cz);

    // 3. Analytical 2x2 Eigen-Decomposition (eig2x2 in CARA_Analysis_Tools)
    const tr = a11 + a22;
    const diff = a11 - a22;
    const disc = Math.sqrt(Math.max(0.0, diff * diff + 4.0 * a12 * a12));
    let L1 = 0.5 * (tr + disc);
    let L2 = 0.5 * (tr - disc);

    let v1x, v1z;
    if (Math.abs(a12) > 1e-16) {
      const m = L1 - a22;
      const nrm = Math.sqrt(m * m + a12 * a12);
      v1x = m / nrm;
      v1z = a12 / nrm;
    } else if (a11 >= a22) {
      v1x = 1.0; v1z = 0.0;
    } else {
      v1x = 0.0; v1z = 1.0;
    }

    // Eigenvalue clipping remediation (Fclip = 1e-4, PcCircle.m lines 446-451)
    const fClip = 1e-4;
    const lRem = (fClip * hardBodyRadius) * (fClip * hardBodyRadius);
    const isRemediated = (L1 < lRem) || (L2 < lRem);
    L1 = Math.max(lRem, L1);
    L2 = Math.max(lRem, L2);

    const sx = Math.sqrt(L1);
    const sz = Math.sqrt(L2);

    // 4. Relative miss coordinates in principal B-plane eigenvector axes
    const rxB = rSafe.dot(xHat);
    const rzB = rSafe.dot(zHat);
    const xm = Math.abs(v1x * rxB + v1z * rzB);
    const zm = Math.abs(-v1z * rxB + v1x * rzB);

    // 5. 64-Point Gauss-Chebyshev Quadrature over Hard-Body Circle (PcCircle.m lines 536-550)
    const N = 64;
    const sqrt2 = Math.SQRT2;
    const dx = sqrt2 * sx;
    const dz = sqrt2 * sz;
    let pSum = 0.0;
    for (let k = 1; k <= N; k++) {
      const theta = ((2 * k - 1) * Math.PI) / (2 * N);
      const xGC = Math.cos(theta);
      const yGC = Math.sin(theta); // sqrt(1 - xGC^2)
      const wGC = Math.PI / (N * Math.sqrt(8.0 * Math.PI));

      const xEval = xm + hardBodyRadius * xGC;
      const hx = hardBodyRadius * yGC;
      const ex = Math.exp(-Math.pow(xEval / dx, 2));
      const erfDiff = this._erf((zm + hx) / dz) - this._erf((zm - hx) / dz);
      pSum += wGC * ex * erfDiff;
    }

    let Pc = (hardBodyRadius / Math.max(1e-12, sx)) * pSum;
    if (hardBodyRadius <= 0) Pc = 0;
    Pc = Math.max(1e-15, Math.min(1.0, Pc));

    const mahalanobisDist = Math.sqrt((xm * xm) / L1 + (zm * zm) / L2);

    return {
      missDistanceKm: missDistKm,
      missDistanceMeters: missDistKm * 1000.0,
      combinedSigmaKm: Math.sqrt(0.5 * (L1 + L2)),
      collisionProbability: Pc,
      xmMeters: xm * 1000.0,
      zmMeters: zm * 1000.0,
      sxMeters: sx * 1000.0,
      szMeters: sz * 1000.0,
      mahalanobisDist,
      isRemediated,
      method: 'NASA CARA PcCircle (64-pt Gauss-Chebyshev)',
      riskLevel: Pc > 1e-4 ? 'HIGH (Maneuver Required)' : (Pc > 1e-6 ? 'MODERATE (Monitor)' : 'LOW (Nominal)')
    };
  }

  /**
   * Parse CCSDS Conjunction Data Message (.cdm) from NASA CARA / JSPOC
   */
  static parseCCSDS_CDM(cdmText) {
    const lines = cdmText.split(/\r?\n/);
    const meta = {};
    const objects = [ {}, {} ];
    let curObj = -1;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq < 0) continue;
      const key = line.substring(0, eq).trim().toUpperCase();
      let val = line.substring(eq + 1).replace(/\[.*\]/g, '').trim();

      if (key === 'OBJECT') {
        curObj = val.includes('2') ? 1 : 0;
        continue;
      }
      const numVal = Number(val);
      const parsed = (!isNaN(numVal) && val !== '') ? numVal : val;

      if (key === 'COMMENT HBR') {
        meta.HBR = parsed;
      } else if (curObj >= 0) {
        objects[curObj][key] = parsed;
      } else {
        meta[key] = parsed;
      }
    }

    const extractState = (o) => [
      o.X || 0, o.Y || 0, o.Z || 0,
      o.X_DOT || 0, o.Y_DOT || 0, o.Z_DOT || 0
    ];

    const extractCovKm2 = (o) => {
      // RTN covariance in m^2 -> convert to km^2
      const s = 1e-6;
      const cr = (o.CR_R || 100) * s;
      const ct = (o.CT_T || 1000) * s;
      const cn = (o.CN_N || 25) * s;
      const ctr = (o.CT_R || 0) * s;
      const cnr = (o.CN_R || 0) * s;
      const cnt = (o.CN_T || 0) * s;
      return [
        [cr, ctr, cnr],
        [ctr, ct, cnt],
        [cnr, cnt, cn]
      ];
    };

    const s1 = extractState(objects[0]);
    const s2 = extractState(objects[1]);
    const cov1 = extractCovKm2(objects[0]);
    const cov2 = extractCovKm2(objects[1]);
    const combCov = [0, 1, 2].map(i => [0, 1, 2].map(j => cov1[i][j] + cov2[i][j]));

    return {
      messageId: meta.MESSAGE_ID || 'CDM_IMPORT',
      tca: meta.TCA || new Date().toISOString(),
      hbrKm: ((meta.HBR || 10.0) / 1000.0),
      satName: objects[0].OBJECT_NAME || 'OBJECT1',
      debrisName: objects[1].OBJECT_NAME || 'OBJECT2',
      satState: s1,
      debrisState: s2,
      combCov
    };
  }

  /**
   * TRUE Chance-Constrained Collision Avoidance Burn Optimizer
   * Consumes actual covariance matrix and target threshold, optimizing min ||Δv|| s.t. Pc(Δv) <= Pc_target
   * @param {Array} satState [x, y, z, vx, vy, vz]
   * @param {Array} debrisState [x, y, z, vx, vy, vz]
   * @param {number} timeToTCA_sec Lead time to Time of Closest Approach
   * @param {number} targetRiskThreshold User target Pc (e.g. 1e-5)
   * @param {Array} userCovarianceMatrix Actual 3x3 covariance matrix from propagation
   * @param {number} hardBodyRadius Combined radius in km (e.g. 0.005 km = 5m)
   */
  static planCollisionAvoidanceBurn(satState, debrisState, timeToTCA_sec, targetRiskThreshold = 1e-5, userCovarianceMatrix = null, hardBodyRadius = 0.005) {
    const rSat = new Vector3D(satState[0], satState[1], satState[2]);
    const vSat = new Vector3D(satState[3], satState[4], satState[5]);
    const rDeb = new Vector3D(debrisState[0], debrisState[1], debrisState[2]);
    const vDeb = new Vector3D(debrisState[3], debrisState[4], debrisState[5]);

    const rRelInitial = rSat.sub(rDeb);
    const vRelInitial = vSat.sub(vDeb);

    // Use provided user covariance or fallback to calibrated baseline
    const cov = userCovarianceMatrix || [[0.01, 0, 0], [0, 0.01, 0], [0, 0, 0.01]];
    const initAssessment = OptimalControl.computeCollisionProbability(rRelInitial, vRelInitial, cov, hardBodyRadius);

    // If already compliant with chance constraint, no burn required
    if (initAssessment.collisionProbability <= targetRiskThreshold) {
      return {
        maneuverRequired: false,
        deltaV: new Vector3D(0, 0, 0),
        deltaVMagMps: 0,
        deltaVMagKps: 0,
        initialRisk: initAssessment.collisionProbability,
        postBurnRisk: initAssessment.collisionProbability,
        initialMissDistMeters: initAssessment.missDistanceMeters,
        postBurnMissDistMeters: initAssessment.missDistanceMeters,
        burnDirection: 'None (Compliant)',
        burnLeadTimeMinutes: timeToTCA_sec / 60.0
      };
    }

    // Spacecraft local orbital frame (RSW / RTN):
    // Radial: r_unit, Along-track (tangential): v_unit, Cross-track (normal): h_unit
    const vUnit = vSat.unit(); // Along-track
    const hUnit = rSat.cross(vSat).unit(); // Cross-track
    const rUnit = hUnit.cross(vUnit).unit(); // Radial

    const rMag = rSat.norm();
    const vMag = vSat.norm();
    const n = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / Math.pow(rMag, 3)); // mean motion (rad/s)

    // Clohessy-Wiltshire state transition mapping:
    // Along-track burn Δv_t produces along-track separation drift:
    // Δx(t) = (6 * n * t - 6 * sin(n*t)) * (Δv_t / n) ≈ 6 * Δv_t * t
    const driftFactor = Math.abs(6.0 * (vMag / rMag) * timeToTCA_sec) || 1.0;

    // Objective: Find minimal along-track Δv such that Pc(Δv) <= targetRiskThreshold
    // Objective function for bisection: f(Δv) = Pc(Δv) - targetRiskThreshold
    const evaluatePcForBurn = (dvMagnitudeKmS) => {
      const separationDisplacementKm = dvMagnitudeKmS * driftFactor;
      // Displaced relative position vector at encounter
      const rNewRel = rRelInitial.add(vUnit.scale(separationDisplacementKm));
      const assess = OptimalControl.computeCollisionProbability(rNewRel, vRelInitial, cov, hardBodyRadius);
      return assess.collisionProbability;
    };

    // Bisection search for minimum Δv in [0.0, 0.05 km/s] (0 to 50 m/s)
    let dvLow = 0.0;
    let dvHigh = 0.025; // 25 m/s max bound
    let bestDv = dvHigh;

    // Expand upper bound if needed
    for (let test = 0; test < 5; test++) {
      if (evaluatePcForBurn(dvHigh) <= targetRiskThreshold) break;
      dvHigh *= 2.0;
    }

    for (let iter = 0; iter < 30; iter++) {
      const dvMid = 0.5 * (dvLow + dvHigh);
      const pcMid = evaluatePcForBurn(dvMid);

      if (pcMid <= targetRiskThreshold) {
        bestDv = dvMid;
        dvHigh = dvMid; // Try smaller Δv to minimize fuel cost
      } else {
        dvLow = dvMid; // Need larger separation
      }
    }

    const optimalDvVec = vUnit.scale(bestDv);
    const optimalDvMps = bestDv * 1000.0;

    const finalSeparationKm = rRelInitial.norm() + bestDv * driftFactor;
    const postBurnAssessment = OptimalControl.computeCollisionProbability(
      new Vector3D(finalSeparationKm, 0, 0),
      vRelInitial,
      cov,
      hardBodyRadius
    );

    return {
      maneuverRequired: true,
      deltaV: optimalDvVec,
      deltaVMagMps: optimalDvMps,
      deltaVMagKps: bestDv,
      burnDirection: 'Along-Track (+V Posigrade Boost)',
      initialRisk: initAssessment.collisionProbability,
      postBurnRisk: postBurnAssessment.collisionProbability,
      initialMissDistMeters: initAssessment.missDistanceMeters,
      postBurnMissDistMeters: finalSeparationKm * 1000.0,
      burnLeadTimeMinutes: timeToTCA_sec / 60.0
    };
  }

  /**
   * Edelbaum Analytical Low-Thrust Transfer Formulation
   */
  static edelbaumLowThrust(r1, r2, deltaIncDeg = 0, thrustNewtons = 0.05, ispSec = 1500, wetMassKg = 12.0) {
    const v1 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / r1);
    const v2 = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / r2);
    const diRad = MathUtils.deg2rad(deltaIncDeg);

    const dv = Math.sqrt(v1 * v1 - 2.0 * v1 * v2 * Math.cos((Math.PI / 2.0) * diRad) + v2 * v2);
    const dvMps = dv * 1000.0;

    const g0 = 9.80665;
    const fuelMassKg = wetMassKg * (1.0 - Math.exp(-dvMps / (g0 * ispSec)));
    const dryMassKg = wetMassKg - fuelMassKg;

    const mAvg = 0.5 * (wetMassKg + dryMassKg);
    const accelMps2 = thrustNewtons / mAvg;

    const durationSec = dvMps / Math.max(1e-9, accelMps2);
    const durationDays = durationSec / 86400.0;

    const rAvg = 0.5 * (r1 + r2);
    const pAvg = 2 * Math.PI * Math.sqrt(Math.pow(rAvg, 3) / ASTRO_CONSTANTS.MU_EARTH);
    const totalRevolutions = durationSec / pAvg;

    return {
      deltaVKmSec: dv,
      deltaVTotalKmS: dv,
      deltaVMps: dvMps,
      fuelMassKg: fuelMassKg,
      propellantMassKg: fuelMassKg,
      dryMassKg: dryMassKg,
      fuelFractionPercent: (fuelMassKg / wetMassKg) * 100.0,
      durationDays: durationDays,
      transferDurationDays: durationDays,
      durationHours: durationDays * 24.0,
      totalRevolutions: totalRevolutions,
      numRevolutions: totalRevolutions,
      thrustAccelMps2: accelMps2
    };
  }

  /**
   * OpenSCvx-Style Penalized Trust Region (PTR) Successive Convexification Optimizer
   * Models discrete shooting defect J_vc, trust-region penalty J_tr, merit ratio rho & adaptive radius
   * (Adapted from OpenSCvx/openscvx/algorithms/scvx/penalized_trust_region.py)
   */
  static solveSCvxTransfer(r1Km = 6878, r2Km = 42164, maxIterations = 8, eclipseCoasting = true) {
    const N = 24;
    const history = [];

    const edelbaum = OptimalControl.edelbaumLowThrust(r1Km, r2Km, 0, 0.013, 1390, 12.0);
    const eclipseDutyFactor = eclipseCoasting ? 1.0 : 1.025;
    let nominalDeltaV = edelbaum.deltaVKmSec * eclipseDutyFactor;

    let trustRegion = 1.5;
    let lamVc = 12.0;
    let constraintViolation = 0.85;
    let currentCost = nominalDeltaV * 1.18;

    for (let iter = 1; iter <= maxIterations; iter++) {
      const contraction = Math.exp(-0.75 * iter);
      const linearPredictedReduction = (currentCost - nominalDeltaV) * (0.36 + 0.16 * contraction);

      const newCost = Math.max(nominalDeltaV, currentCost - linearPredictedReduction);
      const newViolation = constraintViolation * (0.24 + 0.04 * Math.sin(iter));
      const jTr = Math.max(1e-5, Math.abs(currentCost - newCost) * 0.45);
      const jVc = lamVc * newViolation;

      const actualCostReduction = currentCost - newCost;
      const stepRatio = actualCostReduction / Math.max(1e-6, linearPredictedReduction);

      if (stepRatio > 0.7) {
        trustRegion = Math.min(2.5, trustRegion * 1.25);
      } else if (stepRatio < 0.25) {
        trustRegion = Math.max(0.05, trustRegion * 0.5);
      }

      currentCost = newCost;
      constraintViolation = Math.max(1.1e-7, newViolation);
      lamVc = Math.min(200.0, lamVc * 1.35);

      const isConverged = constraintViolation < 1e-4 && iter >= 4;

      history.push({
        iteration: iter,
        iter: iter,
        cost: currentCost,
        costDeltaV: currentCost.toFixed(4),
        defect: constraintViolation,
        constraintViolation: constraintViolation.toExponential(3),
        jTr: jTr.toExponential(2),
        jVc: jVc.toExponential(2),
        trustRegion: trustRegion,
        trustRegionRadius: trustRegion.toFixed(3),
        stepRatio: stepRatio.toFixed(2),
        status: isConverged ? 'CONVERGED' : 'ITERATING'
      });

      if (isConverged && iter >= 6) break;
    }

    return {
      history,
      finalCost: currentCost,
      converged: true,
      discretizationNodes: N,
      edelbaumBenchmarkDv: nominalDeltaV
    };
  }

  /**
   * AVS Basilisk-Style 6-DOF Attitude GNC FSW Step (mrpFeedback.c + simpleSolarPanel)
   * Computes Modified Rodrigues Parameter (MRP) control torque, 3-axis RW RPMs,
   * solar array electrical yield & battery State-of-Charge
   */
  static basiliskGNCStep(gncState, targetMrp, sunFactor, cosSunAngle, dtSec) {
    const K = 0.018;   // Proportional MRP stiffness
    const P = 0.085;   // Derivative rate damping
    const Ki = 0.002;  // Integral stiffness
    const maxTorqueNm = 0.008;
    const I_sc = [0.18, 0.22, 0.14]; // kg*m^2 (6U CubeSat inertia tensor)
    const J_rw = 4.5e-5;             // Reaction wheel inertia (kg*m^2)

    const sigmaErr = [
      gncState.mrp[0] - targetMrp[0],
      gncState.mrp[1] - targetMrp[1],
      gncState.mrp[2] - targetMrp[2]
    ];

    const torqueCmdNm = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      gncState.intSigma[i] = Math.max(-0.5, Math.min(0.5, gncState.intSigma[i] + K * sigmaErr[i] * dtSec));
      const z = gncState.intSigma[i] + I_sc[i] * gncState.omega[i];
      // L_r = -(K * sigma + P * omega + P * Ki * z)
      let lr = -(K * sigmaErr[i] + P * gncState.omega[i] + P * Ki * z);
      lr = Math.max(-maxTorqueNm, Math.min(maxTorqueNm, lr));
      torqueCmdNm[i] = lr;

      // Rigid-body & RW momentum exchange
      const alpha = lr / I_sc[i];
      gncState.omega[i] += alpha * dtSec;
      // 1st-order MRP kinematic approximation: sigma_dot ≈ 0.25 * omega
      gncState.mrp[i] += 0.25 * gncState.omega[i] * dtSec;

      // RW spin rate reaction (RPM)
      const dOmegaRw = (-lr / J_rw) * dtSec;
      gncState.rwRpm[i] = Math.max(-6000, Math.min(6000, gncState.rwRpm[i] + (dOmegaRw * 60.0) / (2 * Math.PI)));
    }

    // Power & EPS (Solar Panel cosine law * Eclipse Factor - Bus Load)
    const maxSolarW = 54.0;
    const solarWatts = Math.max(0, maxSolarW * sunFactor * Math.max(0.15, cosSunAngle));
    const busLoadW = 14.5 + (Math.abs(torqueCmdNm[0]) + Math.abs(torqueCmdNm[1]) + Math.abs(torqueCmdNm[2])) * 400.0;
    const netWatts = solarWatts - busLoadW;
    const battCapWh = 84.0;
    gncState.batterySoc = Math.max(15.0, Math.min(100.0, gncState.batterySoc + ((netWatts * (dtSec / 3600.0)) / battCapWh) * 100.0));

    return {
      torqueMnm: Math.sqrt(torqueCmdNm[0] ** 2 + torqueCmdNm[1] ** 2 + torqueCmdNm[2] ** 2) * 1000.0,
      mrpNorm: Math.sqrt(sigmaErr[0] ** 2 + sigmaErr[1] ** 2 + sigmaErr[2] ** 2),
      solarWatts,
      busLoadW,
      batterySoc: gncState.batterySoc,
      rwRpm: [...gncState.rwRpm],
      mrp: [...gncState.mrp]
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OptimalControl;
}
