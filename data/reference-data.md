# Dhruva Astrodynamics / Pioneer Thesis — Verified Reference Data Pack

**Compiled:** August 22, 2026
**Scope:** This document contains only data that is independently verifiable from public sources (manufacturer datasheets, peer-reviewed papers, CCSDS standards, government/PIB releases). Categories 3 and 4 from your original list (thesis angle, target mission) are **design decisions, not lookup data** — I've framed them as structured options at the end rather than inventing numbers for them. Every figure below has a source; where real-world values vary by hardware/mission, I've given the documented range rather than a single fabricated number.

---

## 1. Real Spacecraft & Propulsion Specs

### 1.1 CubeSat Form Factor Standards (Cal Poly CubeSat Design Specification)

| Form Factor | Dimensions | Standard Max Mass | Notes |
|---|---|---|---|
| 1U | 10 × 10 × 10 cm | ~1.33 kg | Baseline CDS unit |
| 2U | 100 × 100 × 227 mm (rail-to-rail) | 2.66 kg | Verified via EIRSAT-1 AIV campaign (measured 2066 g integrated, spec limit 2660 g) |
| 3U | 100 × 100 × 340.5 mm | 4.0 kg (Cal Poly CDS) | NanoRacks deployer allows up to 4.8 kg; most missions design to the 4 kg conservative limit |
| 6U | 12 × 24 × 36 cm | 12 kg | Larger/"advanced" CubeSat standard |
| 12U | 23 × 24 × 36 cm | 24 kg | |
| 27U | 34 × 35 × 36 cm | 54 kg | |

**Real flown example (for calibration):** MinXSS-1 (3U, University of Colorado) — total wet mass 4800 g against the NanoRacks limit, 4000 g against Cal Poly's conservative limit (15% margin). Subsystem-level mass breakdown (structure, EPS, ADCS, comms, payload) is published in the MinXSS mission paper if you want a full CBE table to calibrate a mass budget model.

### 1.2 Propulsion Systems — Real, Currently-Marketed Hardware

| Type | Product | Thrust | Isp | Power | Dry/Wet Mass | Total Impulse / ΔV | Source |
|---|---|---|---|---|---|---|---|
| **Cold gas** | VACCO Standard MiPS | 4 × 25 mN thrusters | ~40–65 s (R134a) | Passive/self-pressurizing | Scalable | 82–515 N·s (scalable design) | VACCO Industries datasheet; flight heritage on both MarCO CubeSats |
| **Cold gas (micro)** | VACCO 0.3U MiPS | 10 mN | ~65 s (R134a) | — | 0.3U volume | 44 N·s, up to 880,000 firings | VACCO Industries |
| **Monopropellant (hydrazine)** | Aerojet Rocketdyne MPS-120 (1U) | Up to 4 × 1 N thrusters | ~200–225 s | — | 1.2 kg dry | 3-axis ACS + single-axis ΔV | Aerojet Rocketdyne / SatCatalog datasheet |
| **Monopropellant (green, AF-M315E)** | Aerojet Rocketdyne MPS-130 (1U) | Similar config, green propellant | ~210–230 s (NASA green-prop roadmap range) | — | 1.1 kg dry | — | Aerojet Rocketdyne |
| **Hall-effect (electric)** | Busek BHT-200 | 13 mN | 1390 s | 200 W | Flight-proven (TacSat-2, FalconSat-5/6) | 75 kN·s demonstrated, >140 kN·s predicted | Busek Co. official spec sheet |
| **Hall-effect (lower power)** | Busek BHT-100 | 7 mN | 1000 s | 100 W | — | 45 kN·s demonstrated, >250 kN·s predicted | Busek Co. |
| **Gridded ion (RF, iodine-capable)** | Busek BIT-3 | Up to 1.1 mN | Up to 2150 s | 56–75 W | 1.4 kg dry (w/ gimbal) | Up to 2.39 km/s ΔV on a 14 kg 6U CubeSat | Busek Co. official spec sheet (busek.com/bit3) — flown on NASA Lunar IceCube / LunaH-Map (SLS Artemis-1 rideshare) |

