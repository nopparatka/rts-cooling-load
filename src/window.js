function shgcAtAngle(glassEntry, thetaDeg) {
  if (thetaDeg >= 90) return 0;
  return glassEntry.shgc0 * shgcNormTau(glassEntry.curve, thetaDeg);
}

function windowHourGain(hour, n, solar, glassEntry, area, uFactor, roomTemp, to, shaded) {
  const DEG = Math.PI / 180;
  const toRad = (d) => d * DEG;
  const toDeg = (r) => r / DEG;

  const g1 = toRad(360 * n / 365), g2 = toRad(720 * n / 365);
  const eqTime = 2.2918 * (0.0075 + 0.1868 * Math.cos(g1) - 3.2077 * Math.sin(g1)
    - 1.4615 * Math.cos(g2) - 4.089 * Math.sin(g2));

  const delta = 23.45 * Math.sin(2 * Math.PI * (n + 1 + 284) / 365);
  const E0 = (Math.cos(2 * Math.PI * (n + 1 - 3) / 365) * 0.033 + 1) * 1367;
  const ab = 1.454 - 0.406 * solar.taub - 0.268 * solar.taud + 0.021 * solar.taub * solar.taud;
  const ad = 0.507 + 0.205 * solar.taub - 0.08 * solar.taud - 0.19 * solar.taub * solar.taud;
  const LSM = solar.tz * 15;
  const lonSigned = solar.hemisphere === 'W' ? -solar.lon : solar.lon;
  let AST = hour + eqTime / 60 + (lonSigned - LSM) / 15;
  AST = ((AST % 24) + 24) % 24;
  const H = 15 * (AST - 12);
  const sinBeta = Math.cos(toRad(solar.lat)) * Math.cos(toRad(delta)) * Math.cos(toRad(H))
    + Math.sin(toRad(solar.lat)) * Math.sin(toRad(delta));
  const beta = toDeg(Math.asin(Math.max(-1, Math.min(1, sinBeta))));

  const phi = toDeg(Math.atan2(
    Math.sin(toRad(H)) * Math.cos(toRad(delta)),
    Math.cos(toRad(H)) * Math.cos(toRad(delta)) * Math.sin(toRad(solar.lat)) - Math.sin(toRad(delta)) * Math.cos(toRad(solar.lat))
  ));
  const m = beta <= 0 ? 38 : 1 / (Math.sin(toRad(beta)) + 0.50572 * Math.pow(6.07995 + beta, -1.6364));
  const Eb = beta < 0 ? 0 : E0 * Math.exp(-solar.taub * Math.pow(m, ab));
  const Ed = beta < 0 ? 0 : E0 * Math.exp(-solar.taud * Math.pow(m, ad));
  const gamma = (((phi - solar.surfaceAzimuth + 180) % 360) + 360) % 360 - 180;
  const cosTheta = Math.cos(toRad(beta)) * Math.cos(toRad(gamma)) * Math.sin(toRad(solar.tilt))
    + Math.sin(toRad(beta)) * Math.cos(toRad(solar.tilt));
  const theta = toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))));
  const Etb = Math.cos(toRad(theta)) > 0 ? Eb * Math.cos(toRad(theta)) : 0;
  const Y = Math.max(0.45, 0.55 + 0.437 * Math.cos(toRad(theta)) + 0.313 * Math.pow(Math.cos(toRad(theta)), 2));
  const Etd = solar.tilt <= 90
    ? Ed * (Y * Math.sin(toRad(solar.tilt)) + Math.cos(toRad(solar.tilt)))
    : Ed * Y * Math.sin(toRad(solar.tilt));
  const Etr = (Eb * Math.sin(toRad(beta)) + Ed) * 0.2 * (1 - Math.cos(toRad(solar.tilt))) / 2;

  const beamGeomValid = (Eb > 0 && Math.cos(toRad(theta)) > 0);

  const iacBeam = beamGeomValid ? (shaded ? 0.55 : 1) : 0;

  const iacDiffuse = shaded ? 0.4 : 1;

  const shgcTheta = shgcAtAngle(glassEntry, theta);
  const shgcHemis = shgcHemispherical(glassEntry.shgc0, glassEntry.curve);

  const qb = area * shgcTheta * iacBeam * Etb;
  const qd = area * (Etd + Etr) * shgcHemis * iacDiffuse;
  const qcond = uFactor * area * (to - roomTemp);

  return { theta, Etb, Etd, Etr, shgcTheta, shgcHemis, qb, qd, qcond };
}

function calcWindowCoolingLoad24(p) {
  const n = dayOfYear(p.solar.year, p.solar.month, p.solar.day);
  const perHour = new Array(24);

  for (let h = 1; h <= 24; h++) {
    const to = p.outdoorTempHourly24[h - 1];
    perHour[h - 1] = windowHourGain(h, n, p.solar, p.glassEntry, p.area, p.uFactor, p.roomTemp, to, p.shaded);
  }

  const hourly = [];

  if (!p.shaded) {

    const qbArr = perHour.map((r) => r.qb);
    const qdCondArr = perHour.map((r) => r.qd + r.qcond);
    const radiantFromBeam24 = convolve24(qbArr, p.srts24);

    const convFraction24 = perHour.map((r) => (r.shgcTheta > 0.5 ? 0.67 : 0.54));
    const convective24 = qdCondArr.map((v, i) => v * convFraction24[i]);
    const radiantInput24 = qdCondArr.map((v, i) => v * (1 - convFraction24[i]));
    const radiantFromDiffCond24 = convolve24(radiantInput24, p.nsRts24);

    for (let h = 0; h < 24; h++) {
      const totalCoolingLoad = radiantFromBeam24[h] + radiantFromDiffCond24[h] + convective24[h];
      hourly.push({
        ...perHour[h], convFraction: convFraction24[h], convective: convective24[h],
        radiantFromBeam: radiantFromBeam24[h], radiantFromDiffCond: radiantFromDiffCond24[h],
        totalCoolingLoad,
      });
    }
  } else {

    const combined24 = perHour.map((r) => r.qb + r.qd + r.qcond);
    const convFraction24 = perHour.map((r) => (r.shgcTheta > 0.5 ? 0.67 : 0.54));
    const convective24 = combined24.map((v, i) => v * convFraction24[i]);
    const radiantInput24 = combined24.map((v, i) => v * (1 - convFraction24[i]));
    const radiantCL24 = convolve24(radiantInput24, p.nsRts24);

    for (let h = 0; h < 24; h++) {
      const totalCoolingLoad = radiantCL24[h] + convective24[h];
      hourly.push({
        ...perHour[h], convFraction: convFraction24[h], convective: convective24[h],
        radiantFromBeam: 0, radiantFromDiffCond: radiantCL24[h],
        totalCoolingLoad,
      });
    }
  }

  return { hourly };
}

function calcWindowCoolingLoad12Month(p) {
  const allMonthsTemp = generateHourlyOutdoorTempAllMonths(p.weatherData);
  const results = [];
  for (let m = 1; m <= 12; m++) {
    const monthResult = calcWindowCoolingLoad24({
      ...p,
      outdoorTempHourly24: allMonthsTemp[m - 1],
      solar: { ...p.solar, year: p.year || 2026, month: m, day: 21 },
    });
    results.push({ month: m, ...monthResult });
  }
  return results;
}
