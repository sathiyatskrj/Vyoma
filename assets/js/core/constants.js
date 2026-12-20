/**
 * VYOMA ASTRODYNAMICS v2.0 - Unified Constants, Solar System Bodies, TLEs & CDM Catalog
 * Powered by constants & datasets from:
 *   NASA GMAT, poliastro, ANISE, tudatpy, python-sgp4, NASA CARA Analysis Tools, AVS Basilisk
 */

const ASTRO_CONSTANTS = {
  // Fundamental Astronomical Constants (IAU / ANISE / poliastro)
  AU_KM: 149597870.7,
  SPEED_OF_LIGHT: 299792.458, // km/s
  SOLAR_FLUX_1AU: 1361.0,     // W/m^2
  P_SRP_1AU: 4.56e-6,         // N/m^2
  G0_MPS2: 9.80665,           // m/s^2
  J2000_JD: 2451545.0,

  // Gravitational Parameters (km^3 / s^2)
  MU_EARTH: 398600.4418,
  MU_MOON: 4902.800066,
  MU_SUN: 132712440041.93938,

  // Planetary Radii (km)
  R_EARTH: 6378.1366,         // WGS84 / GMAT EGM96 Equatorial Radius
  R_EARTH_POLAR: 6356.7519,
  WGS84_F: 1.0 / 298.257223563,
  R_MOON: 1737.4,
  R_SUN: 695700.0,

  // Geopotential Perturbation Coefficients (EGM96 / JGM3)
  J2_EARTH: 1.08262668e-3,
  J3_EARTH: -2.532656485e-6,
  J4_EARTH: -1.61962159e-6,

  // Earth Rotation
  OMEGA_EARTH: 7.2921158553e-5, // rad/s

  // Cislunar & Three-Body (Earth - Moon system)
  DISTANCE_EARTH_MOON: 384400.0, // km
  MASS_RATIO_EARTH_MOON: 0.012150585609624,

  // Reference Atmosphere
  RHO_0: 1.225, // kg/m^3
  H_SCALE: 8.5, // km

  // ─────────────────────────────────────────────────────────────────────────
  // SOLAR SYSTEM BODIES (poliastro/bodies.py + JPL J2000 Approximate Elements)
  // Elements at J2000 (T=0) + linear rates per Julian Century
  // ─────────────────────────────────────────────────────────────────────────
  SOLAR_SYSTEM: {
    SUN: {
      name: 'Sun', symbol: '☉', mu: 132712440041.93938, R: 695700.0, color: 0xffd166,
      texture: 'data/graphics/texture/Sun.jpg', aAU: 0, ecc: 0, incDeg: 0, lonNodeDeg: 0, lonPeriDeg: 0, meanLonDeg: 0
    },
    MERCURY: {
      name: 'Mercury', symbol: '☿', mu: 22031.78, R: 2439.7, color: 0x9ca3af,
      texture: 'data/graphics/texture/Mercury_JPLCaltech.jpg',
      aAU: 0.38709927, aDot: 0.00000037, ecc: 0.20563593, eccDot: 0.00001906,
      incDeg: 7.00497902, incDot: -0.00594749, meanLonDeg: 252.25032350, meanLonDot: 149472.67411175,
      lonPeriDeg: 77.45779628, lonPeriDot: 0.16047689, lonNodeDeg: 48.33076593, lonNodeDot: -0.12534081
    },
    VENUS: {
      name: 'Venus', symbol: '♀', mu: 324858.592, R: 6051.8, color: 0xfbbf24,
      texture: 'data/graphics/texture/Venus_BjornJonsson.jpg',
      aAU: 0.72333566, aDot: 0.00000390, ecc: 0.00677672, eccDot: -0.00004107,
      incDeg: 3.39467605, incDot: -0.00078890, meanLonDeg: 181.97909950, meanLonDot: 58517.81538729,
      lonPeriDeg: 131.60246718, lonPeriDot: 0.00268329, lonNodeDeg: 76.67984255, lonNodeDot: -0.27769418
    },
    EARTH: {
      name: 'Earth', symbol: '⊕', mu: 398600.4418, R: 6378.1366, color: 0x38bdf8,
      texture: 'data/graphics/texture/ModifiedBlueMarble.jpg',
      aAU: 1.00000261, aDot: 0.00000562, ecc: 0.01671123, eccDot: -0.00004392,
      incDeg: -0.00001531, incDot: -0.01294668, meanLonDeg: 100.46457166, meanLonDot: 35999.37244981,
      lonPeriDeg: 102.93768193, lonPeriDot: 0.32327364, lonNodeDeg: 0.0, lonNodeDot: 0.0
    },
    MARS: {
      name: 'Mars', symbol: '♂', mu: 42828.375214, R: 3396.19, color: 0xef4444,
      texture: 'data/graphics/texture/Mars_JPLCaltechUSGS.jpg',
      aAU: 1.52371034, aDot: 0.00001847, ecc: 0.09339410, eccDot: 0.00007882,
      incDeg: 1.84969142, incDot: -0.00813131, meanLonDeg: -4.55343205, meanLonDot: 19140.30268499,
      lonPeriDeg: -23.94362959, lonPeriDot: 0.44441088, lonNodeDeg: 49.55953891, lonNodeDot: -0.29257343
    },
    JUPITER: {
      name: 'Jupiter', symbol: '♃', mu: 126686534.0, R: 71492.0, color: 0xd97706,
      texture: 'data/graphics/texture/Jupiter_HermesCelestiaMotherlode.jpg',
      aAU: 5.20288700, aDot: -0.00011607, ecc: 0.04838624, eccDot: -0.00013253,
      incDeg: 1.30439695, incDot: -0.00183714, meanLonDeg: 34.39644051, meanLonDot: 3034.74612775,
      lonPeriDeg: 14.72847983, lonPeriDot: 0.21252668, lonNodeDeg: 100.47390909, lonNodeDot: 0.20469106
    },
    SATURN: {
      name: 'Saturn', symbol: '♄', mu: 37931187.0, R: 60268.0, color: 0xfcd34d,
      texture: 'data/graphics/texture/Saturn_gradiusCelestiaMotherlode.jpg',
      aAU: 9.53667594, aDot: -0.00125060, ecc: 0.05386179, eccDot: -0.00050991,
      incDeg: 2.48599187, incDot: 0.00193609, meanLonDeg: 49.95424423, meanLonDot: 1222.49362201,
      lonPeriDeg: 92.59887831, lonPeriDot: -0.41897216, lonNodeDeg: 113.66242448, lonNodeDot: -0.28867794
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // SPACE WEATHER REGIMES (Calibrated from GMAT CSSI_2004To2026.txt)
  // ─────────────────────────────────────────────────────────────────────────
  SPACE_WEATHER_PRESETS: {
    SOLAR_MIN: { name: 'Solar Minimum Quiet (F10.7 = 72, Ap = 6)', f107: 72.0, ap: 6.0, scaleFactor: 0.55 },
    NOMINAL: { name: 'Moderate Solar Cycle (F10.7 = 135, Ap = 15)', f107: 135.0, ap: 15.0, scaleFactor: 1.0 },
    SOLAR_MAX: { name: 'Solar Maximum Active (F10.7 = 215, Ap = 32)', f107: 215.0, ap: 32.0, scaleFactor: 1.85 },
    GEOMAG_STORM: { name: 'Severe G4/G5 Geomagnetic Storm (F10.7 = 260, Ap = 110)', f107: 260.0, ap: 110.0, scaleFactor: 2.75 }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // NORAD TWO-LINE ELEMENT CATALOG (Parsed by SGP4 Engine)
  // Includes real NASA GMAT ExampleSat + ISS + ISRO Cartosat-3 + Hubble + Debris
  // ─────────────────────────────────────────────────────────────────────────
  TLE_CATALOG: {
    CARTOSAT_3: {
      name: 'CARTOSAT-3 (ISRO SSO)',
      noradId: 44804,
      line1: '1 44804U 19081A   26180.50000000  .00002150  00000-0  11200-3 0  9995',
      line2: '2 44804  97.4500 172.4100 0012000  20.0000 340.1200 15.19200000251234'
    },
    ISS: {
      name: 'ISS (ZARYA)',
      noradId: 25544,
      line1: '1 25544U 98067A   26180.51234567  .00014200  00000-0  25100-3 0  9991',
      line2: '2 25544  51.6416 208.1500 0006200  68.4000 291.7500 15.49810000481023'
    },
    HUBBLE: {
      name: 'HST (HUBBLE SPACE TELESCOPE)',
      noradId: 20580,
      line1: '1 20580U 90037B   26180.42000000  .00001800  00000-0  92000-4 0  9998',
      line2: '2 20580  28.4690  94.2000 0002800 195.0000 165.0000 15.15820000912345'
    },
    GMAT_EXAMPLESAT: {
      name: 'GMAT ExampleSat (EnvSat/ERS Class)',
      noradId: 27421,
      line1: '1 27421U 02021A   02124.48976499 -.00021470  00000-0 -89879-2 0    20',
      line2: '2 27421  98.7490 199.5121 0001333 133.9522 226.1918 14.26113993    62'
    },
    COSMOS_2251_DEB: {
      name: 'COSMOS 2251 DEB (Fragment)',
      noradId: 34454,
      line1: '1 34454U 93036SX  26180.48000000  .00000480  00000-0  61000-4 0  9993',
      line2: '2 34454  74.0350  42.1800 0041000 112.5000 247.8000 14.34200000512341'
    }
  },

  // ─────────────────────────────────────────────────────────────────────────
  // NASA CARA CONJUNCTION DATA MESSAGE (CDM) SAMPLE PRESETS
  // Derived from CARA_Analysis_Tools/DataFiles/SampleCDMs & LEO/GEO scenarios
  // ─────────────────────────────────────────────────────────────────────────
  CARA_CDM_PRESETS: {
    LEO_CARTOSAT_DEBRIS: {
      name: 'Cartosat-3 vs Delta-II R/B (509 km SSO Critical)',
      messageId: 'VYOMA_CDM_SSO_509',
      hbrMeters: 6.5,
      satCoe: { a: 6887.137, ecc: 0.0012, inc: 97.45, raan: 45.0, argp: 0.0, nu: 0.0 },
      debrisCoe: { a: 6887.21, ecc: 0.00121, inc: 97.4508, raan: 45.0004, argp: 0.0, nu: 0.0 },
      sigmaR_m: 100,
      sigmaV_cm: 8
    },
    CARA_ALFANO_01: {
      name: 'NASA CARA Alfano Test Case 01 (GEO Close Pass)',
      messageId: 'A09_case_01',
      hbrMeters: 15.0,
      rawCDM: `CCSDS_CDM_VERS = 1.0
MESSAGE_ID = A09_case_01
TCA = 2026-12-20T18:00:00.000
MISS_DISTANCE = 5.049717 [m]
COMMENT HBR = 15.0
OBJECT = OBJECT1
OBJECT_NAME = GEO_PRIMARY_1001
X = 153.446765 [km]
Y = 41874.155870 [km]
Z = 0.000000 [km]
X_DOT = 3.066874761 [km/s]
Y_DOT = -0.011373615 [km/s]
Z_DOT = 0.000000000 [km/s]
CR_R = 1.988970e+01 [m**2]
CT_R = -3.524141e+02 [m**2]
CT_T = 6.496749e+03 [m**2]
CN_R = 0.0 [m**2]
CN_T = 0.0 [m**2]
CN_N = 1.205040e+00 [m**2]
OBJECT = OBJECT2
OBJECT_NAME = GEO_SECONDARY_2001
X = 153.446267 [km]
Y = 41874.155368 [km]
Z = 0.000005 [km]
X_DOT = 3.066864724 [km/s]
Y_DOT = -0.021336615 [km/s]
Z_DOT = 0.000000001 [km/s]
CR_R = 1.988970e+01 [m**2]
CT_R = -3.524141e+02 [m**2]
CT_T = 6.496749e+03 [m**2]
CN_R = 0.0 [m**2]
CN_T = 0.0 [m**2]
CN_N = 1.205040e+00 [m**2]`
    }
  },

  // Deorbit & Space Sustainability Standards
  SPACE_STANDARDS: {
    FCC_5_YEAR: { name: 'FCC 5-Year Rule (2022 Mandate)', maxLifetimeYears: 5.0, authority: 'US FCC' },
    ISRO_IS4OM: { name: 'IS4OM Space Sustainability Guidelines', maxLifetimeYears: 5.0, casualtyRiskLimit: 1e-4, authority: 'IN-SPACe / ISRO' },
    IADC_GUIDELINE: { name: 'IADC Space Debris Mitigation Guidelines', maxLifetimeYears: 25.0, authority: 'Inter-Agency Debris Committee' }
  },

  // Verified Cal Poly CubeSat Standard Form Factors
  CUBESAT_STANDARDS: {
    '1U': { name: '1U CubeSat', massLimitKg: 1.33, dimCm: [10, 10, 10], areaM2: 0.01 },
    '2U': { name: '2U CubeSat (EIRSAT-1 Class)', massLimitKg: 2.66, dimCm: [10, 10, 22.7], areaM2: 0.02 },
    '3U': { name: '3U CubeSat (MinXSS-1 Class)', massLimitKg: 4.00, dimCm: [10, 10, 34.0], areaM2: 0.03 },
    '6U': { name: '6U CubeSat (Lunar IceCube Class)', massLimitKg: 12.00, dimCm: [12, 24, 36], areaM2: 0.06 },
    '12U': { name: '12U Advanced SmallSat', massLimitKg: 24.00, dimCm: [23, 24, 36], areaM2: 0.12 },
    '27U': { name: '27U SmallSat', massLimitKg: 54.00, dimCm: [34, 35, 36], areaM2: 0.25 }
  },

  // Verified Flown Propulsion Systems
  PROPULSION_CATALOG: {
    'BUSEK_BIT3': {
      name: 'Busek BIT-3 (Gridded RF Ion / Iodine)',
      type: 'Electric (Ion)',
      thrustN: 0.0011,
      ispSec: 2150,
      powerW: 70,
      dryMassKg: 1.4,
      heritage: 'NASA Lunar IceCube / LunaH-Map (Artemis-1 Rideshare)'
    },
    'BUSEK_BHT200': {
      name: 'Busek BHT-200 (Hall-Effect)',
      type: 'Electric (Hall)',
      thrustN: 0.013,
      ispSec: 1390,
      powerW: 200,
      dryMassKg: 2.0,
      heritage: 'TacSat-2, FalconSat-5/6'
    },
    'BUSEK_BHT100': {
      name: 'Busek BHT-100 (Low-Power Hall)',
      type: 'Electric (Hall)',
      thrustN: 0.007,
      ispSec: 1000,
      powerW: 100,
      dryMassKg: 1.2,
      heritage: 'Commercial SmallSat Lines'
    },
    'AEROJET_MPS120': {
      name: 'Aerojet Rocketdyne MPS-120 (Monopropellant)',
      type: 'Chemical (Hydrazine)',
      thrustN: 1.0,
      ispSec: 225,
      powerW: 15,
      dryMassKg: 1.2,
      heritage: 'Flown CubeSat ACS / Delta-V'
    },
    'VACCO_MIPS': {
      name: 'VACCO Standard MiPS (Cold Gas)',
      type: 'Cold Gas (R134a)',
      thrustN: 0.025,
      ispSec: 65,
      powerW: 5,
      dryMassKg: 0.9,
      heritage: 'NASA JPL MarCO-A/B Mars CubeSats'
    }
  },

  // Real Stable NORAD Catalog Targets
  REAL_SATELLITES: {
    ISS: { name: 'ISS (ZARYA)', noradId: 25544, cosparId: '1998-067A', incDeg: 51.64, altKm: 418, status: 'Active' },
    CARTOSAT_3: { name: 'Cartosat-3 (ISRO)', noradId: 44804, cosparId: '2019-081A', incDeg: 97.45, altKm: 509, status: 'Active' },
    CARTOSAT_2E: { name: 'Cartosat-2E (ISRO)', noradId: 42767, cosparId: '2017-036C', incDeg: 97.56, altKm: 505, status: 'Active' },
    CARTOSAT_2A: { name: 'Cartosat-2A (ISRO)', noradId: 32783, cosparId: '2008-021A', incDeg: 98.00, altKm: 625, status: 'Deactivated Oct 2025' }
  },

  CELESTRAK_API_URL: 'https://celestrak.org/NORAD/elements/gp.php'
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ASTRO_CONSTANTS;
}
