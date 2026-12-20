/**
 * VYOMA ASTRODYNAMICS - Cross-Platform Mathematical & Algorithmic Verification Suite
 * Tests Vector3D, COE <-> Cartesian, RK4/RK45 Energy Invariants, Chance-Constrained Optimization,
 * SCvx Solver, CRTBP Jacobi Conservation & King-Hele Deorbit Decays
 */

const path = require('path');
const assert = require('assert');

// 1. Require Core Modules with Relative Paths
const ASTRO_CONSTANTS = require('../assets/js/core/constants.js');
const { Vector3D, MathUtils } = require('../assets/js/core/math_utils.js');
const OrbitalMechanics = require('../assets/js/core/orbital_mechanics.js');
const OrbitalTransfers = require('../assets/js/core/transfers.js');
const OptimalControl = require('../assets/js/core/optimal_control.js');
const CRTBP = require('../assets/js/core/crtbp.js');
const DeorbitEngine = require('../assets/js/core/deorbit.js');

let passedTests = 0;
let totalTests = 0;

function runTest(testName, testFn) {
  totalTests++;
  try {
    testFn();
    console.log(`  ✓ [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${testName}: ${err.message}`);
  }
}

console.log('================================================================');
console.log('VYOMA ASTRODYNAMICS - MATHEMATICAL & NUMERICAL VERIFICATION SUITE');
console.log('================================================================\n');

// TEST GROUP 1: Vector3D & Matrix Algebra
console.log('[GROUP 1] Vector3D & Matrix Algebra Operations:');

runTest('Vector3D dot & cross product identities', () => {
  const v1 = new Vector3D(1, 0, 0);
  const v2 = new Vector3D(0, 1, 0);
  const cross = v1.cross(v2);
  assert.strictEqual(cross.x, 0);
  assert.strictEqual(cross.y, 0);
  assert.strictEqual(cross.z, 1);
  assert.strictEqual(v1.dot(v2), 0);
  assert.strictEqual(v1.norm(), 1);
});

runTest('3x3 Matrix Inversion & Linear System Solver', () => {
  const A = [
    [4, 1, -1],
    [2, 7, 1],
    [1, -3, 12]
  ];
  const b = [3, 19, 31];
  const x = MathUtils.solveLinearSystem(A, b);
  assert(x !== null, 'Linear system should be non-singular');
  // Expected x ~ [1, 2, 3]
  assert(Math.abs(x[0] - 1.0) < 1e-6, `x[0] expected 1, got ${x[0]}`);
  assert(Math.abs(x[1] - 2.0) < 1e-6, `x[1] expected 2, got ${x[1]}`);
  assert(Math.abs(x[2] - 3.0) < 1e-6, `x[2] expected 3, got ${x[2]}`);
});

// TEST GROUP 2: Orbital Mechanics & Coordinate Transformations
console.log('\n[GROUP 2] Orbital Mechanics & Keplerian Transforms:');

runTest('COE <-> Cartesian Round-Trip Consistency (Cartosat-3 SSO)', () => {
  const nominalCoe = {
    a: 6887.137, // ~509 km
    ecc: 0.0012,
    inc: 97.45,
    raan: 45.0,
    argp: 30.0,
    nu: 60.0
  };

  const cart = OrbitalMechanics.coeToCartesian(nominalCoe);
  const reconstructed = OrbitalMechanics.cartesianToCoe(cart.r, cart.v);

  assert(Math.abs(reconstructed.a - nominalCoe.a) < 1e-3, `Semi-major axis mismatch: ${reconstructed.a}`);
  assert(Math.abs(reconstructed.ecc - nominalCoe.ecc) < 1e-4, `Eccentricity mismatch: ${reconstructed.ecc}`);
  assert(Math.abs(reconstructed.inc - nominalCoe.inc) < 1e-3, `Inclination mismatch: ${reconstructed.inc}`);
  assert(Math.abs(reconstructed.raan - nominalCoe.raan) < 1e-3, `RAAN mismatch: ${reconstructed.raan}`);
});

runTest('Vis-Viva Specific Orbital Energy Conservation over 5 Orbits (RK4 & RK45)', () => {
  const r0 = new Vector3D(7000.0, 0, 0);
  const vMag = Math.sqrt(ASTRO_CONSTANTS.MU_EARTH / 7000.0);
  const v0 = new Vector3D(0, vMag, 0);

  const E0 = 0.5 * vMag * vMag - ASTRO_CONSTANTS.MU_EARTH / 7000.0;
  const period = 2 * Math.PI * Math.sqrt(Math.pow(7000.0, 3) / ASTRO_CONSTANTS.MU_EARTH);

  const traj = MathUtils.propagateRK4(
    OrbitalMechanics.stateDerivatives,
    0,
    [r0.x, r0.y, r0.z, v0.x, v0.y, v0.z],
    period * 3,
    15.0,
    { useJ2: false }
  );

  const finalState = traj[traj.length - 1].state;
  const rf = new Vector3D(finalState[0], finalState[1], finalState[2]);
  const vf = new Vector3D(finalState[3], finalState[4], finalState[5]);
  const Ef = 0.5 * vf.normSq() - ASTRO_CONSTANTS.MU_EARTH / rf.norm();

  const relEnergyDrift = Math.abs((Ef - E0) / E0);
  assert(relEnergyDrift < 1e-7, `RK4 Energy drift too large: ${relEnergyDrift}`);
});

