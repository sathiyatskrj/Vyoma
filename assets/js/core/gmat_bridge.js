/**
 * VYOMA ASTRODYNAMICS v2.0 - NASA GMAT Mission Script & CCSDS Ephemeris Bridge
 * Generates runnable NASA GMAT .script files directly from VYOMA mission configurations
 */

class GMATBridge {
  /**
   * Generate a complete, runnable NASA GMAT .script mission file
   */
  static generateScript(mode, cfg = {}) {
    const timestamp = new Date().toISOString();
    const alt1 = cfg.alt1 !== undefined ? cfg.alt1 : 400;
    const alt2 = cfg.alt2 !== undefined ? cfg.alt2 : 35786;
    const inc = cfg.inc !== undefined ? cfg.inc : 28.5;
    const dv1 = cfg.dv1 !== undefined ? cfg.dv1 : 2.4;
    const dv2 = cfg.dv2 !== undefined ? cfg.dv2 : 1.8;

    return `%-------------------------------------------------------------------------------
% VYOMA ASTRODYNAMICS v2.0 -> NASA GMAT Mission Script Export
% Generated : ${timestamp}
% Scenario  : ${mode || 'LEO_TO_GEO_TRANSFER'}
%-------------------------------------------------------------------------------

Create Spacecraft VyomaSat;
GMAT VyomaSat.DateFormat = UTCGregorian;
GMAT VyomaSat.Epoch = '20 Dec 2026 12:00:00.000';
GMAT VyomaSat.CoordinateSystem = EarthMJ2000Eq;
GMAT VyomaSat.DisplayStateType = Keplerian;
GMAT VyomaSat.SMA = ${(6378.1366 + alt1).toFixed(4)};
GMAT VyomaSat.ECC = ${cfg.ecc !== undefined ? cfg.ecc : 0.0012};
GMAT VyomaSat.INC = ${inc.toFixed(4)};
GMAT VyomaSat.RAAN = ${cfg.raan !== undefined ? cfg.raan : 45.0};
GMAT VyomaSat.AOP = ${cfg.argp !== undefined ? cfg.argp : 20.0};
GMAT VyomaSat.TA = 0.0;
GMAT VyomaSat.DryMass = ${cfg.massKg || 12.0};
GMAT VyomaSat.Cd = ${cfg.cd || 2.2};
GMAT VyomaSat.DragArea = ${cfg.areaM2 || 0.06};
GMAT VyomaSat.SRPArea = ${cfg.areaM2 || 0.06};

%-------------------------------------------------------------------------------
% High-Fidelity Force Model (EGM96 + MSISE90 + Moon/Sun + SRP)
%-------------------------------------------------------------------------------
Create ForceModel VyomaHighFidelityFM;
GMAT VyomaHighFidelityFM.CentralBody = Earth;
GMAT VyomaHighFidelityFM.PrimaryBodies = {Earth};
GMAT VyomaHighFidelityFM.PointMasses = {Luna, Sun};
GMAT VyomaHighFidelityFM.SRP = On;
GMAT VyomaHighFidelityFM.GravityField.Earth.Degree = 21;
GMAT VyomaHighFidelityFM.GravityField.Earth.Order = 21;
GMAT VyomaHighFidelityFM.GravityField.Earth.PotentialFile = 'EGM96.cof';
GMAT VyomaHighFidelityFM.Drag.AtmosphereModel = MSISE90;
GMAT VyomaHighFidelityFM.Drag.F107 = ${cfg.f107 || 135.0};
GMAT VyomaHighFidelityFM.Drag.MagneticIndex = ${cfg.ap || 15.0};

Create Propagator RK89Prop;
GMAT RK89Prop.FM = VyomaHighFidelityFM;
GMAT RK89Prop.Type = RungeKutta89;
GMAT RK89Prop.InitialStepSize = 30;
GMAT RK89Prop.Accuracy = 1e-11;

Create ImpulsiveBurn Burn1_TransInject;
GMAT Burn1_TransInject.CoordinateSystem = Local;
GMAT Burn1_TransInject.Origin = Earth;
GMAT Burn1_TransInject.Axes = VNB;
GMAT Burn1_TransInject.Element1 = ${dv1.toFixed(5)};

Create ImpulsiveBurn Burn2_Circularize;
GMAT Burn2_Circularize.CoordinateSystem = Local;
GMAT Burn2_Circularize.Origin = Earth;
GMAT Burn2_Circularize.Axes = VNB;
GMAT Burn2_Circularize.Element1 = ${dv2.toFixed(5)};

Create OrbitView EarthView3D;
GMAT EarthView3D.Add = {VyomaSat, Earth, Luna};
GMAT EarthView3D.CoordinateSystem = EarthMJ2000Eq;

Create EphemerisFile VyomaOEM;
GMAT VyomaOEM.Spacecraft = VyomaSat;
GMAT VyomaOEM.Filename = 'VyomaSat_Propagated.oem';
GMAT VyomaOEM.FileFormat = CCSDS-OEM;

%-------------------------------------------------------------------------------
% Mission Sequence
%-------------------------------------------------------------------------------
BeginMissionSequence;
Propagate 'ParkingOrbit' RK89Prop(VyomaSat) {VyomaSat.ElapsedSecs = 5400};
Maneuver 'PerigeeBurn' Burn1_TransInject(VyomaSat);
Propagate 'TransferCoast' RK89Prop(VyomaSat) {VyomaSat.Earth.Apoapsis};
Maneuver 'ApogeeBurn' Burn2_Circularize(VyomaSat);
Propagate 'TargetOrbit_Alt_${alt2.toFixed(0)}km' RK89Prop(VyomaSat) {VyomaSat.ElapsedDays = 1.0};
`;
  }

  static downloadScript(filename, content) {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GMATBridge;
}
