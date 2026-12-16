function solAirTemp(to, alphaHo, Et, correction) {
  return to + alphaHo * Et - correction;
}

function heatInput(uFactor, area, solAirTempC, roomTempC) {
  return uFactor * area * (solAirTempC - roomTempC);
}

function convolve24(inputArray24, pctArray24) {
  const out = new Array(24).fill(0);
  for (let t = 0; t < 24; t++) {
    let sum = 0;
    for (let n = 0; n < 24; n++) {
      const srcIdx = ((t - n) % 24 + 24) % 24;
      sum += (pctArray24[n] / 100) * inputArray24[srcIdx];
    }
    out[t] = sum;
  }
  return out;
}

function calcOpaqueSurfaceCoolingLoad24(p) {
  const correction = p.kind === 'roof' ? 4 : 0;
  const convFraction = p.kind === 'roof' ? 0.40 : 0.54;
  const radFraction = 1 - convFraction;

  const n = dayOfYear(p.solar.year, p.solar.month, p.solar.day);

  const heatInputArr = new Array(24);
  const perHour = new Array(24);

  for (let h = 1; h <= 24; h++) {
    const { Et } = surfaceIrradiance(
      h, n, p.solar.lat, p.solar.lon, p.solar.hemisphere, p.solar.tz,
      p.solar.taub, p.solar.taud, p.solar.surfaceAzimuth, p.solar.tilt
    );
    const to = p.outdoorTempHourly24[h - 1];
    const te = solAirTemp(to, p.alphaHo, Et, correction);
    const q = heatInput(p.uFactor, p.area, te, p.roomTemp);
    heatInputArr[h - 1] = q;
    perHour[h - 1] = { Et, solAirTemp: te, heatInput: q };
  }

  const heatGain24 = convolve24(heatInputArr, p.cts24);
  const radiantInput24 = heatGain24.map((g) => g * radFraction);
  const convective24 = heatGain24.map((g) => g * convFraction);
  const radiantCoolingLoad24 = convolve24(radiantInput24, p.nsRts24);

  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const totalCoolingLoad = radiantCoolingLoad24[h] + convective24[h];
    hourly.push({
      ...perHour[h],
      heatGain: heatGain24[h],
      convective: convective24[h],
      radiantInput: radiantInput24[h],
      radiantCoolingLoad: radiantCoolingLoad24[h],
      totalCoolingLoad,
    });
  }

  return { hourly, correction, convFraction };
}

function calcOpaqueSurfaceCoolingLoad12Month(p) {
  const allMonthsTemp = generateHourlyOutdoorTempAllMonths(p.weatherData);
  const results = [];
  for (let m = 1; m <= 12; m++) {
    const monthResult = calcOpaqueSurfaceCoolingLoad24({
      ...p,
      outdoorTempHourly24: allMonthsTemp[m - 1],
      solar: { ...p.solar, year: p.year || 2026, month: m, day: 21 },
    });
    results.push({ month: m, ...monthResult });
  }
  return results;
}
