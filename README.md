# VYOMA ASTRODYNAMICS (व्योम) 🛰️
### *V.Y.O.M.A. — Vectorized Yield-Optimization & Mission Astrodynamics*
**Next-Gen Autonomous Mission Design, Trajectory Optimization & Space Situational Awareness Suite**

[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)
[![Physics: RK45 & SCvx](https://img.shields.io/badge/Physics-RK4%20%2F%20RK45%20%2F%20SCvx-emerald.svg)](assets/js/core/)
[![Standards: Cal Poly CubeSat & IS4OM](https://img.shields.io/badge/Standards-Cal%20Poly%20%26%20IS4OM-gold.svg)](assets/js/core/constants.js)
[![Heritage: ISRO & IN-SPACe Compatible](https://img.shields.io/badge/Ecosystem-ISRO%20%2F%20IN--SPACe%20%2F%20NewSpace-orange.svg)](data/reference-data.md)

**VYOMA Astrodynamics** (*Vyoma* / व्योम = Cosmos / Celestial Expanse in Sanskrit, matching ISRO's *Vyommitra* and *Gaganyaan* heritage) is a modern, high-performance astrodynamics computation, autonomous trajectory optimization, and space situational awareness (SSA) suite. Engineered to compete with and exceed legacy desktop packages (AGI STK, ASTOS, NASA GMAT), VYOMA delivers zero-dependency, real-time 3D flight dynamics modeling directly in the browser and across API endpoints.

---

## 🎯 Enterprise Platform Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   VYOMA ASTRODYNAMICS PLATFORM (व्योम)                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  [Module A: Mission Design]        │  [Module B: Uncertainty & Avoidance]   │
│  - RK45 Adaptive Integration       │  - Monte Carlo Covariance Propagation  │
│  - J2/J3/J4 + SRP Perturbations    │  - B-Plane Collision Probability (Pc)  │
│  - Lambert Universal Variable      │  - Chance-Constrained Minimum-Δv Burn  │
│  - External GMAT/OEM CSV Verifier  │  - CCSDS 508.0 CDM Export Engine       │
├────────────────────────────────────┼────────────────────────────────────────┤
│  [Module C: Cislunar Trajectories] │  [Module D: Deorbit Compliance]        │
│  - Earth-Moon Synodic & ECI Frames │  - NRLMSISE-00 Atmospheric Density     │
│  - Single-Shooting Diff Correction │  - US FCC 5-Yr & IS4OM Compliance Rules│
│  - Invariant Manifolds (Wˢ / Wᵘ)   │  - 3D Deployable Drag Sail Sizing      │
├────────────────────────────────────┼────────────────────────────────────────┤
│  [Module E: Low-Thrust SCvx]       │  [Module F: Operations Digital Twin]   │
│  - Successive Convexification SOCP │  - J2-Perturbed Keplerian State Engine │
│  - Linearized Defect Minimization  │  - Topocentric Ground Station Geometry │
│  - Busek BIT-3 & Aerojet Catalogs  │  - ISTRAC Bengaluru / DSN RF Data Link │
├────────────────────────────────────┴────────────────────────────────────────┤
│  [🚀 Grand Unified Flight Simulator: 5-Stage End-to-End Mission Journey]   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🛰️ Core Capabilities & Competitive Highlights

| Module | Engine & Solvers | Research & Verification Focus |
|---|---|---|
| **Module A: Mission Design & Delta-V** | Two-Body + $J_2$, Vis-Viva, Universal Variable Lambert, Porkchop Grid | Interactive trajectory budgeting with external state vector residual diffing against NASA GMAT/OEM ephemeris benchmarks. |
| **Module B: Uncertainty & Avoidance** | B-Plane Encounter Mapping, Covariance Projection, Chance-Constrained Optimization | Solves minimum-$\Delta \mathbf{v}$ along-track avoidance burns subject to collision probability thresholds ($P_c \le P_{\text{target}}$) with dynamic 4D encounter timeline and CCSDS 508.0 CDM export. |
| **Module C: Cislunar Trajectories** | Circular Restricted Three-Body Problem, Jacobi Invariant $C_J$, Differential Correction | Models Earth-Moon CRTBP equilibria (L1–L5), periodic Halo orbits, and NRHO family geometry with dual Synodic/Inertial reference frames and invariant manifold tubes. |
| **Module D: Deorbit Compliance** | Multi-Tier Exponential Density Model, Ballistic Coefficient Decay | Evaluates preliminary orbital lifetime against the **US FCC 5-Year Disposal Criterion (FCC 22-74)** and space sustainability guidelines with interactive 3D drag sail sizing. |
| **Module E: Low-Thrust Optimizer** | Edelbaum Formulation & SCvx Sequential Convexification Framework | Investigates continuous low-thrust orbital transfers with trust-region updates, defect minimization, and hardware catalogs for Busek BIT-3, BHT-200, and Aerojet thrusters. |
| **Module F: 3D Digital Twin** | Analytical Keplerian Propagation with $J_2$ Secular Precession & Earth Rotation | Real-time ground station pass geometry (Elevation, Azimuth, Slant Range) for ISTRAC (Bengaluru), Svalbard, and DSN with tracking 3D radar dishes and dynamic RF data links. |
| **Grand Flight Simulator** | Multi-Phase End-to-End Mission Sequence | Full 5-phase flight journey demonstrating launch, collision avoidance, electric spiral, lunar capture, and drag sail reentry with live governing ODE tickers. |

---

## 📐 Mathematical Rigor

1. **Adaptive Dormand-Prince Integration (RK45)**:
   $$\mathbf{x}_{k+1} = \mathbf{x}_k + h \sum_{i=1}^6 b_i \mathbf{k}_i, \quad \text{Error Estimate: } \tau = h \sum_{i=1}^7 (b_i - b_i^*) \mathbf{k}_i$$

2. **Successive Convexification (SCvx)**:
   $$\min_{\mathbf{x}, \mathbf{u}, \mathbf{\nu}} \sum_{k=0}^{N-1} \left( \|\mathbf{u}_k\|^2 \Delta t + w_{\nu} \|\mathbf{\nu}_k\| \right) \quad \text{s.t. } \mathbf{x}_{k+1} = A_k \mathbf{x}_k + B_k \mathbf{u}_k + \mathbf{c}_k + \mathbf{\nu}_k, \quad \|\mathbf{x}_k - \bar{\mathbf{x}}_k\| \le \delta$$

3. **Chance-Constrained Collision Avoidance ($P_c \le P_{\text{target}}$)**:
   $$P_c(\Delta \mathbf{v}) = \frac{R_{\text{hard}}^2}{2 \sigma_x \sigma_y \sqrt{1 - \rho^2}} \exp\left(-\frac{1}{2(1-\rho^2)}\left[\frac{x_m^2}{\sigma_x^2} - \frac{2\rho x_m y_m}{\sigma_x \sigma_y} + \frac{y_m^2}{\sigma_y^2}\right]\right)$$

4. **Circular Restricted Three-Body Problem (CRTBP)**:
   $$\ddot{x} - 2\dot{y} = \frac{\partial \Omega}{\partial x}, \quad \ddot{y} + 2\dot{x} = \frac{\partial \Omega}{\partial y}, \quad \ddot{z} = \frac{\partial \Omega}{\partial z}, \quad \Omega(x,y,z) = \frac{1}{2}(x^2+y^2) + \frac{1-\mu}{r_1} + \frac{\mu}{r_2}$$

---

## 🚀 Quick Launch

### 1. Launch in Browser (Zero Install)
Open `index.html` directly in Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari.

### 2. Automated Test Suite
```bash
npm test
# or
node test/verify_math.js
```

---

## 📄 License
This project is released under the [MIT License](LICENSE).
