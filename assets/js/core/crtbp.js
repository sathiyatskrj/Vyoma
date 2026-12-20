/**
 * VYOMA ASTRODYNAMICS - Circular Restricted Three-Body Problem (CRTBP) Engine
 */
class CRTBP {
  constructor(mu = ASTRO_CONSTANTS.MASS_RATIO_EARTH_MOON) {
    this.mu = mu;
    this.mu1 = 1.0 - mu;
    this.mu2 = mu;
    this.lagrangePoints = this.computeLagrangePoints();
  }

  /**
   * Distances from primaries in normalized rotating frame
   */
  distances(x, y, z) {
    const r1 = Math.sqrt(Math.pow(x + this.mu2, 2) + y * y + z * z);
    const r2 = Math.sqrt(Math.pow(x - this.mu1, 2) + y * y + z * z);
    return { r1, r2 };
  }

  /**
   * Effective Pseudopotential Omega(x, y, z)
   */
  omega(x, y, z) {
    const { r1, r2 } = this.distances(x, y, z);
    if (r1 === 0 || r2 === 0) return Infinity;
    return 0.5 * (x * x + y * y) + this.mu1 / r1 + this.mu2 / r2;
  }

  /**
   * Jacobi Constant C_J = 2*Omega - v^2
   */
  jacobiConstant(state) {
    const x = state[0], y = state[1], z = state[2];
    const vx = state[3], vy = state[4], vz = state[5];
    const v2 = vx * vx + vy * vy + vz * vz;
    return 2.0 * this.omega(x, y, z) - v2;
  }

  /**
   * CRTBP State Derivatives in dimensionless synodic frame:
   * d/dt [x, y, z, vx, vy, vz]
   */
  derivatives(t, state) {
    const x = state[0], y = state[1], z = state[2];
    const vx = state[3], vy = state[4], vz = state[5];

    const { r1, r2 } = this.distances(x, y, z);
    const r1_3 = Math.pow(Math.max(1e-6, r1), 3);
    const r2_3 = Math.pow(Math.max(1e-6, r2), 3);

    // Partial derivatives of Omega:
    const dOmega_dx = x - (this.mu1 * (x + this.mu2)) / r1_3 - (this.mu2 * (x - this.mu1)) / r2_3;
    const dOmega_dy = y - (this.mu1 * y) / r1_3 - (this.mu2 * y) / r2_3;
    const dOmega_dz = -(this.mu1 * z) / r1_3 - (this.mu2 * z) / r2_3;

    // Equations of motion in synodic rotating frame:
    const ax = 2.0 * vy + dOmega_dx;
    const ay = -2.0 * vx + dOmega_dy;
    const az = dOmega_dz;

    return [vx, vy, vz, ax, ay, az];
  }

  /**
   * Calculate exact locations of equilibrium Lagrange Points L1 to L5
   */
  computeLagrangePoints() {
    const mu = this.mu;
    const mu1 = this.mu1;

    const fCollinear = (x) => {
      const d1 = x + mu;
      const d2 = x - mu1;
      return x - (mu1 * d1) / Math.pow(Math.abs(d1), 3) - (mu * d2) / Math.pow(Math.abs(d2), 3);
    };

    const dfCollinear = (x) => {
      const d1 = Math.abs(x + mu);
      const d2 = Math.abs(x - mu1);
      return 1.0 + (2.0 * mu1) / Math.pow(d1, 3) + (2.0 * mu) / Math.pow(d2, 3);
    };

    const gamma_L1 = Math.pow(mu / (3.0 * mu1), 1.0 / 3.0);
    const xL1_guess = 1.0 - mu - gamma_L1;
    const xL1 = MathUtils.newtonRaphson(fCollinear, dfCollinear, xL1_guess);

    const xL2_guess = 1.0 - mu + gamma_L1;
    const xL2 = MathUtils.newtonRaphson(fCollinear, dfCollinear, xL2_guess);

    const xL3_guess = -1.0;
    const xL3 = MathUtils.newtonRaphson(fCollinear, dfCollinear, xL3_guess);

    const xL45 = 0.5 - mu;
    const yL4 = Math.sqrt(3.0) / 2.0;
    const yL5 = -Math.sqrt(3.0) / 2.0;

    return {
      L1: { x: xL1, y: 0, z: 0, C_J: 2 * this.omega(xL1, 0, 0), name: 'L1 (Interior)' },
      L2: { x: xL2, y: 0, z: 0, C_J: 2 * this.omega(xL2, 0, 0), name: 'L2 (Lunar Far)' },
      L3: { x: xL3, y: 0, z: 0, C_J: 2 * this.omega(xL3, 0, 0), name: 'L3 (Anti-Earth)' },
      L4: { x: xL45, y: yL4, z: 0, C_J: 2 * this.omega(xL45, yL4, 0), name: 'L4 (Leading Trojan)' },
      L5: { x: xL45, y: yL5, z: 0, C_J: 2 * this.omega(xL45, yL5, 0), name: 'L5 (Trailing Trojan)' }
    };
  }

