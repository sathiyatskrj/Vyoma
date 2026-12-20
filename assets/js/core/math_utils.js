/**
 * VYOMA ASTRODYNAMICS - Mathematical Utilities
 * Vector3D, Matrix Algebra (NxN, 3x3), Adaptive RK45 (Dormand-Prince), Fixed RK4,
 * Root Finders, Monte Carlo Gaussian Sampling & Covariance Eigen-Decomposition
 */

class Vector3D {
  constructor(x = 0, y = 0, z = 0) {
    this.x = Number(x);
    this.y = Number(y);
    this.z = Number(z);
  }

  clone() { return new Vector3D(this.x, this.y, this.z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  add(v) { return new Vector3D(this.x + v.x, this.y + v.y, this.z + v.z); }
  sub(v) { return new Vector3D(this.x - v.x, this.y - v.y, this.z - v.z); }
  scale(s) { return new Vector3D(this.x * s, this.y * s, this.z * s); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  cross(v) {
    return new Vector3D(
      this.y * v.z - this.z * v.y,
      this.z * v.x - this.x * v.z,
      this.x * v.y - this.y * v.x
    );
  }
  normSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  norm() { return Math.sqrt(this.normSq()); }
  unit() {
    const n = this.norm();
    return n > 0 ? this.scale(1 / n) : new Vector3D(0, 0, 0);
  }
  normalize() {
    return this.unit();
  }
  toArray() { return [this.x, this.y, this.z]; }
  static fromArray(arr) { return new Vector3D(arr[0], arr[1], arr[2]); }
}

const MathUtils = {
  // Degree <-> Radian conversions
  deg2rad: (deg) => (deg * Math.PI) / 180.0,
  rad2deg: (rad) => (rad * 180.0) / Math.PI,

  // Angle normalization to [0, 2pi)
  wrapTwoPi: (angle) => {
    let a = angle % (2 * Math.PI);
    return a >= 0 ? a : a + 2 * Math.PI;
  },

  // Newton-Raphson Solver
  newtonRaphson: (f, fPrime, x0, tol = 1e-10, maxIter = 100) => {
    let x = x0;
    for (let i = 0; i < maxIter; i++) {
      const fx = f(x);
      const dfx = fPrime(x);
      if (Math.abs(dfx) < 1e-15) break;
      const dx = fx / dfx;
      x -= dx;
      if (Math.abs(dx) < tol) return x;
    }
    return x;
  },

  // Bisection Root-Finder
  bisection: (f, a, b, tol = 1e-8, maxIter = 100) => {
    let fa = f(a);
    let fb = f(b);
    if (fa * fb > 0) {
      // Return boundary closest to zero
      return Math.abs(fa) < Math.abs(fb) ? a : b;
    }
    let mid = a;
    for (let i = 0; i < maxIter; i++) {
      mid = 0.5 * (a + b);
      const fmid = f(mid);
      if (Math.abs(fmid) < tol || (b - a) * 0.5 < tol) return mid;
      if (fa * fmid < 0) {
        b = mid;
        fb = fmid;
      } else {
        a = mid;
        fa = fmid;
      }
    }
    return mid;
  },

  // Fixed Step Runge-Kutta 4th Order Integrator
  rk4Step: (derivsFunc, t, state, dt, params) => {
    const n = state.length;
    const k1 = derivsFunc(t, state, params);

    const s2 = new Array(n);
    for (let i = 0; i < n; i++) s2[i] = state[i] + 0.5 * dt * k1[i];
    const k2 = derivsFunc(t + 0.5 * dt, s2, params);

    const s3 = new Array(n);
    for (let i = 0; i < n; i++) s3[i] = state[i] + 0.5 * dt * k2[i];
    const k3 = derivsFunc(t + 0.5 * dt, s3, params);

    const s4 = new Array(n);
    for (let i = 0; i < n; i++) s4[i] = state[i] + dt * k3[i];
    const k4 = derivsFunc(t + dt, s4, params);

    const nextState = new Array(n);
    for (let i = 0; i < n; i++) {
      nextState[i] = state[i] + (dt / 6.0) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    }
    return nextState;
  },

  // Propagate orbit array using RK4
  propagateRK4: (derivsFunc, t0, state0, tFinal, dt, params = {}) => {
    const trajectory = [{ t: t0, state: [...state0] }];
    let currT = t0;
    let currState = [...state0];
    const numSteps = Math.max(1, Math.ceil(Math.abs(tFinal - t0) / dt));
    const actualDt = (tFinal - t0) / numSteps;

    for (let step = 0; step < numSteps; step++) {
      currState = MathUtils.rk4Step(derivsFunc, currT, currState, actualDt, params);
      currT += actualDt;
      trajectory.push({ t: currT, state: [...currState] });
    }
    return trajectory;
  },

  /**
   * Adaptive Step Size Runge-Kutta-Fehlberg / Dormand-Prince 5(4) Integrator (RK45)
   * Automatically adapts step size h to maintain local truncation error within tol
   */
  propagateRK45: (derivsFunc, t0, state0, tFinal, tol = 1e-8, params = {}) => {
    const trajectory = [{ t: t0, state: [...state0] }];
    let t = t0;
    let y = [...state0];
    const n = y.length;
    let h = Math.min(60.0, Math.max(0.1, (tFinal - t0) / 100.0));
    const hMin = 1e-5;
    const hMax = 300.0;

    // Dormand-Prince Butcher Tableau Coefficients
    const c2 = 1/5, a21 = 1/5;
    const c3 = 3/10, a31 = 3/40, a32 = 9/40;
    const c4 = 4/5, a41 = 44/45, a42 = -56/15, a43 = 32/9;
    const c5 = 8/9, a51 = 19372/6561, a52 = -25360/2187, a53 = 64448/6561, a54 = -212/729;
    const c6 = 1, a61 = 9017/3168, a62 = -355/33, a63 = 46732/5247, a64 = 49/176, a65 = -5103/18656;
    const a71 = 35/384, a73 = 500/1113, a74 = 125/192, a75 = -2187/6784, a76 = 11/84;

    // 5th order weights
    const b1 = 35/384, b3 = 500/1113, b4 = 125/192, b5 = -2187/6784, b6 = 11/84;
    // 4th order weights
    const b1_star = 5179/57600, b3_star = 7571/16695, b4_star = 393/640, b5_star = -92097/339200, b6_star = 187/2100, b7_star = 1/40;

    let iterations = 0;
    const maxIterations = 50000;

    while (t < tFinal && iterations < maxIterations) {
      iterations++;
      if (t + h > tFinal) h = tFinal - t;

      const k1 = derivsFunc(t, y, params);

      const y2 = new Array(n);
      for (let i = 0; i < n; i++) y2[i] = y[i] + h * a21 * k1[i];
      const k2 = derivsFunc(t + c2 * h, y2, params);

      const y3 = new Array(n);
      for (let i = 0; i < n; i++) y3[i] = y[i] + h * (a31 * k1[i] + a32 * k2[i]);
      const k3 = derivsFunc(t + c3 * h, y3, params);

      const y4 = new Array(n);
      for (let i = 0; i < n; i++) y4[i] = y[i] + h * (a41 * k1[i] + a42 * k2[i] + a43 * k3[i]);
      const k4 = derivsFunc(t + c4 * h, y4, params);

      const y5 = new Array(n);
      for (let i = 0; i < n; i++) y5[i] = y[i] + h * (a51 * k1[i] + a52 * k2[i] + a53 * k3[i] + a54 * k4[i]);
      const k5 = derivsFunc(t + c5 * h, y5, params);

      const y6 = new Array(n);
      for (let i = 0; i < n; i++) y6[i] = y[i] + h * (a61 * k1[i] + a62 * k2[i] + a63 * k3[i] + a64 * k4[i] + a65 * k5[i]);
      const k6 = derivsFunc(t + c6 * h, y6, params);

      // 5th order step
      const yNext = new Array(n);
      for (let i = 0; i < n; i++) {
        yNext[i] = y[i] + h * (b1 * k1[i] + b3 * k3[i] + b4 * k4[i] + b5 * k5[i] + b6 * k6[i]);
      }

      const k7 = derivsFunc(t + h, yNext, params);

      // Error estimate: difference between 5th and 4th order solutions
      let error = 0;
      for (let i = 0; i < n; i++) {
        const error_i = h * (
          (b1 - b1_star) * k1[i] +
          (b3 - b3_star) * k3[i] +
          (b4 - b4_star) * k4[i] +
          (b5 - b5_star) * k5[i] +
          (b6 - b6_star) * k6[i] -
          b7_star * k7[i]
        );
        const scale = Math.max(1e-5, Math.abs(y[i]), Math.abs(yNext[i]));
        error = Math.max(error, Math.abs(error_i) / scale);
      }

      // Step acceptance criteria
      if (error <= tol || h <= hMin) {
        t += h;
        y = yNext;
        trajectory.push({ t, state: [...y] });
      }

      // Compute optimal next step size
      const s = error > 0 ? 0.9 * Math.pow(tol / Math.max(1e-15, error), 0.2) : 2.0;
      h = Math.min(hMax, Math.max(hMin, h * Math.min(2.0, Math.max(0.2, s))));
    }

    return trajectory;
  },

  // 3x3 Matrix Multiplication & Operations
  mat3Multiply: (A, B) => {
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
      }
    }
    return C;
  },

  mat3VecMultiply: (A, v) => {
    return new Vector3D(
      A[0][0] * v.x + A[0][1] * v.y + A[0][2] * v.z,
      A[1][0] * v.x + A[1][1] * v.y + A[1][2] * v.z,
      A[2][0] * v.x + A[2][1] * v.y + A[2][2] * v.z
    );
  },

  mat3Transpose: (A) => {
    return [
      [A[0][0], A[1][0], A[2][0]],
      [A[0][1], A[1][1], A[2][1]],
      [A[0][2], A[1][2], A[2][2]]
    ];
  },

  mat3Inverse: (A) => {
    const a = A[0][0], b = A[0][1], c = A[0][2];
    const d = A[1][0], e = A[1][1], f = A[1][2];
    const g = A[2][0], h = A[2][1], k = A[2][2];

    const A_det = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
    if (Math.abs(A_det) < 1e-15) return null;

    const invDet = 1.0 / A_det;
    return [
      [(e * k - f * h) * invDet, (c * h - b * k) * invDet, (b * f - c * e) * invDet],
      [(f * g - d * k) * invDet, (a * k - c * g) * invDet, (c * d - a * f) * invDet],
      [(d * h - e * g) * invDet, (g * b - a * h) * invDet, (a * e - b * d) * invDet]
    ];
  },

  // General NxN Linear System Solver using Gaussian Elimination with Partial Pivoting
  solveLinearSystem: (A_orig, b_orig) => {
    const n = b_orig.length;
    const A = A_orig.map(row => [...row]);
    const b = [...b_orig];

    for (let p = 0; p < n; p++) {
      let maxRow = p;
      for (let i = p + 1; i < n; i++) {
        if (Math.abs(A[i][p]) > Math.abs(A[maxRow][p])) maxRow = i;
      }

      const tempRow = A[p]; A[p] = A[maxRow]; A[maxRow] = tempRow;
      const tempB = b[p]; b[p] = b[maxRow]; b[maxRow] = tempB;

      if (Math.abs(A[p][p]) < 1e-15) return null; // Singular

      for (let i = p + 1; i < n; i++) {
        const alpha = A[i][p] / A[p][p];
        b[i] -= alpha * b[p];
        for (let j = p; j < n; j++) {
          A[i][j] -= alpha * A[p][j];
        }
      }
    }

    // Back-substitution
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = 0;
      for (let j = i + 1; j < n; j++) sum += A[i][j] * x[j];
      x[i] = (b[i] - sum) / A[i][i];
    }
    return x;
  },