**Note on Isp/thrust ranges:** Manufacturers publish a throttle range, not a single number (e.g., BIT-3 has been documented anywhere from 1.1–1.25 mN / 2150–2300 s depending on test campaign and propellant — xenon vs. iodine perform almost identically). Use the current official BIT-3 datasheet figures (1.1 mN / 2150 s) as your baseline; older conference papers show slightly higher figures from earlier test campaigns.

### 1.3 Navigation & Sensor Uncertainty — Real Documented Values

These are not single fixed numbers — they depend heavily on the specific receiver/ADCS hardware. Ranges below are from flown/tested CubeSat-class hardware, not assumptions.

**GPS position/velocity accuracy:**
| Hardware class | Position (σ_r) | Velocity (σ_v) | Source |
|---|---|---|---|
| Standard COTS GPS receiver on CubeSat | Tens of meters (up to ~100 m in degraded cases) | — | Lucky-7 1U CubeSat flight data (MDPI Sensors study) |
| Firmware-optimized COTS receiver | ~0.1 m | ~0.1 m/s | Documented in CubeSat GPS literature (piNAV/similar) |
| Space-rated GPS receiver (typical) | Metre-level | Sub-m/s | CubeSat quantum comms mission paper (UniSA/Australia) |
| RTK-capable receiver (Namuru V3.2) | ~2 cm (relative, RTK mode) | — | Biarri-project GPS receiver paper |
| TLE-derived position (no onboard GPS) | ~1–5 km for well-tracked objects | — | Public TLE accuracy documentation |

→ Your earlier example range (±10–100 m) is realistic for a standard COTS receiver without RTK/firmware tuning.

**Attitude determination / pointing accuracy:**
| ADCS class | Pointing accuracy | Source |
|---|---|---|
| Magnetometer + sun sensor only (coarse) | Several degrees (5–20°+) | General CubeSat ADCS literature |
| 3-axis reaction wheels + star tracker (typical COTS, e.g. CubeSpace/CubeStar) | ~0.1° | HyTI CubeSat jitter characterization; KU Leuven ADCS testbed |
| Blue Canyon XACT (flown, MinXSS-1) | 0.003° (1σ, 2 axes) / 0.007° (1σ, 3rd axis) — demonstrated 8 arcsec in-orbit | MinXSS mission papers |
| Typical mission pointing *requirement* (not capability) | 1–2° (3σ) is a common design requirement for imaging CubeSats | MinXSS requirements flowdown |

**Thruster execution / pointing jitter:**
- BIT-3 thruster gimbal: ±10° actuation, 2-axis (for thrust vector control / reaction wheel desaturation) — Busek
- Cold-gas system minimum impulse bit: ~0.4 mN·s (VACCO/CU Aerospace CHIPS) to ~1 mN·s precision targets in drag-free CubeSat designs (arXiv: Drag-Free CubeSat GRS paper)
- Execution error percentages aren't consistently published by vendors; **5–10% thrust magnitude uncertainty and ~1° pointing/alignment error are commonly used as conservative default assumptions in academic Monte Carlo covariance studies** when hardware-specific numbers aren't available — flag this in your thesis as an assumption, not a measured constant, if you use it.

---

## 2. Live Satellite Tracking & Conjunction Data

### 2.1 TLE Data — Use a Live Feed, Not a Static Snapshot

TLEs update multiple times per day and go stale fast (propagation error grows rapidly after ~1–2 weeks). **Don't hardcode TLEs into your platform** — pull them live. CelesTrak's current API (verified working endpoints, no account needed for public objects):

```
https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE      # single object by NORAD ID
https://celestrak.org/NORAD/elements/gp.php?GROUP=STATIONS&FORMAT=XML   # named group
https://celestrak.org/NORAD/elements/gp.php?INTDES=2019-081&FORMAT=JSON # by COSPAR/international designator
```
Formats supported: `TLE`/`3LE`, CSV (default), JSON/JSON-PRETTY, XML (OMM), KVN (OMM). For the authoritative U.S. Space Force–maintained catalog with registration, use **Space-Track.org** (free account required).