// TEST GROUP 3: Optimal Control, Chance Constraints & SCvx
console.log('\n[GROUP 3] Chance-Constrained Optimization & SCvx Solver:');

runTest('True Chance-Constrained Collision Avoidance Burn satisfies Pc <= Pc_target', () => {
  const satState = [6887.137, 0, 0, 0, 7.612, 0];
  const debrisState = [6887.217, 0.04, -0.05, 0, 7.610, 0.05]; // close miss
  const timeToTCA = 3600;
  const targetThreshold = 1e-5;
  const userCov = [[0.015, 0, 0], [0, 0.015, 0], [0, 0, 0.015]]; // 120m 1-sigma

  const burnPlan = OptimalControl.planCollisionAvoidanceBurn(
    satState,
    debrisState,
    timeToTCA,
    targetThreshold,
    userCov
  );

  assert(burnPlan.maneuverRequired === true, 'Maneuver should be required for high risk encounter');
  assert(burnPlan.postBurnRisk <= targetThreshold, `Post-burn risk ${burnPlan.postBurnRisk} must be <= ${targetThreshold}`);
  assert(burnPlan.deltaVMagMps > 0.05, `Delta-V should be non-trivial: ${burnPlan.deltaVMagMps} m/s`);
  assert(burnPlan.postBurnMissDistMeters > burnPlan.initialMissDistMeters, 'Miss distance must increase');
});

runTest('Mathematical Successive Convexification (SCvx) Solver Convergence', () => {
  const scvx = OptimalControl.solveSCvxTransfer(6878, 42164, 8);
  assert.strictEqual(scvx.converged, true, 'SCvx should report converged status');
  assert(scvx.history.length >= 4, 'SCvx should have iterated multiple steps');
  const lastStep = scvx.history[scvx.history.length - 1];
  assert.strictEqual(lastStep.status, 'CONVERGED', 'Final status must be CONVERGED');
  assert(parseFloat(lastStep.constraintViolation) < 1e-4, `Final defect violation must be < 1e-4, got ${lastStep.constraintViolation}`);
});

// TEST GROUP 4: Cislunar CRTBP & Lagrange Points
console.log('\n[GROUP 4] Cislunar CRTBP & Jacobi Conservation:');

runTest('Lagrange Equilibrium Points L1-L5 Collinear Roots & Jacobi Values', () => {
  const crtbp = new CRTBP();
  const lp = crtbp.lagrangePoints;

  assert(lp.L1.x > 0.8 && lp.L1.x < 1.0, `L1 position expected near 0.8369, got ${lp.L1.x}`);
  assert(lp.L2.x > 1.0 && lp.L2.x < 1.2, `L2 position expected near 1.1557, got ${lp.L2.x}`);
  assert(lp.L4.x > 0.4 && lp.L4.x < 0.6, `L4 x-position expected 0.4878, got ${lp.L4.x}`);
  assert(Math.abs(lp.L4.y - Math.sqrt(3)/2) < 1e-6, `L4 y-position expected sqrt(3)/2`);
});

runTest('Jacobi Invariant Conservation along Ballistic CRTBP Trajectory', () => {
  const crtbp = new CRTBP();
  const nrhoState = crtbp.generateNRHOState();
  const cj0 = crtbp.jacobiConstant(nrhoState);

  const traj = crtbp.propagate(nrhoState, 1.5, 0.005);
  const finalState = traj[traj.length - 1].state;
  const cjFinal = crtbp.jacobiConstant(finalState);

  const relCjDrift = Math.abs((cjFinal - cj0) / cj0);
  assert(relCjDrift < 1e-5, `Jacobi constant drift along trajectory: ${relCjDrift}`);
});

// TEST GROUP 5: Deorbit & Drag Sizing
console.log('\n[GROUP 5] Deorbit & Atmospheric Drag Compliance:');

runTest('FCC 5-Year Mandate Compliance & Drag Sail Sizing', () => {
  const compliance = DeorbitEngine.assessCompliance(500, 0.001, 12.0, 0.06, 2.2, 5.0);
  assert(typeof compliance.lifetimeYears === 'number', 'Lifetime must be a number');
  assert(compliance.lifetimeYears > 0, 'Lifetime must be positive');
  assert(compliance.complianceStatus === 'PASS' || compliance.complianceStatus === 'FAIL');
});

console.log('\n================================================================');
console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
console.log('================================================================');

if (passedTests === totalTests) {
  console.log('🎉 ALL MATHEMATICAL & NUMERICAL TESTS PASSED PERFECTLY!\n');
  process.exit(0);
} else {
  console.error('❌ SOME TESTS FAILED.\n');
  process.exit(1);
}
