function combineRoomLoad12Month(components, safetyFactors) {
  const perMonth = [];

  for (let m = 0; m < 12; m++) {
    const hourlySensible = new Array(24).fill(0);
    const hourlyLatent = new Array(24).fill(0);

    for (const key of ['walls', 'windows', 'roofs', 'ceilings', 'partitions', 'floors']) {
      for (const comp of components[key] || []) {
        for (let h = 0; h < 24; h++) hourlySensible[h] += comp[m].hourly[h].totalCoolingLoad;
      }
    }

    for (const comp of components.occupants || []) {
      for (let h = 0; h < 24; h++) {
        hourlySensible[h] += comp[m].hourly[h].sensible;
        hourlyLatent[h] += comp[m].hourly[h].latent;
      }
    }

    for (const comp of components.lighting || []) {
      for (let h = 0; h < 24; h++) hourlySensible[h] += comp[m].hourly[h].total;
    }

    for (const comp of components.equipment || []) {
      for (let h = 0; h < 24; h++) {
        hourlySensible[h] += comp[m].hourly[h].total - comp[m].hourly[h].latent;
        hourlyLatent[h] += comp[m].hourly[h].latent;
      }
    }

    for (const comp of components.miscellaneous || []) {
      for (let h = 0; h < 24; h++) {
        hourlySensible[h] += comp[m].hourly[h].sensible;
        hourlyLatent[h] += comp[m].hourly[h].latent;
      }
    }

    if (components.outdoorAir) {
      for (let h = 0; h < 24; h++) {
        hourlySensible[h] += components.outdoorAir[m].hourly[h].sensible;
        hourlyLatent[h] += components.outdoorAir[m].hourly[h].latent;
      }
    }

    const hourly = [];
    for (let h = 0; h < 24; h++) {
      const baseSensible = hourlySensible[h];
      const baseLatent = hourlyLatent[h];
      const ductLossSens = baseSensible * safetyFactors.ductLossPct / 100;
      const ductLossLat = baseLatent * safetyFactors.ductLossPct / 100;
      const fanHeatSens = (baseSensible + ductLossSens) * safetyFactors.fanHeatGainPct / 100;
      const preSafetySens = baseSensible + ductLossSens + fanHeatSens;
      const preSafetyLat = baseLatent + ductLossLat;
      const safetySens = preSafetySens * safetyFactors.overallSafetyFactorPct / 100;
      const safetyLat = preSafetyLat * safetyFactors.overallSafetyFactorPct / 100;

      const designSensible = preSafetySens + safetySens;
      const designLatent = preSafetyLat + safetyLat;
      hourly.push({
        baseSensible, baseLatent,
        designSensible, designLatent,
        designTotal: designSensible + designLatent,
      });
    }

    perMonth.push({ month: m + 1, hourly });
  }

  let peak = { month: 1, hour: 1, designTotal: -Infinity };
  for (const mo of perMonth) {
    for (let h = 0; h < 24; h++) {
      if (mo.hourly[h].designTotal > peak.designTotal) {
        peak = { month: mo.month, hour: h + 1, designTotal: mo.hourly[h].designTotal };
      }
    }
  }

  return { perMonth, peak };
}
