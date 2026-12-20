"""
VYOMA ASTRODYNAMICS - Astrodynamics & Trajectory Intelligence Core (Python Reference Engine)
Mathematical Reference Implementations for Keplerian Transforms, Orbital Mechanics, Perturbations, Transfers & CRTBP
"""

import math
import numpy as np

# Physical & Astrodynamical Constants (SI & km standard)
MU_EARTH = 398600.4418      # km^3/s^2 (WGS84)
MU_MOON = 4902.800066       # km^3/s^2
MU_SUN = 1.32712440018e11   # km^3/s^2
R_EARTH = 6378.137          # km (WGS84 Equatorial)
R_EARTH_POLAR = 6356.752    # km
R_MOON = 1737.4             # km
J2_EARTH = 1.08262668e-3
OMEGA_EARTH = 7.2921159e-5  # rad/s
DISTANCE_EM = 384400.0      # km
MU_CRTBP_EM = 0.012150585609624  # Earth-Moon mass ratio

# Cal Poly CubeSat Standards
CUBESAT_SPECS = {
    '1U': {'mass_kg': 1.33, 'area_m2': 0.01},
    '2U': {'mass_kg': 2.66, 'area_m2': 0.02},
    '3U': {'mass_kg': 4.00, 'area_m2': 0.03},
    '6U': {'mass_kg': 12.00, 'area_m2': 0.06},
    '12U': {'mass_kg': 24.00, 'area_m2': 0.12}
}

# Flown Thruster Catalog
PROPULSION_SPECS = {
    'BUSEK_BIT3': {'name': 'Busek BIT-3 (Gridded Ion)', 'thrust_n': 0.0011, 'isp_s': 2150, 'dry_mass_kg': 1.4},
    'BUSEK_BHT200': {'name': 'Busek BHT-200 (Hall-Effect)', 'thrust_n': 0.0130, 'isp_s': 1390, 'dry_mass_kg': 2.0},
    'AEROJET_MPS120': {'name': 'Aerojet MPS-120 (Monopropellant)', 'thrust_n': 1.0000, 'isp_s': 225, 'dry_mass_kg': 1.2},
    'VACCO_MIPS': {'name': 'VACCO Standard MiPS (Cold Gas)', 'thrust_n': 0.0250, 'isp_s': 65, 'dry_mass_kg': 0.9}
}


