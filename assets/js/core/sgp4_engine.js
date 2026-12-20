/**
 * VYOMA ASTRODYNAMICS v2.0 - NORAD Two-Line Element (TLE) Parser & SGP4 Analytical Propagator
 * Ported directly from Brandon Rhodes' python-sgp4 (Vallado 2006 / Spacetrack Report #3)
 * WGS72 / WGS84 constants, BSTAR atmospheric drag, secular J2/J4 drift & Brouwer-Lyddane periodics
 */

class SGP4Engine {
  static WGS84 = {
    mu: 398600.5,
    radiusearthkm: 6378.137,
    xke: 60.0 / Math.sqrt((6378.137 * 6378.137 * 6378.137) / 398600.5),
    j2: 0.00108262998905,
    j3: -0.00000253215306,
    j4: -0.00000161098761
  };

  /**
   * Parse exponential TLE scientific string like " 11200-3" or "-89879-2"
   */
  static _parseTLEExp(str) {
    const s = str.trim();
    if (!s || s === '00000-0' || s === '00000+0' || s === '+00000-0' || s === '-00000-0') return 0.0;
    const match = s.match(/^([+-]?)(\d{5})([+-]\d)$/);
    if (!match) return parseFloat(s) || 0.0;
    const sign = match[1] === '-' ? -1 : 1;
    const mantissa = parseFloat('0.' + match[2]);
    const exp = parseInt(match[3], 10);
    return sign * mantissa * Math.pow(10, exp);
  }

  /**
   * Parse 2-Line Element Set (with optional Line 0 name) into initialized SGP4 satrec
   */
  static parseTLE(line1, line2, name = 'NORAD_TARGET') {
    const l1 = line1.trim();
    const l2 = line2.trim();
    if (!l1.startsWith('1 ') || !l2.startsWith('2 ')) {
      throw new Error('Invalid TLE format: lines must start with "1 " and "2 ".');
    }

    const deg2rad = Math.PI / 180.0;
    const xpdotp = 1440.0 / (2.0 * Math.PI);

    const satnum = parseInt(l1.substring(2, 7).trim(), 10) || 0;
    const intldesg = l1.substring(9, 17).trim();
    const epochyr2 = parseInt(l1.substring(18, 20), 10);
    const epochdays = parseFloat(l1.substring(20, 32));
    const fullYear = epochyr2 < 57 ? 2000 + epochyr2 : 1900 + epochyr2;

    // Epoch Julian Date
    const jan1JD = FramesAndTime
      ? FramesAndTime.dateToJD(new Date(Date.UTC(fullYear, 0, 1, 0, 0, 0)))
      : 2451544.5;
    const jdsatepoch = jan1JD + (epochdays - 1.0);

    const ndot = (parseFloat(l1.substring(33, 43)) || 0.0) / (xpdotp * 1440.0);
    const nddot = this._parseTLEExp(l1.substring(44, 52)) / (xpdotp * 1440.0 * 1440.0);
    const bstar = this._parseTLEExp(l1.substring(53, 61));

    const inclo = parseFloat(l2.substring(8, 16)) * deg2rad;
    const nodeo = parseFloat(l2.substring(17, 25)) * deg2rad;
    const ecco = parseFloat('0.' + l2.substring(26, 33).trim());
    const argpo = parseFloat(l2.substring(34, 42)) * deg2rad;
    const mo = parseFloat(l2.substring(43, 51)) * deg2rad;
    const no_kozai = parseFloat(l2.substring(52, 63)) / xpdotp; // rad/min
    const revnum = parseInt(l2.substring(63, 68).trim(), 10) || 0;

    const satrec = {
      name,
      satnum,
      intldesg,
      epochyr: fullYear,
      epochdays,
      jdsatepoch,
      ndot,
      nddot,
      bstar,
      inclo,
      nodeo,
      ecco,
      argpo,
      mo,
      no_kozai,
      revnum
    };

    this._sgp4init(satrec);
    return satrec;
  }

