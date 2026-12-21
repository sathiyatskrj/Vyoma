VYOMA — Astrodynamics & Mission Analysis Workbench

<p align="center">
  <strong>An experimental, browser-based platform for orbital mechanics, spacecraft trajectory analysis, conjunction assessment, and space mission visualisation.</strong>
</p><p align="center">
  <a href="https://github.com/sathiyatskrj/Vyoma">GitHub Repository</a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#roadmap">Roadmap</a>
</p>---

Overview

VYOMA is an experimental astrodynamics and space mission-analysis workbench developed to bring several areas of spacecraft dynamics and orbital mechanics into a unified interactive environment.

The project combines browser-based 3D visualisation, mathematical models, numerical propagation, trajectory calculations, and experimental mission-analysis algorithms.

Its objective is to make complex astrodynamics concepts more accessible while providing a foundation for further development of computational tools for satellite mission design, conjunction analysis, interplanetary transfers, and spacecraft simulation.

VYOMA is designed around seven interconnected modules, supported by a JavaScript-based computational core and a Python reference engine.

«Project status: Research and educational prototype. Numerical methods and advanced modules are under active development and require further independent validation. VYOMA is not certified or intended for operational spacecraft control, safety-critical conjunction decisions, or flight operations.»

Features

Module A — Mission Design & Orbital Mechanics

Tools for preliminary orbital analysis and transfer calculations.

- Classical orbital element conversions.
- Cartesian position and velocity transformations.
- Hohmann transfer calculations.
- Bi-elliptic transfer calculations.
- Orbital plane-change calculations.
- Lambert boundary-value problem solver.
- Multi-revolution Lambert transfer experimentation.
- Orbital propagation and selected perturbation models.
- Preliminary interplanetary transfer visualisation.

Current limitations: Planetary positions are based on approximate mean Keplerian elements rather than a full precision JPL SPICE/DE ephemeris integration.

Module B — Conjunction Assessment & Collision Avoidance

An experimental environment for investigating satellite close approaches and collision-risk calculations.

- Relative orbital state calculations.
- Monte Carlo uncertainty propagation.
- Covariance estimation from sampled trajectories.
- Encounter-plane construction.
- Numerical collision-probability calculations inspired by PcCircle methods.
- Experimental conjunction mitigation manoeuvre estimation.
- Conjunction data handling and visualisation.

Current limitations: The implementation is not an operational space-surveillance pipeline. Its probability calculations and mitigation methods require independent validation against authoritative reference cases, including NASA CARA methods. Demonstration scenarios may use synthetic object data.

Module C — Cislunar & Three-Body Dynamics

A computational environment for studying Earth–Moon dynamics and restricted three-body problems.

- Circular Restricted Three-Body Problem (CR3BP).
- Equations of motion in the rotating frame.
- Jacobi constant calculations.
- Lagrange point estimation.
- Numerical trajectory propagation.
- Preliminary periodic-orbit and halo-orbit experimentation.
- Earth–Moon trajectory visualisation.

Current limitations: Periodic-orbit correction, stability analysis, and high-fidelity trajectory validation remain development areas. The module should be treated as an experimental research environment.

Module D — Orbital Decay & Deorbit Analysis

Preliminary calculations for orbital lifetime and deorbit scenarios.

- Atmospheric density approximations.
- Atmospheric drag modelling.
- Ballistic coefficient calculations.
- Simplified orbital decay estimation.
- Deorbit and drag-sail scenario visualisation.
- Preliminary sensitivity analysis.

Current limitations: The present atmospheric model uses an exponential-density approximation with empirical solar and geomagnetic scaling. It is not a full NRLMSISE-00 implementation. Lifetime and re-entry estimates must not be treated as validated predictions.

Module E — Low-Thrust Trajectory Analysis

An experimental environment for studying low-thrust transfers.

- Edelbaum-style analytical transfer estimates.
- Preliminary low-thrust trajectory modelling.
- Experimental successive-convexification-inspired optimisation workflow.
- Trajectory and convergence visualisation.