class OrbitalState:
    @staticmethod
    def coe_to_cartesian(a, ecc, inc_deg, raan_deg, argp_deg, nu_deg, mu=MU_EARTH):
        """
        Convert Keplerian Classical Orbital Elements (COEs) to Cartesian (r, v) in ECI
        Exact analytical 3-1-3 Euler transformation (Perifocal PQW -> ECI)
        """
        inc = math.radians(inc_deg)
        raan = math.radians(raan_deg)
        argp = math.radians(argp_deg)
        nu = math.radians(nu_deg)
        ecc = max(0.0, min(0.999999, ecc))

        p = a * (1.0 - ecc**2)
        r_mag = p / (1.0 + ecc * math.cos(nu))

        # Position and velocity in perifocal frame (PQW)
        r_pqw = np.array([r_mag * math.cos(nu), r_mag * math.sin(nu), 0.0])
        v_factor = math.sqrt(mu / max(1e-12, p))
        v_pqw = np.array([-v_factor * math.sin(nu), v_factor * (ecc + math.cos(nu)), 0.0])

        # Direction unit vectors in ECI (columns of rotation matrix R_pqw_to_eci)
        Px = math.cos(raan) * math.cos(argp) - math.sin(raan) * math.sin(argp) * math.cos(inc)
        Py = math.sin(raan) * math.cos(argp) + math.cos(raan) * math.sin(argp) * math.cos(inc)
        Pz = math.sin(argp) * math.sin(inc)

        Qx = -math.cos(raan) * math.sin(argp) - math.sin(raan) * math.cos(argp) * math.cos(inc)
        Qy = -math.sin(raan) * math.sin(argp) + math.cos(raan) * math.cos(argp) * math.cos(inc)
        Qz = math.cos(argp) * math.sin(inc)

        r_eci = np.array([
            r_pqw[0] * Px + r_pqw[1] * Qx,
            r_pqw[0] * Py + r_pqw[1] * Qy,
            r_pqw[0] * Pz + r_pqw[1] * Qz
        ])
        v_eci = np.array([
            v_pqw[0] * Px + v_pqw[1] * Qx,
            v_pqw[0] * Py + v_pqw[1] * Qy,
            v_pqw[0] * Pz + v_pqw[1] * Qz
        ])

        return r_eci, v_eci

    @staticmethod
    def cartesian_to_coe(r_eci, v_eci, mu=MU_EARTH):
        """
        Convert Cartesian (r, v) in ECI to Classical Keplerian Elements (Vallado Algorithm 9)
        """
        r = np.array(r_eci, dtype=float)
        v = np.array(v_eci, dtype=float)
        r_mag = np.linalg.norm(r)
        v_mag = np.linalg.norm(v)

        if r_mag < 1e-12:
            return None

        # Specific angular momentum h = r x v
        h = np.cross(r, v)
        h_mag = np.linalg.norm(h)

        # Node vector n = k x h = [-hy, hx, 0]
        n = np.array([-h[1], h[0], 0.0])
        n_mag = np.linalg.norm(n)

        # Eccentricity vector e = ((v^2 - mu/r)*r - (r.v)*v) / mu
        v2 = v_mag * v_mag
        r_dot_v = np.dot(r, v)
        e_vec = ((v2 - mu / r_mag) * r - r_dot_v * v) / mu
        ecc = float(np.linalg.norm(e_vec))

        # Specific Energy & Semimajor axis
        energy = 0.5 * v2 - mu / r_mag
        a = float(-mu / (2.0 * energy)) if abs(1.0 - ecc) > 1e-7 else float('inf')

        # Inclination: inc = acos(hz / h)
        inc = math.degrees(math.acos(np.clip(h[2] / max(1e-12, h_mag), -1.0, 1.0)))

        # RAAN (Omega)
        raan = 0.0
        if n_mag > 1e-11:
            raan = math.degrees(math.acos(np.clip(n[0] / n_mag, -1.0, 1.0)))
            if n[1] < 0.0:
                raan = 360.0 - raan

        # Argument of Periapsis (omega)
        argp = 0.0
        if n_mag > 1e-11 and ecc > 1e-11:
            argp = math.degrees(math.acos(np.clip(np.dot(n, e_vec) / (n_mag * ecc), -1.0, 1.0)))
            if e_vec[2] < 0.0:
                argp = 360.0 - argp
        elif ecc > 1e-11:
            argp = math.degrees(math.atan2(e_vec[1], e_vec[0]))
            if argp < 0.0:
                argp += 360.0

        # True Anomaly (nu)
        nu = 0.0
        if ecc > 1e-11:
            nu = math.degrees(math.acos(np.clip(np.dot(e_vec, r) / (ecc * r_mag), -1.0, 1.0)))
            if r_dot_v < 0.0:
                nu = 360.0 - nu
        else:
            if n_mag > 1e-11:
                u = math.degrees(math.acos(np.clip(np.dot(n, r) / (n_mag * r_mag), -1.0, 1.0)))
                if r[2] < 0.0:
                    u = 360.0 - u
                nu = u
            else:
                nu = math.degrees(math.atan2(r[1], r[0]))
                if nu < 0.0:
                    nu += 360.0

        period = 2.0 * math.pi * math.sqrt(a**3 / mu) if a > 0 else float('inf')

        return {
            'a': float(a),
            'ecc': float(ecc),
            'inc_deg': float(inc),
            'raan_deg': float(raan),
            'argp_deg': float(argp),
            'nu_deg': float(nu),
            'period_sec': float(period)
        }


class Transfers:
    @staticmethod
    def hohmann(r1, r2, mu=MU_EARTH):
        """Hohmann transfer delta-v and transfer time"""
        v1 = math.sqrt(mu / r1)
        v2 = math.sqrt(mu / r2)
        a_t = 0.5 * (r1 + r2)
        vt1 = math.sqrt(mu * (2.0 / r1 - 1.0 / a_t))
        vt2 = math.sqrt(mu * (2.0 / r2 - 1.0 / a_t))

        dv1 = abs(vt1 - v1)
        dv2 = abs(v2 - vt2)
        dv_total = dv1 + dv2
        tof = math.pi * math.sqrt(a_t**3 / mu)

        return {
            'dv1': dv1,
            'dv2': dv2,
            'dv_total': dv_total,
            'dv1_km_s': dv1,
            'dv2_km_s': dv2,
            'dv_total_km_s': dv_total,
            'tof_sec': tof,
            'tof_hours': tof / 3600.0
        }

    @staticmethod
    def plane_change(v, delta_inc_deg):
        """Impulsive plane change delta-v"""
        di = math.radians(delta_inc_deg)
        return 2.0 * v * math.sin(di / 2.0)


class CRTBP_System:
    def __init__(self, mu=MU_CRTBP_EM):
        self.mu = mu
        self.mu1 = 1.0 - mu
        self.mu2 = mu

    def jacobi_constant(self, state):
        x, y, z = state[0], state[1], state[2]
        vx, vy, vz = state[3], state[4], state[5]
        v_sq = vx**2 + vy**2 + vz**2

        r1 = math.sqrt((x + self.mu2)**2 + y**2 + z**2)
        r2 = math.sqrt((x - self.mu1)**2 + y**2 + z**2)

        omega = 0.5 * (x**2 + y**2) + (self.mu1 / r1) + (self.mu2 / r2)
        return 2.0 * omega - v_sq