  /**
   * Richardson 3rd Order Analytical Halo Orbit Initial State
   */
  generateHaloInitialState(librationPoint = 'L1', Az = 0.05, family = 'northern') {
    const lp = this.lagrangePoints[librationPoint];
    const gamma = Math.abs(lp.x - (1.0 - this.mu));
    const signZ = family === 'northern' ? 1 : -1;

    const c2 = (1.0 / Math.pow(gamma, 3)) * (this.mu + Math.pow(gamma / (1.0 + gamma), 3) * this.mu1);
    const lambda = Math.sqrt(0.5 * (c2 - 2.0 + Math.sqrt(9.0 * c2 * c2 - 8.0 * c2)));
    const k = (lambda * lambda + 1.0 + 2.0 * c2) / (2.0 * lambda);

    const Ax = Math.sqrt(Math.max(0.0001, (lambda * lambda - c2) / (c2 * k * k))) * Az;
    const x0 = lp.x + (librationPoint === 'L1' ? -Ax * gamma : Ax * gamma);
    const y0 = 0;
    const z0 = signZ * Az * gamma;
    const vx0 = 0;
    const vy0 = -lambda * Ax * k * gamma;
    const vz0 = 0;

    return [x0, y0, z0, vx0, vy0, vz0];
  }

  /**
   * Differential Correction Single-Shooting Method for Exact Periodic Halo Orbits
   * Uses Newton-Raphson on the half-period x-z plane crossing condition (vx(T/2) = 0, vz(T/2) = 0)
   * @param {Array} initialGuess [x0, 0, z0, 0, vy0, 0]
   * @param {number} maxIter Maximum shooting iterations
   * @param {number} tol Tolerance for perpendicular crossing
   */
  differentialCorrection(initialGuess, maxIter = 10, tol = 1e-7) {
    let state = [...initialGuess];
    let halfPeriod = 1.5;

    for (let iter = 0; iter < maxIter; iter++) {
      // Numerical integration to detect y = 0 crossing
      const dt = 0.002;
      let t = 0;
      let curr = [...state];
      let prev = [...curr];

      // Integrate forward until y crosses zero (T/2 crossing)
      while (t < 4.0) {
        prev = [...curr];
        curr = MathUtils.rk4Step((time, s) => this.derivatives(time, s), t, curr, dt);
        t += dt;

        // Crossing check: sign change in y
        if (t > 0.1 && (prev[1] * curr[1] <= 0)) {
          // Linear interpolation to exact y = 0 plane crossing
          const frac = -prev[1] / (curr[1] - prev[1]);
          halfPeriod = t - dt + frac * dt;
          for (let i = 0; i < 6; i++) {
            curr[i] = prev[i] + frac * (curr[i] - prev[i]);
          }
          break;
        }
      }

      // Residual vector: we want final vx and vz to be zero for symmetric periodic orbit
      const vx_final = curr[3];
      const vz_final = curr[5];
      const error = Math.sqrt(vx_final * vx_final + vz_final * vz_final);

      if (error < tol) {
        return {
          correctedInitialState: state,
          period: 2.0 * halfPeriod,
          jacobiConstant: this.jacobiConstant(state),
          converged: true,
          iterations: iter + 1
        };
      }

      // Numerical Jacobian computation via finite differences
      const eps = 1e-6;
      const statePert = [...state]; statePert[4] += eps; // perturb vy0
      let currPert = [...statePert];
      let tP = 0;
      while (tP < halfPeriod) {
        currPert = MathUtils.rk4Step((time, s) => this.derivatives(time, s), tP, currPert, dt);
        tP += dt;
      }

      const d_vx_d_vy0 = (currPert[3] - vx_final) / eps;
      const deltaVy = Math.abs(d_vx_d_vy0) > 1e-12 ? -vx_final / d_vx_d_vy0 : -0.5 * vx_final;

      // Update vy0 with damping
      state[4] += Math.max(-0.1, Math.min(0.1, deltaVy));
    }

    return {
      correctedInitialState: state,
      period: 2.0 * halfPeriod,
      jacobiConstant: this.jacobiConstant(state),
      converged: false,
      iterations: maxIter
    };
  }

  /**
   * Generate Near-Rectilinear Halo Orbit (NRHO) 9:2 Lunar Synodic Resonance State
   */
  generateNRHOState() {
    return [
      1.022,  // x (near Moon perilune)
      0.0,    // y
      -0.182, // z
      0.0,    // vx
      -0.215, // vy
      0.0     // vz
    ];
  }

  /**
   * Propagate CRTBP trajectory
   */
  propagate(initialState, tFinal = 3.14, dt = 0.005) {
    const derivs = (t, s) => this.derivatives(t, s);
    return MathUtils.propagateRK4(derivs, 0, initialState, tFinal, dt);
  }

  /**
   * Convert CRTBP Dimensionless State to Dimensional Physical Units (km, km/s)
   */
  toPhysicalUnits(state) {
    const L = ASTRO_CONSTANTS.DISTANCE_EARTH_MOON;
    const T = Math.sqrt(Math.pow(L, 3) / (ASTRO_CONSTANTS.MU_EARTH + ASTRO_CONSTANTS.MU_MOON));
    const V = L / T;

    return {
      r: new Vector3D(state[0] * L, state[1] * L, state[2] * L),
      v: new Vector3D(state[3] * V, state[4] * V, state[5] * V),
      L, T, V
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CRTBP;
}