  /**
   * Initialize SGP4 Secular + Drag + Unkozai Mean Elements (from python-sgp4 propagation.py)
   */
  static _sgp4init(satrec) {
    const w = this.WGS84;
    const twopi = 2.0 * Math.PI;
    const x2o3 = 2.0 / 3.0;
    const ss = 78.0 / w.radiusearthkm + 1.0;
    const qzms2t = Math.pow((120.0 - 78.0) / w.radiusearthkm, 4.0);

    const cosio = Math.cos(satrec.inclo);
    const cosio2 = cosio * cosio;
    const sinio = Math.sin(satrec.inclo);
    const eccsq = satrec.ecco * satrec.ecco;
    const omeosq = 1.0 - eccsq;
    const rteosq = Math.sqrt(omeosq);

    // Recover original mean motion (no_unkozai) & semimajor axis (ao) from Kozai mean elements
    const ak = Math.pow(w.xke / satrec.no_kozai, x2o3);
    const d1 = (0.75 * w.j2 * (3.0 * cosio2 - 1.0)) / (rteosq * omeosq);
    let del = d1 / (ak * ak);
    const adel = ak * (1.0 - del * del - del * (1.0 / 3.0 + (134.0 * del * del) / 81.0));
    del = d1 / (adel * adel);
    satrec.no_unkozai = satrec.no_kozai / (1.0 + del);
    satrec.ao = Math.pow(w.xke / satrec.no_unkozai, x2o3);

    satrec.alta = satrec.ao * (1.0 + satrec.ecco) - 1.0;
    satrec.altp = satrec.ao * (1.0 - satrec.ecco) - 1.0;
    satrec.isimp = satrec.ao * (1.0 - satrec.ecco) < 220.0 / w.radiusearthkm + 1.0 ? 1 : 0;

    // Atmospheric drag constants
    let sfour = ss;
    let qzms24 = qzms2t;
    const perige = (satrec.ao * (1.0 - satrec.ecco) - 1.0) * w.radiusearthkm;
    if (perige < 156.0) {
      sfour = perige < 98.0 ? 20.0 : perige - 78.0;
      qzms24 = Math.pow((120.0 - sfour) / w.radiusearthkm, 4.0);
      sfour = sfour / w.radiusearthkm + 1.0;
    }

    const pinvsq = 1.0 / (satrec.ao * satrec.ao * omeosq * omeosq);
    const tsi = 1.0 / (satrec.ao - sfour);
    satrec.eta = satrec.ao * satrec.ecco * tsi;
    const etasq = satrec.eta * satrec.eta;
    const eeta = satrec.ecco * satrec.eta;
    const psisq = Math.abs(1.0 - etasq);
    const coef = qzms24 * Math.pow(tsi, 4.0);
    const coef1 = coef / Math.pow(psisq, 3.5);

    const cc2 =
      coef1 * satrec.no_unkozai *
      (satrec.ao * (1.0 + 1.5 * etasq + eeta * (4.0 + etasq)) +
        (0.375 * w.j2 * tsi / psisq) * (3.0 * cosio2 - 1.0) * (8.0 + 3.0 * etasq * (8.0 + etasq)));
    satrec.cc1 = satrec.bstar * cc2;

    let cc3 = 0.0;
    if (satrec.ecco > 1e-4) {
      cc3 = (-2.0 * coef * tsi * (-w.j3 / w.j2) * satrec.no_unkozai * sinio) / satrec.ecco;
    }
    satrec.x1mth2 = 1.0 - cosio2;
    satrec.cc4 =
      2.0 * satrec.no_unkozai * coef1 * satrec.ao * omeosq *
      (satrec.eta * (2.0 + 0.5 * etasq) +
        satrec.ecco * (0.5 + 2.0 * etasq) -
        (w.j2 * tsi / (satrec.ao * psisq)) *
          (-3.0 * (3.0 * cosio2 - 1.0) * (1.0 - 2.0 * eeta + etasq * (1.5 - 0.5 * eeta)) +
            0.75 * satrec.x1mth2 * (2.0 * etasq - eeta * (1.0 + etasq)) * Math.cos(2.0 * satrec.argpo)));
    satrec.cc5 = 2.0 * coef1 * satrec.ao * omeosq * (1.0 + 2.75 * (etasq + eeta) + eeta * etasq);

    const cosio4 = cosio2 * cosio2;
    const temp1 = 1.5 * w.j2 * pinvsq * satrec.no_unkozai;
    const temp2 = 0.5 * temp1 * w.j2 * pinvsq;
    const temp3 = -0.46875 * w.j4 * pinvsq * pinvsq * satrec.no_unkozai;

    satrec.mdot = satrec.no_unkozai + 0.5 * temp1 * rteosq * (3.0 * cosio2 - 1.0) +
      0.0625 * temp2 * rteosq * (13.0 - 78.0 * cosio2 + 137.0 * cosio4);
    satrec.argpdot = -0.5 * temp1 * (1.0 - 5.0 * cosio2) +
      0.0625 * temp2 * (7.0 - 114.0 * cosio2 + 395.0 * cosio4) +
      temp3 * (3.0 - 36.0 * cosio2 + 49.0 * cosio4);
    const xhdot1 = -temp1 * cosio;
    satrec.nodedot = xhdot1 + (0.5 * temp2 * (4.0 - 19.0 * cosio2) + 2.0 * temp3 * (3.0 - 7.0 * cosio2)) * cosio;
    satrec.nodecf = 3.5 * omeosq * xhdot1 * satrec.cc1;
    satrec.t2cof = 1.5 * satrec.cc1;
    satrec.xlcof = Math.abs(cosio + 1.0) > 1.5e-12
      ? (-0.25 * (-w.j3 / w.j2) * sinio * (3.0 + 5.0 * cosio)) / (1.0 + cosio)
      : (-0.25 * (-w.j3 / w.j2) * sinio * (3.0 + 5.0 * cosio)) / 1.5e-12;
    satrec.aycof = -0.5 * (-w.j3 / w.j2) * sinio;
    satrec.omgcof = satrec.bstar * cc3 * Math.cos(satrec.argpo);
    satrec.xmcof = satrec.ecco > 1e-4 ? (-x2o3 * coef * satrec.bstar) / eeta : 0.0;
    satrec.delmo = Math.pow(1.0 + satrec.eta * Math.cos(satrec.mo), 3.0);
    satrec.sinmao = Math.sin(satrec.mo);
    satrec.x7thm1 = 7.0 * cosio2 - 1.0;
    satrec.con41 = 3.0 * cosio2 - 1.0;

    if (!satrec.isimp) {
      const cc1sq = satrec.cc1 * satrec.cc1;
      satrec.d2 = 4.0 * satrec.ao * tsi * cc1sq;
      const temp = (satrec.d2 * tsi * satrec.cc1) / 3.0;
      satrec.d3 = (17.0 * satrec.ao + sfour) * temp;
      satrec.d4 = 0.5 * temp * satrec.ao * tsi * (221.0 * satrec.ao + 31.0 * sfour) * satrec.cc1;
      satrec.t3cof = satrec.d2 + 2.0 * cc1sq;
      satrec.t4cof = 0.25 * (3.0 * satrec.d3 + satrec.cc1 * (12.0 * satrec.d2 + 10.0 * cc1sq));
      satrec.t5cof = 0.2 * (3.0 * satrec.d4 + 12.0 * satrec.cc1 * satrec.d3 + 6.0 * satrec.d2 * satrec.d2 +
        15.0 * cc1sq * (2.0 * satrec.d2 + cc1sq));
    }

    satrec.semimajorKm = satrec.ao * w.radiusearthkm;
    satrec.periodMin = twopi / satrec.no_unkozai;
  }