**Known accuracy caveat:** publicly available TLEs have position accuracy of roughly 1–5 km for well-tracked objects — adequate for pass prediction, not for fine conjunction geometry (that's what the covariance in a real CDM is for).

### 2.2 Real, Stable NORAD Catalog IDs (for your test cases)

These identifiers themselves don't change (unlike the orbital elements), so they're safe to hardcode as reference/test targets:

| Satellite | NORAD ID | COSPAR ID | Orbit | Status |
|---|---|---|---|---|
| ISS (ZARYA) | 25544 | 1998-067A | ~51.6° inclination LEO | Active |
| Cartosat-3 (ISRO) | 44804 | 2019-081A | SSO, ~509 km, 97.45° incl. | Active |
| Cartosat-2E (ISRO) | 42767 | 2017-036C | SSO, ~495–510 km, 97.56° incl. | Active |
| Cartosat-2A (ISRO) | 32783 | 2008-021A | SSO, ~616–637 km, 98.0° incl. | Deactivated Oct 2025 |
| Cartosat-1 (ISRO) | 28649 | 2005-017A | SSO, ~620 km, 97.87° incl. | Deactivated 2019 |
| Cartosat-2 (ISRO) | 29710 | 2007-001B | SSO, ~621–641 km, 97.9° incl. | Decayed Feb 2024 |

### 2.3 CDM Format — CCSDS 508.0 Structure (Real Standard)

Real, individual CDMs are **not freely downloadable** — Space-Track.org restricts CDM distribution to registered satellite operators/owners (for good reason: they reveal your spacecraft's precise state and uncertainty). What I *can* give you accurately is the standard structure so you can generate synthetic-but-realistic CDMs for testing, or parse real ones once you have operator access:

**CDM sections (CCSDS 508.0-B-1 / revised 508.0-P-1.1 "Pink Book"):**

1. **Header:** `CCSDS_CDM_VERS`, `CREATION_DATE`, `ORIGINATOR`, `MESSAGE_ID`
2. **Relative Metadata/Data:** `TCA` (time of closest approach, UTC), `MISS_DISTANCE` (m), `MAHALANOBIS_DISTANCE` (optional), relative position/velocity vector at TCA
3. **Per-Object Metadata (×2, one per object):** `OBJECT` (OBJECT1/OBJECT2), `OBJECT_DESIGNATOR` (catalog number), `CATALOG_NAME`, `OBJECT_NAME`, `INTERNATIONAL_DESIGNATOR`, `EPHEMERIS_NAME`
4. **Per-Object State Vector:** Cartesian position/velocity (X, Y, Z, X_DOT, Y_DOT, Z_DOT) at TCA
5. **Per-Object Covariance:** 6×6 lower-triangular covariance matrix (21 unique elements) in the RTN (radial-transverse-normal) frame, covering position/velocity uncertainty; the revised Pink Book extends this to an optional 9×9 form to include additional parameters

**Where to get real CDMs for testing:**
- **Space-Track.org** — authoritative source, requires you to be a registered satellite owner/operator (restricted access)
- **Commercial SSA providers** (e.g., LeoLabs, Starlink's public Space Safety API) increasingly publish CDM-format conjunction data via their own APIs for objects they track — check their current developer docs for public/sample endpoints
- For your thesis: generating **synthetic CDMs** using the real field structure above (with your own propagated state + a plausible covariance) is standard practice in academic collision-avoidance papers when operator-level access isn't available — cite this as your data-generation methodology.

---

## 3. Thesis Angle — This Needs Your Decision, Not a Lookup

I can't "find" the right thesis angle — it depends on what you want to be examined on and what data access you actually have. Quick honest framing of your four options:

- **A. Cislunar/multi-body trajectory optimization** — needs CR3BP dynamics, NRHO targeting; heaviest on orbital mechanics theory, lightest on real-time operational data. Good fit if you want a more classical astrodynamics thesis.
- **B. Chance-constrained collision avoidance & covariance propagation** — directly uses the CDM/covariance data in Section 2.3 above; this is the angle with the most real, obtainable data (TLEs, CDM structure, published Pc thresholds) and the clearest path to a "high-fidelity platform" demo.
- **C. Low-thrust/electric propulsion optimization (SCvx)** — pairs well with the Section 1.2 propulsion data (Busek BIT-3/BHT-200 are realistic parameter sets); heavy on convex optimization, moderate on real hardware data.
- **D. Drag-based deorbit/regulatory compliance** — ties to FCC's 5-year (recently tightened toward 5-year post-mission disposal) rules; needs atmospheric density models (NRLMSISE-00) rather than propulsion specs.

## 4. Target Mission / Case Study — Also Your Call

Once you pick a thesis angle, the case study should follow from it (e.g., Option B pairs naturally with a dense-LEO conjunction scenario using the Cartosat/ISS orbits above; Option C pairs with a GTO→GEO or LEO plane-change transfer using the BIT-3 or BHT-200 parameters). I'd rather build the actual departure/destination orbit and ΔV budget once I know which angle you're pursuing, instead of guessing.

---

## 5. Startup & Grant Landscape — Dhruva Astrodynamics (India, verified current as of Aug 2026)

| Scheme | Administrator | Corpus/Cap | What it funds | Key eligibility |
|---|---|---|---|---|
| **IN-SPACe Seed Fund Scheme** | IN-SPACe | Up to ₹1 crore per startup, milestone-based (3+ installments) | Early-stage space-tech idea → prototype; includes ISRO EO data access, mentorship, tech-transfer support | Early-stage startups & Micro/Small Enterprises (MSEs); DPIIT registration; addresses upstream/midstream/downstream space-sector challenges |
| **Technology Adoption Fund (TAF)** | IN-SPACe | ₹500 crore total corpus; up to ₹25 crore per project | Advancing TRL 3/4 → TRL 7/8+ (lab concept → commercial-ready product) | Up to 60% of project cost for startups/MSMEs (40% for large industry) — remainder must be co-funded; Indian management & control required; can't simultaneously receive funding from another central/state govt scheme for the same project; ₹5,000 non-refundable application fee; apply via IN-SPACe Digital Platform (IDP) |
| **Startup India Seed Fund Scheme (SISFS)** | DPIIT (national, not space-specific — but space is a listed priority sector) | ₹945 crore total outlay | Up to ₹20 lakh grant for PoC/prototype/product trials; further support (up to ~₹50 lakh) via convertible debentures/debt instruments for market entry | DPIIT-recognized startup, incorporated ≤2 years at application; funding flows through DPIIT-approved incubators, not directly from govt; Indian promoter must hold ≥51% equity |
| **Antariksh Venture Capital Fund** | SIDBI Venture Capital Ltd. (appointed fund manager) | ₹1,000 crore, deployed over 5 years (₹150 cr FY25-26, ₹250 cr/yr next 3 years, ₹100 cr FY29-30) | Growth-stage equity investment, ₹10–60 crore indicative range per company | Later-stage than the seed schemes above; aimed at reducing Indian space companies domiciling abroad |

**Context:** Cumulative investment into Indian space startups reached approximately USD 618.5 million as of March 31, 2026, with the funding mix shifting from early seed rounds toward larger growth-stage rounds — relevant if you're positioning Dhruva Astrodynamics' pitch around *which* stage of that pipeline you're targeting.

**On "target customer segment" (university CubeSat teams, etc.):** this is a go-to-market decision for you, not something I can source as data — happy to help you draft an actual customer list/outreach plan once you tell me whether Dhruva Astrodynamics is aiming at (a) student CubeSat teams needing subsidized simulation/GNC tooling, or (b) early commercial smallsat startups needing the same tooling at a paid tier.

---

## Sources
Manufacturer datasheets: Busek Co. (busek.com/bit3, /bht200, /hall-thrusters), VACCO Industries (vacco.com, cubesat-propulsion.com), Aerojet Rocketdyne (via SatCatalog listings). Academic/technical: MinXSS mission papers (arXiv:1508.05354, 1706.06967), EIRSAT-1 AIV paper (arXiv:2010.10425), Lucky-7 CubeSat GPS/TLE study (MDPI Sensors 22(8):2902), HyTI jitter paper (arXiv:2404.15575), CubeSat quantum comms mission (arXiv:1704.08707), drag-free CubeSat GRS paper (arXiv:1605.05496). Standards: CCSDS 508.0-B-1 and 508.0-P-1.1 (Conjunction Data Message), CelesTrak documentation (celestrak.org). Government: PIB India releases (Aug 2025, Mar/Aug 2026), Business Standard/Deccan Herald/Entrepreneur India coverage of IN-SPACe TAF launch (Feb 2025), Wikipedia (Cartosat series specs, cross-checked against ISRO mission data).
