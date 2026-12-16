function pwsExact(Tc) {
  const Tk = Tc + 273.15;
  return Math.exp(
    -5800.2206 / Tk + 1.3914993 - 0.048640239 * Tk + 0.000041764768 * Tk * Tk
    - 0.000000014452093 * Tk * Tk * Tk + 6.5459673 * Math.log(Tk)
  ) / 1000;
}

function pws(T) {
  return 0.61078 * Math.exp(17.2694 * T / (T + 237.3));
}

function humidityRatio(T, rhFrac, pressureKPa) {
  const p = pws(T);
  return 622 * (rhFrac * p) / (pressureKPa - rhFrac * p);
}

function rhFromHumidityRatio(T, W_gkg, pressureKPa) {
  const p = pws(T);
  return W_gkg * pressureKPa / (p * (622 + W_gkg));
}

function atmosphericPressure(elevM) {
  return 101.325 * Math.pow(1 - 2.25577e-5 * elevM, 5.2559);
}

function tadpResidual(t, DB, pressurePa, hRoom, rshr) {
  const pwsPa = pwsExact(t) * 1000;
  const wAdp = 0.62198 * pwsPa / (pressurePa - pwsPa);
  const hAdp = 1.006 * t + wAdp * (2501 + 1.805 * t);
  const denom = hRoom - hAdp;

  return { f: 1.006 * (DB - t) / denom - rshr, denom: denom };
}

function solveTadp(DB, rhFrac, pressureKPa, rshr) {
  if (!isFinite(DB) || !isFinite(rhFrac) || !isFinite(rshr) || rshr <= 0) return null;
  const P = pressureKPa * 1000;
  const pwRoom = rhFrac * pwsExact(DB) * 1000;
  const wRoom = 0.62198 * pwRoom / (P - pwRoom);
  const hRoom = 1.006 * DB + wRoom * (2501 + 1.805 * DB);

  const lo0 = 0, hi0 = DB - 0.5;
  if (hi0 <= lo0) return null;

  const STEP = 0.25;
  let prevT = lo0, prev = tadpResidual(lo0, DB, P, hRoom, rshr);
  let a = null, b = null;
  for (let t = lo0 + STEP; t <= hi0 + 1e-9; t += STEP) {
    const cur = tadpResidual(t, DB, P, hRoom, rshr);
    if (cur.denom <= 0) break;
    if (prev.f * cur.f < 0) { a = prevT; b = t; break; }
    prevT = t; prev = cur;
  }

  if (a === null) {

    let bestT = lo0, bestAbs = Infinity;
    for (let t = lo0; t <= hi0; t += 0.1) {
      const c = tadpResidual(t, DB, P, hRoom, rshr);
      if (c.denom <= 0) break;
      const v = Math.abs(c.f);
      if (v < bestAbs) { bestAbs = v; bestT = t; }
    }
    return bestAbs <= 0.01 ? { tadp: bestT, exact: false } : null;
  }

  let fa = tadpResidual(a, DB, P, hRoom, rshr).f;
  for (let i = 0; i < 40 && (b - a) > 0.001; i++) {
    const m = (a + b) / 2;
    const fm = tadpResidual(m, DB, P, hRoom, rshr).f;
    if (fa * fm < 0) b = m; else { a = m; fa = fm; }
  }
  return { tadp: (a + b) / 2, exact: true };
}

function hourlyOutdoorRHForMonth(designDB, mdbr, designWB, mcwbr, elevM) {
  const patmKPa = atmosphericPressure(elevM);
  const rh24 = [];
  for (let h = 0; h < 24; h++) {
    const pdr = PDR_PROFILE_24[h];
    const db = designDB - mdbr * pdr / 100;
    const wb = designWB - mcwbr * pdr / 100;
    const pwsWb = pwsExact(wb);
    const wsWb = 0.621945 * pwsWb / (patmKPa - pwsWb);
    const w = ((2501 - 2.326 * wb) * wsWb - 1.006 * (db - wb)) / (2501 + 1.86 * db - 4.186 * wb);
    const pwsDb = pwsExact(db);
    const pw = w * patmKPa / (0.621945 + w);
    const rhPct = 100 * pw / pwsDb;
    rh24.push(Math.max(0, Math.min(100, rhPct)) / 100);
  }
  return rh24;
}

function calcOutdoorAirLoad24(p) {
  const pressureKPa = atmosphericPressure(p.elevM);
  const Wi = humidityRatio(p.roomTemp, p.roomRH, pressureKPa);

  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const to = p.outdoorTempHourly24[h];
    const rhOut = p.outdoorRH24[h];
    const usage = p.usageProfile24[h];

    const Wo = humidityRatio(to, rhOut, pressureKPa);

    const sensible = 1.23 * p.flowLs * (to - p.roomTemp) * usage;

    const latent = 3010 * p.flowLs * (Wo - Wi) / 1000 * usage;

    hourly.push({ sensible, latent, total: sensible + latent });
  }
  return { hourly };
}

function moistAirEnthalpy(Tc, W_gPerKg) {
  return 1.006 * Tc + (W_gPerKg / 1000) * (2501 + 1.86 * Tc);
}

function calcOutdoorAirLoad24WithTreatment(p) {
  if (!p.treatmentType || p.treatmentType === 'none') return calcOutdoorAirLoad24(p);

  const pressureKPa = atmosphericPressure(p.elevM);
  const Wi = humidityRatio(p.roomTemp, p.roomRH, pressureKPa);
  const hi = moistAirEnthalpy(p.roomTemp, Wi);

  if (p.treatmentType === 'doas') {

    const Winlet = humidityRatio(p.doasTemp, p.doasRH, pressureKPa);
    const hinlet = moistAirEnthalpy(p.doasTemp, Winlet);
    const hourly = p.usageProfile24.map(usage => {
      const sensible = 1.23 * p.flowLs * (p.doasTemp - p.roomTemp) * usage;
      const total = (hinlet - hi) * p.flowLs * 1.2 * usage;
      const latent = total - sensible;
      return { sensible, latent, total: sensible + latent };
    });
    return { hourly };
  }

  const tempEff = (p.tempEffPct || 0) / 100;
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const to = p.outdoorTempHourly24[h];
    const rhOut = p.outdoorRH24[h];
    const usage = p.usageProfile24[h];

    const Wo = humidityRatio(to, rhOut, pressureKPa);
    const qsRaw = 1.23 * p.flowLs * (to - p.roomTemp) * usage;
    const qlRaw = 3010 * p.flowLs * (Wo - Wi) / 1000 * usage;

    const tInlet = to - tempEff * (to - p.roomTemp);
    const sensible = 1.23 * p.flowLs * (tInlet - p.roomTemp) * usage;

    let latent;
    if (p.treatmentType === 'erv') {

      const enthalpyEff = (p.enthalpyEffPct || 0) / 100;
      const totalRaw = qsRaw + qlRaw;
      const upperBound = sensible + qlRaw;
      const totalCapped = totalRaw * (1 - enthalpyEff);
      const total = totalCapped > upperBound ? upperBound : totalCapped;
      latent = total - sensible;
    } else {

      latent = qlRaw;
    }
    hourly.push({ sensible, latent, total: sensible + latent });
  }
  return { hourly };
}
