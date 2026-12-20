# Pioneer Thesis Project Specification: Uncertainty-Aware Small-Satellite Trajectory Optimizer

## 1. Project Overview & Research Question
**Author:** Praveen  
**Program:** MSc Mathematics  
**Primary Astrodynamics Course:** ASU AEE 462 (Orbital Mechanics and Spacecraft Dynamics)  
**Supporting Mathematics Stack:** MIT OCW 18.06 (Linear Algebra), MIT OCW 18.03 (Differential Equations), NPTEL (Calculus of Variations), NPTEL (Optimal Control), Stanford EE364a (Convex Optimization).  

**Core Thesis Question:**  
*How can chance-constrained convex optimization and nonlinear covariance propagation be unified into a lightweight, laptop-computable trajectory optimization engine for small satellites operating under thrust uncertainty, navigation errors, and strict collision-avoidance constraints?*

---

## 2. Hardware & Flight-Validated Reference Baseline

### Spacecraft & Form Factor
- **Baseline Vehicle:** Cal Poly 6U CubeSat standard ($12\times 24\times 36\text{ cm}$, max wet mass $m_0 = 12.0\text{ kg}$, cross-sectional area $A = 0.06\text{ m}^2$, $C_D = 2.2$).
- **Flight Heritage Anchor:** NASA Lunar IceCube & MinXSS-1 CBE mass breakdown.

### Propulsion Hardware Specifications
- **Primary Electric Propulsion:** Busek BIT-3 RF Gridded Ion Engine ($T = 1.1\text{ mN}$, $I_{\text{sp}} = 2150\text{ s}$, dry mass $1.4\text{ kg}$, iodine/xenon propellant).
- **Secondary Hall Thruster:** Busek BHT-200 ($T = 13\text{ mN}$, $I_{\text{sp}} = 1390\text{ s}$, $P = 200\text{ W}$, flown on TacSat-2 / FalconSat-5).
- **Auxiliary Monopropellant / Cold Gas:** Aerojet Rocketdyne MPS-120 ($T = 1\text{ N}$, $I_{\text{sp}} = 225\text{ s}$) & VACCO MiPS ($T = 25\text{ mN}$, $I_{\text{sp}} = 65\text{ s}$, MarCO-A/B heritage).

### Navigation & Sensor Uncertainty Standards
- **Standard COTS GPS (Lucky-7 Class):** Position error $\sigma_r \approx 50\text{--}100\text{ m}$, velocity $\sigma_v \approx 0.1\text{ m/s}$.
- **High-Precision ADCS (Blue Canyon XACT):** $0.003^\circ$ ($1\sigma$).
- **Thruster Execution & Pointing Jitter:** $5\text{--}10\%$ thrust magnitude variation, $\approx 1^\circ$ alignment error.

---

## 3. Five-Stage Implementation Plan

### Stage 1: Two-Body Dynamics & Geopotential Oblateness ($J_2$)
- Integration of nonlinear equations of motion in the Earth-Centered Inertial (ECI) frame for Cartosat-3 SSO orbit ($a = 6887.137\text{ km}$, $i = 97.45^\circ$, $e = 0.0012$):
  $$\mathbf{\ddot{r}} = -\frac{\mu}{r^3}\mathbf{r} + \mathbf{a}_{J_2}$$
  where:
  $$\mathbf{a}_{J_2} = -\frac{3 J_2 \mu R_E^2}{2 r^5} \begin{bmatrix} x(1 - 5 z^2 / r^2) \\ y(1 - 5 z^2 / r^2) \\ z(3 - 5 z^2 / r^2) \end{bmatrix}$$
- Numerical verification using 4th-order Runge-Kutta (RK4) and Adaptive Dormand-Prince (RK45) integrators.
- Bi-directional conversion between Classical Orbital Elements (COEs: $a, e, i, \Omega, \omega, \nu$) and Cartesian state $(\mathbf{r}, \mathbf{v})$.

### Stage 2: Continuous Low-Thrust Guidance Formulation
- Incorporating continuous low-thrust propulsion vector $\mathbf{u}(t)$ with Busek BIT-3 / BHT-200 bounds $||\mathbf{u}(t)|| \le u_{\text{max}}$:
  $$\mathbf{\dot{v}} = -\frac{\mu}{r^3}\mathbf{r} + \mathbf{a}_{J_2} + \frac{\mathbf{T}}{m(t)}$$
  $$\dot{m}(t) = -\frac{||\mathbf{T}||}{g_0 I_{\text{sp}}}$$

### Stage 3: Trajectory Optimization (Minimum Fuel & Minimum Time)
- Formulating transfer optimization from Sun-Synchronous Orbit (SSO, 509 km) to Geostationary Orbit (GEO, 35,786 km).
- Application of Pontryagin's Minimum Principle (PMP) to derive the Primer Vector $\boldsymbol{\lambda}_v(t)$ and costate dynamics.
- Reformulation as a convex Second-Order Cone Program (SOCP) via Successive Convexification (SCvx) to guarantee deterministic polynomial-time convergence on standard compute.

### Stage 4: Safety & Uncertainty Constraints (CCSDS 508.0 Conjunctions)
- Initial state covariance $P_0$ derived from COTS GPS flight data ($\sigma_r = 100\text{ m}$) and thruster execution error ($\sigma_T = 5\%$).
- Nonlinear Monte Carlo propagation alongside Unscented Kalman Filtering (UKF) sigma-point covariance propagation in the Radial-Transverse-Normal (RTN) frame.
- Formulating the collision avoidance chance constraint:
  $$\mathbb{P}\left(||\mathbf{r}(t) - \mathbf{r}_{\text{debris}}(t)|| \le R_{\text{hard}}\right) \le \epsilon$$
  where $\epsilon = 10^{-5}$ represents the permissible collision threshold.
- Exporting standardized CCSDS 508.0 Conjunction Data Messages (CDMs).

### Stage 5: Numerical Validation & Deliverables
- Comparison against NASA GMAT (General Mission Analysis Tool) and analytical Vis-Viva solutions.
- Open-source Python & JavaScript codebase with clean documentation and interactive 3D demos.
- Formation of the core engine behind **VYOMA ASTRODYNAMICS Module B**.

---

## 4. Primary References & Literature
- **Textbooks:** Curtis, H. D., *Orbital Mechanics for Engineering Students*; Boyd, S. & Vandenberghe, L., *Convex Optimization*; Vallado, D. A., *Fundamentals of Astrodynamics and Applications*.
- **Standards:** CCSDS 508.0-B-1 (Conjunction Data Message); Cal Poly CubeSat Design Specification (CDS Rev 14).
- **Datasheets:** Busek BIT-3 & BHT-200 datasheets; VACCO Industries MiPS; Aerojet Rocketdyne MPS-120.