  // Standard Normal Sample (Box-Muller transform)
  randn: () => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  },

  // Multivariate Gaussian sample with standard deviations [sigmaX, sigmaY, sigmaZ]
  sampleGaussian3D: (meanVec, stdVec) => {
    return new Vector3D(
      meanVec.x + MathUtils.randn() * stdVec.x,
      meanVec.y + MathUtils.randn() * stdVec.y,
      meanVec.z + MathUtils.randn() * stdVec.z
    );
  },

  // Compute 3x3 Covariance Matrix from an array of Vector3D points
  computeCovariance3D: (points, mean = null) => {
    const N = points.length;
    if (N < 2) return [[0,0,0],[0,0,0],[0,0,0]];
    if (!mean) {
      let mx = 0, my = 0, mz = 0;
      for (const p of points) { mx += p.x; my += p.y; mz += p.z; }
      mean = new Vector3D(mx / N, my / N, mz / N);
    }
    let cxx = 0, cyy = 0, czz = 0, cxy = 0, cxz = 0, cyz = 0;
    for (const p of points) {
      const dx = p.x - mean.x;
      const dy = p.y - mean.y;
      const dz = p.z - mean.z;
      cxx += dx * dx;
      cyy += dy * dy;
      czz += dz * dz;
      cxy += dx * dy;
      cxz += dx * dz;
      cyz += dy * dz;
    }
    const factor = 1 / (N - 1);
    return [
      [cxx * factor, cxy * factor, cxz * factor],
      [cxy * factor, cyy * factor, cyz * factor],
      [cxz * factor, cyz * factor, czz * factor]
    ];
  },

  // Principal radii & axes of 3D covariance ellipsoid via Jacobi eigenvalue method
  eigen3x3Symmetric: (A) => {
    const a = A[0][0], b = A[1][1], c = A[2][2];
    const d = A[0][1], e = A[1][2], f = A[0][2];

    const p1 = d*d + e*e + f*f;
    if (p1 === 0) {
      return {
        values: [Math.max(a, b, c), Math.min(Math.max(a, b), c), Math.min(a, b, c)],
        semiAxes: [Math.sqrt(Math.max(0.001, a)), Math.sqrt(Math.max(0.001, b)), Math.sqrt(Math.max(0.001, c))]
      };
    }
    const q = (a + b + c) / 3.0;
    const p2 = Math.pow(a - q, 2) + Math.pow(b - q, 2) + Math.pow(c - q, 2) + 2.0 * p1;
    const p = Math.sqrt(p2 / 6.0);

    let detB = ((a-q)*(b-q)*(c-q) + 2*d*e*f - (a-q)*e*e - (b-q)*f*f - (c-q)*d*d) / Math.pow(p, 3);
    detB = Math.max(-2.0, Math.min(2.0, detB));
    const phi = Math.acos(detB / 2.0) / 3.0;

    const eig1 = q + 2.0 * p * Math.cos(phi);
    const eig3 = q + 2.0 * p * Math.cos(phi + (2.0 * Math.PI / 3.0));
    const eig2 = 3.0 * q - eig1 - eig3;

    return {
      values: [eig1, eig2, eig3],
      semiAxes: [
        Math.sqrt(Math.max(0.0001, eig1)),
        Math.sqrt(Math.max(0.0001, eig2)),
        Math.sqrt(Math.max(0.0001, eig3))
      ]
    };
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Vector3D, MathUtils };
}