Current limitations: The current SCvx-style implementation is a prototype and does not yet constitute a validated convex optimisation solver. Its displayed convergence history and trajectory must not be interpreted as a verified optimal solution.

Module F — Spacecraft Operations & Flight Simulation

An interactive environment for satellite propagation and spacecraft scenario visualisation.

- TLE parsing and local satellite catalogues.
- Experimental SGP4-related propagation implementation.
- Coordinate-frame and time utilities.
- Ground-station geometry.
- Satellite visibility and pass visualisation.
- Simulated spacecraft state and telemetry displays.
- Interactive 3D orbit visualisation.

Current limitations: The current catalogue is locally supplied rather than a guaranteed live tracking feed. Displayed spacecraft health and telemetry values are simulated or illustrative where not explicitly sourced from real data. SGP4 implementation accuracy requires comparison against established reference test vectors.

Module G — Interplanetary Mission Design & GMAT Workbench

A preliminary environment for interplanetary trajectory investigation and integration workflows.

- Planetary heliocentric state approximation.
- Lambert interplanetary transfer calculations.
- Preliminary patched-conic analysis.
- Flyby-related calculations.
- Porkchop plot generation.
- GMAT mission-script generation and export.

Current limitations: Planetary state calculations use approximate mean elements. The GMAT bridge currently generates downloadable script files; it does not itself demonstrate execution of GMAT or automatic validation of returned GMAT results.

---

Architecture

VYOMA uses a modular architecture that separates the user interface, computational methods, visualisation, and supporting reference implementations.

VYOMA/
│
├── index.html
│
├── assets/
│   ├── css/
│   │
│   └── js/
│       ├── core/
│       │   ├── orbital mechanics
│       │   ├── transfers
│       │   ├── optimal control
│       │   ├── deorbit
│       │   ├── frames and time
│       │   ├── SGP4-related propagation
│       │   └── GMAT bridge
│       │
│       ├── modules/
│       │   ├── module_a.js
│       │   ├── module_b.js
│       │   ├── module_c.js
│       │   ├── module_d.js
│       │   ├── module_e.js
│       │   ├── module_f.js
│       │   └── module_g.js
│       │
│       └── visualizer/
│
├── data/
│
├── docs/
│
├── python_engine/
│   └── astrodynamics_core.py
│
├── test/
│   └── verify_math.js
│
├── package.json
└── README.md

The tree above describes the main project organisation; individual files and subdirectories may evolve during development.

Technology Stack

Technology| Role
HTML5| Application structure
CSS3| Interface and layout
JavaScript| Browser-side computational logic
Three.js| 3D visualisation
Chart.js| Numerical plots and charts
Python| Supporting astrodynamics reference engine
NumPy| Numerical computation in the Python engine
Node.js| JavaScript test execution

The browser application currently loads some visualisation libraries from external CDNs. It should therefore not be described as a fully self-contained offline application.

Installation and Usage

1. Clone the repository

git clone https://github.com/sathiyatskrj/Vyoma.git
cd Vyoma

2. Run the browser application

Using Python:

python -m http.server 8000

Open:

http://localhost:8000

Alternatively, use the included npm start script:

npm start

The browser needs internet access to load externally hosted libraries used by the current frontend.

3. Python reference engine

The Python engine uses NumPy.

python -m pip install numpy

The Python components can be explored independently of the browser interface.

4. Run JavaScript tests

Install Node.js, then run:

npm test

These tests provide basic mathematical and regression checks. They do not constitute comprehensive verification, flight software qualification, or operational validation.

---

Numerical Validation Strategy

A key development objective is to compare VYOMA's numerical outputs against established astrodynamics software and published reference cases.

The following projects are particularly relevant as independent references and potential future integrations.

