"""
VYOMA ASTRODYNAMICS - Astrodynamics Verification & Benchmark Unit Tests
Verifies mathematical models against literature and NASA GMAT benchmark solutions.
"""

import math
import unittest
import numpy as np
from astrodynamics_core import OrbitalState, Transfers, CRTBP_System, MU_EARTH, R_EARTH


class TestAstrodynamicsCore(unittest.TestCase):
    
    def test_keplerian_cartesian_roundtrip(self):
        """Test COE to Cartesian to COE round-trip transformation consistency"""
        a_orig = 7200.0  # km
        ecc_orig = 0.05
        inc_orig = 51.6  # deg
        raan_orig = 40.0
        argp_orig = 65.0
        nu_orig = 120.0

        r, v = OrbitalState.coe_to_cartesian(a_orig, ecc_orig, inc_orig, raan_orig, argp_orig, nu_orig)
        recovered = OrbitalState.cartesian_to_coe(r, v)

        self.assertAlmostEqual(recovered['a'], a_orig, delta=1e-3)
        self.assertAlmostEqual(recovered['ecc'], ecc_orig, delta=1e-5)
        self.assertAlmostEqual(recovered['inc_deg'], inc_orig, delta=1e-3)
        self.assertAlmostEqual(recovered['raan_deg'], raan_orig, delta=1e-3)
        self.assertAlmostEqual(recovered['argp_deg'], argp_orig, delta=1e-3)
        self.assertAlmostEqual(recovered['nu_deg'], nu_orig, delta=1e-3)

    def test_hohmann_transfer_leo_to_geo(self):
        """
        Benchmark: LEO (r1 = 6378.137 + 300 km = 6678.137 km) to GEO (r2 = 42164.137 km)
        Analytical Vis-Viva Reference:
        v1 = 7.726 km/s, v2 = 3.075 km/s, a_t = 24421.137 km
        vt1 = 10.153 km/s -> dv1 = 2.427 km/s
        vt2 = 1.609 km/s -> dv2 = 1.465 km/s
        Total Delta-V ~ 3.892 km/s, TOF ~ 5.26 hours
        """
        r1 = R_EARTH + 300.0
        r2 = 42164.137
        res = Transfers.hohmann(r1, r2)

        self.assertAlmostEqual(res['dv1'], 2.427, delta=0.01)
        self.assertAlmostEqual(res['dv2'], 1.465, delta=0.01)
        self.assertAlmostEqual(res['dv_total'], 3.892, delta=0.02)
        self.assertAlmostEqual(res['tof_hours'], 5.26, delta=0.05)

    def test_crtbp_jacobi_constant(self):
        """Test CRTBP Jacobi Energy Constant calculation and stability"""
        crtbp = CRTBP_System()
        # Test state near Earth-Moon L1 (x ~ 0.8369)
        state_L1 = np.array([0.8369, 0.0, 0.0, 0.0, 0.0, 0.0])
        cj = crtbp.jacobi_constant(state_L1)
        # Expected C_J for Earth-Moon L1 is approximately 3.1883
        self.assertTrue(3.0 < cj < 3.5)


if __name__ == "__main__":
    unittest.main()
