const ACTIVITY_LEVELS = [{"name": "Reclining", "sensible": 66, "latent": 18, "radiantFrac": 0.56, "met": 0.8}, {"name": "Seated quiet", "sensible": 75, "latent": 19, "radiantFrac": 0.56, "met": 0.9}, {"name": "Seated typing", "sensible": 82, "latent": 23, "radiantFrac": 0.56, "met": 1.0}, {"name": "Seated filing", "sensible": 86, "latent": 40, "radiantFrac": 0.52, "met": 1.2}, {"name": "Standing quiet", "sensible": 84, "latent": 21, "radiantFrac": 0.57, "met": 1.0}, {"name": "Standing typing", "sensible": 83, "latent": 32, "radiantFrac": 0.56, "met": 1.1}, {"name": "Standing filing", "sensible": 89, "latent": 47, "radiantFrac": 0.51, "met": 1.3}, {"name": "Walking 1 km/h", "sensible": 100, "latent": 88, "radiantFrac": 0.43, "met": 1.8}, {"name": "Walking 2 km/h", "sensible": 107, "latent": 113, "radiantFrac": 0.41, "met": 2.1}, {"name": "Walking 3 km/h", "sensible": 114, "latent": 148, "radiantFrac": 0.38, "met": 2.5}, {"name": "Walking 4 km/h", "sensible": 122, "latent": 192, "radiantFrac": 0.36, "met": 3.0}, {"name": "Walking 5 km/h", "sensible": 134, "latent": 264, "radiantFrac": 0.33, "met": 3.8}, {"name": "Walking 6 km/h", "sensible": 143, "latent": 370, "radiantFrac": 0.3, "met": 4.9}];

const LIGHTING_FIXTURES = [
  { name: 'Downlights (CFL & Incandescent)', radiantFrac: 0.98, convFrac: 0.02 },
  { name: 'Fluorescents (Recessed / Suspended)', radiantFrac: 0.62, convFrac: 0.38 },
  { name: 'LEDs (High-Bay / Pendant / High-Efficacy Troffer / Color Tuning)', radiantFrac: 0.48, convFrac: 0.52 },
  { name: 'LEDs (Troffer Partial Aperture / Uniform Diffuser / Retrofit / Downlight)', radiantFrac: 0.29, convFrac: 0.71 },
];

function calcOccupantLoad24(p) {
  const act = ACTIVITY_LEVELS[p.activityLevelIndex];
  const latent24 = new Array(24), convective24 = new Array(24), radiantInput24 = new Array(24);
  for (let h = 0; h < 24; h++) {
    const usage = p.usageProfile24[h];
    latent24[h] = usage * p.count * act.latent;
    convective24[h] = usage * p.count * act.sensible * (1 - act.radiantFrac);
    radiantInput24[h] = usage * p.count * act.sensible * act.radiantFrac;
  }
  const radiantCL24 = convolve24(radiantInput24, p.nsRts24);
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const sensible = radiantCL24[h] + convective24[h];
    const total = radiantCL24[h] + (latent24[h] + convective24[h]);
    hourly.push({ latent: latent24[h], convective: convective24[h], radiantCoolingLoad: radiantCL24[h], sensible, total });
  }
  return { hourly };
}

function calcLightingLoad24(p) {
  const fx = LIGHTING_FIXTURES[p.fixtureIndex];
  const heatGain24 = new Array(24), convective24 = new Array(24), radiantInput24 = new Array(24);
  for (let h = 0; h < 24; h++) {
    const usage = p.usageProfile24[h];
    heatGain24[h] = p.watt * usage;
    convective24[h] = p.watt * fx.convFrac * usage;

    radiantInput24[h] = fx.radiantFrac * heatGain24[h];
  }
  const radiantCL24 = convolve24(radiantInput24, p.nsRts24);
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const total = radiantCL24[h] + convective24[h];
    hourly.push({ heatGain: heatGain24[h], convective: convective24[h], radiantCoolingLoad: radiantCL24[h], total });
  }
  return { hourly };
}

const EQUIPMENT_COOLING_TYPES = [
  { name: 'Equipment with cooling fan', radiantFrac: 0.1, convFrac: 0.9 },
  { name: 'Equipment without cooling fan', radiantFrac: 0.3, convFrac: 0.7 },
  { name: 'Equipment with exhaust hood', radiantFrac: 0.3, convFrac: 0 },
  { name: 'Motor', radiantFrac: 0.5, convFrac: 0.5 },
];

function calcEquipmentLoad24(p) {
  const ct = EQUIPMENT_COOLING_TYPES[p.coolingTypeIndex];
  const heatGain24 = new Array(24), convective24 = new Array(24), radiantInput24 = new Array(24);
  for (let h = 0; h < 24; h++) {
    const usage = p.usageProfile24[h];
    heatGain24[h] = usage * p.sensibleW;

    convective24[h] = ct.convFrac * heatGain24[h];
    radiantInput24[h] = ct.radiantFrac * heatGain24[h];
  }
  const radiantCL24 = convolve24(radiantInput24, p.nsRts24);
  const latent24 = p.usageProfile24.map((u) => u * p.latentW);
  const hourly = [];
  for (let h = 0; h < 24; h++) {
    const total = radiantCL24[h] + convective24[h] + latent24[h];
    hourly.push({ heatGain: heatGain24[h], convective: convective24[h], radiantCoolingLoad: radiantCL24[h], latent: latent24[h], total });
  }
  return { hourly };
}

function calcMiscLoad24(p) {
  const hourly = p.usageProfile24.map((usage) => ({
    sensible: usage * p.sensibleW,
    latent: usage * p.latentW,
    total: usage * p.sensibleW + usage * p.latentW,
  }));
  return { hourly };
}