Project| Relevant application
"NASA GMAT" (https://github.com/nasa/GMAT)| Mission design and orbital analysis
"Orekit" (https://github.com/CS-SI/Orekit)| Flight dynamics and orbit propagation
"TudatPy" (https://github.com/tudat-team/tudatpy)| Scientific astrodynamics and numerical propagation
"NASA CARA Analysis Tools" (https://github.com/nasa/CARA_Analysis_Tools)| Conjunction assessment and collision probability
"Basilisk" (https://github.com/AVSLab/basilisk)| Spacecraft dynamics and simulation
"SpiceyPy" (https://github.com/AndrewAnnex/SpiceyPy)| NASA SPICE ephemeris and geometry access
"CasADi" (https://github.com/casadi/casadi)| Numerical optimisation and automatic differentiation
"Dymos" (https://github.com/OpenMDAO/dymos)| Optimal-control and trajectory optimisation
"PyKEP" (https://github.com/esa/pykep)| Interplanetary trajectory optimisation
"pymsis" (https://github.com/SWxTREC/pymsis)| Atmospheric density modelling

These projects are validation references and possible future dependencies. Their listing does not imply that they are currently integrated into VYOMA.

Development Roadmap

Phase 1 — Numerical Reliability

- Validate orbital coordinate transformations.
- Compare propagator outputs against Orekit and GMAT.
- Validate SGP4 against published Vallado reference vectors.
- Establish consistent time systems and coordinate-frame conventions.
- Introduce unit-aware interfaces and input validation.

Phase 2 — Conjunction Assessment

- Improve two-object relative-state propagation.
- Validate covariance propagation.
- Establish reference Pc cases using NASA CARA methods.
- Implement independently verified encounter-plane probability calculations.
- Validate mitigation manoeuvres using full pre- and post-burn propagation.
- Improve conjunction data interoperability.

Phase 3 — High-Fidelity Mission Analysis

- Integrate precision planetary ephemerides.
- Improve perturbation modelling.
- Integrate an appropriate atmospheric model.
- Validate orbital decay and re-entry calculations.
- Improve Earth–Moon periodic-orbit correction and stability analysis.

Phase 4 — Trajectory Optimisation

- Implement genuine numerical optimal-control methods.
- Introduce discretised trajectory constraints.
- Develop a validated SCvx or alternative optimisation framework.
- Compare low-thrust trajectories against independent numerical solutions.

Phase 5 — Mission Operations

- Improve external satellite-data ingestion.
- Validate spacecraft propagation.
- Add reproducible simulation scenarios.
- Improve ground-station visibility calculations.
- Separate simulated telemetry from externally sourced telemetry.
- Establish continuous integration and automated regression testing.

---

Project Principles

VYOMA is being developed around the following principles:

1. Scientific transparency: Numerical methods and modelling assumptions should be documented.
2. Reproducibility: Results should be reproducible using defined inputs and configurations.
3. Interoperability: The platform should work towards established aerospace data formats and reference tools.
4. Modularity: Individual computational systems should be independently testable and replaceable.
5. Open development: The project should support inspection, experimentation, and community contributions.
6. Validation before claims: Numerical accuracy should be demonstrated through independent reference comparisons rather than visual demonstrations alone.

Contributing

Contributions are welcome in areas including:

- Orbital mechanics.
- Numerical integration.
- Spacecraft dynamics.
- Conjunction assessment.
- Cislunar trajectory analysis.
- Interplanetary mission design.
- Optimal control.
- Scientific visualisation.
- Numerical verification and testing.

When submitting numerical changes, contributors should include the relevant assumptions, units, equations, test cases, and references.

License

This project is licensed under the MIT License, subject to the terms of the included "LICENSE" file and the licences of any third-party components.

Third-party algorithms and adapted code must retain their required licence notices and attributions.

Disclaimer

VYOMA is an independent experimental software project.

It is not an official product of NASA, ISRO, ESA, or any other governmental space agency or commercial aerospace organisation.

The software is not certified for spacecraft flight operations, conjunction-risk decision-making, collision avoidance, launch operations, re-entry safety, or other safety-critical applications.

All outputs must be independently validated before being used in any engineering decision.

---

<p align="center">
  <strong>VYOMA — Exploring the mathematics and mechanics of space.</strong>
</p>