  /**
   * Propagate TLE state to tsince minutes from TLE epoch (returns ECI-like TEME { r, v })
   */
  static propagate(satrec, tsinceMinutes) {
    const w = this.WGS84;
    const twopi = 2.0 * Math.PI;
    const x2o3 = 2.0 / 3.0;
    const vkmpersec = (w.radiusearthkm * w.xke) / 60.0;

    const xmdf = satrec.mo + satrec.mdot * tsinceMinutes;
    const argpdf = satrec.argpo + satrec.argpdot * tsinceMinutes;
    const nodedf = satrec.nodeo + satrec.nodedot * tsinceMinutes;
    let argpm = argpdf;
    let mm = xmdf;
    const t2 = tsinceMinutes * tsinceMinutes;
    const nodem = nodedf + satrec.nodecf * t2;
    let tempa = 1.0 - satrec.cc1 * tsinceMinutes;
    let tempe = satrec.bstar * satrec.cc4 * tsinceMinutes;
    let templ = satrec.t2cof * t2;

    if (!satrec.isimp) {
      const delomg = satrec.omgcof * tsinceMinutes;
      const delmtemp = 1.0 + satrec.eta * Math.cos(xmdf);
      const delm = satrec.xmcof * (Math.pow(delmtemp, 3.0) - satrec.delmo);
      const temp = delomg + delm;
      mm = xmdf + temp;
      argpm = argpdf - temp;
      const t3 = t2 * tsinceMinutes;
      const t4 = t3 * tsinceMinutes;
      tempa = tempa - satrec.d2 * t2 - satrec.d3 * t3 - satrec.d4 * t4;
      tempe = tempe + satrec.bstar * satrec.cc5 * (Math.sin(mm) - satrec.sinmao);
      templ = templ + satrec.t3cof * t3 + t4 * (satrec.t4cof + tsinceMinutes * satrec.t5cof);
    }

    const nm = satrec.no_unkozai;
    const am = Math.pow(w.xke / nm, x2o3) * tempa * tempa;
    const nCur = w.xke / Math.pow(am, 1.5);
    let em = satrec.ecco - tempe;
    if (em >= 1.0 || em < -0.001) return null;
    if (em < 1e-6) em = 1e-6;

    mm = mm + satrec.no_unkozai * templ;
    let xlm = mm + argpm + nodem;
    const emsq = em * em;
    const nodemWrap = ((nodem % twopi) + twopi) % twopi;
    const argpmWrap = ((argpm % twopi) + twopi) % twopi;
    xlm = ((xlm % twopi) + twopi) % twopi;
    const mmWrap = ((xlm - argpmWrap - nodemWrap) % twopi + twopi) % twopi;

    const sinim = Math.sin(satrec.inclo);
    const cosim = Math.cos(satrec.inclo);
    const ep = em;
    const xincp = satrec.inclo;
    const nodep = nodemWrap;
    const argpp = argpmWrap;
    const axnl = ep * Math.cos(argpp);
    const temp = 1.0 / (am * (1.0 - ep * ep));
    const aynl = ep * Math.sin(argpp) + temp * satrec.aycof;
    const xl = mmWrap + argpp + nodep + temp * satrec.xlcof * axnl;

    // Solve Kepler's equation for (E + omega)
    let u = ((xl - nodep) % twopi + twopi) % twopi;
    let eo1 = u;
    let sineo1 = 0.0, coseo1 = 1.0;
    for (let k = 0; k < 10; k++) {
      sineo1 = Math.sin(eo1);
      coseo1 = Math.cos(eo1);
      const tem5 = 1.0 - coseo1 * axnl - sineo1 * aynl;
      const delta = (u - aynl * coseo1 + axnl * sineo1 - eo1) / tem5;
      eo1 += Math.max(-0.95, Math.min(0.95, delta));
      if (Math.abs(delta) < 1e-12) break;
    }

    const ecose = axnl * coseo1 + aynl * sineo1;
    const esine = axnl * sineo1 - aynl * coseo1;
    const el2 = axnl * axnl + aynl * aynl;
    const pl = am * (1.0 - el2);
    if (pl < 0.0) return null;

    const rl = am * (1.0 - ecose);
    const rdotl = (Math.sqrt(am) * esine) / rl;
    const rvdotl = Math.sqrt(pl) / rl;
    const betal = Math.sqrt(1.0 - el2);
    const tempBet = esine / (1.0 + betal);
    const sinu = (am / rl) * (sineo1 - aynl - axnl * tempBet);
    const cosu = (am / rl) * (coseo1 - axnl + aynl * tempBet);
    const su = Math.atan2(sinu, cosu);
    const sin2u = (cosu + cosu) * sinu;
    const cos2u = 1.0 - 2.0 * sinu * sinu;
    const temp1 = 0.5 * w.j2 * (1.0 / pl);
    const temp2 = temp1 * (1.0 / pl);

    // Short-period J2 periodics
    const rk = rl * (1.0 - 1.5 * temp2 * betal * satrec.con41) + 0.5 * temp1 * satrec.x1mth2 * cos2u;
    const uk = su - 0.25 * temp2 * satrec.x7thm1 * sin2u;
    const xnodek = nodep + 1.5 * temp2 * cosim * sin2u;
    const xinck = xincp + 1.5 * temp2 * cosim * sinim * cos2u;
    const rdotk = rdotl - (nCur * temp1 * satrec.x1mth2 * sin2u) / w.xke;
    const rvdotk = rvdotl + (nCur * temp1 * (satrec.x1mth2 * cos2u + 1.5 * satrec.con41)) / w.xke;

    // Orientation vectors
    const sinuk = Math.sin(uk), cosuk = Math.cos(uk);
    const sinik = Math.sin(xinck), cosik = Math.cos(xinck);
    const sinnok = Math.sin(xnodek), cosnok = Math.cos(xnodek);

    const xmx = -sinnok * cosik;
    const xmy = cosnok * cosik;
    const ux = xmx * sinuk + cosnok * cosuk;
    const uy = xmy * sinuk + sinnok * cosuk;
    const uz = sinik * sinuk;
    const vx = xmx * cosuk - cosnok * sinuk;
    const vy = xmy * cosuk - sinnok * sinuk;
    const vz = sinik * cosuk;

    const rMagKm = rk * w.radiusearthkm;
    const r = new Vector3D(rMagKm * ux, rMagKm * uy, rMagKm * uz);
    const v = new Vector3D(
      (rdotk * ux + rvdotk * vx) * vkmpersec,
      (rdotk * uy + rvdotk * vy) * vkmpersec,
      (rdotk * uz + rvdotk * vz) * vkmpersec
    );

    return { r, v, radiusKm: rMagKm, altKm: rMagKm - ASTRO_CONSTANTS.R_EARTH, speedKmS: v.norm() };
  }

  /**
   * Generate full orbit trajectory points from a TLE satrec
   */
  static sampleOrbit(satrec, durationMin = 100, stepMin = 1.5) {
    const pts = [];
    for (let t = 0; t <= durationMin; t += stepMin) {
      const res = this.propagate(satrec, t);
      if (res) pts.push(res.r);
    }
    return pts;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SGP4Engine;
}
